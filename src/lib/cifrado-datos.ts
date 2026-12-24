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

/** Las columnas que se guardan cifradas y su largo máximo en texto normal (el mismo que pide la base). */
export const COLUMNAS_CIFRADAS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  whatsapp_mensajes: { texto: 4096, borrador: 4096, nombre: 120, motivo: 300 },
  clientes_casos: { nombre: 80, que_trae: 160, pidio: 300, quedo: 300, resumen_dueno: 1200 },
  citas_whatsapp: { nombre: 80, servicio: 80, titulo: 200 },
  puentes_avisos: { titulo: 200, texto: 4000 },
  memoria: { texto: 400 },
};

/** Marcas fijas, sin datos de nadie, que el código busca con .eq(): se guardan como están. */
const SIN_CIFRAR = new Set(["[Mandó un audio]"]);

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

/** Cifra un valor de una columna de `COLUMNAS_CIFRADAS`; cualquier otro valor regresa igual. */
export function cifrarDato(tabla: string, columna: string, valor: unknown): unknown {
  const limite = COLUMNAS_CIFRADAS[tabla]?.[columna];
  if (!limite || typeof valor !== "string" || !valor || SIN_CIFRAR.has(valor)) return valor;
  // Más largo de lo permitido: se deja igual para que la base lo rechace como siempre
  if ([...valor].length > limite) return valor;
  if (!hayLlaveCifrado()) {
    // Sin llave no se pierde el mensaje de un cliente: se guarda y se avisa (en producción la llave existe)
    if (!avisadoSinLlave) console.error("[cifrado-datos] falta ATENDEL_LLAVE_CIFRADO: se guardó sin cifrar");
    avisadoSinLlave = true;
    return valor;
  }
  const iv = randomBytes(LARGO_IV);
  const cifrador = createCipheriv("aes-256-gcm", llaveDe(USO), iv, { authTagLength: LARGO_TAG });
  cifrador.setAAD(contexto(tabla, columna));
  const datos = Buffer.concat([cifrador.update(valor, "utf8"), cifrador.final()]);
  return [PREFIJO, iv.toString("base64url"), cifrador.getAuthTag().toString("base64url"), datos.toString("base64url")].join(".");
}

/** Descifra un valor; lo que no está cifrado (de antes) regresa igual. Si no se puede leer, `ILEGIBLE`. */
export function descifrarDato(tabla: string, columna: string, valor: unknown): unknown {
  if (!COLUMNAS_CIFRADAS[tabla]?.[columna] || !esDatoCifrado(valor)) return valor;
  const [, iv, tag, datos] = valor.split(".").map((p, i) => (i === 0 ? p : Buffer.from(p, "base64url"))) as [string, Buffer, Buffer, Buffer];
  if (iv.length !== LARGO_IV || tag.length !== LARGO_TAG) return valor;
  try {
    const descifrador = createDecipheriv("aes-256-gcm", llaveDe(USO), iv, { authTagLength: LARGO_TAG });
    descifrador.setAAD(contexto(tabla, columna));
    descifrador.setAuthTag(tag);
    return Buffer.concat([descifrador.update(datos), descifrador.final()]).toString("utf8");
  } catch (e) {
    console.error("[cifrado-datos] no se pudo descifrar", { tabla, columna, message: e instanceof Error ? e.message : "?" });
    return ILEGIBLE;
  }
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

/** Cifra lo que se va a guardar (una fila o varias). */
export function cifrarFilas(tabla: string, carga: unknown): unknown {
  return Array.isArray(carga) ? carga.map((f) => cambiarFila(tabla, f, cifrarDato)) : cambiarFila(tabla, carga, cifrarDato);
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
