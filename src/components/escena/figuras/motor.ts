import { REPOSO_VIDEO } from "./escenas";
import { azar, cerebro, cerebroDeMalla, foco, globo, leerCerebro, marca, mezcla, PALETA, PALETA_CEREBRO, rellenarForma, suave, type Color, type Forma } from "./formas";

/**
 * El motor del fondo del inicio (técnica de la versión 7): miles de
 * triangulitos (tetraedros de alambre) dibujados como puntos en WebGL. Cada
 * uno es un resorte que persigue su lugar en la figura de la escena; la
 * posición en la historia (0 = portada … 7 = cierre) decide esos lugares, así
 * que los cambios van atados al scroll: si la persona deja de bajar a la
 * mitad, la figura se queda a la mitad (como en el video).
 *
 * Medidas: todo está pensado para la pantalla del video (1212 × 750) y se
 * escala al tamaño real. Los números salen de diseno/capturas/dala/MEDIDAS.md.
 */

/* ---------------------------------------------------------------------- */
/* Shaders                                                                 */
/* ---------------------------------------------------------------------- */

const VERT = `
attribute vec2 aPos; attribute float aTam; attribute vec4 aCol; attribute vec3 aRot; attribute vec3 aExtra; attribute float aSem;
uniform vec2 uRes; uniform float uDpr; uniform float uMargen;
varying vec4 vCol; varying vec4 vA; varying vec4 vB; varying vec4 vZ; varying float vTam; varying float vEsc; varying vec3 vExtra; varying float vRoto; varying float vArena;
float azar(float k) { return fract(sin(aSem * 91.7 + k * 17.31) * 43758.5453); }
void main() {
  gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0);
  // El punto es más grande que el triangulito: deja lugar al halo y al desenfoque
  float esc = uMargen * (1.0 + aExtra.x * 0.7);
  gl_PointSize = max(aTam * uDpr * esc, 1.0);
  vTam = max(aTam * uDpr, 1.0);
  vEsc = esc;
  vCol = aCol;
  vExtra = aExtra;
  // Astilla: en el polvo cada fragmento es irregular (cada vértice a otra distancia, estirado y
  // aplanado, como vidrio roto); en la figura casi regular, para que la forma se lea
  float roto = smoothstep(0.3, 0.8, aExtra.z);
  vRoto = roto;
  // Arena: en el polvo, los rombos y un tercio de los triangulitos son granitos (un punto chico)
  vArena = (aExtra.y > 0.5 || azar(12.0) < 0.35) ? step(0.5, roto) : 0.0;
  if (vArena > 0.5) {
    // (granitos finos: nunca más de ~3.5 px)
    gl_PointSize = clamp(aTam * uDpr * 0.45, 1.5, 3.5 * uDpr);
    vZ = vec4(0.0);
    vA = vec4(0.0);
    vB = vec4(0.0);
    return;
  }
  vec4 kv = (1.0 + roto * (vec4(azar(1.0), azar(2.0), azar(3.0), azar(4.0)) - 0.5) * 0.6) * (1.0 - 0.08 * roto);
  if (aExtra.y > 0.5) {
    // Rombo: un cuadrado girado, apenas aplastado por la perspectiva (en el polvo, un cuarteado irregular)
    float c = cos(aRot.z), s = sin(aRot.z);
    float k = 0.55 + 0.45 * abs(cos(aRot.x));
    vec2 e1 = vec2(c, s) * 0.8;
    vec2 e2 = vec2(-s, c) * 0.8 * k;
    // (en el polvo, cada esquina a otra distancia: un pedazo cuarteado, no un cuadrito)
    vec4 kq = (1.0 + roto * (vec4(azar(8.0), azar(9.0), azar(10.0), azar(11.0)) - 0.5) * 1.1) * (1.0 - 0.1 * roto);
    vA = vec4(e1.x * kq.x, -e1.y * kq.x, e2.x * kq.y, -e2.y * kq.y);
    vB = vec4(-e1.x * kq.z, e1.y * kq.z, -e2.x * kq.w, e2.y * kq.w);
    vZ = vec4(0.0);
    return;
  }
  float cx = cos(aRot.x), sx = sin(aRot.x);
  float cy = cos(aRot.y), sy = sin(aRot.y);
  float cz = cos(aRot.z), sz = sin(aRot.z);
  mat3 R = mat3(
    cz * cy, sz * cy, -sy,
    cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx,
    cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx);
  vec3 S = vec3(1.0 + roto * (azar(5.0) - 0.5) * 0.4, 1.0 + roto * (azar(6.0) - 0.4) * 0.3, 1.0 - roto * 0.45 * azar(7.0));
  vec3 v0 = R * (vec3(0.0, 0.0, 1.0) * S * kv.x);
  vec3 v1 = R * (vec3(0.0, 0.943, -0.333) * S * kv.y);
  vec3 v2 = R * (vec3(-0.816, -0.471, -0.333) * S * kv.z);
  vec3 v3 = R * (vec3(0.816, -0.471, -0.333) * S * kv.w);
  vA = vec4(v0.x, -v0.y, v1.x, -v1.y);
  vB = vec4(v2.x, -v2.y, v3.x, -v3.y);
  vZ = vec4(v0.z, v1.z, v2.z, v3.z);
}`;

/*
 * Cada partícula: un tetraedro de alambre (visto de frente es un triángulo hueco:
 * las aristas que van al centro se apagan con `interior`) o un rombo. Lleva un
 * halo suave (mezcla aditiva, sin bloom de pantalla) y, si está fuera de foco,
 * se ve más ancha, más tenue y doble.
 */
const FRAG = `
precision mediump float;
varying vec4 vCol; varying vec4 vA; varying vec4 vB; varying vec4 vZ; varying float vTam; varying float vEsc; varying vec3 vExtra; varying float vRoto; varying float vArena;
uniform float uTrazo; uniform float uClaro; uniform float uHalo; uniform float uHaloFig; uniform float uRelleno;
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
// 1 si p cae dentro del triángulo abc
float dentro(vec2 p, vec2 a, vec2 b, vec2 c) {
  float d1 = (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
  float d2 = (p.x - c.x) * (b.y - c.y) - (b.x - c.x) * (p.y - c.y);
  float d3 = (p.x - a.x) * (c.y - a.y) - (c.x - a.x) * (p.y - a.y);
  float mn = min(min(d1, d2), d3);
  float mx = max(max(d1, d2), d3);
  return (mn >= 0.0 || mx <= 0.0) ? 1.0 : 0.0;
}
// En el polvo, el triangulito relleno (plano, como una astilla chiquita)
float relleno(vec2 p) {
  return 0.6 * dentro(p, vA.zw, vB.xy, vB.zw);
}
// x: cobertura de las líneas, y: distancia a la línea más cercana
vec2 forma(vec2 p, float w, float suav) {
  vec2 a0 = vA.xy, a1 = vA.zw, a2 = vB.xy, a3 = vB.zw;
  if (vExtra.y > 0.5) {
    float d = min(min(seg(p, a0, a1), seg(p, a1, a2)), min(seg(p, a2, a3), seg(p, a3, a0)));
    return vec2(1.0 - smoothstep(w - suav, w + suav, d), d);
  }
  float dB = min(min(seg(p, a1, a2), seg(p, a2, a3)), seg(p, a3, a1));
  float dI = min(min(seg(p, a0, a1), seg(p, a0, a2)), seg(p, a0, a3));
  float luzB = mix(0.45, 1.0, clamp((vZ.y + vZ.z + vZ.w) * 0.17 + 0.5, 0.0, 1.0));
  float cB = (1.0 - smoothstep(w - suav, w + suav, dB)) * luzB;
  // Aristas que van a la punta: en la figura según «interior»; en el polvo, nada (triangulito plano)
  float interior = vExtra.z * (1.0 - vRoto);
  float cI = (1.0 - smoothstep(w - suav, w + suav, dI)) * interior;
  return vec2(max(cB, cI), min(dB, mix(9.0, dI, step(0.05, interior))));
}
void main() {
  vec3 col = vCol.rgb;
  float blanco = smoothstep(0.62, 0.9, min(min(col.r, col.g), col.b));
  col = mix(col, mix(col * 0.72, vec3(0.36, 0.30, 0.52), blanco), uClaro);
  // Arena: un granito redondo, con un poco de brillo
  if (vArena > 0.5) {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float g = (1.0 - smoothstep(0.45, 0.95, d)) * vCol.a * 0.9;
    if (g < 0.004) discard;
    gl_FragColor = vec4(col * g, g);
    return;
  }
  float blur = vExtra.x;
  vec2 p = (gl_PointCoord * 2.0 - 1.0) * vEsc / 0.94;
  float px = 2.0 / (vTam * 0.94);
  float w = uTrazo * px * (1.0 + 1.3 * blur);
  float suav = px * (0.75 + 2.6 * blur);
  vec2 f = forma(p, w, suav);
  float a = f.x;
  // Fuera de foco: doble, como una estela
  if (blur > 0.2) {
    vec2 g = forma(p - vec2(0.3, 0.12) * blur, w, suav);
    a = max(a, g.x * 0.65);
  }
  // Halo suave alrededor de las líneas
  float r = 0.22 + 0.3 * blur;
  // (en la figura del cerebro el halo es mínimo: la guía pide contorno nítido de 1-2 px)
  float enFig = 1.0 - smoothstep(0.3, 0.6, vExtra.z);
  float halo = uHalo * mix(1.0, uHaloFig, enFig) * exp(-(f.y * f.y) / (r * r));
  a = a + halo * (1.0 - a);
  // El triangulito relleno (solo en el polvo; en la figura queda el contorno nítido)
  if (vRoto > 0.01) a = a + uRelleno * vRoto * relleno(p) * (1.0 - a);
  a *= vCol.a / (1.0 + 0.45 * blur);
  if (a < 0.004) discard;
  // (modo claro: arriba, los colores más hondos y lo blanco en gris violáceo)
  gl_FragColor = vec4(col * a, a);
}`;

/*
 * Resplandor: cada partícula de la figura deja además una mancha de luz muy
 * tenue y ancha (mezcla aditiva). Donde hay muchas, el interior de la figura se
 * ve con el brillo suave del video (medido: el fondo dentro del cerebro vale
 * ~32 de 255; fuera, ~2). No es un bloom de pantalla: va partícula por partícula.
 */
const VERT_RESPLANDOR = `
attribute vec2 aPos; attribute float aTam; attribute vec4 aCol; attribute vec3 aExtra;
uniform vec2 uRes; uniform float uDpr; uniform float uAncho;
varying vec4 vCol;
void main() {
  gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0);
  // Solo las partículas de la figura (en el polvo, aExtra.z es alto)
  float enFigura = 1.0 - smoothstep(0.3, 0.6, aExtra.z);
  gl_PointSize = aCol.a > 0.01 && enFigura > 0.01 ? aTam * uDpr * uAncho : 0.0;
  vCol = vec4(aCol.rgb, aCol.a * enFigura);
}`;
const FRAG_RESPLANDOR = `
precision mediump float;
varying vec4 vCol;
uniform float uFuerza;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float a = exp(-dot(p, p) * 3.2) * uFuerza * vCol.a;
  if (a < 0.002) discard;
  gl_FragColor = vec4(vCol.rgb * a, a);
}`;

/* ---------------------------------------------------------------------- */
/* Colocación de una figura en 3D                                          */
/* ---------------------------------------------------------------------- */

export type Colocacion = {
  /** Centro en px del video (1212 × 750). */
  cx: number;
  cy: number;
  /** px del video por unidad de la figura. */
  escala: number;
  /** Giros en grados: hacia los lados (eje vertical), hacia adelante y en el plano de la pantalla. */
  yaw: number;
  pitch: number;
  roll: number;
  /** Ancho de un triangulito en px del video. */
  tam: number;
  /** En pantallas verticales: el centro (y, en px del video). Si no se da, abajo (540), sin tapar el texto. */
  vy?: number;
};
type Llave = [number, Colocacion];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const G = Math.PI / 180;
const C = (cx: number, cy: number, escala: number, yaw: number, pitch: number, roll: number, tam: number): Colocacion => ({ cx, cy, escala, yaw, pitch, roll, tam });

