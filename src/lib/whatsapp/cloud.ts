import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * WHATSAPP CLOUD API (Meta), para los mensajes de tus clientes:
 * - firmaValida: Meta firma cada aviso del webhook con el secreto de la app
 *   (X-Hub-Signature-256 = HMAC-SHA256 del cuerpo CRUDO con META_APP_SECRET).
 *   Sin firma válida no se guarda nada.
 * - leerAviso: saca de un aviso de Meta los mensajes nuevos y los estados.
 * - mandarTexto: contesta con texto libre. Meta solo lo deja dentro de las
 *   24 horas desde el último mensaje del cliente (después pide plantilla).
 * - suscribirApp: que Meta le mande a Atendel los mensajes de ese WhatsApp.
 * Los tokens nunca se registran ni salen del servidor.
 */

const GRAPH = "https://graph.facebook.com/v27.0";

const secreto = () => (process.env.META_APP_SECRET ?? "").trim();
const prueba = (token: string) => createHmac("sha256", secreto()).update(token).digest("hex");

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const txt = (v: unknown, max = 4096) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const NUMERO = /^[0-9]{6,20}$/;
export const ID_META = /^[0-9]{5,30}$/;

/** ¿El aviso viene de verdad de Meta? Compara en tiempo constante. */
export function firmaValida(cuerpo: Buffer, firma: string | null): boolean {
  const s = secreto();
  if (!s || !firma || !/^sha256=[0-9a-f]{64}$/i.test(firma)) return false;
  const esperada = createHmac("sha256", s).update(cuerpo).digest();
  const dada = Buffer.from(firma.slice(7), "hex");
  return dada.length === esperada.length && timingSafeEqual(dada, esperada);
}

/**
 * `audioId`: si fue una nota de voz, su id en Meta (se pasa a texto antes de contestar).
 * `boton`: si tocó «Confirmo» o «Cambiar cita» en un recordatorio (y de qué cita, si el botón lo trae).
 */
export type Entrante = { waId: string; de: string; nombre: string | null; texto: string; en: number; audioId?: string; imagenId?: string; boton?: string };
/** Cómo le fue a algo que se mandó: a quién (para), y si falló, por qué (error y su código de Meta). */
export type EstadoSalida = { waId: string; estado: string; error: string | null; para: string | null; codigo: number | null };
export type AvisoMeta = { phoneNumberId: string; mensajes: Entrante[]; estados: EstadoSalida[] };

/** Lo que mandó el cliente, en texto (lo que no es texto se describe). Vacío: no es un mensaje nuevo. */
function textoDe(m: Record<string, unknown>): string {
  const pie = (o: unknown) => {
    const c = txt(obj(o).caption, 1000);
    return c ? `: ${c}` : "";
  };
  switch (txt(m.type, 40)) {
    case "text":
      return txt(obj(m.text).body);
    case "button":
      return txt(obj(m.button).text, 500);
    case "interactive": {
      const i = obj(m.interactive);
      return txt(obj(i.button_reply).title, 500) || txt(obj(i.list_reply).title, 500) || "[Respondió a un menú]";
    }
    case "image":
      return `[Mandó una foto${pie(m.image)}]`;
    case "video":
      return `[Mandó un video${pie(m.video)}]`;
    case "audio":
      return "[Mandó un audio]";
    case "document": {
      const d = obj(m.document);
      const n = txt(d.filename, 200);
      return `[Mandó un documento${n ? ` (${n})` : ""}${pie(d)}]`;
    }
    case "sticker":
      return "[Mandó un sticker]";
    case "location": {
      const l = obj(m.location);
      const donde = [txt(l.name, 200), txt(l.address, 300)].filter(Boolean).join(", ");
      return `[Mandó una ubicación${donde ? `: ${donde}` : ""}]`;
    }
    case "contacts":
      return "[Mandó un contacto]";
    case "order":
      return "[Mandó un pedido del catálogo]";
    case "reaction":
    case "system":
      return "";
    default:
      return "[Mandó algo que WhatsApp no deja ver aquí]";
  }
}

