// Anuncio corto de Atendel (unos 17 s), aparte del video «Así se usa».
// Gente de verdad moviéndose (toma de Higgsfield, MiniMax Hailuo) + foto (Higgsfield, Z Image)
// + pantallas reales de Atendel. La voz (ElevenLabs, «Sarah») marca los cortes, palabra por palabra.
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame } from 'remotion';
import { C, CL, Fragmentos, Fuentes, Leyenda, Marca, Pagina, Palabras, SANS, Textura, camara, rampa, type Rect } from '../piezas/base';
import * as E from '../escenas/Escenas';

export const DUR_ANUNCIO = 525;
const VOZ = 6;
// Cortes (cuadros), medidos sobre la voz: «Mientras tú atiendes» 76, «agenda» 210, «avisa» 250, «Tú solo» 302, «Atendel» 359
const CORTES = { salon: 64, chat: 214, avisos: 260, cafe: 300, marca: 348 };

/** Una toma que entra con un fundido corto (corte suave). */
const Toma: React.FC<{ children: React.ReactNode; dur: number }> = ({ children, dur }) => {
  const f = useCurrentFrame();
  const entra = rampa(f, 0, 6, Easing.out(Easing.quad));
  return <AbsoluteFill style={{ opacity: entra, transform: `scale(${1.03 - 0.03 * entra})` }}>{children}</AbsoluteFill>;
};

// 1 · «¿Tu WhatsApp no deja de sonar?»: el teléfono en el mostrador y los mensajes que no paran
const MENSAJES = ['¿Tienen lugar mañana a las 5?', '¿Cuánto cuesta el tinte?', 'Necesito cambiar mi cita del viernes', '¿Aceptan tarjeta?', '¿Ya abrieron?', 'Buenas, ¿me pueden agendar?'];
const LLEGAN = [4, 14, 22, 29, 35, 40];
const Notificacion: React.FC<{ texto: string; desde: number; i: number; total: number }> = ({ texto, desde, i, total }) => {
  const f = useCurrentFrame();
  if (f < desde) return null;
  const k = spring({ frame: f - desde, fps: 30, config: { damping: 15, stiffness: 200 } });
  const encima = total - 1 - i; // las nuevas arriba, las de antes se recorren hacia abajo
  return (
    <div
      style={{
        position: 'absolute',
        left: 1920 - 620 - 70,
        top: 70 + encima * 104,
        width: 620,
        height: 92,
        borderRadius: 22,
        background: 'rgba(30,30,32,0.92)',
        boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        padding: '0 22px',
        fontFamily: SANS,
        opacity: Math.min(1, k * 1.4) * (encima > 4 ? 0 : 1 - encima * 0.12),
        transform: `translateY(${(1 - Math.min(1, k)) * -40}px) scale(${0.94 + 0.06 * Math.min(1, k)})`,
      }}
    >
      <div style={{ width: 50, height: 50, borderRadius: 14, background: '#25a35a', display: 'grid', placeItems: 'center', flex: 'none' }}>
        <svg width={28} height={28} viewBox="0 0 24 24" fill="#fff">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" />
        </svg>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 20, color: '#a1a1a6', display: 'flex', justifyContent: 'space-between', width: 512 }}>
          <span>WhatsApp · Cliente</span>
          <span>ahora</span>
        </div>
        <div style={{ fontSize: 25, color: '#f5f5f7', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>{texto}</div>
      </div>
    </div>
  );
};
const Gancho: React.FC = () => {
  const f = useCurrentFrame();
  const llegadas = LLEGAN.filter((d) => f >= d).length;
  return (
    <AbsoluteFill style={{ background: C.negro, overflow: 'hidden', opacity: rampa(f, 0, 6) }}>
      <Img src={staticFile('foto/telefono.jpg')} style={{ position: 'absolute', inset: 0, width: 1920, height: 1080, objectFit: 'cover', transformOrigin: '58% 58%', transform: `scale(${1.04 + 0.1 * (f / 70)}) translateX(${Math.sin(f * 2.2) * (f % 7 < 2 ? 1.5 : 0)}px)`, filter: 'brightness(0.72)' }} />
      {MENSAJES.map((t, i) => (i < llegadas ? <Notificacion key={i} texto={t} desde={LLEGAN[i]} i={i} total={llegadas} /> : null))}
      <AbsoluteFill style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0) 45%)' }} />
      <div style={{ position: 'absolute', left: 120, bottom: 110, width: 1600 }}>
        <Palabras texto="¿Tu WhatsApp no deja de sonar?" desde={4} gap={3} dur={16} style={{ fontFamily: SANS, fontWeight: 500, fontSize: 84, letterSpacing: '-0.04em', color: '#fff', lineHeight: 1.05 }} />
      </div>
    </AbsoluteFill>
  );
};

