import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cargarCuenta } from "../cuenta";
import { tieneEnlace } from "../datos-fuera";
import { ErrorArgs } from "../conexiones/http";
import type { Herramienta } from "../nucleo-tipos";
import { pasarLimite } from "../seguridad";
import { clienteServicio } from "../supabase/servicio";
import { BOTON_BAJA, NUMERO, crearPlantilla, estadoPlantilla, mandarPlantilla, textoPlantilla, type DefPlantilla } from "./cloud";

/**
 * ATENDEL LE ESCRIBE PRIMERO A TUS CLIENTES por el WhatsApp del negocio: pedirles una reseña,
 * invitarlos a regresar o mandarles un aviso o promoción. Fuera de las 24 horas WhatsApp solo
 * deja mandar PLANTILLAS que Meta aprueba: Atendel las pide solas la primera vez (en la cuenta
 * de WhatsApp Business del negocio) y, en cuanto Meta las aprueba, ya salen.
 *
 * Cuidados (Meta y la confianza de tus clientes):
 * - Solo a quien ya le escribió al negocio por WhatsApp (nunca a un número que no llegó solo).
 * - Nunca a quien pidió su baja (tocó «Ya no quiero mensajes» o escribió BAJA): queda en
 *   bajas_whatsapp y Aura se lo confirma.
 * - Como mucho uno de estos por cliente cada 7 días, 100 clientes por envío y 5 envíos al día.
 * - A más de un cliente, o un aviso o promoción: SIEMPRE con tu aprobación (categoría
 *   «masivos», fija). A un solo cliente (reseña o invitar a regresar): sigue «Dar seguimiento».
 * - El aviso no lleva enlaces y la reseña solo enlaces de Google o Facebook.
 */

export const TIPOS_ESCRIBIR = ["resena", "regreso", "aviso", "huecos", "extranamos", "seguimiento"] as const;
export type TipoEscribir = (typeof TIPOS_ESCRIBIR)[number];

/** Las plantillas (Meta no deja que el texto empiece o termine con una variable). */
export const PLANTILLAS_CLIENTES: Record<TipoEscribir, DefPlantilla> = {
  resena: {
    nombre: "atendel_pedir_resena",
    categoria: "MARKETING",
    cuerpo: "Hola {{1}}, gracias por visitar {{2}}. Nos ayudaría mucho tu opinión y toma un minuto: {{3}} Gracias por tu tiempo.",
    ejemplo: ["Ana", "Clínica Sonrisa", "https://g.page/r/clinica-sonrisa/review"],
    maximos: [30, 60, 200],
    baja: true,
  },
  regreso: {
    nombre: "atendel_te_esperamos",
    categoria: "MARKETING",
    cuerpo: "Hola {{1}}, en {{2}} nos dio gusto atenderte. ¿Quieres agendar tu próxima cita? Contéstanos por aquí y te damos horario.",
    ejemplo: ["Ana", "Clínica Sonrisa"],
    maximos: [30, 60],
    baja: true,
  },
  aviso: {
    nombre: "atendel_aviso_clientes",
    categoria: "MARKETING",
    cuerpo: "Hola {{1}}, {{2}} tiene un aviso para ti: {{3}} Si tienes dudas, contéstanos por aquí.",
    ejemplo: ["Ana", "Clínica Sonrisa", "este mes la limpieza dental tiene 20% de descuento."],
    maximos: [30, 60, 300],
    baja: true,
  },
  // Llenar huecos (src/lib/movimientos/huecos.ts): un espacio que se liberó
  huecos: {
    nombre: "atendel_espacio_libre",
    categoria: "MARKETING",
    cuerpo: "Hola {{1}}, en {{2}} tenemos espacio {{3}}. ¿Te gustaría apartarlo? Contéstanos por aquí y te lo guardamos.",
    ejemplo: ["Ana", "Clínica Sonrisa", "mañana jueves a las 10:00 o a las 17:00"],
    maximos: [30, 60, 120],
    baja: true,
  },
  // Traer de vuelta a quien dejó de venir (capa 2, src/lib/movimientos/regreso.ts)
  extranamos: {
    nombre: "atendel_te_extranamos",
    categoria: "MARKETING",
    cuerpo: "Hola {{1}}, en {{2}} te extrañamos. ¿Cómo has estado? Si quieres volver, contéstanos por aquí y te buscamos un horario que te acomode.",
    ejemplo: ["Ana", "Clínica Sonrisa"],
    maximos: [30, 60],
    baja: true,
  },
  // Seguimiento a lo cotizado que se quedó en «lo pienso» (capa 2, src/lib/whatsapp/casos.ts)
  seguimiento: {
    nombre: "atendel_seguimiento",
    categoria: "MARKETING",
    cuerpo: "Hola {{1}}, en {{2}} seguimos pendientes de lo que platicamos. ¿Lo pudiste pensar? Si tienes dudas o quieres apartar, contéstanos por aquí.",
    ejemplo: ["Ana", "Taller Hernández"],
    maximos: [30, 60],
    baja: true,
  },
};

