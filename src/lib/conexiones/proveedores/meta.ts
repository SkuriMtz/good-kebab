import { createHmac } from "crypto";
import type { PlaticaEntrante } from "./comun-ventas";
import type { Adaptador, IdApp, Tokens } from "@/lib/nucleo-tipos";
import { whatsappClientes, whatsappEscribirAClientes } from "@/lib/whatsapp/escribir-primero";
import { argTexto,
  ErrorProveedor,
  argEntero,
  consulta,
  esquema,
  fecha,
  herramienta,
  linea,
  mensajePorEstado,
  pedirJson,
  unir,
  variable,
  type Pedido,
} from "./_comun-1";

/**
 * META: WhatsApp Business, Instagram, Messenger y las reseñas de la página con Facebook Login.
 *
 * - Login: https://www.facebook.com/v27.0/dialog/oauth (Graph API v27.0, la
 *   vigente en la documentación de Meta al 5 nov 2026).
 * - El código se cambia por un token corto y luego por uno de LARGA duración
 *   (~60 días; Meta no da refresh token: al vencer, se vuelve a conectar).
 * - En `extra` se guardan los ids que hacen falta: la página (page_id y su
 *   page_token, que no vence si sale de un token largo), la cuenta de
 *   Instagram profesional ligada (ig_user_id), la cuenta de WhatsApp Business
 *   (waba_id, sacada de debug_token) y su número (phone_number_id).
 * - Cada llamada lleva appsecret_proof (HMAC del token con META_APP_SECRET).
 * - La API de WhatsApp Cloud NO deja leer el historial de chats: los
 *   mensajes nuevos de los clientes llegan por webhook
 *   (/api/whatsapp/webhook) y Aura los contesta (src/lib/whatsapp). Aquí
 *   solo se leen números y plantillas.
 */

const VERSION = "v27.0";
const GRAPH = `https://graph.facebook.com/${VERSION}`;
const NOMBRE = "Meta";
const SESENTA_DIAS = 60 * 24 * 60 * 60;

/** Permisos por app (documentación de Meta: Conversations API, WhatsApp Cloud API). */
export const PERMISOS_META: Partial<Record<IdApp, string[]>> = {
  whatsapp_business: ["whatsapp_business_management", "whatsapp_business_messaging", "business_management"],
  messenger: ["pages_show_list", "pages_messaging", "pages_manage_metadata", "pages_read_engagement", "business_management"],
  instagram: ["instagram_basic", "instagram_manage_messages", "pages_show_list", "pages_manage_metadata", "business_management"],
  facebook_resenas: ["pages_show_list", "pages_read_user_content", "pages_read_engagement", "business_management"],
};

/** El permiso sin el cual la app no sirve (para saber qué apps quedaron concedidas). */
const PERMISO_CLAVE: Partial<Record<IdApp, string>> = {
  whatsapp_business: "whatsapp_business_management",
  messenger: "pages_messaging",
  instagram: "instagram_manage_messages",
  facebook_resenas: "pages_read_user_content",
};

export function permisosMeta(apps: IdApp[]): string[] {
  const propias = apps.filter((a) => PERMISOS_META[a]);
  const lista = (propias.length ? propias : (Object.keys(PERMISOS_META) as IdApp[])).flatMap((a) => PERMISOS_META[a] ?? []);
  return Array.from(new Set(lista));
}

const prueba = (token: string) => createHmac("sha256", variable("META_APP_SECRET")).update(token).digest("hex");

/** Mensajes de error de Graph: el código 190 es token vencido o revocado. */
function interpretarGraph(_estado: number, cuerpo: unknown): string | { mensaje: string; status: number } | undefined {
  const e = (cuerpo as { error?: { code?: number } } | null)?.error;
  if (e?.code === 190 || e?.code === 102) return { mensaje: mensajePorEstado(NOMBRE, 401), status: 401 };
  if (e?.code === 10 || e?.code === 200 || (typeof e?.code === "number" && e.code >= 200 && e.code < 300))
    return "Meta no dio permiso para ver esto. Puede faltar la revisión de la app en Meta o un permiso al conectar.";
  if (e?.code === 4 || e?.code === 17 || e?.code === 32 || e?.code === 613) return { mensaje: mensajePorEstado(NOMBRE, 429), status: 429 };
  return undefined;
}

