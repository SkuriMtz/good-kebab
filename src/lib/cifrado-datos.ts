import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { hayLlaveCifrado, llaveDe } from "./cifrado";

/**
 * CIFRADO DE LOS DATOS DE TUS CLIENTES (20 dic, el dueño: «me estoy metiendo literalmente a los
 * datos de la gente, ¿hay alguna forma de que no los pueda ver?»)
 *
 * Lo que escriben los clientes del negocio y lo que Atendel resume de ellos se guarda cifrado: quien
 * abra la base de datos (el tablero de Supabase, una copia de respaldo) solo ve texto revuelto. Lo
 * descifra únicamente el servidor de Atendel, con una llave que vive en Vercel y no en la base.
 *
 * - No hay que acordarse en cada consulta: `conCifrado()` envuelve los clientes de Supabase del
 *   servidor (`supabase/servicio.ts` y `supabase/server.ts`). Al guardar (insert, update, upsert)
 *   cifra las columnas de `COLUMNAS_CIFRADAS`; al leer, las regresa ya descifradas.
 * - Llave: AES-256-GCM con una llave propia sacada de ATENDEL_LLAVE_CIFRADO (`llaveDe`), distinta de
 *   la de los tokens. Cada texto se amarra a su tabla y columna: no se puede pegar en otra.
 * - Formato: "d1.<iv>.<tag>.<datos>" (base64url). Lo que no tiene ese formato es de antes y se
 *   regresa tal cual.
 * - Lo que pasa del largo de la columna no se cifra: así la base lo rechaza igual que siempre
 *   (migración 0062: la base acepta el texto cifrado, que es más largo).
 * - Con estas columnas no se busca en la base (.eq, .ilike, .order): se busca por teléfono, fecha o
 *   id, y lo demás se filtra ya descifrado en el código. La única marca fija que se busca con .eq
 *   («[Mandó un audio]», notas-de-voz.ts) no se cifra: no trae datos de nadie.
 * - El navegador nunca lee estas tablas directo (no podría descifrarlas): siempre pasan por el servidor.
 */

const PREFIJO = "d1";
const USO = "datos-clientes-v1";
const LARGO_IV = 12;
const LARGO_TAG = 16;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** Lo que se muestra si un texto cifrado no se pudo leer (la llave cambió o alguien lo alteró). */
export const ILEGIBLE = "(no se pudo leer este texto)";

/**
 * Las columnas que se guardan cifradas y su largo máximo en texto normal (el mismo que pide la base;
 * `Infinity` donde la base no pone tope). Fase 1 (20 dic): lo de los clientes de WhatsApp, la memoria y
 * lo que llega de tus apps. Fase 2 (27 dic): el chat, los títulos de las pláticas, los correos
 * resumidos, las acciones y los encargos del equipo.
 */
export const COLUMNAS_CIFRADAS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  whatsapp_mensajes: { texto: 4096, borrador: 4096, nombre: 120, motivo: 300 },
  clientes_casos: { nombre: 80, que_trae: 160, pidio: 300, quedo: 300, resumen_dueno: 1200 },
  citas_whatsapp: { nombre: 80, servicio: 80, titulo: 200 },
  puentes_avisos: { titulo: 200, texto: 4000 },
  memoria: { texto: 400 },
  mensajes: { contenido: 40000 },
  conversaciones: { titulo: 120, tema: 120 },
  resumenes_correo: { remitente: Infinity, asunto: Infinity, resumen: Infinity, accion_sugerida: Infinity },
  acciones: { args: 40000, resumen: 500, motivo: 300, resultado: 2000 },
  encargos: { titulo: 120, resultado: 4000 },
};

/**
 * Columnas JSON (jsonb): se guardan como `{ "_c": "d1.…" }` (la base pide un objeto) y su límite es en
 * bytes del JSON. Con ellas no se busca en la base (`args->>…`): se filtra ya descifrado.
 */
const COLUMNAS_JSON: Readonly<Record<string, ReadonlySet<string>>> = { acciones: new Set(["args"]) };

/** ¿Esa columna se guarda como JSON cifrado? */
export function esColumnaJson(tabla: string, columna: string): boolean {
  return !!COLUMNAS_JSON[tabla]?.has(columna);
}

/**
 * Lo que la base sí necesita saber sin leer el texto: si un correo resumido espera respuesta
 * (`con_accion`, migración 0063). Se calcula al guardar, antes de cifrar.
 */
export function esperaRespuesta(accion: unknown): boolean {
  if (typeof accion !== "string") return false;
  const t = accion.trim().slice(0, 40);
  return !!t && !/^(ningun[ao]|nada)\b/i.test(t);
}
const DERIVADAS: Readonly<Record<string, Readonly<Record<string, { de: string; valor: (v: unknown) => unknown }>>>> = {
  resumenes_correo: { con_accion: { de: "accion_sugerida", valor: esperaRespuesta } },
};

