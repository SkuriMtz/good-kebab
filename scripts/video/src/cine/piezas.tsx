// Piezas del video «cine». Colores, letras y radios del panel de Atendel (panel.css / globals.css):
// lienzo #0f0f0f, tarjetas #171717, texto #e8e8e8 / #a3a3a3, azul de acción #0071e3,
// Geist (texto), Geist Mono (horas y etiquetas) y Source Serif 4 (títulos, como el panel).
import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Easing, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, CL, Fragmentos, MONO, Palabras, SANS, rampa } from '../piezas/base';

export const SERIF = '"Source Serif 4", Georgia, serif';
export const AURA = C.agentes[0];
export const VERDE = '#144d37'; // globo de quien contesta (el negocio), en oscuro
export const GRIS = '#262626'; // globo del cliente

const CSS_FUENTES = `
@font-face{font-family:Geist;src:url(${staticFile('fuentes/GeistVF.woff2')}) format('woff2');font-weight:100 900;}
@font-face{font-family:'Geist Mono';src:url(${staticFile('fuentes/GeistMonoVF.woff2')}) format('woff2');font-weight:100 900;}
@font-face{font-family:'Source Serif 4';src:url(${staticFile('fuentes/SourceSerif4-opsz-latin.woff2')}) format('woff2');font-weight:200 900;}
`;
export const FuentesCine: React.FC = () => {
  const [h] = useState(() => delayRender('fuentes cine'));
  useEffect(() => {
    Promise.all([
      document.fonts.load('400 40px Geist'),
      document.fonts.load('500 40px Geist'),
      document.fonts.load('400 20px "Geist Mono"'),
      document.fonts.load('400 60px "Source Serif 4"'),
    ])
      .then(() => continueRender(h))
      .catch(() => continueRender(h));
  }, [h]);
  return <style>{CSS_FUENTES}</style>;
};

export const tex = (n: string) => staticFile(`cine/${n}.png`);
export const logo = (n: string) => staticFile(`cine/logos/${n.includes('.') ? n : `${n}.svg`}`);

/** Fondo de todas las tomas: el lienzo del panel y los fragmentos discretos (lecciones 7, 11 y 13). */
export const Fondo: React.FC<{ fragmentos?: number }> = ({ fragmentos = 0.7 }) => (
  <AbsoluteFill style={{ background: C.lienzo }}>
    <Fragmentos opacidad={fragmentos} />
  </AbsoluteFill>
);

/** Título grande a la derecha (tomas del teléfono): etiqueta en Mono y frase en serif. */
export const Titular: React.FC<{ texto: string; desde: number; etiqueta?: string; x?: number; y?: number; ancho?: number; tam?: number; sale?: number }> = ({
  texto,
  desde,
  etiqueta,
  x = 900,
  y = 380,
  ancho = 860,
  tam = 80,
  sale,
}) => {
  const f = useCurrentFrame();
  const fuera = sale === undefined ? 0 : rampa(f, sale, 10, Easing.in(Easing.cubic));
  if (f < desde - 2 || fuera >= 1) return null;
  const pe = rampa(f, desde, 16);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: ancho, opacity: 1 - fuera, transform: `translateY(${-fuera * 24}px)`, filter: fuera > 0.01 ? `blur(${fuera * 10}px)` : undefined }}>
      {etiqueta ? <Etiqueta texto={etiqueta} p={pe} /> : null}
      <Lineas texto={texto} desde={desde + 2} style={{ fontFamily: SERIF, fontWeight: 400, fontSize: tam, lineHeight: 1.08, letterSpacing: '-0.015em', color: '#f2f2f2' }} />
    </div>
  );
};

/** Título abajo, encima de una pantalla del panel (con sombra para leerse). «|» corta la línea. */
export const Leyenda: React.FC<{ texto: string; desde: number; tam?: number; etiqueta?: string; sale?: number; fondo?: boolean }> = ({ texto, desde, tam = 64, etiqueta, sale, fondo = true }) => {
  const f = useCurrentFrame();
  const p = rampa(f, desde, 18);
  const fuera = sale === undefined ? 0 : rampa(f, sale, 10, Easing.in(Easing.cubic));
  if (f < desde - 2 || fuera >= 1) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fondo ? <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 420, background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.62) 45%, rgba(0,0,0,0) 100%)', opacity: p * (1 - fuera) }} /> : null}
      <div style={{ position: 'absolute', left: 120, right: 120, bottom: 84, opacity: 1 - fuera, transform: `translateY(${-fuera * 18}px)`, filter: fuera > 0.01 ? `blur(${fuera * 8}px)` : undefined }}>
        {etiqueta ? <Etiqueta texto={etiqueta} p={p} /> : null}
        <Lineas texto={texto} desde={desde + 2} style={{ fontFamily: SERIF, fontWeight: 400, fontSize: tam, letterSpacing: '-0.015em', color: '#f4f4f4', lineHeight: 1.1 }} />
      </div>
    </AbsoluteFill>
  );
};

