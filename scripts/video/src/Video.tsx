import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { CL, Escena, Fuentes, TRANS } from './piezas/base';
import * as E from './escenas/Escenas';

// Una escena del video. `base` es su número en la versión de siempre (las voces y los sonidos se
// colocan con ese número, así sirven igual en la versión con fotos); `sfx`, sonidos propios.
type EscenaVideo = { C: React.FC; dur: number; base?: number; sfx?: { f: number; src: string; vol: number }[] };
// (el número de cada escena no cambia aunque se agreguen otras: la 10, «responde tus WhatsApp», va después del chat)
const BASE: EscenaVideo[] = [
  { C: E.Apertura, dur: E.DUR_APERTURA, base: 0 },
  { C: E.Equipo, dur: E.DUR_EQUIPO, base: 1 },
  { C: E.Montaje, dur: E.DUR_MONTAJE, base: 2 },
  { C: E.Chat, dur: E.DUR_CHAT, base: 3 },
  { C: E.Whatsapp, dur: E.DUR_WHATSAPP, base: 10 },
  { C: E.Apps, dur: E.DUR_APPS, base: 4 },
  { C: E.Presenta, dur: E.DUR_PRESENTA, base: 5 },
  { C: E.Rutinas, dur: E.DUR_RUTINAS, base: 6 },
  { C: E.Bandeja, dur: E.DUR_BANDEJA, base: 7 },
  { C: E.Avisos, dur: E.DUR_AVISOS, base: 8 },
  { C: E.Cierre, dur: E.DUR_CIERRE, base: 9 },
];
const escenaBase = (n: number) => BASE.find((e) => e.base === n) as EscenaVideo;

// Voz (ElevenLabs, voz «Sarah»): una frase por escena; la de hojas y PowerPoint (l5) empieza al
// final de la escena de apps (sobre Google Sheets y Excel) y sigue en la de la presentación.
const VOCES: { escena: number; f: number; linea: number }[] = [
  { escena: 0, f: E.VOZ, linea: 0 },
  { escena: 1, f: E.VOZ, linea: 1 },
  { escena: 2, f: E.VOZ, linea: 2 },
  { escena: 3, f: E.VOZ, linea: 3 },
  { escena: 10, f: E.VOZ, linea: 10 },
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
  // responde tus WhatsApp: llega el mensaje del cliente y sale cada respuesta
  pop(10, 30, 0.3),
  pop(10, 88, 0.32),
  pop(10, 146, 0.3),
  pop(10, 178, 0.32),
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
];
// los que siguen a la voz cambian con el idioma: el «pop» de cada personaje del equipo y el de cada aviso
const sfxDe = (idioma: 'es' | 'en'): Sfx[] => [
  ...SFX,
  ...E.POPS_EQUIPO[idioma].map((f) => pop(1, f, 0.35)),
  ...E.POPS_AVISOS[idioma].map((f, i, todos) => pop(8, f, i === todos.length - 1 ? 0.45 : 0.3)),
];

/** Arma un video con una lista de escenas (cada una empieza TRANS cuadros antes de que termine la anterior). */
function armar(escenas: EscenaVideo[], idioma: 'es' | 'en' = 'es') {
  const inicios: number[] = [];
  escenas.reduce((t, e) => {
    inicios.push(t);
    return t + e.dur - TRANS;
  }, 0);
  const duracion = inicios[inicios.length - 1] + escenas[escenas.length - 1].dur;
  const posicion = new Map(escenas.flatMap((e, i) => (e.base === undefined ? [] : [[e.base, i] as const])));
  const desde = (base: number) => inicios[posicion.get(base) ?? 0];
  const sonidos = [
    ...escenas.slice(1).map((_, i) => ({ en: inicios[i + 1] - 4, src: WHOOSH, vol: 0.3, dur: undefined as number | undefined })),
    ...escenas.flatMap((e, i) => (e.sfx ?? []).map((x) => ({ en: inicios[i] + x.f, src: x.src, vol: x.vol, dur: undefined as number | undefined }))),
    ...sfxDe(idioma).map((x) => ({ en: desde(x.escena) + x.f, src: x.src, vol: x.vol, dur: x.dur })),
  ];
  const Componente: React.FC<{ bgm: boolean }> = ({ bgm }) => (
    <AbsoluteFill style={{ background: '#000' }}>
      <E.Idioma.Provider value={idioma}>
      <Fuentes />
      {escenas.map(({ C: Comp, dur }, i) => (
        <Sequence key={i} from={inicios[i]} durationInFrames={dur}>
          <Escena dur={dur} entra={i > 0} sale={i < escenas.length - 1}>
            <Comp />
          </Escena>
        </Sequence>
      ))}
      {VOCES.map((v, i) => (
        <Sequence key={`v${i}`} from={desde(v.escena) + v.f}>
          <Audio src={staticFile(`${idioma === 'en' ? 'voz-en' : 'voz'}/l${v.linea}.mp3`)} />
        </Sequence>
      ))}
      {sonidos.map((s, i) => (
        <Sequence key={`s${i}`} from={s.en} durationInFrames={s.dur ?? 60}>
          <Audio src={staticFile(s.src)} volume={(f) => (s.dur ? s.vol * interpolate(f, [s.dur - 8, s.dur], [1, 0], CL) : s.vol)} />
        </Sequence>
      ))}
      {bgm ? (
        <Audio src={staticFile('audio/house-vibez.mp3')} volume={(f) => 0.12 * interpolate(f, [0, 45], [0, 1], CL) * interpolate(f, [duracion - 75, duracion], [1, 0], CL)} />
      ) : null}
      </E.Idioma.Provider>
    </AbsoluteFill>
  );
  return { Componente, duracion };
}

// La versión de siempre
const deSiempre = armar(BASE);
export const Video = deSiempre.Componente;
export const DURACION = deSiempre.duracion;

// La versión en inglés (para EE. UU.): voz y textos en inglés; las capturas del panel siguen en español.
// Algunas escenas duran menos porque la voz en inglés es más corta.
const DUR_EN: Record<number, number> = { 0: E.DUR_APERTURA_EN, 1: E.DUR_EQUIPO_EN, 8: E.DUR_AVISOS_EN };
const enIngles = armar(
  BASE.map((e) => ({ ...e, dur: DUR_EN[e.base ?? -1] ?? e.dur })),
  'en',
);
export const VideoEn = enIngles.Componente;
export const DURACION_EN = enIngles.duracion;

// La versión con fotos (Higgsfield, sin caras): abre con la recepción en la mañana, el teléfono
// en el mostrador antes de los avisos por WhatsApp y las manos con el teléfono de noche antes del cierre
const FotoRecepcion: React.FC = () => <E.Foto src="foto/recepcion.jpg" dur={E.DUR_FOTO_INICIO} origen="62% 55%" aparece />;
const FotoTelefono: React.FC = () => <E.Foto src="foto/telefono.jpg" dur={E.DUR_FOTO} origen="58% 58%" />;
const FotoNoche: React.FC = () => <E.Foto src="foto/noche.jpg" dur={E.DUR_FOTO} origen="40% 55%" />;
const conFotos = armar([
  { C: FotoRecepcion, dur: E.DUR_FOTO_INICIO },
  ...BASE.slice(0, BASE.indexOf(escenaBase(8))),
  { C: FotoTelefono, dur: E.DUR_FOTO, sfx: [{ f: 34, src: POP, vol: 0.32 }] },
  escenaBase(8),
  { C: FotoNoche, dur: E.DUR_FOTO },
  escenaBase(9),
]);
export const VideoFotos = conFotos.Componente;
export const DURACION_FOTOS = conFotos.duracion;
