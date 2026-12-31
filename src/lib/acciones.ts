import "server-only";
import { destinosEscritosPorElDueno, loPidioElDueno } from "./intencion";
import { AUTONOMIA, type IdAutonomia, type ModoAutonomia } from "./ajustes";
import { citar } from "./avisos";
import { limpiarCorto, notificar, recordar } from "./notificar";
import { verificarContraReglas, type Regla } from "./cerebro";
import { ErrorPermiso } from "./conexiones/http";
import { APP_POR_ID } from "./conexiones/catalogo";
import type { Herramienta } from "./nucleo-tipos";
import { clienteServicio } from "./supabase/servicio";
import type { Gasto } from "./uso";

/**
 * LO QUE ATENDEL HACE EN TUS APPS (crear, mover o cancelar citas, mandar
 * correos, crear tareas…), según «Qué hace solo» (Ajustes > Autonomía):
 * - Si esa categoría la hace sola, se hace al momento y queda en el historial.
 * - Si no (o si en esa misma respuesta leyó algo de fuera: correos, mensajes
 *   de clientes, datos de apps), NO se hace: queda en «Para aprobar»
 *   (tabla acciones, migración 0023) y se hace con un clic tuyo.
 * - Un correo que saldría solo pasa además por el verificador de Reglas.
 * - Lo que pasa fuera del chat (tareas, trabajo por su cuenta) te lo avisa en
 *   «Avisos de Atendel».
 * - RECETAS (src/lib/movimientos): cuando algo de fuera dispara un movimiento
 *   (un cliente pide cita por WhatsApp), la IA solo EXTRAE datos con un esquema
 *   fijo y el CÓDIGO arma los argumentos ya revisados (día, hora, nombre, un
 *   precio de tu lista). Esas sí pueden hacerse solas aunque vengan de fuera
 *   (`receta: true`), pero siguen «Qué hace solo» y el verificador de Reglas.
 * La tabla solo la escribe el servidor; el dueño la lee y decide.
 */

export type OrigenAccion = "chat" | "tarea" | "trabajo" | "whatsapp";

export type OpcionesAcciones = {
  autonomia: Record<IdAutonomia, ModoAutonomia>;
  origen: OrigenAccion;
  /** true: en este turno ya entró algo de fuera (correo, documento, mensaje, datos de una app). */
  externo: () => boolean;
  zona: string;
  conversacionId?: string | null;
  /** Para revisar lo que sale solo a otras personas (correos). */
  reglas?: Regla[];
  /**
   * Los argumentos los armó el código de una receta fija (src/lib/movimientos) con datos ya
   * revisados, no la IA libre: lo de fuera no frena la acción (sí «Qué hace solo» y las Reglas).
   */
  receta?: boolean;
  /** No avisar «Lo hice por mi cuenta» (quien la llama manda su propio aviso). */
  callado?: boolean;
  /** A dónde va lo que gasta el verificador de Reglas (para que cuente en el límite del trabajo por su cuenta). */
  gasto?: Gasto;
  /**
   * Lo que escribió el dueño: en el chat, sus últimos mensajes; en una Rutina, lo que pidió (nunca si la
   * armó un plan con datos de fuera). Con datos de fuera en la plática, el revisor de intención (src/lib/intencion.ts) compara la acción SOLO contra esto.
   */
  pedidoDelDueno?: readonly string[];
};

const TITULO = Object.fromEntries(AUTONOMIA.map((x) => [x.id, x.titulo])) as Record<string, string>;
/** Lo más que puede esperar tu aprobación a la vez (para que nada llene la lista). */
const MAX_ESPERANDO = 100;
/** De eso, lo más que puede venir de mensajes de clientes (así lo tuyo siempre tiene lugar). */
const MAX_DE_CLIENTES = 30;

/** La categoría con esos argumentos (una cita con invitados manda correos). */
export const categoriaDe = (h: Pick<Herramienta, "hace">, args: Record<string, unknown>) => h.hace?.categoriaDe?.(args) ?? h.hace?.categoria;

/**
 * Un mensaje que le recuerda a alguien un pago (saldo, adeudo, anticipo
 * pendiente) sigue además el interruptor «Recordar pagos pendientes»: aunque
 * mandar correos lo haga solo, si ese está en «Con aprobación», requiere tu aprobación. Se
 * revisa solo el principio del texto (y sin comodines que se puedan atorar).
 */
