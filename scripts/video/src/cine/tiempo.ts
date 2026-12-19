// Tiempos del video «cine»: todo va con el pulso de la música (Cat Walk, Arulo, Mixkit; 129.99 pulsos
// por minuto, rejilla medida con cine/analizar-musica.py, residuo ±9 ms). Un pulso = 13.85 cuadros.
// La canción va completa desde el inicio: su intro (pulsos 0–32) es la presentación, la subida
// (32–64) el chat, lo más fuerte (64–128) WhatsApp, el respiro (128–160) correo y clientes, la
// nueva subida (160–192) la Bandeja y la última caída (192–252) apps, decisiones, avisos y el cierre.
import VOZ from './voz.json';

export const FPS = 30;
export const PULSO_S = 0.46156;
export const T0_S = 0.2469;
export const PULSO = FPS * PULSO_S;
/** Cuadro del video donde cae el pulso n de la canción. */
export const bf = (n: number) => Math.round((T0_S + n * PULSO_S) * FPS);
/** La canción empieza con el video. */
export const MUSICA_DESDE = 0;

/** La única tabla de tiempos (en pulsos): de aquí salen las escenas, los sonidos y los títulos. */
export const TOMAS = {
  marca: [0, 22],
  cotiza: [22, 30],
  seguimiento: [30, 48],
  pase: [48, 64],
  pedir: [64, 75],
  r_agenda: [75, 81],
  r_clientes: [81, 87],
  r_bandeja: [87, 101],
  r_negocio: [101, 111],
  apps: [111, 123],
  correo: [123, 137],
  avisos: [137, 147],
  rutinas: [147, 153],
  celular: [153, 165],
  cierre: [165, 181],
} as const;
export type Toma = keyof typeof TOMAS;
/** El orden del video (19 dic): qué es, WhatsApp, el recorrido del panel y lo de todos los días. */
export const ORDEN = Object.keys(TOMAS) as Toma[];

// ---- Versión calmada con voz (19 dic, «olvidaste la voz, y hazlo más calmado»): cada escena dura
// lo que su frase de voz más un respiro, y nunca menos de 1.3 veces su diseño; lo de adentro se
// estira igual (Ritmo en piezas/base.tsx), así que todo se mueve más despacio y nada se corta.
/** Inicio y duración de la toma en el diseño original (cuadros, con la música marcando los pulsos). */
export const desdeDiseno = (t: Toma) => (TOMAS[t][0] === 0 ? 0 : bf(TOMAS[t][0]));
export const durDiseno = (t: Toma) => bf(TOMAS[t][1]) - desdeDiseno(t);
/** Pulso k contado desde el inicio de la toma t, en cuadros del diseño (dentro de la toma). */
export const rel = (t: Toma, k: number) => bf(TOMAS[t][0] + k) - desdeDiseno(t);
export const LENTO = 1.0; // 19 dic: «no lo hagas tan tan calmado»
/** La voz entra poco después del corte y le sigue medio segundo de aire. */
export const VOZ_ENTRA = 8;
const AIRE = 14;
export const dur = (t: Toma) => Math.max(Math.round(durDiseno(t) * LENTO), Math.ceil(((VOZ as Record<string, number>)[t] ?? 0) * FPS) + VOZ_ENTRA + AIRE);
/** Cuántos cuadros reales dura cada cuadro del diseño en la toma t. */
export const factor = (t: Toma) => dur(t) / durDiseno(t);
export const desde = (t: Toma) => {
  let a = 0;
  for (const x of ORDEN) {
    if (x === t) return a;
    a += dur(x);
  }
  return a;
};
export const DURACION = desde('cierre') + dur('cierre');
/** De un cuadro del diseño (en todo el video) al cuadro real; null si esa escena ya no va. */
export const aReal = (f: number): number | null => {
  for (const t of ORDEN) {
    const a = desdeDiseno(t);
    if (f >= a && (f < a + durDiseno(t) || t === 'cierre')) return Math.round(desde(t) + (f - a) * factor(t));
  }
  return null;
};
