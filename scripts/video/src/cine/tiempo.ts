// Tiempos del video «cine»: todo va con el pulso de la música (Cat Walk, Arulo, Mixkit; 129.99 pulsos
// por minuto, rejilla medida con cine/analizar-musica.py, residuo ±9 ms). Un pulso = 13.85 cuadros.
// La canción va completa desde el inicio: su intro (pulsos 0–32) es la presentación, la subida
// (32–64) el chat, lo más fuerte (64–128) WhatsApp, el respiro (128–160) correo y clientes, la
// nueva subida (160–192) la Bandeja y la última caída (192–252) apps, decisiones, avisos y el cierre.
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
  caos: [0, 12],
  marca: [12, 20],
  equipo: [20, 32],
  pedir: [32, 42],
  grupo: [42, 64],
  foto: [64, 72],
  vision: [72, 80],
  cotiza: [80, 88],
  seguimiento: [88, 106],
  pase: [106, 122],
  agenda: [122, 128],
  correo: [128, 142],
  ficha: [142, 160],
  aprobar: [160, 170],
  plan: [170, 182],
  hecho: [182, 192],
  apps: [192, 204],
  autonomia: [204, 214],
  avisos: [214, 224],
  celular: [224, 236],
  cierre: [236, 252],
} as const;
export type Toma = keyof typeof TOMAS;
export const desde = (t: Toma) => (t === 'caos' ? 0 : bf(TOMAS[t][0]));
export const dur = (t: Toma) => bf(TOMAS[t][1]) - desde(t);
/** Pulso k contado desde el inicio de la toma t, en cuadros locales de esa toma. */
export const rel = (t: Toma, k: number) => bf(TOMAS[t][0] + k) - desde(t);
export const DURACION = bf(TOMAS.cierre[1]);
