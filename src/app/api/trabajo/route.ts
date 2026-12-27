import { NextRequest, NextResponse } from "next/server";
import { revisarAfuera } from "@/lib/afuera";
import { citar } from "@/lib/avisos";
import { cifrarLoViejo } from "@/lib/cifrar-viejo";
import { mandarInformes } from "@/lib/informe";
import { limpiarCorto, notificar, soltarAvisos } from "@/lib/notificar";
import { clienteServicio } from "@/lib/supabase/servicio";
import { apartarTarea, ejecutarTarea, tareasQueTocan } from "@/lib/tareas";
import { FALLA_DE_IA, reintentable, trabajarPara } from "@/lib/trabajo";
import { vigilarAgenda } from "@/lib/vigilar-agenda";
import { llenarHuecos } from "@/lib/movimientos/huecos";
import { traerDeVueltaATodos } from "@/lib/movimientos/regreso";
import { recordarCitas } from "@/lib/movimientos/recordar";
import { revisarPagos } from "@/lib/movimientos/pagos";
import { revisarEventos } from "@/lib/movimientos/eventos";
import { vigilarCorreos } from "@/lib/vigilar-correos";
import { revisarClientesDeTodos } from "@/lib/whatsapp/casos";
import { pasarLimite, registrarEvento } from "@/lib/seguridad";

/**
 * POST /api/trabajo: la base de datos lo llama cada 10 minutos (pg_cron +
 * pg_net, migraciones 0016 y 0017) cuando hay revisiones del día sin trabajar. Para cada una,
 * la IA trabaja por su cuenta (src/lib/trabajo.ts) y deja lo que hizo en la
 * Oficina. Nada se envía.
 *
 * Seguridad: solo con la llave que la base de datos guarda en su Vault
 * (cabecera x-atendel-llave), validada con llave_trabajo_valida(). Sin
 * SUPABASE_SERVICE_ROLE_KEY en Vercel, contesta 503 y no hace nada.
 */

export const dynamic = "force-dynamic";
// Una tarea que investiga en internet puede tardar unos minutos
export const maxDuration = 300;

/** Solo se empieza otra cuenta si van menos de 15 s (cada una puede tardar ~40 s: las apps y el informe). */
const TIEMPO = 15_000;
const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