const NOMBRE_TIPO: Record<TipoEscribir, string> = {
  resena: "pedirle su reseña",
  regreso: "invitarlo a regresar",
  aviso: "mandarle un aviso",
  huecos: "ofrecerle un horario libre",
  extranamos: "decirle que lo extrañan e invitarlo a volver",
  seguimiento: "darle seguimiento a lo que se le cotizó",
};
const MAX_POR_ENVIO = 100;
const ENVIOS_POR_DIA = 5;
const DIAS_ENTRE_MENSAJES = 7;
/** Tiempo para mandar (la herramienta tiene su propio tope). */
const TIEMPO_MS = 40_000;

/** Solo enlaces de reseñas de Google o Facebook. */
const HOSTS_RESENA = new Set(["g.page", "search.google.com", "www.google.com", "google.com", "maps.google.com", "maps.app.goo.gl", "www.facebook.com", "facebook.com", "m.facebook.com"]);
/** Enlaces disfrazados (dominios sueltos, «punto com», acortadores): el aviso no lleva ninguno. */
const ENLACE_SUELTO = /\b[a-z0-9-]{1,63}\s?(?:\.|\[\.\]|\s(?:punto|dot)\s)\s?(?:com|net|org|mx|io|co|me|ly|app|shop|store|link|site|info|biz|gg|to|xyz)\b|\b(?:wa\.me|t\.me|bit\.ly|tinyurl|linktr\.ee)\b/i;

/** ¿El cliente pidió su baja? Solo si el mensaje es eso y nada más (corto). */
const BAJA = /^(?:baja|stop|alto|cancelar suscripci[oó]n|ya no quiero (?:recibir )?(?:mensajes|promociones|avisos)|no quiero (?:recibir )?(?:mensajes|promociones|avisos)|no me (?:escriban|manden) m[aá]s(?: mensajes)?)[.!¡ ]*$/i;
export const esBaja = (texto: string) => {
  const t = texto.trim().slice(0, 80);
  return t.toLowerCase() === BOTON_BAJA.toLowerCase() || BAJA.test(t);
};

/** Apunta la baja de ese cliente (de ahí en adelante no le llega ningún aviso ni promoción). */
export async function darDeBaja(admin: SupabaseClient, dueno: string, telefono: string): Promise<void> {
  if (!NUMERO.test(telefono)) return;
  const { error } = await admin.from("bajas_whatsapp").upsert({ owner_id: dueno, telefono }, { onConflict: "owner_id,telefono", ignoreDuplicates: true });
  if (error) console.error("Bajas: no se guardó", { code: error.code, message: error.message });
}

export const CONFIRMA_BAJA = "Listo, ya no te mandaremos avisos ni promociones. Si nos escribes, con gusto te contestamos.";