// 2 · «Mientras tú atiendes…»: la toma de la estética (gente de verdad moviéndose)
const Salon: React.FC = () => (
  <AbsoluteFill style={{ background: C.negro }}>
    <OffthreadVideo src={staticFile('anuncio/salon.mp4')} muted style={{ width: 1920, height: 1080, objectFit: 'cover' }} />
    <Leyenda texto="Mientras tú atiendes…" desde={8} />
  </AbsoluteFill>
);

// 3 · «…Atendel les contesta a tus clientes, agenda sus citas»: la respuesta real del chat
const CAM_CHAT = [
  { f: 0, cx: 1104, cy: 250, z: 2.05 },
  { f: 50, cx: 1104, cy: 262, z: 2.15, ease: (t: number) => t },
];
const ChatReal: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Pagina cam={camara(CAM_CHAT, f)}>
        <Textura tex="chat1" />
      </Pagina>
      <Leyenda texto="Contesta y agenda por ti" desde={2} />
    </AbsoluteFill>
  );
};

// 4 · «…y te avisa de lo importante»: el teléfono con los avisos por WhatsApp (la escena del video, ya con avisos)
const AvisosReal: React.FC = () => (
  <AbsoluteFill>
    <Sequence from={-226}>
      <E.Avisos />
    </Sequence>
  </AbsoluteFill>
);

// 5 · «Tú solo apruebas»: la dueña en el café aprueba desde su teléfono (la tarjeta real de la Bandeja)
const TARJETA: Rect = { x: 720, y: 409, w: 768, h: 165 };
const APROBAR: Rect = { x: 1409, y: 527, w: 74, h: 32 };
const Cafe: React.FC = () => {
  const f = useCurrentFrame();
  const sube = spring({ frame: f - 4, fps: 30, config: { damping: 16, stiffness: 150 } });
  const toque = f >= 26 ? spring({ frame: f - 26, fps: 30, config: { damping: 12, stiffness: 220 } }) : 0;
  const listo = rampa(f, 30, 8);
  const escala = 1.0;
  return (
    <AbsoluteFill style={{ background: C.negro, overflow: 'hidden' }}>
      <Img src={staticFile('anuncio/cafe.jpg')} style={{ position: 'absolute', left: -480, top: -135, width: 2400, height: 1350, maxWidth: 'none', transformOrigin: '50% 35%', transform: `scale(${1 + 0.05 * (f / 48)})`, filter: 'brightness(0.86)' }} />
      <AbsoluteFill style={{ background: 'linear-gradient(to left, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 55%)' }} />
      {/* la tarjeta real de «Para aprobar», flotando a la derecha */}
      <div
        style={{
          position: 'absolute',
          left: 1920 - TARJETA.w * escala - 80,
          top: 250,
          width: TARJETA.w * escala,
          height: TARJETA.h * escala,
          borderRadius: 18,
          overflow: 'hidden',
          boxShadow: '0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)',
          background: C.lienzo,
          opacity: Math.min(1, sube * 1.3),
          transform: `translateY(${(1 - Math.min(1, sube)) * 60}px)`,
        }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, width: TARJETA.w, height: TARJETA.h, overflow: 'hidden', transformOrigin: '0 0', transform: `scale(${escala})` }}>
          <Img src={staticFile('tex/band0.png')} style={{ position: 'absolute', left: -TARJETA.x, top: -TARJETA.y, width: 1920, height: 1080, maxWidth: 'none' }} />
        </div>
      </div>
      {/* el toque en «Aprobar» */}
      {toque > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: 1920 - TARJETA.w * escala - 80 + (APROBAR.x - TARJETA.x + APROBAR.w / 2) * escala - 34,
            top: 250 + (APROBAR.y - TARJETA.y + APROBAR.h / 2) * escala - 34,
            width: 68,
            height: 68,
            borderRadius: 34,
            background: 'rgba(255,255,255,0.35)',
            opacity: 1 - rampa(f, 34, 10),
            transform: `scale(${0.4 + 0.8 * toque})`,
          }}
        />
      ) : null}
      {/* «Aprobado · Deshacer» */}
      <div style={{ position: 'absolute', left: 1920 - 80 - 198 * 1.3 - 140, top: 250 + TARJETA.h * escala + 30, width: 198 * 1.3, height: 66 * 1.3, opacity: listo, transform: `translateY(${(1 - listo) * 14}px)` }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 198, height: 66, overflow: 'hidden', transformOrigin: '0 0', transform: 'scale(1.3)' }}>
          <Img src={staticFile('tex/band3.png')} style={{ position: 'absolute', left: -861, top: -1013, width: 1920, height: 1080, maxWidth: 'none' }} />
        </div>
      </div>
      <Leyenda texto="Tú solo apruebas" desde={2} />
    </AbsoluteFill>
  );
};

