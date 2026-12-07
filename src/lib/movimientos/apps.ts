import type { IdApp } from "../nucleo-tipos";

/**
 * QUÉ APP HACE CADA MOVIMIENTO, según lo que el dueño tiene conectado (y activo).
 * El orden es la preferencia: el calendario de Google antes que el de Outlook, un
 * CRM antes que la libreta de contactos, etc. Sin la app, ese movimiento no se hace
 * (y se le dice al dueño qué conectar). Puro: se prueba en tests/movimientos.test.ts.
 */

type Conexion = { estado: string; apps: readonly string[] };

export const CALENDARIOS = [
  { app: "google_calendar", crear: "google_calendar_crear_evento", mover: "google_calendar_mover_evento", cancelar: "google_calendar_cancelar_evento" },
  { app: "outlook_calendar", crear: "outlook_calendar_crear_evento", mover: "outlook_calendar_mover_evento", cancelar: "outlook_calendar_cancelar_evento" },
] as const satisfies readonly { app: IdApp; crear: string; mover: string; cancelar: string }[];

/** Dónde se guarda un cliente nuevo (y cómo se arman sus datos para esa app). */
export const LIBRETAS = [
  { app: "hubspot", crear: "hubspot_crear_contacto", buscar: null },
  { app: "pipedrive", crear: "pipedrive_crear_persona", buscar: null },
  { app: "zoho_crm", crear: "zoho_crm_crear_contacto", buscar: null },
  { app: "kommo", crear: "kommo_crear_lead", buscar: null },
  { app: "google_contacts", crear: "google_contactos_crear", buscar: "google_contactos_buscar" },
  { app: "outlook_contacts", crear: "outlook_contactos_crear", buscar: "outlook_contactos_buscar" },
] as const satisfies readonly { app: IdApp; crear: string; buscar: string | null }[];

/** Dónde quedan los pendientes del dueño. */
export const LISTAS = [
  { app: "google_tasks", crear: "google_tareas_crear" },
  { app: "microsoft_todo", crear: "microsoft_todo_crear" },
  { app: "todoist", crear: "todoist_crear_tarea" },
] as const satisfies readonly { app: IdApp; crear: string }[];

/** Con qué se cobra (links de pago). */
export const COBROS = [
  { app: "stripe", crear: "stripe_crear_link_de_pago" },
  { app: "mercado_pago", crear: "mercadopago_crear_link_de_pago" },
  { app: "square", crear: "square_crear_link_de_pago" },
  { app: "conekta", crear: "conekta_crear_link_de_pago" },
] as const satisfies readonly { app: IdApp; crear: string }[];

/** Las apps activas del dueño. */
export const appsActivas = (conexiones: readonly Conexion[]) => new Set(conexiones.filter((c) => c.estado === "activa").flatMap((c) => c.apps));

/** La primera de la lista que tiene conectada (o null). */
export function elegir<T extends { app: string }>(lista: readonly T[], conexiones: readonly Conexion[]): T | null {
  const activas = appsActivas(conexiones);
  return lista.find((x) => activas.has(x.app)) ?? null;
}

/** Los argumentos para guardar un cliente en esa app (cada una los pide distinto). */
export function argsCliente(app: (typeof LIBRETAS)[number]["app"], c: { nombre: string; telefono: string; nota: string; correo?: string; canal?: string }): Record<string, unknown> {
  const partes = c.nombre.split(" ").filter(Boolean);
  const nombre = c.nombre || (c.telefono ? `Cliente ${c.telefono.slice(-4)}` : c.correo || "Cliente");
  // Solo los datos que hay (un cliente por correo no trae teléfono)
  const datos = { ...(c.telefono ? { telefono: c.telefono } : {}), ...(c.correo ? { correo: c.correo } : {}) };
  switch (app) {
    case "hubspot":
      return { nombre: partes[0] ?? nombre, ...(partes.length > 1 ? { apellido: partes.slice(1).join(" ") } : {}), ...datos };
    case "zoho_crm":
      // Zoho pide el apellido sí o sí
      return partes.length > 1 ? { nombre: partes[0], apellido: partes.slice(1).join(" "), ...datos } : { apellido: nombre, ...datos };
    case "kommo":
      return { titulo: `${c.canal ?? "WhatsApp"}: ${nombre}`.slice(0, 120), contacto: nombre, ...datos };
    case "pipedrive":
      return { nombre, ...datos };
    default:
      return { nombre, ...datos, notas: c.nota };
  }
}
