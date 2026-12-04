// Las 7 escenas. Los tiempos (en cuadros a 30 fps) están medidos sobre la voz:
// cada voz entra en el cuadro 15 de su escena (VOZ = 15).
import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame } from 'remotion';
import L from '../layout.json';
import {
  C,
  CL,
  Cursor,
  Foco,
  Fragmentos,
  Lavado,
  MONO,
  Marca,
  Palabras,
  Pagina,
  Parche,
  Recorte,
  Rotulo,
  SANS,
  Tecleo,
  Textura,
  camara,
  rampa,
  useResorte,
  type Clave,
  type Rect,
} from '../piezas/base';

export const VOZ = 15;
const fundido = (f: number, a: number, d = 8) => rampa(f, a, d, Easing.inOut(Easing.quad));

// =====================================================================================
// 0 · Portada — título que sale del desenfoque (blur-slide) sobre fragmentos discretos
// =====================================================================================
export const DUR_PORTADA = 240;
const PASOS = ['Pídele algo', 'Apruébalo', 'Mira cómo va', 'Tus reglas', 'Qué hace solo'];

export const Portada: React.FC = () => {
  const f = useCurrentFrame();
  const marca = useResorte(6, { damping: 13, stiffness: 140 });
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos opacidad={rampa(f, 0, 30)} />
      <div style={{ position: 'absolute', left: 160, top: 318, width: 1600 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Marca tam={30} style={{ transform: `scale(${marca})`, opacity: Math.min(1, marca * 1.4) }} />
          <Palabras texto="GUÍA RÁPIDA" desde={10} gap={4} dur={18} dy={0.3} blur={8} style={{ fontFamily: MONO, fontSize: 22, letterSpacing: '0.14em', color: C.texto2 }} />
        </div>
        <Palabras
          texto="Así se usa Atendel"
          desde={14}
          gap={5}
          dur={24}
          style={{ marginTop: 26, fontFamily: SANS, fontWeight: 400, fontSize: 150, letterSpacing: '-0.045em', lineHeight: 1, color: '#f5f5f5' }}
        />
        <Palabras
          texto="Cinco pasos para que tu equipo de IA trabaje por ti."
          desde={74}
          gap={2.4}
          dur={20}
          dy={0.4}
          blur={9}
          style={{ marginTop: 34, fontFamily: SANS, fontSize: 44, letterSpacing: '-0.015em', color: C.texto2 }}
        />
        <div style={{ display: 'flex', gap: 14, marginTop: 64 }}>
          {PASOS.map((p, i) => {
            const k = rampa(f, 124 + i * 6, 20);
            return (
              <div
                key={p}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 12,
                  padding: '12px 22px',
                  border: `1px solid ${C.borde}`,
                  borderRadius: 999,
                  fontFamily: SANS,
                  fontSize: 24,
                  color: C.texto,
                  opacity: k,
                  transform: `translateY(${(1 - k) * 14}px)`,
                  filter: k < 1 ? `blur(${(1 - k) * 8}px)` : undefined,
                }}
              >
                <span style={{ fontFamily: MONO, fontSize: 20, color: C.texto2 }}>{i + 1}</span>
                {p}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// =====================================================================================
// 1 · Pídele algo — el cursor escribe en la caja y la respuesta aparece por partes
// =====================================================================================
export const DUR_CHAT = 435;
const CAM_CHAT: Clave[] = [
  { f: 0, cx: 1104, cy: 500, z: 1.25 },
  { f: 40, cx: 1104, cy: 500, z: 1.27, ease: (t) => t },
  { f: 120, cx: 1104, cy: 515, z: 1.9 },
  { f: 214, cx: 1104, cy: 517, z: 1.98, ease: (t) => t },
  { f: 222, cx: 1104, cy: 517, z: 1.98, ease: (t) => t },
  { f: 264, cx: 1110, cy: 322, z: 1.55 },
  { f: 435, cx: 1110, cy: 336, z: 1.62, ease: (t) => t },
];
// partes de la respuesta (chat1), de arriba abajo
const R_CHAT: Rect[] = [
  { x: 1120, y: 74, w: 360, h: 56 }, // lo que escribiste
  { x: 726, y: 148, w: 756, h: 94 }, // Aura · Atención
  { x: 726, y: 244, w: 756, h: 94 }, // Rigel · Clientes
  { x: 726, y: 346, w: 756, h: 216 }, // lo que hizo y lo que falta
];
const REVELA_CHAT = [224, 272, 290, 318];

export const Chat: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_CHAT, f);
  const t = L.chat0.tipeo;
  const verRespuesta = f >= 222;
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        {/* la conversación con la respuesta (debajo) */}
        {verRespuesta ? (
          <>
            <Textura tex="chat1" />
            {R_CHAT.map((r, i) => {
              const p = rampa(f, REVELA_CHAT[i], 22);
              return (
                <React.Fragment key={i}>
                  <Parche r={r} color={C.lienzo} />
                  <Recorte tex="chat1" r={r} style={{ opacity: p, transform: `translateY(${(1 - p) * 14}px)`, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined }} />
                </React.Fragment>
              );
            })}
          </>
        ) : null}
        {/* el inicio del chat (encima, se desvanece al mandar) */}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - fundido(f, 222, 12) }}>
          <Textura tex="chat0" />
          <Tecleo
            tex="chat0b"
            caja={{ x: 768, y: 500, w: 672, h: 46 }}
            x0={t.x0}
            ws={t.ws}
            linea={{ x: 0, y: 509, w: 0, h: 28 }}
            fondo={C.caja}
            desde={134}
            hasta={204}
            fin={1392}
          />
        </div>
      </Pagina>
      <Cursor
        cam={cam}
        entra={92}
        sale={226}
        clics={[128, 214]}
        ruta={[
          { f: 92, x: 1330, y: 640 },
          { f: 124, x: 990, y: 523 },
          { f: 196, x: 990, y: 523 },
          { f: 210, x: 1416, y: 523 },
        ]}
      />
      <Rotulo n={1} titulo="Pídele algo, como a un socio" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 2 · Apruébalo en tu Bandeja — foco en un renglón, editar, guardar, aprobar y deshacer
// =====================================================================================
export const DUR_BANDEJA = 411;
const CAM_BANDEJA: Clave[] = [
  { f: 0, cx: 1104, cy: 505, z: 1.3 },
  { f: 100, cx: 1104, cy: 505, z: 1.38, ease: (t) => t },
  { f: 160, cx: 1104, cy: 491, z: 1.95 },
  { f: 222, cx: 1104, cy: 495, z: 1.98, ease: (t) => t },
  { f: 250, cx: 1104, cy: 529, z: 1.95 },
  { f: 268, cx: 1104, cy: 503, z: 1.95 },
  { f: 296, cx: 1104, cy: 503, z: 1.95, ease: (t) => t },
  { f: 338, cx: 1104, cy: 860, z: 1.5 },
  { f: 411, cx: 1104, cy: 868, z: 1.56, ease: (t) => t },
];
const ESTADOS_BANDEJA = [
  { tex: 'band0', desde: 0, rosa: { x: 720, y: 409, w: 768, h: 165 } },
  { tex: 'band1', desde: 222, rosa: { x: 720, y: 409, w: 768, h: 240 } },
  { tex: 'band2', desde: 266, rosa: { x: 720, y: 409, w: 768, h: 188 } },
  { tex: 'band3', desde: 292, rosa: { x: 720, y: 409, w: 768, h: 165 } },
];
const TOAST: Rect = { x: 874, y: 1013, w: 172, h: 44 };

export const Bandeja: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_BANDEJA, f);
  let actual = 0;
  ESTADOS_BANDEJA.forEach((e, i) => {
    if (f >= e.desde) actual = i;
  });
  const foco = rampa(f, 105, 22) * (1 - rampa(f, 292, 14));
  const aro = rampa(f, 314, 16, Easing.out(Easing.back(1.4)));
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        {ESTADOS_BANDEJA.map((e, i) =>
          i > actual ? null : <Textura key={e.tex} tex={e.tex} opacity={i === 0 ? 1 : fundido(f, e.desde, 7)} />,
        )}
        {actual === 1 ? (
          <Tecleo
            tex="band1"
            caja={{ x: 770, y: 521, w: 200, h: 26 }}
            x0={L.band1.tipeo.x0}
            ws={L.band1.tipeo.ws}
            linea={{ x: 0, y: 522, w: 0, h: 24 }}
            fondo={C.lienzo}
            desde={226}
            hasta={252}
            fin={952}
          />
        ) : null}
        <Foco hueco={ESTADOS_BANDEJA[actual].rosa} opacidad={foco} />
        {f >= 314 ? (
          <div
            style={{
              position: 'absolute',
              left: TOAST.x - 6,
              top: TOAST.y - 6,
              width: TOAST.w + 12,
              height: TOAST.h + 12,
              borderRadius: 14,
              boxShadow: `0 0 0 2px ${C.enlace}`,
              opacity: Math.min(1, aro) * (1 - rampa(f, 392, 14)),
              transform: `scale(${1.25 - 0.25 * aro})`,
            }}
          />
        ) : null}
      </Pagina>
      <Cursor
        cam={cam}
        entra={186}
        sale={392}
        clics={[218, 264, 288]}
        ruta={[
          { f: 186, x: 1560, y: 720 },
          { f: 212, x: 1370, y: 543 },
          { f: 240, x: 1370, y: 543 },
          { f: 258, x: 1446, y: 618 },
          { f: 270, x: 1446, y: 618 },
          { f: 282, x: 1446, y: 566 },
          { f: 300, x: 1446, y: 566 },
          { f: 334, x: 999, y: 1036 },
        ]}
      />
      <Rotulo n={2} titulo="Apruébalo en tu Bandeja" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 3 · Cómo va tu negocio — subida tipo grúa desde una cifra hasta la pantalla completa
// =====================================================================================
export const DUR_NEGOCIO = 311;
const GRUA = Easing.bezier(0.2, 0, 0.25, 1);
const CAM_NEGOCIO: Clave[] = [
  { f: 0, cx: 811, cy: 303, z: 2.8, ay: 520 },
  { f: 24, cx: 811, cy: 303, z: 2.84, ay: 520, ease: (t) => t },
  { f: 126, cx: 1104, cy: 560, z: 1.25, ay: 450, ease: GRUA },
  { f: 222, cx: 1104, cy: 572, z: 1.28, ay: 450, ease: (t) => t },
  { f: 268, cx: 960, cy: 720, z: 1.0, ay: 540 },
  { f: 311, cx: 960, cy: 726, z: 1.012, ay: 540, ease: (t) => t },
];
const CIFRAS: Rect[] = L.neg0.cifras.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }));
const LAVA_CIFRAS = [99, 124, 147, 172];

