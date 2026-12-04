import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { Escena, Fuentes, TRANS, CL } from './piezas/base';
import {
  Bandeja,
  Chat,
  Cierre,
  DUR_BANDEJA,
  DUR_CHAT,
  DUR_CIERRE,
  DUR_NEGOCIO,
  DUR_PORTADA,
  DUR_REGLAS,
  DUR_SOLO,
  Negocio,
  Portada,
  Reglas,
  Solo,
  VOZ,
} from './escenas/Escenas';

const ESCENAS = [
  { C: Portada, dur: DUR_PORTADA },
  { C: Chat, dur: DUR_CHAT },
  { C: Bandeja, dur: DUR_BANDEJA },
  { C: Negocio, dur: DUR_NEGOCIO },
  { C: Reglas, dur: DUR_REGLAS },
  { C: Solo, dur: DUR_SOLO },
  { C: Cierre, dur: DUR_CIERRE },
];
// cada escena empieza TRANS cuadros antes de que termine la anterior (se enciman en la transición)
const INICIOS: number[] = [];
ESCENAS.reduce((t, e) => {
  INICIOS.push(t);
  return t + e.dur - TRANS;
}, 0);
export const DURACION = INICIOS[INICIOS.length - 1] + ESCENAS[ESCENAS.length - 1].dur;

// Efectos de sonido (Freesound, CC0; ver public/audio/sfx/FREESOUND-CREDITS.md), en cuadros dentro de cada escena
const CLIC = 'audio/sfx/fs-546974.mp3';
const TECLEO = 'audio/sfx/fs-250390.mp3';
const WHOOSH = 'audio/sfx/fs-71852.mp3';
const POP = 'audio/sfx/fs-878606.mp3';
const SWISH = 'audio/sfx/fs-878248.mp3';
type Sfx = { escena: number; f: number; src: string; vol: number; dur?: number };
const SFX: Sfx[] = [
  // transiciones entre pasos
  ...[1, 2, 3, 4, 5, 6].map((i) => ({ escena: i, f: -4, src: WHOOSH, vol: 0.3 })),
  // 1 · chat
  { escena: 1, f: 128, src: CLIC, vol: 0.4 },
  { escena: 1, f: 134, src: TECLEO, vol: 0.9, dur: 72 },
  { escena: 1, f: 214, src: CLIC, vol: 0.4 },
  // 2 · bandeja
  { escena: 2, f: 218, src: CLIC, vol: 0.4 },
  { escena: 2, f: 226, src: TECLEO, vol: 0.9, dur: 26 },
  { escena: 2, f: 264, src: CLIC, vol: 0.4 },
  { escena: 2, f: 288, src: CLIC, vol: 0.4 },
  { escena: 2, f: 314, src: POP, vol: 0.55 },
  // 3 · cómo va
  { escena: 3, f: 28, src: SWISH, vol: 0.6 },
  // 4 · reglas
  { escena: 4, f: 132, src: CLIC, vol: 0.4 },
  { escena: 4, f: 146, src: CLIC, vol: 0.32 },
  { escena: 4, f: 150, src: TECLEO, vol: 0.9, dur: 54 },
  { escena: 4, f: 214, src: CLIC, vol: 0.4 },
  { escena: 4, f: 249, src: POP, vol: 0.6 },
  // 5 · qué hace solo
  { escena: 5, f: 118, src: SWISH, vol: 0.6 },
  { escena: 5, f: 195, src: CLIC, vol: 0.42 },
  { escena: 5, f: 205, src: POP, vol: 0.55 },
  // cierre
  { escena: 6, f: 256, src: POP, vol: 0.6 },
];

export const Video: React.FC<{ bgm: boolean }> = ({ bgm }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Fuentes />
    {ESCENAS.map(({ C: Comp, dur }, i) => (
      <Sequence key={i} from={INICIOS[i]} durationInFrames={dur}>
        <Escena dur={dur} entra={i > 0} sale={i < ESCENAS.length - 1}>
          <Comp />
        </Escena>
      </Sequence>
    ))}
    {/* voz (ElevenLabs, voz «Sarah»), cada frase entra en el cuadro VOZ de su escena */}
    {ESCENAS.map((_, i) => (
      <Sequence key={`v${i}`} from={INICIOS[i] + VOZ}>
        <Audio src={staticFile(`voz/l${i}.mp3`)} volume={1} />
      </Sequence>
    ))}
    {SFX.map((s, i) => (
      <Sequence key={`s${i}`} from={INICIOS[s.escena] + s.f} durationInFrames={s.dur ?? 60}>
        <Audio src={staticFile(s.src)} volume={(f) => (s.dur ? s.vol * interpolate(f, [s.dur - 8, s.dur], [1, 0], CL) : s.vol)} />
      </Sequence>
    ))}
    {bgm ? (
      <Audio
        src={staticFile('audio/house-vibez.mp3')}
        volume={(f) => 0.12 * interpolate(f, [0, 45], [0, 1], CL) * interpolate(f, [DURACION - 75, DURACION], [1, 0], CL)}
      />
    ) : null}
  </AbsoluteFill>
);
