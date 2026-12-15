import { sumarDias } from "@/lib/estadisticas";

/* Fechas de la Agenda (la real y la del ejemplo): un día es «AAAA-MM-DD», sin hora. */

export const enFecha = (dia: string) => new Date(`${dia}T12:00:00Z`);
export const formatoDiaLargo = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const formatoDiaCorto = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const formatoMes = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
export const formatoSemanaDia = new Intl.DateTimeFormat("es-MX", { weekday: "short", timeZone: "UTC" });
export const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const sinPunto = (t: string) => t.replace(".", "");
/** El lunes de la semana de ese día. */
export const lunesDe = (d: string) => sumarDias(d, -((enFecha(d).getUTCDay() + 6) % 7));
export const cuantas = (n: number) => (n === 1 ? "1 cita" : `${n} citas`);
