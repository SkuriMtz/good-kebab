import { esIdAgente, type IdAgente } from "./agentes";
import { nombreRemitente } from "@/components/panel/remitente";
import { verEn } from "./ver-en";

/**
 * HECHO: lo que el equipo ya terminó. En /panel sale de datos de verdad:
 * cada cosa que la persona le pidió a su equipo en el chat y que ya tiene
 * respuesta (el pedido y el principio de la respuesta), y los correos que
 * Altair resumió. Nada se inventa: sin conversaciones, la lista está vacía.
 */

export type ItemHecho = {
  id: string;
  /** Cuándo quedó hecho (ISO). */
  en: string;
  agente: IdAgente;
  titulo: string;
  detalle?: string;
  /** Las apps que usó (IdApp), si se sabe. */
  apps?: string[];
  /** Salió con tu aprobación (Bandeja › Para aprobar) o lo revisaste tú (Para revisar). */
  aprobado?: boolean;
  /** El archivo que entregó, si hubo, y dónde se descarga. */
  archivo?: string;
  archivoHref?: string;
  href?: string;
  /** «Ver en…»: el lugar de la app de verdad donde quedó (solo dominios de la lista de ver-en.ts). */
  externo?: { href: string; app: string };
};

type Msj = { conversacion_id: string; rol: string; contenido: string; agente: string | null; creado_en: string };
type Conv = { id: string; agente: string | null };
type Resumen = { id: string; remitente: string | null; asunto: string | null; creado_en: string };
type Archivo = { id: string; nombre: string; agente: string | null; conversacion_id: string | null; creado_en: string; revision?: string | null };
/** Lo que hicieron por su cuenta (tabla trabajos) y ya revisaste en Bandeja › Para revisar. */
type Trabajo = { id: string; agente: string | null; titulo: string; revisado_en: string | null; creado_en: string };
/** Lo que Atendel hizo en tus apps (tabla acciones, estado «hecha»). */
type Accion = { id: string; app: string; args: unknown; resumen: string; resultado: string | null; origen: string; conversacion_id: string | null; creado_en: string; resuelto_en: string | null };

/** Quién lo hizo, por la app (la tabla no guarda el agente). */
function agenteDeApp(app: string, origen: string): IdAgente {
  if (origen === "whatsapp" || app === "whatsapp_business" || /calendar|acuity|calendly|simplybook/.test(app)) return "lola";
  if (app === "gmail" || app.startsWith("outlook")) return "clara";
  if (/crm|hubspot|pipedrive|kommo|mailchimp|contacts/.test(app)) return "victor";
  return "iris";
}

const sinEnlaces = (t: string) => t.slice(0, 2000).replace(/https?:\/\/[^\s)]{1,800}/g, "").replace(/\b(Link|Enlace):\s*$/i, "");

type Envio = { id: string; agente: string | null; destinatarios: unknown; estado: string; creado_en: string; resuelto_en: string | null; archivos?: { nombre?: string } | { nombre?: string }[] | null };

/** Lo que Aura le contestó a tus clientes por WhatsApp (whatsapp_mensajes, salientes que sí salieron). */
type Contestado = { id: string; telefono: string; nombre: string | null; texto: string; creado_en: string };