export const Negocio: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_NEGOCIO, f);
  const enfoque = 1 - rampa(f, 30, 26, Easing.inOut(Easing.quad));
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Textura tex="neg0" alto={L.neg0.pageH} />
        <Foco hueco={CIFRAS[0]} opacidad={enfoque} radio={10} />
        {CIFRAS.map((r, i) => (
          <Lavado key={i} r={r} desde={LAVA_CIFRAS[i]} />
        ))}
      </Pagina>
      <Rotulo n={3} titulo="Mira cómo va tu negocio" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 4 · Tus reglas — elige «Nunca», escribe la regla y el renglón baja y se encaja (row-embed)
// =====================================================================================
export const DUR_REGLAS = 366;
const CAM_REGLAS: Clave[] = [
  { f: 0, cx: 1104, cy: 620, z: 1.3 },
  { f: 90, cx: 1104, cy: 640, z: 1.36, ease: (t) => t },
  { f: 122, cx: 1104, cy: 470, z: 1.9 },
  { f: 206, cx: 1104, cy: 474, z: 1.96, ease: (t) => t },
  { f: 248, cx: 1104, cy: 900, z: 1.75 },
  { f: 262, cx: 1104, cy: 902, z: 1.76, ease: (t) => t },
  { f: 296, cx: 1104, cy: 765, z: 1.42 },
  { f: 366, cx: 1104, cy: 772, z: 1.45, ease: (t) => t },
];
const FILA_NUEVA: Rect = { x: 720, y: 895, w: 768, h: 50 };
const FILAS_REGLAS = [569, 625, 715, 805, 895, 951];
const CAIDA = Easing.bezier(0.5, 0, 0.8, 0.75);

