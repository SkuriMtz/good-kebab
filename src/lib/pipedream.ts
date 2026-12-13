import "server-only";

/**
 * PIPEDREAM CONNECT: la biblioteca de más de 3,000 apps dentro de Atendel. Tus clientes conectan
 * cualquiera desde «Más apps» (Pipedream maneja el permiso de cada app; nadie necesita cuenta en
 * Pipedream) y Atendel usa sus herramientas por el servidor MCP de Pipedream.
 *
 * - Variables en Vercel: PIPEDREAM_CLIENT_ID, PIPEDREAM_CLIENT_SECRET, PIPEDREAM_PROJECT_ID y, al
 *   tener clientes, PIPEDREAM_ENVIRONMENT=production (sin ella: development, gratis para probar).
 * - El usuario de Pipedream de cada cuenta es su id de Atendel (external_user_id): cada quien solo
 *   ve y usa SUS cuentas. Todo va a direcciones fijas de Pipedream, sin seguir redirecciones.
 */

const API = "https://api.pipedream.com/v1";
export const MCP_PIPEDREAM = "https://remote.mcp.pipedream.net/v3";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SLUG = /^[a-z0-9_]{1,80}$/;
export const CUENTA = /^apn_[A-Za-z0-9]{3,60}$/;

export class ErrorPipedream extends Error {
  constructor(
    mensaje: string,
    readonly status = 0,
  ) {
    super(mensaje);
    this.name = "ErrorPipedream";
  }
}

export type ConfigPipedream = { clientId: string; clientSecret: string; proyecto: string; entorno: "development" | "production" };

export function configPipedream(): ConfigPipedream | null {
  const clientId = process.env.PIPEDREAM_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.PIPEDREAM_CLIENT_SECRET?.trim() ?? "";
  const proyecto = process.env.PIPEDREAM_PROJECT_ID?.trim() ?? "";
  if (!clientId || !clientSecret || !/^proj_[A-Za-z0-9]{3,40}$/.test(proyecto)) return null;
  return { clientId, clientSecret, proyecto, entorno: process.env.PIPEDREAM_ENVIRONMENT?.trim() === "production" ? "production" : "development" };
}

function exigirConfig(): ConfigPipedream {
  const c = configPipedream();
  if (!c) throw new ErrorPipedream("Falta configurar «Más apps» en Vercel.");
  return c;
}

let cache: { token: string; vence: number; clave: string } | null = null;

