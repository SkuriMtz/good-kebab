// Piezas comunes del video «Así se usa Atendel».
// Los colores, letras y radios salen del panel de Atendel (panel.css / globals.css):
// lienzo #0f0f0f, texto #e8e8e8 / #a3a3a3, azul de acción #0071e3, Geist y Geist Mono.
import React, { useContext, useEffect, useState } from 'react';
import { AbsoluteFill, Easing, Img, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { mulberry32 } from '../lib/rand';

export const C = {
  negro: '#000000',
  lienzo: '#0f0f0f',
  menu: '#141414',
  caja: '#232323',
  tarjeta: '#171717',
  borde: '#343434',
  texto: '#e8e8e8',
  texto2: '#a3a3a3',
  accion: '#0071e3',
  enlace: '#4ea1ff',
  agentes: ['#ff8a6b', '#7fb2ff', '#5fd09f', '#f6c64a'],
};
export const SANS = 'Geist, system-ui, sans-serif';
/** Más lento: cuántos cuadros reales dura cada cuadro del diseño (video «cine»; 1 = igual). */
export const Ritmo = React.createContext(1);
/** El cuadro actual en unidades del diseño (con Ritmo > 1, todo se mueve más despacio). */
export const useCuadro = () => useCurrentFrame() / useContext(Ritmo);
export const MONO = '"Geist Mono", ui-monospace, monospace';

export const CL = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const SALIDA = Easing.out(Easing.poly(5)); // quint-out (blur-slide)
export const rampa = (f: number, desde: number, dur: number, ease: (t: number) => number = SALIDA) =>
  interpolate(f, [desde, desde + dur], [0, 1], { ...CL, easing: ease });

// ---------------------------------------------------------------- fuentes
const CSS_FUENTES = `
@font-face{font-family:Geist;src:url(${staticFile('fuentes/GeistVF.woff2')}) format('woff2');font-weight:100 900;}
@font-face{font-family:'Geist Mono';src:url(${staticFile('fuentes/GeistMonoVF.woff2')}) format('woff2');font-weight:100 900;}
`;
export const Fuentes: React.FC = () => {
  const [h] = useState(() => delayRender('fuentes'));
  useEffect(() => {
    Promise.all([document.fonts.load('400 40px Geist'), document.fonts.load('500 40px Geist'), document.fonts.load('400 20px "Geist Mono"')])
      .then(() => continueRender(h))
      .catch(() => continueRender(h));
  }, [h]);
  return <style>{CSS_FUENTES}</style>;
};

// ---------------------------------------------------------------- cámara 2.5D sobre una captura
export type Clave = { f: number; cx: number; cy: number; z: number; ay?: number; ease?: (t: number) => number };
export type Cam = { cx: number; cy: number; z: number; ay: number };
// cursor-flyover: in-out asimétrico, arranque decidido y llegada suave
export const EASE_CAM = Easing.bezier(0.55, 0, 0.18, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function camara(keys: Clave[], f: number): Cam {
  let a = keys[0];
  let b = keys[keys.length - 1];
  if (f <= a.f) b = a;
  else if (f >= b.f) a = b;
  else
    for (let i = 0; i < keys.length - 1; i++) {
      if (f >= keys[i].f && f <= keys[i + 1].f) {
        a = keys[i];
        b = keys[i + 1];
        break;
      }
    }
  const t = a === b ? 1 : interpolate(f, [a.f, b.f], [0, 1], { ...CL, easing: b.ease ?? EASE_CAM });
  return { cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), z: lerp(a.z, b.z, t), ay: lerp(a.ay ?? 450, b.ay ?? 450, t) };
}
/** De la página a la pantalla; con `marco`, la página se ve dentro de esa ventana. */
export const aPantalla = (cam: Cam, x: number, y: number, m?: Rect) =>
  m
    ? { x: m.x + m.w / 2 + (x - cam.cx) * cam.z, y: m.y + cam.ay * (m.h / 1080) + (y - cam.cy) * cam.z }
    : { x: 960 + (x - cam.cx) * cam.z, y: cam.ay + (y - cam.cy) * cam.z };
/** La ventana donde se ven las pantallas (el título va debajo y no tapa nada). */
export const MARCO: Rect = { x: 120, y: 48, w: 1680, h: 840 };

/** Mundo de la página (coordenadas CSS de la captura) visto por la cámara; con `marco`, dentro de una ventana. */
export const Pagina: React.FC<{ cam: Cam; fondo?: string; children: React.ReactNode; style?: React.CSSProperties; marco?: Rect }> = ({ cam, fondo = C.lienzo, children, style, marco }) => {
  const w = marco?.w ?? 1920;
  const h = marco?.h ?? 1080;
  const mundo = (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        transformOrigin: '0 0',
        transform: `translate(${w / 2 - cam.cx * cam.z}px, ${cam.ay * (h / 1080) - cam.cy * cam.z}px) scale(${cam.z})`,
      }}
    >
      {children}
    </div>
  );
  if (!marco) return <AbsoluteFill style={{ background: fondo, overflow: 'hidden', ...style }}>{mundo}</AbsoluteFill>;
  return (
    <div
      style={{
        position: 'absolute',
        left: marco.x,
        top: marco.y,
        width: w,
        height: h,
        borderRadius: 20,
        overflow: 'hidden',
        background: fondo,
        boxShadow: '0 0 0 1px rgba(255,255,255,0.09), 0 40px 90px rgba(0,0,0,0.55)',
        ...style,
      }}
    >
      {mundo}
    </div>
  );
};

