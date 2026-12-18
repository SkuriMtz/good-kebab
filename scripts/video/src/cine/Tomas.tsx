// Las tomas del video «cine»: TODO Atendel en 9 capítulos (equipo, chat, WhatsApp, correo, clientes,
// Bandeja, apps, tú decides, avisos y celular). Cada toma recibe cuadros locales; los pulsos salen
// de tiempo.ts (rel). Las pantallas del panel son capturas reales (cine/capturar.mjs, 2x); el teléfono
// de WhatsApp está armado a mano (no es una pantalla de Atendel) con los colores del panel.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame } from 'remotion';
import { C, CL, Cursor, Lavado, MONO, Marca, Pagina, SANS, camara, rampa, type Clave, type Rect } from '../piezas/base';
import { AURA, Cabeza, Chip, Fondo, Leyenda, Lineas, Platica, SERIF, Telefono, Titular, logo, tex, useEntradaTel, type Mensaje } from './piezas';
import { rel, type Toma } from './tiempo';
import L from './layout.json';

const SALIDA_BACK = Easing.bezier(0.34, 1.56, 0.64, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const R = (r: unknown) => r as Rect;
const useT = (toma: Toma) => (k: number) => rel(toma, k);

/** Una parte de una captura (2x) a su tamaño CSS. */
const Corte: React.FC<{ n: string; r: Rect; style?: React.CSSProperties }> = ({ n, r, style }) => (
  <div style={{ position: 'relative', width: r.w, height: r.h, overflow: 'hidden', ...style }}>
    <Img src={tex(n)} style={{ position: 'absolute', left: -r.x, top: -r.y, width: 1920, height: 1080, maxWidth: 'none' }} />
  </div>
);

/** Una pantalla del panel con cámara, renglones que se iluminan y cursor. */
const Pantalla: React.FC<{ n: string; keys: Clave[]; lavados?: { r: Rect; f: number; borde?: boolean }[]; children?: React.ReactNode; cursor?: { ruta: { f: number; x: number; y: number }[]; clic: number; entra: number; sale: number } }> = ({ n, keys, lavados = [], children, cursor }) => {
  const f = useCurrentFrame();
  const cam = camara(keys, f);
  return (
    <>
      <Pagina cam={cam}>
        <Img src={tex(n)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
        {lavados.map((l, i) => (
          <Lavado key={i} r={l.r} desde={l.f} borde={l.borde} />
        ))}
        {children}
      </Pagina>
      {cursor ? <Cursor cam={cam} ruta={cursor.ruta} clics={[cursor.clic]} entra={cursor.entra} sale={cursor.sale} /> : null}
    </>
  );
};
const centro = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

// ================================================================ 0 · Así es tu día (pulsos 0–12): se amontona todo, cada vez más rápido
const AVISOS_CAOS = [
  { l: 'whatsapp', de: 'Mariana', t: '¿Tienen lugar mañana temprano?' },
  { l: 'gmail', de: 'Insumos del Bajío', t: 'Factura F-2291 por pagar' },
  { l: 'whatsapp', de: 'Jorge', t: '¿Cuánto cuesta la revisión?' },
  { l: 'googlecalendar', de: 'Agenda', t: 'Rosa Peña no ha confirmado' },
  { l: 'whatsapp', de: 'Carla', t: '¿Me la cambias a las 5?' },
  { l: 'gmail', de: 'Proveedor', t: 'Cambio de precios en enero' },
  { l: 'whatsapp', de: 'Andrea', t: '¿Siguen abiertos?' },
  { l: 'googlesheets', de: 'Pendiente', t: 'Mandar el reporte del mes' },
  { l: 'whatsapp', de: 'Luis', t: 'Se me prendió una luz…' },
  { l: 'gmail', de: 'CFE', t: 'Tu recibo vence el 15' },
  { l: 'whatsapp', de: 'Sofía', t: '¿Me mandas la ubicación?' },
  { l: 'whatsapp', de: 'Daniela', t: '¿Hay promoción este mes?' },
];
// llegan cada vez más seguido (24 → 6 cuadros) y se quedan quietas medio segundo antes del corte
const LLEGADAS = [14, 38, 58, 75, 90, 103, 114, 124, 133, 141, 148, 154];
const POS = [
  [1040, 300, -4],
  [1380, 380, 3],
  [900, 470, 2],
  [1480, 540, -3],
  [1120, 590, -1],
  [820, 700, 4],
  [1420, 700, 2],
  [1060, 800, -3],
  [1540, 860, 3],
  [760, 880, -2],
  [1220, 930, 1],
  [940, 380, 5],
];
export const Caos: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('caos');
  const fin = rampa(f, t(11.3), 10, Easing.in(Easing.cubic));
  return (
    <AbsoluteFill>
      <Fondo fragmentos={0.4} />
      <AbsoluteFill style={{ transform: `scale(${1 + 0.06 * fin})`, filter: fin > 0.01 ? `blur(${fin * 8}px)` : undefined, opacity: 1 - fin * 0.6 }}>
        {AVISOS_CAOS.map((a, i) => {
          const d = LLEGADAS[i];
          if (f < d) return null;
          const p = interpolate(f, [d, d + 12], [0, 1], { ...CL, easing: Easing.bezier(0.16, 1, 0.3, 1) });
          const [x, y, rot] = POS[i];
          const dx = 900;
          const dy = (i % 2 ? 1 : -1) * 260;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x - 230,
                top: y - 50,
                width: 460,
                transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px) rotate(${rot * p + (1 - p) * rot * 4}deg)`,
                opacity: Math.min(1, p * 3),
                background: '#1a1a1a',
                border: '1px solid #333',
                borderRadius: 20,
                padding: '16px 20px',
                display: 'flex',
                gap: 16,
                alignItems: 'center',
                boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
              }}
            >
              <Img src={logo(a.l)} style={{ width: 40, height: 40, flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: SANS, fontSize: 21, color: C.texto2 }}>{a.de}</div>
                <div style={{ fontFamily: SANS, fontSize: 27, color: '#ededed', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.t}</div>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
      <Titular texto="Así es tu día:|mensajes, correos,|citas y pendientes." desde={4} x={120} y={330} ancho={620} tam={76} sale={t(11.3)} />
    </AbsoluteFill>
  );
};

// ================================================================ 0 · La marca (pulsos 12–20)
export const MarcaToma: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('marca');
  const puntos = [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ];
  const nombre = rampa(f, t(4.5), 20);
  const lema = rampa(f, t(5.5), 20);
  return (
    <AbsoluteFill>
      <Fondo fragmentos={0.5} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 360, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
          <svg viewBox="0 0 100 100" width={190} height={190} style={{ overflow: 'visible' }}>
            {puntos.map(([x, y], i) => {
              const s = spring({ frame: f - t(i + 1), fps: 30, config: { damping: 11, stiffness: 170 } });
              return <circle key={i} cx={x} cy={y - (1 - s) * 30} r={19 * s} fill={C.agentes[i]} opacity={Math.min(1, s * 3)} />;
            })}
          </svg>
          <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 168, letterSpacing: '-0.04em', color: '#f2f2f2', opacity: nombre, transform: `translateX(${(1 - nombre) * -30}px)`, filter: nombre < 1 ? `blur(${(1 - nombre) * 16}px)` : undefined }}>
            Atendel
          </div>
        </div>
        <div style={{ marginTop: 34, fontFamily: SERIF, fontSize: 60, color: C.texto, opacity: lema, transform: `translateY(${(1 - lema) * 14}px)`, filter: lema < 1 ? `blur(${(1 - lema) * 10}px)` : undefined }}>
          El asistente de tu negocio.
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ================================================================ Tu equipo (pulsos 20–32): un agente por cada 3 pulsos
const TARJETAS = {
  aura: { x: 720, y: 189, w: 375, h: 345 },
  altair: { x: 1110, y: 189, w: 375, h: 345 },
  rigel: { x: 720, y: 555, w: 375, h: 330 },
  mira: { x: 1110, y: 555, w: 375, h: 330 },
};
export const Equipo: React.FC = () => {
  const t = useT('equipo');
  const orden = [TARJETAS.aura, TARJETAS.altair, TARJETAS.rigel, TARJETAS.mira];
  const keys: Clave[] = [{ f: 0, cx: 1102, cy: 560, z: 1.12 }];
  orden.forEach((r, i) => {
    const c = centro(r);
    keys.push({ f: t(1.2 + i * 3), cx: c.x, cy: c.y + 40, z: 1.85 });
    keys.push({ f: t(2.9 + i * 3), cx: c.x, cy: c.y + 40, z: 1.9, ease: Easing.linear });
  });
  const TEXTOS = ['Aura atiende tu WhatsApp|y tus citas.', 'Altair, tu correo.', 'Rigel, a tus clientes.', 'Mira, la oficina: Excel,|reportes y presentaciones.'];
  return (
    <AbsoluteFill>
      <Pantalla n="equipo" keys={keys} lavados={orden.map((r, i) => ({ r, f: t(1 + i * 3), borde: true }))} />
      {TEXTOS.map((x, i) => (
        <Leyenda key={i} texto={x} desde={t(0.6 + i * 3)} sale={i < 3 ? t(3.2 + i * 3) : undefined} etiqueta="Tu equipo de cuatro" />
      ))}
    </AbsoluteFill>
  );
};

// ================================================================ 1 · El chat: le pides (pulsos 32–42)
// borde derecho de cada letra escrita, medido en la captura (layout.json → tecleo)
const LETRAS: number[] = L.tecleo.pasos;
export const Pedir: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('pedir');
  const caja = R(L['chat-escrito'].caja);
  const keys: Clave[] = [
    { f: 0, cx: 1102, cy: 500, z: 1.35 },
    { f: t(9), cx: 1060, cy: 516, z: 1.75, ease: Easing.bezier(0.3, 0, 0.25, 1) },
  ];
  const n = Math.floor(interpolate(f, [t(1), t(6.5)], [0, LETRAS.length], CL));
  const x0 = L.tecleo.x0;
  const xr = x0 + (n ? LETRAS[n - 1] : 0);
  const parpadeo = f > t(6.5) ? (Math.floor((f - t(6.5)) / 14) % 2 === 0 ? 1 : 0) : 1;
  const manda = rampa(f, t(8), 6) * (1 - rampa(f, t(8) + 8, 14));
  return (
    <AbsoluteFill>
      <Pantalla n="chat-escrito" keys={keys}>
        <div style={{ position: 'absolute', left: xr, top: 513, width: Math.max(0, 1124 - xr), height: 22, background: C.caja }} />
        <div style={{ position: 'absolute', left: xr + 1, top: 514, width: 1.5, height: 19, background: C.texto, opacity: parpadeo }} />
        <div style={{ position: 'absolute', left: caja.x - 50, top: caja.y - 12, width: caja.w + 62, height: caja.h + 24, borderRadius: 14, boxShadow: `0 0 0 2px rgba(78,161,255,${0.9 * manda}), 0 0 30px rgba(0,113,227,${0.5 * manda})` }} />
      </Pantalla>
      <Leyenda etiqueta="1 · El chat" texto="Le pides lo que sea,|como se lo pedirías a alguien." desde={t(0.5)} />
    </AbsoluteFill>
  );
};

// ================================================================ 1 · El chat: tu equipo lo hace y tú das el visto bueno (pulsos 42–64)
export const Grupo: React.FC = () => {
  const t = useT('grupo');
  const ap = R(L.recepcion.aprobar);
  const keys: Clave[] = [
    { f: 0, cx: 1104, cy: 330, z: 1.5 },
    { f: t(4), cx: 1104, cy: 340, z: 1.55, ease: Easing.linear },
    { f: t(7), cx: 1104, cy: 590, z: 1.6 },
    { f: t(11), cx: 1104, cy: 600, z: 1.62, ease: Easing.linear },
    { f: t(14), cx: 1060, cy: 830, z: 1.75 },
  ];
  const c = centro(ap);
  return (
    <AbsoluteFill>
      <Pantalla
        n="recepcion"
        keys={keys}
        lavados={[
          { r: { x: 734, y: 216, w: 740, h: 156 }, f: t(1) },
          { r: { x: 734, y: 516, w: 740, h: 86 }, f: t(7.5) },
          { r: { x: 734, y: 606, w: 740, h: 86 }, f: t(9) },
          { r: { x: 734, y: 784, w: 740, h: 132 }, f: t(14.5) },
        ]}
        cursor={{ ruta: [{ f: t(15), x: 1300, y: 1000 }, { f: t(17.4), x: c.x + 8, y: c.y + 6 }], clic: t(18), entra: t(15), sale: t(21) }}
      />
      <Leyenda etiqueta="1 · El chat" texto="Atendel se lo reparte a su equipo:|cada uno hace lo suyo." desde={t(0.6)} sale={t(12.5)} />
      <Leyenda etiqueta="1 · El chat" texto="Lo importante espera|tu visto bueno." desde={t(13)} />
    </AbsoluteFill>
  );
};

// ================================================================ 2 · WhatsApp: teléfono de Luis
const TEL_X = 250;
const TEL_Y = 40;
const MSJ_LUIS = (o: number): Mensaje[] => [
  { f: 6 - o, de: 'cliente', foto: 'cine/foto/tablero.jpg', hora: '23:48' },
  { f: 26 - o, de: 'cliente', texto: 'Se me prendió esta luz. ¿Es grave?', hora: '23:48' },
];
const RESPUESTA: Mensaje = {
  f: 0,
  de: 'aura',
  texto: 'Es el testigo de gasolina: te queda poca. Si ya cargaste y sigue prendido, lo revisamos. Revisión del tablero: $450. ¿Te aparto mañana a las 10?',
  hora: '23:49',
  chip: { texto: 'De tu lista de precios' },
};
const CAP2 = '2 · Tu WhatsApp';

export const Foto: React.FC = () => {
  const e = useEntradaTel(0, 18);
  return (
    <AbsoluteFill>
      <Fondo />
      <Telefono x={TEL_X} y={TEL_Y} style={{ transform: e.transform, opacity: e.opacity }}>
        <Cabeza nombre="Luis Méndez" iniciales="LM" />
        <Platica mensajes={MSJ_LUIS(0)} />
      </Telefono>
      <Titular etiqueta={`${CAP2} · 11:48 p. m.`} texto="Aura contesta a tus clientes,|aunque sea de noche." desde={8} tam={76} />
    </AbsoluteFill>
  );
};

// ---- Aura ve la foto (scan-bracket-sweep)
const FOTO = { x: 300, y: 128, w: 620, h: 822 };
const LUZ = { x: (128 / 900) * 620, y: (745 / 1193) * 822 };
export const Vision: React.FC = () => {
  const f = useCurrentFrame();
  const pop = rampa(f, 0, 10, Easing.out(Easing.cubic));
  // Barrido: 3 pasadas (la tarjeta pide 5 en 150 cuadros; aquí hay 111 y el resto es para fijar la luz).
  const v0 = 12;
  const v1 = 66;
  const PASADAS = 3;
  const raw = interpolate(f, [v0, v1], [0, PASADAS], CL);
  const i = Math.min(PASADAS - 1, Math.floor(raw));
  const local = Math.min(1, (raw - i) / 0.88);
  const k = Easing.inOut(Easing.sin)(local);
  const dir = i % 2 === 0 ? 1 : -1;
  const yBand = dir === 1 ? k * FOTO.h : (1 - k) * FOTO.h;
  const vel = local < 1 ? Math.sin(Math.PI * local) : 0;
  const cola = 82 * vel;
  const bandaOp = interpolate(f, [v0 - 2, v0 + 4, v1 - 4, v1 + 2], [0, 1, 1, 0], CL);
  const caja = { x: LUZ.x - 62, y: LUZ.y - 52, w: 124, h: 104 };
  const esquinas = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const etiqueta = rampa(f, 80, 14, SALIDA_BACK);
  const linea = rampa(f, 76, 10, Easing.out(Easing.cubic));
  const brillo = rampa(f, 72, 8) * (1 - rampa(f, 86, 20));
  return (
    <AbsoluteFill>
      <Fondo />
      <div style={{ position: 'absolute', left: FOTO.x, top: FOTO.y, width: FOTO.w, height: FOTO.h, opacity: Math.min(1, pop * 3), transform: `scale(${0.86 + 0.14 * pop})` }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 22, overflow: 'hidden', boxShadow: '0 0 0 1px rgba(255,255,255,0.1), 0 50px 120px rgba(0,0,0,0.65)' }}>
          <Img src={staticFile('cine/foto/tablero.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', left: LUZ.x - 50, top: LUZ.y - 50, width: 100, height: 100, borderRadius: 50, background: 'radial-gradient(circle, rgba(255,170,60,0.55) 0%, rgba(255,170,60,0) 70%)', opacity: brillo }} />
          {/* banda de lectura, recortada a la foto (la cola siempre va detrás) */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: dir === 1 ? yBand - cola : yBand, height: cola, opacity: bandaOp, background: `linear-gradient(${dir === 1 ? 'to bottom' : 'to top'}, rgba(78,161,255,0) 0%, rgba(78,161,255,0.22) 100%)` }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: yBand - 6, height: 12, opacity: bandaOp, background: 'linear-gradient(to bottom, rgba(78,161,255,0) 0%, rgba(78,161,255,0.45) 50%, rgba(78,161,255,0) 100%)' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: yBand - 0.6, height: 1.4, opacity: bandaOp, background: '#bcdcff' }} />
        </div>
        {/* corchetes (34 px, 7 px hacia afuera, entran desde afuera uno tras otro) */}
        <svg width={FOTO.w} height={FOTO.h} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
          {esquinas.map(([ex, ey], j) => {
            const p = rampa(f, 66 + j * 3, 8, Easing.bezier(0.34, 1.5, 0.64, 1));
            if (p <= 0) return null;
            const ox = ex ? 1 : -1;
            const oy = ey ? 1 : -1;
            const px = caja.x + ex * caja.w + ox * (7 + 8 * (1 - p));
            const py = caja.y + ey * caja.h + oy * (7 + 8 * (1 - p));
            return <path key={j} d={`M ${px - ox * 34} ${py} L ${px} ${py} L ${px} ${py - oy * 34}`} fill="none" stroke="#ffffff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={Math.min(1, p * 2)} />;
          })}
        </svg>
        <div style={{ position: 'absolute', left: caja.x + caja.w + 8, top: caja.y + caja.h / 2 - 1, width: 70 * linea, height: 2, background: '#ffffff', opacity: 0.85 }} />
        <div style={{ position: 'absolute', left: caja.x + caja.w + 84, top: caja.y + caja.h / 2 - 50, opacity: Math.min(1, etiqueta * 1.5), transform: `translateX(${(1 - etiqueta) * -16}px) scale(${0.94 + 0.06 * etiqueta})`, transformOrigin: 'left center' }}>
          <div style={{ background: 'rgba(16,16,16,0.92)', border: '1px solid #3a3a3a', borderRadius: 18, padding: '14px 22px', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: SANS, fontWeight: 500, fontSize: 32, color: '#f4f4f4', whiteSpace: 'nowrap' }}>
              <span style={{ width: 14, height: 14, borderRadius: 7, background: '#ffaa3c' }} />
              Testigo de gasolina
            </div>
            <div style={{ fontFamily: SANS, fontSize: 25, color: C.texto2, marginTop: 4, marginLeft: 26 }}>Le queda poca gasolina</div>
          </div>
        </div>
      </div>
      <Titular etiqueta={`${CAP2} · Ve fotos`} texto="Ve la foto|y entiende qué es." desde={8} x={1040} ancho={760} />
    </AbsoluteFill>
  );
};

const Sub: React.FC<{ texto: string; desde: number; x?: number; y?: number }> = ({ texto, desde, x = 900, y = 640 }) => {
  const f = useCurrentFrame();
  const p = rampa(f, desde, 18);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: 820, fontFamily: SANS, fontSize: 38, lineHeight: 1.3, color: C.texto2, opacity: p, transform: `translateY(${(1 - p) * 12}px)` }}>
      {texto.split('|').map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  );
};

export const Cotiza: React.FC = () => (
  <AbsoluteFill>
    <Fondo />
    <Telefono x={TEL_X} y={TEL_Y}>
      <Cabeza nombre="Luis Méndez" iniciales="LM" />
      <Platica mensajes={[...MSJ_LUIS(200), { ...RESPUESTA, f: 4 }]} />
    </Telefono>
    <Titular etiqueta={`${CAP2} · Tus precios`} texto="Le contesta|con tus precios." desde={10} />
    <Sub texto="No inventa: si algo no lo sabe, te pregunta a ti." desde={30} y={660} />
  </AbsoluteFill>
);

// ---- Seguimiento (timeline-travel)
export const Seguimiento: React.FC = () => {
  const t = useT('seguimiento');
  const mensajes: Mensaje[] = [
    ...MSJ_LUIS(400),
    { ...RESPUESTA, f: -300 },
    { f: 4, de: 'cliente', texto: 'Lo pienso.', hora: '23:52' },
    { f: t(8) - 4, de: 'aviso', texto: '2 días después' },
    { f: t(8) + 4, de: 'aura', texto: 'Hola Luis, en Taller Ruiz seguimos pendientes de lo que platicamos. ¿Lo pudiste pensar?', hora: '10:02' },
    { f: t(12), de: 'cliente', texto: 'Sí, ¿mañana a las 10?', hora: '10:15' },
    { f: t(14), de: 'aura', texto: 'Listo, Luis: te espero mañana a las 10:00.', hora: '10:15', chip: { texto: 'Cita agendada', logo: 'googlecalendar' } },
  ];
  return (
    <AbsoluteFill>
      <Fondo />
      <Telefono x={TEL_X} y={TEL_Y}>
        <Cabeza nombre="Luis Méndez" iniciales="LM" />
        <Platica mensajes={mensajes} />
      </Telefono>
      <Titular etiqueta={`${CAP2} · Seguimiento`} texto="¿Te dijo «lo pienso»?" desde={8} sale={t(2) - 2} />
      <Regla desde={t(2)} hasta={t(8) - 6} />
      <Titular etiqueta={`${CAP2} · Seguimiento`} texto="A los 2 días,|Aura le vuelve a escribir." desde={t(8) + 2} sale={t(13) - 4} />
      <Titular etiqueta={`${CAP2} · Seguimiento`} texto="Si dice que sí,|agenda la cita ahí mismo." desde={t(13) + 2} />
    </AbsoluteFill>
  );
};

/** Regla de días que pasa de largo y frena en «En 2 días» (timeline-travel). */
const Regla: React.FC<{ desde: number; hasta: number }> = ({ desde: d0, hasta }) => {
  const f = useCurrentFrame();
  if (f < d0 - 1 || f > hasta + 12) return null;
  const viaje = hasta - d0 - 20;
  const a = d0 + 6;
  const p = interpolate(f, [a, a + viaje * 0.15, a + viaje * 0.88, a + viaje], [0, 0.055, 0.9, 1], CL);
  const MARCAS = [
    { x: 0, t: 'Hoy', s: '«Lo pienso.»' },
    { x: 720, t: 'Mañana', s: 'Sin respuesta' },
    { x: 1440, t: 'En 2 días', s: 'Aura le escribe', acento: true },
  ];
  const camX = p * 1440;
  const acerca = interpolate(f, [a + viaje, a + viaje + 10], [1, 1.22], { ...CL, easing: Easing.out(Easing.cubic) });
  const op = Math.min(rampa(f, d0, 6), 1 - rampa(f, hasta, 12));
  const CX = 1330;
  return (
    <div style={{ position: 'absolute', left: 860, top: 260, width: 960, height: 520, overflow: 'hidden', opacity: op }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 960, height: 520, transform: `scale(${acerca})`, transformOrigin: `${CX - 860}px 300px` }}>
        <div style={{ position: 'absolute', left: CX - 860 - camX, top: 0 }}>
          <div style={{ position: 'absolute', left: -800, width: 3200, top: 340, height: 2, background: '#4a4a4a' }} />
          {Array.from({ length: 40 }, (_, j) => (
            <div key={j} style={{ position: 'absolute', left: -724 + j * 72, top: 336, width: 10, height: 10, borderRadius: 5, background: '#4a4a4a' }} />
          ))}
          {MARCAS.map((m) => {
            const llega = (m.x / 1440) * viaje;
            const pf = f - (a + llega - 6);
            const s = pf <= 0 ? 0 : spring({ frame: pf, fps: 30, config: { damping: 11, stiffness: 150 } });
            return (
              <div key={m.t} style={{ position: 'absolute', left: m.x, top: 0 }}>
                <div style={{ position: 'absolute', left: -9, top: 332, width: 18, height: 18, borderRadius: 9, background: m.acento ? C.accion : C.texto }} />
                <div style={{ position: 'absolute', left: -200, width: 400, top: 374, textAlign: 'center', fontFamily: MONO, fontSize: 34, color: m.acento ? '#ffffff' : C.texto2, letterSpacing: '0.04em' }}>{m.t}</div>
                <div style={{ position: 'absolute', left: -200, width: 400, top: 160, height: 150, transformOrigin: '50% 100%', transform: `scaleY(${s})`, opacity: Math.min(1, s * 1.5) }}>
                  <div style={{ height: '100%', boxSizing: 'border-box', borderRadius: 22, border: `1px solid ${m.acento ? C.accion : '#3a3a3a'}`, background: m.acento ? 'rgba(0,113,227,0.16)' : '#1a1a1a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontSize: 36, color: m.acento ? '#ffffff' : C.texto }}>
                    {m.acento ? <span style={{ width: 12, height: 12, borderRadius: 6, background: AURA, marginRight: 14 }} /> : null}
                    {m.s}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ---- Pase al dueño (doc-park-left-pill-deal)
export const Pase: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('pase');
  const park = interpolate(f, [t(3), t(5)], [0, 1], { ...CL, easing: Easing.inOut(Easing.cubic) });
  const mensajes: Mensaje[] = [
    { f: 6, de: 'cliente', texto: 'Buenas tardes. Somos una empresa con 20 camionetas de reparto. ¿Nos dan mantenimiento cada mes y precio por volumen?', hora: '17:40' },
    { f: t(3) - 6, de: 'aviso', texto: 'Aura te pasó esta plática' },
  ];
  const e = useEntradaTel(0, 16);
  const tarjeta = rampa(f, t(5), 14, SALIDA_BACK);
  const tarjetaO = rampa(f, t(5), 6, Easing.out(Easing.quad));
  const PILDORAS = [
    { t: '20 camionetas', k: 6.5 },
    { t: 'Cada mes', k: 7.5 },
    { t: 'Precio por volumen', k: 8.5 },
  ];
  return (
    <AbsoluteFill>
      <Fondo />
      <Telefono x={TEL_X} y={TEL_Y} style={{ transform: `${e.transform} translateX(${-park * 150}px) scale(${1 - 0.1 * park})`, transformOrigin: '0% 50%', opacity: e.opacity, filter: `brightness(${1 - 0.3 * park})` }}>
        <Cabeza nombre="Transportes del Bajío" iniciales="TB" nota={f >= t(3) ? 'Lo atiendes tú' : 'Aura contesta por ti'} />
        <Platica mensajes={mensajes} />
      </Telefono>
      <Titular etiqueta={`${CAP2} · Pase a ti`} texto="¿Y si es|algo grande?" desde={8} sale={t(3) - 4} />
      <div style={{ position: 'absolute', left: 760, top: 130, width: 980, opacity: tarjetaO, transform: `translateY(${(1 - tarjeta) * 30}px) scale(${0.94 + 0.06 * tarjeta})`, transformOrigin: '0% 0%' }}>
        <div style={{ background: '#171717', border: '1px solid #343434', borderRadius: 28, padding: '38px 44px', boxShadow: '0 40px 100px rgba(0,0,0,0.55)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: SANS, fontSize: 26, color: C.texto2 }}>
            <span style={{ width: 12, height: 12, borderRadius: 6, background: AURA }} />
            Aura · Para ti
            <span style={{ marginLeft: 'auto', fontFamily: MONO, fontSize: 24 }}>17:41</span>
          </div>
          <div style={{ fontFamily: SERIF, fontSize: 58, lineHeight: 1.1, color: '#f4f4f4', marginTop: 18 }}>Te pasó esta plática</div>
          <div style={{ fontFamily: SANS, fontSize: 34, lineHeight: 1.35, color: C.texto, marginTop: 16 }}>Transportes del Bajío: empresa con 20 camionetas que quiere mantenimiento cada mes y precio por volumen.</div>
          <div style={{ display: 'flex', gap: 14, marginTop: 28, flexWrap: 'wrap' }}>
            {PILDORAS.map((p) => {
              const a = t(p.k);
              const o = rampa(f, a, 6, Easing.out(Easing.quad));
              const b = rampa(f, a, 11, SALIDA_BACK);
              return (
                <span key={p.t} style={{ fontFamily: SANS, fontSize: 30, color: '#f4f4f4', border: '1px solid #4a4a4a', borderRadius: 999, padding: '10px 24px', opacity: o, transform: `translateY(${(1 - b) * 14}px) scale(${0.94 + 0.06 * b})` }}>
                  {p.t}
                </span>
              );
            })}
          </div>
          <div style={{ fontFamily: SANS, fontSize: 30, color: C.texto2, marginTop: 28, opacity: rampa(f, t(9.5), 14) }}>Mientras, Aura no le contesta. Lo decides tú.</div>
        </div>
      </div>
      <Leyenda texto="Te pasa la plática con un resumen,|y tú decides." desde={t(10.5)} fondo />
    </AbsoluteFill>
  );
};

// ---- Agenda
export const Agenda: React.FC = () => {
  const t = useT('agenda');
  const m = R(L.citas.manana);
  return (
    <AbsoluteFill>
      <Pantalla n="citas" keys={[{ f: 0, cx: 1104, cy: 330, z: 1.4 }, { f: t(6), cx: 1104, cy: 440, z: 1.65, ease: Easing.bezier(0.3, 0, 0.25, 1) }]} lavados={[{ r: R(L.citas.renata), f: t(1.5) }, { r: { x: m.x, y: m.y + 70, w: m.w, h: 62 }, f: t(2.5) }]} />
      <Leyenda etiqueta={`${CAP2} · Agenda`} texto="Las citas caen solas en tu agenda." desde={t(0.3)} />
    </AbsoluteFill>
  );
};

// ================================================================ 3 · Tu correo (pulsos 128–142)
export const Correo: React.FC = () => {
  const t = useT('correo');
  return (
    <AbsoluteFill>
      <Pantalla
        n="correo"
        keys={[
          { f: 0, cx: 1104, cy: 250, z: 1.55 },
          { f: t(4), cx: 1104, cy: 270, z: 1.58, ease: Easing.linear },
          { f: t(7), cx: 1104, cy: 470, z: 1.6 },
          { f: t(14), cx: 1104, cy: 500, z: 1.65, ease: Easing.linear },
        ]}
        lavados={[
          { r: { x: 720, y: 123, w: 768, h: 96 }, f: t(1.5), borde: false },
          { r: R(L.correo.primero), f: t(7.5) },
          { r: R(L.correo.segundo), f: t(9) },
        ]}
      />
      <Leyenda etiqueta="3 · Tu correo" texto="Altair lee tu correo y te dice|solo lo que es del negocio." desde={t(0.5)} sale={t(7)} />
      <Leyenda etiqueta="3 · Tu correo" texto="Te deja listas las respuestas.|Nada sale sin ti." desde={t(7.5)} />
    </AbsoluteFill>
  );
};

// ================================================================ 4 · Tus clientes: la ficha (pulsos 142–160) — row-embed
const FILA = { x: 936, y: 506, w: 748, h: 52 };
export const Ficha: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('ficha');
  const keys: Clave[] = [
    { f: 0, cx: 1150, cy: 430, z: 1.12 },
    { f: t(9), cx: 1300, cy: 450, z: 1.55, ease: Easing.bezier(0.3, 0, 0.25, 1) },
    { f: t(12), cx: 1300, cy: 455, z: 1.57, ease: Easing.linear },
    { f: t(14.5), cx: 720, cy: 396, z: 2.05 },
  ];
  const cam = camara(keys, f);
  const cae0 = t(2);
  const cae1 = cae0 + 12;
  const air = 1 - interpolate(f, [cae0, cae1], [0, 1], { ...CL, easing: Easing.bezier(0.5, 0, 0.8, 0.75) });
  const presion = f >= cae1 && f < cae1 + 4 ? interpolate(f, [cae1, cae1 + 2, cae1 + 4], [0.995, 0.985, 1], CL) : air > 0 ? 1.06 - 0.065 * (1 - air) : 1;
  const costura = rampa(f, cae1, 5, Easing.out(Easing.cubic)) * (1 - rampa(f, cae1 + 5, 8));
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Img src={tex('clientes')} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
        {f < cae1 + 2 ? (
          <div style={{ position: 'absolute', left: FILA.x - 4, top: FILA.y - 2, width: FILA.w + 8, height: FILA.h + 4, background: '#171717', borderRadius: 8 }}>
            <div style={{ position: 'absolute', inset: 2, border: '1px dashed rgba(255,255,255,0.2)', borderRadius: 8, opacity: 1 - air * 0.4 }} />
          </div>
        ) : null}
        {f >= cae0 ? (
          <div style={{ position: 'absolute', left: FILA.x, top: FILA.y, width: FILA.w, height: FILA.h, overflow: 'hidden', transform: `perspective(900px) translateY(${-120 * air}px) rotateX(${16 * air}deg) scale(${presion})`, transformOrigin: '50% 100%', filter: air > 0.05 ? `blur(${air * 1.2}px)` : undefined }}>
            <Img src={tex('clientes')} style={{ position: 'absolute', left: -FILA.x, top: -FILA.y, width: 1920, height: 1080, maxWidth: 'none' }} />
          </div>
        ) : null}
        {costura > 0 ? (
          <div style={{ position: 'absolute', left: FILA.x + FILA.w / 2 - (FILA.w / 2) * costura, top: FILA.y + FILA.h - 1, width: FILA.w * costura, height: 2, background: 'linear-gradient(90deg, rgba(0,113,227,0), #4ea1ff 20%, #4ea1ff 80%, rgba(0,113,227,0))', boxShadow: '0 0 7px rgba(78,161,255,0.8)' }} />
        ) : null}
        <Lavado r={R(L.clientes.trae)} desde={t(5.5)} />
        <Lavado r={R(L.clientes.proxima)} desde={t(7)} />
        <Lavado r={R(L.clientes2.sofia)} desde={t(14.5)} />
      </Pagina>
      <Leyenda etiqueta="4 · Tus clientes" texto="Rigel guarda la ficha de cada cliente:|qué trae, qué pidió y cómo quedó." desde={t(1.5)} tam={60} sale={t(12.5)} />
      <Leyenda etiqueta="4 · Tus clientes" texto="También te dice a quién|traer de vuelta." desde={t(13)} />
    </AbsoluteFill>
  );
};

// ================================================================ 5 · Tu Bandeja: por aprobar (pulsos 160–170)
export const Aprobar: React.FC = () => {
  const t = useT('aprobar');
  const ap = R(L.aprobar.aprobar1);
  const c = centro(ap);
  return (
    <AbsoluteFill>
      <Pantalla
        n="aprobar"
        keys={[
          { f: 0, cx: 1104, cy: 300, z: 1.45 },
          { f: t(5.5), cx: 1180, cy: 330, z: 1.7 },
          { f: t(10), cx: 1180, cy: 335, z: 1.72, ease: Easing.linear },
        ]}
        lavados={[{ r: R(L.aprobar.primero), f: t(1.5) }]}
        cursor={{ ruta: [{ f: t(3), x: 1500, y: 560 }, { f: t(5.5), x: c.x + 6, y: c.y + 6 }], clic: t(6), entra: t(3), sale: t(9) }}
      />
      <Leyenda etiqueta="5 · Tu Bandeja" texto="Lo pesado espera tu OK: dinero,|mensajes a muchos, algo nuevo." desde={t(0.4)} />
    </AbsoluteFill>
  );
};

// ---- Plan del día
const PASOS = [410, 473, 535];
export const Plan: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('plan');
  const ap = R(L.plan.aprobar);
  const clic = t(6);
  const keys: Clave[] = [
    { f: 0, cx: 960, cy: 520, z: 1.3 },
    { f: t(3), cx: 960, cy: 500, z: 1.5 },
    { f: clic - 4, cx: 1040, cy: 620, z: 1.6 },
    { f: t(11), cx: 960, cy: 500, z: 1.55 },
  ];
  const cam = camara(keys, f);
  const c = centro(ap);
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Img src={tex('plan')} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
        {PASOS.map((y, j) => {
          const a = t(7.5 + j);
          const p = rampa(f, a, 10, SALIDA_BACK);
          return (
            <React.Fragment key={y}>
              <Lavado r={{ x: 662, y: y - 12, w: 596, h: 60 }} desde={a - 2} borde={false} />
              {f >= a ? (
                <svg width={34} height={34} viewBox="0 0 34 34" style={{ position: 'absolute', left: 1212, top: y - 6, transform: `scale(${p})`, opacity: Math.min(1, p * 2) }}>
                  <circle cx={17} cy={17} r={16} fill={C.accion} />
                  <path d="M10 17.5 L15 22 L24 12.5" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
            </React.Fragment>
          );
        })}
      </Pagina>
      <Cursor cam={cam} ruta={[{ f: t(2), x: 1320, y: 900 }, { f: clic - 6, x: c.x + 10, y: c.y + 6 }]} clics={[clic]} entra={t(2)} sale={t(9)} />
      <Leyenda etiqueta="5 · Tu Bandeja" texto="Mira te arma el plan del día.|Lo apruebas y Atendel lo hace." desde={t(0.4)} />
    </AbsoluteFill>
  );
};

// ---- Hecho (crash-zoom-punch, con rebote)
export const Hecho: React.FC = () => {
  const t = useT('hecho');
  const llega = t(5);
  const ver = R(L.hecho.verEn);
  const c = centro(ver);
  const keys: Clave[] = [
    { f: 0, cx: 1104, cy: 380, z: 1.3 },
    { f: llega - 12, cx: 1100, cy: 378, z: 1.36, ease: Easing.linear },
    { f: llega - 6, cx: 1104, cy: 380, z: 1.31, ease: Easing.out(Easing.quad) },
    { f: llega, cx: c.x, cy: c.y + 8, z: 2.25, ease: Easing.in(Easing.cubic) },
    { f: llega + 5, cx: c.x, cy: c.y + 8, z: 2.14, ease: Easing.out(Easing.quad) },
  ];
  return (
    <AbsoluteFill>
      <Pantalla n="hecho" keys={keys} lavados={[{ r: R(L.hecho.fila), f: 6, borde: false }]} cursor={{ ruta: [{ f: llega + 4, x: ver.x + 150, y: ver.y + 60 }, { f: t(7.5), x: c.x, y: c.y + 4 }], clic: t(8), entra: llega + 6, sale: t(10) + 4 }} />
      <Leyenda etiqueta="5 · Tu Bandeja" texto="Y lo ves hecho,|en la app de verdad." desde={8} />
    </AbsoluteFill>
  );
};

// ================================================================ 6 · Tus apps (pulsos 192–204): los logos se reparten cada vez más rápido
const LOGOS = ['gmail.svg', 'googlecalendar.svg', 'googlesheets.svg', 'googledrive.svg', 'excel.png', 'outlook.png', 'whatsapp.svg', 'stripe.svg', 'mercadopago.svg', 'paypal.svg', 'notion.svg', 'canva.png', 'asana.svg', 'calendly.svg', 'hubspot.svg', 'shopify.svg', 'quickbooks.svg', 'slack.svg'];
export const Apps: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('apps');
  // intervalos 9 → 2 cuadros: el último cae ~2.2 s después del golpe; luego medio segundo quieto
  let a = 2;
  const cues = LOGOS.map((_, i) => {
    const c = a;
    a += Math.max(2, Math.round(9 - i * 0.55));
    return c;
  });
  return (
    <AbsoluteFill>
      <Fondo fragmentos={0.5} />
      {LOGOS.map((l, i) => {
        const col = i % 6;
        const fila = Math.floor(i / 6);
        const x = 960 + col * 150;
        const y = 270 + fila * 170;
        const d = cues[i];
        if (f < d) return null;
        const p = interpolate(f, [d, d + 10], [0, 1], { ...CL, easing: Easing.bezier(0.16, 1, 0.3, 1) });
        const s = spring({ frame: f - d, fps: 30, config: { damping: 12, stiffness: 200 } });
        return (
          <div key={l} style={{ position: 'absolute', left: x, top: y, width: 124, height: 124, borderRadius: 30, background: '#1a1a1a', border: '1px solid #333', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `translate(${(1 - p) * 700}px, ${(1 - p) * 420}px) rotate(${(1 - p) * 18}deg) scale(${0.85 + 0.15 * s})`, opacity: Math.min(1, p * 2), boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
            <Img src={logo(l)} style={{ width: 66, height: 66, objectFit: 'contain' }} />
          </div>
        );
      })}
      <Titular etiqueta="6 · Tus apps" texto="Se conecta con|las apps que ya usas." desde={4} x={120} y={330} ancho={780} tam={84} />
      <Sub texto="Y hace cosas en ellas:|agenda, cobra y llena tus hojas." desde={t(5)} x={120} y={600} />
    </AbsoluteFill>
  );
};

// ================================================================ 7 · Tú decides (pulsos 204–214)
export const Autonomia: React.FC = () => {
  const t = useT('autonomia');
  return (
    <AbsoluteFill>
      <Pantalla
        n="autonomia"
        keys={[
          { f: 0, cx: 960, cy: 520, z: 1.05 },
          { f: t(1.6), cx: 1070, cy: 640, z: 1.95 },
          { f: t(4.6), cx: 1072, cy: 642, z: 1.97, ease: Easing.linear },
          { f: t(6), cx: 1080, cy: 830, z: 2.0 },
          { f: t(10), cx: 1084, cy: 834, z: 2.04, ease: Easing.linear },
        ]}
        lavados={[
          { r: { x: 688, y: 598, w: 762, h: 62 }, f: t(1.8), borde: false },
          { r: { x: 1337, y: 613, w: 113, h: 30 }, f: t(2.8) },
          { r: { x: 688, y: 790, w: 762, h: 52 }, f: t(6.2), borde: false },
          { r: { x: 1232, y: 802, w: 218, h: 33 }, f: t(7) },
          { r: { x: 1232, y: 874, w: 218, h: 33 }, f: t(7.8) },
        ]}
      />
      <Leyenda etiqueta="7 · Tú decides" texto="Le programas rutinas:|«cada lunes revisa mis ventas»." desde={t(0.4)} sale={t(5.2)} />
      <Leyenda etiqueta="7 · Tú decides" texto="Y eliges qué hace solo|y qué te pregunta antes." desde={t(5.5)} />
    </AbsoluteFill>
  );
};

// ================================================================ 8 · Avisos por WhatsApp (pulsos 214–224)
export const Avisos: React.FC = () => {
  const t = useT('avisos');
  const e = useEntradaTel(0, 16);
  const mensajes: Mensaje[] = [
    { f: t(1.5), de: 'atendel', agente: 2, texto: '3 clientes no vienen desde agosto. ¿Les escribo para invitarlos?', hora: '9:00' },
    { f: t(4), de: 'atendel', agente: 1, texto: 'Tu recibo de CFE vence el 15. Te dejé el recordatorio.', hora: '9:01' },
    { f: t(6.5), de: 'atendel', agente: 0, texto: 'Transportes del Bajío quiere un trato. Te pasé la plática.', hora: '17:41' },
  ];
  return (
    <AbsoluteFill>
      <Fondo />
      <Telefono x={TEL_X} y={TEL_Y} style={{ transform: e.transform, opacity: e.opacity }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 150, paddingTop: 62, background: '#141414', borderBottom: '1px solid #262626', display: 'flex', alignItems: 'center', gap: 16, paddingLeft: 24, paddingRight: 24, boxSizing: 'border-box' }}>
          <div style={{ width: 56, height: 56, borderRadius: 28, background: '#232323', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Marca tam={34} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: SANS, fontSize: 28, fontWeight: 500, color: C.texto }}>Atendel</div>
            <div style={{ fontFamily: SANS, fontSize: 21, color: C.texto2 }}>Avisos de tu negocio</div>
          </div>
          <Img src={logo('whatsapp')} style={{ width: 38, height: 38 }} />
        </div>
        <Platica mensajes={mensajes} />
      </Telefono>
      <Titular etiqueta="8 · Avisos" texto="Lo importante|te llega por WhatsApp." desde={8} />
      <Sub texto="Aunque no abras el panel." desde={t(4)} y={640} />
    </AbsoluteFill>
  );
};

// ================================================================ 9 · En tu celular (pulsos 224–236)
const CEL = { w: 440, h: 952, m: 12 };
export const Celular: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('celular');
  const e = useEntradaTel(0, 24);
  const desliza = interpolate(f, [t(6), t(6) + 18], [0, 1], { ...CL, easing: Easing.inOut(Easing.cubic) });
  const sale = interpolate(f, [t(10.5), t(12)], [0, 1], { ...CL, easing: Easing.in(Easing.cubic) });
  const giro = lerp(-14, -6, interpolate(f, [0, t(12)], [0, 1], CL));
  return (
    <AbsoluteFill>
      <Fondo />
      <AbsoluteFill style={{ perspective: 2400 }}>
        <div
          style={{
            position: 'absolute',
            left: 520,
            top: 46,
            width: CEL.w + CEL.m * 2,
            height: CEL.h + CEL.m * 2,
            borderRadius: 64,
            background: '#1b1b1b',
            boxShadow: '0 0 0 1.5px #3a3a3a, 0 50px 120px rgba(0,0,0,0.7)',
            transform: `${e.transform} rotateY(${giro}deg) scale(${1 - 0.08 * sale})`,
            opacity: e.opacity * (1 - sale),
          }}
        >
          <div style={{ position: 'absolute', inset: CEL.m, borderRadius: 52, overflow: 'hidden', background: C.lienzo }}>
            <Img src={tex('movil')} style={{ position: 'absolute', left: -desliza * CEL.w, top: 0, width: CEL.w, height: CEL.h }} />
            <Img src={tex('movil-cliente')} style={{ position: 'absolute', left: (1 - desliza) * CEL.w, top: 0, width: CEL.w, height: CEL.h }} />
          </div>
        </div>
      </AbsoluteFill>
      <div style={{ opacity: 1 - sale }}>
        <Titular etiqueta="9 · En tu celular" texto="Todo, también|en tu celular." desde={12} x={1090} ancho={720} tam={84} />
        <Sub texto="Escribes abajo, como en cualquier chat." desde={t(2)} x={1090} y={640} />
      </div>
    </AbsoluteFill>
  );
};

// ================================================================ Cierre (pulsos 236–252) — foto de grupo
export const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const t = useT('cierre');
  const golpe = spring({ frame: f, fps: 30, config: { damping: 12, stiffness: 160 } });
  const lema = rampa(f, 14, 22);
  const PIEZAS: { el: React.ReactNode; x: number; y: number; desde: [number, number]; rot: number; d: number }[] = [
    { el: <Img src={staticFile('cine/foto/tablero.jpg')} style={{ width: 190, height: 252, objectFit: 'cover', borderRadius: 16, display: 'block' }} />, x: 150, y: 90, desde: [-500, -300], rot: -5, d: 0 },
    { el: <Corte n="hecho" r={R(L.hecho.verEn)} style={{ transform: 'scale(1.5)', transformOrigin: '0 0', borderRadius: 10 }} />, x: 1440, y: 120, desde: [600, -300], rot: 3, d: 2 },
    { el: <Corte n="equipo" r={TARJETAS.aura} style={{ borderRadius: 14, transform: 'scale(0.62)', transformOrigin: '0 0' }} />, x: 470, y: 70, desde: [-200, -500], rot: 2, d: 1 },
    { el: <Corte n="clientes" r={R(L.clientes.trae)} style={{ borderRadius: 12, transform: 'scale(0.8)', transformOrigin: '0 0' }} />, x: 1180, y: 860, desde: [500, 400], rot: -2, d: 4 },
    { el: <Corte n="plan" r={{ x: 662, y: 380, w: 596, h: 235 }} style={{ borderRadius: 12, transform: 'scale(0.7)', transformOrigin: '0 0' }} />, x: 130, y: 790, desde: [-500, 400], rot: 2, d: 3 },
    {
      el: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12, fontFamily: SANS, fontSize: 30, color: '#f4f4f4', background: '#171717', border: '1px solid #4a4a4a', borderRadius: 999, padding: '12px 26px' }}>
          <span style={{ width: 12, height: 12, borderRadius: 6, background: AURA }} />
          Te pasó esta plática
        </span>
      ),
      x: 1460,
      y: 700,
      desde: [600, 0],
      rot: 0,
      d: 5,
    },
    { el: <Chip texto="Cita agendada" logo="googlecalendar" desde={-100} />, x: 150, y: 640, desde: [-600, 0], rot: 0, d: 6 },
    { el: <Img src={logo('googlesheets')} style={{ width: 76, height: 76 }} />, x: 1300, y: 280, desde: [400, -400], rot: 0, d: 7 },
    { el: <Img src={logo('whatsapp')} style={{ width: 76, height: 76 }} />, x: 560, y: 900, desde: [-300, 400], rot: 0, d: 8 },
  ];
  const fin = rampa(f, t(16) - 20, 20, Easing.in(Easing.quad));
  return (
    <AbsoluteFill>
      <Fondo fragmentos={0.6} />
      {PIEZAS.map((p, i) => {
        const s = spring({ frame: f - p.d, fps: 30, config: { damping: 15, stiffness: 120 } });
        return (
          <div key={i} style={{ position: 'absolute', left: p.x, top: p.y, opacity: Math.min(0.8, s * 1.2), transform: `translate(${(1 - s) * p.desde[0]}px, ${(1 - s) * p.desde[1]}px) rotate(${p.rot * s}deg) scale(${0.9 + 0.1 * s})`, filter: 'drop-shadow(0 30px 60px rgba(0,0,0,0.6))' }}>
            {p.el}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 34, transform: `scale(${1.25 - 0.25 * golpe})`, opacity: Math.min(1, golpe * 2) }}>
          <Marca tam={150} />
          <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 150, letterSpacing: '-0.04em', color: '#f4f4f4' }}>Atendel</div>
        </div>
        <Lineas texto="El asistente que todo negocio necesita." desde={14} style={{ marginTop: 30, fontFamily: SERIF, fontSize: 62, color: C.texto, opacity: lema > 0 ? 1 : 0 }} />
      </div>
      <AbsoluteFill style={{ background: '#000', opacity: fin }} />
    </AbsoluteFill>
  );
};
