// Las escenas de «Atendel, el asistente de tu negocio». Los tiempos (cuadros a 30 fps)
// están medidos sobre la voz: cada frase entra en el cuadro VOZ de su escena.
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
const lineal = (t: number) => t;

const AZUL = C.agentes[1];
const AMARILLO = C.agentes[3];

/** Aro azul que se cierra sobre algo (para señalarlo sin taparlo). */
const Aro: React.FC<{ r: Rect; desde: number; hasta?: number; radio?: number }> = ({ r, desde, hasta = 9999, radio = 12 }) => {
  const f = useCurrentFrame();
  if (f < desde || f > hasta + 14) return null;
  const k = spring({ frame: f - desde, fps: 30, config: { damping: 14, stiffness: 160 } });
  return (
    <div
      style={{
        position: 'absolute',
        left: r.x - 6,
        top: r.y - 6,
        width: r.w + 12,
        height: r.h + 12,
        borderRadius: radio,
        boxShadow: `0 0 0 2px ${C.enlace}`,
        opacity: Math.min(1, k * 1.3) * (1 - rampa(f, hasta, 14)),
        transform: `scale(${1.2 - 0.2 * k})`,
      }}
    />
  );
};

/** Partes de una captura que aparecen una tras otra (como una respuesta que se va escribiendo). */
const Revela: React.FC<{ tex: string; partes: { r: Rect; f: number }[] }> = ({ tex, partes }) => {
  const f = useCurrentFrame();
  return (
    <>
      {partes.map(({ r, f: desde }, i) => {
        const p = rampa(f, desde, 22);
        return (
          <React.Fragment key={i}>
            <Parche r={r} color={C.lienzo} />
            <Recorte tex={tex} r={r} style={{ opacity: p, transform: `translateY(${(1 - p) * 14}px)`, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined }} />
          </React.Fragment>
        );
      })}
    </>
  );
};

