/**
 * QUÉ DÍA Y HORA ES, para la IA: sin esto adivina las fechas («mañana», «el jueves»). Va junto al
 * mensaje (no en las instrucciones fijas, que se guardan en caché).
 */
export function ahoraEn(zona: string, momento = new Date()): string {
  const dia = new Intl.DateTimeFormat("es-MX", { timeZone: zona, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(momento);
  return `AHORA: ${dia} (hora del negocio, ${zona}). Cuenta desde aquí «hoy», «mañana», «el jueves» (el próximo que viene) o «la otra semana».`;
}
