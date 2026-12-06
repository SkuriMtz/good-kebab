import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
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
import { enviarJson, argFechaHora } from "./_escribe";

/**
 * ZOOM (OAuth "General app" de usuario; developers.zoom.us, nov 2026):
 * - Autorizar: https://zoom.us/oauth/authorize. Los permisos (scopes
 *   granulares) se eligen en la app del Marketplace, no en la URL:
 *   `meeting:read:list_meetings` y `user:read:user`.
 * - Token: POST https://zoom.us/oauth/token con Basic. El access token dura
 *   1 hora; cada renovación regresa un refresh token nuevo (dura 90 días).
 * - Revocar: POST https://zoom.us/oauth/revoke.
 * - API: https://api.zoom.us/v2 (users/me y users/me/meetings?type=upcoming).
 */

const NOMBRE = "Zoom";
const API = "https://api.zoom.us/v2";
// Leer y, para HACER cosas, crear reuniones
export const SCOPES_ZOOM = ["meeting:read:list_meetings", "user:read:user", "meeting:write:meeting"];

type RespuestaToken = { access_token: string; refresh_token?: string; expires_in?: number };

const credenciales = () => ({ id: variable("ZOOM_CLIENT_ID"), secreto: variable("ZOOM_CLIENT_SECRET") });

const aTokens = (r: RespuestaToken, anterior?: Tokens): Tokens => ({
  access_token: r.access_token,
  refresh_token: r.refresh_token ?? anterior?.refresh_token,
  expira_en: expiraEn(r.expires_in),
  extra: anterior?.extra,
});

function api<T>(token: string, ruta: string, senal?: AbortSignal) {
  return pedirJson<T>(NOMBRE, `${API}${ruta}`, { encabezados: { Authorization: `Bearer ${token}` }, senal });
}

type Reunion = { id?: number; topic?: string; start_time?: string; duration?: number; type?: number; join_url?: string; agenda?: string };

/* ---------------- Lo que HACE ---------------- */

const zoomCrear = herramienta({
  nombre: "zoom_crear_reunion",
  descripcion: "CREA una reunión de Zoom (fecha y hora local, duración) y regresa el link para entrar.",
  app: "zoom",
  agentes: ["lola", "iris"],
  proveedor: NOMBRE,
  esquema: esquema({ tema: { type: "string" }, inicio: { type: "string", description: "AAAA-MM-DDTHH:MM (hora local)." }, duracion_min: { type: "integer", minimum: 15, maximum: 480 } }, ["tema", "inicio"]),
  hace: { categoria: "citas", resumen: (args) => `Crear la reunión de Zoom «${linea(txt(args, "tema", { requerido: true, max: 200 }), 80)}» el ${txt(args, "inicio", { requerido: true, max: 20 }).replace("T", " ")}` },
  async ejecutar(args, ctx) {
    const tema = txt(args, "tema", { requerido: true, max: 200 });
    const zona = ctx.zona || "America/Mexico_City";
    const inicio = argFechaHora(args, "inicio", zona)!;
    if (inicio.getTime() < Date.now() - 60_000) throw new ErrorProveedor("Esa fecha y hora ya pasaron.");
    const dur = Number(args.duracion_min ?? 60);
    if (!Number.isInteger(dur) || dur < 15 || dur > 480) throw new ErrorProveedor("La duración tiene que ser de 15 a 480 minutos.");
    const r = await enviarJson<{ join_url?: string }>(NOMBRE, `${API}/users/me/meetings`, {
      autorizacion: `Bearer ${(await ctx.token()).access_token}`,
      cuerpo: { topic: tema, type: 2, start_time: inicio.toISOString().replace(/\.\d{3}Z$/, "Z"), duration: dur, timezone: zona },
      senal: ctx.senal,
      permiso: "A la conexión con Zoom le falta permiso para crear reuniones. Vuelve a conectarla en Tu negocio › Apps.",
    });
    return `Listo: quedó la reunión «${linea(tema, 120)}».${r.join_url ? ` Link para entrar: ${r.join_url}` : ""}`;
  },
});

export const adaptador: Adaptador = {
  proveedor: "zoom",
  autenticacion: "oauth",
  variables: ["ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET"],

  urlAutorizacion({ state, redirectUri }) {
    return `https://zoom.us/oauth/authorize${consulta({ response_type: "code", client_id: credenciales().id, redirect_uri: redirectUri, state })}`;
  },

  async intercambiar({ code, redirectUri }) {
    const { id, secreto } = credenciales();
    const r = await pedirToken<RespuestaToken>(
      NOMBRE,
      "https://zoom.us/oauth/token",
      formulario({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
      { Authorization: basico(id, secreto) },
    );
    return aTokens(r);
  },

  async renovar(t) {
    if (!t.refresh_token) throw sinRenovacion(NOMBRE);
    const { id, secreto } = credenciales();
    const r = await pedirToken<RespuestaToken>(
      NOMBRE,
      "https://zoom.us/oauth/token",
      formulario({ grant_type: "refresh_token", refresh_token: t.refresh_token }),
      { Authorization: basico(id, secreto) },
      // Zoom dice {"reason":"Invalid Token!","error":"invalid_request"} si el refresh token venció o se revocó
      (_estado, c) => /invalid token/i.test(String((c as { reason?: unknown } | null)?.reason ?? "")),
    );
    return aTokens(r, t);
  },

  async revocar(t) {
    const { id, secreto } = credenciales();
    await pedirJson(NOMBRE, "https://zoom.us/oauth/revoke", {
      metodo: "POST",
      encabezados: { Authorization: basico(id, secreto), "Content-Type": "application/x-www-form-urlencoded" },
      cuerpo: formulario({ token: t.access_token }),
    }).catch(() => undefined);
  },

  async cuenta(t) {
    const yo = await api<{ email?: string; display_name?: string; first_name?: string; last_name?: string }>(t.access_token, "/users/me");
    return yo.email || yo.display_name || unir(yo.first_name, yo.last_name) || "Cuenta de Zoom";
  },

  herramientas: [zoomCrear, 
    herramienta({
      nombre: "zoom_proximas_reuniones",
      descripcion: "Lista las próximas reuniones de Zoom de la cuenta (fecha, hora, duración, tema y enlace). Solo lectura.",
      app: "zoom",
      agentes: ["lola"],
      proveedor: NOMBRE,
      esquema: esquema({
        limite: { type: "integer", minimum: 1, maximum: 30, description: "Cuántas reuniones como máximo. Por defecto 10." },
      }),
      async ejecutar(args, ctx) {
        const t = await ctx.token();
        const datos = await api<{ meetings?: Reunion[] }>(
          t.access_token,
          `/users/me/meetings${consulta({ type: "upcoming", page_size: argEntero(args, "limite", 10, 1, 30) })}`,
          ctx.senal,
        );
        const lista = (datos.meetings ?? []).sort((a, b) => (a.start_time ?? "9").localeCompare(b.start_time ?? "9"));
        if (!lista.length) return "No hay reuniones de Zoom próximas.";
        return [
          `Próximas reuniones de Zoom (${lista.length}):`,
          ...lista.map(
            (m) =>
              `- ${unir(
                fecha(m.start_time) || "recurrente sin hora fija",
                m.duration ? `${m.duration} min` : "",
                linea(m.topic, 100) || "Sin tema",
                m.agenda ? linea(m.agenda, 120) : "",
                m.join_url,
              )}`,
          ),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as zoom };