// =====================================================================================
// 0 · Portada — «El asistente de tu negocio» sale del desenfoque (blur-slide)
// =====================================================================================
export const DUR_PORTADA = 150;
export const Portada: React.FC = () => {
  const f = useCurrentFrame();
  const marca = useResorte(4, { damping: 13, stiffness: 140 });
  const titulo: React.CSSProperties = { fontFamily: SANS, fontWeight: 400, fontSize: 150, letterSpacing: '-0.045em', lineHeight: 1.02, color: '#f5f5f5' };
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos opacidad={rampa(f, 0, 30)} />
      <div style={{ position: 'absolute', left: 160, top: 290, width: 1600 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Marca tam={30} style={{ transform: `scale(${marca})`, opacity: Math.min(1, marca * 1.4) }} />
          <Palabras texto="ATENDEL" desde={10} dur={18} dy={0.3} blur={8} style={{ fontFamily: MONO, fontSize: 22, letterSpacing: '0.14em', color: C.texto2 }} />
        </div>
        <Palabras texto="El asistente" desde={34} gap={5} dur={24} style={{ ...titulo, marginTop: 26 }} />
        <Palabras texto="de tu negocio" desde={44} gap={5} dur={24} style={titulo} />
        <Palabras
          texto="Un equipo de inteligencia artificial que trabaja para ti."
          desde={78}
          gap={2.4}
          dur={20}
          dy={0.4}
          blur={9}
          style={{ marginTop: 36, fontFamily: SANS, fontSize: 44, letterSpacing: '-0.015em', color: C.texto2 }}
        />
      </div>
    </AbsoluteFill>
  );
};

// =====================================================================================
// 1 · Tu equipo — recorrido por los 4 agentes mientras la voz los nombra (cursor-flyover sin cursor)
// =====================================================================================
export const DUR_EQUIPO = 390;
const TARJ = { aura: L.equipo.aura, altair: L.equipo.altair, rigel: L.equipo.rigel, mira: L.equipo.mira } as Record<string, Rect>;
const CAM_EQUIPO: Clave[] = [
  { f: 0, cx: 1104, cy: 400, z: 1.3 },
  { f: 98, cx: 1104, cy: 405, z: 1.36, ease: lineal },
  { f: 118, cx: 909, cy: 285, z: 1.85 },
  { f: 190, cx: 909, cy: 285, z: 1.88, ease: lineal },
  { f: 208, cx: 1299, cy: 285, z: 1.85 },
  { f: 242, cx: 1299, cy: 285, z: 1.87, ease: lineal },
  { f: 260, cx: 909, cy: 563, z: 1.85 },
  { f: 296, cx: 909, cy: 563, z: 1.87, ease: lineal },
  { f: 314, cx: 1299, cy: 563, z: 1.85 },
  { f: 346, cx: 1299, cy: 563, z: 1.87, ease: lineal },
  { f: 376, cx: 1104, cy: 410, z: 1.33 },
  { f: 390, cx: 1104, cy: 412, z: 1.34, ease: lineal },
];
// el hueco del foco viaja con la cámara de una tarjeta a otra
const PASEO: { f: number; r: Rect }[] = [
  { f: 98, r: TARJ.aura },
  { f: 190, r: TARJ.aura },
  { f: 208, r: TARJ.altair },
  { f: 242, r: TARJ.altair },
  { f: 260, r: TARJ.rigel },
  { f: 296, r: TARJ.rigel },
  { f: 314, r: TARJ.mira },
];
const huecoEn = (f: number): Rect => {
  if (f <= PASEO[0].f) return PASEO[0].r;
  for (let i = 0; i < PASEO.length - 1; i++) {
    const a = PASEO[i];
    const b = PASEO[i + 1];
    if (f >= a.f && f <= b.f) {
      const t = interpolate(f, [a.f, b.f], [0, 1], { ...CL, easing: Easing.bezier(0.55, 0, 0.18, 1) });
      return { x: a.r.x + (b.r.x - a.r.x) * t, y: a.r.y + (b.r.y - a.r.y) * t, w: a.r.w, h: a.r.h };
    }
  }
  return PASEO[PASEO.length - 1].r;
};

export const Equipo: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_EQUIPO, f);
  const foco = rampa(f, 100, 16) * (1 - rampa(f, 346, 22));
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Textura tex="equipo" />
        <Foco hueco={huecoEn(f)} opacidad={foco} radio={12} />
      </Pagina>
      <Rotulo n={1} etiqueta="Tu equipo" titulo="Cuatro agentes, un solo asistente" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 2 · Pídele lo que necesites — el cursor escribe y la respuesta aparece por partes
// =====================================================================================
export const DUR_CHAT = 413;
const D = 8; // la voz nueva pide el tecleo 8 cuadros después que la versión anterior
const CAM_CHAT: Clave[] = [
  { f: 0, cx: 1104, cy: 500, z: 1.25 },
  { f: 40, cx: 1104, cy: 500, z: 1.27, ease: lineal },
  { f: 120, cx: 1104, cy: 515, z: 1.9 },
  { f: 214 + D, cx: 1104, cy: 517, z: 1.98, ease: lineal },
  { f: 222 + D, cx: 1104, cy: 517, z: 1.98, ease: lineal },
  { f: 264 + D, cx: 1110, cy: 322, z: 1.55 },
  { f: 413, cx: 1110, cy: 334, z: 1.61, ease: lineal },
];
const R_CHAT: Rect[] = [
  { x: 1120, y: 74, w: 360, h: 56 },
  { x: 726, y: 148, w: 756, h: 94 },
  { x: 726, y: 244, w: 756, h: 94 },
  { x: 726, y: 346, w: 756, h: 216 },
];

export const Chat: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_CHAT, f);
  const t = L.chat0.tipeo;
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        {f >= 222 + D ? (
          <>
            <Textura tex="chat1" />
            <Revela tex="chat1" partes={R_CHAT.map((r, i) => ({ r, f: [224, 272, 290, 318][i] + D }))} />
          </>
        ) : null}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - fundido(f, 222 + D, 12) }}>
          <Textura tex="chat0" />
          <Tecleo tex="chat0b" caja={{ x: 768, y: 500, w: 672, h: 46 }} x0={t.x0} ws={t.ws} linea={{ x: 0, y: 509, w: 0, h: 28 }} fondo={C.caja} desde={134 + D} hasta={204 + D} fin={1392} />
        </div>
      </Pagina>
      <Cursor
        cam={cam}
        entra={92}
        sale={226 + D}
        clics={[128, 214 + D]}
        ruta={[
          { f: 92, x: 1330, y: 640 },
          { f: 124, x: 990, y: 523 },
          { f: 196 + D, x: 990, y: 523 },
          { f: 210 + D, x: 1416, y: 523 },
        ]}
      />
      <Rotulo n={2} etiqueta="Chat" titulo="Pídele lo que necesites" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 3 · Correo — Altair resume lo importante y Aura mueve la cita que le pidieron cambiar