/* ---------------- Recordatorios de un toque ---------------- */

/** Los botones de los recordatorios de citas (el texto que ve el cliente). */
export const BOTON_CONFIRMAR = "Confirmo";
export const BOTON_CAMBIAR = "Cambiar cita";
const ID_BOTON = /^cita_(confirmar|cambiar):[0-9a-f-]{36}$/;

/**
 * Qué botón de cita tocó: del mensaje con botones (trae el id de la cita) o de la plantilla (solo
 * el texto del botón). Cualquier otra cosa: nada (nunca se confía en texto libre como botón).
 */
function botonDe(m: Record<string, unknown>): string {
  const tipo = txt(m.type, 40);
  if (tipo === "interactive") {
    const id = txt(obj(obj(m.interactive).button_reply).id, 80);
    return ID_BOTON.test(id) ? id : "";
  }
  if (tipo === "button") {
    const t = txt(obj(m.button).payload, 60) || txt(obj(m.button).text, 60);
    return t === BOTON_CONFIRMAR ? "cita_confirmar" : t === BOTON_CAMBIAR ? "cita_cambiar" : "";
  }
  return "";
}

/** Los mensajes y estados de un aviso de Meta (sin confiar en su forma). */
export function leerAviso(payload: unknown): AvisoMeta[] {
  const p = obj(payload);
  if (p.object !== "whatsapp_business_account") return [];
  const avisos: AvisoMeta[] = [];
  for (const e of lista(p.entry).slice(0, 50)) {
    for (const c of lista(obj(e).changes).slice(0, 50)) {
      const cambio = obj(c);
      if (cambio.field !== "messages") continue;
      const v = obj(cambio.value);
      const phoneNumberId = txt(obj(v.metadata).phone_number_id, 40);
      if (!ID_META.test(phoneNumberId)) continue;
      const nombres = new Map<string, string>();
      for (const k of lista(v.contacts)) {
        const x = obj(k);
        const id = txt(x.wa_id, 30);
        const nombre = txt(obj(x.profile).name, 120);
        if (id && nombre) nombres.set(id, nombre);
      }
      const mensajes: Entrante[] = [];
      for (const m of lista(v.messages).slice(0, 100)) {
        const x = obj(m);
        const de = txt(x.from, 30);
        const waId = txt(x.id, 200);
        const texto = textoDe(x);
        if (!NUMERO.test(de) || !waId || !texto) continue;
        const en = Number(x.timestamp) * 1000;
        const audioId = txt(x.type, 40) === "audio" ? txt(obj(x.audio).id, 40) : "";
        // Capa 2 (visión): la foto se ve al contestar (src/lib/whatsapp/fotos.ts); aquí solo su id
        const imagenId = txt(x.type, 40) === "image" ? txt(obj(x.image).id, 40) : "";
        const boton = botonDe(x);
        mensajes.push({
          waId,
          de,
          nombre: nombres.get(de) ?? null,
          texto,
          en: Number.isFinite(en) && en > 0 ? en : Date.now(),
          ...(ID_META.test(audioId) ? { audioId } : {}),
          ...(ID_META.test(imagenId) ? { imagenId } : {}),
          ...(boton ? { boton } : {}),
        });
      }
      const estados: EstadoSalida[] = [];
      for (const s of lista(v.statuses).slice(0, 100)) {
        const x = obj(s);
        const waId = txt(x.id, 200);
        const estado = txt(x.status, 20);
        if (!waId || !estado) continue;
        const err = obj(lista(x.errors)[0]);
        const detalle = txt(obj(err.error_data).details, 200) || txt(err.title, 200) || txt(err.message, 200);
        const para = txt(x.recipient_id, 30);
        const codigo = Number(err.code);
        estados.push({ waId, estado, error: detalle || null, para: NUMERO.test(para) ? para : null, codigo: Number.isFinite(codigo) && codigo > 0 ? codigo : null });
      }
      if (mensajes.length || estados.length) avisos.push({ phoneNumberId, mensajes, estados });
    }
  }
  return avisos;
}

