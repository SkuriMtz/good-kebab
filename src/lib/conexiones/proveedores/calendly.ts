import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
import type { EventoEntrante } from "./comun-ventas";
import {
  ErrorProveedor,
  argEntero,
  basico,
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
import { argTexto as txt } from "../http";
import { enviarJson, argDia, argFechaHora, argCorreo, argTelefono, coincidePersona, diaEnZona } from "./_escribe";

/**
 * CALENDLY (OAuth 2.0; documentación de developer.calendly.com, nov 2026):
 * - Autorizar: https://auth.calendly.com/oauth/authorize con PKCE S256
 *   OBLIGATORIO para toda app y scopes separados por espacio.
 * - Token: POST https://auth.calendly.com/oauth/token con Basic
 *   (client_id:client_secret). El access token dura 2 horas; el refresh
 *   token es de UN solo uso (cada renovación regresa uno nuevo).
 * - Revocar: POST https://auth.calendly.com/oauth/revoke.
 * - API: https://api.calendly.com (users/me, scheduled_events, event_types).
 */

const NOMBRE = "Calendly";
const AUTH = "https://auth.calendly.com/oauth";
const API = "https://api.calendly.com";
export const SCOPES_CALENDLY = ["users:read", "scheduled_events:read", "event_types:read"];

type RespuestaToken = { access_token: string; refresh_token?: string; expires_in?: number; owner?: string; organization?: string };

const credenciales = () => ({ id: variable("CALENDLY_CLIENT_ID"), secreto: variable("CALENDLY_CLIENT_SECRET") });

function aTokens(r: RespuestaToken, anterior?: Tokens): Tokens {
  const extra = { ...(anterior?.extra ?? {}) };
  if (r.owner) extra.usuario = r.owner;
  if (r.organization) extra.organizacion = r.organization;
  return { access_token: r.access_token, refresh_token: r.refresh_token ?? anterior?.refresh_token, expira_en: expiraEn(r.expires_in), extra };
}

function api<T>(token: string, ruta: string, senal?: AbortSignal) {
  return pedirJson<T>(NOMBRE, `${API}${ruta}`, { encabezados: { Authorization: `Bearer ${token}` }, senal });
}

async function usuarioDe(t: Tokens, senal?: AbortSignal): Promise<string> {
  if (t.extra?.usuario) return t.extra.usuario;
  const yo = await api<{ resource?: { uri?: string } }>(t.access_token, "/users/me", senal);
  if (!yo.resource?.uri) throw new ErrorProveedor("Calendly no dijo cuál es tu usuario. Vuelve a conectar Calendly.");
  return yo.resource.uri;
}

const uuidDe = (uri: string) => uri.split("/").pop() ?? "";

type Evento = {
  uri: string;
  name?: string;
  status?: string;
  start_time?: string;
  end_time?: string;
  location?: { type?: string; location?: string; join_url?: string };
  invitees_counter?: { active?: number };
};
type Invitado = { name?: string; email?: string; status?: string };

/** Las citas próximas (60 días) y quién agendó: cada una es una reserva (la nueva la reconoce el que llama). */
export async function eventosCalendly(t: Tokens, senal: AbortSignal): Promise<EventoEntrante[]> {
  const usuario = await usuarioDe(t, senal);
  const ahora = new Date();
  const datos = await api<{ collection?: Evento[] }>(
    t.access_token,
    `/scheduled_events${consulta({ user: usuario, status: "active", sort: "start_time:asc", min_start_time: ahora.toISOString(), max_start_time: new Date(ahora.getTime() + 60 * 86_400_000).toISOString(), count: 50 })}`,
    senal,
  );
  return (datos.collection ?? []).filter((e) => /^[A-Za-z0-9-]{10,60}$/.test(uuidDe(e.uri))).map((e) => ({ id: uuidDe(e.uri), tipo: "reserva" as const, quien: "", correo: "", telefono: "", detalle: e.name ?? "", cuando: fecha(e.start_time), monto: null, moneda: "", ref: "" }));
}

/** Quién agendó una cita de Calendly (solo para las nuevas). */
export async function detalleCalendly(t: Tokens, e: EventoEntrante, senal: AbortSignal): Promise<EventoEntrante> {
  const r = await api<{ collection?: Invitado[] }>(t.access_token, `/scheduled_events/${e.id}/invitees?status=active&count=1`, senal);
  const v = r.collection?.[0];
  return { ...e, quien: v?.name ?? "", correo: v?.email ?? "" };
}

/* ---------------- Lo que HACE ---------------- */

const PERMISO_CALENDLY = "Calendly no dio permiso para hacer esto. Vuelve a conectar Calendly en Tu negocio › Apps.";

const calendlyCancelar = herramienta({
  nombre: "calendly_cancelar_cita",
  descripcion: "CANCELA una cita agendada en Calendly (id de la cita, nombre o correo del invitado y el día, como salen en calendly_proximas_citas) y le avisa al invitado con el motivo.",
  app: "calendly",
  agentes: ["lola"],
  proveedor: NOMBRE,
  esquema: esquema(
    {
      cita: { type: "string", description: "Id de la cita." },
      cliente: { type: "string", description: "Nombre o correo del invitado (como sale en calendly_proximas_citas)." },
      dia: { type: "string", description: "Día de la cita, AAAA-MM-DD." },
      motivo: { type: "string" },
    },
    ["cita", "cliente", "dia"],
  ),
  hace: {
    categoria: "citas",
    textoQueSale: (args) => (typeof args.motivo === "string" ? args.motivo : ""),
    resumen: (args) =>
      `Cancelar en Calendly la cita de ${linea(txt(args, "cliente", { requerido: true, max: 120 }), 60)} del ${argDia(args)} (${linea(txt(args, "cita", { requerido: true, max: 60 }), 40)})${args.motivo ? ` («${linea(String(args.motivo), 100)}»)` : ""}`,
  },
  async ejecutar(args, ctx) {
    const cita = txt(args, "cita", { requerido: true, max: 60 });
    if (!/^[A-Za-z0-9-]{10,60}$/.test(cita)) throw new ErrorProveedor("Ese no parece el id de una cita de Calendly.");
    const t = await ctx.token();
    const e = await api<{ resource?: { name?: string; start_time?: string; status?: string } }>(t.access_token, `/scheduled_events/${cita}`, ctx.senal);
    if (e.resource?.status !== "active") throw new ErrorProveedor("Esa cita ya no está activa.");
    // Lo aprobado dice de quién es y qué día: se revisa contra la cita real antes de cancelar
    const dia = argDia(args);
    const real = diaEnZona(e.resource?.start_time, ctx.zona || "America/Mexico_City");
    if (real !== dia) throw new ErrorProveedor(`No lo hice: esa cita es del ${real || "otro día"}, no del ${dia}. Revisa cuál es.`);
    const cliente = txt(args, "cliente", { requerido: true, max: 120 });
    const inv = await api<{ collection?: Invitado[] }>(t.access_token, `/scheduled_events/${cita}/invitees?count=100`, ctx.senal);
    const activos = (inv.collection ?? []).filter((i) => i.status !== "canceled");
    if (!activos.some((i) => coincidePersona(cliente, [i.name, i.email])))
      throw new ErrorProveedor(`No lo hice: «${linea(cliente, 60)}» no es invitado de esa cita. Revisa cuál es.`);
    await enviarJson(NOMBRE, `${API}/scheduled_events/${cita}/cancellation`, { autorizacion: `Bearer ${t.access_token}`, cuerpo: { reason: txt(args, "motivo", { max: 500 }) || "Cancelada por el negocio" }, senal: ctx.senal, permiso: PERMISO_CALENDLY });
    return `Listo: cancelé «${linea(e.resource?.name, 80)}» del ${fecha(e.resource?.start_time)}; Calendly le avisó al invitado.`;
  },
});

const calendlyLink = herramienta({
  nombre: "calendly_link_para_agendar",
  descripcion: "CREA un link de Calendly para que UN cliente agende una vez (de un tipo de evento, por su nombre, como sale en calendly_tipos_de_evento). Para mandárselo por WhatsApp o correo.",
  app: "calendly",
  agentes: ["lola"],
  proveedor: NOMBRE,
  esquema: esquema({ tipo: { type: "string", description: "Nombre del tipo de evento." } }, ["tipo"]),
  hace: { categoria: "citas", resumen: (args) => `Crear un link de Calendly de un solo uso para «${linea(txt(args, "tipo", { requerido: true, max: 100 }), 60)}»` },
  async ejecutar(args, ctx) {
    const tipo = txt(args, "tipo", { requerido: true, max: 100 }).toLowerCase();
    const t = await ctx.token();
    const usuario = await usuarioDe(t, ctx.senal);
    const d = await api<{ collection?: { uri?: string; name?: string; active?: boolean }[] }>(t.access_token, `/event_types?user=${encodeURIComponent(usuario)}&active=true&count=50`, ctx.senal);
    const cual = (d.collection ?? []).filter((x) => (x.name ?? "").toLowerCase() === tipo && x.uri);
    if (cual.length !== 1) throw new ErrorProveedor(`No encontré ese tipo de evento. Hay: ${(d.collection ?? []).map((x) => linea(x.name, 40)).join(", ")}.`);
    const r = await enviarJson<{ resource?: { booking_url?: string } }>(NOMBRE, `${API}/scheduling_links`, {
      autorizacion: `Bearer ${t.access_token}`,
      cuerpo: { max_event_count: 1, owner: cual[0].uri, owner_type: "EventType" },
      senal: ctx.senal,
      permiso: PERMISO_CALENDLY,
    });
    return `Listo: link para agendar «${linea(cual[0].name, 80)}» (un solo uso): ${r.resource?.booking_url ?? "(Calendly no regresó el link)"}`;
  },
});

export const adaptador: Adaptador = {
  proveedor: "calendly",
  autenticacion: "oauth",
  variables: ["CALENDLY_CLIENT_ID", "CALENDLY_CLIENT_SECRET"],

  urlAutorizacion({ state, redirectUri, codeChallenge }) {
    if (!codeChallenge) throw new ErrorProveedor("Calendly pide PKCE: falta el code_challenge.");
    return `${AUTH}/authorize${consulta({
      client_id: credenciales().id,
      response_type: "code",
      redirect_uri: redirectUri,
      scope: SCOPES_CALENDLY.join(" "),
      state,
      code_challenge_method: "S256",
      code_challenge: codeChallenge,
    })}`;
  },

  async intercambiar({ code, redirectUri, codeVerifier }) {
    const { id, secreto } = credenciales();
    const r = await pedirToken<RespuestaToken>(
      NOMBRE,
      `${AUTH}/token`,
      formulario({ grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id: id, code_verifier: codeVerifier }),
      { Authorization: basico(id, secreto) },
    );
    return aTokens(r);
  },

  async renovar(t) {
    if (!t.refresh_token) throw sinRenovacion(NOMBRE);
    const { id, secreto } = credenciales();
    const r = await pedirToken<RespuestaToken>(
      NOMBRE,
      `${AUTH}/token`,
      formulario({ grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: id }),
      { Authorization: basico(id, secreto) },
    );
    return aTokens(r, t);
  },

  async revocar(t) {
    const { id, secreto } = credenciales();
    await pedirJson(NOMBRE, `${AUTH}/revoke`, {
      metodo: "POST",
      encabezados: { "Content-Type": "application/x-www-form-urlencoded" },
      cuerpo: formulario({ client_id: id, client_secret: secreto, token: t.refresh_token ?? t.access_token }),
    }).catch(() => undefined);
  },

  async cuenta(t) {
    const yo = await api<{ resource?: { name?: string; email?: string } }>(t.access_token, "/users/me");
    return yo.resource?.email || yo.resource?.name || "Cuenta de Calendly";
  },

  herramientas: [calendlyCancelar, calendlyLink, 
    herramienta({
      nombre: "calendly_citas",
      descripcion:
        "Lista las próximas citas agendadas en Calendly (fecha, hora, tipo de evento, lugar y quién agendó). Solo lectura.",
      app: "calendly",
      agentes: ["lola"],
      proveedor: NOMBRE,
      esquema: esquema({
        dias: { type: "integer", minimum: 1, maximum: 60, description: "Cuántos días hacia adelante, desde hoy. Por defecto 14." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántas citas como máximo. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const t = await ctx.token();
        const usuario = await usuarioDe(t, ctx.senal);
        const dias = argEntero(args, "dias", 14, 1, 60);
        const ahora = new Date();
        const datos = await api<{ collection?: Evento[] }>(
          t.access_token,
          `/scheduled_events${consulta({
            user: usuario,
            status: "active",
            sort: "start_time:asc",
            min_start_time: ahora.toISOString(),
            max_start_time: new Date(ahora.getTime() + dias * 86_400_000).toISOString(),
            count: argEntero(args, "limite", 20, 1, 50),
          })}`,
          ctx.senal,
        );
        const eventos = datos.collection ?? [];
        if (!eventos.length) return `No hay citas agendadas en Calendly en los próximos ${dias} días.`;
        // Quién agendó: solo para las primeras 10 (una consulta por cita).
        const invitados = await Promise.allSettled(
          eventos.slice(0, 10).map((e) =>
            api<{ collection?: Invitado[] }>(t.access_token, `/scheduled_events/${uuidDe(e.uri)}/invitees?status=active&count=5`, ctx.senal),
          ),
        );
        return [
          `Citas en Calendly, próximos ${dias} días (${eventos.length}):`,
          ...eventos.map((e, i) => {
            const r = invitados[i];
            const quien =
              r?.status === "fulfilled"
                ? (r.value.collection ?? []).map((v) => unir(linea(v.name, 60), linea(v.email, 80))).join(", ")
                : "";
            const fin = e.end_time ? fecha(e.end_time).split(", ").pop() : "";
            const lugar = linea(e.location?.location, 80) || (e.location?.join_url ? "videollamada" : linea(e.location?.type, 40));
            return `- ${unir(`${fecha(e.start_time)}${fin ? `–${fin}` : ""}`, linea(e.name, 80), quien ? `con ${quien}` : "", lugar, `id ${linea(uuidDe(e.uri), 60)}`)}`;
          }),
        ].join("\n");
      },
    }),
    herramienta({
      nombre: "calendly_tipos_evento",
      descripcion: "Lista los tipos de cita activos de Calendly (nombre, duración y enlace para agendar). Solo lectura.",
      app: "calendly",
      agentes: ["lola"],
      proveedor: NOMBRE,
      esquema: esquema({}),
      async ejecutar(_args, ctx) {
        const t = await ctx.token();
        const usuario = await usuarioDe(t, ctx.senal);
        const datos = await api<{ collection?: { name?: string; duration?: number; scheduling_url?: string; kind?: string; active?: boolean }[] }>(
          t.access_token,
          `/event_types${consulta({ user: usuario, active: true, count: 50 })}`,
          ctx.senal,
        );
        const tipos = datos.collection ?? [];
        if (!tipos.length) return "No hay tipos de cita activos en Calendly.";
        return [
          `Tipos de cita en Calendly (${tipos.length}):`,
          ...tipos.map((e) => `- ${unir(linea(e.name, 80), e.duration ? `${e.duration} min` : "", e.kind === "group" ? "grupal" : "", e.scheduling_url)}`),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as calendly };
