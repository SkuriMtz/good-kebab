import { ErrorArgs } from "./http";

/**
 * HOJAS DE CÁLCULO (Google Sheets y Excel): lo común para ESCRIBIR celdas.
 *
 * Lo que se escribe puede venir de fuera (un correo, un mensaje), así que una
 * celda nunca puede volverse una fórmula que saque datos a internet
 * (=IMPORTXML, =IMPORTDATA, =HYPERLINK, =IMAGE, =WEBSERVICE…). Solo pasan las
 * fórmulas de cuentas (SUMA, PROMEDIO, CONTAR, SI…) con referencias, números y
 * texto sin enlaces; cualquier otra cosa que empiece como fórmula se guarda
 * como texto (con el apóstrofo delante, que Sheets y Excel no muestran).
 */

export type Celda = string | number | boolean;

/** Las funciones que sí se pueden escribir (inglés y español). */
const FUNCIONES_SEGURAS = new Set([
  "SUM", "SUMA", "AVERAGE", "PROMEDIO", "COUNT", "CONTAR", "COUNTA", "CONTARA", "MIN", "MAX", "ROUND", "REDONDEAR",
  "IF", "SI", "SUMIF", "SUMAR.SI", "SUMIFS", "SUMAR.SI.CONJUNTO", "COUNTIF", "CONTAR.SI", "COUNTIFS", "CONTAR.SI.CONJUNTO",
  "AVERAGEIF", "PROMEDIO.SI", "ABS", "AND", "Y", "OR", "O", "TODAY", "HOY", "IFERROR", "SI.ERROR",
]);
const PARECE_FORMULA = /^[=+\-@]/;
const NUMERO = /^[+-]?\d+(?:[.,]\d+)?$/;

/** ¿Es una fórmula de cuentas, sin enlaces ni funciones de fuera? */
export function formulaSegura(t: string): boolean {
  if (!t.startsWith("=") || t.length > 300) return false;
  if (/https?:|www\.|\/\/|@/i.test(t)) return false;
  const funciones = t.toUpperCase().match(/[A-Z][A-Z0-9.]*(?=\s*\()/g) ?? [];
  // Sin funciones: solo referencias, números y cuentas (=A1+B1*2)
  if (!funciones.length) return /^=[A-Za-z0-9$:.,;+\-*/()<> ]+$/.test(t);
  return funciones.every((f) => FUNCIONES_SEGURAS.has(f)) && !/[|\\]/.test(t);
}

/** Una celda lista para escribir: números y sí/no tal cual; el texto que parece fórmula y no es segura, como texto. */
export function celdaSegura(v: unknown): Celda {
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new ErrorArgs("Una celda trae un número que no se puede escribir.");
    return v;
  }
  if (typeof v === "boolean") return v;
  if (v === null || v === undefined) return "";
  if (typeof v !== "string") throw new ErrorArgs("Cada celda tiene que ser texto, número o sí/no.");
  const t = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, 5000);
  if (!PARECE_FORMULA.test(t) || NUMERO.test(t) || formulaSegura(t)) return t;
  return `'${t}`;
}

/** Filas de celdas (una lista de listas), con tope de filas y columnas. */
export function argFilas(args: Record<string, unknown>, nombre: string, o: { maxFilas?: number; maxColumnas?: number; requerido?: boolean } = {}): Celda[][] {
  const maxFilas = o.maxFilas ?? 500;
  const maxCol = o.maxColumnas ?? 50;
  const v = args[nombre];
  if (v === undefined || v === null) {
    if (o.requerido) throw new ErrorArgs(`Falta «${nombre}»: una lista de filas, cada una una lista de celdas.`);
    return [];
  }
  if (!Array.isArray(v)) throw new ErrorArgs(`«${nombre}» tiene que ser una lista de filas (cada fila, una lista de celdas).`);
  if (v.length > maxFilas) throw new ErrorArgs(`Son demasiadas filas (máximo ${maxFilas} a la vez).`);
  const filas = v.map((f) => {
    const fila = Array.isArray(f) ? f : [f];
    if (fila.length > maxCol) throw new ErrorArgs(`Una fila trae demasiadas columnas (máximo ${maxCol}).`);
    return fila.map(celdaSegura);
  });
  if (o.requerido && !filas.length) throw new ErrorArgs(`«${nombre}» viene vacía.`);
  return filas;
}

