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
 *   la de los tokens. Cada texto se amarra a su tabla, su columna y su DUEÑO: aunque se filtrara una
 *   copia de la base, nadie puede pegar en su cuenta el texto cifrado de otra para que se lo lean.
 * - El dueño sale de la fila (owner_id; en correos resumidos, negocio_id): al guardar, de lo que se
 *   guarda o del filtro .eq("owner_id", …) o, con la sesión de alguien, de su sesión; al leer, se
 *   pide solo esa columna de más y se quita del resultado. Un guardado sin dueño NO se hace.
 * - Formato: "d2.<iv>.<tag>.<datos>" (base64url). Lo que no tiene ese formato es texto normal de
 *   antes y se regresa tal cual (cifrar-viejo.ts lo pasa a "d2."). El "d1.", sin dueño, ya no se lee.
 * - Lo que pasa del largo de la columna no se cifra: así la base lo rechaza igual que siempre
 *   (migraciones 0062 a 0065: la base acepta el texto cifrado, que es más largo).
 * - Con estas columnas no se busca en la base (.eq, .ilike, .order): se busca por teléfono, fecha o
 *   id, y lo demás se filtra ya descifrado en el código. La única marca fija que se busca con .eq
 *   («[Mandó un audio]», notas-de-voz.ts) no se cifra: no trae datos de nadie.
 * - El navegador nunca lee estas tablas directo (no podría descifrarlas): siempre pasan por el servidor.
 */

const PREFIJO = "d2";
const USO = "datos-clientes-v1";
const LARGO_IV = 12;
const LARGO_TAG = 16;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** Lo que se muestra si un texto cifrado no se pudo leer (la llave cambió o alguien lo alteró). */
export const ILEGIBLE = "(no se pudo leer este texto)";

/**
 * Las columnas que se guardan cifradas y su largo máximo en texto normal (el mismo que pide la base;
 * `Infinity` donde la base no pone tope; en las listas JSON, cuántos elementos). Fase 1 (20 dic): lo de
 * los clientes de WhatsApp, la memoria y lo que llega de tus apps. Fase 2 (27 dic): el chat, los títulos
 * de las pláticas, los correos resumidos, las acciones, los encargos y lo que repite esos datos: los
 * avisos, quién mandó cada correo visto, los títulos de la agenda, los trabajos del equipo y los envíos.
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
  avisos_salida: { texto: 400 },
  correos_vistos: { de: 160, asunto: 200 },
  agenda_vista: { titulo: 200 },
  trabajos: { titulo: 160, detalle: 300, partes: 20 },
  envios: { destinatarios: 50, mensaje: 1000, error: 500 },
};

/**
 * Columnas JSON (jsonb). «objeto»: se guarda `{ "_c": "d2.…" }` (la base pide un objeto) y su límite es en
 * bytes del JSON. «lista»: se guarda `[{ "_c": "d2.…" }]` (la base pide una lista) y su límite es de
 * elementos. Con ellas no se busca en la base (`args->>…`): se filtra ya descifrado.
 */
const COLUMNAS_JSON: Readonly<Record<string, Readonly<Record<string, "objeto" | "lista">>>> = {
  acciones: { args: "objeto" },
  trabajos: { partes: "lista" },
  envios: { destinatarios: "lista" },
};

/** La columna que dice de quién es cada fila (a esa cuenta se amarra lo cifrado). */
const COLUMNA_DUENO: Readonly<Record<string, string>> = { resumenes_correo: "negocio_id" };
export function columnaDueno(tabla: string): string {
  return COLUMNA_DUENO[tabla] ?? "owner_id";
}

/** Si esa columna se guarda como JSON cifrado: de qué forma (`null`: es texto). */
export function formaJson(tabla: string, columna: string): "objeto" | "lista" | null {
  return COLUMNAS_JSON[tabla]?.[columna] ?? null;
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
 * Textos fijos nuestros, sin datos de nadie, que se guardan como están: dos que el código busca con
 * .eq() («[Mandó un audio]» en notas-de-voz.ts; «Avisos de Atendel», el tema de la plática de
 * avisos.ts) y uno que se guarda sin saber de qué cuenta es (whatsapp/responder/route.ts).
 */
export const SIN_CIFRAR: ReadonlySet<string> = new Set(["[Mandó un audio]", "Avisos de Atendel", "No le contesté: algo falló de mi lado."]);

let avisadoSinLlave = false;

/** A qué se amarra cada texto: tabla, columna y dueño. */
function contexto(tabla: string, columna: string, dueno: string): Buffer {
  return Buffer.from(`atendel:${tabla}.${columna}:${dueno}`, "utf8");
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

function cifrarTexto(tabla: string, columna: string, dueno: string, texto: string): string {
  const iv = randomBytes(LARGO_IV);
  const cifrador = createCipheriv("aes-256-gcm", llaveDe(USO), iv, { authTagLength: LARGO_TAG });
  cifrador.setAAD(contexto(tabla, columna, dueno));
  const datos = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final()]);
  return [PREFIJO, iv.toString("base64url"), cifrador.getAuthTag().toString("base64url"), datos.toString("base64url")].join(".");
}

