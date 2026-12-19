// Video «Todo Atendel» (18–19 dic): cámara sobre las pantallas reales de Atendel, con voz y música tranquila.
// Cada escena dura lo que su frase de voz más un respiro (tiempo.ts); lo de adentro va más despacio (Ritmo).
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { CL, Ritmo } from '../piezas/base';
import { FuentesCine } from './piezas';
import * as T from './Tomas';
import { DURACION, ORDEN, VOZ_ENTRA, desde, dur, factor, type Toma } from './tiempo';
import { SONIDOS } from './sonidos';

const COMPONENTE: Record<Toma, React.FC> = {
  marca: T.MarcaToma,
  cotiza: T.Cotiza,
  seguimiento: T.Seguimiento,
  pase: T.Pase,
  pedir: T.Pedir,
  r_agenda: T.RAgenda,
  r_clientes: T.RClientes,
  r_bandeja: T.RBandeja,
  r_negocio: T.RNegocio,
  apps: T.Apps,
  correo: T.Correo,
  avisos: T.Avisos,
  rutinas: T.Rutinas,
  celular: T.Celular,
  cierre: T.Cierre,
};
/** El recorrido del panel va seguido, como si navegaras: sin fundido entre estas tomas. */
const SIGUE = new Set<Toma>(['pedir', 'r_agenda', 'r_clientes', 'r_bandeja']);
const ESCENAS = ORDEN.map((t) => [t, COMPONENTE[t]] as const);

/** Entrada y salida suaves de cada escena (sin cortes bruscos). */
const Suave: React.FC<{ d: number; entra: boolean; sale: boolean; children: React.ReactNode }> = ({ d, entra, sale, children }) => {
  const f = useCurrentFrame();
  const o = Math.min(entra ? interpolate(f, [0, 6], [0, 1], CL) : 1, sale ? interpolate(f, [d - 4, d], [1, 0], CL) : 1);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

export const Cine: React.FC<{ bgm: boolean }> = ({ bgm }) => (
  <AbsoluteFill style={{ background: '#0f0f0f' }}>
    <FuentesCine />
    {ESCENAS.map(([t, E], i) => (
      <Sequence key={t} from={desde(t)} durationInFrames={dur(t)} name={t}>
        <Ritmo.Provider value={factor(t)}>
          <Suave d={dur(t)} entra={i > 0 && !SIGUE.has(ORDEN[i - 1])} sale={!SIGUE.has(t)}>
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
    {SONIDOS.map((s, i) => (
      <Sequence key={i} from={Math.max(0, s.f)} durationInFrames={s.dur ?? 150} name={`sfx ${s.nota}`}>
        <Audio src={staticFile(`audio/sfx/${s.src}`)} volume={s.vol} />
      </Sequence>
    ))}
    {/* música de fondo con algo de ritmo, baja bajo la voz: «House Vibez» (Lily J, Mixkit, licencia libre) */}
    {bgm ? (
      <Audio
        src={staticFile('audio/house-vibez.mp3')}
        loop
        volume={(f) => 0.1 * interpolate(f, [0, 30], [0.5, 1], CL) * interpolate(f, [DURACION - 60, DURACION], [1, 0], CL)}
      />
    ) : null}
  </AbsoluteFill>
);
export { DURACION };
