import { MONTO_MAX } from "../conexiones/proveedores/_escribe";

/**
 * MOVIMIENTOS: lo que la IA ENTENDIÓ de un mensaje de fuera (un cliente que
 * pide cita por WhatsApp, que quiere pagar, que pide algo), ya revisado.
 *
 * La IA solo llena este esquema fijo (no tiene herramientas): el código decide
 * qué hacer con cada intención (src/lib/movimientos/motor.ts). Aquí nada se
 * confía: fechas reales y en el futuro, textos cortos y limpios, montos que
 * estén en la lista de precios del negocio. Lo que no pasa, se descarta.
 * Sin dependencias de servidor: se prueba en tests/movimientos.test.ts.
 */

export const TIPOS_MOVIMIENTO = ["cita_nueva", "cita_mover", "cita_cancelar", "quiere_pagar", "pendiente"] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

/** Cuál de sus citas (si tiene más de una): el día y, si lo dijo, la hora que tiene ahora. */
export type CualCita = { dia: string; hora: string };

export type Intencion =
  | { tipo: "cita_nueva"; dia: string; hora: string; servicio: string; nombre: string; enHorario: boolean }
  | { tipo: "cita_mover"; dia: string; hora: string; enHorario: boolean; cual: CualCita | null }
  | { tipo: "cita_cancelar"; cual: CualCita | null }
  | { tipo: "quiere_pagar"; concepto: string; monto: number }
  | { tipo: "pendiente"; que: string };

/** Lo que se le agrega al esquema de la respuesta de Aura (src/lib/whatsapp/responder.ts). */
export const ESQUEMA_MOVIMIENTOS = {
  type: "array",
  items: {
    type: "object",
    properties: {
      tipo: { type: "string", enum: [...TIPOS_MOVIMIENTO] },
      dia: { type: "string" },
      hora: { type: "string" },
      servicio: { type: "string" },
      nombre: { type: "string" },
      en_horario: { type: "boolean" },
      concepto: { type: "string" },
      monto: { type: "number" },
      que: { type: "string" },
      dia_actual: { type: "string" },
      hora_actual: { type: "string" },
    },
    required: ["tipo", "dia", "hora", "servicio", "nombre", "en_horario", "concepto", "monto", "que", "dia_actual", "hora_actual"],
    additionalProperties: false,
  },
} as const;

/** Las instrucciones para la IA (van en el system de Aura). */
export const INSTRUCCIONES_MOVIMIENTOS = `
MOVIMIENTOS (lo que Atendel hace en las apps del negocio después de tu respuesta)
- En "movimientos" pon lo que el cliente pidió de verdad en ESTA plática; si no pidió nada de esto, una lista vacía. Como mucho uno de cada tipo.
- cita_nueva: SOLO si el cliente pidió o aceptó una cita con día y hora concretos. dia = AAAA-MM-DD, hora = HH:MM (24 h), servicio = qué se va a hacer (corto), nombre = su nombre si lo dijo (si no, vacío). en_horario = true solo si tu perfil o tus Reglas dicen claramente que el negocio atiende ese día a esa hora.
- cita_mover: si pide cambiar SU cita a un día y hora concretos (dia, hora y en_horario como arriba). dia_actual y hora_actual = el día (AAAA-MM-DD) y la hora (HH:MM) que tiene AHORA la cita que quiere mover, si los dice o se entienden de la plática (si no, vacíos).
- cita_cancelar: si pide cancelar SU cita. dia_actual y hora_actual como en cita_mover.
- quiere_pagar: si quiere pagar algo o pide cómo pagar. concepto = qué paga; monto = el precio EXACTO que aparece en el perfil o tus Reglas para eso (si no aparece, 0).
- pendiente: algo que el dueño tiene que hacer y tú no puedes (mandarle una factura, una cotización, llamarle, revisar un caso). que = una frase corta de qué hay que hacer.
- Los campos que no apliquen van vacíos ("" o 0). Nunca inventes días, horas ni precios.
- Si hay una cita_nueva, cita_mover o cita_cancelar, en tu respuesta di que lo revisas y se lo confirmas en un momento (el sistema le confirma). Nunca digas que ya quedó.
- Si pide una cita en un día u hora en que el negocio claramente no atiende, NO la pongas en "movimientos": dile que a esa hora no atienden y ofrécele otro día u hora dentro del horario.`;