/** GET a Graph con el token en el encabezado y su appsecret_proof. */
function graph<T>(ruta: string, token: string, params: Record<string, string | number | undefined> = {}, extra: Pedido = {}) {
  const url = `${GRAPH}${ruta}${consulta({ ...params, appsecret_proof: prueba(token) })}`;
  return pedirJson<T>(NOMBRE, url, { encabezados: { Authorization: `Bearer ${token}` }, interpretar: interpretarGraph, ...extra });
}

type Pagina = { id: string; name?: string; access_token?: string; instagram_business_account?: { id: string; username?: string } };

/** Busca página, Instagram y WhatsApp de la cuenta. Todo es "mejor esfuerzo": si algo no está, se queda vacío. */
async function datosDeLaCuenta(token: string): Promise<Record<string, string>> {
  const extra: Record<string, string> = {};
  const [yo, paginas, depuracion] = await Promise.allSettled([
    graph<{ id: string; name?: string }>("/me", token, { fields: "id,name" }),
    graph<{ data?: Pagina[] }>("/me/accounts", token, { fields: "id,name,access_token,instagram_business_account{id,username}", limit: 50 }),
    pedirJson<{ data?: { scopes?: string[]; granular_scopes?: { scope: string; target_ids?: string[] }[] } }>(
      NOMBRE,
      `${GRAPH}/debug_token${consulta({ input_token: token, access_token: `${variable("META_APP_ID")}|${variable("META_APP_SECRET")}` })}`,
    ),
  ]);
  if (yo.status === "fulfilled" && yo.value.name) extra.nombre = yo.value.name;
  if (paginas.status === "fulfilled") {
    const lista = (paginas.value.data ?? []).filter((p) => p.id && p.access_token);
    const elegida = lista.find((p) => p.instagram_business_account?.id) ?? lista[0];
    if (elegida) {
      extra.page_id = elegida.id;
      extra.page_token = elegida.access_token!;
      if (elegida.name) extra.page_name = elegida.name;
      if (elegida.instagram_business_account?.id) {
        extra.ig_user_id = elegida.instagram_business_account.id;
        if (elegida.instagram_business_account.username) extra.ig_username = elegida.instagram_business_account.username;
      }
      extra.paginas = String(lista.length);
    }
  }
  if (depuracion.status === "fulfilled") {
    // Qué permisos concedió de verdad: el marco solo activa las apps cubiertas (extra.apps)
    const concedidos = depuracion.value.data?.scopes;
    if (Array.isArray(concedidos)) {
      extra.scopes = concedidos.join(" ");
      extra.apps = (Object.keys(PERMISO_CLAVE) as IdApp[]).filter((a) => concedidos.includes(PERMISO_CLAVE[a]!)).join(",");
    }
    const alcances = depuracion.value.data?.granular_scopes ?? [];
    const waba = alcances.find((s) => s.scope === "whatsapp_business_management")?.target_ids?.[0];
    if (waba && /^\d+$/.test(waba)) {
      extra.waba_id = waba;
      try {
        const numeros = await graph<{ data?: { id: string; display_phone_number?: string }[] }>(`/${waba}/phone_numbers`, token, {
          fields: "id,display_phone_number",
        });
        const n = numeros.data?.[0];
        if (n?.id) {
          extra.phone_number_id = n.id;
          if (n.display_phone_number) extra.telefono = n.display_phone_number;
        }
      } catch {
        // Sin número todavía: la herramienta lo dice.
      }
    }
  }
  return extra;
}

/* ---------------- Herramientas ---------------- */

type Participante = { id?: string; name?: string; username?: string };
type Conversacion = {
  id: string;
  updated_time?: string;
  participants?: { data?: Participante[] };
  messages?: { data?: { id?: string; message?: string; created_time?: string; from?: Participante }[] };
};