export async function POST(req: NextRequest) {
  const llave = req.headers.get("x-atendel-llave") ?? "";
  if (llave.length < 32 || llave.length > 200) {
    await registrarEvento("llave_invalida", req);
    return error("No autorizado.", 401);
  }
  const admin = clienteServicio();
  if (!admin) {
    console.error("Falta SUPABASE_SERVICE_ROLE_KEY en Vercel (proyecto good-kebab, ambiente Production).");
    return error("Este servicio no está disponible ahora.", 503);
  }
  const { data: valida } = await admin.rpc("llave_trabajo_valida", { llave });
  if (valida !== true) {
    await registrarEvento("llave_invalida", req);
    return error("No autorizado.", 401);
  }

  const empezo = Date.now();
  // La base de datos pide por separado las tareas, las revisiones y los correos (?que=…): cada una con su tiempo
  const que = req.nextUrl.searchParams.get("que");
  const conTareas = !que || que === "tareas";
  const conRevisiones = !que || que === "revisiones";

  // Pasar a cifrado lo que se guardó antes del cifrado (fase 2, 27 dic): se llama a mano hasta que regresa 0
  if (que === "cifrar") {
    const r = await cifrarLoViejo(admin);
    return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
  }

  // Los avisos que esperaban su hora (horas de silencio, lo informativo que se junta, recordatorios; 0025)
  // y los informes que tocan (el de la semana y el resumen del día; 0026)
  if (que === "avisos") {
    const r = await soltarAvisos(admin, 25_000);
    const informes = await mandarInformes(admin, Math.max(5_000, 45_000 - (Date.now() - empezo)));
    return NextResponse.json({ ...r, informes }, { headers: { "Cache-Control": "no-store" } });
  }
  // Los correos nuevos (cada 10 minutos, migración 0024): de las cuentas con Gmail u Outlook conectado
  if (que === "correos") {
    const { data: cons } = await admin.from("conexiones").select("owner_id").eq("estado", "activa").overlaps("apps", ["gmail", "outlook"]).limit(500);
    // En desorden, para que con muchas cuentas a todas les toque
    const duenos = Array.from(new Set((cons ?? []).map((c) => String(c.owner_id)))).sort(() => Math.random() - 0.5);
    const correos: { avisos: number; nuevos: number; motivo?: string }[] = [];
    for (const d of duenos) {
      if (Date.now() - empezo > 40_000) break;
      try {
        correos.push(await vigilarCorreos(admin, d));
      } catch (e) {
        console.error("Vigilar correos falló:", e instanceof Error ? e.message : e);
      }
    }
    return NextResponse.json({ cuentas: correos.length, avisos: correos.reduce((n, c) => n + c.avisos, 0) }, { headers: { "Cache-Control": "no-store" } });
  }
  // Lo que pasa afuera y puede afectar tu negocio (cada hora, migración 0042): en la mañana de cada cuenta
  // con su WhatsApp de avisos conectado, una vez al día (src/lib/afuera.ts)
  if (que === "afuera") {
    const r = await revisarAfuera(admin, 270_000);
    return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
  }
  // Los pagos que entran (cada 10 minutos, migración 0044): Stripe y Mercado Pago → aviso y tu hoja de pagos
  if (que === "pagos") {
    const r = await revisarPagos(admin, 40_000);
    // Capa 2: cada plática de WhatsApp como caso del cliente (CRM) y el seguimiento a lo cotizado
    // (src/lib/whatsapp/casos.ts). Va aquí porque esta vuelta también es cada 10 minutos.
    const clientes = await revisarClientesDeTodos(admin, Math.max(5_000, 200_000 - (Date.now() - empezo))).catch((e) => {
      console.error("Clientes (casos y seguimiento) falló:", e instanceof Error ? e.message : e);
      return { cuentas: 0, casos: 0, seguimientos: 0 };
    });
    return NextResponse.json({ ...r, clientes }, { headers: { "Cache-Control": "no-store" } });
  }
  // Lo que pasa en todas tus otras apps (cada 10 minutos, migración 0048): mensajes, preguntas, reseñas,
  // reservas, pedidos y formularios; Aura contesta y lo mueve a tus otras apps (src/lib/movimientos/eventos.ts)
  if (que === "eventos") {
    const r = await revisarEventos(admin, 240_000);
    return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
  }
  // Tu agenda (cada 10 minutos, migración 0029): de las cuentas con Google Calendar o el calendario de Outlook
  if (que === "agenda") {
    const { data: cons } = await admin.from("conexiones").select("owner_id").eq("estado", "activa").overlaps("apps", ["google_calendar", "outlook_calendar"]).limit(500);
    const duenos = Array.from(new Set((cons ?? []).map((c) => String(c.owner_id)))).sort(() => Math.random() - 0.5);
    let cuentas = 0;
    let avisos = 0;
    for (const d of duenos) {
      if (Date.now() - empezo > 40_000) break;
      try {
        avisos += (await vigilarAgenda(admin, d)).avisos;
        cuentas++;
      } catch (e) {
        console.error("Vigilar agenda falló:", e instanceof Error ? e.message : e);
      }
    }
    // El recordatorio del día antes a los clientes que agendaron por WhatsApp (src/lib/movimientos/recordar.ts)
    const recordatorios = await recordarCitas(admin, Math.max(5_000, 50_000 - (Date.now() - empezo))).catch((e) => {
      console.error("Recordar citas falló:", e instanceof Error ? e.message : e);
      return { enviados: 0, fuera: 0 };
    });
    // Cada tarde, los horarios libres de mañana: te propone a quién ofrecérselos (src/lib/movimientos/huecos.ts)
    const huecos = await llenarHuecos(admin, duenos, Math.max(5_000, 80_000 - (Date.now() - empezo))).catch((e) => {
      console.error("Llenar huecos falló:", e instanceof Error ? e.message : e);
      return 0;
    });
    // Capa 2: a quien dejó de venir, «te extrañamos» (de 10:00 a 13:00, una vez al día; src/lib/movimientos/regreso.ts)
    const regreso = await traerDeVueltaATodos(admin, duenos, Math.max(5_000, 110_000 - (Date.now() - empezo))).catch((e) => {
      console.error("Traer de vuelta falló:", e instanceof Error ? e.message : e);
      return 0;
    });
    return NextResponse.json({ cuentas, avisos, recordatorios, huecos, regreso }, { headers: { "Cache-Control": "no-store" } });
  }
  // Primero las tareas que ya tocan (tienen hora); se apartan antes, para no correrlas dos veces
  const tareas: { id: string; hecho: boolean; motivo: string }[] = [];
  for (const t of conTareas ? await tareasQueTocan(admin) : []) {
    if (Date.now() - empezo > TIEMPO) break;
    // Las que investigan en internet tardan: solo arrancan al principio de la vuelta (si no, a la siguiente)
    if (t.internet && Date.now() - empezo > 5_000) break;
    if (!(await apartarTarea(admin, t))) continue;
    try {
      tareas.push({ id: t.id, ...(await ejecutarTarea(admin, t)) });
    } catch (e) {
      console.error("Tarea falló:", e instanceof Error ? e.message : e);
      tareas.push({ id: t.id, hecho: false, motivo: "error" });
      // Que no se quede sin que lo sepas
      await notificar(admin, t.owner_id, {
        tipo: "tarea_fallo",
        agente: "iris",
        chat: `No pude hacer tu tarea «${citar(t.titulo, 120)}»: algo falló de mi lado. La intento otra vez la próxima vez que toque; si quieres, pídemela aquí.`,
        corto: `No pude hacer tu tarea «${limpiarCorto(t.titulo, 80)}»; la intento la próxima vez.`,
        enlace: "/panel?vista=tareas",
      });
    }
  }

  const { data: pendientes } = await admin
    .from("revisiones")
    .select("id, owner_id, partes, creado_en")
    .is("trabajo_en", null)
    .gte("creado_en", new Date(Date.now() - 36 * 3_600_000).toISOString())
    .order("creado_en", { ascending: true })
    .limit(25);

  const resultados: { id: string; hecho: boolean; motivo: string }[] = [];
  for (const r of !conRevisiones || Date.now() - empezo > TIEMPO ? [] : (pendientes ?? [])) {
    if (Date.now() - empezo > TIEMPO) break;
    // Se aparta primero: así nunca se trabaja dos veces la misma (lo que falte, en la siguiente vuelta)
    const { data: apartada } = await admin.from("revisiones").update({ trabajo_en: new Date().toISOString() }).eq("id", r.id).is("trabajo_en", null).select("id");
    if (!apartada?.length) continue;
    // Si falla la IA (o algo truena), se suelta para que la siguiente vuelta la reintente: una sola vez
    // más y solo si es de las últimas 30 horas (así nunca se queda en un ciclo gastando)
    const soltar = async () => {
      if (!reintentable(r.creado_en) || !(await pasarLimite(`reintento_revision:${r.id}`, 1, 2 * 86_400, false))) return;
      await admin.from("revisiones").update({ trabajo_en: null }).eq("id", r.id);
    };
    try {
      const x = await trabajarPara(admin, { id: String(r.id), owner_id: String(r.owner_id), partes: r.partes });
      resultados.push({ id: String(r.id), ...x });
      if (!x.hecho && x.motivo === FALLA_DE_IA) await soltar();
    } catch (e) {
      console.error("Trabajo por su cuenta falló:", e instanceof Error ? e.message : e);
      resultados.push({ id: String(r.id), hecho: false, motivo: "error" });
      await soltar();
    }
  }
  return NextResponse.json({ tareas, trabajadas: resultados.length, hechas: resultados.filter((x) => x.hecho).length, resultados }, { headers: { "Cache-Control": "no-store" } });
}