/** Interpola entre colocaciones clave con una curva sin quiebres (Catmull-Rom). */
export function entre(llaves: Llave[], p: number): Colocacion {
  if (p <= llaves[0][0]) return llaves[0][1];
  for (let i = 0; i < llaves.length - 1; i++) {
    const [p0, a] = llaves[i];
    const [p1, b] = llaves[i + 1];
    if (p <= p1) {
      const t = (p - p0) / (p1 - p0);
      const a0 = llaves[Math.max(0, i - 1)][1];
      const b1 = llaves[Math.min(llaves.length - 1, i + 2)][1];
      const cr = (k: Exclude<keyof Colocacion, "vy">) => {
        const v0 = a0[k];
        const v1 = a[k];
        const v2 = b[k];
        const v3 = b1[k];
        const t2 = t * t;
        const t3 = t2 * t;
        return 0.5 * (2 * v1 + (-v0 + v2) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 + (-v0 + 3 * v1 - 3 * v2 + v3) * t3);
      };
      return { cx: cr("cx"), cy: cr("cy"), escala: cr("escala"), yaw: cr("yaw"), pitch: cr("pitch"), roll: cr("roll"), tam: cr("tam") };
    }
  }
  return llaves[llaves.length - 1][1];
}
function entre2(a: Colocacion, b: Colocacion, t: number): Colocacion {
  return { cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), escala: lerp(a.escala, b.escala, t), yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), roll: lerp(a.roll, b.roll, t), tam: lerp(a.tam, b.tam, t) };
}

/* ---------------------------------------------------------------------- */
/* El guion (medido en el video)                                           */
/* ---------------------------------------------------------------------- */

/**
 * Cerebro de la portada → decisiones (p = avance del tramo 0 → 1, con el scroll del texto).
 * Hasta p = 0.48 son las poses medidas en el video (giro, escala y lugar del cerebro, cada
 * 0.1 s de 1.0 a 2.8 s), suavizadas; de ahí al reposo, las estimadas. La figura va adelante
 * del texto: a los 2.0 s ya giró 18° cuando el texto apenas bajó 12 px.
 */
export const CEREBRO_A: Llave[] = [
  // Poses reajustadas al cerebro nuevo: en 1.0, 2.2, 2.8 y 4.5 s igualan la silueta del video (IoU 0.95-0.97, scripts/figuras/ajustar.py)
  [0.0, C(832.8, 399.9, 354.2, -112.7, -13.2, 6.1, 5.5)],
  [0.01, C(808.1, 396.8, 351.2, -99.2, -11.3, 6.1, 5.5)],
  [0.028, C(786.2, 393.3, 355.8, -72.2, -8.3, 6.1, 5.5)],
  [0.062, C(760.7, 389.7, 364.8, -33.8, -2.3, 6.1, 5.5)],
  [0.108, C(722.7, 389.5, 367.1, -30.7, -2.9, 5.5, 5.6)],
  [0.165, C(671.1, 391.6, 372.9, -29.4, -3.2, 4.9, 5.6)],
  [0.232, C(618.7, 394.8, 380.7, -27.8, -3.3, 4.1, 5.7)],
  [0.31, C(566.2, 393.2, 389.5, -23.6, -1.2, 3.1, 5.7)],
  [0.391, C(510.9, 391.7, 396.3, -19.7, 0.9, 2.1, 5.8)],
  [0.477, C(447.4, 391.3, 403.4, -15.6, 3.2, 1.1, 6)],
  [0.65, C(353.6, 391.9, 422.8, 3.6, 4.7, -1.3, 6)],
  [0.82, C(308.2, 390.6, 435.1, 21.2, 7.3, -3.6, 6.3)],
  [1.0, C(312.8, 392, 439, 37.5, 8.8, -6, 6.4)],
];
/**
 * Las mismas poses de CEREBRO_A, repartidas según cuánto cambia la figura de una a otra (lugar,
 * tamaño y giro): así va a velocidad pareja, sin el giro brusco del principio ni cambios de
 * ritmo entre una pose y la siguiente. Solo con `suave` (el inicio, «/»).
 */
const CEREBRO_A_PAREJO: Llave[] = (() => {
  const d = (a: Colocacion, b: Colocacion) =>
    Math.hypot((b.cx - a.cx) / 500, (b.cy - a.cy) / 500, (b.escala - a.escala) / 150, (b.yaw - a.yaw) / 120, (b.pitch - a.pitch) / 120, (b.roll - a.roll) / 120);
  const acum = [0];
  for (let i = 1; i < CEREBRO_A.length; i++) acum.push(acum[i - 1] + d(CEREBRO_A[i - 1][1], CEREBRO_A[i][1]));
  const total = acum[acum.length - 1] || 1;
  return CEREBRO_A.map(([, c], i): Llave => [acum[i] / total, c]);
})();
/** Entra y sale despacio (para el paso de la portada a decisiones con `suave`). */
const enSeno = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));
/**
 * Cerebro de decisiones → se deshace en el caos (p del tramo 1 → 2). Medido en el video:
 * a los 8.2 s (p 0.22) sigue a la izquierda (centro x ≈ 400) y apenas crece; a los 8.6 s
 * (p 0.7) es una cúpula al centro (x ≈ 545) que se deshace de abajo hacia arriba.
 */
export const CEREBRO_B: Llave[] = [
  [0.0, C(312.8, 392, 439, 37.5, 8.8, -6, 6.44)],
  [0.25, C(412.9, 397.7, 454, 54.4, 17.9, -2.7, 6.56)],
  [0.45, C(500, 425, 481.7, 66, 30, 0, 6.67)],
  [0.7, C(550, 470, 513.1, 76, 44, 0, 6.79)],
  [1.0, C(570, 530, 529.9, 82, 52, 0, 6.91)],
];
export const FOCO: Colocacion = C(285, 297, 221, -16, 6, 29, 5.2);
export const FOCO_SALE: Colocacion = C(640, 330, 215, 10, 6, 20, 5.2);
/** Globo: círculo ajustado al borde del video (centro 857, 488; radio ~372) y giro que iguala los continentes. */
export const GLOBO: Colocacion = C(857, 488, 368, -23, 0, -9, 9.2);
export const GLOBO_SUBE: Colocacion = C(830, 300, 380, -20, 0, -9, 9.2);
/**
 * En el celular, el centro de la marca del cierre (y, en px del video): detrás del texto del cierre.
 * En el inicio espera más abajo (~62 % del alto), donde llega el texto, y sube con él (`subida`).
 */
const MARCA_VY = 338;
const MARCA_VY_INICIO = 465;

/** La marca de Atendel del cierre: en la caja y el lugar de la marca del video (centro 548, 335). */
export const MARCA: Colocacion = C(548, 340, 265, -32, 14, -8, 4.6);

/** Qué tanto brilla cada figura (medido: el pico de un triangulito del cerebro es ~122 de 255). */
/**
 * Cuánto copia cada partícula la velocidad de su lugar (1 = sin retraso): cuando la figura
 * solo se mueve o gira, va pegada al scroll; en los cambios, el resorte da la llegada suave.
 */
const SEGUIR = 0.97;

const LUZ = { cerebro: 0.98, foco: 0.42, globo: 0.5, marca: 0.5 };
/** Intensidad del halo de cada triangulito (medido: el video tiene un resplandor entre partículas). */
const HALO = 0.13;
/** Fuerza del resplandor ancho de la figura (el brillo suave del interior). */
const RESPLANDOR = 0.045;

/** Figuras con volumen: cuánto se ve lo de atrás (a través) y cuánto cambia con la profundidad. */
type Volumen = { atras: number; prof: number; radio: number; dofIzq?: number; nitido?: boolean };

/**
 * El cerebro, como en el video (medido en diseno/capturas/dala/figuras-a/NOTA.md):
 * - el color va por ángulo de vista: de frente, blanco y lavanda; a medio ángulo, manchas
 *   de color; de canto (el borde), ámbar. Lo de frente NO se apaga;
 * - la cara de atrás se ve a través (dos capas);
 * - el tamaño va por cercanía: lo de cerca 1.6×, lo de lejos 0.7×, y lo más cercano
 *   (~10 %) sale doble y borroso, fuera de foco.
 */
const CEREBRO = {
  /** Cuánto se ve la cara de atrás (0.35 a 0.45). */
  atras: 0.4,
  /** Coseno del ángulo de vista donde acaba el ámbar del borde y donde empieza el blanco de frente. */
  ambar: [0.32, 0.58] as const,
  blanco: [0.44, 0.66] as const,
  /** Cuánto baja el brillo de cada triangulito en el borde (ahí se enciman muchos y la suma se quemaría). */
  borde: 0.55,
  /** Cuánto se apagan los surcos vistos de frente. */
  surco: 0.62,
  /** Ancho del triangulito (px del video por unidad de `tam` de la colocación) y sus extremos por cercanía. */
  tam: 0.86,
  /** Brillo general de cada triangulito (el dueño: "se ve muy brilloso"). */
  brillo: 0.86,
  lejos: 0.7,
  cerca: 1.6,
  /** Desde qué cercanía (0 a 1) se desenfoca, y cuánto. */
  foco: [0.86, 1.0] as const,
  desenfoque: 0.55,
  /** Armado al cargar: duración de cada partícula y escalonado (s). En total, ~1.2 s. */
  armado: 0.62,
  escalon: 0.5,
  /** Reposo: giro (rad), cabeceo (rad), respiración (fracción) y temblor (px del video). */
  giro: 0.052,
  cabeceo: 0.017,
  respira: 0.012,
  temblor: 0.45,
  /** Parallax con el cursor: giro y cabeceo máximos (rad) y corrimiento (px del video). */
  cursor: [0.045, 0.03, 7] as const,
  /** Seguimiento del scroll (s): la figura alcanza al scroll en ~0.5 s, como un scrub. */
  scrub: 0.17,
};
/** Curva de salida (ease-out cúbica): arranca rápido y llega suave, sin rebote. */
const salida = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
/** El vidrio del foco es transparente: lo de atrás se ve más que en el cerebro. */
const VOL_FOCO: Volumen = { atras: 0.5, prof: 0.8, radio: 1 };

/**
 * El inicio («/», con `suave`): los colores de siempre (dorado, violeta, turquesa), solo un poco
 * más suaves. El ámbar del borde se lleva apenas hacia lavanda, las manchas y el polvo un poco
 * menos saturados, un poco menos de brillo y los tetraedros grandes con menos resplandor.
 * (Una prueba más apagada, en arena y lavanda, se veía triste.)
 */
const SUAVE = {
  borde: mezcla(PALETA_CEREBRO.ambar, PALETA_CEREBRO.lavanda, 0.22),
  /** Cuánto se llevan hacia lavanda las manchas del cerebro, el polvo de alrededor y el demás polvo. */
  manchas: 0.12,
  aura: 0.2,
  polvo: 0.15,
  /** Brillo general del cerebro (en lugar de CEREBRO.brillo, 0.86) y del polvo. */
  brillo: 0.78,
  brilloPolvo: 0.9,
  /** Brillo de más en la banda de abajo del cerebro (0.3 normalmente). */
  banda: 0.15,
  /** Tetraedros grandes: colores, cuánto se ven y su resplandor. */
  tetras: { "#ffb829": "#f1bc5b", "#8052ff": "#916ef8" } as Record<string, string>,
  tetrasAlfa: 0.8,
  tetrasResplandor: 4,
};
/** El color c (en c[o..o+2]) llevado hacia lavanda en k (0 a 1). */
const haciaLavanda = (c: ArrayLike<number>, o: number, k: number): Color => {
  const L = PALETA_CEREBRO.lavanda;
  return [c[o] + (L[0] - c[o]) * k, c[o + 1] + (L[1] - c[o + 1]) * k, c[o + 2] + (L[2] - c[o + 2]) * k];
};

