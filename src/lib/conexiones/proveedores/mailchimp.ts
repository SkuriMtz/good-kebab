import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
import { ErrorProveedor, argEntero, consulta, esquema, fecha, formulario, herramienta, linea, pedirJson, pedirToken, unir, variable } from "./_comun-1";
import { argTexto as txt } from "../http";
import { argCorreo, argMonto, argTelefono, enviarJson, argFechaHora } from "./_escribe";
import { createHash } from "node:crypto";

/**
 * MAILCHIMP (OAuth 2; mailchimp.com/developer, nov 2026):
 * - Autorizar: https://login.mailchimp.com/oauth2/authorize.
 * - Token: POST https://login.mailchimp.com/oauth2/token. El token NO vence
 *   (no hay refresh token).
 * - Después se pide https://login.mailchimp.com/oauth2/metadata para saber el
 *   centro de datos (`dc`, p. ej. "us21"): la API vive en
 *   https://<dc>.api.mailchimp.com/3.0. Se guarda en extra.dc.
 * - Lee: /lists (audiencias) y /campaigns enviadas con su resumen.
 */

const NOMBRE = "Mailchimp";
const LOGIN = "https://login.mailchimp.com/oauth2";
const DC = /^[a-z]{2,4}\d{1,3}$/;

const credenciales = () => ({ id: variable("MAILCHIMP_CLIENT_ID"), secreto: variable("MAILCHIMP_CLIENT_SECRET") });

function api<T>(t: Tokens, ruta: string, params: Record<string, string | number | undefined> = {}, senal?: AbortSignal) {
  const dc = t.extra?.dc;
  if (!dc || !DC.test(dc)) throw new ErrorProveedor("Falta el centro de datos de tu cuenta de Mailchimp. Vuelve a conectar.");
  return pedirJson<T>(NOMBRE, `https://${dc}.api.mailchimp.com/3.0${ruta}${consulta(params)}`, { encabezados: { Authorization: `Bearer ${t.access_token}` }, senal });
}

const porcentaje = (v?: number) => (typeof v === "number" ? `${(v * 100).toFixed(1)}%` : "");

/* ---------------- Lo que HACE ---------------- */

const PERMISO_MAILCHIMP = "Mailchimp no dio permiso para hacer esto. Vuelve a conectar Mailchimp en Tu negocio › Apps.";
function baseMc(t: Tokens) {
  const dc = t.extra?.dc;
  if (!dc || !DC.test(dc)) throw new ErrorProveedor("Falta el centro de datos de tu cuenta de Mailchimp. Vuelve a conectar.");
  return `https://${dc}.api.mailchimp.com/3.0`;
}
const mcHace = <T>(t: Tokens, ruta: string, metodo: "POST" | "PUT", cuerpo: unknown, senal: AbortSignal) =>
  enviarJson<T>(NOMBRE, `${baseMc(t)}${ruta}`, { metodo, autorizacion: `Bearer ${t.access_token}`, cuerpo, senal, permiso: PERMISO_MAILCHIMP });

/** La audiencia por su nombre (o la única que haya). */
async function audiencia(t: Tokens, nombre: string, senal: AbortSignal): Promise<{ id: string; name: string }> {
  const d = await api<{ lists?: { id?: string; name?: string }[] }>(t, "/lists", { count: 50, fields: "lists.id,lists.name" }, senal);
  const listas = (d.lists ?? []).filter((l): l is { id: string; name: string } => typeof l.id === "string" && /^[a-z0-9]{5,20}$/.test(l.id) && typeof l.name === "string");
  const n = nombre.toLowerCase();
  const cual = nombre ? listas.filter((l) => l.name.toLowerCase() === n) : listas.length === 1 ? listas : [];
  if (cual.length !== 1) throw new ErrorProveedor(`Dime a qué audiencia (tienes: ${listas.map((l) => linea(l.name, 40)).join(", ") || "ninguna"}).`);
  return cual[0];
}

