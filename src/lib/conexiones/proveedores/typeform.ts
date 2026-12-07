import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
import type { EventoEntrante } from "./comun-ventas";
import {
  ErrorProveedor,
  argEntero,
  argTexto,
  consulta,
  esquema,
  expiraEn,
  fecha,
  formulario,
  herramienta,
  linea,
  pedirJson,
  pedirToken,
  sinRenovacion,
  unir,
  variable,
} from "./_comun-1";
import { enviarJson } from "./_escribe";

/**
 * TYPEFORM (OAuth 2; typeform.com/developers, nov 2026):
 * - Autorizar: https://api.typeform.com/oauth/authorize con scope
 *   "accounts:read forms:read responses:read offline" (offline = refresh token).
 * - Token: POST https://api.typeform.com/oauth/token (formulario con
 *   client_id y client_secret). El access token dura una semana.
 * - API: /me, /forms y /forms/{id}/responses.
 *   (Las cuentas del centro de datos de la UE usan api.eu.typeform.com; esta
 *   versión usa el de siempre.)
 */

const NOMBRE = "Typeform";
const API = "https://api.typeform.com";
// Leer y, para HACER cosas, crear formularios
export const SCOPES_TYPEFORM = ["accounts:read", "forms:read", "responses:read", "offline", "forms:write"];

const credenciales = () => ({ id: variable("TYPEFORM_CLIENT_ID"), secreto: variable("TYPEFORM_CLIENT_SECRET") });

type RespuestaToken = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };
const aTokens = (r: RespuestaToken, anterior?: Tokens): Tokens => ({
  access_token: r.access_token,
  refresh_token: r.refresh_token ?? anterior?.refresh_token,
  expira_en: expiraEn(r.expires_in),
  extra: { ...(anterior?.extra ?? {}), ...(r.scope ? { scopes: r.scope } : {}) },
});

function api<T>(t: Tokens, ruta: string, params: Record<string, string | number | undefined> = {}, senal?: AbortSignal) {
  return pedirJson<T>(NOMBRE, `${API}${ruta}${consulta(params)}`, { encabezados: { Authorization: `Bearer ${t.access_token}` }, senal });
}

type Respuesta = {
  submitted_at?: string;
  answers?: {
    field?: { id?: string; ref?: string };
    type?: string;
    text?: string;
    email?: string;
    phone_number?: string;
    url?: string;
    number?: number;
    boolean?: boolean;
    date?: string;
    choice?: { label?: string; other?: string };
    choices?: { labels?: string[]; other?: string };
    file_url?: string;
  }[];
};

function valor(a: NonNullable<Respuesta["answers"]>[number]): string {
  switch (a.type) {
    case "choice":
      return linea(a.choice?.label ?? a.choice?.other, 120);
    case "choices":
      return linea([...(a.choices?.labels ?? []), a.choices?.other].filter(Boolean).join(", "), 200);
    case "boolean":
      return a.boolean ? "sí" : "no";
    case "number":
      return String(a.number ?? "");
    case "file_url":
      return "(archivo adjunto)";
    default:
      return linea(a.text ?? a.email ?? a.phone_number ?? a.url ?? a.date ?? "", 300);
  }
}

/** Acepta el id o el link del formulario (https://xxx.typeform.com/to/<id>). */
const idForm = (v: string) => (v.match(/\/to\/([A-Za-z0-9]{4,20})/)?.[1] ?? v).trim();

/* ---------------- Lo que HACE ---------------- */

const TIPOS_TF: Record<string, string> = { texto: "short_text", parrafo: "long_text", opcion: "multiple_choice", correo: "email", telefono: "phone_number", calificacion: "rating", si_no: "yes_no" };