async function conversaciones(t: Tokens, plataforma: "messenger" | "instagram", args: Record<string, unknown>, senal: AbortSignal) {
  const pagina = t.extra?.page_id;
  const tokenPagina = t.extra?.page_token;
  if (!pagina || !tokenPagina) throw new ErrorProveedor("No encontré una página de Facebook en tu conexión de Meta. Vuelve a conectar y elige tu página.");
  if (plataforma === "instagram" && !t.extra?.ig_user_id)
    throw new ErrorProveedor("Tu página de Facebook no tiene una cuenta profesional de Instagram ligada. Lígala en Meta y vuelve a conectar.");
  const limite = argEntero(args, "limite", 5, 1, 10);
  const porConversacion = argEntero(args, "mensajes", 5, 1, 10);
  const datos = await graph<{ data?: Conversacion[] }>(
    `/${pagina}/conversations`,
    tokenPagina,
    { platform: plataforma, fields: `participants,updated_time,messages.limit(${porConversacion}){message,from,created_time}`, limit: limite },
    { senal },
  );
  const lista = datos.data ?? [];
  if (!lista.length) return `No hay conversaciones recientes en ${plataforma === "instagram" ? "Instagram" : "Messenger"}.`;
  const propio = plataforma === "instagram" ? t.extra?.ig_user_id : pagina;
  return lista
    .map((c) => {
      const otros = (c.participants?.data ?? []).filter((p) => p.id !== propio);
      const quien = otros.map((p) => unir(p.name || (p.username ? `@${p.username}` : ""), p.id ? `id ${p.id}` : "")).filter(Boolean).join(", ") || "una persona";
      const mensajes = [...(c.messages?.data ?? [])]
        .reverse()
        .map((m) => {
          const de = m.from?.id === propio ? "Tu negocio" : m.from?.name || (m.from?.username ? `@${m.from.username}` : "Cliente");
          return `- ${unir(de, fecha(m.created_time))}: ${linea(m.message, 300) || "(sin texto: foto, audio o adjunto)"}`;
        });
      return [`Conversación con ${quien} (última actividad: ${fecha(c.updated_time) || "sin fecha"})`, ...mensajes].join("\n");
    })
    .join("\n\n");
}

/** Las pláticas con mensajes de clientes de las últimas 24 horas (Messenger o Instagram), para los movimientos. */
export async function platicasEntrantesMeta(t: Tokens, plataforma: "messenger" | "instagram", senal: AbortSignal): Promise<PlaticaEntrante[]> {
  const pagina = t.extra?.page_id;
  const tokenPagina = t.extra?.page_token;
  if (!pagina || !tokenPagina) return [];
  const propio = plataforma === "instagram" ? t.extra?.ig_user_id : pagina;
  if (!propio) return [];
  const datos = await graph<{ data?: Conversacion[] }>(
    `/${pagina}/conversations`,
    tokenPagina,
    { platform: plataforma, fields: "participants,updated_time,messages.limit(10){id,message,from,created_time}", limit: 15 },
    { senal },
  );
  const desde = Date.now() - 86_400_000;
  const r: PlaticaEntrante[] = [];
  for (const c of datos.data ?? []) {
    const otro = (c.participants?.data ?? []).find((p) => p.id && p.id !== propio);
    if (!otro?.id) continue;
    const mensajes = (c.messages?.data ?? [])
      .filter((m) => m.id && m.from?.id === otro.id && m.message && new Date(String(m.created_time ?? "")).getTime() > desde)
      .map((m) => ({ id: String(m.id), texto: String(m.message), fecha: new Date(String(m.created_time)) }))
      .reverse();
    if (mensajes.length) r.push({ deId: String(otro.id), deNombre: otro.name || (otro.username ? `@${otro.username}` : ""), mensajes });
  }
  return r;
}

function wabaDe(t: Tokens) {
  const waba = t.extra?.waba_id;
  if (!waba) throw new ErrorProveedor("No encontré tu cuenta de WhatsApp Business. Vuelve a conectar Meta y elige tu cuenta de WhatsApp.");
  return waba;
}

const SIN_HISTORIAL =
  "La API de WhatsApp Cloud no deja leer el historial viejo de chats; los mensajes nuevos de los clientes llegan solos a Atendel (se ven con ver_atendel, parte whatsapp).";

/* ---------------- Lo que HACE: contestar mensajes directos ---------------- */

