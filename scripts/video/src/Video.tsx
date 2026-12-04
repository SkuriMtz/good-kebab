import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { CL, Escena, Fuentes, TRANS } from './piezas/base';
import * as E from './escenas/Escenas';

const ESCENAS = [
  { C: E.Apertura, dur: E.DUR_APERTURA },
  { C: E.Equipo, dur: E.DUR_EQUIPO },
  { C: E.Chat, dur: E.DUR_CHAT },
  { C: E.Apps, dur: E.DUR_APPS },
  { C: E.Presenta, dur: E.DUR_PRESENTA },
  { C: E.Rutinas, dur: E.DUR_RUTINAS },
  { C: E.Bandeja, dur: E.DUR_BANDEJA },
  { C: E.Cierre, dur: E.DUR_CIERRE },
];
// cada escena empieza TRANS cuadros antes de que termine la anterior (se enciman en la transición)
const INICIOS: number[] = [];
ESCENAS.reduce((t, e) => {
  INICIOS.push(t);
  return t + e.dur - TRANS;
}, 0);
export const DURACION = INICIOS[INICIOS.length - 1] + ESCENAS[ESCENAS.length - 1].dur;

// Voz (ElevenLabs, voz «Sarah»): cada frase en su escena; la de hojas y PowerPoint empieza al final
// de la escena de apps (sobre Google Sheets y Excel) y sigue en la de la presentación.
const VOCES: { escena: number; f: number; linea: number }[] = [
  { escena: 0, f: E.VOZ, linea: 0 },
  { escena: 1, f: E.VOZ, linea: 1 },
  { escena: 2, f: E.VOZ, linea: 2 },
  { escena: 3, f: E.VOZ, linea: 3 },
  { escena: 3, f: 342, linea: 4 },
  { escena: 5, f: E.VOZ, linea: 5 },
  { escena: 6, f: E.VOZ, linea: 6 },
  { escena: 7, f: E.VOZ, linea: 7 },
];

// Efectos de sonido (Freesound, CC0; ver public/audio/sfx/FREESOUND-CREDITS.md), en cuadros dentro de cada escena
const CLIC = 'audio/sfx/fs-546974.mp3';
const TECLEO = 'audio/sfx/fs-250390.mp3';
const WHOOSH = 'audio/sfx/fs-71852.mp3';
const POP = 'audio/sfx/fs-878606.mp3';
const SWISH = 'audio/sfx/fs-878248.mp3';
type Sfx = { escena: number; f: number; src: string; vol: number; dur?: number };
const c = (escena: number, f: number, vol = 0.4): Sfx => ({ escena, f, src: CLIC, vol });
const pop = (escena: number, f: number, vol = 0.5): Sfx => ({ escena, f, src: POP, vol });
const SFX: Sfx[] = [
  ...ESCENAS.slice(1).map((_, i) => ({ escena: i + 1, f: -4, src: WHOOSH, vol: 0.3 })),
  // tu equipo: un «pop» suave cuando se enciende cada uno
  pop(1, 99, 0.35),
  pop(1, 194, 0.35),
  pop(1, 257, 0.35),
  pop(1, 322, 0.35),
  // chat
  c(2, 22),
  { escena: 2, f: 26, src: TECLEO, vol: 0.9, dur: 60 },
  c(2, 94),
  // apps
  { escena: 3, f: 92, src: SWISH, vol: 0.5 },
  { escena: 3, f: 238, src: SWISH, vol: 0.45 },
  // presentación y el ajuste de mandarla sola
  pop(4, 44, 0.6),
  c(4, 108, 0.42),
  // rutinas
  c(5, 20),
  { escena: 5, f: 22, src: TECLEO, vol: 0.9, dur: 50 },
  c(5, 104, 0.32),
  c(5, 126, 0.32),
  c(5, 178),
  pop(5, 214, 0.55),
  // bandeja
  c(6, 118),
  pop(6, 160, 0.5),
  // cierre
  pop(7, 155, 0.6),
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
    {VOCES.map((v, i) => (
      <Sequence key={`v${i}`} from={INICIOS[v.escena] + v.f}>
        <Audio src={staticFile(`voz/l${v.linea}.mp3`)} />
      </Sequence>
    ))}
    {SFX.map((s, i) => (
      <Sequence key={`s${i}`} from={INICIOS[s.escena] + s.f} durationInFrames={s.dur ?? 60}>
        <Audio src={staticFile(s.src)} volume={(f) => (s.dur ? s.vol * interpolate(f, [s.dur - 8, s.dur], [1, 0], CL) : s.vol)} />
      </Sequence>
    ))}
    {bgm ? (
      <Audio src={staticFile('audio/house-vibez.mp3')} volume={(f) => 0.12 * interpolate(f, [0, 45], [0, 1], CL) * interpolate(f, [DURACION - 75, DURACION], [1, 0], CL)} />
    ) : null}
  </AbsoluteFill>
);