// =====================================================================================
export const DUR_CORREO = 304;
const CAM_CORREO: Clave[] = [
  { f: 0, cx: 1104, cy: 300, z: 1.72 },
  { f: 150, cx: 1104, cy: 330, z: 1.62 },
  { f: 304, cx: 1104, cy: 338, z: 1.66, ease: lineal },
];
export const Correo: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_CORREO, f);
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Textura tex="correo1" />
        <Revela
          tex="correo1"
          partes={[
            { r: { x: 726, y: 154, w: 756, h: 92 }, f: 12 },
            { r: { x: 726, y: 346, w: 756, h: 176 }, f: 44 },
            { r: { x: 726, y: 246, w: 756, h: 92 }, f: 182 },
            { r: { x: 726, y: 524, w: 756, h: 60 }, f: 194 },
          ]}
        />
        <Lavado r={{ x: 746, y: 418, w: 734, h: 33 }} desde={136} radio={6} />
        <Lavado r={{ x: 726, y: 526, w: 756, h: 34 }} desde={210} radio={6} />
      </Pagina>
      <Rotulo n={3} etiqueta="Altair · Correo" color={AZUL} titulo="Te dice lo importante de tu correo" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 4 · Reporte — Mira arma el del mes; la tarjeta «Excel y PDF» aparece al decirlo
// =====================================================================================
export const DUR_REPORTE = 195;
const ARCHIVO: Rect = { x: 734, y: 560, w: 520, h: 106 };
const CAM_REPORTE: Clave[] = [
  { f: 0, cx: 1104, cy: 330, z: 1.6 },
  { f: 108, cx: 1104, cy: 360, z: 1.62, ease: lineal },
  { f: 148, cx: 994, cy: 560, z: 2.05 },
  { f: 195, cx: 994, cy: 566, z: 2.1, ease: lineal },
];
export const Reporte: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_REPORTE, f);
  const k = spring({ frame: f - 128, fps: 30, config: { damping: 13, stiffness: 170 } });
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Textura tex="reporte1" />
        <Revela
          tex="reporte1"
          partes={[
            { r: { x: 726, y: 154, w: 756, h: 92 }, f: 10 },
            { r: { x: 726, y: 246, w: 756, h: 92 }, f: 24 },
            { r: { x: 726, y: 346, w: 756, h: 212 }, f: 34 },
          ]}
        />
        <Parche r={ARCHIVO} color={C.lienzo} />
        {f >= 128 ? (
          <Recorte tex="reporte1" r={ARCHIVO} style={{ borderRadius: 12, opacity: Math.min(1, k * 1.3), transform: `scale(${0.9 + 0.1 * k}) translateY(${(1 - k) * 12}px)` }} />
        ) : null}
        <Aro r={ARCHIVO} desde={142} radio={14} />
      </Pagina>
      <Rotulo n={4} etiqueta="Mira · Oficina" color={AMARILLO} titulo="Te arma reportes en Excel y PDF" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 5 · Rutinas — «cada lunes a las 8» se escribe, se guarda y queda en la lista
