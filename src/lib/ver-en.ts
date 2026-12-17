/*
 * «VER EN…» (Tareas › Hecho, 17 dic): a qué lugar de la app de verdad te lleva
 * cada cosa que hizo Atendel. Primero, el enlace exacto que la app le regresó
 * (la hoja, el archivo, el evento); si no hay, la app en el lugar más cercano
 * (la plática con ese número en WhatsApp, ese día en tu calendario, tus pagos…).
 * Seguridad: el enlace exacto solo si lo escribió nuestro código y es un recurso
 * de la cuenta (su hoja, su archivo, su evento) con su forma exacta; si no, el
 * lugar fijo de la app (lista de abajo). Solo https, sin usuario ni contraseña,
 * y el texto se recorta antes de buscar. Puro (sin red): servidor y pruebas.
 */

/** Dónde abre cada app cuando no hay enlace exacto (solo direcciones oficiales). */
const INICIO_APP: Record<string, string> = {
  gmail: "https://mail.google.com/mail/u/0/#sent",
  google_calendar: "https://calendar.google.com/calendar/r",
  google_sheets: "https://docs.google.com/spreadsheets/",
  google_drive: "https://drive.google.com/drive/my-drive",
  google_forms: "https://docs.google.com/forms/",
  google_contacts: "https://contacts.google.com/",
  google_tasks: "https://tasks.google.com/",
  outlook_calendar: "https://outlook.office.com/calendar/",
  outlook_contacts: "https://outlook.office.com/people/",
  excel: "https://www.office.com/launch/excel",
  onedrive: "https://onedrive.live.com/",
  microsoft_todo: "https://to-do.office.com/",
  whatsapp_business: "https://web.whatsapp.com/",
  stripe: "https://dashboard.stripe.com/payments",
  mercado_pago: "https://www.mercadopago.com.mx/activities",
  paypal: "https://www.paypal.com/activity",
  square: "https://squareup.com/dashboard",
  notion: "https://www.notion.so/",
  canva: "https://www.canva.com/",
  asana: "https://app.asana.com/",
  trello: "https://trello.com/",
  todoist: "https://app.todoist.com/",
  hubspot: "https://app.hubspot.com/",
  dropbox: "https://www.dropbox.com/home",
  airtable: "https://airtable.com/",
  calendly: "https://calendly.com/app/scheduled_events/user/me",
  mailchimp: "https://admin.mailchimp.com/",
  typeform: "https://admin.typeform.com/",
};

/**
 * El enlace EXACTO solo se toma cuando lo escribió nuestro propio código con lo que regresó la API de la
 * cuenta del dueño («Link: …»), y solo para recursos de SU cuenta con su forma exacta: su hoja, su
 * archivo o su evento. Nada de dominios donde cualquiera publica (formularios, páginas, links de pago,
 * wa.me): esos llevarían a algo de fuera que se vería como «tuyo». Lo demás va al lugar fijo de la app.
 */
const EXACTOS: Record<string, (u: URL) => boolean> = {
  google_sheets: (u) => u.hostname === "docs.google.com" && /^\/spreadsheets\/d\/[A-Za-z0-9_-]{20,100}(\/edit)?\/?$/.test(u.pathname),
  google_drive: (u) =>
    (u.hostname === "drive.google.com" && /^\/(file\/d|drive\/folders)\/[A-Za-z0-9_-]{10,100}(\/view)?\/?$/.test(u.pathname)) ||
    (u.hostname === "docs.google.com" && /^\/(document|spreadsheets|presentation)\/d\/[A-Za-z0-9_-]{20,100}(\/edit)?\/?$/.test(u.pathname)),
  google_calendar: (u) => u.hostname === "www.google.com" && u.pathname === "/calendar/event",
};

/** Una dirección https limpia (sin usuario, contraseña ni puerto) que es de un recurso de la cuenta en esa app; null si no. */
export function direccionPermitida(texto: string, app: string): string | null {
  const forma = EXACTOS[app];
  if (!forma) return null;
  let u: URL;
  try {
    u = new URL(texto);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port || !forma(u)) return null;
  if (app === "google_calendar") {
    // Solo el evento: un único «eid» con su forma; se rearma la dirección y se tira todo lo demás
    const eids = u.searchParams.getAll("eid");
    if (eids.length !== 1 || !/^[A-Za-z0-9_-]{10,200}$/.test(eids[0])) return null;
    return `https://www.google.com/calendar/event?eid=${eids[0]}`;
  }
  // Sin consulta ni #: solo el recurso, rearmado con su forma fija
  const limpia = `${u.origin}${u.pathname}`;
  return limpia.length <= 800 ? limpia : null;
}

// Solo lo que escribió nuestro código, y AL FINAL del texto: «… Link: https://…» (y en carpetas, « (id …)»).
// Un «Link:» metido antes (en el nombre de una hoja, por ejemplo) nunca cuenta. Un solo grupo con tope.
const LINK_AL_FINAL = / Link: (https:\/\/[^\s<>"'`()[\]{}]{4,800})(?: \(id [A-Za-z0-9_-]{1,200}\))?$/;

/** El enlace exacto del resultado de una acción en esa app (el que escribió nuestro código al final). */
export function enlaceEnTexto(texto: string | null | undefined, app: string): string | null {
  if (!texto || !EXACTOS[app] || texto.length > 2000) return null;
  const m = LINK_AL_FINAL.exec(texto.trimEnd());
  return m ? direccionPermitida(m[1].replace(/[.,;:!?»]+$/, ""), app) : null;
}

const digitos = (v: unknown) => (typeof v === "string" && /^\+?[0-9 ]{8,24}$/.test(v) ? v.replace(/\D/g, "") : null);

/** El día (AAAA-MM-DD) de una cita, si viene en los datos de la acción. */
function diaDe(args: Record<string, unknown>): string | null {
  for (const k of ["inicio", "fecha", "dia", "start"]) {
    const v = args[k];
    if (typeof v === "string") {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
      if (m) return `${m[1]}/${Number(m[2])}/${Number(m[3])}`;
    }
  }
  return null;
}

/**
 * A dónde lleva «Ver en…» lo que hizo una acción: { href, app } o null (sin botón).
 * `app` es la de la acción (su logo y su nombre).
 */
export function verEn(app: string, args: Record<string, unknown>, resultado: string | null): { href: string; app: string } | null {
  const exacto = enlaceEnTexto(resultado, app);
  if (exacto) return { href: exacto, app };
  if (app === "whatsapp_business") {
    const tel = digitos(args.telefono) ?? digitos(args.numero) ?? digitos(args.para);
    if (tel && tel.length >= 8 && tel.length <= 15) return { href: `https://wa.me/${tel}`, app };
  }
  if (app === "google_calendar") {
    const dia = diaDe(args);
    if (dia) return { href: `https://calendar.google.com/calendar/r/day/${dia}`, app };
  }
  if (app === "google_sheets") {
    const id = [args.spreadsheetId, args.hoja_id, args.hoja].find((v): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(v));
    if (id) return { href: `https://docs.google.com/spreadsheets/d/${id}`, app };
  }
  const inicio = INICIO_APP[app];
  return inicio ? { href: inicio, app } : null;
}