// 6 · «Atendel: el asistente de tu negocio. Empieza gratis.»
const Marcafinal: React.FC = () => {
  const f = useCurrentFrame();
  const marca = spring({ frame: f - 4, fps: 30, config: { damping: 14, stiffness: 120 } });
  const boton = spring({ frame: f - 96, fps: 30, config: { damping: 12, stiffness: 190 } });
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos semilla={3} opacidad={0.8} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: -20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, opacity: Math.min(1, marca * 1.2), transform: `scale(${0.86 + 0.14 * marca})`, filter: marca < 0.98 ? `blur(${(1 - marca) * 10}px)` : undefined }}>
            <Marca tam={100} />
            <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 136, letterSpacing: '-0.045em', color: '#f5f5f5', lineHeight: 1 }}>Atendel</span>
          </div>
          <Palabras texto="El asistente de tu negocio" desde={42} gap={4} dur={18} dy={0.4} blur={9} centrado style={{ marginTop: 34, fontFamily: SANS, fontSize: 46, letterSpacing: '-0.02em', color: C.texto2 }} />
          <div
            style={{
              marginTop: 52,
              padding: '22px 46px',
              borderRadius: 12,
              background: C.accion,
              color: '#ffffff',
              fontFamily: SANS,
              fontWeight: 500,
              fontSize: 34,
              letterSpacing: '-0.01em',
              opacity: f < 96 ? 0 : Math.min(1, boton * 1.4),
              transform: `scale(${0.8 + 0.2 * boton})`,
            }}
          >
            Empieza gratis
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const CLIC = 'audio/sfx/fs-546974.mp3';
const WHOOSH = 'audio/sfx/fs-71852.mp3';
const POP = 'audio/sfx/fs-878606.mp3';

export const Anuncio: React.FC<{ bgm: boolean }> = ({ bgm }) => {
  const tomas: { desde: number; hasta: number; C: React.FC }[] = [
    { desde: 0, hasta: CORTES.salon, C: Gancho },
    { desde: CORTES.salon, hasta: CORTES.chat, C: Salon },
    { desde: CORTES.chat, hasta: CORTES.avisos, C: ChatReal },
    { desde: CORTES.avisos, hasta: CORTES.cafe, C: AvisosReal },
    { desde: CORTES.cafe, hasta: CORTES.marca, C: Cafe },
    { desde: CORTES.marca, hasta: DUR_ANUNCIO, C: Marcafinal },
  ];
  const sonidos = [
    ...LLEGAN.map((f) => ({ f, src: POP, vol: 0.32 })),
    ...[CORTES.salon, CORTES.chat, CORTES.avisos, CORTES.cafe, CORTES.marca].map((f) => ({ f: f - 4, src: WHOOSH, vol: 0.28 })),
    { f: CORTES.cafe + 26, src: CLIC, vol: 0.45 },
    { f: CORTES.cafe + 30, src: POP, vol: 0.35 },
    { f: CORTES.marca + 96, src: POP, vol: 0.55 },
  ];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Fuentes />
      {tomas.map(({ desde, hasta, C: Comp }, i) => (
        <Sequence key={i} from={desde} durationInFrames={hasta - desde}>
          <Toma dur={hasta - desde}>
            <Comp />
          </Toma>
        </Sequence>
      ))}
      <Sequence from={VOZ}>
        <Audio src={staticFile('anuncio/voz.mp3')} />
      </Sequence>
      {sonidos.map((s, i) => (
        <Sequence key={i} from={s.f} durationInFrames={60}>
          <Audio src={staticFile(s.src)} volume={s.vol} />
        </Sequence>
      ))}
      {bgm ? <Audio src={staticFile('audio/house-vibez.mp3')} volume={(f) => 0.16 * interpolate(f, [0, 8], [0, 1], CL) * interpolate(f, [DUR_ANUNCIO - 30, DUR_ANUNCIO], [1, 0], CL)} /> : null}
    </AbsoluteFill>
  );
};