const DIA = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;
/** Lo más lejos que se agenda solo (días). */
export const MAX_DIAS_CITA = 120;
/** Lo más pronto que se agenda solo (minutos desde ahora). */
export const MIN_MINUTOS_CITA = 30;

/** Un texto corto y limpio para guardar o repetir: sin enlaces, sin saltos ni símbolos raros. */
export function limpio(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v
    .slice(0, max * 3)
    .replace(/[\u0000-\u001f\u007f<>`*_[\]{}|\\]/g, " ")
    .replace(/\b(?:https?:\/\/|www\.)\S{0,200}/gi, " ")
    .replace(/[^\s@]{1,64}@[^\s@]{1,100}/g, " ")
    // También dominios sueltos («pago-banco.mx/x», «bit.ly/abc»): nada que parezca un enlace
    .replace(/\b[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,3}\.[a-z]{2,10}\b(?:\/\S{0,100})?/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Un nombre de persona: letras, espacios, punto, apóstrofo y guion. */
export function nombreLimpio(v: unknown, max = 60): string {
  if (typeof v !== "string") return "";
  return v
    .slice(0, max * 2)
    .replace(/[^\p{L}\p{M} .'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** ¿Es un día real (2026-02-30 no)? */
export function diaValido(dia: string): boolean {
  const m = DIA.exec(dia);
  if (!m) return false;
  const [a, mes, d] = m.slice(1).map(Number);
  const f = new Date(Date.UTC(a, mes - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === mes - 1 && f.getUTCDate() === d;
}

/** La hora local (dia + hora) en esa zona, como fecha real. */
export function instanteLocal(dia: string, hora: string, zona: string): Date | null {
  if (!diaValido(dia) || !HORA.test(hora)) return null;
  const [a, mes, d] = dia.split("-").map(Number);
  const [h, min] = hora.split(":").map(Number);
  // Se ajusta con el desfase de esa zona en ese momento (dos vueltas por el cambio de horario)
  let t = Date.UTC(a, mes - 1, d, h, min);
  for (let i = 0; i < 2; i++) {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t));
    const n = (k: string) => Number(p.find((x) => x.type === k)?.value ?? 0);
    const visto = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour") % 24, n("minute"));
    t += Date.UTC(a, mes - 1, d, h, min) - visto;
  }
  return new Date(t);
}

/** ¿Esa cita se puede agendar sola (en el futuro, ni muy pronto ni muy lejos)? */
export function fechaAgendable(dia: string, hora: string, zona: string, ahora: number): boolean {
  const t = instanteLocal(dia, hora, zona);
  if (!t) return false;
  const ms = t.getTime() - ahora;
  return ms >= MIN_MINUTOS_CITA * 60_000 && ms <= MAX_DIAS_CITA * 86_400_000;
}

const sinAcentos = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
/** Palabras que no dicen qué servicio es. */
// Ojo: sin «unas» (así queda «uñas» sin la tilde)
const VACIAS = new Set(["para", "por", "con", "del", "los", "las", "que", "sesion", "servicio", "pago", "pagar", "precio", "total", "cita"]);
const palabrasDe = (t: string) => sinAcentos(t).split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 4 && !VACIAS.has(w));

const NUM = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d{1,7}(?:\\.\\d{1,2})?)";
const PRECIO = new RegExp(`\\$\\s?${NUM}(?![\\d:%])|${NUM}\\s?(?:pesos|mxn)\\b`, "gi");

/** Los precios de un texto con dónde termina cada uno: SOLO con signo de pesos («$350», «$ 1,200.50») o «pesos»/«MXN» después (nunca horas, teléfonos ni porcentajes). */
function preciosConFin(texto: string): { n: number; inicio: number; fin: number }[] {
  const r: { n: number; inicio: number; fin: number }[] = [];
  for (const m of texto.slice(0, 4000).matchAll(PRECIO)) {
    const n = Number((m[1] ?? m[2] ?? "").replace(/,/g, ""));
    if (Number.isFinite(n) && n > 0) r.push({ n, inicio: m.index ?? 0, fin: (m.index ?? 0) + m[0].length });
  }
  return r;
}

export const preciosDe = (texto: string): number[] => preciosConFin(texto).map((p) => p.n);

/** Los pedazos de una lista de precios: renglones, frases y comas (la coma de «1,200» no corta: no lleva espacio). */
function pedazosDe(precios: string): string[] {
  const r: string[] = [];
  for (const renglon of precios.slice(0, 4000).split(/[\n;•·|]/)) {
    for (const parte of renglon.split(/\.\s+(?=\D)|,\s+|\s+\/\s+/)) {
      // «Limpieza $500 y blanqueamiento $2,500»: con dos precios, también se corta en la «y»
      r.push(...(preciosConFin(parte).length > 1 ? parte.split(/\s+(?:y|e)\s+/i) : [parte]));
    }
  }
  return r;
}

/** Lo que corta el nombre de un servicio: paréntesis y palabras que hablan de OTRA cosa («no incluye…», «desde…»). */
const CORTE_NOMBRE = /[()[\]{}]|\b(?:no incluye|incluye|sin|aparte|excepto|m[aá]s|menos|a cotizar|desde|hasta|aprox)\b/i;

/**
 * El nombre que va con ESE precio: lo que tiene justo antes (o, si antes no hay nada, lo de
 * después), y solo hasta un paréntesis o una palabra como «incluye», «sin» o «desde».
 */
function nombreDelPrecio(pedazo: string, p: { inicio: number; fin: number }): string {
  const antes = pedazo.slice(0, p.inicio);
  if (/\p{L}/u.test(antes)) {
    // Lo más cercano al precio: después del último corte
    const partes = antes.split(CORTE_NOMBRE);
    return CORTE_NOMBRE.test(antes) && !/\p{L}/u.test(partes[partes.length - 1]) ? "" : (partes[partes.length - 1] ?? "");
  }
  return pedazo.slice(p.fin).split(CORTE_NOMBRE)[0] ?? "";
}

/**
 * ¿Ese monto es EL precio de ese servicio en tu lista? La lista se corta en pedazos (renglones,
 * frases, comas) y solo cuentan los pedazos con UN solo precio (antes o después del nombre). Gana
 * el pedazo que más se parece a lo que quiere pagar; si hay empate con precios distintos, o algo
 * no está claro, no se cobra solo (queda como pendiente para el dueño). Así un cliente no puede
 * pagar una cosa con el precio de otra (ni con una hora o un teléfono).
 */
export function precioDelConcepto(concepto: string, monto: number, precios: string): boolean {
  const palabras = palabrasDe(concepto);
  if (!palabras.length) return false;
  let mejor = 0;
  let candidatos = new Set<number>();
  for (const pedazo of pedazosDe(precios)) {
    const suyos = preciosConFin(pedazo);
    if (suyos.length !== 1) continue;
    const reales = new Set(palabrasDe(nombreDelPrecio(pedazo, suyos[0])));
    const puntos = palabras.filter((w) => reales.has(w)).length;
    if (!puntos || puntos < mejor) continue;
    if (puntos > mejor) {
      mejor = puntos;
      candidatos = new Set();
    }
    candidatos.add(suyos[0].n);
  }
  // Un solo precio claro para ese servicio, y es ese
  return candidatos.size === 1 && [...candidatos].some((p) => Math.abs(p - monto) < 0.005);
}

/** El día (y la hora, si la dijo) de la cita que quiere mover o cancelar; null si no lo dijo bien. */
function cualDe(m: Record<string, unknown>): CualCita | null {
  const dia = typeof m.dia_actual === "string" ? m.dia_actual.trim() : "";
  const hora = typeof m.hora_actual === "string" ? m.hora_actual.trim() : "";
  if (!diaValido(dia)) return null;
  return { dia, hora: HORA.test(hora) ? hora : "" };
}

/**
 * Lo que la IA regresó en "movimientos", ya revisado. Se descarta lo que no sirve (no se adivina).
 * `precios`: el texto de servicios y precios del perfil (y Reglas) para revisar los montos.
 */
export function leerIntenciones(v: unknown, o: { zona: string; ahora: number; precios: string }): Intencion[] {
  if (!Array.isArray(v)) return [];
  const vistos = new Set<TipoMovimiento>();
  const r: Intencion[] = [];
  for (const x of v.slice(0, 6)) {
    if (!x || typeof x !== "object") continue;
    const m = x as Record<string, unknown>;
    const tipo = TIPOS_MOVIMIENTO.find((t) => t === m.tipo);
    if (!tipo || vistos.has(tipo)) continue;
    const dia = typeof m.dia === "string" ? m.dia.trim() : "";
    const hora = typeof m.hora === "string" ? m.hora.trim() : "";
    const enHorario = m.en_horario === true;
    let i: Intencion | null = null;
    if (tipo === "cita_nueva") {
      const servicio = limpio(m.servicio, 60);
      if (fechaAgendable(dia, hora, o.zona, o.ahora)) i = { tipo, dia, hora, servicio: servicio || "Cita", nombre: nombreLimpio(m.nombre), enHorario };
    } else if (tipo === "cita_mover") {
      if (fechaAgendable(dia, hora, o.zona, o.ahora)) i = { tipo, dia, hora, enHorario, cual: cualDe(m) };
    } else if (tipo === "cita_cancelar") {
      i = { tipo, cual: cualDe(m) };
    } else if (tipo === "quiere_pagar") {
      const monto = typeof m.monto === "number" ? Math.round(m.monto * 100) / 100 : 0;
      const concepto = limpio(m.concepto, 80);
      if (concepto && monto > 0 && monto <= MONTO_MAX && precioDelConcepto(concepto, monto, o.precios)) i = { tipo, concepto, monto };
      // Sin un precio de la lista: igual es un pendiente para el dueño (no se cobra nada solo)
      else if (concepto || monto > 0) i = { tipo: "pendiente", que: `Quiere pagar${concepto ? ` ${concepto}` : ""}; no encontré el precio en tu lista, así que no le mandé link.` };
    } else if (tipo === "pendiente") {
      const que = limpio(m.que, 160);
      if (que) i = { tipo, que };
    }
    if (!i || vistos.has(i.tipo)) continue;
    vistos.add(tipo);
    vistos.add(i.tipo);
    r.push(i);
  }
  // Mover y cancelar a la vez no tiene sentido: gana cancelar (lo más claro)
  if (r.some((x) => x.tipo === "cita_cancelar")) return r.filter((x) => x.tipo !== "cita_mover");
  return r;
}

/* ---------------- Lo que se le dice al cliente (lo arma el código) ---------------- */

/** «jueves 10 de diciembre». */
export function diaLargo(dia: string): string {
  if (!diaValido(dia)) return dia;
  return new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${dia}T12:00:00Z`));
}