function crearResponder(plataforma: "messenger" | "instagram") {
  const nombreApp = plataforma === "instagram" ? "Instagram" : "Messenger";
  return herramienta({
    nombre: `${plataforma}_responder`,
    descripcion: `CONTESTA un mensaje directo de ${nombreApp} a una persona que escribió en las últimas 24 horas: por su id (como sale en las conversaciones)${plataforma === "instagram" ? " o su @usuario" : ""}. El nombre visible no sirve: cualquiera puede ponerse cualquier nombre.`,
    app: plataforma,
    agentes: ["lola"],
    proveedor: NOMBRE,
    esquema: esquema({ a_quien: { type: "string", description: plataforma === "instagram" ? "Id o @usuario de la persona." : "Id de la persona." }, texto: { type: "string" } }, ["a_quien", "texto"]),
    hace: {
      categoria: "seguimiento",
      textoQueSale: (args) => (typeof args.texto === "string" ? args.texto : ""),
      resumen: (args) => `Contestarle por ${nombreApp} a ${linea(String(args.a_quien ?? ""), 40)}: «${linea(String(args.texto ?? ""), 160)}»`,
    },
    async ejecutar(args, ctx) {
      const dicho = argTexto(args, "a_quien", 80).trim();
      const texto = argTexto(args, "texto", 2000);
      if (!texto) throw new ErrorProveedor("Falta el texto.");
      const porUsuario = plataforma === "instagram" && /^@[A-Za-z0-9._]{1,30}$/.test(dicho);
      if (!porUsuario && !/^\d{5,25}$/.test(dicho)) throw new ErrorProveedor(`Dime su id${plataforma === "instagram" ? " o su @usuario" : ""} (como sale en las conversaciones); el nombre no basta.`);
      const t = await ctx.token();
      const pagina = t.extra?.page_id;
      const tokenPagina = t.extra?.page_token;
      if (!pagina || !tokenPagina) throw new ErrorProveedor("No encontré una página de Facebook en tu conexión de Meta. Vuelve a conectar y elige tu página.");
      // La persona tiene que estar en una conversación reciente con la página
      const datos = await graph<{ data?: { updated_time?: string; participants?: { data?: { id?: string; username?: string }[] } }[] }>(
        `/${pagina}/conversations`,
        tokenPagina,
        { platform: plataforma, fields: "participants,updated_time", limit: 25 },
        { senal: ctx.senal },
      );
      const propio = plataforma === "instagram" ? t.extra?.ig_user_id : pagina;
      const dia = Date.now() - 24 * 3_600_000;
      const encontrados = (datos.data ?? [])
        .filter((c) => c.updated_time && Date.parse(c.updated_time) > dia)
        .flatMap((c) => c.participants?.data ?? [])
        .filter((p) => p.id && p.id !== propio && (porUsuario ? `@${(p.username ?? "").toLowerCase()}` === dicho.toLowerCase() : p.id === dicho));
      const ids = Array.from(new Set(encontrados.map((p) => p.id as string)));
      if (ids.length !== 1 || !/^\d{5,25}$/.test(ids[0])) throw new ErrorProveedor(`No encontré a ${linea(dicho, 40)} en las conversaciones de las últimas 24 horas (después de 24 horas ${nombreApp} ya no deja contestar).`);
      await graph(`/${pagina}/messages`, tokenPagina, {}, {
        metodo: "POST",
        encabezados: { Authorization: `Bearer ${tokenPagina}`, "Content-Type": "application/json" },
        cuerpo: JSON.stringify({ recipient: { id: ids[0] }, message: { text: texto }, messaging_type: "RESPONSE" }),
        senal: ctx.senal,
      });
      return `Listo: le contesté por ${nombreApp}.`;
    },
  });
}
const messengerResponder = crearResponder("messenger");
const instagramResponder = crearResponder("instagram");