const mcAgregarContacto = herramienta({
  nombre: "mailchimp_agregar_contacto",
  descripcion:
    "AGREGA o actualiza un contacto en una audiencia de Mailchimp (con etiquetas opcionales). Por omisión Mailchimp le manda un correo para que confirme (doble aceptación); usa confirmado: true solo si la persona ya aceptó recibir correos.",
  app: "mailchimp",
  agentes: ["victor"],
  proveedor: NOMBRE,
  esquema: esquema(
    { audiencia: { type: "string" }, correo: { type: "string" }, nombre: { type: "string" }, etiquetas: { type: "array", items: { type: "string" } }, confirmado: { type: "boolean" } },
    ["correo"],
  ),
  hace: { categoria: "correos", resumen: (args) => `Agregar a ${argCorreo(args, "correo", true)} a tu audiencia de Mailchimp${args.confirmado === true ? " (ya aceptó recibir correos)" : " (le llega un correo para confirmar)"}` },
  async ejecutar(args, ctx) {
    const correo = argCorreo(args, "correo", true);
    const nombre = txt(args, "nombre", { max: 100 });
    const etiquetas = (Array.isArray(args.etiquetas) ? args.etiquetas : []).filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 100)).filter(Boolean).slice(0, 10);
    const t = await ctx.token();
    const lista = await audiencia(t, txt(args, "audiencia", { max: 100 }), ctx.senal);
    const hash = createHash("md5").update(correo.toLowerCase()).digest("hex");
    await mcHace(t, `/lists/${lista.id}/members/${hash}`, "PUT", { email_address: correo, status_if_new: args.confirmado === true ? "subscribed" : "pending", ...(nombre ? { merge_fields: { FNAME: nombre } } : {}) }, ctx.senal);
    if (etiquetas.length) await mcHace(t, `/lists/${lista.id}/members/${hash}/tags`, "POST", { tags: etiquetas.map((name) => ({ name, status: "active" })) }, ctx.senal);
    return `Listo: ${correo} quedó en «${linea(lista.name, 80)}»${args.confirmado === true ? "" : " (Mailchimp le pidió confirmar)"}${etiquetas.length ? `, con las etiquetas ${etiquetas.join(", ")}` : ""}.`;
  },
});