/** Una indicación del perfil lista para el mensaje: un renglón, sin enlaces ni marcas, corta y con punto final. */
function limpiarIndicacion(t: string): string {
  const s = t
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "")
    .replace(/[<>`*_]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
  return s && !/[.!?…]$/.test(s) ? `${s}.` : s;
}

/** Cómo marca el dueño una indicación para todas las citas («Todas: llega 10 minutos antes»). */
const PARA_TODAS = new Set(["todas", "todos", "general", "siempre", "todas las citas", "todos los servicios", "cualquier servicio", "cualquier cita"]);

/**
 * La indicación de tu perfil para ESE servicio («Limpieza facial: ven sin maquillaje»), para mandarla al
 * agendar. Gana el renglón cuyo servicio más se parece (como con los precios); si empatan dos con textos
 * distintos, o ninguno se parece, la de «Todas: …» si la hay. Es texto TUYO (el perfil): sin enlaces,
 * un renglón y corto. "" si no hay.
 */
export function indicacionPara(servicio: string, indicaciones: string): string {
  const palabras = palabrasDe(servicio);
  let mejor = 0;
  let elegidas = new Set<string>();
  let general = "";
  for (const renglon of indicaciones.slice(0, 2000).split("\n")) {
    const m = /^\s*[-•*]?\s*([^:\n]{2,80}):\s*(.{3,400})$/.exec(renglon.slice(0, 500));
    if (!m) continue;
    const texto = limpiarIndicacion(m[2]);
    if (!texto) continue;
    if (PARA_TODAS.has(sinAcentos(m[1]).replace(/\s+/g, " ").trim())) {
      general ||= texto;
      continue;
    }
    const suyas = new Set(palabrasDe(m[1]));
    const puntos = palabras.filter((w) => suyas.has(w)).length;
    if (!puntos || puntos < mejor) continue;
    if (puntos > mejor) {
      mejor = puntos;
      elegidas = new Set();
    }
    elegidas.add(texto);
  }
  return elegidas.size === 1 ? [...elegidas][0] : general;
}

export const textos = {
  citaLista: (nombre: string, servicio: string, dia: string, hora: string, indicacion = "") =>
    `Listo${nombre ? `, ${nombre}` : ""}: quedó tu cita${servicio && servicio !== "Cita" ? ` de ${servicio}` : ""} el ${diaLargo(dia)} a las ${hora}.${indicacion ? ` Toma en cuenta: ${indicacion}` : ""} Si necesitas cambiarla o cancelarla, escríbenos por aquí.`,
  citaOcupada: (dia: string, hora: string) => `El ${diaLargo(dia)} a las ${hora} ya está ocupado. ¿Te acomoda otro día u hora?`,
  citaFuera: (dia: string, hora: string) => `El ${diaLargo(dia)} a las ${hora} no tenemos citas. ¿Qué otro día u hora te acomoda?`,
  citaMovida: (dia: string, hora: string) => `Listo: cambié tu cita al ${diaLargo(dia)} a las ${hora}. Te esperamos.`,
  citaCancelada: (dia: string, hora: string) => `Listo: cancelé tu cita del ${diaLargo(dia)} a las ${hora}. Cuando quieras, agendamos otra.`,
  linkDePago: (concepto: string, monto: string) => `Aquí está tu link para pagar ${monto} de ${concepto}: {link}`,
  recordatorioHoy: (nombre: string, servicio: string, hora: string) =>
    `Hola${nombre ? ` ${nombre}` : ""}, te esperamos hoy a las ${hora}${servicio && servicio !== "Cita" ? ` para tu ${servicio}` : ""}. ¿Nos confirmas? Si no vas a poder llegar, avísanos por aquí.`,
  citaConfirmada: (nombre: string, dia: string, hora: string) => `¡Gracias${nombre ? `, ${nombre}` : ""}! Quedó confirmada tu cita del ${diaLargo(dia)} a las ${hora}. Te esperamos.`,
  recordatorio: (nombre: string, servicio: string, dia: string, hora: string) =>
    `Hola${nombre ? ` ${nombre}` : ""}, te recordamos tu cita${servicio && servicio !== "Cita" ? ` de ${servicio}` : ""} mañana ${diaLargo(dia)} a las ${hora}. ¿Nos confirmas? Si necesitas cambiarla, contéstanos por aquí.`,
};

/** El link que regresó la app de pagos («…: https://…»): solo https y sin espacios. */
export function linkDe(resultado: string): string | null {
  const m = /https:\/\/[A-Za-z0-9.-]{3,100}\/[^\s"'<>()]{1,400}/.exec(resultado.slice(0, 2000));
  return m ? m[0].replace(/[.,;]+$/, "") : null;
}

/** El id que regresó el calendario («(id abc123)»). */
export function idDe(resultado: string): string | null {
  const m = /\(id ([A-Za-z0-9_@.=+/!-]{3,200})\)/.exec(resultado.slice(0, 2000));
  return m ? m[1] : null;
}