export type Rect = { x: number; y: number; w: number; h: number };

/** Idioma del video: en inglés, las capturas salen de public/tex-en (capturar-en.mjs). */
export const Idioma = React.createContext<'es' | 'en'>('es');
export const useEn = () => useContext(Idioma) === 'en';
export const useTex = (tex: string) => staticFile(`${useEn() ? 'tex-en' : 'tex'}/${tex}.png`);

/** Una captura completa (2x) dibujada a su tamaño CSS. */
export const Textura: React.FC<{ tex: string; alto?: number; opacity?: number }> = ({ tex, alto = 1080, opacity = 1 }) => (
  <Img src={useTex(tex)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: alto, opacity }} />
);

/** Recorte de una captura, en su lugar exacto (para moverlo, revelarlo o encimarlo). */
export const Recorte: React.FC<{ tex: string; r: Rect; alto?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ tex, r, alto = 1080, style, children }) => (
  <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, overflow: 'hidden', ...style }}>
    <Img src={useTex(tex)} style={{ position: 'absolute', left: -r.x, top: -r.y, width: 1920, height: alto, maxWidth: 'none' }} />
    {children}
  </div>
);

export const Parche: React.FC<{ r: Rect; color: string; style?: React.CSSProperties }> = ({ r, color, style }) => (
  <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, background: color, ...style }} />
);

/** Velo que oscurece todo menos un hueco (para enfocar un renglón). */
export const Foco: React.FC<{ hueco: Rect; opacidad: number; color?: string; radio?: number }> = ({ hueco, opacidad, color = 'rgba(15,15,15,0.66)', radio = 10 }) =>
  opacidad <= 0 ? null : (
    <div
      style={{
        position: 'absolute',
        left: hueco.x,
        top: hueco.y,
        width: hueco.w,
        height: hueco.h,
        borderRadius: radio,
        boxShadow: `0 0 0 4000px ${color}`,
        opacity: opacidad,
        pointerEvents: 'none',
      }}
    />
  );