const COBRO =
  /\b(saldos?|adeudos?|adeuda|adeudas|debes|nos debe|me debe|pagos? pendientes?|pendientes? de pago|anticipos? pendientes?|liquidar|liquides|recordatorios? de pago|falta(?:ba)? (?:el|tu|su) pago)\b/i;
export const hablaDeCobro = (texto: string) => COBRO.test(texto.slice(0, 4000));

/**
 * Lo PESADO: aunque tú lo pidas, siempre espera tu aprobación (dinero, mensajes a varios clientes
 * a la vez y lo que tus Reglas no cubren). Lo demás que tú pides, se hace (lo pidió el dueño el 9 dic:
 * «que solo se lleve a la bandeja cosas que pesen y tengan mucho más valor»).
 */
export const PESADAS: ReadonlySet<string> = new Set(["dinero", "masivos", "nuevo"]);

/** Por qué requiere tu aprobación; null si se puede hacer al momento. */
export async function porQueEspera(h: Pick<Herramienta, "hace">, args: Record<string, unknown>, o: OpcionesAcciones): Promise<string | null> {
  const categoria = categoriaDe(h, args);
  if (!categoria) return "no se sabe qué tipo de acción es";
  // Lo que TÚ le pides (en el chat o en tus Rutinas) no sigue «Autonomía»: eso es para lo que hace sin que se lo pidas
  const loPidesTu = (o.origen === "chat" || o.origen === "tarea") && !PESADAS.has(categoria);
  if (!loPidesTu && o.autonomia[categoria as IdAutonomia] !== "solo") return `es de «${TITULO[categoria] ?? "algo nuevo"}», y está configurado para requerir tu aprobación`;
  // Seguridad: si en la plática hay algo de fuera (un correo, un mensaje), una orden escondida ahí nunca se hace sola.
  // Pero si TÚ la pediste claramente (lo revisa otra IA que solo ve lo que escribiste), en el chat o en tu Rutina se hace directo
  if (!o.receta && o.externo()) {
    if (loPidesTu && o.pedidoDelDueno?.length) {
      let resumen = "";
      try {
        resumen = h.hace?.resumen(args, o.zona) ?? "";
      } catch {
        resumen = "";
      }
      const sale = h.hace?.textoQueSale?.(args) ?? "";
      // Todo lo que de verdad va a hacer (no un resumen): si es demasiado para revisarlo, espera
      const completo = JSON.stringify({ resumen, datos: args, texto_que_sale: sale });
      if (
        resumen &&
        completo.length <= 4500 &&
        // 1. Sin IA: los correos, enlaces y teléfonos tienen que estar en lo que escribiste
        destinosEscritosPorElDueno(o.pedidoDelDueno, args) &&
        // 2. El revisor (solo ve tu mensaje y la acción completa)
        (await loPidioElDueno(o.pedidoDelDueno, completo, o.gasto))
      ) {
        // 3. Lo que le llega a otra persona, además, con tus Reglas
        if (sale.trim()) {
          const v = await verificarContraReglas(sale, o.reglas ?? [], o.gasto, { estricto: true }).catch(() => ({ ok: false, problemas: ["no se pudo revisar contra tus Reglas"] }));
          if (!v.ok) return `no cuadra con tus Reglas (${v.problemas.map((p) => citar(p, 150)).join("; ") || "revísalo"})`;
        }
        return null;
      }
    }
    return "en esta conversación hay cosas de fuera (correos, mensajes o datos de tus apps) y no me quedó claro que tú pediste esto";
  }
  // En el chat estás ahí: lo que pediste se hace y lo ves al momento
  if (loPidesTu && o.origen === "chat") return null;
  // Lo que les llega a otras personas pasa por el verificador de Reglas antes de salir solo
  const sale = h.hace?.textoQueSale?.(args) ?? "";
  if (!loPidesTu && hablaDeCobro(sale) && o.autonomia.pagos !== "solo") return `le recuerda un pago a alguien, y «${TITULO.pagos}» está configurado para requerir tu aprobación`;
  if (sale.trim()) {
    const v = await verificarContraReglas(sale, o.reglas ?? [], o.gasto, { estricto: true }).catch(() => ({ ok: false, problemas: ["no se pudo revisar contra tus Reglas"] }));
    if (!v.ok) return `no cuadra con tus Reglas (${v.problemas.map((p) => citar(p, 150)).join("; ") || "revísalo"})`;
  }
  return null;
}

