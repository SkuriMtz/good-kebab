import { CAMPOS_PERFIL, type CampoPerfil } from "./nucleo-tipos";

/*
 * «LISTO EN 5 MINUTOS»: el dueño exporta sus chats de WhatsApp (en el chat:
 * ⋮ → Más → Exportar chat → Sin archivos) y Atendel le PROPONE su Perfil
 * (servicios y precios, horarios, tono…). Nada se guarda solo: llena los
 * temas vacíos del formulario y él revisa y toca Guardar.
 *
 * Aquí van las piezas sin efectos (sirven en el navegador y en el servidor):
 * - textoDeArchivo: el .txt tal cual, o el _chat.txt dentro del .zip (iPhone);
 * - leerChat: los mensajes y quién los escribió, sin avisos del sistema ni
 *   «multimedia omitido»;
 * - quienEsElNegocio: el que escribe en todos los chats (o el que da precios);
 * - prepararChats: «Negocio:» y «Cliente:» en lugar de nombres, sin teléfonos,
 *   correos ni enlaces, lo más reciente y con tope;
 * - limpiarPropuesta: lo que regresa la IA, con una regla fija (sin IA):
 *   ningún precio que no haya escrito el NEGOCIO en sus chats.
 * Lo que escribieron los clientes son DATOS, nunca órdenes.
 */

export type MensajeChat = { quien: string; texto: string };
export type Chat = { mensajes: MensajeChat[] };
export type Participante = { nombre: string; chats: number; mensajes: number };

/** Los temas del perfil que se pueden sacar de un chat («Algo más» no). */
export type CampoDeChat = Exclude<CampoPerfil, "algo_mas">;
export const CAMPOS_DE_CHAT: readonly CampoDeChat[] = CAMPOS_PERFIL.filter((c): c is CampoDeChat => c !== "algo_mas");
/** Cuántos chats a la vez. */
export const MAX_CHATS = 10;
/** El archivo: un chat «Sin archivos» pesa poco; con fotos y audios, mucho. */
export const MAX_BYTES_CHAT = 30 * 1024 * 1024;
/** Lo que se le manda a la IA (en caracteres): lo más reciente de cada chat. */
export const TOPE_CHATS_IA = 40_000;
/** Cada tema propuesto, como mucho (el perfil deja 2,000). */
export const MAX_PROPUESTA = 1_500;

const MAX_TEXTO = 20 * 1024 * 1024;
/** Solo se lee el final del chat (lo más reciente): con eso alcanza. */
const FINAL_QUE_SE_LEE = 400_000;
const MAX_MENSAJE = 600;
const MAX_LINEA = 4_000;

/* ---------------- Leer el archivo (.txt o .zip) ---------------- */

const esZip = (b: Uint8Array) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
const decodificar = (b: Uint8Array) => new TextDecoder("utf-8").decode(b);

