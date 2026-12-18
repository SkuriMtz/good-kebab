// Efectos de sonido (Freesound, CC0; ver public/audio/sfx/FREESOUND-CREDITS.md y audio-manifest.json).
// Cada uno va pegado a un pulso de tiempo.ts. `from` = cuadro del golpe − retraso del pico del archivo
// − 1 cuadro (el AAC del render atrasa ~1.3 cuadros todo el audio; sound-design §4.6).
import { bf } from './tiempo';

export type Sonido = { f: number; src: string; vol: number; dur?: number; nota: string };

const PICO = {
  whoosh: 13, // fs-179779 wipe2: pico a 0.435 s
  swoosh: 6, // fs-786514: pico a 0.185 s
  golpe: 1, // fs-736850 stab con reverb
  sordo: 0, // fs-879272 golpe sordo
  subida: 69, // fs-859482 riser: pico a 2.285 s
  clic: 4, // fs-687107 clic de mouse
  pop: 0, // fs-879790 mensaje que llega
};
const S = {
  whoosh: 'fs-179779.mp3',
  swoosh: 'fs-786514.mp3',
  golpe: 'fs-736850.mp3',
  sordo: 'fs-879272.mp3',
  subida: 'fs-859482.mp3',
  clic: 'fs-687107.mp3',
  pop: 'fs-879790.mp3',
  tecleo: 'fs-856166.mp3',
};
const en = (k: keyof typeof PICO, cuadro: number, vol: number, nota: string, dur?: number): Sonido => ({ f: Math.round(cuadro) - PICO[k] - 1, src: S[k as keyof typeof S], vol, nota, dur });

// llegadas de las tarjetas del inicio (Tomas.tsx → LLEGADAS); las rápidas se juntan en un solo barrido
const CAOS = [14, 38, 58, 75, 90, 103];

export const SONIDOS: Sonido[] = [
  // 0 · así es tu día: tarjetas que llegan (alternan dos muestras y bajan de volumen)
  ...CAOS.map((d, i) => en(i % 2 ? 'whoosh' : 'swoosh', d + 4, 0.34 - i * 0.025, `tarjeta ${i + 1}`)),
  en('whoosh', 140, 0.22, 'se amontonan las últimas'),
  // la marca: cada círculo cae en su pulso; el nombre entra
  ...[13, 14, 15, 16].map((n, i) => en('sordo', bf(n) + 3, 0.2 + i * 0.03, `círculo ${i + 1}`)),
  en('whoosh', bf(16.5) + 6, 0.24, 'entra «Atendel»'),
  // tu equipo
  en('whoosh', bf(20) + 6, 0.28, 'cámara al equipo'),
  // 1 · chat: tecleo, mandar, clic en Aprobar
  { f: bf(33), src: S.tecleo, vol: 0.32, dur: bf(38.5) - bf(33), nota: 'tecleo' },
  en('pop', bf(40), 0.32, 'manda el pedido'),
  en('whoosh', bf(42) + 4, 0.26, 'al grupo'),
  en('clic', bf(60), 0.7, 'clic en Aprobar'),
  // subida y golpe 1 (WhatsApp)
  { f: bf(64) - PICO.subida - 1, src: S.subida, vol: 0.45, nota: 'subida antes de WhatsApp' },
  en('golpe', bf(64), 0.5, 'golpe 1: WhatsApp'),
  en('sordo', bf(64), 0.4, 'golpe 1 (cuerpo)'),
  en('pop', bf(64) + 8, 0.34, 'llega la foto'),
  en('pop', bf(64) + 28, 0.3, 'llega la pregunta'),
  // ve la foto
  en('whoosh', bf(72) + 4, 0.28, 'la foto crece'),
  en('clic', bf(72) + 69, 0.4, 'corchetes sobre la luz'),
  en('pop', bf(72) + 82, 0.28, 'etiqueta'),
  // contesta con tus precios
  en('pop', bf(80) + 6, 0.34, 'respuesta de Aura'),
  // seguimiento
  en('pop', bf(88) + 6, 0.3, '«Lo pienso.»'),
  en('whoosh', bf(90) + 30, 0.32, 'pasan los días'),
  en('sordo', bf(95) + 6, 0.22, 'frena en «En 2 días»'),
  en('pop', bf(96) + 6, 0.32, 'Aura le vuelve a escribir'),
  en('pop', bf(100) + 2, 0.28, '«Sí, ¿mañana a las 10?»'),
  en('pop', bf(102) + 2, 0.3, 'cita agendada'),
  // lo grande
  en('pop', bf(106) + 8, 0.3, 'mensaje de la empresa'),
  en('whoosh', bf(110) + 4, 0.3, 'el teléfono se hace a un lado'),
  ...[112.5, 113.5, 114.5].map((n, i) => en('pop', bf(n) + 4, 0.26 - i * 0.03, `píldora ${i + 1}`)),
  // agenda, correo
  en('whoosh', bf(122) + 4, 0.24, 'agenda'),
  en('whoosh', bf(128) + 4, 0.22, 'correo'),
  // la ficha: la plática cae en su lugar
  en('sordo', bf(144) + 12, 0.3, 'la plática se incrusta en la ficha'),
  en('whoosh', bf(156.5), 0.22, 'cámara a la lista'),
  // Bandeja
  en('whoosh', bf(160) + 4, 0.26, 'Bandeja'),
  en('clic', bf(166), 0.7, 'clic en Aprobar'),
  en('clic', bf(176), 0.7, 'clic en Aprobar el plan'),
  ...[177.5, 178.5, 179.5].map((n, i) => en('pop', bf(n) + 2, 0.26 - i * 0.03, `paso ${i + 1} hecho`)),
  en('whoosh', bf(187), 0.45, 'acercamiento rápido a «Ver en Google Sheets»'),
  en('clic', bf(190), 0.6, 'clic en Ver en Google Sheets'),
  // subida y golpe 2 (apps)
  { f: bf(192) - PICO.subida - 1, src: S.subida, vol: 0.4, nota: 'subida antes de apps' },
  en('golpe', bf(192), 0.45, 'golpe 2: apps'),
  ...[2, 11, 19].map((d, i) => en(i % 2 ? 'whoosh' : 'swoosh', bf(192) + d + 4, 0.28 - i * 0.04, `logo ${i + 1}`)),
  // tú decides, avisos, celular
  en('whoosh', bf(204) + 4, 0.26, 'autonomía'),
  ...[215.5, 218, 220.5].map((n, i) => en('pop', bf(n), 0.34 - i * 0.03, `aviso ${i + 1}`)),
  en('whoosh', bf(224) + 6, 0.28, 'sube el celular'),
  en('swoosh', bf(230) + 9, 0.26, 'cambia de pantalla'),
  // subida y golpe 3 (cierre)
  { f: bf(236) - PICO.subida - 1, src: S.subida, vol: 0.42, nota: 'subida antes del cierre' },
  en('golpe', bf(236), 0.55, 'golpe 3: cierre'),
  en('sordo', bf(236), 0.4, 'golpe 3 (cuerpo)'),
];
