"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { CAMBIO_RIO, marca, salidaReciente } from "./cambioAcceso";
import { crearAstilla, dibujarAstilla, type Astilla } from "@/components/escena/figuras/astilla";
import {
  OSCURO,
  azar,
  brillo,
  cajaJusta,
  curva,
  gauss,
  ruidoSimplex,
  type Caja,
  type P,
} from "@/components/inicio-dala/FlujoInfo";

/* =====================================================================
   EL RÍO DE ACCESO (celular, ≤767 px): la parte de arriba de entrar y crear
   cuenta. Hace el papel de los listones del video que mandó el dueño (21 dic),
   pero con el río de partículas de la portada: el mismo polvo en hebras, las
   líneas de fragmentos con pulsos de luz, los asteroides y los destellos, con
   los mismos colores (ámbar, lavanda, gris claro y turquesa) sobre negro.
   - Entrar: el río cruza la cabecera de izquierda a derecha, en una S suave
     que sube hacia la derecha (como las ondas del video).
   - La entrada: cada hebra llega girando desde abajo a la izquierda (empieza
     parada, fuera de la pantalla a la derecha) y se acuesta en su lugar; cada
     una un poco después que la otra, así se abre en abanico como en el video.
     Antes de empezar a girar no se ve nada (aparece en el primer tercio del giro).
     Va al mismo tiempo que las animaciones de acceso.css (las lee de ahí).
   - Crear cuenta: el río gira a la esquina de arriba a la derecha, en diagonal.
     Al pasar de una página a la otra sin recargar, gira de una pose a la otra.
   - Detrás del título y del texto, las partículas casi se apagan (se leen
     siempre). Con «reducir movimiento», se queda quieto. Solo dibuja con la
     pestaña a la vista y menos partículas que la portada (es un celular).
   ===================================================================== */

export type PoseRio = "entrar" | "crear";

/** Muestras del cauce. */
const M = 420;
/** Qué tan visible es cada partícula según qué tan lejos está del centro de su hebra. */
const ALFA = [0.8, 0.5, 0.28];
/** Cuadrícula del remolino (px). */
const CEL = 28;
const VELO_MINIMO = 0.12;
const PLUMA = 36;
/** Hebras (cada una es una «capa» que gira con su propio retraso). */
const K = 3;

/** Una pose: giro (grados, como las manecillas) alrededor de un punto (fracción del ancho y del alto). */
type Pose = { ang: number; px: number; py: number };
const POSES: Record<PoseRio, Pose> = {
  entrar: { ang: 0, px: -0.08, py: 1.02 },
  crear: { ang: 50, px: 0.57, py: 0.19 },
};

/** Curva de tiempo como cubic-bezier de CSS (x1, y1, x2, y2). */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const xDe = (t: number) => ((ax * t + bx) * t + cx) * t;
  const yDe = (t: number) => ((ay * t + by) * t + cy) * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      const v = xDe(t);
      if (Math.abs(v - x) < 1e-4) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return yDe(t);
  };
}
/** Curva suave para cuando el río cambia de pose entre entrar y crear cuenta. */
const SUAVE = bezier(0.25, 0.7, 0.2, 1);
/** Curva con la que el río entra fluyendo desde la izquierda al abrir. */
const LLEGA = bezier(0.3, 0, 0.2, 1);

/** La entrada (s desde el primer cuadro): el río no gira, entra fluyendo de izquierda a derecha cuando sube la hoja. */
const INTRO = { inicio: 2.2, dura: 1.3 };
const CAMBIO = { paso: 0.06, dura: CAMBIO_RIO };
/** En el servidor no hay pantalla: ahí basta useEffect (no se usa). */
const useAntesDePintar = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Particula = { s: number; k: number; u: number; jit: number; v: number; tam: number; grupo: number };
type Linea = { f: number; p: number; a: number; vel: number; color: number; pulso: number; k: number; o: Float32Array };
type PuntoLinea = { l: number; s: number; j: number; tam: number };
type Asteroide = { s: number; lat: number; v: number; tam: number; color: number; a: number; b: number; va: number; vb: number; k: number; forma: Astilla };
type Destello = { k: number; s: number; u: number; v: number; fase: number; vel: number; color: number; tam: number };