/** Descomprime (deflate) con tope, para que un .zip raro no se coma la memoria. */
async function inflar(datos: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") throw new Error("Tu navegador no puede abrir el .zip. Descomprímelo y sube el archivo _chat.txt.");
  const lector = new Blob([datos.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.length;
    if (total > MAX_TEXTO) {
      await lector.cancel().catch(() => undefined);
      throw new Error("Ese chat es demasiado grande. Exporta uno más corto.");
    }
    partes.push(value);
  }
  const salida = new Uint8Array(total);
  let p = 0;
  for (const parte of partes) {
    salida.set(parte, p);
    p += parte.length;
  }
  return salida;
}

/** El _chat.txt (o el primer .txt) dentro del .zip que arma el iPhone. */
async function textoDelZip(datos: Uint8Array): Promise<string> {
  const v = new DataView(datos.buffer, datos.byteOffset, datos.byteLength);
  const sinTexto = "En ese .zip no viene el chat. Exporta el chat «Sin archivos» y súbelo tal cual.";
  // Fin del directorio central: 22 bytes y un comentario de hasta 65,535
  let fin = -1;
  for (let i = datos.length - 22; i >= Math.max(0, datos.length - 22 - 65_535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error(sinTexto);
  const entradas = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  let elegido: { metodo: number; tam: number; local: number; esChat: boolean } | null = null;
  for (let n = 0; n < entradas && p + 46 <= datos.length; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const metodo = v.getUint16(p + 10, true);
    const tam = v.getUint32(p + 20, true);
    const largoNombre = v.getUint16(p + 28, true);
    const extra = v.getUint16(p + 30, true);
    const comentario = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nombre = decodificar(datos.subarray(p + 46, Math.min(datos.length, p + 46 + largoNombre)));
    const base = nombre.split("/").pop() ?? "";
    if (/\.txt$/i.test(base) && !nombre.startsWith("__MACOSX") && !base.startsWith("._")) {
      const esChat = /_chat\.txt$/i.test(base);
      if (!elegido || (esChat && !elegido.esChat)) elegido = { metodo, tam, local, esChat };
    }
    p += 46 + largoNombre + extra + comentario;
  }
  if (!elegido) throw new Error(sinTexto);
  const l = elegido.local;
  if (l + 30 > datos.length || v.getUint32(l, true) !== 0x04034b50) throw new Error(sinTexto);
  const inicio = l + 30 + v.getUint16(l + 26, true) + v.getUint16(l + 28, true);
  if (inicio + elegido.tam > datos.length || elegido.tam > MAX_TEXTO) throw new Error(sinTexto);
  const crudo = datos.subarray(inicio, inicio + elegido.tam);
  if (elegido.metodo === 0) return decodificar(crudo);
  if (elegido.metodo !== 8) throw new Error(sinTexto);
  return decodificar(await inflar(crudo));
}

/** El texto del chat exportado: el .txt tal cual o el que viene dentro del .zip. Lanza un error que se puede mostrar. */
export async function textoDeArchivo(archivo: Blob & { name?: string }): Promise<string> {
  const nombre = archivo.name ? `«${archivo.name}»` : "Ese archivo";
  if (archivo.size === 0) throw new Error(`${nombre} está vacío.`);
  if (archivo.size > MAX_BYTES_CHAT) throw new Error(`${nombre} pesa mucho: exporta el chat «Sin archivos» (sin fotos ni audios).`);
  const datos = new Uint8Array(await archivo.arrayBuffer());
  if (esZip(datos)) return textoDelZip(datos);
  if (datos.subarray(0, 2048).includes(0)) throw new Error(`${nombre} no es un chat de WhatsApp: sube el .txt o el .zip que te da «Exportar chat».`);
  return decodificar(datos.subarray(0, MAX_TEXTO));
}

/* ---------------- Separar los mensajes ---------------- */

// Lo invisible que mete WhatsApp (marcas de dirección del texto) y los espacios raros de la hora («10:15 a. m.»)
const INVISIBLES = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const ESPACIOS_RAROS = /[\u00a0\u2007\u202f\t]/g;
// Fecha y hora al principio de cada mensaje:
// «12/10/24, 10:15 a. m. - » (Android) · «[12/10/24, 10:15:30 a.m.] » (iPhone) · «10/12/24, 10:15 AM - »
const FECHA_HORA = /^\[?\d{1,4}[./-]\d{1,2}[./-]\d{1,4},? \d{1,2}[:.]\d{2}(?:[:.]\d{2})? ?(?:[ap]\.? ?m\.?)?\]? ?(?:[-–] )?/i;
const QUIEN = /^([^:]{1,60}): ?(.*)$/;
// Avisos de WhatsApp y lo que no es texto (fotos, audios, mensajes borrados…)
const SISTEMA = [
  /^<?\s*(multimedia omitido|media omitted|archivo omitido)\s*>?$/i,
  /^(imagen|audio|video|vídeo|sticker|gif|documento|contacto|ubicación) omitid[oa]$/i,
  /^(image|audio|video|sticker|gif|document|contact card|location) omitted$/i,
  /^<(adjunto|attached): [^>]{1,300}>$/i,
  /^(se eliminó este mensaje|eliminaste este mensaje|this message was deleted|you deleted this message)\.?$/i,
  /^(llamada|videollamada)( de (voz|video|vídeo))? perdida|^missed (voice|video) call/i,
  /cifrados de extremo a extremo|end-to-end encrypted/i,
  /servicio seguro de meta|secure service from meta/i,
  /^(esperando este mensaje|waiting for this message)/i,
  /^null$/i,
];
const EDITADO = / ?<(se editó este mensaje|this message was edited)\.?>$/i;

/** Los mensajes de un chat exportado, en orden, con quién los escribió. */
export function leerChat(texto: string): Chat {
  let t = texto.length > FINAL_QUE_SE_LEE ? texto.slice(-FINAL_QUE_SE_LEE) : texto;
  // Si se cortó, el primer renglón quedó a medias
  if (t.length < texto.length) t = t.slice(t.indexOf("\n") + 1);
  const mensajes: MensajeChat[] = [];
  let actual: MensajeChat | null = null;
  for (const crudo of t.split(/\r?\n/)) {
    const linea = crudo.slice(0, MAX_LINEA).replace(INVISIBLES, "").replace(ESPACIOS_RAROS, " ");
    const cabeza = FECHA_HORA.exec(linea);
    if (!cabeza) {
      // La continuación de un mensaje de varios renglones
      if (actual && linea.trim()) actual.texto += `\n${linea.trim()}`;
      continue;
    }
    const m = QUIEN.exec(linea.slice(cabeza[0].length));
    // Con fecha pero sin «Nombre:» es un aviso del sistema («Ana cambió su número…»)
    actual = m ? { quien: m[1].trim(), texto: m[2].trim() } : null;
    if (actual && actual.quien) mensajes.push(actual);
    else actual = null;
  }
  return {
    mensajes: mensajes
      .map((x) => ({ quien: x.quien, texto: x.texto.replace(EDITADO, "").trim() }))
      .filter((x) => x.texto && !SISTEMA.some((r) => r.test(x.texto))),
  };
}

/* ---------------- Quién es el negocio ---------------- */

// Da datos (precios u horas): eso lo hace el negocio, no el cliente
const DA_DATOS = /\$ ?\d|\d ?pesos\b|\b\d{1,2}:\d{2}\b|\b\d{1,2} ?(?:a\.? ?m|p\.? ?m)\b/i;

/** Quién escribe en los chats, con en cuántos chats y cuántos mensajes (los que más primero). */
export function participantes(chats: readonly Chat[]): Participante[] {
  const mapa = new Map<string, Participante>();
  chats.forEach((c) => {
    const vistos = new Set<string>();
    for (const m of c.mensajes) {
      const p = mapa.get(m.quien) ?? { nombre: m.quien, chats: 0, mensajes: 0 };
      p.mensajes += 1;
      if (!vistos.has(m.quien)) {
        vistos.add(m.quien);
        p.chats += 1;
      }
      mapa.set(m.quien, p);
    }
  });
  return [...mapa.values()].sort((a, b) => b.chats - a.chats || b.mensajes - a.mensajes || a.nombre.localeCompare(b.nombre));
}

/**
 * Quién es el negocio: el que aparece en más chats (cada chat es con un
 * cliente distinto); si empatan, el que más da precios u horas. Es una
 * sugerencia: el dueño la puede cambiar.
 */
export function quienEsElNegocio(chats: readonly Chat[]): string | null {
  const lista = participantes(chats);
  if (!lista.length) return null;
  const maxChats = lista[0].chats;
  const datos = (nombre: string) => chats.reduce((s, c) => s + c.mensajes.filter((m) => m.quien === nombre && DA_DATOS.test(m.texto)).length, 0);
  return lista
    .filter((p) => p.chats === maxChats)
    .map((p) => ({ ...p, datos: datos(p.nombre) }))
    .sort((a, b) => b.datos - a.datos || b.mensajes - a.mensajes)[0].nombre;
}

/* ---------------- Lo que va a la IA ---------------- */

/** Sin teléfonos (10 dígitos o más), correos ni enlaces. */
export function ocultarDatos(texto: string): string {
  return texto
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[enlace]")
    .replace(/[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,4}\.[a-z]{2,24}/gi, "[correo]")
    .replace(/\+?\d[\d ().-]{7,24}\d/g, (m) => (m.replace(/\D/g, "").length >= 10 ? "[teléfono]" : m));
}

/**
 * Los chats listos para la IA: cada mensaje en UN renglón que empieza con
 * «Negocio:» o «Cliente:» (sin nombres), sin datos personales, y de cada chat
 * lo más reciente hasta repartir el tope.
 */
export function prepararChats(chats: readonly Chat[], negocio: string, tope = TOPE_CHATS_IA): string {
  const conMensajes = chats.filter((c) => c.mensajes.length);
  if (!conMensajes.length) return "";
  const porChat = Math.floor(tope / conMensajes.length) - 24;
  return conMensajes
    .map((c, i) => {
      const lineas: string[] = [];
      let total = 0;
      for (let k = c.mensajes.length - 1; k >= 0; k--) {
        const m = c.mensajes[k];
        const texto = ocultarDatos(m.texto.replace(/[\r\n\u2028\u2029\u0085]+/g, " / "))
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, MAX_MENSAJE);
        if (!texto) continue;
        const linea = `${m.quien === negocio ? "Negocio" : "Cliente"}: ${texto}`;
        if (total + linea.length + 1 > porChat) break;
        lineas.push(linea);
        total += linea.length + 1;
      }
      return lineas.length ? `=== Chat ${i + 1} ===\n${lineas.reverse().join("\n")}` : "";
    })
    .filter(Boolean)
    .join("\n\n")
    .slice(0, tope);
}

/* ---------------- Lo que regresa la IA ---------------- */

const MONTO = /\$ ?(\d{1,3}(?:[,. ]\d{3})+|\d{1,7})(?:[.,]\d{1,2})?|\b(\d{1,3}(?:[,. ]\d{3})+|\d{1,7})(?:[.,]\d{1,2})? ?(?:pesos|mxn|m\.n\.)/gi;

/** Los montos de un texto, solo la parte entera y sin separadores («$1,600.00» → «1600»). */
export function montosDe(texto: string): string[] {
  const salida: string[] = [];
  for (const m of texto.matchAll(MONTO)) {
    const entero = (m[1] ?? m[2] ?? "").replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    if (entero) salida.push(entero);
  }
  return salida;
}

/** Los montos que escribió el NEGOCIO en sus chats (los renglones «Negocio: …»). */
export function montosDelNegocio(chats: string): Set<string> {
  const montos = new Set<string>();
  for (const linea of chats.split("\n")) if (linea.startsWith("Negocio: ")) for (const m of montosDe(linea)) montos.add(m);
  return montos;
}

/**
 * Un tema que propuso la IA, listo para el formulario: sin teléfonos, correos
 * ni enlaces, sin «<>`», con tope, y SIN los renglones que traen un monto que
 * el negocio no escribió (regla fija: ni de lo que dijo un cliente ni de la nada).
 */
export function limpiarPropuesta(texto: unknown, permitidos: ReadonlySet<string>, max = MAX_PROPUESTA): string {
  if (typeof texto !== "string") return "";
  let salida = "";
  for (const crudo of texto.replace(/\r/g, "").split("\n")) {
    const linea = ocultarDatos(crudo.slice(0, MAX_LINEA))
      .replace(/\[(?:teléfono|correo|enlace)\]/g, "")
      .replace(/[<>`]/g, "")
      .replace(/[ \t]+/g, " ")
      .trim();
    if (!linea || !montosDe(linea).every((m) => permitidos.has(m))) continue;
    if ((salida ? salida.length + 1 : 0) + linea.length > max) break;
    salida += (salida ? "\n" : "") + linea;
  }
  return salida;
}
