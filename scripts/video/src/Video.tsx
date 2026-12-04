import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { CL, Escena, Fuentes, TRANS } from './piezas/base';
import * as E from './escenas/Escenas';

const ESCENAS = [
  { C: E.Apertura, dur: E.DUR_APERTURA },
  { C: E.Equipo, dur: E.DUR_EQUIPO },
  { C: E.Montaje, dur: E.DUR_MONTAJE },
  { C: E.Chat, dur: E.DUR_CHAT },
  { C: E.Apps, dur: E.DUR_APPS },
  { C: E.Presenta, dur: E.DUR_PRESENTA },
  { C: E.Rutinas, dur: E.DUR_RUTINAS },
  { C: E.Bandeja, dur: E.DUR_BANDEJA },
  { C: E.Avisos, dur: E.DUR_AVISOS },
  { C: E.Cierre, dur: E.DUR_CIERRE },
];
// cada escena empieza TRANS cuadros antes de que termine la anterior (se enciman en la transición)
const INICIOS: number[] = [];
ESCENAS.reduce((t, e) => {
  INICIOS.push(t);
  return t + e.dur - TRANS;
}, 0);
export const DURACION = INICIOS[INICIOS.length - 1] + ESCENAS[ESCENAS.length - 1].dur;

// Voz (ElevenLabs, voz «Sarah»): una frase por escena; la de hojas y PowerPoint (l5) empieza al
// final de la escena de apps (sobre Google Sheets y Excel) y sigue en la de la presentación.
const VOCES: { escena: number; f: number; linea: number }[] = [
  { escena: 0, f: E.VOZ, linea: 0 },
  { escena: 1, f: E.VOZ, linea: 1 },
  { escena: 2, f: E.VOZ, linea: 2 },
  { escena: 3, f: E.VOZ, linea: 3 },
  { escena: 4, f: E.VOZ, linea: 4 },
  { escena: 4, f: 342, linea: 5 },
  { escena: 6, f: E.VOZ, linea: 6 },
  { escena: 7, f: E.VOZ, linea: 7 },
  { escena: 8, f: E.VOZ, linea: 8 },
  { escena: 9, f: E.VOZ, linea: 9 },
];

// Efectos de sonido (Freesound, CC0; ver public/audio/sfx/FREESOUND-CREDITS.md), en cuadros dentro de cada escena
const CLIC = 'audio/sfx/fs-546974.mp3';
const TECLEO = 'audio/sfx/fs-250390.mp3';
const WHOOSH = 'audio/sfx/fs-71852.mp3';
const POP = 'audio/sfx/fs-878606.mp3';
const SWISH = 'audio/sfx/fs-878248.mp3';
const SUBIDA = 'audio/sfx/fs-685256.mp3';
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
  // ¿cómo funciona?: se escribe, se manda, alguien del equipo la toma… y luego cientos
  { escena: 2, f: 50, src: TECLEO, vol: 0.9, dur: 44 },
  c(2, 100),
  pop(2, 114, 0.28),
  { escena: 2, f: 164, src: TECLEO, vol: 0.8, dur: 22 },
  c(2, 190),
  pop(2, 204, 0.28),
  { escena: 2, f: 233, src: TECLEO, vol: 0.7, dur: 13 },
  c(2, 250),
  pop(2, 264, 0.28),
  c(2, 280),
  pop(2, 288, 0.28),
  { escena: 2, f: 280, src: SUBIDA, vol: 0.55, dur: 92 },
  { escena: 2, f: 370, src: WHOOSH, vol: 0.4 },
  // la respuesta
  pop(3, 16, 0.3),
  // apps
  { escena: 4, f: 92, src: SWISH, vol: 0.5 },
  { escena: 4, f: 238, src: SWISH, vol: 0.45 },
  // presentación y el ajuste de mandarla sola
  pop(5, 44, 0.6),
  c(5, 108, 0.42),
  // rutinas
  c(6, 20),
  { escena: 6, f: 22, src: TECLEO, vol: 0.9, dur: 50 },
  c(6, 104, 0.32),
  c(6, 126, 0.32),
  c(6, 178),
  pop(6, 214, 0.55),
  // bandeja
  c(7, 118),
  pop(7, 160, 0.5),
  // avisos por WhatsApp: cada uno llega con un «pop» suave; luego decenas
  pop(8, 60, 0.3),
  pop(8, 116, 0.3),
  pop(8, 148, 0.3),
  pop(8, 172, 0.3),
  pop(8, 204, 0.3),
  { escena: 8, f: 220, src: SWISH, vol: 0.45 },
  pop(8, 283, 0.45),
  // cierre
  pop(9, 155, 0.6),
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