export const adaptador: Adaptador = {
  proveedor: "meta",
  autenticacion: "oauth",
  variables: ["META_APP_ID", "META_APP_SECRET"],
  requiereAprobacion:
    "Meta debe aprobar la app (revisión de permisos) para usarla con cualquier cuenta; mientras, funciona con cuentas de prueba",

  urlAutorizacion({ state, redirectUri, apps }) {
    return `https://www.facebook.com/${VERSION}/dialog/oauth${consulta({
      client_id: variable("META_APP_ID"),
      redirect_uri: redirectUri,
      state,
      response_type: "code",
      scope: permisosMeta(apps).join(","),
      auth_type: "rerequest",
    })}`;
  },

  async intercambiar({ code, redirectUri }) {
    const id = variable("META_APP_ID");
    const secreto = variable("META_APP_SECRET");
    const interpretar = (_e: number, c: unknown) =>
      (c as { error?: unknown } | null)?.error ? "Meta no aceptó la conexión. Intenta conectar de nuevo." : undefined;
    const corto = await pedirJson<{ access_token?: string }>(
      NOMBRE,
      `${GRAPH}/oauth/access_token${consulta({ client_id: id, redirect_uri: redirectUri, client_secret: secreto, code })}`,
      { interpretar },
    );
    if (!corto.access_token) throw new ErrorProveedor("Meta no regresó el permiso de acceso. Intenta conectar de nuevo.");
    const largo = await pedirJson<{ access_token?: string; expires_in?: number }>(
      NOMBRE,
      `${GRAPH}/oauth/access_token${consulta({ grant_type: "fb_exchange_token", client_id: id, client_secret: secreto, fb_exchange_token: corto.access_token })}`,
      { interpretar },
    );
    const token = largo.access_token || corto.access_token;
    return {
      access_token: token,
      expira_en: Date.now() + (Number(largo.expires_in) > 0 ? Number(largo.expires_in) : SESENTA_DIAS) * 1000,
      extra: await datosDeLaCuenta(token),
    };
  },

  async revocar(t) {
    await pedirJson(NOMBRE, `${GRAPH}/me/permissions${consulta({ appsecret_proof: prueba(t.access_token) })}`, {
      metodo: "DELETE",
      encabezados: { Authorization: `Bearer ${t.access_token}` },
    });
  },

  // Solo el nombre de la persona: el marco revoca la conexión anterior si la cuenta cambia,
  // y en Meta revocar quita TODOS los permisos de la app (también los recién dados).
  async cuenta(t) {
    if (t.extra?.nombre) return t.extra.nombre;
    return (await graph<{ name?: string }>("/me", t.access_token, { fields: "name" })).name || "Cuenta de Meta";
  },

  herramientas: [messengerResponder, instagramResponder, whatsappClientes, whatsappEscribirAClientes,
    herramienta({
      nombre: "meta_facebook_resenas",
      descripcion:
        "Lee las recomendaciones y reseñas recientes de la página de Facebook del negocio (si te recomiendan o no, el texto y la fecha) y su calificación general. Solo lectura.",
      app: "facebook_resenas",
      agentes: ["victor"],
      proveedor: "Facebook",
      esquema: esquema({
        limite: { type: "integer", minimum: 1, maximum: 25, description: "Cuántas reseñas (de la más reciente). Por defecto 10." },
      }),
      async ejecutar(args, ctx) {
        const t = await ctx.token();
        const pagina = t.extra?.page_id;
        const tokenPagina = t.extra?.page_token;
        if (!pagina || !tokenPagina) throw new ErrorProveedor("No encontré una página de Facebook en tu conexión de Meta. Vuelve a conectar y elige tu página.");
        const [general, resenas] = await Promise.all([
          graph<{ name?: string; overall_star_rating?: number; rating_count?: number }>(`/${pagina}`, tokenPagina, { fields: "name,overall_star_rating,rating_count" }, { senal: ctx.senal }).catch(() => null),
          graph<{ data?: { created_time?: string; recommendation_type?: string; review_text?: string; rating?: number }[] }>(
            `/${pagina}/ratings`,
            tokenPagina,
            { fields: "created_time,recommendation_type,review_text,rating", limit: argEntero(args, "limite", 10, 1, 25) },
            { senal: ctx.senal },
          ),
        ]);
        const lista = resenas.data ?? [];
        const encabezado = unir(
          `Reseñas de ${linea(general?.name ?? t.extra?.page_name, 80) || "tu página"}`,
          general?.overall_star_rating ? `calificación ${general.overall_star_rating} de 5` : "",
          general?.rating_count ? `${general.rating_count} calificaciones` : "",
        );
        if (!lista.length) return `${encabezado}
Todavía no hay reseñas en la página.`;
        return [
          `${encabezado} (${lista.length} más recientes):`,
          ...lista.map((r) => {
            const tipo = r.recommendation_type === "positive" ? "Te recomienda" : r.recommendation_type === "negative" ? "No te recomienda" : r.rating ? `${r.rating} estrellas` : "Reseña";
            return `- ${unir(tipo, fecha(r.created_time))}: ${linea(r.review_text, 400) || "(sin texto)"}`;
          }),
        ].join("\n");
      },
    }),
    herramienta({
      nombre: "meta_messenger_conversaciones",
      descripcion:
        "Lee las conversaciones recientes de Messenger de la página de Facebook del negocio, con los últimos mensajes de cada una. Solo lectura.",
      app: "messenger",
      agentes: ["lola", "victor"],
      proveedor: "Messenger",
      esquema: esquema({
        limite: { type: "integer", minimum: 1, maximum: 10, description: "Cuántas conversaciones (de la más reciente). Por defecto 5." },
        mensajes: { type: "integer", minimum: 1, maximum: 10, description: "Cuántos mensajes por conversación. Por defecto 5." },
      }),
      async ejecutar(args, ctx) {
        return conversaciones(await ctx.token(), "messenger", args, ctx.senal);
      },
    }),
    herramienta({
      nombre: "meta_instagram_conversaciones",
      descripcion:
        "Lee los mensajes directos recientes de la cuenta profesional de Instagram del negocio, con los últimos mensajes de cada conversación. Solo lectura.",
      app: "instagram",
      agentes: ["lola", "victor"],
      proveedor: "Instagram",
      esquema: esquema({
        limite: { type: "integer", minimum: 1, maximum: 10, description: "Cuántas conversaciones (de la más reciente). Por defecto 5." },
        mensajes: { type: "integer", minimum: 1, maximum: 10, description: "Cuántos mensajes por conversación. Por defecto 5." },
      }),
      async ejecutar(args, ctx) {
        return conversaciones(await ctx.token(), "instagram", args, ctx.senal);
      },
    }),
    herramienta({
      nombre: "meta_whatsapp_numeros",
      descripcion: `Muestra los números de WhatsApp Business del negocio (nombre verificado, calidad y estado). ${SIN_HISTORIAL} Solo lectura.`,
      app: "whatsapp_business",
      agentes: ["lola"],
      proveedor: "WhatsApp Business",
      esquema: esquema({}),
      async ejecutar(_args, ctx) {
        const t = await ctx.token();
        const datos = await graph<{
          data?: { id: string; display_phone_number?: string; verified_name?: string; quality_rating?: string; code_verification_status?: string }[];
        }>(`/${wabaDe(t)}/phone_numbers`, t.access_token, { fields: "id,display_phone_number,verified_name,quality_rating,code_verification_status" }, { senal: ctx.senal });
        const lista = datos.data ?? [];
        if (!lista.length) return `Tu cuenta de WhatsApp Business todavía no tiene números. ${SIN_HISTORIAL}`;
        const filas = lista.map((n) =>
          `- ${unir(n.display_phone_number, n.verified_name, n.quality_rating ? `calidad ${n.quality_rating}` : "", n.code_verification_status ? `verificación ${n.code_verification_status}` : "")}`,
        );
        return [`Números de WhatsApp Business (${lista.length}):`, ...filas, "", SIN_HISTORIAL].join("\n");
      },
    }),
    herramienta({
      nombre: "meta_whatsapp_plantillas",
      descripcion: `Lista las plantillas de mensajes de WhatsApp Business del negocio (nombre, estado, idioma, categoría y texto). ${SIN_HISTORIAL} Solo lectura.`,
      app: "whatsapp_business",
      agentes: ["lola"],
      proveedor: "WhatsApp Business",
      esquema: esquema({
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántas plantillas. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const t = await ctx.token();
        const datos = await graph<{
          data?: { name: string; status?: string; language?: string; category?: string; components?: { type?: string; text?: string }[] }[];
        }>(`/${wabaDe(t)}/message_templates`, t.access_token, { fields: "name,status,language,category,components", limit: argEntero(args, "limite", 20, 1, 50) }, { senal: ctx.senal });
        const lista = datos.data ?? [];
        if (!lista.length) return "Tu cuenta de WhatsApp Business no tiene plantillas de mensajes.";
        return [
          `Plantillas de WhatsApp (${lista.length}):`,
          ...lista.map((p) => {
            const cuerpo = p.components?.find((c) => c.type === "BODY")?.text;
            return `- ${unir(p.name, p.status, p.language, p.category)}${cuerpo ? `: ${linea(cuerpo, 240)}` : ""}`;
          }),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as meta };