/* ---------------------------------------------------------------------- */
/* Polvo (en fracciones de la pantalla)                                    */
/* ---------------------------------------------------------------------- */

type Campo = "suelto" | "aura" | "caos" | "junto" | "equipo" | "planes" | "centro" | "repartido";

/** Dónde cae el polvo de cada partícula y si se ve, según el reparto. */
function campo(c: Campo, hx: number, hy: number, vis: number): [number, number, number] {
  switch (c) {
    case "repartido":
      // Ralo y parejo en toda la pantalla, sin juntarse en ningún lado (Tu equipo, en el inicio)
      return [hx, hy, vis < 0.026 ? 1 : 0];
    case "suelto":
      return [hx, hy, vis < 0.018 ? 1 : 0];
    case "aura":
      // Las partículas sueltas alrededor del cerebro: en los mismos lugares que el polvo suelto, pero más
      return [hx, hy, vis < 0.045 ? 1 : 0];
    case "caos":
      return [hx * 1.04 - 0.02, hy * 1.04 - 0.02, vis < 0.085 ? 1 : 0];
    case "junto": {
      // Nube recargada a la izquierda y al centro (centro de masa ≈ 39 %, 47 %), con polvo ralo hasta la orilla derecha
      const dx = hx * 2 - 1;
      const dy = hy * 2 - 1;
      const r = Math.max(Math.abs(dx), Math.abs(dy));
      // (difusa, sin un punto brillante en medio: en el video la nube se ve pareja)
      const k = r > 0 ? Math.pow(r, 1.35) / r : 0;
      const dens = 0.05 + 0.11 * (1 - r) ** 1.2;
      return [0.33 + dx * k * 0.6, 0.45 + dy * k * 0.55, vis < dens ? 1 : 0];
    }
    case "equipo": {
      // Recargado arriba (y 8-35 %) y ralo en lo demás
      const arriba = hy < 0.8;
      const y = arriba ? 0.07 + 0.3 * Math.pow(hy / 0.8, 1.3) : 0.35 + ((hy - 0.8) / 0.2) * 0.65;
      return [hx, y, vis < (arriba ? 0.06 : 0.012) ? 1 : 0];
    }
    case "planes": {
      const x = Math.pow(hx, 1.25);
      const y = Math.pow(hy, 1.15);
      return [x, y, vis < 0.012 + 0.03 * (1 - x) * (1 - y) ? 1 : 0];
    }
    case "centro": {
      // Nube redonda al centro (como el polvo del video a los 15.0 s), más densa en medio
      const dx = hx * 2 - 1;
      const dy = hy * 2 - 1;
      const r = Math.max(Math.abs(dx), Math.abs(dy));
      const a = Math.atan2(dy, dx);
      const rr = Math.pow(r, 1.15);
      return [0.47 + Math.cos(a) * rr * 0.3, 0.45 + Math.sin(a) * rr * 0.4, vis < 0.04 + 0.08 * (1 - r) ? 1 : 0];
    }
  }
}

/* ---------------------------------------------------------------------- */
/* El motor                                                                */
/* ---------------------------------------------------------------------- */

type Objetivo = { x: Float32Array; y: Float32Array; r: Float32Array; g: Float32Array; b: Float32Array; a: Float32Array; t: Float32Array; m: Float32Array; d: Float32Array };
/** Proyección: lugar en pantalla, perspectiva, normal vista desde la cámara (x a la derecha, y arriba, z hacia ti) y profundidad. */
type Proy = { x: Float32Array; y: Float32Array; f: Float32Array; nz: Float32Array; fr: Float32Array; nx: Float32Array; ny: Float32Array; z: Float32Array };

/** Tetraedro grande: lugar en la pantalla del video cuando el scroll del video vale `ancla`; k = paralaje. */
type TetraGrande = { x: number; y: number; ancla: number; k: number; tam: number; color: string; alfa: number; g0: number[]; gv: number[] };

/** Scroll del video para una posición de la historia (para el paralaje de los tetraedros grandes). */
function scrollVideo(P: number) {
  const r = REPOSO_VIDEO;
  const i = Math.min(r.length - 2, Math.max(0, Math.floor(P)));
  return lerp(r[i], r[i + 1], clamp01(P - i));
}

export class MotorFiguras {
  /** Partículas en total. Las primeras `nComun` las usan todas las figuras y el polvo; las demás, solo el cerebro. */
  readonly N: number;
  readonly nComun: number;
  private gl: WebGLRenderingContext;
  private ctx2: CanvasRenderingContext2D;
  private prog: WebGLProgram;
  private progR: WebGLProgram | null = null;
  private AR: Record<string, number> = {};
  private UR: Record<string, WebGLUniformLocation | null> = {};
  private buf: WebGLBuffer;
  private datos: Float32Array;
  private A: Record<string, number>;
  private U: Record<string, WebGLUniformLocation | null>;
  private w = 1212;
  private h = 750;
  private dpr = 1;
  claro = false;
  /**
   * Cuánto sube la figura (px de pantalla): al final del inicio, cuando aparece el pie, el texto
   * del cierre sube con el scroll y la marca sube con él (así se queda detrás de las letras y no
   * encima del pie). Lo pone FondoFiguras.
   */
  subida = 0;
  /** La marca del cierre del inicio (en el celular espera más abajo, donde llega el texto). Lo pone FondoFiguras. */
  marcaInicio = false;
  private get vyMarca() {
    return this.marcaInicio ? MARCA_VY_INICIO : MARCA_VY;
  }
  /** En el celular, dónde queda el centro de la marca del cierre en la pantalla (px); en compu, null. */
  get centroMarcaCelular(): number | null {
    return this.vertical ? this.vyMarca * this.sy : null;
  }

  private formas: { cerebro: Forma; foco: Forma | null; globo: Forma | null; marca: Forma | null };

  // Lo propio de cada partícula
  private hx: Float32Array;
  private hy: Float32Array;
  private vis: Float32Array;
  private fase: Float32Array;
  private rigidez: Float32Array;
  private tamPolvo: Float32Array;
  private colPolvo: Float32Array;
  private giro0: Float32Array;
  private giroVel: Float32Array;
  private azarDes: Float32Array;

  // Estado de cada partícula
  private pos: Float32Array;
  private vel: Float32Array;
  /** Dónde estaba el lugar de cada partícula en el cuadro anterior (para copiar su velocidad). */
  private ant: Float32Array;
  private col: Float32Array;
  private alfa: Float32Array;
  private tam: Float32Array;
  /** Desenfoque (0 = nítido) y forma (1 = rombo) de cada partícula. */
  private desen: Float32Array;
  private rombo: Float32Array;
  private rot: Float32Array;

  // Objetivos (lo llena el guion en cada cuadro) y proyecciones temporales
  private o1: Objetivo;
  private o2: Objetivo;
  private pr: Proy;
  private pr2: Proy;

  /**
   * Posición en la historia: la que se pide (el scroll del texto) y la que se ve, casi
   * sin retraso propio. Los tramos de cada cambio ya están medidos contra el scroll del
   * texto del video (MEDIDAS §8), donde la figura va adelante del texto o con él.
   */
  objetivo = 0;
  posicion = 0;
  private velPos = 0;
  /** La posición que dejó el último paso (si alguien la cambia desde afuera, se nota y no se arrastra la velocidad). */
  private posPropia = 0;
  private reloj = 0;
  private primera = true;
  /** Cuándo llegó el cerebro (reloj del motor): de ahí se cuenta el armado. */
  private relojListo = -1;
  /** Movimiento reducido: nada se mueve solo. */
  private quieto = false;
  /** Al llegar el cerebro, lo que no se ve salta a su lugar (para que no cruce la pantalla al armarse). */
  private saltar = false;
  /** El cursor (−1 a 1, desde el centro de la pantalla): a dónde va y dónde va, suavizado. */
  cursor: [number, number] = [0, 0];
  private cursorX = 0;
  private cursorY = 0;
  /** Milisegundos de cálculo por cuadro (promedio móvil): el paso y el llenado del búfer, sin el dibujo. */
  msCalculo = 0;

  private tetras: TetraGrande[];
  /** La forma de cada fragmento suelto: un triangulito de lados desiguales (fija). */
  private formasTetras: number[][][] = [];
  /** La colocación con la que se está dibujando la figura (ya adaptada a la pantalla). */
  private actual: Colocacion = GLOBO;

