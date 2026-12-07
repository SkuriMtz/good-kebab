import type { Adaptador } from "@/lib/nucleo-tipos";
import type { PlaticaEntrante } from "./comun-ventas";
import { ErrorProveedor, argEntero, esquema, fecha, herramienta, linea, pedirJson, unir } from "./_comun-1";
import { argTexto as txt } from "../http";
import { enviarJson, argFechaHora } from "./_escribe";

/**
 * TELEGRAM: el bot del negocio. La llave es el token que da BotFather
 * ("123456:ABC…"); se guarda cifrado y nunca sale en logs ni errores (va en
 * la ruta de la URL de la Bot API, por eso los errores no la mencionan).
 *
 * - validarLlave: getMe.
 * - Mensajes recientes: getUpdates SIN offset (no confirma ni borra nada) y
 *   sin allowed_updates (para no cambiar la configuración del bot). Telegram
 *   guarda los mensajes sin leer hasta 24 horas. Si el bot tiene webhook,
 *   Telegram no deja usar getUpdates (409) y se dice así.
 */

const NOMBRE = "Telegram";
const FORMA_TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,64}$/;

type Usuario = { id: number; first_name?: string; last_name?: string; username?: string; is_bot?: boolean };
type Mensaje = {
  message_id?: number;
  date?: number;
  text?: string;
  caption?: string;
  from?: Usuario;
  chat?: { id: number; type?: string; title?: string; first_name?: string; username?: string };
  photo?: unknown;
  voice?: unknown;
  audio?: unknown;
  video?: unknown;
  document?: { file_name?: string };
  sticker?: unknown;
  location?: unknown;
  contact?: unknown;
};
type Update = { update_id: number; message?: Mensaje; edited_message?: Mensaje; channel_post?: Mensaje; business_message?: Mensaje };
type Respuesta<T> = { ok: boolean; result?: T; error_code?: number; description?: string };

function bot<T>(token: string, metodo: string, params: Record<string, string> = {}, senal?: AbortSignal) {
  const q = new URLSearchParams(params).toString();
  return pedirJson<Respuesta<T>>(NOMBRE, `https://api.telegram.org/bot${token}/${metodo}${q ? `?${q}` : ""}`, {
    senal,
    interpretar: (estado) => {
      if (estado === 401 || estado === 404) return "Telegram no reconoció el token del bot. Cópialo de nuevo desde BotFather.";
      if (estado === 409)
        return "Tu bot tiene un webhook activo, así que Telegram no deja leer los mensajes guardados desde aquí; esos mensajes llegan por el webhook.";
      return undefined;
    },
  });
}

const nombreDe = (u?: Usuario) => (u ? unir([u.first_name, u.last_name].filter(Boolean).join(" "), u.username ? `@${u.username}` : "") : "");

function contenido(m: Mensaje): string {
  if (m.text) return linea(m.text, 300);
  const tipo = m.photo
    ? "foto"
    : m.voice
      ? "nota de voz"
      : m.audio
        ? "audio"
        : m.video
          ? "video"
          : m.document
            ? `documento ${linea(m.document.file_name, 60)}`.trim()
            : m.sticker
              ? "sticker"
              : m.location
                ? "ubicación"
                : m.contact
                  ? "contacto"
                  : "mensaje sin texto";
  return `(${tipo})${m.caption ? ` ${linea(m.caption, 200)}` : ""}`;
}

/** Las pláticas privadas con mensajes al bot en las últimas 24 horas (sin confirmar ni borrar nada), para los movimientos. */
export async function platicasEntrantesTelegram(token: string, senal: AbortSignal): Promise<PlaticaEntrante[]> {
  const r = await bot<Update[]>(token, "getUpdates", { limit: "100", timeout: "0" }, senal);
  const porChat = new Map<number, PlaticaEntrante>();
  for (const u of r.result ?? []) {
    const m = u.message ?? u.business_message;
    const chat = m?.chat;
    if (!m || !chat || chat.type !== "private" || typeof chat.id !== "number" || typeof m.message_id !== "number" || !m.text) continue;
    const p = porChat.get(chat.id) ?? { deId: String(chat.id), deNombre: nombreDe(m.from), mensajes: [] };
    p.mensajes.push({ id: `${chat.id}:${m.message_id}`, texto: m.text, fecha: new Date((m.date ?? 0) * 1000) });
    porChat.set(chat.id, p);
  }
  return Array.from(porChat.values());
}

/* ---------------- Lo que HACE ---------------- */