const typeformCrear = herramienta({
  nombre: "typeform_crear_formulario",
  descripcion: "CREA un formulario de Typeform con sus preguntas (texto, parrafo, opcion, correo, telefono, calificacion o si_no). Regresa el link para responderlo.",
  app: "typeform",
  agentes: ["victor"],
  proveedor: NOMBRE,
  esquema: esquema(
    {
      titulo: { type: "string" },
      preguntas: {
        type: "array",
        items: { type: "object", properties: { titulo: { type: "string" }, tipo: { type: "string", enum: Object.keys(TIPOS_TF) }, opciones: { type: "array", items: { type: "string" } }, obligatoria: { type: "boolean" } }, required: ["titulo"] },
      },
    },
    ["titulo", "preguntas"],
  ),
  hace: { categoria: "apps", resumen: (args) => `Crear en Typeform el formulario «${linea(argTexto(args, "titulo", 200), 80)}»` },
  async ejecutar(args, ctx) {
    const titulo = argTexto(args, "titulo", 200);
    if (!titulo) throw new ErrorProveedor("Falta el título.");
    const crudas = Array.isArray(args.preguntas) ? args.preguntas.slice(0, 40) : [];
    if (!crudas.length) throw new ErrorProveedor("Faltan las preguntas.");
    const fields = crudas.map((x, i) => {
      const q = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      const t = TIPOS_TF[argTexto(q, "tipo", 20) || "texto"];
      if (!t) throw new ErrorProveedor(`La pregunta ${i + 1} tiene un tipo que no conozco.`);
      const opciones = (Array.isArray(q.opciones) ? q.opciones : []).filter((o): o is string => typeof o === "string" && !!o.trim()).slice(0, 30);
      if (t === "multiple_choice" && opciones.length < 2) throw new ErrorProveedor(`La pregunta ${i + 1} necesita al menos 2 opciones.`);
      return {
        title: argTexto(q, "titulo", 300) || `Pregunta ${i + 1}`,
        type: t,
        validations: { required: q.obligatoria === true },
        ...(t === "multiple_choice" ? { properties: { choices: opciones.map((label) => ({ label: label.slice(0, 200) })) } } : {}),
      };
    });
    const r = await enviarJson<{ _links?: { display?: string } }>(NOMBRE, `${API}/forms`, {
      autorizacion: `Bearer ${(await ctx.token()).access_token}`,
      cuerpo: { title: titulo, fields },
      senal: ctx.senal,
      permiso: "A la conexión con Typeform le falta permiso para crear formularios. Vuelve a conectarla en Tu negocio › Apps.",
    });
    return `Listo: creé el formulario «${linea(titulo, 120)}».${r._links?.display ? ` Link: ${r._links.display}` : ""}`;
  },
});