/** El primer nombre, limpio (es lo que el cliente puso en su WhatsApp): solo letras. */
export const primerNombre = (n: unknown) =>
  (typeof n === "string" ? n : "")
    .trim()
    .split(/\s+/)[0]
    .replace(/[^\p{L}'-]/gu, "")
    .slice(0, 30);

/** El enlace de reseñas, si es de Google o Facebook (https). */
export function enlaceResena(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 200) return null;
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" && HOSTS_RESENA.has(u.hostname.toLowerCase()) && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
}

type Args = { tipo: TipoEscribir; telefonos: string[]; todos: boolean; mensaje: string; enlace: string };

/** Los argumentos revisados (lanza ErrorArgs con lo que falta, en español). */
export function leerArgs(a: Record<string, unknown>): Args {
  const tipo = TIPOS_ESCRIBIR.find((t) => t === a.tipo);
  if (!tipo) throw new ErrorArgs("Dime qué le mando: «resena» (pedirle su reseña), «regreso» (invitarlo a regresar), «extranamos» (decirle que lo extrañan), «aviso» o «huecos» (ofrecerle un horario libre).");
  const todos = a.todos === true;
  const telefonos = [...new Set((Array.isArray(a.telefonos) ? a.telefonos : []).slice(0, 500).map((t) => String(t).replace(/\D/g, "")))].filter((t) => NUMERO.test(t));
  if (!todos && !telefonos.length) throw new ErrorArgs("Dime a quién: sus números (como salen en whatsapp_clientes) o todos: true.");
  let mensaje = "";
  if (tipo === "aviso") {
    mensaje = typeof a.mensaje === "string" ? a.mensaje.replace(/\s+/g, " ").trim() : "";
    if (mensaje.length < 5 || mensaje.length > 300) throw new ErrorArgs("El aviso tiene que tener entre 5 y 300 caracteres.");
    if (tieneEnlace(mensaje) || ENLACE_SUELTO.test(mensaje)) throw new ErrorArgs("El aviso no puede llevar enlaces.");
  }
  if (tipo === "huecos") {
    mensaje = typeof a.mensaje === "string" ? a.mensaje.replace(/\s+/g, " ").trim() : "";
    if (mensaje.length < 5 || mensaje.length > 120) throw new ErrorArgs("Dime cuándo es el horario libre (por ejemplo «mañana jueves a las 10:00 o a las 17:00»), hasta 120 caracteres.");
    if (tieneEnlace(mensaje) || ENLACE_SUELTO.test(mensaje)) throw new ErrorArgs("El horario no puede llevar enlaces.");
    // La propuesta de la tarde trae hasta cuándo sirve: si se aprueba cuando ese horario ya empezó, no sale
    const vence = typeof a.vence === "string" ? Date.parse(a.vence) : Number.NaN;
    if (Number.isFinite(vence) && Date.now() >= vence) throw new ErrorArgs("No mandé nada: esos horarios ya empezaron. En la tarde te propongo los de mañana.");
  }
  let enlace = "";
  if (tipo === "resena") {
    enlace = enlaceResena(a.enlace) ?? "";
    if (!enlace) throw new ErrorArgs("Para pedir reseñas necesito el enlace de tus reseñas de Google o Facebook (empieza con https://).");
  }
  return { tipo, telefonos, todos, mensaje, enlace };
}

const variables = (x: Args, nombre: string, negocio: string) => [nombre || "de nuevo", negocio, ...(x.tipo === "resena" ? [x.enlace] : x.tipo === "aviso" || x.tipo === "huecos" ? [x.mensaje] : [])];

/** Las personas que le han escrito al negocio por WhatsApp: el último nombre que usaron y cuándo. */
async function quienesHanEscrito(admin: SupabaseClient, dueno: string): Promise<Map<string, { nombre: string; ultimo: string }>> {
  const { data } = await admin
    .from("whatsapp_mensajes")
    .select("telefono, nombre, creado_en")
    .eq("owner_id", dueno)
    .eq("direccion", "entrante")
    .order("creado_en", { ascending: false })
    .limit(5000);
  const r = new Map<string, { nombre: string; ultimo: string }>();
  for (const f of data ?? []) {
    const t = String(f.telefono);
    if (!r.has(t)) r.set(t, { nombre: typeof f.nombre === "string" ? f.nombre : "", ultimo: String(f.creado_en) });
    else if (!r.get(t)!.nombre && typeof f.nombre === "string") r.get(t)!.nombre = f.nombre;
  }
  return r;
}

/**
 * VENTAS PERDIDAS: quienes escribieron por WhatsApp en esos días y no tienen
 * cita (ni una próxima, ni una agendada en el último mes), para darles
 * seguimiento. Sin IA: solo los mensajes y las citas que agendó Aura.
 */
export async function quienesNoAgendaron(admin: SupabaseClient, dueno: string, dias = 7): Promise<Map<string, { nombre: string; ultimo: string }>> {
  const ahora = Date.now();
  const [todos, recientes, proximas] = await Promise.all([
    quienesHanEscrito(admin, dueno),
    admin.from("citas_whatsapp").select("telefono").eq("owner_id", dueno).gte("creado_en", new Date(ahora - 30 * 86_400_000).toISOString()).limit(10_000),
    admin.from("citas_whatsapp").select("telefono").eq("owner_id", dueno).eq("estado", "activa").gte("inicio", new Date(ahora).toISOString()).limit(10_000),
  ]);
  const conCita = new Set([...(recientes.data ?? []), ...(proximas.data ?? [])].map((f) => String(f.telefono)));
  const desde = ahora - dias * 86_400_000;
  const r = new Map<string, { nombre: string; ultimo: string }>();
  for (const [t, c] of todos) if (new Date(c.ultimo).getTime() >= desde && !conCita.has(t)) r.set(t, c);
  return r;
}

export async function conBaja(admin: SupabaseClient, dueno: string): Promise<Set<string>> {
  const { data } = await admin.from("bajas_whatsapp").select("telefono").eq("owner_id", dueno).limit(10_000);
  return new Set((data ?? []).map((f) => String(f.telefono)));
}

async function recibieronHace(admin: SupabaseClient, dueno: string): Promise<Set<string>> {
  const { data } = await admin
    .from("whatsapp_mensajes")
    .select("telefono")
    .eq("owner_id", dueno)
    .in(
      "plantilla",
      Object.values(PLANTILLAS_CLIENTES).map((p) => p.nombre),
    )
    .gte("creado_en", new Date(Date.now() - DIAS_ENTRE_MENSAJES * 86_400_000).toISOString())
    .limit(10_000);
  return new Set((data ?? []).map((f) => String(f.telefono)));
}

const limpio = (s: string, max: number) => s.replace(/[\r\n\t]+/g, " ").replace(/[<>]/g, "").trim().slice(0, max);

/** Para el chat: tus clientes de WhatsApp (solo lectura). */
export const whatsappClientes: Herramienta = {
  nombre: "whatsapp_clientes",
  descripcion:
    "Lista a los clientes que le han escrito al negocio por WhatsApp (nombre como lo pusieron en su WhatsApp, número, cuándo escribieron por última vez y si pidieron no recibir mensajes). Con sin_cita: true, solo quienes escribieron en los últimos días y NO agendaron (ventas perdidas, para darles seguimiento). Sirve para elegir a quién escribirle con whatsapp_escribir_a_clientes. Solo lectura.",
  app: "whatsapp_business",
  agentes: ["lola", "victor"],
  esquema: {
    type: "object",
    properties: {
      buscar: { type: "string", description: "Parte del nombre o del número (opcional)." },
      sin_cita: { type: "boolean", description: "Solo quienes escribieron en los últimos días y no tienen cita (ni próxima ni agendada en el último mes)." },
      dias: { type: "integer", minimum: 1, maximum: 60, description: "Con sin_cita: cuántos días atrás. Por defecto 7." },
      limite: { type: "integer", minimum: 1, maximum: 100, description: "Cuántos. Por defecto 30." },
    },
  },
  async ejecutar(args, ctx) {
    const admin = clienteServicio();
    if (!admin || !ctx.dueno) return "No pude leer tus clientes de WhatsApp en este momento.";
    const sinCita = args.sin_cita === true;
    const dias = Math.min(60, Math.max(1, Number(args.dias) || 7));
    const [todos, bajas] = await Promise.all([sinCita ? quienesNoAgendaron(admin, ctx.dueno, dias) : quienesHanEscrito(admin, ctx.dueno), conBaja(admin, ctx.dueno)]);
    if (!todos.size)
      return sinCita
        ? `Nadie se quedó sin cita: todos los que escribieron en los últimos ${dias} días ya tienen una (o nadie escribió).`
        : "Todavía nadie le ha escrito al negocio por WhatsApp (o tu WhatsApp aún no está conectado).";
    const q = typeof args.buscar === "string" ? args.buscar.trim().toLowerCase().slice(0, 40) : "";
    const qNum = q.replace(/\D/g, "");
    const limite = Math.min(100, Math.max(1, Number(args.limite) || 30));
    const fecha = new Intl.DateTimeFormat("es-MX", { timeZone: ctx.zona ?? "America/Mexico_City", day: "numeric", month: "short" });
    const filas = [...todos.entries()]
      .filter(([t, c]) => !q || c.nombre.toLowerCase().includes(q) || (qNum.length >= 3 && t.includes(qNum)))
      .slice(0, limite)
      .map(([t, c]) => `- ${limpio(c.nombre, 40) || "(sin nombre)"} · ${t} · escribió el ${fecha.format(new Date(c.ultimo))}${bajas.has(t) ? " · pidió no recibir mensajes" : ""}`);
    if (!filas.length) return `No encontré clientes con «${limpio(q, 40)}».`;
    const titulo = sinCita ? `Escribieron en los últimos ${dias} días y no agendaron (${filas.length} de ${todos.size}):` : `Clientes que te han escrito por WhatsApp (${filas.length} de ${todos.size}):`;
    return [titulo, ...filas].join("\n");
  },
};

/** Para el chat: escribirles primero (con plantilla aprobada por Meta). */
export const whatsappEscribirAClientes: Herramienta = {
  nombre: "whatsapp_escribir_a_clientes",
  descripcion:
    "LE ESCRIBE PRIMERO por WhatsApp a clientes que ya le escribieron al negocio, con una plantilla aprobada por Meta: «resena» (pedirle su reseña; necesita el enlace de reseñas de Google o Facebook), «regreso» (invitarlo a agendar otra vez), «extranamos» (a quien dejó de venir: «te extrañamos», y se le busca un horario que le acomode), «aviso» (un aviso o promoción del dueño, sin enlaces, hasta 300 caracteres), «huecos» (ofrecerle un horario libre; mensaje = cuándo, por ejemplo «mañana jueves a las 10:00 o a las 17:00», hasta 120 caracteres) o «seguimiento» (a quien se le cotizó y dijo «lo pienso»: «¿lo pudiste pensar?»). A quienes pidieron no recibir mensajes nunca les llega, y a nadie más de uno de estos cada 7 días. Elige los números con whatsapp_clientes o usa todos: true. La primera vez Atendel le pide a Meta aprobar la plantilla (de minutos a un día).",
  app: "whatsapp_business",
  agentes: ["lola", "victor"],
  esquema: {
    type: "object",
    properties: {
      tipo: { type: "string", enum: [...TIPOS_ESCRIBIR] },
      telefonos: { type: "array", items: { type: "string" }, maxItems: 500, description: "Números de los clientes (como salen en whatsapp_clientes)." },
      todos: { type: "boolean", description: "true para todos los clientes que te han escrito (hasta 100 por envío)." },
      mensaje: { type: "string", description: "Para «aviso»: el aviso, sin enlaces (5 a 300 caracteres). Para «huecos»: cuándo es el horario libre (hasta 120)." },
      enlace: { type: "string", description: "Solo para «resena»: el enlace de tus reseñas de Google o Facebook." },
    },
    required: ["tipo"],
  },
  hace: {
    categoria: "seguimiento",
    // A varios clientes, un aviso o promoción, u ofrecer horarios libres: siempre con tu aprobación
    categoriaDe: (a) => (a.todos === true || (Array.isArray(a.telefonos) && a.telefonos.length > 1) || a.tipo === "aviso" || a.tipo === "huecos" ? "masivos" : "seguimiento"),
    textoQueSale: (a) => ((a.tipo === "aviso" || a.tipo === "huecos") && typeof a.mensaje === "string" ? a.mensaje : ""),
    resumen: (a) => {
      const x = leerArgs(a);
      const quienes = x.todos ? "todos tus clientes de WhatsApp (hasta 100)" : x.telefonos.length === 1 ? `+${x.telefonos[0]}` : `${x.telefonos.length} clientes`;
      return `Escribirle por WhatsApp a ${quienes} para ${NOMBRE_TIPO[x.tipo]}: «${textoPlantilla(PLANTILLAS_CLIENTES[x.tipo], variables(x, "[nombre]", "[tu negocio]"))}»`.slice(0, 480);
    },
  },
  async ejecutar(args, ctx) {
    const x = leerArgs(args);
    const admin = clienteServicio();
    const dueno = ctx.dueno;
    if (!admin || !dueno) throw new ErrorArgs("No pude usar tu WhatsApp en este momento.");
    const def = PLANTILLAS_CLIENTES[x.tipo];
    const { data: numero } = await admin.from("whatsapp_numeros").select("phone_number_id, waba_id").eq("owner_id", dueno).order("creado_en", { ascending: false }).limit(1).maybeSingle();
    if (!numero?.phone_number_id || !numero.waba_id) throw new ErrorArgs("No encontré tu número de WhatsApp Business: conéctalo en Tu negocio › Apps.");
    const token = (await ctx.token()).access_token;

    // La plantilla: la primera vez se le pide a Meta
    const estado = await estadoPlantilla(token, String(numero.waba_id), def.nombre);
    if (estado === "no_existe") {
      const pedida = await crearPlantilla(token, String(numero.waba_id), def);
      return pedida
        ? `No mandé nada todavía: es la primera vez, así que le pedí a Meta aprobar este mensaje («${def.nombre}»). Suele tardar de minutos a un día; en cuanto lo apruebe, pídemelo otra vez.`
        : "No pude pedirle a Meta el mensaje (revisa que tu conexión con Meta tenga el permiso de WhatsApp Business).";
    }
    if (estado === "en_revision") return "No mandé nada: Meta todavía está revisando este mensaje. Pídemelo otra vez en un rato.";
    if (estado === "rechazada") return `No mandé nada: Meta no aprobó este mensaje («${def.nombre}»). Puedes revisarlo en tu WhatsApp Manager.`;
    if (estado !== "aprobada") throw new ErrorArgs("Meta no respondió. Intenta en un momento.");

    // A quién: solo a quien ya te escribió, sin bajas ni a quien ya recibió uno esta semana
    const [escribieron, bajas, recientes, cuenta] = await Promise.all([quienesHanEscrito(admin, dueno), conBaja(admin, dueno), recibieronHace(admin, dueno), cargarCuenta(admin, dueno)]);
    const pedidos = x.todos ? [...escribieron.keys()] : x.telefonos;
    const noConocidos = pedidos.filter((t) => !escribieron.has(t)).length;
    const conBajaN = pedidos.filter((t) => escribieron.has(t) && bajas.has(t)).length;
    const yaRecibieron = pedidos.filter((t) => escribieron.has(t) && !bajas.has(t) && recientes.has(t)).length;
    const listos = pedidos.filter((t) => escribieron.has(t) && !bajas.has(t) && !recientes.has(t));
    const ahora = listos.slice(0, MAX_POR_ENVIO);
    const fuera = [
      noConocidos ? `${noConocidos} no te han escrito por WhatsApp (a esos no se les puede escribir primero)` : "",
      conBajaN ? `${conBajaN} pidieron no recibir mensajes` : "",
      yaRecibieron ? `${yaRecibieron} ya recibieron uno en los últimos ${DIAS_ENTRE_MENSAJES} días` : "",
      listos.length > ahora.length ? `${listos.length - ahora.length} quedan para otro envío (son ${MAX_POR_ENVIO} por envío)` : "",
    ].filter(Boolean);
    if (!ahora.length) return `No mandé nada: ${fuera.join("; ") || "no hay a quién"}.`;
    if (!(await pasarLimite(`escribir_primero:${dueno}`, ENVIOS_POR_DIA, 86_400, false))) return `No mandé nada: ya van ${ENVIOS_POR_DIA} envíos hoy. Mañana puedes mandar más.`;

    const negocio = limpio(cuenta.negocio || "", 60) || "tu negocio";
    const empezo = Date.now();
    let mandados = 0;
    let fallidos = 0;
    let vencida = false;
    for (const t of ahora) {
      if (Date.now() - empezo > TIEMPO_MS) break;
      const vars = variables(x, primerNombre(escribieron.get(t)?.nombre), negocio);
      const envio = await mandarPlantilla({ token, phoneNumberId: String(numero.phone_number_id), a: t, def, variables: vars });
      if (!envio.ok) {
        fallidos++;
        if (envio.vencida) {
          vencida = true;
          break;
        }
        continue;
      }
      mandados++;
      const { error } = await admin.from("whatsapp_mensajes").insert({
        owner_id: dueno,
        telefono: t,
        nombre: limpio(escribieron.get(t)?.nombre ?? "", 120) || null,
        direccion: "saliente",
        texto: textoPlantilla(def, vars).slice(0, 4096),
        wa_id: envio.waId,
        estado: "enviado",
        autor: "lola",
        plantilla: def.nombre,
      });
      if (error) console.error("Escribir primero: no se guardó lo que salió", { code: error.code, message: error.message });
    }
    const faltaron = ahora.length - mandados - fallidos;
    if (!mandados) return `No pude mandar ninguno${vencida ? ": tu conexión con Meta venció (vuelve a conectarla en Tu negocio › Apps)" : " (WhatsApp no los aceptó). Intenta en un momento"}.`;
    return [
      `Listo: le escribí a ${mandados === 1 ? "1 cliente" : `${mandados} clientes`} por WhatsApp para ${NOMBRE_TIPO[x.tipo]}.`,
      fallidos ? `${fallidos} no se pudieron mandar.` : "",
      vencida ? "Tu conexión con Meta venció: vuelve a conectarla en Tu negocio › Apps." : "",
      faltaron > 0 ? `${faltaron} se quedaron sin mandar por tiempo: pídemelo otra vez para seguir.` : "",
      fuera.length ? `No les escribí a: ${fuera.join("; ")}.` : "",
    ]
      .filter(Boolean)
      .join(" ");
  },
};