// =====================================================================================
export const DUR_RUTINAS = 410;
const CAM_RUTINAS: Clave[] = [
  { f: 0, cx: 1104, cy: 600, z: 1.35 },
  { f: 28, cx: 1104, cy: 560, z: 1.75 },
  { f: 98, cx: 1104, cy: 562, z: 1.78, ease: lineal },
  { f: 124, cx: 1104, cy: 700, z: 1.8 },
  { f: 226, cx: 1104, cy: 742, z: 1.8, ease: lineal },
  { f: 262, cx: 1104, cy: 935, z: 1.75 },
  { f: 296, cx: 1104, cy: 935, z: 1.76, ease: lineal },
  { f: 330, cx: 1104, cy: 712, z: 1.75 },
  { f: 410, cx: 1104, cy: 716, z: 1.78, ease: lineal },
];
export const Rutinas: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_RUTINAS, f);
  const t = L.tar0.tipeo;
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        {/* después de guardar: la rutina nueva en la lista */}
        <Textura tex="tar1" />
        <Aro r={{ x: 720, y: 884, w: 768, h: 100 }} desde={262} hasta={300} radio={14} />
        <Lavado r={{ x: 734, y: 708, w: 750, h: 42 }} desde={312} radio={6} />
        {/* antes de guardar: el formulario */}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - fundido(f, 226, 10) }}>
          <Textura tex="tar0" />
          <Tecleo tex="tar0b" caja={{ x: 737, y: 480, w: 734, h: 120 }} x0={t.x0} ws={t.ws} linea={{ x: 0, y: 489, w: 0, h: 24 }} fondo={C.lienzo} desde={32} hasta={98} fin={1104} />
          {f >= 32 ? <Recorte tex="tar0b" r={{ x: 1330, y: 860, w: 150, h: 50 }} /> : null}
          <Recorte tex="tar0c" r={{ x: 737, y: 755, w: 366, h: 48 }} style={{ opacity: fundido(f, 134, 5) }} />
          <Recorte tex="tar0c" r={{ x: 737, y: 809, w: 736, h: 48 }} style={{ opacity: fundido(f, 134, 5) }} />
          {f >= 134 ? <Recorte tex="tar0c" r={{ x: 1330, y: 860, w: 150, h: 50 }} /> : null}
          <Lavado r={{ x: 943, y: 641, w: 113, h: 32 }} desde={101} radio={16} />
          <Lavado r={{ x: 737, y: 687, w: 52, h: 32 }} desde={110} radio={16} />
          <Lavado r={{ x: 737, y: 813, w: 734, h: 40 }} desde={160} radio={8} />
        </div>
      </Pagina>
      <Cursor
        cam={cam}
        entra={14}
        sale={236}
        clics={[28, 112, 130, 222]}
        ruta={[
          { f: 14, x: 1560, y: 700 },
          { f: 26, x: 900, y: 540 },
          { f: 98, x: 900, y: 540 },
          { f: 108, x: 763, y: 703 },
          { f: 114, x: 763, y: 703 },
          { f: 126, x: 917, y: 779 },
          { f: 196, x: 917, y: 779 },
          { f: 216, x: 1408, y: 885 },
        ]}
      />
      <Rotulo n={5} etiqueta="Rutinas" titulo="Programa lo que se repite" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 6 · Cuando no estás — el interruptor se prende y aparece «A qué hora revisa todo»
// =====================================================================================
export const DUR_NOESTA = 348;
const CAM_NOESTA: Clave[] = [
  { f: 0, cx: 1070, cy: 450, z: 1.62 },
  { f: 60, cx: 1070, cy: 462, z: 1.7 },
  { f: 190, cx: 1110, cy: 500, z: 1.75 },
  { f: 348, cx: 1110, cy: 505, z: 1.78, ease: lineal },
];
export const NoEsta: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_NOESTA, f);
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Textura tex="noesta0" />
        <Textura tex="noesta1" opacity={fundido(f, 50, 8)} />
        <Lavado r={{ x: 683, y: 414, w: 512, h: 90 }} desde={88} radio={8} />
        <Lavado r={{ x: 683, y: 414, w: 512, h: 90 }} desde={131} radio={8} borde={false} />
        <Lavado r={{ x: 689, y: 514, w: 762, h: 68 }} desde={196} radio={8} />
        <Aro r={{ x: 1151, y: 525, w: 300, h: 32 }} desde={214} radio={10} />
      </Pagina>
      <Cursor
        cam={cam}
        entra={18}
        sale={80}
        clics={[48]}
        ruta={[
          { f: 18, x: 1600, y: 640 },
          { f: 44, x: 1433, y: 448 },
        ]}
      />
      <Rotulo n={6} etiqueta="Cuando no estás" titulo="Trabaja aunque no estés" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 7 · Bandeja — foco en un renglón, editar, guardar, aprobar y deshacer