const Etiqueta: React.FC<{ texto: string; p: number }> = ({ texto, p }) => (
  <div style={{ fontFamily: MONO, fontSize: 30, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.texto2, marginBottom: 20, opacity: p, transform: `translateY(${(1 - p) * 10}px)` }}>{texto}</div>
);

/** Varias líneas (cortadas con «|»), cada palabra con blur-slide. */
export const Lineas: React.FC<{ texto: string; desde: number; style?: React.CSSProperties }> = ({ texto, desde, style }) => {
  let n = 0;
  return (
    <div style={style}>
      {texto.split('|').map((l, i) => {
        const d = desde + n * 3;
        n += l.trim().split(' ').length;
        return <Palabras key={i} texto={l.trim()} desde={d} gap={3} dur={20} dy={0.3} blur={12} />;
      })}
    </div>
  );
};

// ---------------------------------------------------------------- teléfono
export const TEL = { w: 540, h: 1000, radio: 70, marco: 12 };

/** El cuerpo del teléfono (marco oscuro, isla y pantalla). Lo de adentro va en `children`. */
export const Telefono: React.FC<{ x: number; y: number; escala?: number; style?: React.CSSProperties; children: React.ReactNode; pantalla?: string }> = ({
  x,
  y,
  escala = 1,
  style,
  children,
  pantalla = '#0b0b0b',
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: TEL.w,
      height: TEL.h,
      borderRadius: TEL.radio,
      background: '#1b1b1b',
      boxShadow: '0 0 0 1.5px #3a3a3a, 0 50px 120px rgba(0,0,0,0.7), inset 0 0 0 1px rgba(255,255,255,0.06)',
      transform: `scale(${escala})`,
      transformOrigin: 'center center',
      ...style,
    }}
  >
    <div style={{ position: 'absolute', inset: TEL.marco, borderRadius: TEL.radio - TEL.marco, overflow: 'hidden', background: pantalla }}>
      {children}
      <div style={{ position: 'absolute', top: 14, left: '50%', width: 132, height: 36, marginLeft: -66, borderRadius: 18, background: '#000' }} />
    </div>
  </div>
);

/** Encabezado de la plática de WhatsApp del negocio (la ve el dueño; Aura contesta). */
export const Cabeza: React.FC<{ nombre: string; iniciales: string; nota?: string }> = ({ nombre, iniciales, nota = 'Aura contesta por ti' }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 150, paddingTop: 62, background: '#141414', borderBottom: '1px solid #262626', display: 'flex', alignItems: 'center', gap: 16, paddingLeft: 24, paddingRight: 24, boxSizing: 'border-box' }}>
    <div style={{ width: 56, height: 56, borderRadius: 28, background: '#2d2d2d', color: C.texto, fontFamily: SANS, fontSize: 22, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{iniciales}</div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontFamily: SANS, fontSize: 28, fontWeight: 500, color: C.texto, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nombre}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: SANS, fontSize: 21, color: C.texto2, marginTop: 2 }}>
        <span style={{ width: 10, height: 10, borderRadius: 5, background: AURA }} />
        {nota}
      </div>
    </div>
    <Img src={logo('whatsapp')} style={{ width: 38, height: 38 }} />
  </div>
);

export type Mensaje = {
  /** Cuadro local en que aparece. */
  f: number;
  de: 'cliente' | 'aura' | 'aviso' | 'atendel';
  /** Para los avisos de Atendel: qué agente lo manda (0 Aura, 1 Altair, 2 Rigel, 3 Mira). */
  agente?: number;
  texto?: string;
  foto?: string;
  /** Etiqueta chica debajo (con logo opcional). */
  chip?: { texto: string; logo?: string };
  hora?: string;
};