/** Descifra; `null` si no se pudo leer (sin dueño, de otro dueño, la llave cambió o alguien lo alteró). */
function descifrarTexto(tabla: string, columna: string, dueno: unknown, valor: string): string | null {
  const [iv, tag, datos] = valor.split(".").slice(1).map((p) => Buffer.from(p, "base64url"));
  try {
    if (typeof dueno !== "string" || !dueno) throw new Error("no se sabe de quién es");
    if (iv.length !== LARGO_IV || tag.length !== LARGO_TAG) throw new Error("no tiene el formato esperado");
    const descifrador = createDecipheriv("aes-256-gcm", llaveDe(USO), iv, { authTagLength: LARGO_TAG });
    descifrador.setAAD(contexto(tabla, columna, dueno));
    descifrador.setAuthTag(tag);
    return Buffer.concat([descifrador.update(datos), descifrador.final()]).toString("utf8");
  } catch (e) {
    console.error("[cifrado-datos] no se pudo descifrar", { tabla, columna, message: e instanceof Error ? e.message : "?" });
    return null;
  }
}

/** El texto cifrado dentro de un JSON ya cifrado ({ "_c": "d2.…" } o [{ "_c": "d2.…" }]); `null` si no lo es. */
function dentroDeJson(valor: unknown): string | null {
  const o = Array.isArray(valor) && valor.length === 1 ? (valor[0] as unknown) : valor;
  if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).length !== 1) return null;
  const c = (o as { _c?: unknown })._c;
  return esDatoCifrado(c) ? c : null;
}

/**
 * ¿Ese valor se guarda cifrado? No: las columnas fuera de la lista, los vacíos (también {} y []), los textos fijos de
 * `SIN_CIFRAR` y lo que pasa del largo permitido (se deja igual para que la base lo rechace como siempre).
 */
export function seCifra(tabla: string, columna: string, valor: unknown): boolean {
  const limite = COLUMNAS_CIFRADAS[tabla]?.[columna];
  if (!limite) return false;
  const forma = formaJson(tabla, columna);
  if (forma === "lista") return Array.isArray(valor) && valor.length > 0 && valor.length <= limite;
  if (forma === "objeto") return !!valor && typeof valor === "object" && !Array.isArray(valor) && Object.keys(valor).length > 0 && Buffer.byteLength(JSON.stringify(valor), "utf8") <= limite;
  return typeof valor === "string" && !!valor && !SIN_CIFRAR.has(valor) && [...valor].length <= limite;
}

/** Cifra un valor para su dueño (si `seCifra`); cualquier otro regresa igual. */
export function cifrarDato(tabla: string, columna: string, dueno: string, valor: unknown): unknown {
  if (!seCifra(tabla, columna, valor) || !hayLlave()) return valor;
  if (!dueno) throw new Error("[cifrado-datos] falta el dueño");
  const forma = formaJson(tabla, columna);
  if (!forma) return cifrarTexto(tabla, columna, dueno, valor as string);
  const cifrado = { _c: cifrarTexto(tabla, columna, dueno, JSON.stringify(valor)) };
  return forma === "lista" ? [cifrado] : cifrado;
}

/**
 * Descifra un valor de ese dueño; lo que no está cifrado (de antes) regresa igual. Si no se puede
 * leer: `ILEGIBLE` (texto) o vacío (JSON: una acción sin datos no se puede hacer, ni por error).
 */
export function descifrarDato(tabla: string, columna: string, dueno: unknown, valor: unknown): unknown {
  if (!COLUMNAS_CIFRADAS[tabla]?.[columna]) return valor;
  const forma = formaJson(tabla, columna);
  if (forma) {
    const dentro = dentroDeJson(valor);
    if (dentro === null) return valor;
    const json = descifrarTexto(tabla, columna, dueno, dentro);
    const vacio = forma === "lista" ? [] : {};
    if (json === null) return vacio;
    try {
      return JSON.parse(json) as unknown;
    } catch {
      return vacio;
    }
  }
  if (!esDatoCifrado(valor)) return valor;
  return descifrarTexto(tabla, columna, dueno, valor) ?? ILEGIBLE;
}

