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

/** Un día (AAAA-MM-DD): el de la cita que se va a tocar, para revisarlo contra la cita real. */
export function argDia(args: Record<string, unknown>, nombre = "dia"): string {
  const t = argTexto(args, nombre, { max: 10, requerido: true });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) throw new ErrorArgs(`«${nombre}» tiene que ser un día como 2026-12-15.`);
  return t;
}

/** El día (AAAA-MM-DD) de una fecha en la zona del negocio. */
export function diaEnZona(fecha: string | undefined, zona: string): string {
  const d = new Date(fecha ?? "");
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/* ---------------- Facturas electrónicas (CFDI 4.0) ---------------- */

/** Lo que pide el SAT del cliente para facturarle, ya revisado. */
export type ReceptorCfdi = { rfc: string; razon: string; regimen: string; cp: string; uso: string; correo: string };
const REGIMENES = ["601", "603", "605", "606", "607", "608", "610", "611", "612", "614", "615", "616", "620", "621", "622", "623", "624", "625", "626"];
const USOS = ["G01", "G02", "G03", "I01", "I02", "I03", "I04", "I05", "I06", "I07", "I08", "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "S01", "CP01", "CN01"];
export const FORMAS_PAGO = ["01", "02", "03", "04", "05", "06", "08", "28", "29", "99"];

export function argReceptor(args: Record<string, unknown>): ReceptorCfdi {
  const rfc = argTexto(args, "rfc", { requerido: true, max: 13 }).toUpperCase();
  if (!/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfc)) throw new ErrorArgs(`«${rfc}» no parece un RFC.`);
  const razon = argTexto(args, "razon_social", { requerido: true, max: 254 }).toUpperCase();
  const regimen = argTexto(args, "regimen_fiscal", { requerido: true, max: 3 });
  if (!REGIMENES.includes(regimen)) throw new ErrorArgs("El régimen fiscal tiene que ser una clave del SAT (por ejemplo 612, 616 o 626).");
  const cp = argTexto(args, "codigo_postal", { requerido: true, max: 5 });
  if (!/^\d{5}$/.test(cp)) throw new ErrorArgs("El código postal tiene que tener 5 dígitos.");
  const uso = (argTexto(args, "uso_cfdi", { max: 4 }) || (rfc === "XAXX010101000" ? "S01" : "G03")).toUpperCase();
  if (!USOS.includes(uso)) throw new ErrorArgs("El uso del CFDI tiene que ser una clave del SAT (por ejemplo G03 o S01).");
  return { rfc, razon, regimen, cp, uso, correo: argCorreo(args) };
}

export function argFormaPago(args: Record<string, unknown>): string {
  const f = argTexto(args, "forma_pago", { max: 2 }) || "03";
  if (!FORMAS_PAGO.includes(f)) throw new ErrorArgs(`La forma de pago tiene que ser una clave del SAT (${FORMAS_PAGO.join(", ")}).`);
  return f;
}

/** Clave de producto o servicio del SAT (8 dígitos; por omisión 01010101, «no existe en el catálogo»). */
export function argClaveSat(args: Record<string, unknown>): string {
  const c = argTexto(args, "clave_sat", { max: 8 }) || "01010101";
  if (!/^\d{8}$/.test(c)) throw new ErrorArgs("La clave del SAT del producto tiene que tener 8 dígitos.");
  return c;
}

/** Esquema común de los datos del cliente para facturar. */
export const PROPS_RECEPTOR = {
  rfc: { type: "string", description: "RFC del cliente (XAXX010101000 para público en general)." },
  razon_social: { type: "string", description: "Nombre o razón social EXACTO como en su constancia fiscal." },
  regimen_fiscal: { type: "string", description: "Clave del régimen (por ejemplo 612, 616 o 626)." },
  codigo_postal: { type: "string", description: "Código postal de su constancia fiscal." },
  uso_cfdi: { type: "string", description: "Por omisión G03 (S01 para público en general)." },
  correo: { type: "string", description: "Correo del cliente para mandarle la factura (opcional)." },
  concepto: { type: "string" },
  monto: { type: "number", description: "Total CON IVA, en pesos." },
  clave_sat: { type: "string", description: "Clave del producto o servicio del SAT (opcional)." },
  forma_pago: { type: "string", description: "01 efectivo, 03 transferencia (por omisión), 04 tarjeta de crédito, 28 de débito, 99 por definir." },
};
