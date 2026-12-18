// Video «cine» (18 dic): cámara sobre las pantallas reales de Atendel, con la música marcando cada corte.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { MONO } from '../piezas/base';
import { CL } from '../piezas/base';
import { FuentesCine } from './piezas';
import * as T from './Tomas';
import { DURACION, desde, dur, type Toma } from './tiempo';
import { SONIDOS } from './sonidos';

const ESCENAS: [Toma, React.FC][] = [
  ['caos', T.Caos],
  ['marca', T.MarcaToma],
  ['equipo', T.Equipo],
  ['pedir', T.Pedir],
  ['grupo', T.Grupo],
  ['foto', T.Foto],
  ['vision', T.Vision],
  ['cotiza', T.Cotiza],
  ['seguimiento', T.Seguimiento],
  ['pase', T.Pase],
  ['agenda', T.Agenda],
  ['correo', T.Correo],
  ['ficha', T.Ficha],
  ['aprobar', T.Aprobar],
  ['plan', T.Plan],
  ['hecho', T.Hecho],
  ['apps', T.Apps],
  ['autonomia', T.Autonomia],
  ['avisos', T.Avisos],
  ['celular', T.Celular],
  ['cierre', T.Cierre],
];

export const Cine: React.FC<{ bgm: boolean }> = ({ bgm }) => (
  <AbsoluteFill style={{ background: '#0f0f0f' }}>
    <FuentesCine />
    {ESCENAS.map(([t, E]) => (
      <Sequence key={t} from={desde(t)} durationInFrames={dur(t)} name={t}>
        <E />
      </Sequence>
    ))}
    {/* todo lo que se ve son datos de ejemplo: se dice en pantalla, discreto */}
    <Sequence from={desde('equipo')} durationInFrames={desde('cierre') - desde('equipo')} name="datos de ejemplo">
      <div style={{ position: 'absolute', right: 40, top: 32, fontFamily: MONO, fontSize: 22, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(232,232,232,0.55)' }}>Datos de ejemplo</div>
    </Sequence>
    {SONIDOS.map((s, i) => (
      <Sequence key={i} from={Math.max(0, s.f)} durationInFrames={s.dur ?? 150} name={`sfx ${s.nota}`}>
        <Audio src={staticFile(`audio/sfx/${s.src}`)} volume={s.vol} />
      </Sequence>
    ))}
    {bgm ? (
      <Audio
        src={staticFile('audio/cat-walk.mp3')}
        volume={(f) => 0.32 * interpolate(f, [DURACION - 50, DURACION], [1, 0], CL)}
      />
    ) : null}
  </AbsoluteFill>
);
export { DURACION };