/** Hasta 8 MB (unos minutos de nota de voz): lo más largo no se baja ni se transcribe. */
const MAX_AUDIO = 8 * 1024 * 1024;
/** Solo de los servidores de Meta (la dirección la da Meta; aun así, se revisa): sin SSRF. */
const HOST_MEDIA = /^(?:[a-z0-9-]+\.)*(?:fbsbx\.com|facebook\.com|whatsapp\.net|fbcdn\.net)$/;

/**
 * Baja una nota de voz del cliente (dos pasos de Meta: su dirección y luego el archivo, los dos
 * con el token del negocio). null si no se pudo o es muy grande. El audio no se guarda.
 */
export async function bajarAudio(o: { token: string; audioId: string }): Promise<{ audio: Blob; tipo: string } | null> {
  const r = await bajarMedia({ token: o.token, id: o.audioId, max: MAX_AUDIO, tipos: /^audio\//, omision: "audio/ogg" });
  return r ? { audio: new Blob([r.bytes], { type: r.tipo }), tipo: r.tipo } : null;
}

/** Hasta ~3.7 MB: así la foto cabe en lo que acepta la IA (5 MB ya en base64). */
const MAX_FOTO = 3_700_000;
/** Solo los formatos que la IA sabe ver. */
const TIPOS_FOTO = /^image\/(jpeg|png|webp|gif)$/;

/** Baja una foto del cliente (capa 2, visión). null si no se pudo, es muy grande o no es foto. No se guarda. */
export async function bajarFoto(o: { token: string; imagenId: string }): Promise<{ base64: string; tipo: "image/jpeg" | "image/png" | "image/webp" | "image/gif" } | null> {
  const r = await bajarMedia({ token: o.token, id: o.imagenId, max: MAX_FOTO, tipos: TIPOS_FOTO, omision: "" });
  if (!r) return null;
  return { base64: Buffer.from(r.bytes).toString("base64"), tipo: r.tipo as "image/jpeg" | "image/png" | "image/webp" | "image/gif" };
}

/** Lo que mandó el cliente (audio o foto), en dos pasos de Meta, solo de sus servidores y con tope. */
async function bajarMedia(o: { token: string; id: string; max: number; tipos: RegExp; omision: string }): Promise<{ bytes: ArrayBuffer; tipo: string } | null> {
  if (!ID_META.test(o.id)) return null;
  try {
    const r = await fetch(`${GRAPH}/${o.id}?appsecret_proof=${prueba(o.token)}`, {
      headers: { Authorization: `Bearer ${o.token}` },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return null;
    const d = obj(await r.json().catch(() => ({})));
    const url = txt(d.url, 2000);
    const tipo = (txt(d.mime_type, 80).split(";")[0] || o.omision).trim().toLowerCase();
    if (Number(d.file_size) > o.max || !o.tipos.test(tipo)) return null;
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return null;
    }
    if (u.protocol !== "https:" || !HOST_MEDIA.test(u.hostname.toLowerCase())) return null;
    const a = await fetch(u, { headers: { Authorization: `Bearer ${o.token}` }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!a.ok) return null;
    const bytes = await a.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > o.max) return null;
    return { bytes, tipo };
  } catch {
    return null;
  }
}

/**
 * Un texto con botones de respuesta (hasta 3), dentro de las 24 horas: el cliente contesta de un
 * toque. El id de cada botón regresa en el webhook (botonDe) y nunca lleva datos del cliente.
 */
export async function mandarBotones(o: { token: string; phoneNumberId: string; a: string; texto: string; botones: { id: string; titulo: string }[] }): Promise<ResultadoEnvio> {
  if (!ID_META.test(o.phoneNumberId) || !NUMERO.test(o.a)) return { ok: false, error: "El número no es válido." };
  const texto = o.texto.trim().slice(0, 1024);
  const botones = o.botones.filter((b) => ID_BOTON.test(b.id) && b.titulo.trim()).slice(0, 3);
  if (!texto || !botones.length) return { ok: false, error: "El mensaje está vacío." };
  try {
    const r = await fetch(`${GRAPH}/${o.phoneNumberId}/messages?appsecret_proof=${prueba(o.token)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${o.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: o.a,
        type: "interactive",
        interactive: { type: "button", body: { text: texto }, action: { buttons: botones.map((b) => ({ type: "reply", reply: { id: b.id, title: b.titulo.trim().slice(0, 20) } })) } },
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const j = obj(await r.json().catch(() => null));
    if (r.ok) {
      const waId = txt(obj(lista(j.messages)[0]).id, 200);
      return waId ? { ok: true, waId } : { ok: false, error: "WhatsApp no confirmó el envío." };
    }
    const codigo = Number(obj(j.error).code);
    return { ok: false, error: `WhatsApp no mandó el mensaje (error ${Number.isFinite(codigo) ? codigo : r.status}).` };
  } catch {
    return { ok: false, error: "WhatsApp no respondió. Intenta de nuevo en un momento." };
  }
}

export type ResultadoEnvio = { ok: true; waId: string } | { ok: false; error: string; vencida?: boolean; codigo?: number };

/** Manda un texto a un cliente desde el número del negocio. Nunca dice que salió si Meta no lo confirmó. */
export async function mandarTexto(o: { token: string; phoneNumberId: string; a: string; texto: string }): Promise<ResultadoEnvio> {
  const r = await mandarTextoA(o);
  // Celulares de México: WhatsApp los entrega como 521… y Meta a veces los tiene dados de alta como 52…
  // (131030 = «no está en la lista de prueba»: no salió, así que se puede intentar con la otra forma)
  if (!r.ok && r.codigo === NO_ESTA_EN_LA_LISTA && /^521\d{10}$/.test(o.a)) return mandarTextoA({ ...o, a: `52${o.a.slice(3)}` });
  return r;
}

const NO_ESTA_EN_LA_LISTA = 131030;

async function mandarTextoA(o: { token: string; phoneNumberId: string; a: string; texto: string }): Promise<ResultadoEnvio> {
  if (!ID_META.test(o.phoneNumberId) || !NUMERO.test(o.a)) return { ok: false, error: "El número no es válido." };
  const texto = o.texto.trim().slice(0, 4096);
  if (!texto) return { ok: false, error: "El mensaje está vacío." };
  if (!secreto()) return { ok: false, error: "Falta configurar META_APP_SECRET en Vercel." };
  let r: Response;
  try {
    r = await fetch(`${GRAPH}/${o.phoneNumberId}/messages?appsecret_proof=${prueba(o.token)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${o.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: o.a, type: "text", text: { preview_url: false, body: texto } }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "WhatsApp no respondió. Intenta de nuevo en un momento." };
  }
  const j = obj(await r.json().catch(() => null));
  if (r.ok) {
    const waId = txt(obj(lista(j.messages)[0]).id, 200);
    return waId ? { ok: true, waId } : { ok: false, error: "WhatsApp no confirmó el envío." };
  }
  const codigo = Number(obj(j.error).code);
  if (codigo === 131047) return { ok: false, error: "Ya pasaron más de 24 horas desde su último mensaje: WhatsApp solo deja contestar libre dentro de 24 horas." };
  if (codigo === 190 || codigo === 102) return { ok: false, error: "Tu conexión con Meta venció: vuelve a conectarla en Tu negocio → Apps.", vencida: true };
  if (codigo === 131026) return { ok: false, error: "A ese número no le pudo llegar (puede que no use WhatsApp o tenga una versión vieja)." };
  if (codigo === NO_ESTA_EN_LA_LISTA) return { ok: false, error: "Con el número de prueba de Meta solo se le puede escribir a los números que agregaste en la lista de Meta.", codigo };
  if (codigo === 133010) return { ok: false, error: "Tu número todavía no está dado de alta en la API de WhatsApp. Termínalo en el Administrador de WhatsApp de Meta." };
  if ([4, 80007, 130429, 131048, 131056].includes(codigo)) return { ok: false, error: "WhatsApp pidió esperar un poco antes de mandar más mensajes." };
  if (EXPLICACION[codigo]) return { ok: false, error: explicaFallo(codigo, null) };
  if (codigo === 10 || (codigo >= 200 && codigo < 300)) return { ok: false, error: "Meta no dio permiso para mandar mensajes: falta el permiso de WhatsApp (whatsapp_business_messaging)." };
  return { ok: false, error: `WhatsApp no lo mandó (error ${Number.isFinite(codigo) ? codigo : r.status}).` };
}

/** Lo que dice Meta cuando no entrega un mensaje (developers.facebook.com, «Error codes»), en palabras para el dueño. */
const EXPLICACION: Record<number, string> = {
  130497: "Meta no deja que tu cuenta de WhatsApp le escriba a números de ese país.",
  131026: "Ese número no usa WhatsApp, no ha aceptado sus términos nuevos o tiene una versión vieja.",
  131030: "Con el número de prueba de Meta solo se le puede escribir a los números que agregaste en su lista.",
  131031: "Meta restringió tu cuenta de WhatsApp Business. Revísalo en el Administrador de WhatsApp de Meta.",
  131037: "A tu número de WhatsApp le falta que Meta apruebe el nombre que se muestra. Se cambia en el Administrador de WhatsApp de Meta.",
  131042: "A tu cuenta de WhatsApp le falta algo de pagos en Meta: la forma de pago, la moneda o la zona horaria.",
  131047: "Ya pasaron más de 24 horas desde su último mensaje.",
};

/** Por qué no llegó: en español si lo conocemos; si no, lo que dijo Meta. Siempre con su código, para poder revisarlo. */
export function explicaFallo(codigo: number | null, detalle: string | null): string {
  const conocido = codigo ? EXPLICACION[codigo] : undefined;
  const texto = conocido ?? (detalle ? `Meta dice: ${detalle.trim().slice(0, 200)}` : "WhatsApp no lo pudo entregar.");
  return codigo ? `${texto} (Error ${codigo} de Meta.)` : texto;
}

/** Pide a Meta que mande a Atendel los mensajes de esa cuenta de WhatsApp Business. */
export async function suscribirApp(token: string, wabaId: string): Promise<boolean> {
  if (!ID_META.test(wabaId) || !secreto()) return false;
  try {
    const r = await fetch(`${GRAPH}/${wabaId}/subscribed_apps?appsecret_proof=${prueba(token)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * ¿Este token todavía tiene permiso en Meta sobre ese número?
 * - "si": Meta lo dejó leer.
 * - "sin_permiso": Meta dice que no tiene permiso sobre ese número (errores
 *   de permisos 10 y 200–299, o 100: "no existe o falta permiso").
 * - "token_invalido": el token ya no sirve (hay que volver a conectar).
 * - "no_se": Meta no respondió o dijo otra cosa. Con duda no se contesta
 *   nada ni se mueve nada.
 */
export type Acceso = "si" | "sin_permiso" | "token_invalido" | "no_se";

export async function tieneAcceso(
  token: string,
  phoneNumberId: string,
  /** estricto (para mover un número entre cuentas): el error 100 solo cuenta con el subcódigo 33 ("falta permiso"). */
  opciones: { estricto?: boolean } = {},
): Promise<Acceso> {
  if (!ID_META.test(phoneNumberId) || !secreto()) return "no_se";
  try {
    const r = await fetch(`${GRAPH}/${phoneNumberId}?fields=id&appsecret_proof=${prueba(token)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (r.ok) return "si";
    const e = obj(obj(await r.json().catch(() => null)).error);
    const codigo = Number(e.code);
    if (codigo === 190 || codigo === 102) return "token_invalido";
    const permiso100 = codigo === 100 && (!opciones.estricto || Number(e.error_subcode) === 33);
    if (codigo === 10 || permiso100 || (codigo >= 200 && codigo < 300)) return "sin_permiso";
    return "no_se";
  } catch {
    return "no_se";
  }
}

/* ---------------- Plantillas del número del negocio (recordatorios fuera de las 24 h) ---------------- */

/**
 * La plantilla con la que Atendel recuerda una cita cuando ya pasaron más de 24 horas desde el
 * último mensaje del cliente (WhatsApp solo deja escribir libre dentro de 24 h). Se crea sola en
 * la cuenta de WhatsApp Business del negocio (tipo Utilidad) y Meta la revisa; mientras no la
 * aprueba, el recordatorio no sale y se le avisa al dueño.
 */
export const PLANTILLA_RECORDATORIO = "atendel_recordatorio_cita";
const IDIOMA_PLANTILLA = "es_MX";
const CUERPO_RECORDATORIO = "Hola {{1}}, te recordamos tu cita de {{2}} el {{3}} a las {{4}}. Si necesitas cambiarla o cancelarla, contéstanos por aquí.";

export type EstadoPlantilla = "aprobada" | "en_revision" | "rechazada" | "no_existe" | "no_se";

/**
 * Una plantilla de Atendel en la cuenta de WhatsApp Business del negocio: su nombre, su tipo
 * para Meta, el texto con {{1}}, {{2}}… y un ejemplo (Meta lo pide para revisarla). Las de
 * promoción llevan el botón «Ya no quiero mensajes» (quien lo toca ya no recibe más).
 */
export type DefPlantilla = { nombre: string; categoria: "UTILITY" | "MARKETING"; cuerpo: string; ejemplo: string[]; maximos: number[]; baja?: boolean; botones?: string[] };

/** El botón de baja de las plantillas de promoción (lo que llega cuando lo tocan). */
export const BOTON_BAJA = "Ya no quiero mensajes";

export const DEF_RECORDATORIO: DefPlantilla = {
  nombre: PLANTILLA_RECORDATORIO,
  categoria: "UTILITY",
  cuerpo: CUERPO_RECORDATORIO,
  ejemplo: ["Ana", "limpieza dental", "jueves, 10 de diciembre", "11:00"],
  maximos: [60, 60, 60, 60],
  // Confirmar de un toque (o pedir el cambio)
  botones: [BOTON_CONFIRMAR, BOTON_CAMBIAR],
};

/** ¿Cómo va esa plantilla en la cuenta de WhatsApp Business del negocio? */
export async function estadoPlantilla(token: string, wabaId: string, nombre: string): Promise<EstadoPlantilla> {
  if (!ID_META.test(wabaId) || !secreto() || !/^[a-z0-9_]{1,60}$/.test(nombre)) return "no_se";
  try {
    const q = new URLSearchParams({ name: nombre, fields: "name,status,language", appsecret_proof: prueba(token) });
    const r = await fetch(`${GRAPH}/${wabaId}/message_templates?${q}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!r.ok) return "no_se";
    const datos = lista(obj(await r.json().catch(() => null)).data).map(obj);
    const suya = datos.find((d) => d.name === nombre && d.language === IDIOMA_PLANTILLA);
    if (!suya) return "no_existe";
    const estado = txt(suya.status, 30).toUpperCase();
    return estado === "APPROVED" ? "aprobada" : estado === "REJECTED" || estado === "DISABLED" || estado === "PAUSED" ? "rechazada" : "en_revision";
  } catch {
    return "no_se";
  }
}

/** Le pide a Meta crear esa plantilla (español de México). */
export async function crearPlantilla(token: string, wabaId: string, def: DefPlantilla): Promise<boolean> {
  if (!ID_META.test(wabaId) || !secreto()) return false;
  const componentes: Record<string, unknown>[] = [{ type: "BODY", text: def.cuerpo, example: { body_text: [def.ejemplo] } }];
  const botones = [...(def.botones ?? []), ...(def.baja ? [BOTON_BAJA] : [])];
  if (botones.length) componentes.push({ type: "BUTTONS", buttons: botones.slice(0, 3).map((text) => ({ type: "QUICK_REPLY", text })) });
  try {
    const r = await fetch(`${GRAPH}/${wabaId}/message_templates?appsecret_proof=${prueba(token)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: def.nombre, language: IDIOMA_PLANTILLA, category: def.categoria, components: componentes }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Las variables como las acepta Meta: sin saltos de línea ni tabuladores, con su tope y nunca vacías. */
export const variablesDe = (def: DefPlantilla, v: readonly string[]) => def.maximos.map((max, i) => (v[i] ?? "").replace(/\s+/g, " ").trim().slice(0, max) || "-");

/** El texto que le llega al cliente (para guardarlo). */
export const textoPlantilla = (def: DefPlantilla, v: readonly string[]) => variablesDe(def, v).reduce((t, x, i) => t.replace(`{{${i + 1}}}`, x), def.cuerpo);

/** Manda una plantilla aprobada. */
export async function mandarPlantilla(o: { token: string; phoneNumberId: string; a: string; def: DefPlantilla; variables: readonly string[] }): Promise<ResultadoEnvio> {
  if (!ID_META.test(o.phoneNumberId) || !NUMERO.test(o.a)) return { ok: false, error: "El número no es válido." };
  if (!secreto()) return { ok: false, error: "Falta configurar META_APP_SECRET en Vercel." };
  const variables = variablesDe(o.def, o.variables);
  try {
    const r = await fetch(`${GRAPH}/${o.phoneNumberId}/messages?appsecret_proof=${prueba(o.token)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${o.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: o.a,
        type: "template",
        template: { name: o.def.nombre, language: { code: IDIOMA_PLANTILLA }, components: [{ type: "body", parameters: variables.map((text) => ({ type: "text", text })) }] },
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const j = obj(await r.json().catch(() => null));
    if (r.ok) {
      const waId = txt(obj(lista(j.messages)[0]).id, 200);
      return waId ? { ok: true, waId } : { ok: false, error: "WhatsApp no confirmó el envío." };
    }
    const codigo = Number(obj(j.error).code);
    if (codigo === 190 || codigo === 102) return { ok: false, error: "Tu conexión con Meta venció: vuelve a conectarla en Tu negocio → Apps.", vencida: true };
    return { ok: false, error: `WhatsApp no mandó el mensaje (error ${Number.isFinite(codigo) ? codigo : r.status}).` };
  } catch {
    return { ok: false, error: "WhatsApp no respondió. Intenta de nuevo en un momento." };
  }
}

/* El recordatorio de citas (como antes): las mismas funciones con su plantilla. */
export const estadoPlantillaRecordatorio = (token: string, wabaId: string) => estadoPlantilla(token, wabaId, PLANTILLA_RECORDATORIO);
export const crearPlantillaRecordatorio = (token: string, wabaId: string) => crearPlantilla(token, wabaId, DEF_RECORDATORIO);
export const textoRecordatorio = (v: [string, string, string, string]) => textoPlantilla(DEF_RECORDATORIO, v);
export const mandarRecordatorioPlantilla = (o: { token: string; phoneNumberId: string; a: string; variables: [string, string, string, string] }) =>
  mandarPlantilla({ ...o, def: DEF_RECORDATORIO });