// =====================================================================================
export const DUR_BANDEJA = 316;
const CAM_BANDEJA: Clave[] = [
  { f: 0, cx: 1104, cy: 505, z: 1.3 },
  { f: 30, cx: 1104, cy: 505, z: 1.34, ease: lineal },
  { f: 80, cx: 1104, cy: 491, z: 1.95 },
  { f: 132, cx: 1104, cy: 495, z: 1.98, ease: lineal },
  { f: 150, cx: 1104, cy: 529, z: 1.95 },
  { f: 174, cx: 1104, cy: 503, z: 1.95 },
  { f: 198, cx: 1104, cy: 503, z: 1.95, ease: lineal },
  { f: 236, cx: 1104, cy: 860, z: 1.5 },
  { f: 316, cx: 1104, cy: 866, z: 1.55, ease: lineal },
];
const ESTADOS_BANDEJA = [
  { tex: 'band0', desde: 0, rosa: { x: 720, y: 409, w: 768, h: 165 } },
  { tex: 'band1', desde: 132, rosa: { x: 720, y: 409, w: 768, h: 240 } },
  { tex: 'band2', desde: 172, rosa: { x: 720, y: 409, w: 768, h: 188 } },
  { tex: 'band3', desde: 196, rosa: { x: 720, y: 409, w: 768, h: 165 } },
];
export const Bandeja: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_BANDEJA, f);
  let actual = 0;
  ESTADOS_BANDEJA.forEach((e, i) => {
    if (f >= e.desde) actual = i;
  });
  const foco = rampa(f, 30, 20) * (1 - rampa(f, 196, 14));
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        {ESTADOS_BANDEJA.map((e, i) => (i > actual ? null : <Textura key={e.tex} tex={e.tex} opacity={i === 0 ? 1 : fundido(f, e.desde, 7)} />))}
        {actual === 1 ? (
          <Tecleo tex="band1" caja={{ x: 770, y: 521, w: 200, h: 26 }} x0={L.band1.tipeo.x0} ws={L.band1.tipeo.ws} linea={{ x: 0, y: 522, w: 0, h: 24 }} fondo={C.lienzo} desde={136} hasta={160} fin={952} />
        ) : null}
        <Foco hueco={ESTADOS_BANDEJA[actual].rosa} opacidad={foco} />
        <Aro r={{ x: 874, y: 1013, w: 172, h: 44 }} desde={218} hasta={300} radio={14} />
      </Pagina>
      <Cursor
        cam={cam}
        entra={100}
        sale={300}
        clics={[128, 168, 192]}
        ruta={[
          { f: 100, x: 1560, y: 720 },
          { f: 124, x: 1370, y: 543 },
          { f: 150, x: 1370, y: 543 },
          { f: 162, x: 1446, y: 618 },
          { f: 172, x: 1446, y: 618 },
          { f: 186, x: 1446, y: 566 },
          { f: 202, x: 1446, y: 566 },
          { f: 232, x: 999, y: 1036 },
        ]}
      />
      <Rotulo n={7} etiqueta="Bandeja" titulo="Tú apruebas lo que sale" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 8 · Qué hace solo — acercamiento al selector, el selector en grande (segmented-thumb-hero)