/** Una línea legible: sin marcas de formato, sin saltos y recortada. */
function linea(texto: string, max: number) {
  const limpio = texto
    .slice(0, 10_000) // tope antes de las regex: el texto viene de fuera
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .split("\n")
    .map((l) => l.replace(/^[\s>#*\-•\d.)]+/, "").replace(/[*_`~|]/g, "").trim())
    .filter((l) => l.length > 2)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return limpio.length > max ? `${limpio.slice(0, max - 1).trimEnd()}…` : limpio;
}

export function armarHecho(
  mensajes: Msj[],
  conversaciones: Conv[],
  resumenes: Resumen[],
  archivos: Archivo[] = [],
  envios: Envio[] = [],
  trabajos: Trabajo[] = [],
  acciones: Accion[] = [],
  contestados: Contestado[] = [],
  zona = "America/Mexico_City",
): ItemHecho[] {
  const usados = new Set<string>();
  /** «Ver en…» de cada acción hecha (las que no llevan a ningún lado, sin botón). */
  const conEnlace = acciones.map((a) => ({ a, ver: verEn(a.app, a.args && typeof a.args === "object" ? (a.args as Record<string, unknown>) : {}, a.resultado) }));
  const accionUsada = new Set<string>();
  const agenteDe = new Map(conversaciones.map((c) => [c.id, c.agente]));
  const porConv = new Map<string, Msj[]>();
  for (const m of mensajes) {
    const lista = porConv.get(m.conversacion_id) ?? [];
    lista.push(m);
    porConv.set(m.conversacion_id, lista);
  }
  const items: ItemHecho[] = [];
  for (const [conv, lista] of porConv) {
    lista.sort((a, b) => a.creado_en.localeCompare(b.creado_en));
    lista.forEach((m, i) => {
      if (m.rol !== "user") return;
      // La primera respuesta del equipo después de este pedido
      const resp = lista.slice(i + 1).find((x) => x.rol === "assistant");
      const siguientePedido = lista.slice(i + 1).find((x) => x.rol === "user");
      if (!resp || (siguientePedido && siguientePedido.creado_en < resp.creado_en)) return;
      const quien = esIdAgente(resp.agente) ? resp.agente : esIdAgente(agenteDe.get(conv)) ? (agenteDe.get(conv) as IdAgente) : "lola";
      const pedido = linea(m.contenido, 120);
      if (!pedido) return;
      // El archivo que armó al contestar este pedido (misma conversación, entre el pedido y la respuesta)
      const arch = archivos.find((a) => !usados.has(a.id) && a.conversacion_id === conv && a.creado_en >= m.creado_en && a.creado_en <= resp.creado_en);
      if (arch) usados.add(arch.id);
      const hecha = conEnlace.find((x) => x.ver && !accionUsada.has(x.a.id) && x.a.conversacion_id === conv && x.a.creado_en >= m.creado_en && x.a.creado_en <= resp.creado_en);
      if (hecha) accionUsada.add(hecha.a.id);
      items.push({
        id: `m-${conv}-${i}`,
        en: resp.creado_en,
        agente: quien,
        titulo: pedido,
        detalle: linea(resp.contenido, 170),
        href: `/panel?c=${encodeURIComponent(conv)}`,
        ...(hecha?.ver ? { externo: hecha.ver, apps: [hecha.a.app] } : {}),
        ...(arch ? { archivo: arch.nombre, archivoHref: `/api/archivos/${arch.id}`, ...(arch.revision === "aprobado" ? { aprobado: true } : {}) } : {}),
      });
    });
  }
  // Los archivos que no quedaron junto a un pedido
  for (const a of archivos) {
    if (usados.has(a.id)) continue;
    items.push({
      id: `a-${a.id}`,
      en: a.creado_en,
      agente: esIdAgente(a.agente) ? a.agente : "iris",
      titulo: `Armó «${a.nombre}»`,
      archivo: a.nombre,
      archivoHref: `/api/archivos/${a.id}`,
      href: a.conversacion_id ? `/panel?c=${encodeURIComponent(a.conversacion_id)}` : undefined,
      ...(a.revision === "aprobado" ? { aprobado: true, detalle: "Revisado" } : {}),
    });
  }
  // Lo que hicieron por su cuenta y ya revisaste
  for (const t of trabajos) {
    items.push({ id: `t-${t.id}`, en: t.revisado_en ?? t.creado_en, agente: esIdAgente(t.agente) ? t.agente : "iris", titulo: linea(t.titulo, 120) || "Trabajo por su cuenta", detalle: "Revisado", aprobado: true, href: "/panel?vista=pendientes&tab=revisar" });
  }
  // Los envíos que aprobaste
  for (const e of envios) {
    const n = Array.isArray(e.destinatarios) ? e.destinatarios.length : 0;
    const arch = Array.isArray(e.archivos) ? e.archivos[0]?.nombre : e.archivos?.nombre;
    const que = arch ? `«${arch}»` : "un mensaje";
    const quien = esIdAgente(e.agente) ? e.agente : "lola";
    if (e.estado === "enviado") items.push({ id: `e-${e.id}`, en: e.resuelto_en ?? e.creado_en, agente: quien, titulo: `Mandó ${que} por WhatsApp`, detalle: `A ${n} ${n === 1 ? "persona" : "personas"} de tu equipo.`, apps: ["whatsapp_business"], aprobado: true });
    else if (e.estado === "aprobado") items.push({ id: `e-${e.id}`, en: e.resuelto_en ?? e.creado_en, agente: quien, titulo: `Aprobaste mandar ${que} por WhatsApp`, detalle: `A ${n} ${n === 1 ? "persona" : "personas"}. Sale en cuanto WhatsApp quede conectado.`, apps: ["whatsapp_business"], aprobado: true });
  }
  for (const r of resumenes) {
    const quien = nombreRemitente(r.remitente);
    items.push({ id: `r-${r.id}`, en: r.creado_en, agente: "clara", titulo: `Resumió el correo de ${quien}`, detalle: r.asunto || "(sin asunto)", apps: ["gmail"], href: `/panel?vista=correo&de=${encodeURIComponent(quien)}` });
  }
  // Lo que hizo en tus apps y no quedó junto a un pedido del chat (por su cuenta, por WhatsApp, en tus Rutinas)
  for (const { a, ver } of conEnlace) {
    if (accionUsada.has(a.id)) continue;
    const detalle = a.resultado ? linea(sinEnlaces(a.resultado), 170) : "";
    items.push({
      id: `x-${a.id}`,
      en: a.resuelto_en ?? a.creado_en,
      agente: agenteDeApp(a.app, a.origen),
      titulo: linea(a.resumen, 120) || "Lo hizo en tus apps",
      ...(detalle ? { detalle } : {}),
      apps: [a.app],
      ...(ver ? { externo: ver } : {}),
      ...(a.conversacion_id ? { href: `/panel?c=${encodeURIComponent(a.conversacion_id)}` } : {}),
    });
  }
  // Lo que Aura contestó por WhatsApp: un renglón por cliente y día (lo último que le dijo), para no llenar la lista
  const diaDe = new Intl.DateTimeFormat("en-CA", { timeZone: zona });
  const vistos = new Set<string>();
  for (const w of [...contestados].sort((a, b) => b.creado_en.localeCompare(a.creado_en))) {
    const clave = `${w.telefono}|${diaDe.format(new Date(w.creado_en))}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    items.push({ id: `w-${w.id}`, en: w.creado_en, agente: "lola", titulo: `Le contestó a ${linea(w.nombre ?? "", 60) || `+${w.telefono}`}`, detalle: linea(w.texto, 170), apps: ["whatsapp_business"] });
  }
  return items.sort((a, b) => b.en.localeCompare(a.en)).slice(0, 80);
}

/** /pruebalo: lo hecho de ejemplo (Estudio Luna), en minutos antes de `ahora`. */
export function hechoDeEjemplo(ahora: number): ItemHecho[] {
  const hace = (min: number) => new Date(ahora - min * 60_000).toISOString();
  return [
    { id: "e1", en: hace(25), agente: "iris", titulo: "Hazme el reporte de ventas del mes en Excel", detalle: "Listo: ventas por semana y por servicio, con lo que subió contra el mes pasado.", apps: ["excel"], archivo: "Reporte-noviembre.xlsx" },
    { id: "e2", en: hace(70), agente: "lola", titulo: "Confirma las citas de mañana", detalle: "Te dejó listos 6 mensajes de confirmación; 5 clientes ya contestaron.", apps: ["whatsapp_business", "google_calendar"], aprobado: true },
    { id: "e3", en: hace(190), agente: "clara", titulo: "Lo importante del correo de hoy", detalle: "Leyó 14 correos: 2 urgentes y una factura por pagar el viernes.", apps: ["gmail"] },
    { id: "e4", en: hace(60 * 21), agente: "victor", titulo: "¿Quién no ha vuelto en 3 meses?", detalle: "Encontró 8 clientes y te dejó un mensaje para cada uno.", apps: ["whatsapp_business"] },
    { id: "e5", en: hace(60 * 23), agente: "iris", titulo: "Compara precios de 3 proveedores", detalle: "Tabla lista: con el más barato ahorras $1,240 al mes.", apps: ["google_sheets"], archivo: "Proveedores.xlsx" },
    { id: "e6", en: hace(60 * 26), agente: "lola", titulo: "Agenda a Mariana el jueves a las 5", detalle: "La cita quedó en tu calendario.", apps: ["google_calendar"] },
    { id: "e7", en: hace(60 * 50), agente: "clara", titulo: "Contesta lo del proveedor de la factura", detalle: "Borrador listo; lo revisaste y salió desde tu correo.", apps: ["gmail"], aprobado: true },
    { id: "e8", en: hace(60 * 74), agente: "iris", titulo: "Resume la semana en una página", detalle: "Documento de una página con citas, ventas y pendientes.", apps: ["google_drive"], archivo: "Resumen-semana.pdf" },
  ];
}
