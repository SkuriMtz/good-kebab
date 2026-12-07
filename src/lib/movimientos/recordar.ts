import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { porQueEspera, registrarHecha, type OpcionesAcciones } from "../acciones";
import { limpiarAjustes, type AjustesCuenta } from "../ajustes";
import { cargarCerebro } from "../cerebro";
import type { Herramienta } from "../nucleo-tipos";
import { notificar } from "../notificar";
import { mandarAlCliente, recordarConPlantilla } from "./cliente";
import { diaLargo, textos } from "./leer";

/**
 * EL RECORDATORIO DEL DÍA ANTES: a cada cliente con una cita que Atendel le
 * agendó por WhatsApp (tabla citas_whatsapp), un mensaje el día anterior,
 * entre las 10:00 y las 20:00 de tu zona. Lo pide /api/trabajo?que=agenda
 * (cada 10 minutos).
 * - Sigue «Agendar, confirmar, recordar y mover citas» (src/lib/acciones.ts):
 *   si esa la haces tú, no sale (y no se llena tu lista de aprobaciones).
 * - WhatsApp solo deja escribirle libre en las 24 horas después de su último
 *   mensaje: si ya pasaron, no sale y te avisa para que se lo recuerdes tú.
 * - Cada cita se aparta antes de mandar: nunca sale dos veces.
 */

const DESDE_HORA = 10;
const HASTA_HORA = 20;

/** La herramienta (solo para la regla y el historial): no está en el chat ni se aprueba. */
const recordatorio = (app: "google_calendar" | "outlook_calendar", texto: string, servicio: string): Herramienta => ({
  nombre: "whatsapp_recordar_cita",
  descripcion: "Recordarle su cita a un cliente por WhatsApp.",
  app,
  agentes: ["lola"],
  esquema: { type: "object" },
  // Plantilla fija del código: al verificador de Reglas solo va lo que vino del cliente (el servicio)
  hace: { categoria: "citas", textoQueSale: () => servicio, resumen: () => texto },
  ejecutar: async () => texto,
});

function partesLocal(zona: string, t = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(t);
  const n = (k: string) => p.find((x) => x.type === k)?.value ?? "";
  return { dia: `${n("year")}-${n("month")}-${n("day")}`, hora: Number(n("hour")) % 24 };
}

/** ¿Hoy toca recordar esa cita? (es mañana en tu zona y ya son más de las 10). */
export function tocaRecordar(dia: string, zona: string, ahora = new Date()): boolean {
  const hoy = partesLocal(zona, ahora);
  const manana = partesLocal(zona, new Date(ahora.getTime() + 86_400_000)).dia;
  return dia === manana && hoy.hora >= DESDE_HORA && hoy.hora < HASTA_HORA;
}

export async function recordarCitas(admin: SupabaseClient, tiempo = 15_000): Promise<{ enviados: number; fuera: number }> {
  const empezo = Date.now();
  const ahora = new Date();
  const { data } = await admin
    .from("citas_whatsapp")
    .select("id, owner_id, telefono, nombre, servicio, app, dia, hora")
    .eq("estado", "activa")
    .is("recordatorio", null)
    // Solo las que quedaron de verdad en el calendario (no una que se cortó a medias)
    .not("evento_id", "is", null)
    .gte("inicio", new Date(ahora.getTime() + 6 * 3_600_000).toISOString())
    .lte("inicio", new Date(ahora.getTime() + 48 * 3_600_000).toISOString())
    // La que se agendó hace poco ya trae su confirmación: no hace falta recordarla (ni la que apenas se está apartando)
    .lt("creado_en", new Date(ahora.getTime() - 12 * 3_600_000).toISOString())
    .order("inicio", { ascending: true })
    .limit(100);
  const ajustes = new Map<string, AjustesCuenta>();
  let enviados = 0;
  let fuera = 0;
  for (const c of data ?? []) {
    if (Date.now() - empezo > tiempo) break;
    const dueno = String(c.owner_id);
    if (!ajustes.has(dueno)) {
      const { data: fila } = await admin.from("ajustes_cuenta").select("datos").eq("owner_id", dueno).maybeSingle();
      ajustes.set(dueno, limpiarAjustes(fila?.datos));
    }
    const aj = ajustes.get(dueno)!;
    if (!tocaRecordar(String(c.dia), aj.zonaHoraria, ahora)) continue;
    // Se aparta primero: nunca sale dos veces
    const { data: apartada } = await admin.from("citas_whatsapp").update({ recordatorio: "apartado" }).eq("id", c.id).eq("owner_id", dueno).is("recordatorio", null).select("id");
    if (!apartada?.length) continue;
    const marcar = (r: "enviado" | "fuera_de_ventana" | "fallo" | "omitido") => admin.from("citas_whatsapp").update({ recordatorio: r }).eq("id", c.id).eq("owner_id", dueno);

    const nombre = String(c.nombre ?? "").split(" ")[0] ?? "";
    const texto = textos.recordatorio(nombre, String(c.servicio ?? ""), String(c.dia), String(c.hora));
    const servicio = String(c.servicio ?? "");
    const h = recordatorio(c.app === "outlook_calendar" ? "outlook_calendar" : "google_calendar", texto, servicio === "Cita" ? "" : servicio);
    const o: OpcionesAcciones = { autonomia: aj.autonomia, origen: "trabajo", externo: () => false, zona: aj.zonaHoraria, receta: true, callado: true, reglas: [] };
    // Que trabaje sin ti apagado, o «citas» con tu aprobación: no sale
    if (aj.trabajoAutonomo !== "activa") {
      await marcar("omitido");
      continue;
    }
    o.reglas = (await cargarCerebro(admin, dueno).catch(() => ({ reglas: [] }))).reglas;
    if (await porQueEspera(h, {}, o)) {
      await marcar("omitido");
      continue;
    }
    let envio = await mandarAlCliente(admin, dueno, { telefono: String(c.telefono), nombre: c.nombre ? String(c.nombre) : null, texto });
    // Pasaron las 24 horas de WhatsApp: con la plantilla de recordatorio del negocio (si Meta ya la aprobó)
    if (!envio.ok && envio.fueraDeVentana) {
      const p = await recordarConPlantilla(admin, dueno, {
        telefono: String(c.telefono),
        nombre: c.nombre ? String(c.nombre) : null,
        variables: [nombre || "👋", servicio && servicio !== "Cita" ? servicio : "tu servicio", diaLargo(String(c.dia)), String(c.hora)],
      });
      envio = p.ok ? p : { ok: false, fueraDeVentana: true, error: p.error };
    }
    const quien = String(c.nombre ?? "") || `+${c.telefono}`;
    const cuando = `${diaLargo(String(c.dia))} a las ${c.hora}`;
    if (envio.ok) {
      enviados++;
      await marcar("enviado");
      await registrarHecha(dueno, h, {}, `Recordarle a ${quien} su cita del ${cuando} por WhatsApp`, "Listo: se lo recordé por WhatsApp.", o);
    } else {
      if (envio.fueraDeVentana) fuera++;
      await marcar(envio.fueraDeVentana ? "fuera_de_ventana" : "fallo");
      await notificar(admin, dueno, {
        tipo: "movio_pendiente",
        agente: "lola",
        chat: `No le pude recordar a ${quien} su cita del ${cuando} por WhatsApp: ${envio.error} Recuérdasela tú.`,
        corto: `Recuérdale tú a ${quien} su cita de mañana (${c.hora}).`,
      }).catch(() => undefined);
    }
  }
  return { enviados, fuera };
}