export const Reglas: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_REGLAS, f);
  const t = L.reg0.tipeo;
  // renglón que baja y se encaja (12 cuadros de vuelo, aterriza en 250)
  const vuelo = interpolate(f, [236, 250], [0, 1], { ...CL, easing: CAIDA });
  const aire = 1 - vuelo;
  const rebote = f >= 250 && f < 256 ? 1 - Math.sin(((f - 250) / 6) * Math.PI) * 0.012 : 1;
  const escala = f < 250 ? 1.06 - 0.065 * vuelo : rebote;
  const costura = rampa(f, 250, 5, Easing.out(Easing.cubic));
  const costuraFuera = rampa(f, 255, 8);
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        {/* después de agregar: la lista con la regla nueva */}
        <Textura tex="reg1" />
        {f < 252 ? (
          <div
            style={{
              position: 'absolute',
              left: FILA_NUEVA.x,
              top: FILA_NUEVA.y,
              width: FILA_NUEVA.w,
              height: FILA_NUEVA.h,
              background: C.lienzo,
              borderRadius: 8,
              border: '1px dashed rgba(232,232,232,0.2)',
              boxSizing: 'border-box',
            }}
          />
        ) : null}
        {f >= 236 ? (
          <div style={{ position: 'absolute', left: FILA_NUEVA.x, top: FILA_NUEVA.y, width: FILA_NUEVA.w, height: FILA_NUEVA.h, perspective: 900 }}>
            <Recorte
              tex="reg1"
              r={FILA_NUEVA}
              style={{
                left: 0,
                top: 0,
                borderRadius: 8,
                opacity: rampa(f, 236, 5),
                transform: `translateY(${-72 * aire}px) rotateX(${16 * aire}deg) scale(${escala})`,
                boxShadow: `0 ${10 * aire + 2}px ${24 * aire + 4}px rgba(0,0,0,${0.5 * vuelo})`,
              }}
            />
            {f >= 250 ? (
              <div
                style={{
                  position: 'absolute',
                  left: FILA_NUEVA.w / 2 - (FILA_NUEVA.w / 2) * costura,
                  width: FILA_NUEVA.w * costura,
                  bottom: 0,
                  height: 2,
                  borderRadius: 2,
                  background: `linear-gradient(90deg, rgba(78,161,255,0), ${C.enlace} 20%, ${C.enlace} 80%, rgba(78,161,255,0))`,
                  boxShadow: `0 0 4px ${C.enlace}`,
                  opacity: 1 - costuraFuera,
                }}
              />
            ) : null}
          </div>
        ) : null}
        {/* «revisa contra ellas»: un barrido baja por las reglas */}
        {FILAS_REGLAS.map((y, i) => (
          <Lavado key={y} r={{ x: 720, y, w: 768, h: 50 }} desde={274 + i * 7} radio={8} borde={false} />
        ))}
        {/* antes de agregar (encima, se desvanece al tocar «Agregar») */}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - fundido(f, 216, 10) }}>
          <Textura tex="reg0" />
          <Recorte tex="reg0b" r={{ x: 720, y: 424, w: 768, h: 46 }} style={{ opacity: fundido(f, 132, 4) }} />
          <Tecleo
            tex="reg0b"
            caja={{ x: 730, y: 470, w: 652, h: 48 }}
            x0={t.x0}
            ws={t.ws}
            linea={{ x: 0, y: 479, w: 0, h: 30 }}
            fondo={C.lienzo}
            desde={150}
            hasta={204}
            fin={1372}
          />
          {f >= 150 ? <Recorte tex="reg0b" r={{ x: 1384, y: 472, w: 92, h: 44 }} /> : null}
        </div>
      </Pagina>
      <Cursor
        cam={cam}
        entra={104}
        sale={232}
        clics={[132, 146, 214]}
        ruta={[
          { f: 104, x: 1560, y: 640 },
          { f: 128, x: 989, y: 448 },
          { f: 134, x: 989, y: 448 },
          { f: 143, x: 900, y: 494 },
          { f: 196, x: 900, y: 494 },
          { f: 210, x: 1430, y: 494 },
        ]}
      />
      <Rotulo n={4} titulo="Enséñale tus reglas" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 5 · Qué hace solo — acercamiento al selector, el selector en grande (segmented-thumb-hero)
