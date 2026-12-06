import { randomUUID } from "node:crypto";
import { argCorreos, argTexto, ErrorArgs, horaLocal } from "../http";
import { pedirJson as pedirJsonComun } from "./_comun-1";

/**
 * Lo común para las herramientas que HACEN algo en apps de pagos, ventas,
 * CRM y tiendas: montos, monedas, teléfonos, correos y claves para no
 * repetir un cobro. Todo se revisa ANTES de llamar al proveedor (también al
 * armar el resumen que ve el dueño al aprobar).
 */

/** Tope de un cobro, link de pago o reembolso hecho por Atendel (en la moneda que sea). */
export const MONTO_MAX = 500_000;

/** Un monto en pesos (o la moneda que sea), con centavos: 350, 1250.5. */
export function argMonto(args: Record<string, unknown>, nombre = "monto", o: { requerido?: boolean } = { requerido: true }): number {
  const v = args[nombre];
  if (v === undefined || v === null || v === "") {
    if (o.requerido !== false) throw new ErrorArgs(`Falta «${nombre}» (en pesos, por ejemplo 350).`);
    return 0;
  }
  const n = typeof v === "number" ? v : Number(String(v).replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n <= 0) throw new ErrorArgs(`«${nombre}» tiene que ser un monto mayor que cero (por ejemplo 350).`);
  if (n > MONTO_MAX) throw new ErrorArgs(`Por seguridad, Atendel no hace cobros ni reembolsos de más de ${MONTO_MAX.toLocaleString("es-MX")}.`);
  if (Math.round(n * 100) !== Math.round(n * 100 * 1000) / 1000) throw new ErrorArgs(`«${nombre}» puede tener como máximo dos decimales.`);
  return Math.round(n * 100) / 100;
}

export const aCentavos = (monto: number) => Math.round(monto * 100);

const MONEDAS = ["MXN", "USD", "EUR", "COP", "ARS", "CLP", "PEN", "BRL", "GTQ", "CAD"];

/** Una moneda (por omisión MXN). */
export function argMoneda(args: Record<string, unknown>, omision = "MXN"): string {
  const t = argTexto(args, "moneda", { max: 3 }).toUpperCase() || omision;
  if (!MONEDAS.includes(t)) throw new ErrorArgs(`No conozco la moneda «${t}». Usa una de: ${MONEDAS.join(", ")}.`);
  return t;
}

export const pesos = (monto: number, moneda = "MXN") =>
  `${new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda, currencyDisplay: "narrowSymbol" }).format(monto)}${moneda === "MXN" ? "" : ` ${moneda}`}`;

const TELEFONO = /^[+\d][\d\s().-]{5,24}$/;
export function argTelefono(args: Record<string, unknown>, nombre = "telefono"): string {
  const t = argTexto(args, nombre, { max: 30 });
  if (t && !TELEFONO.test(t)) throw new ErrorArgs(`«${t}» no parece un teléfono.`);
  return t;
}

/** Un solo correo, opcional o requerido. */
export function argCorreo(args: Record<string, unknown>, nombre = "correo", requerido = false): string {
  const v = args[nombre];
  if (v === undefined || v === null || v === "") {
    if (requerido) throw new ErrorArgs(`Falta «${nombre}».`);
    return "";
  }
  return argCorreos({ c: [v] }, "c", { requerido: true })[0];
}

/** Un id del proveedor (pago, orden, contacto…): sin espacios ni cosas raras. */
export function argId(args: Record<string, unknown>, nombre: string, que: string, patron = /^[A-Za-z0-9_:.-]{3,120}$/): string {
  const t = argTexto(args, nombre, { requerido: true, max: 120 });
  if (!patron.test(t)) throw new ErrorArgs(`«${nombre}» no parece ${que}. Búscalo primero con la herramienta que los lista.`);
  return t;
}

/** Clave para que el proveedor no repita la operación si se reintenta. */
export const claveUnica = () => randomUUID();

const sinAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/**
 * ¿La persona que se aprobó (nombre o correo) es la de ese pago u orden? Con correo, igual
 * completo; con nombre, cada palabra dicha tiene que ser una palabra completa del nombre real
 * («Ana López» sirve para «Ana López Ruiz»; «Ana» no sirve para «Mariana»).
 */
export function coincidePersona(dicho: string, datos: (string | null | undefined)[]): boolean {
  const d = sinAcento(dicho);
  if (d.length < 3) return false;
  if (d.includes("@")) return datos.some((x) => sinAcento(x ?? "") === d);
  const palabras = d.split(/[^a-z0-9ñ]+/).filter(Boolean);
  if (!palabras.length) return false;
  return datos.some((x) => {
    const reales = new Set(sinAcento(x ?? "").split(/[^a-z0-9ñ@.]+/).filter(Boolean));
    return palabras.every((p) => reales.has(p));
  });
}

/** Un número de días (vigencia, días para pagar…). */
export function argDiasEntre(args: Record<string, unknown>, nombre: string, min: number, max: number, omision: number): number {
  const v = args[nombre];
  if (v === undefined || v === null || v === "") return omision;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ErrorArgs(`«${nombre}» tiene que ser un número entero de ${min} a ${max}.`);
  return n;
}

/**
 * Manda datos (JSON) a una app para HACER algo, con errores claros: si faltan permisos, lo que
 * diga `permiso`; si la app explica el problema, su mensaje (corto).
 */
export function enviarJson<T>(
  nombre: string,
  url: string,
  o: { metodo?: "POST" | "PATCH" | "PUT" | "DELETE"; autorizacion: string; cuerpo?: unknown; senal: AbortSignal; encabezados?: Record<string, string>; permiso: string },
): Promise<T> {
  return pedirJsonComun<T>(nombre, url, {
    metodo: o.metodo ?? "POST",
    encabezados: {
      Authorization: o.autorizacion,
      Accept: "application/json",
      ...(o.cuerpo !== undefined ? { "Content-Type": "application/json" } : {}),
      ...o.encabezados,
    },
    cuerpo: o.cuerpo !== undefined ? JSON.stringify(o.cuerpo) : undefined,
    senal: o.senal,
    interpretar: (estado, c) => {
      if (estado === 401 || estado === 403) return o.permiso;
      const d = (c ?? {}) as Record<string, unknown>;
      const errores = Array.isArray(d.errors) ? (d.errors[0] as Record<string, unknown> | undefined) : undefined;
      const datos = Array.isArray(d.data) ? (d.data[0] as Record<string, unknown> | undefined) : undefined;
      const m = [d.message, d.error_message, d.detail, d.title, (d.error as Record<string, unknown> | undefined)?.message, d.error, errores?.message, errores?.detail, datos?.message].find(
        (x) => typeof x === "string" && x.trim(),
      );
      return typeof m === "string" ? `${nombre} dijo: ${m.replace(/\s+/g, " ").slice(0, 200)}` : undefined;
    },
  });
}

/** Fecha y hora local (AAAA-MM-DDTHH:MM) → segundos Unix (para las apps que los piden). */
export function argFechaHora(args: Record<string, unknown>, nombre: string, zona: string, requerido = true): Date | null {
  const t = argTexto(args, nombre, { max: 20, requerido });
  if (!t) return null;
  return horaLocal(t, zona);
}