/** Las respuestas del último día de los 5 formularios más recientes: cada una es un formulario. */
export async function eventosTypeform(t: Tokens, senal: AbortSignal): Promise<EventoEntrante[]> {
  const formas = await api<{ items?: { id: string; title?: string }[] }>(t, "/forms", { page_size: 5, sort_by: "last_updated_at", order_by: "desc" }, senal);
  const desde = new Date(Date.now() - 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const r: EventoEntrante[] = [];
  for (const f of (formas.items ?? []).filter((x) => /^[A-Za-z0-9]{4,40}$/.test(x.id)).slice(0, 5)) {
    const resp = await api<{ items?: (Respuesta & { response_id?: string; token?: string })[] }>(t, `/forms/${f.id}/responses`, { page_size: 20, completed: "true", since: desde }, senal);
    for (const x of resp.items ?? []) {
      const id = x.response_id ?? x.token;
      if (!id) continue;
      const a = x.answers ?? [];
      const textos = a.map((y) => y.text ?? y.choice?.label ?? (y.number !== undefined ? String(y.number) : "") ?? "").filter(Boolean);
      r.push({
        id: `${f.id}:${id}`,
        tipo: "formulario",
        quien: a.find((y) => y.type === "text")?.text ?? "",
        correo: a.find((y) => y.email)?.email ?? "",
        telefono: a.find((y) => y.phone_number)?.phone_number ?? "",
        detalle: `${f.title ?? "Formulario"}: ${textos.join(" · ")}`,
        cuando: "",
        monto: null,
        moneda: "",
        ref: f.title ?? "",
      });
    }
  }
  return r;
}

export const adaptador: Adaptador = {
  proveedor: "typeform",
  autenticacion: "oauth",
  variables: ["TYPEFORM_CLIENT_ID", "TYPEFORM_CLIENT_SECRET"],

  urlAutorizacion({ state, redirectUri }) {
    return `${API}/oauth/authorize${consulta({ client_id: credenciales().id, redirect_uri: redirectUri, scope: SCOPES_TYPEFORM.join(" "), state })}`;
  },

  async intercambiar({ code, redirectUri }) {
    const { id, secreto } = credenciales();
    return aTokens(
      await pedirToken<RespuestaToken>(NOMBRE, `${API}/oauth/token`, formulario({ grant_type: "authorization_code", code, client_id: id, client_secret: secreto, redirect_uri: redirectUri })),
    );
  },

  async renovar(t) {
    if (!t.refresh_token) throw sinRenovacion(NOMBRE);
    const { id, secreto } = credenciales();
    return aTokens(
      await pedirToken<RespuestaToken>(
        NOMBRE,
        `${API}/oauth/token`,
        formulario({ grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: id, client_secret: secreto, scope: SCOPES_TYPEFORM.join(" ") }),
      ),
      t,
    );
  },

  async cuenta(t) {
    const yo = await api<{ alias?: string; email?: string }>(t, "/me");
    return yo.email || yo.alias || "Cuenta de Typeform";
  },

  herramientas: [typeformCrear, 
    herramienta({
      nombre: "typeform_formularios",
      descripcion: "Lista los formularios de Typeform de la cuenta (nombre, id, última actualización y enlace). Solo lectura.",
      app: "typeform",
      agentes: ["victor"],
      proveedor: NOMBRE,
      esquema: esquema({
        buscar: { type: "string", description: "Texto para filtrar por nombre del formulario." },
      }),
      async ejecutar(args, ctx) {
        const r = await api<{ items?: { id: string; title?: string; last_updated_at?: string; _links?: { display?: string } }[] }>(
          await ctx.token(),
          "/forms",
          { search: argTexto(args, "buscar", 100) || undefined, page_size: 50 },
          ctx.senal,
        );
        const lista = r.items ?? [];
        if (!lista.length) return "No hay formularios en Typeform.";
        return [
          `Formularios de Typeform (${lista.length}):`,
          ...lista.map((f) => `- ${unir(linea(f.title, 100), `id ${f.id}`, f.last_updated_at ? `actualizado ${fecha(f.last_updated_at)}` : "", f._links?.display)}`),
        ].join("\n");
      },
    }),
    herramienta({
      nombre: "typeform_respuestas",
      descripcion: "Lee las respuestas más recientes de un formulario de Typeform, con cada pregunta y lo que contestaron. Solo lectura.",
      app: "typeform",
      agentes: ["victor"],
      proveedor: NOMBRE,
      esquema: esquema(
        {
          formulario: { type: "string", description: "Id o link del formulario (de typeform_formularios)." },
          limite: { type: "integer", minimum: 1, maximum: 25, description: "Cuántas respuestas. Por defecto 10." },
        },
        ["formulario"],
      ),
      async ejecutar(args, ctx) {
        const id = idForm(argTexto(args, "formulario", 300));
        if (!/^[A-Za-z0-9]{4,20}$/.test(id)) throw new ErrorProveedor("Ese no parece el id de un formulario de Typeform. Búscalo con typeform_formularios.");
        const t = await ctx.token();
        const [form, r] = await Promise.all([
          api<{ title?: string; fields?: { id?: string; ref?: string; title?: string }[] }>(t, `/forms/${id}`, {}, ctx.senal),
          api<{ total_items?: number; items?: Respuesta[] }>(t, `/forms/${id}/responses`, { page_size: argEntero(args, "limite", 10, 1, 25), completed: "true" }, ctx.senal),
        ]);
        const preguntas = new Map<string, string>();
        for (const f of form.fields ?? []) if (f.id) preguntas.set(f.id, linea(f.title, 80));
        const lista = r.items ?? [];
        if (!lista.length) return `El formulario "${linea(form.title, 80)}" no tiene respuestas todavía.`;
        return [
          `Respuestas de "${linea(form.title, 80)}" (${lista.length} de ${r.total_items ?? lista.length}, de la más reciente):`,
          ...lista.map((x) =>
            [`• ${fecha(x.submitted_at) || "sin fecha"}`, ...(x.answers ?? []).map((a) => `  - ${preguntas.get(a.field?.id ?? "") || a.field?.ref || "Pregunta"}: ${valor(a)}`)].join("\n"),
          ),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as typeform };