const SALIDA_BACK = Easing.bezier(0.34, 1.4, 0.64, 1);

/** La plática: los mensajes se apilan desde abajo; cada uno abre su lugar (0fr→1fr) y entra con un pequeño rebote. */
export const Platica: React.FC<{ mensajes: Mensaje[]; arriba?: number; fotoRef?: React.Ref<HTMLDivElement> }> = ({ mensajes, arriba = 150 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: arriba, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 22px 34px', overflow: 'hidden' }}>
      {mensajes.map((m, i) => {
        if (f < m.f) return null;
        const abre = rampa(f, m.f, 9, Easing.out(Easing.cubic));
        const p = rampa(f, m.f + 1, 12, SALIDA_BACK);
        const o = rampa(f, m.f, 5, Easing.out(Easing.quad));
        const propio = m.de === 'aura';
        if (m.de === 'aviso')
          return (
            <div key={i} style={{ display: 'grid', gridTemplateRows: `${abre}fr` }}>
              <div style={{ minHeight: 0, overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0', opacity: o }}>
                  <span style={{ fontFamily: SANS, fontSize: 22, color: '#cfcfcf', background: '#1e1e1e', border: '1px solid #2e2e2e', borderRadius: 14, padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 5, background: AURA }} />
                    {m.texto}
                  </span>
                </div>
              </div>
            </div>
          );
        return (
          <div key={i} style={{ display: 'grid', gridTemplateRows: `${abre}fr` }}>
            <div style={{ minHeight: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: propio ? 'flex-end' : 'flex-start', paddingTop: 12 }}>
                {propio || m.de === 'atendel' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: SANS, fontSize: 21, color: C.texto2, marginBottom: 6, opacity: o }}>
                    <span style={{ width: 10, height: 10, borderRadius: 5, background: C.agentes[m.agente ?? 0] }} />
                    {['Aura', 'Altair', 'Rigel', 'Mira'][m.agente ?? 0]}
                  </div>
                ) : null}
                <div
                  style={{
                    maxWidth: m.foto ? 330 : '84%',
                    background: propio ? VERDE : GRIS,
                    color: propio ? '#eafaf1' : '#ededed',
                    borderRadius: 24,
                    borderBottomRightRadius: propio ? 8 : 24,
                    borderBottomLeftRadius: propio ? 24 : 8,
                    padding: m.foto ? 8 : '16px 20px',
                    fontFamily: SANS,
                    fontSize: 29,
                    lineHeight: 1.3,
                    opacity: o,
                    transform: `translateY(${(1 - p) * 26}px) scale(${0.94 + 0.06 * p})`,
                    transformOrigin: propio ? 'bottom right' : 'bottom left',
                  }}
                >
                  {m.foto ? <Img src={staticFile(m.foto)} style={{ width: 314, height: 416, objectFit: 'cover', borderRadius: 18, display: 'block' }} /> : m.texto}
                  {m.hora ? <div style={{ fontFamily: MONO, fontSize: 17, opacity: 0.6, textAlign: 'right', marginTop: m.foto ? 6 : 4, marginRight: m.foto ? 8 : 0 }}>{m.hora}</div> : null}
                </div>
                {m.chip ? <Chip {...m.chip} desde={m.f + 10} /> : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const Chip: React.FC<{ texto: string; logo?: string; desde: number }> = ({ texto, logo: l, desde }) => {
  const f = useCurrentFrame();
  const p = rampa(f, desde, 12, SALIDA_BACK);
  if (f < desde) return null;
  return (
    <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10, fontFamily: SANS, fontSize: 23, color: C.texto, background: '#1c1c1c', border: '1px solid #343434', borderRadius: 999, padding: '8px 16px', opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 12}px) scale(${0.92 + 0.08 * p})`, transformOrigin: 'right center' }}>
      {l ? <Img src={logo(l)} style={{ width: 26, height: 26 }} /> : <span style={{ width: 10, height: 10, borderRadius: 5, background: C.accion }} />}
      {texto}
    </div>
  );
};

/** Entrada del teléfono desde abajo con un leve giro (una sola vez por escena). */
export const useEntradaTel = (desdeF: number, durF = 20) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [desdeF, desdeF + durF], [0, 1], { ...CL, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  return { p, transform: `perspective(2400px) translateY(${(1 - p) * 260}px) rotateX(${(1 - p) * 18}deg)`, opacity: Math.min(1, p * 2) };
};