//     y regreso a lo que siempre espera tu aprobación
// =====================================================================================
export const DUR_SOLO = 359;
const CAM_SOLO_A: Clave[] = [
  { f: 0, cx: 1060, cy: 330, z: 1.45 },
  { f: 104, cx: 1060, cy: 330, z: 1.52, ease: (t) => t },
  { f: 128, cx: 1339, cy: 116, z: 3.6, ease: Easing.in(Easing.cubic) },
];
const CAM_SOLO_B: Clave[] = [
  { f: 236, cx: 1384, cy: 516, z: 2.7 },
  { f: 264, cx: 1150, cy: 500, z: 1.78, ease: Easing.out(Easing.cubic) },
  { f: 359, cx: 1150, cy: 505, z: 1.83, ease: (t) => t },
];
const SEGS: Rect[] = (L.aut1.segs as Rect[]).filter((s) => s.y > 60 && s.y < 400);
const FIJOS: Rect[] = L.aut1.fijos as Rect[];

const Rayo: React.FC<{ tam: number; color: string }> = ({ tam, color }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
  </svg>
);
const Visto: React.FC<{ tam: number; color: string }> = ({ tam, color }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 2.8 2.7L16.5 9.5" />
  </svg>
);

const Selector: React.FC<{ f: number }> = ({ f }) => {
  // 1080×200, la «píldora» blanca se desliza 8 cuadros al tocar «Con aprobación»
  const W = 1080;
  const H = 200;
  const pad = 14;
  const mitad = (W - pad * 2) / 2;
  const desliza = interpolate(f, [197, 205], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) });
  const latido = f >= 158 && f < 176 ? 1 + 0.03 * Math.sin(((f - 158) / 18) * Math.PI) : 1;
  const nuevo = spring({ frame: f - 205, fps: 30, config: { damping: 10, stiffness: 220 } });
  const viejo = 1 - interpolate(f, [205, 211], [0, 1], { ...CL, easing: Easing.in(Easing.quad) });
  const activo = desliza > 0.5 ? 1 : 0;
  const etiqueta = (i: number): React.CSSProperties => ({
    position: 'absolute',
    top: 0,
    height: H,
    left: pad + i * mitad,
    width: mitad,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    fontFamily: SANS,
    fontWeight: 500,
    fontSize: 54,
    letterSpacing: '-0.02em',
    color: activo === i ? '#0f0f0f' : C.texto2,
  });
  return (
    <div style={{ position: 'relative', width: W, height: H, borderRadius: H / 2, background: C.menu, boxShadow: `inset 0 0 0 1px ${C.borde}` }}>
      <div
        style={{
          position: 'absolute',
          top: pad,
          left: pad + desliza * mitad,
          width: mitad,
          height: H - pad * 2,
          borderRadius: (H - pad * 2) / 2,
          background: C.texto,
          transform: `scale(${latido})`,
        }}
      />
      <div style={etiqueta(0)}>
        <span style={{ display: 'inline-flex', width: 52 * Math.max(0, viejo), overflow: 'hidden', transform: `scale(${Math.max(0, viejo)})` }}>
          <Rayo tam={52} color={activo === 0 ? '#0f0f0f' : C.texto2} />
        </span>
        Automático
      </div>
      <div style={etiqueta(1)}>
        <span style={{ display: 'inline-flex', width: 52 * Math.min(1, nuevo), overflow: 'visible', transform: `scale(${nuevo})` }}>
          <Visto tam={52} color="#0f0f0f" />
        </span>
        Con aprobación
      </div>
    </div>
  );
};