/**
 * Las partículas, líneas, astillas y destellos del río. Se arman UNA vez y se
 * comparten: al pasar de «Entrar» a «Crear cuenta» (o al revés) el río nuevo
 * sigue con las mismas partículas donde iban y no vuelve a armarlo todo (eso
 * frenaba el primer cuadro de la página que llega).
 */
function armarRio() {
  const ruido = ruidoSimplex(5);
  const r = azar(11);
  const T = OSCURO;
  const hebras = Array.from({ length: K }, (_, k) => ({
    f1: 1.1 + r() * 0.9,
    f2: 2.3 + r() * 1.4,
    f3: 1.4 + r() * 1.2,
    p1: (k / K) * Math.PI * 2 + r() * 0.6,
    p2: r() * Math.PI * 2,
    p3: r() * Math.PI * 2,
    w1: 0.09 + r() * 0.08,
    w2: 0.06 + r() * 0.07,
  }));
  const principal = [0, 1, 2];
  const otro = () => {
    const c = r();
    return c < 0.5 ? 0 : c < 0.78 ? 1 : c < 0.93 ? 2 : 3;
  };
  const parts: Particula[] = Array.from({ length: 7000 }, () => {
    const k = Math.floor(r() * K);
    let u = gauss(r);
    const q = r();
    if (q < 0.04) u *= 3.5 + r() * 1.5;
    else if (q < 0.15) u *= 2.2;
    const lejos = Math.abs(u);
    const banda = lejos < 1 ? 0 : lejos < 2 ? 1 : 2;
    const color = r() < 0.65 ? principal[k] : otro();
    return {
      s: r(),
      k,
      u,
      jit: 0.8 + r() * 0.4,
      v: 0,
      tam: banda === 0 ? 1.4 + r() * 1 : banda === 1 ? 1.2 + r() * 0.6 : 1 + r() * 0.5,
      grupo: banda * 4 + color,
    };
  });
  parts.sort((a, b) => a.k - b.k || a.grupo - b.grupo);
  const lineas: Linea[] = Array.from({ length: 3 }, (_, l) => ({
    f: 1.3 + r() * 1.9,
    p: r() * Math.PI * 2,
    a: 0.3 + r() * 0.5,
    vel: 34 + r() * 22,
    color: [0, 1, 3][l],
    pulso: 1.7 + r() * 0.6,
    k: l % K,
    o: new Float32Array(M),
  }));
  const puntosLinea: PuntoLinea[] = [];
  lineas.forEach((_, l) => {
    for (let n = 0; n < 700; n++) puntosLinea.push({ l, s: r(), j: gauss(r) * 0.7, tam: 1.3 + r() * 0.6 });
  });
  puntosLinea.sort((a, b) => a.l - b.l);
  const asteroides: Asteroide[] = Array.from({ length: 24 }, () => {
    const z = r();
    return {
      s: r(),
      lat: Math.max(-1.3, Math.min(1.3, gauss(r) * 0.6)),
      v: 11 + r() * 14,
      tam: 7 + z * z * 13,
      color: otro(),
      a: r() * Math.PI * 2,
      b: r() * Math.PI * 2,
      va: (r() - 0.5) * 1.2,
      vb: (r() - 0.5) * 0.9,
      k: Math.floor(r() * K),
      forma: crearAstilla(r),
    };
  });
  const destellos: Destello[] = Array.from({ length: 48 }, () => ({
    k: Math.floor(r() * K),
    s: r(),
    u: gauss(r) * 0.9,
    v: 16 + r() * 16,
    fase: r() * Math.PI * 2,
    vel: 0.8 + r() * 1.6,
    color: otro(),
    tam: 12 + r() * 10,
  }));
  const sprites = T.colores.map(brillo);
  return { ruido, hebras, parts, lineas, puntosLinea, asteroides, destellos, sprites, tiempo: 0 };
}
let rioArmado: ReturnType<typeof armarRio> | null = null;
/**
 * El lienzo también es uno solo: al pasar de una página a la otra se mueve a la
 * cabecera nueva con su dibujo puesto (no se crea otro en blanco ni se vuelve a
 * reservar su memoria, que era lo que frenaba el cambio de página).
 */
let lienzo: HTMLCanvasElement | null = null;
/** En crear cuenta la cabecera mide esto menos (acceso.css): el río se mide como en entrar para no saltar. */
const CREAR_MENOS = 48;