/** El token del proyecto (client credentials, dura ~1 hora): se guarda en memoria hasta un minuto antes. */
export async function tokenPipedream(ahora = Date.now()): Promise<string> {
  const c = exigirConfig();
  const clave = `${c.clientId}:${c.proyecto}`;
  if (cache && cache.clave === clave && cache.vence > ahora) return cache.token;
  let res: Response;
  try {
    res = await fetch(`${API}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ grant_type: "client_credentials", client_id: c.clientId, client_secret: c.clientSecret }),
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ErrorPipedream("No se pudo hablar con Pipedream. Intenta de nuevo.");
  }
  const d = (await res.json().catch(() => ({}))) as { access_token?: unknown; expires_in?: unknown };
  if (!res.ok || typeof d.access_token !== "string") throw new ErrorPipedream("Pipedream no aceptó las claves de «Más apps» (revisa las variables en Vercel).", res.status);
  const s = Number(d.expires_in);
  cache = { token: d.access_token, vence: ahora + (Number.isFinite(s) && s > 120 ? s - 60 : 600) * 1000, clave };
  return d.access_token;
}

async function pd<T>(ruta: string, o: { metodo?: "GET" | "POST" | "DELETE"; cuerpo?: unknown; senal?: AbortSignal } = {}): Promise<T> {
  const c = exigirConfig();
  const token = await tokenPipedream();
  let res: Response;
  try {
    res = await fetch(`${API}${ruta}`, {
      method: o.metodo ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "x-pd-environment": c.entorno,
        ...(o.cuerpo !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: o.cuerpo !== undefined ? JSON.stringify(o.cuerpo) : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: o.senal ? AbortSignal.any([o.senal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ErrorPipedream("Pipedream no respondió. Intenta de nuevo.");
  }
  if (res.status === 401) cache = null;
  if (res.status === 204) return undefined as T;
  const texto = (await res.text()).slice(0, 2_000_000);
  if (!res.ok) throw new ErrorPipedream(res.status === 429 ? "Pipedream pidió esperar un momento. Intenta en un minuto." : `Pipedream respondió con un error (${res.status}).`, res.status);
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw new ErrorPipedream("Pipedream respondió algo que no se entendió.");
  }
}

const usuario = (ownerId: string) => {
  if (!UUID.test(ownerId)) throw new ErrorPipedream("Cuenta no válida.");
  return ownerId.toLowerCase();
};

const corto = (t: unknown, max: number) => (typeof t === "string" ? t.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Solo logos de Pipedream (los demás no se muestran: la página solo deja cargar imágenes de ahí). */
const logo = (v: unknown) => (typeof v === "string" && /^https:\/\/pipedream\.com\/s\.v0\/app_[A-Za-z0-9]{1,40}\/logo\/(?:orig|\d{2,3})$/.test(v) ? v.replace(/\/orig$/, "/48") : "");

export type AppPd = { slug: string; nombre: string; logo: string; descripcion: string; categorias: string[] };

type AppCruda = { name_slug?: unknown; name?: unknown; img_src?: unknown; description?: unknown; categories?: unknown };

const aApp = (a: AppCruda): AppPd | null => {
  const slug = typeof a.name_slug === "string" && SLUG.test(a.name_slug) ? a.name_slug : "";
  const nombre = corto(a.name, 80);
  if (!slug || !nombre) return null;
  return {
    slug,
    nombre,
    logo: logo(a.img_src),
    descripcion: corto(a.description, 160),
    categorias: Array.isArray(a.categories) ? a.categories.map((x) => corto(x, 40)).filter(Boolean).slice(0, 3) : [],
  };
};

/** La biblioteca: busca entre las apps que tienen acciones (las que Atendel puede usar), las más populares primero. */
export async function buscarApps(q: string, despues?: string): Promise<{ apps: AppPd[]; siguiente: string | null; total: number | null }> {
  const params = new URLSearchParams({ limit: "24", has_actions: "true", sort_key: "featured_weight", sort_direction: "desc" });
  const texto = corto(q, 80);
  if (texto) params.set("q", texto);
  if (despues && /^[A-Za-z0-9_=-]{1,200}$/.test(despues)) params.set("after", despues);
  const r = await pd<{ data?: AppCruda[]; page_info?: { end_cursor?: unknown; total_count?: unknown; count?: unknown } }>(`/connect/apps?${params}`);
  const apps = (r.data ?? []).map(aApp).filter((x): x is AppPd => Boolean(x));
  const fin = r.page_info?.end_cursor;
  const total = Number(r.page_info?.total_count);
  return { apps, siguiente: typeof fin === "string" && fin && apps.length >= 24 ? fin : null, total: Number.isFinite(total) ? total : null };
}

/** El enlace para conectar UNA app (lo abre la persona; dura 15 min). Al terminar, Pipedream regresa a Atendel. */
export async function enlaceConectar(ownerId: string, app: string, origen: string): Promise<string> {
  const c = exigirConfig();
  if (!SLUG.test(app)) throw new ErrorPipedream("Esa app no es válida.");
  const r = await pd<{ connect_link_url?: unknown }>(`/connect/${c.proyecto}/tokens`, {
    metodo: "POST",
    cuerpo: {
      external_user_id: usuario(ownerId),
      scope: "connect:accounts:write",
      allowed_origins: [origen],
      success_redirect_uri: `${origen}/api/pipedream/listo`,
      error_redirect_uri: `${origen}/panel?vista=negocio&tab=apps&pipedream=error`,
      expires_in: 900,
      app_id: app,
    },
  });
  const url = typeof r.connect_link_url === "string" ? r.connect_link_url : "";
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new ErrorPipedream("Pipedream no regresó el enlace para conectar.");
  }
  if (u.protocol !== "https:" || u.hostname !== "pipedream.com") throw new ErrorPipedream("Pipedream regresó un enlace raro; por seguridad no lo abro.");
  u.searchParams.set("app", app);
  return u.toString();
}

export type CuentaPd = { id: string; slug: string; nombre: string; logo: string; sana: boolean };

/** Las apps que esta cuenta de Atendel conectó por «Más apps». */
export async function cuentasDe(ownerId: string, senal?: AbortSignal): Promise<CuentaPd[]> {
  const c = exigirConfig();
  const r = await pd<unknown>(`/connect/${c.proyecto}/users/${encodeURIComponent(usuario(ownerId))}/accounts`, { senal });
  const lista = Array.isArray(r) ? r : Array.isArray((r as { data?: unknown })?.data) ? ((r as { data: unknown[] }).data) : [];
  return lista
    .slice(0, 200)
    .map((x) => {
      const a = (x ?? {}) as { id?: unknown; healthy?: unknown; dead?: unknown; app?: AppCruda };
      const app = a.app ? aApp(a.app) : null;
      return typeof a.id === "string" && CUENTA.test(a.id) && app ? { id: a.id, slug: app.slug, nombre: app.nombre, logo: app.logo, sana: a.healthy !== false && a.dead !== true } : null;
    })
    .filter((x): x is CuentaPd => Boolean(x));
}

/** Quita UNA app conectada: solo si es de esta cuenta. */
export async function quitarCuenta(ownerId: string, cuentaId: string): Promise<boolean> {
  const c = exigirConfig();
  if (!CUENTA.test(cuentaId)) return false;
  if (!(await cuentasDe(ownerId)).some((x) => x.id === cuentaId)) return false;
  await pd(`/connect/${c.proyecto}/accounts/${cuentaId}`, { metodo: "DELETE" });
  return true;
}

/** Al desconectar «Más apps»: se borran todas sus apps conectadas en Pipedream. */
export async function quitarTodo(ownerId: string): Promise<void> {
  const c = exigirConfig();
  await pd(`/connect/${c.proyecto}/users/${encodeURIComponent(usuario(ownerId))}`, { metodo: "DELETE" });
}

/** Las cabeceras del servidor MCP de Pipedream para una app de esta cuenta. */
export function cabecerasMcp(ownerId: string, app: string): Record<string, string> {
  const c = exigirConfig();
  if (!SLUG.test(app)) throw new ErrorPipedream("Esa app no es válida.");
  return { "x-pd-project-id": c.proyecto, "x-pd-environment": c.entorno, "x-pd-external-user-id": usuario(ownerId), "x-pd-app-slug": app };
}