const telegramResponder = herramienta({
  nombre: "telegram_responder",
  descripcion: "CONTESTA por el bot de Telegram del negocio a alguien que le escribió en las últimas 24 horas: por su @usuario o por su número de chat (como salen en telegram_mensajes_recientes). El nombre visible no sirve: cualquiera puede ponerse cualquier nombre.",
  app: "telegram",
  agentes: ["lola"],
  proveedor: NOMBRE,
  esquema: esquema({ a_quien: { type: "string", description: "@usuario o número de chat de quien escribió." }, texto: { type: "string" } }, ["a_quien", "texto"]),
  hace: {
    categoria: "seguimiento",
    textoQueSale: (args) => (typeof args.texto === "string" ? args.texto : ""),
    resumen: (args) => `Contestarle por Telegram a ${linea(txt(args, "a_quien", { requerido: true, max: 80 }), 60)}: «${linea(txt(args, "texto", { requerido: true, max: 4000 }), 160)}»`,
  },
  async ejecutar(args, ctx) {
    const dicho = txt(args, "a_quien", { requerido: true, max: 80 }).trim();
    // Solo identificadores estables: el @usuario (único en Telegram) o el número de chat
    const porUsuario = /^@[A-Za-z0-9_]{4,32}$/.test(dicho);
    const porChat = /^\d{3,20}$/.test(dicho);
    if (!porUsuario && !porChat) throw new ErrorProveedor("Dime su @usuario o su número de chat (como salen en los mensajes recientes); el nombre visible no basta.");
    const quien = dicho.replace(/^@/, "").toLowerCase();
    const texto = txt(args, "texto", { requerido: true, max: 4000 });
    const t = await ctx.token();
    const r = await bot<Update[]>(t.access_token, "getUpdates", { limit: "100", timeout: "0" }, ctx.senal);
    const chats = new Map<number, string>();
    for (const u of r.result ?? []) {
      const m = u.message ?? u.business_message;
      const c = (m as { chat?: { id?: number; type?: string; username?: string; first_name?: string; last_name?: string } } | undefined)?.chat;
      if (!c || typeof c.id !== "number" || c.type !== "private") continue;
      if (porUsuario ? (c.username ?? "").toLowerCase() === quien : String(c.id) === quien) chats.set(c.id, c.username ? `@${c.username}` : String(c.id));
    }
    if (chats.size !== 1) throw new ErrorProveedor(`No encontré a ${linea(dicho, 60)} entre quienes le escribieron al bot en las últimas 24 horas.`);
    const [chat] = Array.from(chats.keys());
    const s = await bot<unknown>(t.access_token, "sendMessage", { chat_id: String(chat), text: texto }, ctx.senal);
    if (!s.ok) throw new ErrorProveedor("Telegram no dejó mandar el mensaje.");
    return "Listo: le contesté por Telegram.";
  },
});

export const adaptador: Adaptador = {
  proveedor: "telegram",
  autenticacion: "llave",
  variables: [],

  async validarLlave(llave) {
    const token = llave.trim();
    if (!FORMA_TOKEN.test(token))
      throw new ErrorProveedor("Ese no parece un token de bot de Telegram. Debe verse como 123456789:ABC… (cópialo de BotFather).");
    const r = await bot<Usuario>(token, "getMe");
    if (!r.ok || !r.result?.is_bot) throw new ErrorProveedor("Telegram no reconoció el token del bot. Cópialo de nuevo desde BotFather.");
    const extra: Record<string, string> = { bot_id: String(r.result.id) };
    if (r.result.username) extra.usuario = r.result.username;
    if (r.result.first_name) extra.nombre = r.result.first_name;
    return { access_token: token, extra };
  },

  async cuenta(t) {
    if (t.extra?.usuario) return `@${t.extra.usuario}`;
    const r = await bot<Usuario>(t.access_token, "getMe");
    return r.result?.username ? `@${r.result.username}` : r.result?.first_name || "Bot de Telegram";
  },

  herramientas: [telegramResponder, 
    herramienta({
      nombre: "telegram_mensajes_recientes",
      descripcion:
        "Lee los mensajes recientes que le han escrito al bot de Telegram del negocio (Telegram los guarda hasta 24 horas). No marca nada como leído. Solo lectura.",
      app: "telegram",
      agentes: ["lola"],
      proveedor: NOMBRE,
      esquema: esquema({
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántos mensajes (los más recientes). Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const t = await ctx.token();
        const r = await bot<Update[]>(t.access_token, "getUpdates", { limit: "100", timeout: "0" }, ctx.senal);
        if (!r.ok) throw new ErrorProveedor("Telegram no dejó leer los mensajes del bot en este momento.");
        const limite = argEntero(args, "limite", 20, 1, 50);
        const mensajes = (r.result ?? [])
          .map((u) => u.message ?? u.edited_message ?? u.business_message ?? u.channel_post)
          .filter((m): m is Mensaje => !!m)
          .slice(-limite);
        if (!mensajes.length) return "No hay mensajes nuevos para el bot en las últimas 24 horas.";
        return [
          `Mensajes recientes al bot (${mensajes.length}, del más viejo al más nuevo):`,
          ...mensajes.map((m) => {
            const chat = m.chat?.type && m.chat.type !== "private" ? ` en "${linea(m.chat.title, 60)}"` : "";
            return `- ${unir(fecha(m.date), (nombreDe(m.from) || "Alguien") + chat, m.chat?.type === "private" ? `chat ${m.chat.id}` : "")}: ${contenido(m)}`;
          }),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as telegram };