/**
 * Marcas fijas, sin datos de nadie, que el código busca con .eq(): se guardan como están
 * («[Mandó un audio]» en notas-de-voz.ts; «Avisos de Atendel», el tema de la plática de avisos.ts).
 */
const SIN_CIFRAR = new Set(["[Mandó un audio]", "Avisos de Atendel"]);

let avisadoSinLlave = false;

function contexto(tabla: string, columna: string): Buffer {
  return Buffer.from(`atendel:${tabla}.${columna}`, "utf8");
}

/** ¿Tiene la forma de un texto cifrado por este módulo? */
export function esDatoCifrado(valor: unknown): valor is string {
  if (typeof valor !== "string") return false;
  const partes = valor.split(".");
  return partes.length === 4 && partes[0] === PREFIJO && partes.slice(1).every((p) => BASE64URL.test(p));
}

function hayLlave(): boolean {
  if (hayLlaveCifrado()) return true;
  // Sin llave no se pierde lo de un cliente: se guarda y se avisa (en producción la llave existe)
  if (!avisadoSinLlave) console.error("[cifrado-datos] falta ATENDEL_LLAVE_CIFRADO: se guardó sin cifrar");
  avisadoSinLlave = true;
  return false;
}

function cifrarTexto(tabla: string, columna: string, texto: string): string {
  const iv = randomBytes(LARGO_IV);
  const cifrador = createCipheriv("aes-256-gcm", llaveDe(USO), iv, { authTagLength: LARGO_TAG });
  cifrador.setAAD(contexto(tabla, columna));
  const datos = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final()]);
  return [PREFIJO, iv.toString("base64url"), cifrador.getAuthTag().toString("base64url"), datos.toString("base64url")].join(".");
}

/** Descifra; `null` si tiene la forma pero no se pudo leer (la llave cambió o alguien lo alteró). */
function descifrarTexto(tabla: string, columna: string, valor: string): string | null {
  const [, iv, tag, datos] = valor.split(".").map((p, i) => (i === 0 ? p : Buffer.from(p, "base64url"))) as [string, Buffer, Buffer, Buffer];
  if (iv.length !== LARGO_IV || tag.length !== LARGO_TAG) return null;
  try {
    const descifrador = createDecipheriv("aes-256-gcm", llaveDe(USO), iv, { authTagLength: LARGO_TAG });
    descifrador.setAAD(contexto(tabla, columna));
    descifrador.setAuthTag(tag);
    return Buffer.concat([descifrador.update(datos), descifrador.final()]).toString("utf8");
  } catch (e) {
    console.error("[cifrado-datos] no se pudo descifrar", { tabla, columna, message: e instanceof Error ? e.message : "?" });
    return null;
  }
}

/** ¿Es un objeto JSON ya cifrado ({ "_c": "d1.…" })? */
function esJsonCifrado(valor: unknown): valor is { _c: string } {
  return !!valor && typeof valor === "object" && !Array.isArray(valor) && Object.keys(valor).length === 1 && esDatoCifrado((valor as { _c?: unknown })._c);
}

/** Cifra un valor de una columna de `COLUMNAS_CIFRADAS`; cualquier otro valor regresa igual. */
export function cifrarDato(tabla: string, columna: string, valor: unknown): unknown {
  const limite = COLUMNAS_CIFRADAS[tabla]?.[columna];
  if (!limite) return valor;
  if (COLUMNAS_JSON[tabla]?.has(columna)) {
    if (!valor || typeof valor !== "object" || Array.isArray(valor) || esJsonCifrado(valor)) return valor;
    const json = JSON.stringify(valor);
    // Más grande de lo permitido: se deja igual para que la base lo rechace como siempre
    if (Buffer.byteLength(json, "utf8") > limite || !hayLlave()) return valor;
    return { _c: cifrarTexto(tabla, columna, json) };
  }
  if (typeof valor !== "string" || !valor || SIN_CIFRAR.has(valor)) return valor;
  // Más largo de lo permitido: se deja igual para que la base lo rechace como siempre
  if ([...valor].length > limite || !hayLlave()) return valor;
  return cifrarTexto(tabla, columna, valor);
}

/**
 * Descifra un valor; lo que no está cifrado (de antes) regresa igual. Si no se puede leer: `ILEGIBLE`
 * (texto) o `{}` (JSON: una acción sin datos no se puede hacer, ni por error).
 */