//     y regreso a lo que siempre te pregunta
// =====================================================================================
export const DUR_SOLO = 251;
const CAM_SOLO_A: Clave[] = [
  { f: 0, cx: 1060, cy: 330, z: 1.5 },
  { f: 18, cx: 1060, cy: 330, z: 1.52, ease: lineal },
  { f: 36, cx: 1339, cy: 116, z: 3.6, ease: Easing.in(Easing.cubic) },
];
const CAM_SOLO_B: Clave[] = [
  { f: 156, cx: 1384, cy: 516, z: 2.7 },
  { f: 184, cx: 1150, cy: 500, z: 1.78, ease: Easing.out(Easing.cubic) },
  { f: 251, cx: 1150, cy: 505, z: 1.82, ease: lineal },
];
const FIJOS: Rect[] = L.aut1.fijos as Rect[];
// tiempos del selector: latido en «automático», el cursor llega, toca, la píldora se desliza y sale el icono nuevo
const T = { latido: 74, cursor: 92, toque: 116, desliza: 119, icono: 127 };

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
  const W = 1080;
  const H = 200;
  const pad = 14;
  const mitad = (W - pad * 2) / 2;
  const desliza = interpolate(f, [T.desliza, T.desliza + 8], [0, 1], { ...CL, easing: Easing.out(Easing.cubic) });
  const latido = f >= T.latido && f < T.latido + 18 ? 1 + 0.03 * Math.sin(((f - T.latido) / 18) * Math.PI) : 1;
  const nuevo = spring({ frame: f - T.icono, fps: 30, config: { damping: 10, stiffness: 220 } });
  const viejo = 1 - interpolate(f, [T.icono, T.icono + 6], [0, 1], { ...CL, easing: Easing.in(Easing.quad) });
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
      <div style={{ position: 'absolute', top: pad, left: pad + desliza * mitad, width: mitad, height: H - pad * 2, borderRadius: (H - pad * 2) / 2, background: C.texto, transform: `scale(${latido})` }} />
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
  const paginaA = f < 40 ? 1 - fundido(f, 20, 16) : 0;
  const entraHero = rampa(f, 24, 22, Easing.out(Easing.cubic));
  const saleHero = rampa(f, 150, 18, Easing.in(Easing.cubic));
  const verHero = f >= 20 && f < 170;
  const paginaB = fundido(f, 156, 16);
  const cx = interpolate(f, [T.cursor, T.cursor + 22], [2050, 1238], { ...CL, easing: Easing.out(Easing.cubic) });
  const cy = interpolate(f, [T.cursor, T.cursor + 22], [1180, 556], { ...CL, easing: Easing.out(Easing.cubic) });
  const toque = f >= T.toque && f < T.toque + 3 ? interpolate(f, [T.toque, T.toque + 3], [1, 0.86]) : f >= T.toque + 3 && f < T.toque + 7 ? interpolate(f, [T.toque + 3, T.toque + 7], [0.86, 1]) : 1;
  const cursorOp = rampa(f, T.cursor, 6) * (1 - rampa(f, T.toque + 16, 10));
  const onda = interpolate(f, [T.toque + 2, T.toque + 14], [0, 1], { ...CL, easing: Easing.out(Easing.quad) });
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      {paginaA > 0 ? (
        <AbsoluteFill style={{ opacity: paginaA, filter: f > 18 ? `blur(${interpolate(f, [18, 36], [0, 14], CL)}px)` : undefined }}>
          <Pagina cam={camA}>
            <Textura tex="aut1" />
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
          {f >= T.toque + 2 && f < T.toque + 16 ? (
            <div style={{ position: 'absolute', left: 1178, top: 496, width: 120, height: 120, borderRadius: 60, border: `3px solid ${C.enlace}`, transform: `scale(${0.3 + 1.2 * onda})`, opacity: 1 - onda }} />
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
      {f >= 156 ? (
        <AbsoluteFill style={{ opacity: paginaB, filter: f < 172 ? `blur(${interpolate(f, [156, 172], [12, 0], CL)}px)` : undefined }}>
          <Pagina cam={camB}>
            <Textura tex="aut1" />
            {FIJOS.map((r, i) => (
              <Aro key={i} r={r} desde={176 + i * 12} radio={999} />
            ))}
          </Pagina>
        </AbsoluteFill>
      ) : null}
      <Rotulo n={8} etiqueta="Qué hace solo" titulo="Tú decides qué hace solo" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 9 · Tus reglas — elige «Nunca», escribe la regla y el renglón baja y se encaja (row-embed)
// =====================================================================================
export const DUR_REGLAS = 271;
const CAM_REGLAS: Clave[] = [
  { f: 0, cx: 1104, cy: 560, z: 1.5 },
  { f: 40, cx: 1104, cy: 470, z: 1.9 },
  { f: 112, cx: 1104, cy: 474, z: 1.96, ease: lineal },
  { f: 148, cx: 1104, cy: 900, z: 1.75 },
  { f: 160, cx: 1104, cy: 902, z: 1.76, ease: lineal },
  { f: 190, cx: 1104, cy: 765, z: 1.42 },
  { f: 271, cx: 1104, cy: 770, z: 1.45, ease: lineal },
];
const FILA_NUEVA: Rect = { x: 720, y: 895, w: 768, h: 50 };
const FILAS_REGLAS = [569, 625, 715, 805, 895, 951];
const CAIDA = Easing.bezier(0.5, 0, 0.8, 0.75);
const ATERRIZA = 150;

export const Reglas: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_REGLAS, f);
  const t = L.reg0.tipeo;
  const vuelo = interpolate(f, [ATERRIZA - 14, ATERRIZA], [0, 1], { ...CL, easing: CAIDA });
  const aire = 1 - vuelo;
  const rebote = f >= ATERRIZA && f < ATERRIZA + 6 ? 1 - Math.sin(((f - ATERRIZA) / 6) * Math.PI) * 0.012 : 1;
  const escala = f < ATERRIZA ? 1.06 - 0.065 * vuelo : rebote;
  const costura = rampa(f, ATERRIZA, 5, Easing.out(Easing.cubic));
  const costuraFuera = rampa(f, ATERRIZA + 5, 8);
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Textura tex="reg1" />
        {f < ATERRIZA + 2 ? (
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
        {f >= ATERRIZA - 14 ? (
          <div style={{ position: 'absolute', left: FILA_NUEVA.x, top: FILA_NUEVA.y, width: FILA_NUEVA.w, height: FILA_NUEVA.h, perspective: 900 }}>
            <Recorte
              tex="reg1"
              r={FILA_NUEVA}
              style={{
                left: 0,
                top: 0,
                borderRadius: 8,
                opacity: rampa(f, ATERRIZA - 14, 5),
                transform: `translateY(${-72 * aire}px) rotateX(${16 * aire}deg) scale(${escala})`,
                boxShadow: `0 ${10 * aire + 2}px ${24 * aire + 4}px rgba(0,0,0,${0.5 * vuelo})`,
              }}
            />
            {f >= ATERRIZA ? (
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
        {FILAS_REGLAS.map((y, i) => (
          <Lavado key={y} r={{ x: 720, y, w: 768, h: 50 }} desde={178 + i * 7} radio={8} borde={false} />
        ))}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - fundido(f, 124, 10) }}>
          <Textura tex="reg0" />
          <Recorte tex="reg0b" r={{ x: 720, y: 424, w: 768, h: 46 }} style={{ opacity: fundido(f, 52, 4) }} />
          <Tecleo tex="reg0b" caja={{ x: 730, y: 470, w: 652, h: 48 }} x0={t.x0} ws={t.ws} linea={{ x: 0, y: 479, w: 0, h: 30 }} fondo={C.lienzo} desde={66} hasta={112} fin={1372} />
          {f >= 66 ? <Recorte tex="reg0b" r={{ x: 1384, y: 472, w: 92, h: 44 }} /> : null}
        </div>
      </Pagina>
      <Cursor
        cam={cam}
        entra={26}
        sale={140}
        clics={[52, 62, 122]}
        ruta={[
          { f: 26, x: 1560, y: 640 },
          { f: 48, x: 989, y: 448 },
          { f: 54, x: 989, y: 448 },
          { f: 60, x: 900, y: 494 },
          { f: 106, x: 900, y: 494 },
          { f: 118, x: 1430, y: 494 },
        ]}
      />
      <Rotulo n={9} etiqueta="Tu negocio · Reglas" titulo="Aprende tus reglas" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 10 · Cómo va — subida tipo grúa desde una cifra hasta la pantalla completa (crane-rise-reveal)
// =====================================================================================
export const DUR_NEGOCIO = 221;
const GRUA = Easing.bezier(0.2, 0, 0.25, 1);
const CAM_NEGOCIO: Clave[] = [
  { f: 0, cx: 811, cy: 303, z: 2.8, ay: 520 },
  { f: 16, cx: 811, cy: 303, z: 2.84, ay: 520, ease: lineal },
  { f: 92, cx: 1104, cy: 560, z: 1.25, ay: 450, ease: GRUA },
  { f: 175, cx: 1104, cy: 572, z: 1.28, ay: 450, ease: lineal },
  { f: 205, cx: 960, cy: 720, z: 1.0, ay: 540 },
  { f: 221, cx: 960, cy: 724, z: 1.006, ay: 540, ease: lineal },
];
const CIFRAS: Rect[] = L.neg0.cifras.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }));
export const Negocio: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_NEGOCIO, f);
  const enfoque = 1 - rampa(f, 20, 24, Easing.inOut(Easing.quad));
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Textura tex="neg0" alto={L.neg0.pageH} />
        <Foco hueco={CIFRAS[0]} opacidad={enfoque} radio={10} />
        {CIFRAS.map((r, i) => (
          <Lavado key={i} r={r} desde={[96, 121, 144, 165][i]} />
        ))}
      </Pagina>
      <Rotulo n={10} etiqueta="Tu negocio · Cómo va" titulo="Todo tu negocio en una pantalla" />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 11 · Cierre — la interfaz se despeja por capas (ui-strip-away), queda la caja de pedir
//      y entra la marca con «Empieza gratis»
// =====================================================================================
export const DUR_CIERRE = 270;
const CAPAS = [
  { r: { x: 0, y: 900, w: 288, h: 180 }, d: [-140, 0], desde: 6 },
  { r: { x: 0, y: 260, w: 288, h: 640 }, d: [-140, 0], desde: 9 },
  { r: { x: 0, y: 0, w: 288, h: 260 }, d: [-120, -40], desde: 12 },
  { r: { x: 920, y: 420, w: 380, h: 72 }, d: [0, -50], desde: 15 },
];
const CAJA: Rect = { x: 766, y: 500, w: 676, h: 46 };
export const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const fondoNegro = rampa(f, 14, 20, Easing.inOut(Easing.quad));
  const viaje = interpolate(f, [10, 26], [0, 1], { ...CL, easing: Easing.inOut(Easing.cubic) });
  const cajaFuera = rampa(f, 30, 10, Easing.in(Easing.quad));
  const cx = 1104 + (960 - 1104) * viaje;
  const cy = 523 + (540 - 523) * viaje;
  const marca = spring({ frame: f - 36, fps: 30, config: { damping: 14, stiffness: 90 } });
  const boton = spring({ frame: f - 152, fps: 30, config: { damping: 12, stiffness: 170 } });
  const alNegro = rampa(f, 255, 15, Easing.inOut(Easing.quad));
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <AbsoluteFill style={{ background: C.lienzo, opacity: 1 - fondoNegro }} />
      <Fragmentos opacidad={rampa(f, 20, 30)} semilla={3} />
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - rampa(f, 4, 14, Easing.in(Easing.quad)) }}>
        <Recorte tex="chat0" r={{ x: 288, y: 0, w: 1632, h: 1080 }} />
        <Parche r={{ x: 900, y: 410, w: 560, h: 150 }} color={C.lienzo} />
      </div>
      {CAPAS.map((c, i) => {
        const k = rampa(f, c.desde, 14, Easing.in(Easing.quad));
        return <Recorte key={i} tex="chat0" r={c.r} style={{ opacity: 1 - k, transform: `translate(${c.d[0] * k}px, ${c.d[1] * k}px)`, filter: k > 0 ? `blur(${7 * k}px)` : undefined }} />;
      })}
      {f < 42 ? (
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
      {f >= 36 ? (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - alNegro }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: -40 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 30, opacity: Math.min(1, marca * 1.2), transform: `scale(${0.86 + 0.14 * marca})`, filter: marca < 0.98 ? `blur(${(1 - marca) * 10}px)` : undefined }}>
              <Marca tam={104} />
              <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 140, letterSpacing: '-0.045em', color: '#f5f5f5', lineHeight: 1 }}>Atendel</span>
            </div>
            <Palabras texto="El asistente de tu negocio, aunque no estés." desde={44} gap={3} dur={20} dy={0.4} blur={9} centrado style={{ marginTop: 40, fontFamily: SANS, fontSize: 44, letterSpacing: '-0.015em', color: C.texto2 }} />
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
                opacity: f < 152 ? 0 : Math.min(1, boton * 1.4),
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