type Fila = Record<string, unknown>;

const esFila = (x: unknown): x is Fila => !!x && typeof x === "object" && !Array.isArray(x);

/** Agrega lo que la base necesita saber sin leer el texto (`DERIVADAS`), antes de cifrar. */
function conDerivadas(tabla: string, fila: unknown): unknown {
  const derivadas = DERIVADAS[tabla];
  if (!derivadas || !esFila(fila)) return fila;
  const copia: Fila = { ...fila };
  for (const [columna, { de, valor }] of Object.entries(derivadas)) if (de in fila && !(columna in fila)) copia[columna] = valor(fila[de]);
  return copia;
}

/** Cifra una fila para su dueño. `null`: hay algo que cifrar y no se sabe de quién es. */
function cifrarFila(tabla: string, fila: unknown, dueno: string | null): unknown {
  if (!esFila(fila)) return fila;
  const columnas = Object.keys(COLUMNAS_CIFRADAS[tabla]).filter((c) => seCifra(tabla, c, fila[c]));
  if (!columnas.length) return fila;
  if (!dueno) return null;
  const copia: Fila = { ...fila };
  for (const c of columnas) copia[c] = cifrarDato(tabla, c, dueno, fila[c]);
  return copia;
}

/** Descifra una fila que regresó la base y, si `quitar`, le quita la columna del dueño que se pidió de más. */
function descifrarFila(tabla: string, fila: unknown, dueno: string | null, quitar: boolean): unknown {
  if (!esFila(fila)) return fila;
  const columna = columnaDueno(tabla);
  const deQuien = fila[columna] ?? dueno;
  const copia: Fila = { ...fila };
  for (const c of Object.keys(COLUMNAS_CIFRADAS[tabla])) if (c in copia) copia[c] = descifrarDato(tabla, c, deQuien, copia[c]);
  if (quitar) delete copia[columna];
  return copia;
}

/** Las columnas de un select, separadas por las comas de afuera (no las de adentro de un paréntesis). */
function partesDe(columnas: string): string[] {
  const partes: string[] = [];
  let hondo = 0;
  let actual = "";
  for (const c of columnas) {
    if (c === "(") hondo++;
    else if (c === ")") hondo--;
    if (c === "," && hondo === 0) {
      partes.push(actual.trim());
      actual = "";
    } else actual += c;
  }
  partes.push(actual.trim());
  return partes;
}

/** Si el select trae algo cifrado y no pide al dueño, lo pide también (para poder descifrar). */
function pedirDueno(tabla: string, columnas: unknown, opciones: unknown): { columnas: unknown; agregada: boolean } {
  if (typeof columnas !== "string" || (opciones as { head?: unknown } | undefined)?.head) return { columnas, agregada: false };
  const partes = partesDe(columnas);
  if (partes.some((p) => p === "*" || p === columnaDueno(tabla)) || !partes.some((p) => p in COLUMNAS_CIFRADAS[tabla])) return { columnas, agregada: false };
  return { columnas: `${columnas}, ${columnaDueno(tabla)}`, agregada: true };
}

const ESCRIBEN = new Set(["insert", "update", "upsert"]);

/** Lo que se va sabiendo de una consulta mientras se arma (se comparte en toda la cadena). */
type Estado = {
  tabla: string;
  /** Lo que se va a guardar, en texto normal: se cifra al mandarlo, cuando ya se sabe de quién es. */
  escribe: { metodo: string; carga: unknown } | null;
  /** El dueño del filtro .eq("owner_id", …). */
  dueno: string | null;
  /** Se pidió la columna del dueño de más: se quita del resultado. */
  quitarDueno: boolean;
  /** Con la sesión de alguien: su id (lo que la base pone sola en owner_id). */
  sesion: (() => Promise<string | null>) | null;
};

/** La respuesta de una consulta que no se mandó: igual que un error de la base, para que quien llama lo maneje. */
const noSeMando = (tabla: string, razon: string) => {
  console.error("[cifrado-datos] no se guardó", { tabla, razon });
  return { data: null, error: { code: "sin_cifrar", message: razon, details: "", hint: "" }, count: null, status: 400, statusText: "Bad Request" };
};

function esPromesa(x: unknown): x is { then: (...a: unknown[]) => unknown } {
  return !!x && typeof x === "object" && typeof (x as { then?: unknown }).then === "function";
}

