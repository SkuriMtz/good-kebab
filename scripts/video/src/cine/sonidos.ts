// Efectos de sonido (Freesound, CC0; ver public/audio/sfx/FREESOUND-CREDITS.md y audio-manifest.json).
// Cada uno va en su toma, en cuadros del diseño (rel); se pasa al cuadro real con el factor de la toma.
// `from` = cuadro real − retraso del pico del archivo − 1 cuadro (el AAC atrasa ~1.3 cuadros el audio).
import { desde, factor, rel, type Toma } from './tiempo';

export type Sonido = { f: number; src: string; vol: number; dur?: number; nota: string };

const PICO = { whoosh: 13, swoosh: 6, sordo: 0, clic: 4, pop: 0, tecleo: 0 };
const S = { whoosh: 'fs-179779.mp3', swoosh: 'fs-786514.mp3', sordo: 'fs-879272.mp3', clic: 'fs-687107.mp3', pop: 'fs-879790.mp3', tecleo: 'fs-856166.mp3' };
type Tipo = keyof typeof PICO;
/** k = pulso dentro de la toma (rel) y extra = cuadros del diseño de más. */
const en = (t: Toma, k: number, extra: number, tipo: Tipo, vol: number, nota: string, durDiseno?: number): Sonido => ({
  f: desde(t) + Math.round((rel(t, k) + extra) * factor(t)) - PICO[tipo] - 1,
  src: S[tipo],
  vol,
  nota,
  dur: durDiseno ? Math.round(durDiseno * factor(t)) : undefined,
});

export const SONIDOS: Sonido[] = [
  ...[1, 2, 3, 4].map((k, i) => en('marca', k, 3, 'sordo', 0.2 + i * 0.03, `círculo ${i + 1}`)),
  en('marca', 4.5, 6, 'whoosh', 0.14, 'entra «Atendel»'),
  en('cotiza', 0, 4, 'whoosh', 0.16, 'sube el teléfono'),
  en('cotiza', 0, 7, 'pop', 0.32, 'pregunta del cliente'),
  en('cotiza', 0, 41, 'pop', 0.32, 'respuesta con tus precios'),
  en('seguimiento', 0, 5, 'pop', 0.3, '«Lo pienso.»'),
  en('seguimiento', 2, 30, 'whoosh', 0.2, 'pasan los días'),
  en('seguimiento', 8, 5, 'pop', 0.32, 'le vuelve a escribir'),
  en('seguimiento', 12, 1, 'pop', 0.28, '«Sí, ¿mañana a las 10?»'),
  en('seguimiento', 14, 1, 'pop', 0.3, 'cita agendada'),
  en('pase', 0, 7, 'pop', 0.3, 'mensaje de la empresa'),
  en('pase', 4, 4, 'whoosh', 0.18, 'el teléfono a un lado'),
  ...[6.5, 7.5, 8.5].map((k, i) => en('pase', k, 4, 'pop', 0.26 - i * 0.03, `píldora ${i + 1}`)),
  { ...en('pedir', 1.4, 0, 'tecleo', 0.28, 'tecleo'), dur: Math.round((rel('pedir', 6) - rel('pedir', 1.4)) * factor('pedir')) },
  en('pedir', 6.8, 0, 'pop', 0.3, 'manda el pedido'),
  en('r_agenda', 0, 2, 'clic', 0.6, 'clic en Agenda'),
  en('r_clientes', 0, 2, 'clic', 0.6, 'clic en Clientes'),
  en('r_bandeja', 0, 2, 'clic', 0.6, 'clic en Bandeja'),
  en('r_bandeja', 4, 0, 'clic', 0.6, 'clic en Aprobar'),
  en('r_bandeja', 5.8, 0, 'clic', 0.6, 'clic en Programadas'),
  en('r_bandeja', 9.2, 0, 'clic', 0.6, 'clic en Hecho'),
  en('r_bandeja', 12, 0, 'clic', 0.55, 'clic en Ver en Google Sheets'),
  en('r_negocio', 1.4, 0, 'clic', 0.6, 'clic en el engrane'),
  en('r_negocio', 3.8, 0, 'clic', 0.6, 'clic en Perfil del negocio'),
  ...[2, 11, 19].map((d, i) => en('apps', 0, d + 4, i % 2 ? 'whoosh' : 'swoosh', 0.18 - i * 0.03, `logo ${i + 1}`)),
  en('correo', 0, 4, 'whoosh', 0.14, 'correo'),
  ...[1.5, 4, 6.5].map((k, i) => en('avisos', k, 0, 'pop', 0.34 - i * 0.03, `aviso ${i + 1}`)),
  en('rutinas', 0, 4, 'whoosh', 0.14, 'rutinas'),
  en('celular', 0, 6, 'whoosh', 0.16, 'sube el celular'),
  en('celular', 6, 9, 'swoosh', 0.16, 'cambia de pantalla'),
  en('cierre', 0, 0, 'sordo', 0.3, 'entra la marca'),
];