const mcCrearCampana = herramienta({
  nombre: "mailchimp_crear_campana",
  descripcion: "CREA una campaña de correo en Mailchimp como BORRADOR (no la manda): asunto, texto y audiencia. Para mandarla, usa mailchimp_mandar_campana.",
  app: "mailchimp",
  agentes: ["victor"],
  proveedor: NOMBRE,
  esquema: esquema(
    { audiencia: { type: "string" }, asunto: { type: "string" }, texto: { type: "string", description: "El contenido del correo, en texto." }, de_nombre: { type: "string", description: "Nombre de quien manda (tu negocio)." }, responder_a: { type: "string", description: "Correo para respuestas." } },
    ["asunto", "texto", "de_nombre", "responder_a"],
  ),
  hace: { categoria: "correos",
    textoQueSale: (args) => [args.asunto, args.texto].filter((x) => typeof x === "string").join("\n"), resumen: (args) => `Dejar en Mailchimp un borrador de campaña «${linea(txt(args, "asunto", { requerido: true, max: 150 }), 80)}» (sin mandarla)` },
  async ejecutar(args, ctx) {
    const asunto = txt(args, "asunto", { requerido: true, max: 150 });
    const texto = txt(args, "texto", { requerido: true, max: 50_000 });
    const deNombre = txt(args, "de_nombre", { requerido: true, max: 100 });
    const responder = argCorreo(args, "responder_a", true);
    const t = await ctx.token();
    const lista = await audiencia(t, txt(args, "audiencia", { max: 100 }), ctx.senal);
    const c = await mcHace<{ id?: string; web_id?: number }>(t, "/campaigns", "POST", { type: "regular", recipients: { list_id: lista.id }, settings: { subject_line: asunto, from_name: deNombre, reply_to: responder, title: asunto } }, ctx.senal);
    if (!c.id || !/^[a-z0-9]{5,20}$/.test(c.id)) throw new ErrorProveedor("Mailchimp no regresó la campaña.");
    const html = texto.split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`).join("");
    await mcHace(t, `/campaigns/${c.id}/content`, "PUT", { plain_text: texto, html }, ctx.senal);
    return `Listo: dejé el borrador «${linea(asunto, 120)}» para «${linea(lista.name, 80)}» (id ${c.id}). Revísalo en Mailchimp; para mandarlo, pídemelo.`;
  },
});

const mcMandarCampana = herramienta({
  nombre: "mailchimp_mandar_campana",
  descripcion: "MANDA una campaña de Mailchimp que ya está lista (borrador). Necesita su id y su asunto (se revisa antes de mandar). Le llega a toda la audiencia.",
  app: "mailchimp",
  agentes: ["victor"],
  proveedor: NOMBRE,
  esquema: esquema({ campana: { type: "string" }, asunto: { type: "string" } }, ["campana", "asunto"]),
  hace: { categoria: "nuevo", resumen: (args) => `Mandar a toda la audiencia la campaña de Mailchimp «${linea(txt(args, "asunto", { requerido: true, max: 150 }), 80)}»` },
  async ejecutar(args, ctx) {
    const id = txt(args, "campana", { requerido: true, max: 20 });
    if (!/^[a-z0-9]{5,20}$/.test(id)) throw new ErrorProveedor("Ese no parece el id de una campaña de Mailchimp.");
    const asunto = txt(args, "asunto", { requerido: true, max: 150 });
    const t = await ctx.token();
    const c = await api<{ status?: string; settings?: { subject_line?: string } }>(t, `/campaigns/${id}`, { fields: "status,settings.subject_line" }, ctx.senal);
    if ((c.settings?.subject_line ?? "").trim().toLowerCase() !== asunto.trim().toLowerCase()) throw new ErrorProveedor(`No la mandé: esa campaña tiene el asunto «${linea(c.settings?.subject_line, 80)}».`);
    if (c.status !== "save") throw new ErrorProveedor("Esa campaña ya se mandó o no está lista.");
    await mcHace(t, `/campaigns/${id}/actions/send`, "POST", undefined, ctx.senal);
    return `Listo: mandé la campaña «${linea(asunto, 120)}».`;
  },
});

export const adaptador: Adaptador = {
  proveedor: "mailchimp",
  autenticacion: "oauth",
  variables: ["MAILCHIMP_CLIENT_ID", "MAILCHIMP_CLIENT_SECRET"],

  urlAutorizacion({ state, redirectUri }) {
    return `${LOGIN}/authorize${consulta({ response_type: "code", client_id: credenciales().id, redirect_uri: redirectUri, state })}`;
  },

  async intercambiar({ code, redirectUri }) {
    const { id, secreto } = credenciales();
    const r = await pedirToken<{ access_token: string }>(
      NOMBRE,
      `${LOGIN}/token`,
      formulario({ grant_type: "authorization_code", client_id: id, client_secret: secreto, redirect_uri: redirectUri, code }),
    );
    const meta = await pedirJson<{ dc?: string; accountname?: string; login?: { email?: string; login_email?: string } }>(NOMBRE, `${LOGIN}/metadata`, {
      encabezados: { Authorization: `OAuth ${r.access_token}`, Accept: "application/json" },
    });
    if (!meta.dc || !DC.test(meta.dc)) throw new ErrorProveedor("Mailchimp no dijo el centro de datos de tu cuenta. Intenta conectar de nuevo.");
    const extra: Record<string, string> = { dc: meta.dc };
    if (meta.accountname) extra.cuenta = meta.accountname;
    const correo = meta.login?.login_email ?? meta.login?.email;
    if (correo) extra.correo = correo;
    return { access_token: r.access_token, extra };
  },

  async cuenta(t) {
    return unir(t.extra?.correo, t.extra?.cuenta) || "Cuenta de Mailchimp";
  },

  herramientas: [mcAgregarContacto, mcCrearCampana, mcMandarCampana, 
    herramienta({
      nombre: "mailchimp_listas",
      descripcion: "Lista las audiencias (listas de contactos) de Mailchimp con cuántos suscritos tienen y sus tasas de apertura y clics. Solo lectura.",
      app: "mailchimp",
      agentes: ["victor"],
      proveedor: NOMBRE,
      esquema: esquema({}),
      async ejecutar(_args, ctx) {
        const r = await api<{ lists?: { id: string; name?: string; stats?: { member_count?: number; unsubscribe_count?: number; open_rate?: number; click_rate?: number; last_sub_date?: string } }[] }>(
          await ctx.token(),
          "/lists",
          { count: 50, fields: "lists.id,lists.name,lists.stats.member_count,lists.stats.unsubscribe_count,lists.stats.open_rate,lists.stats.click_rate,lists.stats.last_sub_date" },
          ctx.senal,
        );
        const lista = r.lists ?? [];
        if (!lista.length) return "No hay audiencias en Mailchimp.";
        return [
          `Audiencias de Mailchimp (${lista.length}):`,
          ...lista.map((l) =>
            `- ${unir(linea(l.name, 80), `${l.stats?.member_count ?? 0} suscritos`, l.stats?.unsubscribe_count ? `${l.stats.unsubscribe_count} bajas` : "", l.stats?.open_rate !== undefined ? `apertura ${l.stats.open_rate.toFixed(1)}%` : "", l.stats?.click_rate !== undefined ? `clics ${l.stats.click_rate.toFixed(1)}%` : "", l.stats?.last_sub_date ? `último alta ${fecha(l.stats.last_sub_date)}` : "")}`,
          ),
        ].join("\n");
      },
    }),
    herramienta({
      nombre: "mailchimp_campanas",
      descripcion: "Lista las últimas campañas enviadas en Mailchimp con su asunto, fecha, envíos, aperturas y clics. Solo lectura.",
      app: "mailchimp",
      agentes: ["victor"],
      proveedor: NOMBRE,
      esquema: esquema({ limite: { type: "integer", minimum: 1, maximum: 30, description: "Cuántas campañas. Por defecto 10." } }),
      async ejecutar(args, ctx) {
        const r = await api<{
          campaigns?: { settings?: { title?: string; subject_line?: string }; send_time?: string; emails_sent?: number; report_summary?: { opens?: number; open_rate?: number; clicks?: number; click_rate?: number } }[];
        }>(
          await ctx.token(),
          "/campaigns",
          {
            status: "sent",
            sort_field: "send_time",
            sort_dir: "DESC",
            count: argEntero(args, "limite", 10, 1, 30),
            fields: "campaigns.settings.title,campaigns.settings.subject_line,campaigns.send_time,campaigns.emails_sent,campaigns.report_summary",
          },
          ctx.senal,
        );
        const lista = r.campaigns ?? [];
        if (!lista.length) return "No hay campañas enviadas en Mailchimp.";
        return [
          `Campañas enviadas en Mailchimp (${lista.length}, de la más reciente):`,
          ...lista.map((c) =>
            `- ${unir(linea(c.settings?.subject_line || c.settings?.title, 120), fecha(c.send_time), c.emails_sent !== undefined ? `${c.emails_sent} enviados` : "", c.report_summary ? `aperturas ${porcentaje(c.report_summary.open_rate)}` : "", c.report_summary ? `clics ${porcentaje(c.report_summary.click_rate)}` : "")}`,
          ),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as mailchimp };