export function descifrarDato(tabla: string, columna: string, valor: unknown): unknown {
  if (!COLUMNAS_CIFRADAS[tabla]?.[columna]) return valor;
  if (COLUMNAS_JSON[tabla]?.has(columna)) {
    if (!esJsonCifrado(valor)) return valor;
    const json = descifrarTexto(tabla, columna, valor._c);
    if (json === null) return {};
    try {
      return JSON.parse(json) as unknown;
    } catch {
      return {};
    }
  }
  if (!esDatoCifrado(valor)) return valor;
  return descifrarTexto(tabla, columna, valor) ?? ILEGIBLE;
}

type Fila = Record<string, unknown>;

function cambiarFila(tabla: string, fila: unknown, cambio: (t: string, c: string, v: unknown) => unknown): unknown {
  if (!fila || typeof fila !== "object" || Array.isArray(fila)) return fila;
  const columnas = COLUMNAS_CIFRADAS[tabla];
  let copia: Fila | null = null;
  for (const columna of Object.keys(columnas)) {
    if (!(columna in (fila as Fila))) continue;
    copia ??= { ...(fila as Fila) };
    copia[columna] = cambio(tabla, columna, (fila as Fila)[columna]);
  }
  return copia ?? fila;
}

/** Agrega lo que la base necesita saber sin leer el texto (`DERIVADAS`), antes de cifrar. */
function conDerivadas(tabla: string, fila: unknown): unknown {
  const derivadas = DERIVADAS[tabla];
  if (!derivadas || !fila || typeof fila !== "object" || Array.isArray(fila)) return fila;
  let copia: Fila | null = null;
  for (const [columna, { de, valor }] of Object.entries(derivadas)) {
    if (!(de in (fila as Fila)) || columna in (fila as Fila)) continue;
    copia ??= { ...(fila as Fila) };
    copia[columna] = valor((fila as Fila)[de]);
  }
  return copia ?? fila;
}

/** Cifra lo que se va a guardar (una fila o varias). */
export function cifrarFilas(tabla: string, carga: unknown): unknown {
  const una = (f: unknown) => cambiarFila(tabla, conDerivadas(tabla, f), cifrarDato);
  return Array.isArray(carga) ? carga.map(una) : una(carga);
}

/** Descifra lo que regresó la base (una fila, varias o nada). */
export function descifrarFilas(tabla: string, data: unknown): unknown {
  return Array.isArray(data) ? data.map((f) => cambiarFila(tabla, f, descifrarDato)) : cambiarFila(tabla, data, descifrarDato);
}

const ESCRIBEN = new Set(["insert", "update", "upsert"]);

function esPromesa(x: unknown): x is { then: (...a: unknown[]) => unknown } {
  return !!x && typeof x === "object" && typeof (x as { then?: unknown }).then === "function";
}

/** Envuelve una consulta de una tabla cifrada: cifra al guardar y descifra la respuesta. */
function envolverConsulta<B extends object>(consulta: B, tabla: string): B {
  return new Proxy(consulta, {
    get(obj, prop) {
      const valor = Reflect.get(obj, prop, obj) as unknown;
      if (typeof valor !== "function") return valor;
      if (prop === "then") {
        return (alResolver?: (r: unknown) => unknown, alFallar?: (e: unknown) => unknown) =>
          (valor as (a: unknown, b: unknown) => unknown).call(
            obj,
            (r: unknown) => {
              const listo = r && typeof r === "object" && "data" in r ? { ...(r as Fila), data: descifrarFilas(tabla, (r as Fila).data) } : r;
              return alResolver ? alResolver(listo) : listo;
            },
            alFallar,
          );
      }
      return (...args: unknown[]) => {
        const lista = typeof prop === "string" && ESCRIBEN.has(prop) && args.length ? [cifrarFilas(tabla, args[0]), ...args.slice(1)] : args;
        const r = (valor as (...a: unknown[]) => unknown).apply(obj, lista);
        return esPromesa(r) ? envolverConsulta(r as object, tabla) : r;
      };
    },
  });
}

/**
 * Envuelve un cliente de Supabase del servidor: `.from(tabla)` de una tabla de `COLUMNAS_CIFRADAS`
 * cifra y descifra solo; todo lo demás queda igual.
 */
export function conCifrado<C extends object>(cliente: C): C {
  return new Proxy(cliente, {
    get(obj, prop) {
      const valor = Reflect.get(obj, prop, obj) as unknown;
      if (typeof valor !== "function") return valor;
      if (prop === "from") {
        return (tabla: string) => {
          const consulta = (valor as (t: string) => object).call(obj, tabla);
          return tabla in COLUMNAS_CIFRADAS ? envolverConsulta(consulta, tabla) : consulta;
        };
      }
      return (valor as (...a: unknown[]) => unknown).bind(obj);
    },
  });
}
