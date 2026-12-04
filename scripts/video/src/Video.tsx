import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { CL, Escena, Fuentes, TRANS } from './piezas/base';
import * as E from './escenas/Escenas';

const ESCENAS = [
  { C: E.Portada, dur: E.DUR_PORTADA },
  { C: E.Equipo, dur: E.DUR_EQUIPO },
  { C: E.Chat, dur: E.DUR_CHAT },
  { C: E.Correo, dur: E.DUR_CORREO },
  { C: E.Reporte, dur: E.DUR_REPORTE },
  { C: E.Rutinas, dur: E.DUR_RUTINAS },
  { C: E.NoEsta, dur: E.DUR_NOESTA },
  { C: E.Bandeja, dur: E.DUR_BANDEJA },
  { C: E.Solo, dur: E.DUR_SOLO },
  { C: E.Reglas, dur: E.DUR_REGLAS },
  { C: E.Negocio, dur: E.DUR_NEGOCIO },
  { C: E.Cierre, dur: E.DUR_CIERRE },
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
const c = (escena: number, f: number, vol = 0.4): Sfx => ({ escena, f, src: CLIC, vol });
const SFX: Sfx[] = [
  ...ESCENAS.slice(1).map((_, i) => ({ escena: i + 1, f: -4, src: WHOOSH, vol: 0.3 })),
  { escena: 1, f: 100, src: SWISH, vol: 0.5 },
  // chat
  c(2, 128),
  { escena: 2, f: 142, src: TECLEO, vol: 0.9, dur: 70 },
  c(2, 222),
  // correo y reporte
  { escena: 3, f: 182, src: POP, vol: 0.45 },
  { escena: 4, f: 128, src: POP, vol: 0.6 },
  // rutinas
  c(5, 28),
  { escena: 5, f: 32, src: TECLEO, vol: 0.9, dur: 66 },
  c(5, 112, 0.32),
  c(5, 130, 0.32),
  c(5, 222),
  { escena: 5, f: 262, src: POP, vol: 0.55 },
  // cuando no estás
  c(6, 48),
  // bandeja
  c(7, 128),
  { escena: 7, f: 136, src: TECLEO, vol: 0.9, dur: 24 },
  c(7, 168),
  c(7, 192),
  { escena: 7, f: 218, src: POP, vol: 0.55 },
  // qué hace solo
  { escena: 8, f: 22, src: SWISH, vol: 0.6 },
  c(8, 117, 0.42),
  { escena: 8, f: 127, src: POP, vol: 0.55 },
  // reglas
  c(9, 52),
  c(9, 62, 0.32),
  { escena: 9, f: 66, src: TECLEO, vol: 0.9, dur: 46 },
  c(9, 122),
  { escena: 9, f: 149, src: POP, vol: 0.6 },
  // cómo va
  { escena: 10, f: 18, src: SWISH, vol: 0.6 },
  // cierre
  { escena: 11, f: 152, src: POP, vol: 0.6 },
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
      <Sequence key={`v${i}`} from={INICIOS[i] + E.VOZ}>
        <Audio src={staticFile(`voz/l${i}.mp3`)} />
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