  constructor(canvas: HTMLCanvasElement, lineas: HTMLCanvasElement, opciones: { claro?: boolean; n?: number } = {}) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false });
    const ctx2 = lineas.getContext("2d");
    if (!gl || !ctx2) throw new Error("sin WebGL");
    this.gl = gl;
    this.ctx2 = ctx2;
    this.claro = !!opciones.claro;
    const ancho = window.innerWidth;
    // Las comunes son las de siempre (así el foco, el globo, el cierre y el polvo quedan igual);
    // el cerebro usa además las propias: hasta 16 mil en computadora, 10 mil en tablet y 6 mil en celular
    this.nComun = opciones.n ?? (ancho < 700 ? 6000 : ancho < 1100 ? 9000 : 11000);
    this.N = opciones.n ?? (ancho < 700 ? 6000 : ancho < 1100 ? 10000 : 16000);
    const N = this.N;
    const nComun = this.nComun;

    const p = gl.createProgram()!;
    for (const [tipo, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("shader");
    this.prog = p;
    // El resplandor (solo en pantallas grandes: en el celular no hace falta y cuesta)
    if (ancho >= 700) {
      const r = gl.createProgram()!;
      for (const [tipo, src] of [
        [gl.VERTEX_SHADER, VERT_RESPLANDOR],
        [gl.FRAGMENT_SHADER, FRAG_RESPLANDOR],
      ] as const) {
        const sh = gl.createShader(tipo)!;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        gl.attachShader(r, sh);
      }
      gl.linkProgram(r);
      if (gl.getProgramParameter(r, gl.LINK_STATUS)) {
        this.progR = r;
        this.AR = { pos: gl.getAttribLocation(r, "aPos"), tam: gl.getAttribLocation(r, "aTam"), col: gl.getAttribLocation(r, "aCol"), extra: gl.getAttribLocation(r, "aExtra") };
        this.UR = Object.fromEntries(["uRes", "uDpr", "uAncho", "uFuerza"].map((n) => [n, gl.getUniformLocation(r, n)]));
      }
    }
    this.A = { pos: gl.getAttribLocation(p, "aPos"), tam: gl.getAttribLocation(p, "aTam"), col: gl.getAttribLocation(p, "aCol"), rot: gl.getAttribLocation(p, "aRot"), extra: gl.getAttribLocation(p, "aExtra"), sem: gl.getAttribLocation(p, "aSem") };
    this.U = Object.fromEntries(["uRes", "uDpr", "uTrazo", "uClaro", "uHalo", "uHaloFig", "uMargen", "uRelleno"].map((n) => [n, gl.getUniformLocation(p, n)]));
    // 14 números por partícula: lugar, tamaño, color, giro, extra y su semilla (forma de astilla)
    this.datos = new Float32Array(N * 14);
    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.datos.byteLength, gl.DYNAMIC_DRAW);

    const rnd = azar(7);
    const f32 = () => new Float32Array(N);
    this.hx = f32();
    this.hy = f32();
    this.vis = f32();
    this.fase = f32();
    this.rigidez = f32();
    this.tamPolvo = f32();
    this.colPolvo = new Float32Array(N * 3);
    this.giro0 = new Float32Array(N * 3);
    this.giroVel = new Float32Array(N * 3);
    this.azarDes = f32();
    // El lugar de polvo de cada partícula sigue el mismo orden por bandas que las
    // figuras (ordenarPorPantalla): la partícula i cae en la misma zona en todas.
    // (las partículas propias del cerebro llevan su propio azar y su propio orden, de nComun a N)
    const rndPropias = azar(8);
    const lugares = (desde: number, n: number, r: () => number) => {
      const bandas = Math.max(1, Math.round(Math.sqrt(n / 1.6)));
      for (let k = 0; k < n; k++) {
        const b = Math.floor((k * bandas) / n);
        const de = Math.floor((b * n) / bandas);
        const a = Math.floor(((b + 1) * n) / bandas);
        this.hy[desde + k] = (b + r()) / bandas;
        this.hx[desde + k] = (k - de + r()) / Math.max(1, a - de);
      }
    };
    lugares(0, nComun, rnd);
    lugares(nComun, N - nComun, rndPropias);
    const rndComunes = rnd;
    const coloresPolvo: [Color, number][] = [
      [PALETA.ambar, 53],
      [PALETA.blanco, 28],
      [PALETA.violeta, 9],
      [PALETA.amarillo, 6],
      [PALETA.verdeAzul, 2],
      [PALETA.rosa, 2],
    ];
    for (let i = 0; i < N; i++) {
      const propia = i >= nComun;
      const rnd = propia ? rndPropias : rndComunes;
      // (las propias nunca se ven como polvo: su `vis` queda arriba de cualquier umbral)
      this.vis[i] = rnd() + (propia ? 2 : 0);
      this.fase[i] = rnd() * Math.PI * 2;
      this.rigidez[i] = 0.75 + rnd() * 0.5;
      const u = rnd();
      this.tamPolvo[i] = u < 0.75 ? 5 + rnd() * 4.5 : u < 0.96 ? 9 + rnd() * 5 : 14 + rnd() * 8;
      let k = rnd() * 100;
      let c: Color = PALETA.ambar;
      for (const [cc, pe] of coloresPolvo) {
        if (k < pe) {
          c = cc;
          break;
        }
        k -= pe;
      }
      this.colPolvo.set(c, i * 3);
      for (let j = 0; j < 3; j++) {
        this.giro0[i * 3 + j] = rnd() * Math.PI * 2;
        this.giroVel[i * 3 + j] = (rnd() - 0.5) * 0.5;
      }
      this.azarDes[i] = rnd();
    }

    this.pos = new Float32Array(N * 2);
    this.vel = new Float32Array(N * 2);
    this.ant = new Float32Array(N * 2);
    this.col = new Float32Array(N * 3);
    this.alfa = f32();
    this.desen = f32();
    this.rombo = f32();
    for (let i = 0; i < N; i++) this.rombo[i] = this.tamPolvo[i] > 13 && this.vis[i] * 7.31 % 1 < 0.45 ? 1 : 0;
    this.tam = f32();
    this.rot = new Float32Array(N * 3);
    const objetivo = (): Objetivo => ({ x: f32(), y: f32(), r: f32(), g: f32(), b: f32(), a: f32(), t: f32(), m: f32(), d: f32() });
    this.o1 = objetivo();
    this.o2 = objetivo();
    this.pr = { x: f32(), y: f32(), f: f32(), nz: f32(), fr: f32(), nx: f32(), ny: f32(), z: f32() };
    this.pr2 = { x: f32(), y: f32(), f: f32(), nz: f32(), fr: f32(), nx: f32(), ny: f32(), z: f32() };

    this.formas = { cerebro: rellenarForma(cerebro(nComun), N), foco: null, globo: null, marca: null };

    const T = (x: number, y: number, ancla: number, k: number, tam: number, color: string, alfa: number): TetraGrande => ({
      x,
      y,
      ancla,
      k,
      tam,
      color,
      alfa,
      g0: [rnd() * 6, rnd() * 6, rnd() * 6],
      gv: [(rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.2],
    });
    // Medidos en el video (MEDIDAS.md §6): lugar en la pantalla cuando el scroll del video vale `ancla`
    this.tetras = [
      T(38, 218, 0, 0.35, 34, "#ffb829", 0.85),
      T(505, 45, 0, 0.5, 20, "#ffb829", 0.75),
      T(545, 640, 0, 0.55, 18, "#8052ff", 0.75),
      T(82, 460, 0, 0.45, 14, "#ffb829", 0.6),
      T(1132, 439, 1235, 0.35, 32, "#d9d4e8", 0.75),
      T(432, 625, 1235, 0.3, 30, "#d9d4e8", 0.8),
      T(708, 208, 2023, 0.2, 22, "#d9d4e8", 0.75),
      T(1000, 630, 2023, 0.25, 34, "#d9d4e8", 0.7),
      T(296, 622, 5571, 0.3, 32, "#d9d4e8", 0.8),
      T(540, 210, 6830, 0.3, 34, "#ffb829", 0.8),
      T(1005, 625, 7770, 0.25, 30, "#d9d4e8", 0.75),
      T(30, 292, 8485, 0.25, 40, "#ffb829", 0.8),
      T(1000, 614, 8485, 0.3, 36, "#d9d4e8", 0.75),
      T(1085, 612, 9340, 0.3, 32, "#d9d4e8", 0.75),
      T(25, 395, 9340, 0.2, 30, "#ffb829", 0.75),
    ];
  }

  /** ¿Ya está el cerebro de la malla real? Mientras no, la portada muestra polvo (nunca el de respaldo a medias). */
  cerebroListo = false;
  /**
   * Variante «chat» de la portada (era una prueba): en lugar del cerebro se ve un chat con
   * Atendel (HTML, sin triangulitos; lo mueve FondoFiguras). El fondo es solo polvo suelto que,
   * al bajar hacia el caos, se reparte poco a poco y después forma el foco como siempre.
   */
  modoChat = false;
  /**
   * El inicio («/»): el cerebro pasa de la derecha a la izquierda a velocidad pareja
   * (CEREBRO_A_PAREJO, que entra y sale despacio) y sigue al scroll con más suavidad.
   */
  suave = false;
  /** Solo la figura (el cierre de las demás páginas): sin polvo suelto ni fragmentos que floten. */
  soloFigura = false;
  /** Normal "de bulto" del cerebro (como si fuera un huevo liso): da un borde ámbar ancho y parejo, sin delinear cada pliegue. */
  private bulto: Float32Array | null = null;
  private bultoDe: Float32Array | null = null;

  /**
   * Carga el cerebro de malla real (public/figuras/cerebro.bin, ~60 KB). Si no se puede,
   * queda el cerebro de respaldo hecho de lóbulos.
   */
  async cargarCerebro(url: string) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      this.formas.cerebro = cerebroDeMalla(leerCerebro(await r.arrayBuffer()), this.N, this.nComun);
    } catch {
      // sin red o sin archivo: el de respaldo
    }
    this.cerebroListo = true;
    this.relojListo = this.reloj;
    this.saltar = true;
  }

  /** Las figuras que faltan (se crean cuando hacen falta o cuando el navegador está libre). */
  prepararResto() {
    // (con las partículas comunes; las propias del cerebro quedan de sobra, invisibles)
    if (!this.formas.foco) this.formas.foco = rellenarForma(foco(this.nComun), this.N);
    if (!this.formas.globo) this.formas.globo = rellenarForma(globo(this.nComun), this.N);
    if (!this.formas.marca) this.formas.marca = rellenarForma(marca(this.nComun), this.N);
  }

  medir(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const c = this.gl.canvas as HTMLCanvasElement;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    this.ctx2.canvas.width = c.width;
    this.ctx2.canvas.height = c.height;
    this.gl.viewport(0, 0, c.width, c.height);
  }

  private get sx() {
    return this.w / 1212;
  }
  private get sy() {
    return this.h / 750;
  }
  private get s() {
    return Math.sqrt(this.sx * this.sy);
  }
  /** Pantalla vertical (celular): la figura va centrada y abajo, sin tapar el texto (la marca del cierre, detrás). */
  private get vertical() {
    return this.w < 700 || this.w / this.h < 0.8;
  }

  /**
   * En pantallas verticales, la figura va centrada (x 0.5) y abajo (centro en y 0.72),
   * con ~0.85 del ancho (cabe entre y 0.52 y 0.92); el giro y los cambios son los mismos. La
   * marca del cierre lleva su propio centro (`vy`): detrás del texto.
   * En todas, sube lo que diga `subida` (el final de la página).
   */
  private adaptar(c: Colocacion): Colocacion {
    const subir = this.subida / this.sy; // px de la pantalla → px del video
    if (!this.vertical) return subir ? { ...c, cy: c.cy - subir } : c;
    const S = (0.85 * this.w) / 2.1; // px por unidad: la figura mide ~2.1 unidades de ancho
    return { ...c, cx: 606, cy: (c.vy ?? 540) - subir, escala: S / this.s, tam: c.tam * 0.8 };
  }

  /* ---------- Proyección de una figura ---------- */

  private proyectar(F: Forma, c: Colocacion, out: Proy) {
    const N = this.N;
    const s = this.s;
    const S = c.escala * s;
    const D = 2300 * s; // distancia de la cámara (perspectiva moderada)
    // Giro lento y continuo (la figura "respira" girando apenas, como en el video)
    const yaw = c.yaw * G + Math.sin(this.reloj * 0.26) * 0.035;
    const pitch = c.pitch * G + Math.sin(this.reloj * 0.19 + 1) * 0.012;
    const roll = c.roll * G;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const X0 = c.cx * this.sx;
    const Y0 = c.cy * this.sy;
    const P = F.pos;
    const Nn = F.nor;
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const x1 = P[o] * cy + P[o + 2] * sy;
      const z1 = -P[o] * sy + P[o + 2] * cy;
      const y1 = P[o + 1];
      const y2 = y1 * cp - z1 * sp;
      const z2 = y1 * sp + z1 * cp;
      const x3 = x1 * cr - y2 * sr;
      const y3 = x1 * sr + y2 * cr;
      const nx1 = Nn[o] * cy + Nn[o + 2] * sy;
      const nz1 = -Nn[o] * sy + Nn[o + 2] * cy;
      const ny1 = Nn[o + 1];
      const ny2 = ny1 * cp - nz1 * sp;
      const nz2 = ny1 * sp + nz1 * cp;
      const f = D / (D - z2 * S);
      out.x[i] = X0 + x3 * S * f;
      out.y[i] = Y0 - y3 * S * f;
      out.f[i] = f;
      out.nz[i] = nz2;
      out.fr[i] = Math.min(1, Math.hypot(nx1, ny2));
      out.nx[i] = nx1 * cr - ny2 * sr;
      out.ny[i] = nx1 * sr + ny2 * cr;
      out.z[i] = z2;
    }
  }

  /* ---------- Escribir objetivos ---------- */

  /** La partícula i como polvo del reparto c, en el objetivo O. */
  private polvo(O: Objetivo, i: number, c: Campo) {
    // En el inicio, el polvo de Tu equipo no se amontona arriba: se reparte en toda la pantalla
    const [fx, fy, v] = campo(this.suave && c === "equipo" ? "repartido" : c, this.hx[i], this.hy[i], this.vis[i]);
    const t = this.reloj;
    const ph = this.fase[i];
    // En el inicio («/», con `suave`), el polvo de Tu equipo y de Planes flota a la vista, cada
    // partícula a su ritmo: esas secciones son largas y, casi quieto, parecía que esperaba algo.
    // En lo demás, apenas se mece.
    if (this.suave && (c === "equipo" || c === "planes")) {
      const vel = 0.28 + 0.3 * ((this.vis[i] * 431) % 1);
      O.x[i] = (fx + Math.sin(t * vel + ph) * 0.02) * this.w;
      O.y[i] = (fy + Math.cos(t * vel * 0.85 + ph * 1.3) * 0.028) * this.h;
    } else {
      O.x[i] = (fx + Math.sin(t * 0.13 + ph) * 0.006) * this.w;
      O.y[i] = (fy + Math.cos(t * 0.11 + ph * 1.3) * 0.006) * this.h;
    }
    const cc = this.colPolvo;
    O.r[i] = cc[i * 3];
    O.g[i] = cc[i * 3 + 1];
    O.b[i] = cc[i * 3 + 2];
    O.a[i] = v * (0.45 + 0.55 * ((this.vis[i] * 977) % 1));
    O.t[i] = this.tamPolvo[i] * this.s;
    O.m[i] = 1;
    // Las sueltas grandes van un poco fuera de foco (más cerca de la cámara)
    O.d[i] = this.tamPolvo[i] > 13 ? 0.35 : 0;
    if (c === "aura") {
      // Alrededor del cerebro: pirámides de alambre y rombos en ámbar, violeta y turquesa, de
      // 15 a 60 px las grandes (más tenues y borrosas, como más cerca de la cámara)
      const q = (this.vis[i] * 7919) % 1;
      const PC = PALETA_CEREBRO;
      const col = q < 0.46 ? PC.ambar : q < 0.76 ? PC.violeta : PC.turquesa;
      O.r[i] = col[0];
      O.g[i] = col[1];
      O.b[i] = col[2];
      const g = (this.vis[i] * 3571) % 1;
      if (g < 0.12) {
        const px = 15 + 45 * Math.pow(g / 0.12, 1.8);
        O.t[i] = px * this.s;
        O.d[i] = px > 30 ? 0.3 + 0.35 * Math.min(1, (px - 30) / 30) : 0.12;
        O.a[i] = v * (px > 30 ? 0.26 : 0.4);
      } else O.a[i] *= 0.8;
    }
    // En el inicio, el polvo más suave: colores hacia lavanda y un poco menos de brillo
    if (this.suave) {
      const [r, g, b] = haciaLavanda([O.r[i], O.g[i], O.b[i]], 0, c === "aura" ? SUAVE.aura : SUAVE.polvo);
      O.r[i] = r;
      O.g[i] = g;
      O.b[i] = b;
      O.a[i] *= SUAVE.brilloPolvo;
    }
  }

  /** Todas las partículas como polvo del reparto c. */
  private todoPolvo(O: Objetivo, c: Campo) {
    for (let i = 0; i < this.N; i++) this.polvo(O, i, c);
  }

  /**
   * Una figura en 3D en el objetivo O. Las partículas de sobra (alfa 0) quedan
   * como polvo del reparto `sobra`.
   */
  private figura(
    O: Objetivo,
    F: Forma,
    c0: Colocacion,
    color: (i: number, pr: Proy) => Color,
    ocultarAtras: number,
    sobra: Campo,
    pr: Proy,
    luz = 1,
    volumen: Volumen | null = null,
  ) {
    const c = this.adaptar(c0);
    this.actual = c;
    if (this.vertical) luz *= 0.8;
    this.proyectar(F, c, pr);
    const s = this.s;
    for (let i = 0; i < this.N; i++) {
      // Partículas de sobra: polvo suelto. Las de "solo orilla" (alfa < 0) se encienden donde la
      // superficie se ve de lado: así la orilla queda apretada y el centro abierto (cáscara hueca).
      const soloOrilla = F.alfa[i] < 0;
      if (F.alfa[i] === 0 || (soloOrilla && (!volumen || this.vis[i] < 0.03))) {
        this.polvo(O, i, sobra);
        continue;
      }
      const nz = pr.nz[i];
      let atras: number;
      let tam = 1;
      let desen = 0;
      if (volumen) {
        // Volumen: lo de enfrente más grande y brillante; lo de atrás se ve a través, tenue y chico
        const prof = Math.min(1, Math.max(0, (pr.z[i] / volumen.radio + 1) / 2));
        // (la orilla, de canto, se ve completa: en el video el contorno es nítido y brillante)
        atras = (volumen.atras + (1 - volumen.atras) * suave(-0.32, 0.02, nz)) * (1 - volumen.prof * 0.55 * (1 - prof));
        // Perspectiva marcada: adelante grande, atrás chico
        tam = 0.72 + volumen.prof * 0.6 * prof;
        // Profundidad de campo: lo más cercano (y, en el cerebro, el lado izquierdo) va fuera de foco
        const izq = volumen.dofIzq ? suave(0.1, 0.85, -(pr.x[i] - c.cx * this.sx) / (c.escala * s)) * volumen.dofIzq : 0;
        desen = volumen.nitido ? 0 : Math.min(0.45, suave(0.93, 1, prof) * 0.3 + izq * suave(0.7, 0.92, prof) * 0.6);
        tam *= 1 + 0.7 * desen;
      } else {
        // Lo de atrás no se ve (figura sólida) y lo que está de canto brilla menos (si no, la orilla se quema)
        atras = ocultarAtras > 0 ? (1 - ocultarAtras * (1 - suave(-0.12, 0.22, nz))) * (1 - ocultarAtras * 0.4 * (1 - suave(0.0, 0.42, nz))) : 1;
      }
      const cc = color(i, pr);
      let alfa = Math.abs(F.alfa[i]) * atras * luz;
      if (soloOrilla) alfa *= suave(0.8, 0.95, pr.fr[i]);
      // Surcos: oscuros y casi vacíos cuando se ven de frente; en la orilla (de canto) se ven
      // completos, así la banda del contorno queda continua
      const h = F.hondo[i];
      if (h > 0.995) alfa *= 0.12; // la cara de adentro, junto a la fisura: siempre tenue
      else if (h > 0) alfa *= 1 - (1 - suave(0.72, 0.94, pr.fr[i])) * (h > 0.75 ? 0.95 : 0.85 * h);
      // En la orilla se juntan muchas: cada una brilla un poco menos para que la banda no se queme
      if (volumen) alfa *= 1 - 0.15 * suave(0.8, 1, pr.fr[i]);
      O.x[i] = pr.x[i];
      O.y[i] = pr.y[i];
      O.r[i] = cc[0];
      O.g[i] = cc[1];
      O.b[i] = cc[2];
      O.a[i] = alfa;
      O.t[i] = c.tam * s * F.tam[i] * pr.f[i] * tam;
      O.m[i] = 0;
      O.d[i] = desen;
    }
  }

  /**
   * El cerebro en el objetivo O, como en el video:
   * - color por ángulo de vista (fresnel): de frente, blanco y lavanda; a medio ángulo, las
   *   manchas de color de cada punto; de canto, ámbar. La banda de abajo es la más brillante;
   * - dos capas: la cara de atrás se ve a través, más tenue;
   * - tamaño por cercanía, y lo más cercano sale desenfocado (más grande, doble y borroso);
   * - los puntos de relleno solo se encienden en el borde (ahí los triangulitos se enciman);
   * - en reposo respira y gira apenas, con un temblor mínimo, y sigue un poco al cursor.
   * Todo en un solo recorrido, sin crear objetos (es lo que más pesa en cada cuadro).
   */
  private figuraCerebro(O: Objetivo, c0: Colocacion) {
    const F = this.formas.cerebro;
    const E = F.extra!;
    const c = this.adaptar(c0);
    this.actual = c;
    const N = this.N;
    const s = this.s;
    const t = this.reloj;
    const K = CEREBRO;
    const S = c.escala * s * (1 + K.respira * Math.sin(t * 0.55));
    const D = 2300 * s;
    const yaw = c.yaw * G + Math.sin(t * 0.26) * K.giro + this.cursorX * K.cursor[0];
    const pitch = c.pitch * G + Math.sin(t * 0.19 + 1) * K.cabeceo - this.cursorY * K.cursor[1];
    const roll = c.roll * G;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const X0 = c.cx * this.sx - this.cursorX * K.cursor[2] * s;
    const Y0 = c.cy * this.sy - this.cursorY * K.cursor[2] * s;
    const luz = LUZ.cerebro * (this.vertical ? 0.8 : 1);
    const B = c.tam * s * K.tam;
    const temblor = K.temblor * s;
    // En el inicio, el ámbar del borde un poco más suave (SUAVE)
    const A = this.suave ? SUAVE.borde : PALETA_CEREBRO.ambar;
    const T = PALETA_CEREBRO.tronco;
    const suaveCerebro = this.suave;
    const P = F.pos;
    const Nn = F.nor;
    const alfa0 = F.alfa;
    const um = F.umbral;
    const tm = F.tam;
    const parte = E.parte;
    const surco = E.surco;
    const relleno = E.relleno;
    const cf = E.frente;
    const cm = E.medio;
    const mancha = E.mancha;
    const fase = this.fase;
    const [a0A, a1A] = K.ambar;
    const [a0B, a1B] = K.blanco;
    const [f0, f1] = K.foco;
    const ox = O.x;
    const oy = O.y;
    if (this.bultoDe !== P || !this.bulto) {
      // Centro y medidas del cerebro (sin el tronco) → dirección "hacia afuera" de cada punto
      let x0 = 1e9, x1b = -1e9, y0 = 1e9, y1b = -1e9, z0 = 1e9, z1b = -1e9;
      for (let i = 0; i < N; i++) {
        if (alfa0[i] === 0 || parte[i] === 3) continue;
        const o = i * 3;
        if (P[o] < x0) x0 = P[o];
        if (P[o] > x1b) x1b = P[o];
        if (P[o + 1] < y0) y0 = P[o + 1];
        if (P[o + 1] > y1b) y1b = P[o + 1];
        if (P[o + 2] < z0) z0 = P[o + 2];
        if (P[o + 2] > z1b) z1b = P[o + 2];
      }
      const hx = (x1b - x0) / 2 || 1, hy = (y1b - y0) / 2 || 1, hz = (z1b - z0) / 2 || 1;
      const mx = (x0 + x1b) / 2, my = (y0 + y1b) / 2, mz = (z0 + z1b) / 2;
      const Bt = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        const ex = (P[o] - mx) / (hx * hx), ey = (P[o + 1] - my) / (hy * hy), ez = (P[o + 2] - mz) / (hz * hz);
        const l = Math.hypot(ex, ey, ez) || 1;
        Bt[o] = ex / l;
        Bt[o + 1] = ey / l;
        Bt[o + 2] = ez / l;
      }
      this.bulto = Bt;
      this.bultoDe = P;
    }
    const Bu = this.bulto;
    for (let i = 0; i < N; i++) {
      const a0 = alfa0[i];
      if (a0 === 0) {
        this.polvo(O, i, "aura");
        continue;
      }
      const o = i * 3;
      const px = P[o];
      const py = P[o + 1];
      const pz = P[o + 2];
      const x1 = px * cy + pz * sy;
      const z1 = -px * sy + pz * cy;
      const y2 = py * cp - z1 * sp;
      const z2 = py * sp + z1 * cp;
      const nz1 = -Nn[o] * sy + Nn[o + 2] * cy;
      const ny2 = Nn[o + 1] * cp - nz1 * sp;
      const nz2 = Nn[o + 1] * sp + nz1 * cp;
      const f = D / (D - z2 * S);
      const ph = fase[i];
      ox[i] = X0 + (x1 * cr - y2 * sr) * S * f + Math.sin(t * 1.7 + ph) * temblor;
      oy[i] = Y0 - (x1 * sr + y2 * cr) * S * f + Math.cos(t * 1.3 + ph * 1.7) * temblor;
      // Coseno del ángulo de vista (1 de frente, 0 de canto), con un poco de azar propio
      // para que las franjas de color no queden cortadas a regla
      const cz = nz2 < 0 ? -nz2 : nz2;
      // Para el color cuenta sobre todo el bulto (borde ancho y parejo) y un poco el pliegue
      const bz1 = -Bu[o] * sy + Bu[o + 2] * cy;
      const bz2 = Bu[o + 1] * sp + bz1 * cp;
      const cb = 0.62 * (bz2 < 0 ? -bz2 : bz2) + 0.38 * cz;
      const cj = cb + (um[i] - 0.5) * 0.16;
      // Dos capas: la de atrás se ve a través
      let capa = 1;
      if (nz2 < 0.08) {
        const k = nz2 <= -0.22 ? 0 : (nz2 + 0.22) / 0.3;
        // La cara de atrás casi no se ve de frente (negro limpio entre los triangulitos del centro);
        // cerca del borde sí, y ahí forma el segundo contorno
        const atr = 0.08 + (K.atras - 0.08) * (1 - cz) * (1 - cz);
        capa = atr + (1 - atr) * k * k * (3 - 2 * k);
      }
      // Cercanía (0 lejos … 1 cerca): la profundidad, y el frente del cerebro cuenta como más cerca
      let q = 0.5 + (z2 + pz) / 3;
      q = q < 0 ? 0 : q > 1 ? 1 : q;
      let tam = K.lejos + (K.cerca - K.lejos) * q;
      let desen = 0;
      let r: number;
      let g: number;
      let b: number;
      let al = a0 * luz * capa;
      if (parte[i] === 3) {
        // El tronco: gris lavanda tenue (ya viene apagándose hacia abajo)
        r = T[0];
        g = T[1];
        b = T[2];
        al *= 0.34;
        tam *= 0.85;
      } else {
        // Ámbar de canto
        let k = (cj - a0A) / (a1A - a0A);
        k = k < 0 ? 0 : k > 1 ? 1 : k;
        let wA = 1 - k * k * (3 - 2 * k);
        // Las caras que miran hacia abajo (la banda de abajo del temporal): más ámbar y más brillo
        let abajo = (-ny2 - 0.3) / 0.5;
        abajo = abajo < 0 ? 0 : abajo > 1 ? 1 : abajo;
        wA += (1 - wA) * abajo * 0.6 * (1 - cz);
        // La banda ancha de abajo (donde el bulto mira hacia abajo): ámbar, como en el video
        const by2 = Bu[o + 1] * cp - bz1 * sp;
        let abajoB = (-by2 - 0.22) / 0.35;
        abajoB = abajoB < 0 ? 0 : abajoB > 1 ? 1 : abajoB;
        if (abajoB * 0.9 > wA) wA = abajoB * 0.9;
        // El lado de cerca (a la izquierda en pantalla) casi no lleva ámbar: ahí manda el violeta y el blanco
        const bx1 = Bu[o] * cy + Bu[o + 2] * sy;
        let izq = (-bx1 - 0.45) / 0.4;
        izq = izq < 0 ? 0 : izq > 1 ? 1 : izq;
        wA *= 1 - 0.7 * izq * (1 - abajoB);
        // Blanco y lavanda de frente (menos donde hay una mancha de color)
        k = (cj - a0B) / (a1B - a0B);
        k = k < 0 ? 0 : k > 1 ? 1 : k;
        let wF = k * k * (3 - 2 * k) * (1 - mancha[i]);
        if (wF > 1 - wA) wF = 1 - wA;
        const wM = 1 - wA - wF;
        // Las manchas de color (violeta, turquesa, azul…), en el inicio un poco hacia lavanda
        const M = suaveCerebro ? haciaLavanda(cm, o, SUAVE.manchas) : null;
        r = cf[o] * wF + (M ? M[0] : cm[o]) * wM + A[0] * wA;
        g = cf[o + 1] * wF + (M ? M[1] : cm[o + 1]) * wM + A[1] * wA;
        b = cf[o + 2] * wF + (M ? M[2] : cm[o + 2]) * wM + A[2] * wA;
        // Surcos: de frente se ven oscuros; en el borde, completos (así el contorno no se corta)
        const sc = surco[i];
        if (sc > 0) {
          k = (cz - 0.3) / 0.35;
          k = k < 0 ? 0 : k > 1 ? 1 : k;
          al *= 1 - K.surco * sc * k;
        }
        // Relleno: solo donde la superficie se ve de canto
        if (relleno[i]) {
          k = (cz - 0.26) / 0.26;
          k = k < 0 ? 0 : k > 1 ? 1 : k;
          al *= 0.65 * (1 - k * k * (3 - 2 * k));
        }
        // Solo la cáscara de afuera: las paredes de adentro (entre hemisferios, surcos hondos, bajo el
        // cerebelo) casi no se ven; si no, de canto se enredan en líneas brillantes
        k = (Nn[o] * Bu[o] + Nn[o + 1] * Bu[o + 1] + Nn[o + 2] * Bu[o + 2] + 0.05) / 0.45;
        k = k < 0 ? 0 : k > 1 ? 1 : k;
        al *= 0.06 + 0.94 * k * k * (3 - 2 * k);
        // La banda de abajo, la más brillante; en el borde se enciman muchas y cada una brilla un poco menos
        // (en el inicio, sin el brillo de más en la banda de abajo)
        al *= (1 + (suaveCerebro ? SUAVE.banda : 0.3) * abajo * wA) * (1 - K.borde * wA);
        // Donde se enciman (de canto), un ámbar más hondo: así al sumarse queda dorado y no amarillo-blanco
        g *= 1 - 0.1 * wA;
        b *= 1 - 0.3 * wA;
        // Fuera de foco: lo más cercano de la cara de adelante
        if (nz2 > 0 && q > f0) {
          k = (q - f0) / (f1 - f0);
          k = k > 1 ? 1 : k;
          desen = K.desenfoque * k * k * (3 - 2 * k);
        }
      }
      O.r[i] = r;
      O.g[i] = g;
      O.b[i] = b;
      // Lo de cerca y borroso, más tenue; y todo con el brillo general
      O.a[i] = al * (suaveCerebro ? SUAVE.brillo : K.brillo) * (1 - 0.35 * desen);
      O.t[i] = B * tm[i] * f * tam * (1 + 0.45 * desen);
      O.m[i] = 0;
      O.d[i] = desen;
    }
    this.armadoInicial(O, X0, Y0);
  }

  /**
   * Al cargar, el cerebro se arma desde polvo en ~1.2 s: cada triangulito llega desde una nube
   * abierta alrededor de su lugar, escalonado del centro hacia afuera y con salida suave (sin
   * rebote). Con movimiento reducido ya está armado.
   */
  private armadoInicial(O: Objetivo, X0: number, Y0: number) {
    if (this.relojListo < 0 || this.quieto) return;
    const ta = this.reloj - this.relojListo;
    const K = CEREBRO;
    if (ta >= K.armado + K.escalon + 0.05) return;
    const s = this.s;
    const R = 1 / (360 * s);
    for (let i = 0; i < this.N; i++) {
      if (O.m[i] !== 0) continue;
      const dx = O.x[i] - X0;
      const dy = O.y[i] - Y0;
      const az = this.azarDes[i];
      // escalonado: del centro hacia afuera, con algo de azar
      const espera = K.escalon * Math.min(1, 0.7 * Math.hypot(dx, dy) * R + 0.3 * az);
      const u = (ta - espera) / K.armado;
      if (u >= 1) continue;
      const k = u <= 0 ? 0 : salida(u);
      const e = 1 - k;
      const v = this.vis[i];
      const abre = 0.35 + 0.55 * az;
      O.x[i] += (dx * abre + (((v * 127.1) % 1) - 0.5) * 150 * s) * e;
      O.y[i] += (dy * abre + (((v * 311.7) % 1) - 0.5) * 150 * s) * e;
      O.a[i] *= k * k;
      O.t[i] *= 0.55 + 0.45 * k;
    }
  }

  /** o1[i] ← mezcla de o1[i] y o2[i] (k = 1 deja o2). */
  private mezclar(i: number, k: number) {
    const a = this.o1;
    const b = this.o2;
    a.x[i] += (b.x[i] - a.x[i]) * k;
    a.y[i] += (b.y[i] - a.y[i]) * k;
    a.r[i] += (b.r[i] - a.r[i]) * k;
    a.g[i] += (b.g[i] - a.g[i]) * k;
    a.b[i] += (b.b[i] - a.b[i]) * k;
    a.a[i] += (b.a[i] - a.a[i]) * k;
    a.t[i] += (b.t[i] - a.t[i]) * k;
    a.m[i] += (b.m[i] - a.m[i]) * k;
    a.d[i] += (b.d[i] - a.d[i]) * k;
  }

  /* ---------- Colores con brillo de orilla ---------- */

  private colorFoco = (i: number, pr: Proy): Color => {
    const F = this.formas.foco!;
    const base: Color = [F.col[i * 3], F.col[i * 3 + 1], F.col[i * 3 + 2]];
    // Ámbar solo en la orilla del vidrio, en el arco de arriba a la izquierda (de las 12 a las 8)
    const y = F.pos[i * 3 + 1];
    if (y < -0.75) return base;
    const cx = this.actual.cx * this.sx;
    const cy = this.actual.cy * this.sy;
    const dx = pr.x[i] - cx;
    const dy = pr.y[i] - cy;
    const d = Math.hypot(dx, dy) || 1;
    const arco = suave(-0.2, 0.55, (-dx * 0.85 - dy * 0.52) / d);
    const orilla = suave(0.62, 0.97, pr.fr[i]);
    const w = orilla * arco * suave(-0.75, -0.2, y);
    const u = F.umbral[i];
    // Luz de frente, un poco desde arriba a la derecha: reflejo blanco y lado de sombra más tenue
    const lam = Math.max(0, 0.3 * pr.nx[i] + 0.35 * pr.ny[i] + 0.88 * pr.nz[i]);
    const conLuz = mezcla(base, PALETA.blanco, suave(0.72, 0.98, lam) * 0.5);
    const c = mezcla(conLuz, PALETA.ambar, suave(u - 0.15, u + 0.15, w * 1.15));
    const k = 0.55 + 0.6 * lam + 0.25 * orilla;
    return [c[0] * k, c[1] * k, c[2] * k];
  };

  private colorGlobo = (i: number, pr: Proy): Color => {
    const F = this.formas.globo!;
    let c: Color = [F.col[i * 3], F.col[i * 3 + 1], F.col[i * 3 + 2]];
    if (F.clave[i] > 0.5) {
      // Parche blanco (reflejo) en el lado izquierdo
      const x = (pr.x[i] - this.actual.cx * this.sx) / (this.actual.escala * this.s);
      const y = (pr.y[i] - this.actual.cy * this.sy) / (this.actual.escala * this.s);
      // Medido: el parche está en x 540-700, y 330-510 (centro ≈ -0.63, -0.18 en radios del globo)
      const brillo = suave(0.27, 0.08, Math.hypot((x + 0.62) * 0.95, (y + 0.17) * 0.85));
      c = mezcla(c, PALETA.blanco, brillo * (0.55 + 0.45 * F.umbral[i]));
    }
    const orilla = suave(0.85, 0.99, pr.fr[i]);
    return mezcla(c, mezcla(PALETA.ambar, PALETA.blanco, 0.3), orilla * 0.45);
  };

  private colorMarca = (i: number): Color => {
    const F = this.formas.marca!;
    return [F.col[i * 3], F.col[i * 3 + 1], F.col[i * 3 + 2]];
  };

  /* ---------- El guion ---------- */

  /** Lugar del cerebro para una posición de la historia (0 a 2), continuo entre los dos tramos. */
  private cerebroEn(P: number): Colocacion {
    if (P < 1) return this.suave ? entre(CEREBRO_A_PAREJO, enSeno(P)) : entre(CEREBRO_A, clamp01(P));
    return entre(CEREBRO_B, clamp01(P - 1));
  }

  /** Llena o1 (el objetivo de cada partícula) para la posición P (0 a 7). */
  /** 1 mientras se ve el cerebro (portada y decisiones); baja a 0 cuando se deshace en el caos. */
  private enCerebro = 1;

  private componer(P: number) {
    this.enCerebro = 1 - suave(1.35, 2.0, P);
    const N = this.N;
    const fm = this.formas;
    const seg = Math.min(6, Math.max(0, Math.floor(P)));
    const p = clamp01(P - seg);
    const h = this.h;
    const o1 = this.o1;
    const o2 = this.o2;

    if (this.modoChat && seg <= 1) {
      // Con el chat: polvo suelto; de decisiones al caos se va llenando la pantalla, parejo
      this.todoPolvo(o1, "suelto");
      if (seg === 0) return;
      this.todoPolvo(o2, "caos");
      for (let i = 0; i < N; i++) {
        const umbral = 0.12 + 0.55 * this.azarDes[i];
        this.mezclar(i, suave(umbral, umbral + 0.3, p));
      }
      return;
    }

    if (seg <= 1 && !this.cerebroListo) {
      this.todoPolvo(o1, seg === 0 ? "suelto" : "caos");
      return;
    }
    if (seg === 0) {
      // Portada → decisiones: el cerebro gira de lado a frente, crece y se va a la izquierda.
      // Al llegar, abajo a la derecha se deshace en una cola de polvo.
      this.figuraCerebro(o1, this.cerebroEn(this.posicion));
      this.cola(suave(0.82, 1.0, p));
      return;
    }
    if (seg === 1) {
      // Decisiones → caos: el cerebro va al centro, se ve desde arriba y se deshace
      // de abajo hacia arriba hasta llenar la pantalla de polvo.
      this.figuraCerebro(o1, this.cerebroEn(this.posicion));
      this.cola(1 - suave(0.0, 0.3, p) * 0.4);
      this.todoPolvo(o2, "caos");
      for (let i = 0; i < N; i++) {
        const y = o1.y[i] / h;
        const umbral = 0.08 + 0.62 * clamp01(1.05 - y) + 0.14 * this.azarDes[i];
        const k = suave(umbral, umbral + 0.22, p);
        if (k > 0) this.mezclar(i, k);
      }
      return;
    }
    if (seg === 2) {
      // Caos (quieto) → el polvo se junta → se forma el foco
      if (p < 0.642) {
        this.todoPolvo(o1, "caos");
        return;
      }
      if (p < 0.704) {
        const k0 = suave(0.642, 0.704, p);
        this.todoPolvo(o1, "caos");
        this.todoPolvo(o2, "junto");
        for (let i = 0; i < N; i++) this.mezclar(i, suave(this.azarDes[i] * 0.4, 0.6 + this.azarDes[i] * 0.4, k0));
        return;
      }
      const q = suave(0.704, 0.95, p);
      this.prepararResto();
      this.todoPolvo(o1, "junto");
      if (q <= 0) return;
      this.figura(o2, fm.foco!, FOCO, this.colorFoco, 0, "suelto", this.pr, LUZ.foco, VOL_FOCO);
      // Se arma del vidrio (arriba) hacia la rosca, con escalonado
      for (let i = 0; i < N; i++) {
        const umbral = fm.foco!.clave[i] * 0.55 + this.azarDes[i] * 0.2;
        this.mezclar(i, suave(umbral, umbral + 0.25, q));
      }
      return;
    }
    this.prepararResto();
    if (seg === 3) {
      // Foco → globo: el foco se corre a la derecha y se deshace; el globo se forma a la derecha
      const q = suave(0.05, 0.45, p);
      this.figura(o1, fm.foco!, entre2(FOCO, FOCO_SALE, suave(0.0, 0.3, p)), this.colorFoco, 0, "suelto", this.pr, LUZ.foco, VOL_FOCO);
      if (q <= 0) return;
      this.figura(o2, fm.globo!, GLOBO, this.colorGlobo, 1, "suelto", this.pr2, LUZ.globo);
      for (let i = 0; i < N; i++) {
        const umbral = 0.1 + this.azarDes[i] * 0.45;
        const k = suave(umbral, umbral + 0.45, q);
        this.mezclar(i, k);
        // A mitad del cambio, una nube suave
        const nube = Math.sin(k * Math.PI);
        o1.x[i] += (this.hx[i] - 0.5) * 110 * nube * this.s;
        o1.y[i] += (this.hy[i] - 0.5) * 80 * nube * this.s;
      }
      return;
    }
    if (seg === 4) {
      // Globo → equipo: el globo sube, se vacía en un anillo y queda polvo arriba
      const q = suave(0.25, 1.0, p);
      this.figura(o1, fm.globo!, entre2(GLOBO, GLOBO_SUBE, suave(0.25, 0.75, p)), this.colorGlobo, 1, "suelto", this.pr, LUZ.globo);
      if (q <= 0) return;
      this.todoPolvo(o2, "equipo");
      for (let i = 0; i < N; i++) {
        // Primero se va lo del frente (el centro), al final la orilla
        const frente = clamp01(this.pr.nz[i]);
        const umbral = 0.05 + 0.5 * (1 - frente) + 0.15 * this.azarDes[i];
        this.mezclar(i, suave(umbral, umbral + 0.25, q));
      }
      return;
    }
    if (seg === 5) {
      // Equipo → planes: el polvo se reparte ralo (más arriba a la izquierda)
      const q = suave(0.04, 0.9, p);
      this.todoPolvo(o1, "equipo");
      if (q <= 0) return;
      this.todoPolvo(o2, "planes");
      for (let i = 0; i < N; i++) {
        const umbral = this.azarDes[i] * 0.5;
        this.mezclar(i, suave(umbral, umbral + 0.5, q));
      }
      return;
    }
    // Planes → cierre: el polvo se junta al centro y forma la marca de Atendel, que llega
    // girando y después sigue girando despacio. Todo va atado al scroll y es continuo:
    // - el polvo se junta de p 0.05 a 0.65 y la marca se arma de p 0.55 a 1, con el mismo
    //   avance para todas las partículas (apenas escalonado del centro hacia afuera);
    // - las partículas de la marca ya se ven en la nube, así que al armarse solo se mueven y
    //   toman su color: no aparecen una por una.
    // (Antes la marca se armaba en el último 5 % del tramo, los últimos ~40 px de scroll
    // pegados al final de la página: con el frenado del scroll suave avanzaba a pasitos.)
    this.prepararResto();
    const M = fm.marca!;
    const q1 = suave(0.05, 0.65, p);
    const q2 = suave(0.55, 1.0, p);
    this.todoPolvo(o1, "planes");
    this.todoPolvo(o2, "centro");
    const s = this.s;
    for (let i = 0; i < N; i++) {
      if (M.alfa[i] > 0) {
        // En la nube ya va la partícula de la marca (con el color del polvo y su tamaño)
        o2.a[i] = Math.max(o2.a[i] * 0.6, 0.42 * LUZ.marca);
        o2.t[i] = MARCA.tam * s * M.tam[i] * 1.1;
      }
      const umbral = this.azarDes[i] * 0.2;
      this.mezclar(i, suave(umbral, umbral + 0.8, q1));
    }
    if (q2 <= 0) return;
    const falta = (1 - q2) * (1 - q2);
    const t = this.reloj;
    const lugar: Colocacion = {
      ...MARCA,
      // En el celular, detrás del texto del cierre
      vy: this.vyMarca,
      yaw: MARCA.yaw - 55 * falta + 7 * Math.sin(t * 0.38),
      pitch: MARCA.pitch + 3 * Math.sin(t * 0.29 + 1),
      roll: MARCA.roll + 30 * falta,
    };
    this.figura(o2, M, lugar, this.colorMarca, 0, "suelto", this.pr, LUZ.marca);
    for (let i = 0; i < N; i++) {
      const umbral = clamp01(M.clave[i]) * 0.12 + this.azarDes[i] * 0.08;
      this.mezclar(i, suave(umbral, umbral + 0.8, q2));
    }
  }

  /** La cola de polvo abajo a la derecha del cerebro grande (decisiones). */
  private cola(k: number) {
    if (k <= 0) return;
    const o = this.o1;
    for (let i = 0; i < this.N; i++) {
      if (o.m[i] > 0.5) continue;
      const y = o.y[i] / this.h;
      const x = o.x[i] / this.w;
      // Solo lo de abajo (y > 75 %) y del lado derecho del cerebro
      const zona = suave(0.74, 0.92, y) * suave(0.2, 0.42, x);
      if (zona <= 0) continue;
      const a = this.azarDes[i];
      const kk = k * zona * (0.4 + 0.6 * a);
      o.x[i] += (60 + 260 * a) * kk * this.s;
      o.y[i] += (30 + 120 * ((a * 7.3) % 1)) * kk * this.s;
      o.a[i] *= 1 - 0.35 * kk;
    }
  }

  /* ---------- Simulación ---------- */

  /** Avanza dt segundos. Con `quieto` (movimiento reducido) todo llega de inmediato. */
  paso(dt: number, quieto = false) {
    const t0 = performance.now();
    dt = Math.min(Math.max(dt, 0), 1 / 15);
    // Con movimiento reducido el reloj no corre: nada respira, gira ni tiembla
    this.quieto = quieto;
    if (!quieto) this.reloj += dt;
    // El cursor llega suavizado (atarlo directo se siente artificial)
    const kCursor = quieto ? 1 : 1 - Math.exp(-dt * 3.5);
    this.cursorX += ((quieto ? 0 : this.cursor[0]) - this.cursorX) * kCursor;
    this.cursorY += ((quieto ? 0 : this.cursor[1]) - this.cursorY) * kCursor;
    // Seguimiento del scroll. Mientras se ve el cerebro va suavizado, como un scrub: la figura
    // alcanza al scroll en ~0.5 s (amortiguado crítico, sin rebote), así una vuelta de rueda no
    // la mueve "de poquito a poquito". Del caos en adelante sigue pegada al scroll, como antes.
    const pedido = Number.isFinite(this.objetivo) ? this.objetivo : this.posicion;
    if (this.posicion !== this.posPropia) this.velPos = 0; // la movieron desde afuera (laboratorio)
    const scrub = this.suave ? 0.42 : CEREBRO.scrub;
    const tau = this.primera || quieto ? 0 : scrub * (1 - suave(1.7, 2.3, this.posicion));
    if (tau < 0.004 || Math.abs(pedido - this.posicion) < 1e-5) {
      this.posicion = pedido;
      this.velPos = 0;
    } else {
      const omega = 2 / tau;
      const x = omega * dt;
      const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const cambio = this.posicion - pedido;
      const temp = (this.velPos + omega * cambio) * dt;
      this.velPos = (this.velPos - omega * temp) * e;
      this.posicion = pedido + (cambio + temp) * e;
    }
    this.posPropia = this.posicion;
    this.componer(this.posicion);
    const o = this.o1;
    const N = this.N;
    const kc = 1 - Math.exp(-dt * 9);
    if (this.saltar && !this.primera && !quieto) {
      for (let i = 0; i < N; i++) {
        if (this.alfa[i] > 0.01) continue;
        this.pos[i * 2] = this.ant[i * 2] = o.x[i];
        this.pos[i * 2 + 1] = this.ant[i * 2 + 1] = o.y[i];
        this.vel[i * 2] = this.vel[i * 2 + 1] = 0;
      }
    }
    this.saltar = false;
    if (this.primera || quieto) {
      for (let i = 0; i < N; i++) {
        this.pos[i * 2] = this.ant[i * 2] = o.x[i];
        this.pos[i * 2 + 1] = this.ant[i * 2 + 1] = o.y[i];
        this.vel[i * 2] = this.vel[i * 2 + 1] = 0;
        this.col[i * 3] = o.r[i];
        this.col[i * 3 + 1] = o.g[i];
        this.col[i * 3 + 2] = o.b[i];
        this.alfa[i] = o.a[i];
        this.tam[i] = o.t[i];
        this.desen[i] = o.d[i];
      }
    } else {
      const sub = Math.max(1, Math.min(6, Math.round(dt * 120)));
      const hh = dt / sub;
      // Cada partícula sigue a su lugar con un resorte que además copia la velocidad de
      // ese lugar: cuando la figura solo se mueve o gira, va pegada (sin quedarse atrás);
      // en los cambios de figura el resorte sigue dando la llegada suave.
      const inv = 1 / Math.max(dt, 1e-3);
      const vmax = 2600 * this.s;
      for (let i = 0; i < N; i++) {
        const w = 13 * this.rigidez[i];
        const k = w * w;
        const am = 2 * w;
        const ix = i * 2;
        let x = this.pos[ix];
        let y = this.pos[ix + 1];
        let vx = this.vel[ix];
        let vy = this.vel[ix + 1];
        let tvx = (o.x[i] - this.ant[ix]) * inv;
        let tvy = (o.y[i] - this.ant[ix + 1]) * inv;
        const tv = Math.hypot(tvx, tvy);
        if (tv > vmax) {
          tvx *= vmax / tv;
          tvy *= vmax / tv;
        }
        tvx *= SEGUIR;
        tvy *= SEGUIR;
        this.ant[ix] = o.x[i];
        this.ant[ix + 1] = o.y[i];
        for (let s = 0; s < sub; s++) {
          vx += ((o.x[i] - x) * k + (tvx - vx) * am) * hh;
          vy += ((o.y[i] - y) * k + (tvy - vy) * am) * hh;
          x += vx * hh;
          y += vy * hh;
        }
        this.pos[ix] = x;
        this.pos[ix + 1] = y;
        this.vel[ix] = vx;
        this.vel[ix + 1] = vy;
        this.col[i * 3] += (o.r[i] - this.col[i * 3]) * kc;
        this.col[i * 3 + 1] += (o.g[i] - this.col[i * 3 + 1]) * kc;
        this.col[i * 3 + 2] += (o.b[i] - this.col[i * 3 + 2]) * kc;
        this.alfa[i] += (o.a[i] - this.alfa[i]) * kc;
        this.tam[i] += (o.t[i] - this.tam[i]) * kc;
        this.desen[i] += (o.d[i] - this.desen[i]) * kc;
      }
    }
    // Giro de cada tetraedro: alineado en la figura (punta arriba; en el foco, al revés), suelto en el polvo
    const t = this.reloj;
    const enFoco = suave(2.72, 2.85, this.posicion) * (1 - suave(3.1, 3.3, this.posicion));
    const vuelta = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
    const kr = this.primera || quieto ? 1 : kc;
    for (let i = 0; i < N; i++) {
      const m = o.m[i];
      const j = i * 3;
      const az = this.giro0[j];
      const fx = Math.sin(az) * 0.12;
      const fy = Math.cos(az * 1.7) * 0.12;
      // en el plano: casi todos apuntan arriba, algunos girados (como en el video)
      const fz = Math.sin(az * 2.3) * 0.08 + enFoco * Math.PI;
      const px = this.giro0[j] + t * this.giroVel[j];
      const py = this.giro0[j + 1] + t * this.giroVel[j + 1];
      const pz = this.giro0[j + 2] + t * this.giroVel[j + 2];
      const ax = fx + vuelta(px - fx) * m;
      const ay = fy + vuelta(py - fy) * m;
      const az2 = fz + vuelta(pz - fz) * m;
      this.rot[j] += vuelta(ax - this.rot[j]) * kr;
      this.rot[j + 1] += vuelta(ay - this.rot[j + 1]) * kr;
      this.rot[j + 2] += vuelta(az2 - this.rot[j + 2]) * kr;
    }
    this.primera = false;
    this.msPaso = performance.now() - t0;
  }
  private msPaso = 0;

  /* ---------- Dibujo ---------- */

  dibujar() {
    const gl = this.gl;
    const N = this.N;
    const d = this.datos;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      const o = i * 14;
      d[o] = this.pos[i * 2];
      d[o + 1] = this.pos[i * 2 + 1];
      // El triangulito mide tam px de ancho (el punto, más grande, se calcula en el shader)
      d[o + 2] = this.tam[i] / 0.77;
      d[o + 3] = this.col[i * 3];
      d[o + 4] = this.col[i * 3 + 1];
      d[o + 5] = this.col[i * 3 + 2];
      // (solo la figura: las partículas sueltas no se ven)
      d[o + 6] = this.soloFigura ? this.alfa[i] * (1 - suave(0.3, 0.8, this.mOrilla(i))) : this.alfa[i];
      d[o + 7] = this.rot[i * 3];
      d[o + 8] = this.rot[i * 3 + 1];
      d[o + 9] = this.rot[i * 3 + 2];
      d[o + 10] = this.desen[i];
      d[o + 11] = this.rombo[i] * this.mOrilla(i);
      // En la figura, triángulo hueco (aristas al centro apagadas); en el polvo, tetraedro
      d[o + 12] = 0.15 + 0.75 * this.mOrilla(i);
      // Semilla fija de su forma de astilla
      d[o + 13] = (i * 0.6180339887) % 1;
    }
    // Cálculo por cuadro: el paso más este llenado (promedio móvil)
    const ms = this.msPaso + (performance.now() - t0);
    this.msCalculo += (ms - this.msCalculo) * (this.msCalculo === 0 ? 1 : 0.05);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    if (this.claro) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    const A = this.A;
    gl.enableVertexAttribArray(A.pos);
    gl.vertexAttribPointer(A.pos, 2, gl.FLOAT, false, 56, 0);
    gl.enableVertexAttribArray(A.tam);
    gl.vertexAttribPointer(A.tam, 1, gl.FLOAT, false, 56, 8);
    gl.enableVertexAttribArray(A.col);
    gl.vertexAttribPointer(A.col, 4, gl.FLOAT, false, 56, 12);
    gl.enableVertexAttribArray(A.rot);
    gl.vertexAttribPointer(A.rot, 3, gl.FLOAT, false, 56, 28);
    gl.enableVertexAttribArray(A.extra);
    gl.vertexAttribPointer(A.extra, 3, gl.FLOAT, false, 56, 40);
    if (A.sem >= 0) {
      gl.enableVertexAttribArray(A.sem);
      gl.vertexAttribPointer(A.sem, 1, gl.FLOAT, false, 56, 52);
    }
    gl.uniform2f(this.U.uRes, this.w, this.h);
    gl.uniform1f(this.U.uDpr, this.dpr);
    // Contorno: ~1.25 px en el cerebro (en px de pantalla, sea cual sea la densidad); 0.7 px del lienzo en lo demás
    gl.uniform1f(this.U.uTrazo, 0.7 + (0.82 * this.dpr - 0.7) * this.enCerebro);
    gl.uniform1f(this.U.uClaro, this.claro ? 1 : 0);
    // Halo suave (en claro no: ahí se pinta encima)
    gl.uniform1f(this.U.uHalo, this.claro ? 0 : HALO);
    gl.uniform1f(this.U.uHaloFig, 1 - 0.8 * this.enCerebro);
    gl.uniform1f(this.U.uMargen, 1.45);
    // Qué tanto se rellenan los triangulitos del polvo
    gl.uniform1f(this.U.uRelleno, this.claro ? 0.16 : 0.24);
    gl.drawArrays(gl.POINTS, 0, N);
    for (const l of [A.pos, A.tam, A.col, A.rot, A.extra]) gl.disableVertexAttribArray(l);
    if (A.sem >= 0) gl.disableVertexAttribArray(A.sem);
    // El resplandor suave de la figura (en oscuro)
    if (this.progR && !this.claro && RESPLANDOR > 0) {
      const R = this.AR;
      gl.useProgram(this.progR);
      gl.enableVertexAttribArray(R.pos);
      gl.vertexAttribPointer(R.pos, 2, gl.FLOAT, false, 56, 0);
      gl.enableVertexAttribArray(R.tam);
      gl.vertexAttribPointer(R.tam, 1, gl.FLOAT, false, 56, 8);
      gl.enableVertexAttribArray(R.col);
      gl.vertexAttribPointer(R.col, 4, gl.FLOAT, false, 56, 12);
      gl.enableVertexAttribArray(R.extra);
      gl.vertexAttribPointer(R.extra, 3, gl.FLOAT, false, 56, 40);
      gl.uniform2f(this.UR.uRes, this.w, this.h);
      gl.uniform1f(this.UR.uDpr, this.dpr);
      gl.uniform1f(this.UR.uAncho, 4.2);
      gl.uniform1f(this.UR.uFuerza, RESPLANDOR * (1 - 0.72 * this.enCerebro));
      gl.drawArrays(gl.POINTS, 0, N);
      for (const l of [R.pos, R.tam, R.col, R.extra]) gl.disableVertexAttribArray(l);
    }
    this.dibujarTetras();
  }

  /** Cuánto es polvo la partícula i (0 = en la figura, 1 = suelta). */
  private mOrilla(i: number) {
    return Math.min(1, Math.max(0, this.o1.m[i]));
  }

  /** Los fragmentos sueltos que flotan (lienzo 2D): triangulitos chiquitos, con paralaje según el scroll del video. */
  private dibujarTetras() {
    const ctx = this.ctx2;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.soloFigura) return;
    ctx.lineJoin = "round";
    const t = this.reloj;
    const s = this.s;
    const sv = scrollVideo(this.objetivo);
    for (const te of this.tetras) {
      const yv = te.y - (sv - te.ancla) * te.k;
      const x = te.x * this.sx + Math.sin(t * 0.2 + te.g0[0]) * 8 * s;
      const y = yv * this.sy + Math.cos(t * 0.17 + te.g0[1]) * 6 * s;
      if (y < -90 || y > this.h + 90) continue;
      const ay = te.g0[0] + t * te.gv[0];
      const ax = te.g0[1] + t * te.gv[1];
      const az = te.g0[2] + t * te.gv[2];
      // Cada uno es un triangulito chiquito de lados desiguales, relleno y con borde, que gira y se
      // voltea (se aplana) despacio
      const i = this.tetras.indexOf(te);
      if (!this.formasTetras[i]) {
        const r = azar(1009 + i * 97);
        this.formasTetras[i] = [0, 2.094, 4.189].map((g) => {
          const a = g + (r() - 0.5) * 0.7;
          const k = 0.72 + r() * 0.45;
          return [Math.cos(a) * k, Math.sin(a) * k];
        });
      }
      // En el inicio, un poco más suaves y con menos resplandor (SUAVE)
      const color = this.suave && !this.claro ? (SUAVE.tetras[te.color] ?? te.color) : te.color;
      ctx.globalAlpha = te.alfa * (this.claro ? 0.7 : 1) * (this.suave ? SUAVE.tetrasAlfa : 1);
      const trazo = this.claro && te.color === "#d9d4e8" ? "#8a83a3" : color;
      const tam = te.tam * s * 0.36;
      const c = Math.cos(az + ay * 0.3);
      const sn = Math.sin(az + ay * 0.3);
      const k = 0.35 + 0.65 * Math.abs(Math.cos(ax));
      ctx.beginPath();
      this.formasTetras[i].forEach(([vx, vy], n) => {
        const yy = vy * k;
        const px = x + (vx * c - yy * sn) * tam;
        const py = y + (vx * sn + yy * c) * tam;
        if (n) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = trazo;
      const base = ctx.globalAlpha;
      ctx.globalAlpha = base * (this.claro ? 0.22 : 0.3);
      ctx.shadowBlur = 0;
      ctx.fill();
      ctx.globalAlpha = base;
      ctx.strokeStyle = trazo;
      ctx.lineWidth = 1.3 * Math.max(0.8, s);
      ctx.shadowColor = this.claro ? "transparent" : trazo;
      ctx.shadowBlur = this.claro ? 0 : this.suave ? SUAVE.tetrasResplandor : 6;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  destruir() {
    this.gl.deleteBuffer(this.buf);
    this.gl.deleteProgram(this.prog);
    if (this.progR) this.gl.deleteProgram(this.progR);
  }
}
