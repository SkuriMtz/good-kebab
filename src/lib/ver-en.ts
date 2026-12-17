/*
 * «VER EN…» (Tareas › Hecho, 17 dic): a qué lugar de la app de verdad te lleva
 * cada cosa que hizo Atendel. Primero, el enlace exacto que la app le regresó
 * (la hoja, el archivo, el evento); si no hay, la app en el lugar más cercano
 * (la plática con ese número en WhatsApp, ese día en tu calendario, tus pagos…).
 * Seguridad: solo https y SOLO dominios de esta lista fija (nada de enlaces de
 * fuera), sin usuario ni contraseña en la dirección, y el texto se recorta
 * antes de buscar. Puro (sin red): lo usan el servidor y las pruebas.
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

/** Los únicos dominios a los que puede llevar «Ver en…». */
const PERMITIDOS: ReadonlySet<string> = new Set([
  ...Object.values(INICIO_APP).map((u) => new URL(u).hostname),
  "wa.me",
  "www.google.com", // los eventos de Google Calendar (solo con /calendar)
  "sheets.google.com",
  "outlook.office365.com",
  "outlook.live.com",
  "1drv.ms",
  "buy.stripe.com",
  "invoice.stripe.com",
  "mpago.la",
  "notion.so",
]);

/** Una dirección de la lista, limpia; null si no es segura. */
export function direccionPermitida(texto: string): string | null {
  let u: URL;
  try {
    u = new URL(texto);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase();
  if (!PERMITIDOS.has(host)) return null;
  if (host === "www.google.com" && !u.pathname.startsWith("/calendar")) return null;
  const limpia = u.toString();
  return limpia.length <= 800 ? limpia : null;
}

// Un solo grupo de caracteres con tope: sin cadenas que se puedan atorar
const URL_EN_TEXTO = /https:\/\/[^\s<>"'`()[\]{}]{4,800}/g;

/** El primer enlace permitido dentro de un texto (el resultado de una acción). */
export function enlaceEnTexto(texto: string | null | undefined): string | null {
  if (!texto) return null;
  for (const m of texto.slice(0, 2000).matchAll(URL_EN_TEXTO)) {
    const ok = direccionPermitida(m[0].replace(/[.,;:!?»]+$/, ""));
    if (ok) return ok;
  }
  return null;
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
  const exacto = enlaceEnTexto(resultado);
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