export const Solo: React.FC = () => {
  const f = useCurrentFrame();
  const camA = camara(CAM_SOLO_A, f);
  const camB = camara(CAM_SOLO_B, f);
  // la página se va «dentro» del selector y el selector aparece en grande
  const paginaA = f < 132 ? 1 - fundido(f, 112, 18) : 0;
  const entraHero = rampa(f, 116, 24, Easing.out(Easing.cubic));
  const saleHero = rampa(f, 236, 18, Easing.in(Easing.cubic));
  const verHero = f >= 112 && f < 256;
  const paginaB = fundido(f, 240, 16);
  // cursor grande del selector (en pantalla)
  const cx = interpolate(f, [168, 192], [2050, 1238], { ...CL, easing: Easing.out(Easing.cubic) });
  const cy = interpolate(f, [168, 192], [1180, 556], { ...CL, easing: Easing.out(Easing.cubic) });
  const toque = f >= 194 && f < 197 ? interpolate(f, [194, 197], [1, 0.86]) : f >= 197 && f < 201 ? interpolate(f, [197, 201], [0.86, 1]) : 1;
  const cursorOp = rampa(f, 168, 6) * (1 - rampa(f, 212, 10));
  const onda = interpolate(f, [196, 208], [0, 1], { ...CL, easing: Easing.out(Easing.quad) });
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      {paginaA > 0 ? (
        <AbsoluteFill style={{ opacity: paginaA, filter: f > 108 ? `blur(${interpolate(f, [108, 128], [0, 14], CL)}px)` : undefined }}>
          <Pagina cam={camA}>
            <Textura tex="aut1" />
            {SEGS.map((r, i) => (
              <Lavado key={i} r={r} desde={58 + i * 9} radio={10} />
            ))}
          </Pagina>
        </AbsoluteFill>
      ) : null}
      {verHero ? (
        <AbsoluteFill
          style={{
            opacity: entraHero * (1 - saleHero),
            transform: `scale(${(1.4 - 0.4 * entraHero) * (1 - 0.35 * saleHero)})`,
            filter: entraHero < 1 || saleHero > 0 ? `blur(${12 * (1 - entraHero) + 12 * saleHero}px)` : undefined,
          }}
        >
          <Fragmentos semilla={11} opacidad={0.8} />
          <div style={{ position: 'absolute', left: 420, top: 440 }}>
            <Selector f={f} />
          </div>
          {f >= 196 && f < 210 ? (
            <div
              style={{
                position: 'absolute',
                left: 1238 - 60,
                top: 556 - 60,
                width: 120,
                height: 120,
                borderRadius: 60,
                border: `3px solid ${C.enlace}`,
                transform: `scale(${0.3 + 1.2 * onda})`,
                opacity: 1 - onda,
              }}
            />
          ) : null}
          <svg
            width={96}
            height={139}
            viewBox="0 0 20 29"
            style={{ position: 'absolute', left: cx - 6, top: cy - 6, opacity: cursorOp, transform: `scale(${toque})`, transformOrigin: '6px 6px', filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.6))' }}
          >
            <path d="M1.5 1.5 L1.5 23 L7 17.8 L10.6 26.4 L14.4 24.8 L10.9 16.4 L18 16.4 Z" fill="#ffffff" stroke="#0f0f0f" strokeWidth={1.2} strokeLinejoin="round" />
          </svg>
        </AbsoluteFill>
      ) : null}
      {f >= 240 ? (
        <AbsoluteFill style={{ opacity: paginaB, filter: f < 256 ? `blur(${interpolate(f, [240, 256], [12, 0], CL)}px)` : undefined }}>
          <Pagina cam={camB}>
            <Textura tex="aut1" />
            {FIJOS.map((r, i) => {
              const k = spring({ frame: f - (264 + i * 12), fps: 30, config: { damping: 14, stiffness: 160 } });
              return f < 264 + i * 12 ? null : (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: r.x - 5,
                    top: r.y - 5,
                    width: r.w + 10,
                    height: r.h + 10,
                    borderRadius: 999,
                    boxShadow: `0 0 0 2px ${C.enlace}`,
                    opacity: Math.min(1, k * 1.3),
                    transform: `scale(${1.3 - 0.3 * k})`,
                  }}
                />
              );
            })}
          </Pagina>
        </AbsoluteFill>
      ) : null}
      <Rotulo n={5} titulo="Tú decides qué hace solo" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 6 · Cierre — la interfaz se despeja por capas (ui-strip-away), queda la caja de pedir
