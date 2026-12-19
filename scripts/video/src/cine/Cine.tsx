// Video «Todo Atendel» (18–19 dic): cámara sobre las pantallas reales de Atendel, con voz y música tranquila.
// Cada escena dura lo que su frase de voz más un respiro (tiempo.ts); lo de adentro va más despacio (Ritmo).
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { CL, MONO, Ritmo } from '../piezas/base';
import { FuentesCine } from './piezas';
import * as T from './Tomas';
import { DURACION, VOZ_ENTRA, desde, dur, factor, type Toma } from './tiempo';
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

/** Entrada y salida suaves de cada escena (sin cortes bruscos). */
const Suave: React.FC<{ d: number; primera: boolean; children: React.ReactNode }> = ({ d, primera, children }) => {
  const f = useCurrentFrame();
  const o = Math.min(primera ? 1 : interpolate(f, [0, 12], [0, 1], CL), interpolate(f, [d - 8, d], [1, 0], CL));
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

export const Cine: React.FC<{ bgm: boolean }> = ({ bgm }) => (
  <AbsoluteFill style={{ background: '#0f0f0f' }}>
    <FuentesCine />
    {ESCENAS.map(([t, E], i) => (
      <Sequence key={t} from={desde(t)} durationInFrames={dur(t)} name={t}>
        <Ritmo.Provider value={factor(t)}>
          <Suave d={dur(t)} primera={i === 0}>
            <E />
          </Suave>
        </Ritmo.Provider>
      </Sequence>
    ))}
    {/* la voz: una frase por escena (cine/voz-cine.py) */}
    {ESCENAS.map(([t]) => (
      <Sequence key={`voz-${t}`} from={desde(t) + VOZ_ENTRA} durationInFrames={dur(t) - VOZ_ENTRA} name={`voz ${t}`}>
        <Audio src={staticFile(`cine/voz/${t}.mp3`)} volume={1} />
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
    {/* música tranquila de fondo: «Making Up» (shortiefoeva2, Freesound, CC0), 70 pulsos por minuto */}
    {bgm ? (
      <Audio
        src={staticFile('audio/sfx/fs-412048.mp3')}
        volume={(f) => 0.55 * interpolate(f, [0, 45], [0.4, 1], CL) * interpolate(f, [DURACION - 75, DURACION], [1, 0], CL)}
      />
    ) : null}
  </AbsoluteFill>
);
export { DURACION };