/** Deja la acción en espera de tu aprobación. Regresa su id, o null si no se pudo. */
export async function guardarPendiente(dueno: string, h: Herramienta, args: Record<string, unknown>, resumen: string, motivo: string, o: OpcionesAcciones): Promise<string | null> {
  const admin = clienteServicio();
  if (!admin || !h.hace) return null;
  const { count } = await admin.from("acciones").select("id", { count: "exact", head: true }).eq("owner_id", dueno).eq("estado", "esperando");
  if ((count ?? 0) >= MAX_ESPERANDO) return null;
  if (o.origen === "whatsapp") {
    const { count: deClientes } = await admin.from("acciones").select("id", { count: "exact", head: true }).eq("owner_id", dueno).eq("estado", "esperando").eq("origen", "whatsapp");
    if ((deClientes ?? 0) >= MAX_DE_CLIENTES) return null;
  }
  const { data, error } = await admin
    .from("acciones")
    .insert({
      owner_id: dueno,
      herramienta: h.nombre,
      app: h.app,
      categoria: categoriaDe(h, args),
      args,
      resumen: resumen.slice(0, 500),
      motivo: motivo.slice(0, 300),
      origen: o.origen,
      conversacion_id: o.conversacionId ?? null,
    })
    .select("id")
    .single();
  if (error || !data) return null;
  const id = String(data.id);
  // Si en 24 horas sigue esperando, te lo recuerda (si ya lo resolviste, no sale)
  await recordar(admin, dueno, {
    tipo: "accion_sigue_esperando",
    agente: "iris",
    corto: `Sigue en espera de tu aprobación: ${limpiarCorto(resumen, 200)}.`,
    enlace: `/panel?aprobar=${id}`,
    minutos: 24 * 60,
    revisar: `accion:${id}`,
    clave: `espera24:${id}`,
  });
  return id;
}

/** Lo que se hizo al momento (para el historial). */
export async function registrarHecha(dueno: string, h: Herramienta, args: Record<string, unknown>, resumen: string, resultado: string, o: OpcionesAcciones) {
  const admin = clienteServicio();
  if (!admin || !h.hace) return;
  await admin.from("acciones").insert({
    owner_id: dueno,
    herramienta: h.nombre,
    app: h.app,
    categoria: categoriaDe(h, args),
    args,
    resumen: resumen.slice(0, 500),
    origen: o.origen,
    estado: "hecha",
    resultado: resultado.slice(0, 2000),
    resuelto_en: new Date().toISOString(),
    conversacion_id: o.conversacionId ?? null,
  });
}

/** Una app pide un permiso nuevo para hacer algo: te avisa una vez al día por app, con el botón para volver a conectarla. */
async function avisarPermisos(dueno: string, e: ErrorPermiso, agente: "lola" | "clara" | "victor" | "iris") {
  const admin = clienteServicio();
  if (!admin) return;
  const app = /^[a-z_]{2,40}$/.test(e.app) ? e.app : "";
  const nombre = (APP_POR_ID as Record<string, { nombre: string } | undefined>)[app]?.nombre ?? "Una de tus apps";
  // El permiso de hacer cosas se pide la primera vez que hace falta (e.enlace): «Dar permiso», no «volver a conectar»
  const darPermiso = typeof e.enlace === "string" && e.enlace.startsWith("/panel?conectar=");
  const conectar = darPermiso ? e.enlace! : app ? `/panel?conectar=${app}` : "/panel?vista=negocio&tab=apps";
  await notificar(admin, dueno, {
    tipo: "app_permisos",
    agente,
    chat: darPermiso
      ? `Para ${citar(e.que, 80)} necesito tu permiso en ${nombre} (se da una sola vez): [Dar permiso](${conectar})`
      : `${nombre} no me dio permiso para ${citar(e.que, 80)}. Vuelve a conectarla para darle ese permiso: [Volver a conectar](${conectar})`,
    corto: darPermiso ? `${nombre}: necesito tu permiso para ${limpiarCorto(e.que, 60)}.` : `${nombre} necesita un permiso nuevo (${limpiarCorto(e.que, 60)}). Vuelve a conectarla.`,
    enlace: conectar,
    clave: `permisos:${app || "app"}:${new Date().toISOString().slice(0, 10)}`,
  });
}