export function RioAcceso({
  pose,
  entrada,
  desde,
  cuadro,
}: {
  pose: PoseRio;
  /** Cómo arranca la página (como en MarcoAcceso). */
  entrada?: string;
  /** Si se viene de la otra página sin recargar: su pose. */
  desde?: PoseRio;
  /** Congelar la entrada en este segundo (solo para revisarla). */
  cuadro?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Antes de pintar: al llegar de la otra página el río ya está en su lugar en el primer cuadro (sin parpadeo)
  useAntesDePintar(() => {
    const lugar = ref.current;
    if (!lugar) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const nuevo = !lienzo;
    const cv = (lienzo ??= document.createElement("canvas"));
    if (cv.parentElement !== lugar) lugar.appendChild(cv);
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    marca("rio-ini");
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const T = OSCURO;

    // ---- El reloj de la entrada: el mismo de las animaciones de CSS ----
    const montado = performance.now();
    const hoja = cv.closest(".acc")?.querySelector<HTMLElement>(".acc__hoja");
    const animHoja = hoja?.getAnimations?.()[0];
    /** Segundos desde el primer cuadro de la entrada (si no hay animación, ya terminó). */
    const tiempoEntrada = () => {
      if (typeof cuadro === "number") return cuadro;
      if (animHoja && typeof animHoja.currentTime === "number") return animHoja.currentTime / 1000;
      return 99;
    };
    /** Hasta dónde ha llegado el río al abrir (fracción del ancho; 2 = todo). */
    let frente = 2;
    /** El giro de una pose a otra: empieza al tocar el enlace (en la página que se va) y sigue en la nueva. */
    const giroEnCurso = () => {
      const sal = salidaReciente();
      if (sal && (sal.de === pose || (entrada === "cambio" && sal.a === pose)))
        return { de: POSES[sal.de], a: POSES[sal.a], inicio: sal.inicio };
      if (entrada === "cambio" && desde) return { de: POSES[desde], a: POSES[pose], inicio: montado };
      return null;
    };
    const poseDe = (k: number): Pose => {
      const fin = POSES[pose];
      if (quieto) return fin;
      const g = giroEnCurso();
      if (!g) return fin;
      const t = ((performance.now() - g.inicio) / 1000 - CAMBIO.paso * k) / CAMBIO.dura;
      const e = SUAVE(Math.max(0, Math.min(1, t)));
      return {
        ang: g.de.ang + (g.a.ang - g.de.ang) * e,
        px: g.de.px + (g.a.px - g.de.px) * e,
        py: g.de.py + (g.a.py - g.de.py) * e,
      };
    };
    const avanzaFrente = () => {
      if (quieto || entrada !== "intro") {
        frente = 2;
        return;
      }
      const t = (tiempoEntrada() - INTRO.inicio) / INTRO.dura;
      frente = t <= 0 ? -1 : -0.35 + 1.75 * LLEGA(Math.min(1, t));
    };
    /** Lo que aún no llega se apaga con un borde suave (nada de giros). */
    const llega = (x: number) => {
      if (frente >= 1.4) return 1;
      const d = (frente * W - x) / (0.35 * W);
      return d <= 0 ? 0 : d >= 1 ? 1 : d * d * (3 - 2 * d);
    };

    // ---- Lo que se dibuja ----
    let W = 0;
    let H = 0;
    let dpr = 1;
    let cabeza = 1;
    let medio = 1;
    let largo = 1;
    const BX = new Float32Array(M);
    const BY = new Float32Array(M);
    const BNX = new Float32Array(M);
    const BNY = new Float32Array(M);
    const LX = new Float32Array(M);
    const LY = new Float32Array(M);
    const LNX = new Float32Array(M);
    const LNY = new Float32Array(M);
    const HW = new Float32Array(M);
    const OK = Array.from({ length: K }, () => new Float32Array(M));
    const SK = Array.from({ length: K }, () => new Float32Array(M));
    let textos: Caja[] = [];

    const datos = (rioArmado ??= armarRio());
    const { ruido, hebras, parts, lineas, puntosLinea, asteroides, destellos, sprites } = datos;

    const medir = () => {
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W || !H) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      // Solo si cambió el tamaño (cambiarlo borra el dibujo y reserva memoria otra vez)
      const cw = Math.round(W * dpr);
      const ch = Math.round(H * dpr);
      if (cv.width !== cw) cv.width = cw;
      if (cv.height !== ch) cv.height = ch;
      const cab = lugar.parentElement;
      cabeza = cab ? cab.offsetHeight + (pose === "crear" ? CREAR_MENOS : 0) : H * 0.46;
      medio = cabeza * 0.23;
      // El cauce de entrar: cruza la cabecera de izquierda a derecha y sube un poco hacia la derecha
      const yc = cabeza * 0.4;
      // Muy largo a los lados: al girar en la entrada, sus puntas nunca se ven (la mayoría de
      // las partículas va fuera de la pantalla y no se dibuja)
      const pts: P[] = [
        { x: -W * 2.6, y: yc + cabeza * 0.62 },
        { x: -W * 1.1, y: yc + cabeza * 0.34 },
        { x: W * 0.1, y: yc + cabeza * 0.09 },
        { x: W * 0.5, y: yc - cabeza * 0.01 },
        { x: W * 0.9, y: yc - cabeza * 0.1 },
        { x: W * 2.1, y: yc - cabeza * 0.22 },
        { x: W * 3.2, y: yc - cabeza * 0.26 },
      ];
      const ruta = curva(pts);
      const acum = [0];
      for (let i = 1; i < ruta.length; i++) acum.push(acum[i - 1] + Math.hypot(ruta[i].x - ruta[i - 1].x, ruta[i].y - ruta[i - 1].y));
      largo = acum[acum.length - 1] || 1;
      let j = 0;
      for (let m = 0; m < M; m++) {
        const d = (m / (M - 1)) * largo;
        while (j < acum.length - 2 && acum[j + 1] < d) j++;
        const seg = acum[j + 1] - acum[j] || 1;
        const k = (d - acum[j]) / seg;
        BX[m] = ruta[j].x + (ruta[j + 1].x - ruta[j].x) * k;
        BY[m] = ruta[j].y + (ruta[j + 1].y - ruta[j].y) * k;
      }
      for (let m = 0; m < M; m++) {
        const a = Math.max(0, m - 1);
        const b = Math.min(M - 1, m + 1);
        const tx = BX[b] - BX[a];
        const ty = BY[b] - BY[a];
        const l = Math.hypot(tx, ty) || 1;
        BNX[m] = -ty / l;
        BNY[m] = tx / l;
      }
      // Detrás del título y del texto, el río casi se apaga
      const marco = lugar.parentElement;
      const sy = window.scrollY;
      textos = marco
        ? [...marco.querySelectorAll<HTMLElement>(".acc__titulo, .acc__texto")].map((el) => cajaJusta(el, sy)).filter((c): c is Caja => c !== null)
        : [];
    };

    const cauce = (tiempo: number) => {
      const dos = Math.PI * 2;
      for (let m = 0; m < M; m++) {
        const s = m / (M - 1);
        const a =
          cabeza * (0.07 * Math.sin(dos * 0.95 * s + 0.1 + 0.11 * tiempo) + 0.025 * Math.sin(dos * 1.7 * s + 2.1 - 0.07 * tiempo));
        LX[m] = BX[m] + BNX[m] * a;
        LY[m] = BY[m] + BNY[m] * a;
        HW[m] = medio * (0.88 + 0.12 * Math.sin(dos * 1.3 * s + 0.8 + 0.06 * tiempo));
      }
      for (let m = 0; m < M; m++) {
        const a = Math.max(0, m - 1);
        const b = Math.min(M - 1, m + 1);
        const tx = LX[b] - LX[a];
        const ty = LY[b] - LY[a];
        const l = Math.hypot(tx, ty) || 1;
        LNX[m] = -ty / l;
        LNY[m] = tx / l;
      }
      for (let k = 0; k < K; k++) {
        const h = hebras[k];
        for (let m = 0; m < M; m++) {
          const s = m / (M - 1);
          OK[k][m] = HW[m] * 0.56 * (0.62 * Math.sin(dos * h.f1 * s + h.p1 + h.w1 * tiempo) + 0.38 * Math.sin(dos * h.f2 * s + h.p2 - h.w2 * tiempo));
          SK[k][m] = HW[m] * (0.13 + 0.05 * Math.sin(dos * h.f3 * s + h.p3 + 0.05 * tiempo));
        }
      }
      for (const l of lineas) {
        for (let m = 0; m < M; m++) l.o[m] = HW[m] * l.a * Math.sin(dos * l.f * (m / (M - 1)) + l.p + 0.05 * tiempo);
      }
    };

    // Un punto del cauce (base), luego girado con la pose de su hebra
    let ii = 0;
    let ww = 0;
    let px = 0;
    let py = 0;
    const indice = (s: number) => {
      const f = s * (M - 1);
      ii = Math.min(M - 2, f | 0);
      ww = f - ii;
    };
    const en = (arr: Float32Array) => arr[ii] + (arr[ii + 1] - arr[ii]) * ww;
    const giro = Array.from({ length: K }, () => ({ c: 1, s: 0, ox: 0, oy: 0 }));
    const colocar = (lat: number, k: number) => {
      const x = en(LX) + en(LNX) * lat;
      const y = en(LY) + en(LNY) * lat;
      const g = giro[k];
      const dx = x - g.ox;
      const dy = y - g.oy;
      px = g.ox + dx * g.c - dy * g.s;
      py = g.oy + dx * g.s + dy * g.c;
    };
    let GDX = new Float32Array(0);
    let GDY = new Float32Array(0);
    let gw = 0;
    let gh = 0;
    const remolino = (k: number) => {
      const fx = Math.min(gw - 1.001, Math.max(0, (px + 2 * CEL) / CEL));
      const fy = Math.min(gh - 1.001, Math.max(0, (py + 2 * CEL) / CEL));
      const ix = fx | 0;
      const iy = fy | 0;
      const ax = fx - ix;
      const ay = fy - iy;
      const n0 = iy * gw + ix;
      const n1 = n0 + gw;
      px += ((GDX[n0] * (1 - ax) + GDX[n0 + 1] * ax) * (1 - ay) + (GDX[n1] * (1 - ax) + GDX[n1 + 1] * ax) * ay) * k;
      py += ((GDY[n0] * (1 - ax) + GDY[n0 + 1] * ax) * (1 - ay) + (GDY[n1] * (1 - ax) + GDY[n1 + 1] * ax) * ay) * k;
    };
    const velo = (x: number, y: number) => {
      const l = llega(x);
      if (!l) return 0;
      let f = 1;
      for (const c of textos) {
        const dx = Math.max(c.x0 - x, 0, x - c.x1);
        const dy = Math.max(c.y0 - y, 0, y - c.y1);
        if (dx >= PLUMA || dy >= PLUMA) continue;
        const d = Math.hypot(dx, dy) / PLUMA;
        if (d >= 1) continue;
        const v = VELO_MINIMO + (1 - VELO_MINIMO) * d * d * (3 - 2 * d);
        if (v < f) f = v;
      }
      return f * l;
    };
    const fuera = () => py < -30 || py > H + 30 || px < -30 || px > W + 30;

    let raf = 0;
    let antes = performance.now();
    // El reloj del río sigue de una página a la otra (las partículas son las mismas)
    let tiempo = datos.tiempo;
    const dibujar = (ahora: number) => {
      raf = requestAnimationFrame(dibujar);
      if (!W || !H) return;
      const paso = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      const dt = quieto ? 0 : paso;
      tiempo += dt;
      datos.tiempo = tiempo;
      cauce(tiempo);
      avanzaFrente();
      for (let k = 0; k < K; k++) {
        const p = poseDe(k);
        const a = (p.ang * Math.PI) / 180;
        giro[k] = { c: Math.cos(a), s: Math.sin(a), ox: p.px * W, oy: p.py * H };
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = T.luz;

      // El remolino (el mismo de la portada, más suave)
      const fr = 1 / 120;
      const e = 0.04;
      const amp = 4.5;
      const tx = tiempo * 0.05;
      const ty = -tiempo * 0.035;
      gw = Math.ceil((W + 4 * CEL) / CEL) + 1;
      gh = Math.ceil((H + 4 * CEL) / CEL) + 1;
      if (GDX.length !== gw * gh) {
        GDX = new Float32Array(gw * gh);
        GDY = new Float32Array(gw * gh);
      }
      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          const qx = (gx * CEL - 2 * CEL) * fr + tx;
          const qy = (gy * CEL - 2 * CEL) * fr + ty;
          const c = ruido(qx, qy);
          const n = gy * gw + gx;
          GDX[n] = ((ruido(qx, qy + e) - c) / e) * amp;
          GDY[n] = (-(ruido(qx + e, qy) - c) / e) * amp;
        }
      }

      // El polvo de las hebras
      let grupo = -1;
      for (const p of parts) {
        p.s += (p.v * dt) / largo;
        if (p.s >= 1) p.s -= 1;
        if (p.grupo !== grupo) {
          grupo = p.grupo;
          ctx.fillStyle = T.colores[grupo % 4];
        }
        indice(p.s);
        const lat = en(OK[p.k]) + p.u * en(SK[p.k]);
        const rel = Math.min(1, Math.abs(lat) / (HW[ii] || 1));
        p.v = 24 * p.jit * (1 - 0.7 * rel * rel);
        colocar(lat, p.k);
        if (fuera()) continue;
        remolino(1);
        ctx.globalAlpha = ALFA[grupo >> 2] * T.fuerza * velo(px, py);
        ctx.fillRect(px - p.tam / 2, py - p.tam / 2, p.tam, p.tam);
      }

      // Las líneas de fragmentos con pulsos de luz
      let lineaActual = -1;
      for (const q of puntosLinea) {
        const l = lineas[q.l];
        q.s += (l.vel * dt) / largo;
        if (q.s >= 1) q.s -= 1;
        if (q.l !== lineaActual) {
          lineaActual = q.l;
          ctx.fillStyle = T.colores[l.color];
        }
        indice(q.s);
        colocar(en(l.o) + q.j, l.k);
        if (fuera()) continue;
        remolino(0.5);
        const f = velo(px, py);
        if (f < 0.2) continue;
        const d = (((q.s * largo - tiempo * l.vel * l.pulso) % 520) + 520) % 520;
        const luz = d < 150 ? 1 - d / 150 : 0;
        ctx.globalAlpha = Math.min(1, 0.5 + 0.55 * luz) * T.fuerza * f;
        const t = q.tam * (1 + 0.7 * luz);
        ctx.fillRect(px - t / 2, py - t / 2, t, t);
      }

      // Los asteroides
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const a of asteroides) {
        a.s += (a.v * dt) / largo;
        if (a.s >= 1) a.s -= 1;
        a.a += a.va * dt;
        a.b += a.vb * dt;
        indice(a.s);
        colocar(a.lat * HW[ii], a.k);
        if (fuera()) continue;
        remolino(1);
        const f = velo(px, py);
        if (f < 0.45) continue;
        ctx.globalAlpha = T.fuerza * f;
        dibujarAstilla(ctx, a.forma, px, py, a.tam * 0.6, a.a, a.b, a.a * 0.4, T.colores[a.color], 0.24, 0.9, 1.1);
      }

      // Los destellos
      for (const d of destellos) {
        d.s += (d.v * dt) / largo;
        if (d.s >= 1) d.s -= 1;
        const b = Math.sin(tiempo * d.vel + d.fase);
        if (b <= 0.2) continue;
        indice(d.s);
        colocar(en(OK[d.k]) + d.u * en(SK[d.k]), d.k);
        if (fuera()) continue;
        remolino(1);
        const f = velo(px, py);
        if (f < 0.2) continue;
        ctx.globalAlpha = b * b * b * T.fuerza * f;
        ctx.drawImage(sprites[d.color], px - d.tam / 2, py - d.tam / 2, d.tam, d.tam);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    };

    marca("rio-armado");
    medir();
    marca("rio-medido");
    const ro = new ResizeObserver(() => {
      marca("rio-ro");
      medir();
    });
    ro.observe(lugar);
    if (lugar.parentElement) ro.observe(lugar.parentElement);
    void document.fonts?.ready.then(medir);
    const alVisibilidad = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        antes = performance.now();
        raf = requestAnimationFrame(dibujar);
      }
    };
    document.addEventListener("visibilitychange", alVisibilidad);
    // Si el lienzo es nuevo, el primer cuadro ya, antes de que se pinte la página;
    // si viene de la otra página, ya trae su dibujo y sigue en el próximo cuadro
    if (nuevo) dibujar(performance.now());
    else raf = requestAnimationFrame(dibujar);
    marca("rio-dibujado");
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", alVisibilidad);
    };
  }, [pose, entrada, desde, cuadro]);

  return <div ref={ref} className="acc__rio" aria-hidden="true" />;
}