// ---------------------------------------------------------------- texto que entra palabra por palabra (blur-slide)
export const Palabras: React.FC<{
  texto: string;
  desde: number;
  gap?: number;
  dur?: number;
  dy?: number;
  blur?: number;
  style?: React.CSSProperties;
  centrado?: boolean;
}> = ({ texto, desde, gap = 4, dur = 22, dy = 0.38, blur = 18, style, centrado }) => {
  const f = useCuadro();
  const palabras = texto.split(' ');
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: '0.28em', justifyContent: centrado ? 'center' : 'flex-start', ...style }}>
      {palabras.map((w, i) => {
        const p = rampa(f, desde + i * gap, dur);
        return (
          <span key={i} style={{ display: 'inline-block', opacity: p, transform: `translateY(${(1 - p) * dy}em)`, filter: p < 1 ? `blur(${(1 - p) * blur}px)` : undefined }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------- la marca (cuatro círculos, uno por agente)
export const Marca: React.FC<{ tam: number; style?: React.CSSProperties }> = ({ tam, style }) => (
  <svg viewBox="0 0 100 100" width={tam} height={tam} style={style}>
    {[
      [28, 28],
      [72, 28],
      [28, 72],
      [72, 72],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={19} fill={C.agentes[i]} />
    ))}
  </svg>
);

// ---------------------------------------------------------------- fragmentos discretos al fondo (lecciones 7, 11 y 13)
export const Fragmentos: React.FC<{ opacidad?: number; semilla?: number }> = ({ opacidad = 1, semilla = 7 }) => {
  const f = useCuadro();
  const r = mulberry32(semilla);
  const piezas = Array.from({ length: 34 }, () => ({ x: r() * 1920, y: r() * 1080, s: 5 + r() * 9, o: 0.1 + r() * 0.2, rot: r() * 360, v: (r() - 0.5) * 0.5, fase: r() * 6.28 }));
  return (
    <AbsoluteFill style={{ opacity: opacidad, pointerEvents: 'none' }}>
      <svg width={1920} height={1080}>
        {piezas.map((p, i) => {
          const x = p.x + Math.sin(f / 90 + p.fase) * 14 + f * p.v * 0.3;
          const y = p.y + Math.cos(f / 110 + p.fase) * 10 - f * 0.12;
          const yy = ((y % 1080) + 1080) % 1080;
          return (
            <polygon
              key={i}
              points={`0,${-p.s} ${p.s * 0.87},${p.s * 0.5} ${-p.s * 0.87},${p.s * 0.5}`}
              transform={`translate(${x} ${yy}) rotate(${p.rot + f * p.v})`}
              fill="none"
              stroke={C.texto}
              strokeWidth={1.2}
              opacity={p.o}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- cursor (en pantalla; sigue a la interfaz aunque la cámara se mueva)
export type PuntoCursor = { f: number; x: number; y: number };
const EASE_MANO = Easing.bezier(0.3, 0, 0.1, 1);
export const Cursor: React.FC<{ cam: Cam; ruta: PuntoCursor[]; clics: number[]; entra: number; sale: number; tam?: number; marco?: Rect }> = ({ cam, ruta, clics, entra, sale, tam = 34, marco }) => {
  const f = useCuadro();
  if (f < entra || f > sale + 10) return null;
  let a = ruta[0];
  let b = ruta[ruta.length - 1];
  if (f <= a.f) b = a;
  else if (f >= b.f) a = b;
  else
    for (let i = 0; i < ruta.length - 1; i++)
      if (f >= ruta[i].f && f <= ruta[i + 1].f) {
        a = ruta[i];
        b = ruta[i + 1];
        break;
      }
  const t = a === b ? 1 : interpolate(f, [a.f, b.f], [0, 1], { ...CL, easing: EASE_MANO });
  // arco suave perpendicular al trayecto (cero al salir y al llegar)
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const arco = Math.sin(Math.PI * t) * 0.08;
  const wx = a.x + dx * t - dy * arco;
  const wy = a.y + dy * t + dx * arco;
  const p = aPantalla(cam, wx, wy, marco);
  const op = Math.min(rampa(f, entra, 6), 1 - rampa(f, sale, 10));
  let esc = 1;
  for (const c of clics) {
    if (f >= c && f < c + 3) esc = interpolate(f, [c, c + 3], [1, 0.84]);
    else if (f >= c + 3 && f < c + 9) esc = 0.84 + 0.16 * spring({ frame: f - c - 3, fps: 30, config: { damping: 9, stiffness: 260 } });
  }
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {clics.map((c) => {
        if (f < c || f > c + 18) return null;
        const k = interpolate(f, [c, c + 18], [0, 1], { ...CL, easing: Easing.out(Easing.quad) });
        const pc = aPantalla(cam, wx, wy, marco);
        return (
          <div
            key={c}
            style={{
              position: 'absolute',
              left: pc.x - 40,
              top: pc.y - 40,
              width: 80,
              height: 80,
              borderRadius: 40,
              border: `3px solid ${C.enlace}`,
              transform: `scale(${0.3 + 1.2 * k})`,
              opacity: (1 - k) * 0.9,
            }}
          />
        );
      })}
      <svg
        width={tam}
        height={tam * 1.45}
        viewBox="0 0 20 29"
        style={{ position: 'absolute', left: p.x - 2, top: p.y - 2, opacity: op, transform: `scale(${esc})`, transformOrigin: '2px 2px', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.55))' }}
      >
        <path d="M1.5 1.5 L1.5 23 L7 17.8 L10.6 26.4 L14.4 24.8 L10.9 16.4 L18 16.4 Z" fill="#ffffff" stroke="#0f0f0f" strokeWidth={1.4} strokeLinejoin="round" />
      </svg>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- tecleo revelado desde la captura «ya escrita»
// Encima del campo va el recorte de la captura con el texto completo; un parche del color
// del campo tapa lo que todavía no se escribe, y el cursor de texto va al borde.
export const Tecleo: React.FC<{
  tex: string;
  caja: Rect;
  x0: number;
  ws: number[];
  linea: Rect; // franja vertical del texto
  fondo: string;
  desde: number;
  hasta: number;
  fin: number; // x donde termina el área de texto
}> = ({ tex, caja, x0, ws, linea, fondo, desde, hasta, fin }) => {
  const f = useCuadro();
  if (f < desde) return null;
  const n = Math.floor(interpolate(f, [desde, hasta], [0, ws.length - 1], CL));
  const x = x0 + ws[n];
  const parpadeo = f > hasta ? (Math.floor((f - hasta) / 16) % 2 === 0 ? 1 : 0) : 1;
  return (
    <>
      <Recorte tex={tex} r={caja} />
      <Parche r={{ x, y: linea.y, w: Math.max(0, fin - x), h: linea.h }} color={fondo} />
      <div style={{ position: 'absolute', left: x + 0.5, top: linea.y + 3, width: 1.5, height: linea.h - 6, background: C.texto, opacity: parpadeo }} />
    </>
  );
};

// ---------------------------------------------------------------- destello de «revisado» sobre un renglón (lavado con el azul)
export const Lavado: React.FC<{ r: Rect; desde: number; radio?: number; borde?: boolean }> = ({ r, desde, radio = 10, borde = true }) => {
  const f = useCuadro();
  if (f < desde || f > desde + 40) return null;
  const barrido = rampa(f, desde, 12, Easing.out(Easing.cubic));
  const fuera = rampa(f, desde + 14, 22, Easing.in(Easing.quad));
  return (
    <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: radio, overflow: 'hidden', opacity: 1 - fuera, pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(90deg, rgba(0,113,227,0.0) 0%, rgba(0,113,227,0.22) ${barrido * 100}%, rgba(0,113,227,0) ${Math.min(100, barrido * 100 + 18)}%)`,
        }}
      />
      {borde ? <div style={{ position: 'absolute', inset: 0, borderRadius: radio, boxShadow: `inset 0 0 0 1px rgba(78,161,255,${0.85 * barrido})` }} /> : null}
    </div>
  );
};

// ---------------------------------------------------------------- rótulo de cada escena (uno solo por escena)
export const TOTAL_ROTULOS = 10;
export const Rotulo: React.FC<{ n: number; etiqueta: string; titulo: string; color?: string; desde?: number }> = ({ n, etiqueta, titulo, color, desde = 14 }) => {
  const f = useCuadro();
  const p = rampa(f, desde, 18);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 380, background: 'linear-gradient(to top, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.6) 45%, rgba(0,0,0,0) 100%)', opacity: p }} />
      <div style={{ position: 'absolute', left: 120, bottom: 92 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontFamily: MONO, fontSize: 22, letterSpacing: '0.12em', color: C.texto2, textTransform: 'uppercase', opacity: p, transform: `translateY(${(1 - p) * 10}px)` }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {color ? <span style={{ width: 12, height: 12, borderRadius: 6, background: color }} /> : null}
            {etiqueta}
          </span>
          <span style={{ display: 'flex', gap: 5 }}>
            {Array.from({ length: TOTAL_ROTULOS }, (_, i) => i + 1).map((i) => (
              <span key={i} style={{ width: 16, height: 3, borderRadius: 2, background: i <= n ? C.texto : C.borde }} />
            ))}
          </span>
        </div>
        <Palabras texto={titulo} desde={desde + 4} gap={3} dur={20} dy={0.3} blur={12} style={{ marginTop: 16, fontFamily: SANS, fontWeight: 500, fontSize: 62, letterSpacing: '-0.025em', color: '#f2f2f2', lineHeight: 1.05 }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- título de la escena (uno por escena, sin etiquetas), abajo y encima de la pantalla
export const Leyenda: React.FC<{ texto: string; desde?: number; personaje?: string }> = ({ texto, desde = 14, personaje }) => {
  const f = useCuadro();
  const p = rampa(f, desde, 18);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 360, background: 'linear-gradient(to top, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.55) 45%, rgba(0,0,0,0) 100%)', opacity: p }} />
      <div style={{ position: 'absolute', left: 120, bottom: 92, display: 'flex', alignItems: 'center', gap: 18 }}>
        {personaje ? (
          <Img src={staticFile(personaje)} style={{ width: 66, height: 69, opacity: p, transform: `translateY(${(1 - p) * 10}px) scale(${0.9 + 0.1 * p})` }} />
        ) : null}
        <Palabras texto={texto} desde={desde + 2} gap={3} dur={20} dy={0.3} blur={12} style={{ fontFamily: SANS, fontWeight: 500, fontSize: 58, letterSpacing: '-0.025em', color: '#f2f2f2', lineHeight: 1.1 }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- transición entre pasos: acercamiento y regreso, suave
export const TRANS = 20;
export const Escena: React.FC<{ dur: number; children: React.ReactNode; entra?: boolean; sale?: boolean }> = ({ dur, children, entra = true, sale = true }) => {
  const f = useCuadro();
  const pin = entra ? interpolate(f, [0, TRANS], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) }) : 1;
  const pout = sale ? interpolate(f, [dur - TRANS, dur], [0, 1], { ...CL, easing: Easing.in(Easing.cubic) }) : 0;
  const s = (1 + 0.1 * (1 - pin)) * (1 + 0.14 * pout);
  const blur = 10 * (1 - pin) + 14 * pout;
  return (
    <AbsoluteFill style={{ opacity: pin, transform: `scale(${s})`, filter: blur > 0.05 ? `blur(${blur}px)` : undefined }}>
      {children}
    </AbsoluteFill>
  );
};

export const useResorte = (desde: number, config = { damping: 14, stiffness: 120 }) => {
  const f = useCuadro();
  const { fps } = useVideoConfig();
  return spring({ frame: f - desde, fps, config });
};