/** Lo que pasó con una acción: hecha (con lo que dijo la app), esperando tu aprobación (con su id) o no se pudo ni guardar. */
export type DesenlaceAccion = { estado: "hecho"; resultado: string } | { estado: "esperando"; id: string; motivo: string } | { estado: "no_guardada" };

/**
 * Una herramienta que HACE algo, con la regla de «Qué hace solo» encima, y lo que pasó (para los
 * movimientos, que arman su propio aviso). `hacer` la corre de verdad (con el token de la persona).
 */
export async function hacerOEsperarDetalle(
  dueno: string,
  h: Herramienta,
  args: Record<string, unknown>,
  o: OpcionesAcciones,
  hacer: () => Promise<string>,
  agente: "lola" | "clara" | "victor" | "iris",
): Promise<DesenlaceAccion> {
  // Si los datos no sirven, se lanza el porqué (ErrorArgs) y nada se guarda
  const resumen = h.hace!.resumen(args, o.zona);
  const espera = await porQueEspera(h, args, o);
  if (espera) {
    const id = await guardarPendiente(dueno, h, args, resumen, espera, o);
    if (!id) return { estado: "no_guardada" };
    if (o.origen !== "chat") {
      const admin = clienteServicio();
      if (admin)
        await notificar(admin, dueno, {
          tipo: "accion_espera_ok",
          agente,
          chat: `Necesito tu aprobación para esto: ${citar(resumen, 400)}.\n\nTe pregunto porque ${espera}.\n\n[Aprobar y hacer](/panel?aprobar=${id})`,
          corto: `Necesito tu aprobación para: ${limpiarCorto(resumen, 200)}.`,
          enlace: `/panel?aprobar=${id}`,
        });
    }
    return { estado: "esperando", id, motivo: espera };
  }
  let resultado: string;
  try {
    resultado = await hacer();
  } catch (e) {
    // Fuera del chat nadie lo ve: si la app pide permisos nuevos, te avisa (una vez al día por app)
    if (e instanceof ErrorPermiso && o.origen !== "chat") await avisarPermisos(dueno, e, agente);
    throw e;
  }
  await registrarHecha(dueno, h, args, resumen, resultado, o);
  if (o.origen !== "chat" && !o.callado) {
    const admin = clienteServicio();
    if (admin)
      await notificar(admin, dueno, {
        tipo: "hizo_solo",
        agente,
        chat: `Hice esto por mi cuenta: ${citar(resumen, 400)}.\n\n${citar(resultado, 500)}`,
        corto: `Hice esto por mi cuenta: ${limpiarCorto(resumen, 200)}.`,
      });
  }
  return { estado: "hecho", resultado };
}

/**
 * Una herramienta que HACE algo, con la regla de «Qué hace solo» encima.
 * Al modelo le regresa "HECHO: …" o "NO SE HIZO TODAVÍA: …" para que nunca diga que hizo
 * algo que no se hizo.
 */
export async function hacerOEsperar(
  dueno: string,
  h: Herramienta,
  args: Record<string, unknown>,
  o: OpcionesAcciones,
  hacer: () => Promise<string>,
  agente: "lola" | "clara" | "victor" | "iris",
): Promise<string> {
  const d = await hacerOEsperarDetalle(dueno, h, args, o, hacer, agente);
  if (d.estado === "no_guardada") return "NO SE HIZO: no pude dejarlo listo para su aprobación (algo falló al guardarlo o ya hay demasiadas cosas esperando). Díselo en una frase.";
  if (d.estado === "esperando")
    return `NO SE HIZO TODAVÍA: quedó esperando el OK del dueño («${h.hace!.resumen(args, o.zona)}»), porque ${d.motivo}. Dile en una frase que lo dejaste listo y pon, en una línea aparte, este botón tal cual: [Aprobar y hacer](/panel?aprobar=${d.id}) — con un clic se hace. No digas que ya se hizo.`;
  return `HECHO: ${d.resultado}`;
}