/** Una lista de textos (encabezados, opciones…), sin vacíos. */
export function argLista(args: Record<string, unknown>, nombre: string, o: { max?: number; maxLargo?: number; requerido?: boolean } = {}): string[] {
  const v = args[nombre];
  if (v === undefined || v === null) {
    if (o.requerido) throw new ErrorArgs(`Falta «${nombre}».`);
    return [];
  }
  if (!Array.isArray(v)) throw new ErrorArgs(`«${nombre}» tiene que ser una lista.`);
  const lista = v.filter((x) => typeof x === "string" || typeof x === "number").map((x) => String(x).replace(/\s+/g, " ").trim().slice(0, o.maxLargo ?? 200)).filter(Boolean);
  if (lista.length > (o.max ?? 50)) throw new ErrorArgs(`«${nombre}» trae demasiados elementos (máximo ${o.max ?? 50}).`);
  if (o.requerido && !lista.length) throw new ErrorArgs(`«${nombre}» viene vacía.`);
  return lista;
}

/** Encabezados de columnas: textos limpios como cualquier celda (nada de fórmulas). */
export function argEncabezados(args: Record<string, unknown>, nombre = "encabezados"): Celda[] {
  return argLista(args, nombre, { max: 50 }).map(celdaSegura);
}

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,8}$/, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Lo que el dueño aprobó dice el NOMBRE del archivo; antes de tocarlo se revisa que el archivo
 * real se llame así (si no, no se hace nada: así no se aprueba a ciegas un id que vino de fuera).
 */
export function exigirNombre(real: string | undefined, dicho: string, que = "el archivo"): void {
  const a = normal(real ?? "");
  const b = normal(dicho);
  // Igual completo (sin acentos, mayúsculas ni la extensión): un pedazo del nombre no basta
  if (b.length < 2 || !a || a !== b) throw new ErrorArgs(`No lo hice: ${que} con ese id se llama «${(real ?? "").slice(0, 80)}», no «${dicho.slice(0, 80)}». Revisa cuál es.`);
}

/** Un rango en notación A1 («Ventas!A1:D20», «A2», «'Hoja 1'!B:B»), sin cosas raras. */
export function argRango(args: Record<string, unknown>, nombre: string, requerido = true): string {
  const v = args[nombre];
  if (v === undefined || v === null || v === "") {
    if (requerido) throw new ErrorArgs(`Falta «${nombre}»: un rango como «Hoja1!A1:C10».`);
    return "";
  }
  if (typeof v !== "string") throw new ErrorArgs(`«${nombre}» tiene que ser un rango como «Hoja1!A1:C10».`);
  const t = v.trim();
  if (t.length > 120 || /[\n\r\t]/.test(t) || !/^(?:(?:'[^']{1,100}'|[^'!:]{1,100})!)?\$?[A-Za-z]{1,3}\$?\d{0,7}(?::\$?[A-Za-z]{1,3}\$?\d{0,7})?$/.test(t))
    throw new ErrorArgs(`«${linea(t)}» no parece un rango de hoja (por ejemplo «Hoja1!A1:C10»).`);
  return t;
}

/** Cuántas celdas lleva (para el resumen que ve el dueño). */
export const cuantasCeldas = (filas: Celda[][]) => filas.reduce((n, f) => n + f.length, 0);

/** Las primeras filas en una línea, para el resumen. */
export const muestraFilas = (filas: Celda[][], max = 2) =>
  filas
    .slice(0, max)
    .map((f) => f.map((c) => String(c).slice(0, 30)).join(" | "))
    .join(" / ") + (filas.length > max ? ` / … (${filas.length} filas)` : "");

const linea = (t: string) => t.replace(/\s+/g, " ").slice(0, 60);