//     y entra la marca con «Empieza gratis»
// =====================================================================================
export const DUR_CIERRE = 375;
const CAPAS = [
  { r: { x: 0, y: 900, w: 288, h: 180 }, d: [-140, 0], desde: 34 },
  { r: { x: 0, y: 260, w: 288, h: 640 }, d: [-140, 0], desde: 38 },
  { r: { x: 0, y: 0, w: 288, h: 260 }, d: [-120, -40], desde: 42 },
  { r: { x: 920, y: 420, w: 380, h: 72 }, d: [0, -50], desde: 46 },
];
const CAJA: Rect = { x: 766, y: 500, w: 676, h: 46 };

export const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const fondoNegro = rampa(f, 46, 24, Easing.inOut(Easing.quad));
  // la caja de pedir: única que se queda, va al centro y crece
  const viaje = interpolate(f, [40, 58], [0, 1], { ...CL, easing: Easing.inOut(Easing.cubic) });
  const cajaFuera = rampa(f, 88, 12, Easing.in(Easing.quad));
  const cx = 1104 + (960 - 1104) * viaje;
  const cy = 523 + (540 - 523) * viaje;
  const marca = spring({ frame: f - 100, fps: 30, config: { damping: 14, stiffness: 90 } });
  const boton = spring({ frame: f - 256, fps: 30, config: { damping: 12, stiffness: 170 } });
  const alNegro = rampa(f, 360, 15, Easing.inOut(Easing.quad));
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      {/* lienzo del panel que se apaga */}
      <AbsoluteFill style={{ background: C.lienzo, opacity: 1 - fondoNegro }} />
      <Fragmentos opacidad={rampa(f, 56, 30)} semilla={3} />
      {/* el fondo del área principal (sin saludo ni caja), primero en irse */}
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - rampa(f, 30, 16, Easing.in(Easing.quad)) }}>
        <Recorte tex="chat0" r={{ x: 288, y: 0, w: 1632, h: 1080 }} />
        <Parche r={{ x: 900, y: 410, w: 560, h: 150 }} color={C.lienzo} />
      </div>
      {CAPAS.map((c, i) => {
        const k = rampa(f, c.desde, 14, Easing.in(Easing.quad));
        return (
          <Recorte
            key={i}
            tex="chat0"
            r={c.r}
            style={{ opacity: 1 - k, transform: `translate(${c.d[0] * k}px, ${c.d[1] * k}px)`, filter: k > 0 ? `blur(${7 * k}px)` : undefined }}
          />
        );
      })}
      {f < 104 ? (
        <div
          style={{
            position: 'absolute',
            left: cx - CAJA.w / 2,
            top: cy - CAJA.h / 2,
            width: CAJA.w,
            height: CAJA.h,
            transform: `scale(${1 + 0.5 * viaje})`,
            opacity: 1 - cajaFuera,
            filter: cajaFuera > 0 ? `blur(${6 * cajaFuera}px)` : undefined,
          }}
        >
          <Recorte tex="chat0" r={CAJA} style={{ left: 0, top: 0 }} />
        </div>
      ) : null}
      {/* la marca */}
      {f >= 100 ? (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - alNegro }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: -40 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 30,
                opacity: Math.min(1, marca * 1.2),
                transform: `scale(${0.86 + 0.14 * marca})`,
                filter: marca < 0.98 ? `blur(${(1 - marca) * 10}px)` : undefined,
              }}
            >
              <Marca tam={104} />
              <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 140, letterSpacing: '-0.045em', color: '#f5f5f5', lineHeight: 1 }}>Atendel</span>
            </div>
            <Palabras
              texto="Atiende tu WhatsApp, tu correo y tus clientes, aunque no estés."
              desde={118}
              gap={2.6}
              dur={20}
              dy={0.4}
              blur={9}
              centrado
              style={{ marginTop: 40, fontFamily: SANS, fontSize: 40, letterSpacing: '-0.015em', color: C.texto2 }}
            />
            <div
              style={{
                marginTop: 56,
                padding: '22px 46px',
                borderRadius: 12,
                background: C.accion,
                color: '#ffffff',
                fontFamily: SANS,
                fontWeight: 500,
                fontSize: 34,
                letterSpacing: '-0.01em',
                opacity: f < 256 ? 0 : Math.min(1, boton * 1.4),
                transform: `scale(${0.8 + 0.2 * boton})`,
              }}
            >
              Empieza gratis
            </div>
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