async function mandar(obj: object, then: (a: unknown, b: unknown) => unknown, e: Estado): Promise<unknown> {
  const deSesion = columnaDueno(e.tabla) === "owner_id" ? e.sesion : null;
  if (e.escribe) {
    const filas = Array.isArray(e.escribe.carga) ? e.escribe.carga : [e.escribe.carga];
    const cifradas: unknown[] = [];
    for (const f of filas) {
      const deLaFila = esFila(f) ? f[columnaDueno(e.tabla)] : null;
      let dueno = typeof deLaFila === "string" ? deLaFila : e.escribe.metodo === "update" ? e.dueno : null;
      let c = cifrarFila(e.tabla, f, dueno);
      if (c === null && deSesion) {
        dueno = await deSesion();
        c = cifrarFila(e.tabla, f, dueno);
      }
      if (c === null) return noSeMando(e.tabla, "No se sabe de qué cuenta es.");
      cifradas.push(c);
    }
    // El contenido se cambia por el cifrado justo antes de mandarlo. Si la librería lo guardara en otro
    // lado (una versión nueva), no se manda nada: nunca sale en texto normal
    const builder = obj as { body?: unknown };
    if (builder.body !== e.escribe.carga) return noSeMando(e.tabla, "La librería de la base cambió: no se pudo cifrar.");
    builder.body = Array.isArray(e.escribe.carga) ? cifradas : cifradas[0];
  }
  let r: unknown;
  try {
    r = await new Promise((ok, mal) => then.call(obj, ok, mal));
  } finally {
    if (e.escribe) (obj as { body?: unknown }).body = e.escribe.carga;
  }
  if (!esFila(r) || !("data" in r)) return r;
  const listo = (f: unknown) => descifrarFila(e.tabla, f, e.dueno, e.quitarDueno);
  return { ...r, data: Array.isArray(r.data) ? r.data.map(listo) : listo(r.data) };
}

/** Envuelve una consulta de una tabla cifrada: cifra al guardar y descifra la respuesta. */
function envolverConsulta<B extends object>(consulta: B, e: Estado): B {
  return new Proxy(consulta, {
    get(obj, prop) {
      const valor = Reflect.get(obj, prop, obj) as unknown;
      if (typeof valor !== "function") return valor;
      if (prop === "then") return (ok?: (r: unknown) => unknown, mal?: (x: unknown) => unknown) => mandar(obj, valor as (a: unknown, b: unknown) => unknown, e).then(ok, mal);
      return (...args: unknown[]) => {
        let lista = args;
        if (typeof prop === "string" && ESCRIBEN.has(prop) && args.length) {
          const carga = Array.isArray(args[0]) ? args[0].map((f) => conDerivadas(e.tabla, f)) : conDerivadas(e.tabla, args[0]);
          e.escribe = { metodo: prop, carga };
          lista = [carga, ...args.slice(1)];
        } else if (prop === "select") {
          const p = pedirDueno(e.tabla, args[0], args[1]);
          if (p.agregada) e.quitarDueno = true;
          lista = args.length ? [p.columnas, ...args.slice(1)] : args;
        } else if (prop === "eq" && args[0] === columnaDueno(e.tabla) && typeof args[1] === "string") {
          e.dueno = args[1];
        }
        const r = (valor as (...a: unknown[]) => unknown).apply(obj, lista);
        return esPromesa(r) ? envolverConsulta(r as object, e) : r;
      };
    },
  });
}

/**
 * Envuelve un cliente de Supabase del servidor: `.from(tabla)` de una tabla de `COLUMNAS_CIFRADAS`
 * cifra y descifra solo; todo lo demás queda igual. `sesion`: el id de quien tiene la sesión (solo
 * en el cliente con sesión, `supabase/server.ts`).
 */
export function conCifrado<C extends object>(cliente: C, sesion: (() => Promise<string | null>) | null = null): C {
  return new Proxy(cliente, {
    get(obj, prop) {
      const valor = Reflect.get(obj, prop, obj) as unknown;
      if (typeof valor !== "function") return valor;
      if (prop === "from") {
        return (tabla: string) => {
          const consulta = (valor as (t: string) => object).call(obj, tabla);
          return tabla in COLUMNAS_CIFRADAS ? envolverConsulta(consulta, { tabla, escribe: null, dueno: null, quitarDueno: false, sesion }) : consulta;
        };
      }
      return (valor as (...a: unknown[]) => unknown).bind(obj);
    },
  });
}

/** El id de la persona dentro de su pase de sesión (la base lo valida en cada consulta). */
export function idDelPase(pase: string | null | undefined): string | null {
  const parte = (pase ?? "").split(".")[1];
  if (!parte) return null;
  try {
    const sub = (JSON.parse(Buffer.from(parte, "base64url").toString("utf8")) as { sub?: unknown }).sub;
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}
