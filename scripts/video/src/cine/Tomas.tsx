// Las tomas del video «Todo Atendel» (19 dic): qué es, WhatsApp, el recorrido del panel (chat, agenda,
// clientes, Bandeja y Tu negocio), apps, correo, avisos, rutinas y celular. Sin fotos hechas con IA. Cada toma recibe cuadros locales; los pulsos salen
// de tiempo.ts (rel). Las pantallas del panel son capturas reales (cine/capturar.mjs, 2x); el teléfono
// de WhatsApp está armado a mano (no es una pantalla de Atendel) con los colores del panel.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile } from 'remotion';
import { C, CL, Cursor, Lavado, MONO, Marca, Pagina, SANS, camara, rampa, type Clave, type Rect, useCuadro } from '../piezas/base';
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
  const f = useCuadro();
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

// ================================================================ 0 · La marca (pulsos 12–20)
export const MarcaToma: React.FC = () => {
  const f = useCuadro();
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
        {/* lo que hace, al ritmo de la voz */}
        <div style={{ display: 'flex', gap: 18, marginTop: 44 }}>
          {[
            { x: 'Contesta a tus clientes', k: 10.6 },
            { x: 'Agenda tus citas', k: 14.2 },
            { x: 'Se encarga del día a día', k: 17.4 },
          ].map((c) => {
            const p = rampa(f, t(c.k), 12, SALIDA_BACK);
            return (
              <span key={c.x} style={{ fontFamily: SANS, fontSize: 34, color: '#f2f2f2', border: '1px solid #3a3a3a', background: '#171717', borderRadius: 999, padding: '12px 28px', opacity: Math.min(1, p * 1.6), transform: `translateY(${(1 - p) * 16}px) scale(${0.94 + 0.06 * p})` }}>
                {c.x}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ================================================================ 1 · El chat: le pides (pulsos 32–42)
// borde derecho de cada letra escrita, medido en la captura (layout.json → tecleo)
const LETRAS: number[] = L.tecleo.pasos;
export const Pedir: React.FC = () => {
  const f = useCuadro();
  const t = useT('pedir');
  const caja = R(L['chat-escrito'].caja);
  const keys: Clave[] = [
    { f: 0, cx: 960, cy: 540, z: 1.0 },
    { f: t(1), cx: 1080, cy: 500, z: 1.6, ease: Easing.bezier(0.3, 0, 0.25, 1) },
    { f: t(7.6), cx: 1084, cy: 504, z: 1.62, ease: Easing.linear },
    { f: t(9.3), cx: 960, cy: 540, z: 1.0 },
  ];
  const cam = camara(keys, f);
  const n = Math.floor(interpolate(f, [t(1.4), t(6)], [0, LETRAS.length], CL));
  const x0 = L.tecleo.x0;
  const xr = x0 + (n ? LETRAS[n - 1] : 0);
  const parpadeo = f > t(6) ? (Math.floor((f - t(6)) / 14) % 2 === 0 ? 1 : 0) : 1;
  const manda = rampa(f, t(6.8), 6) * (1 - rampa(f, t(6.8) + 8, 14));
  const ag = centro(R(L.inicio.agenda));
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Img src={tex('chat-escrito')} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
        <div style={{ position: 'absolute', left: xr, top: 513, width: Math.max(0, 1124 - xr), height: 22, background: C.caja }} />
        <div style={{ position: 'absolute', left: xr + 1, top: 514, width: 1.5, height: 19, background: C.texto, opacity: parpadeo }} />
        <div style={{ position: 'absolute', left: caja.x - 50, top: caja.y - 12, width: caja.w + 62, height: caja.h + 24, borderRadius: 14, boxShadow: `0 0 0 2px rgba(78,161,255,${0.9 * manda}), 0 0 30px rgba(0,113,227,${0.5 * manda})` }} />
      </Pagina>
      <Cursor cam={cam} ruta={[{ f: t(8.2), x: 900, y: 700 }, { f: t(9.8), x: ag.x - 60, y: ag.y + 4 }]} clics={[]} entra={t(8.2)} sale={t(11)} />
      <Leyenda texto="En el chat le pides lo que sea,|como a alguien de tu equipo." desde={t(0.5)} sale={t(7.8)} />
    </AbsoluteFill>
  );
};

// ================================================================ 2 · WhatsApp: teléfono de Luis
const TEL_X = 250;
const TEL_Y = 40;
const MSJ_LUIS = (o: number): Mensaje[] => [
  { f: 6 - o, de: 'cliente', texto: 'Hola, se me quedó prendida la luz de la gasolina aunque ya cargué. ¿Cuánto cuesta revisarlo?', hora: '23:48' },
];
const RESPUESTA: Mensaje = {
  f: 0,
  de: 'aura',
  texto: 'Puede ser el sensor del tanque. La revisión del tablero cuesta $450. ¿Te aparto mañana a las 10?',
  hora: '23:49',
  chip: { texto: 'De tu lista de precios' },
};

const Sub: React.FC<{ texto: string; desde: number; x?: number; y?: number }> = ({ texto, desde, x = 900, y = 640 }) => {
  const f = useCuadro();
  const p = rampa(f, desde, 18);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: 820, fontFamily: SANS, fontSize: 38, lineHeight: 1.3, color: C.texto2, opacity: p, transform: `translateY(${(1 - p) * 12}px)` }}>
      {texto.split('|').map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  );
};

export const Cotiza: React.FC = () => {
  const e = useEntradaTel(0, 16);
  return (
    <AbsoluteFill>
      <Fondo />
      <Telefono x={TEL_X} y={TEL_Y} style={{ transform: e.transform, opacity: e.opacity }}>
        <Cabeza nombre="Luis Méndez" iniciales="LM" />
        <Platica mensajes={[...MSJ_LUIS(0), { ...RESPUESTA, f: 40 }]} />
      </Telefono>
      <Titular texto="Contesta tu WhatsApp,|a cualquier hora." desde={8} tam={80} />
      <Sub texto="Con tus precios. Si algo no lo sabe,|te pregunta a ti." desde={48} y={640} />
    </AbsoluteFill>
  );
};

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
      <Titular texto="¿Te dijo «lo pienso»?" desde={8} sale={t(2) - 2} />
      <Regla desde={t(2)} hasta={t(8) - 6} />
      <Titular texto="A los 2 días,|le vuelve a escribir." desde={t(8) + 2} sale={t(13) - 4} />
      <Titular texto="Y agenda la cita." desde={t(13) + 2} />
    </AbsoluteFill>
  );
};

/** Regla de días que pasa de largo y frena en «En 2 días» (timeline-travel). */
const Regla: React.FC<{ desde: number; hasta: number }> = ({ desde: d0, hasta }) => {
  const f = useCuadro();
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
  const f = useCuadro();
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
      <Titular texto="¿Y si es|algo grande?" desde={8} sale={t(3) - 4} />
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
      <Leyenda texto="Te lo pasa a ti,|con un resumen." desde={t(10.5)} fondo />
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
      <Leyenda etiqueta="3 · Tu correo" texto="Lee tu correo y te dice|solo lo importante." desde={t(0.5)} sale={t(7)} />
      <Leyenda etiqueta="3 · Tu correo" texto="Y te deja las respuestas listas." desde={t(7.5)} />
    </AbsoluteFill>
  );
};

// ================================================================ Recorrido del panel: el cursor va por el menú y la Bandeja
type Paso = { n: string; f: number };
/** Una pantalla que cambia de captura con cada clic (las capturas comparten el menú, así parece navegar). */
const Navega: React.FC<{ pasos: Paso[]; keys: Clave[]; lavados?: { r: Rect; f: number; borde?: boolean }[]; ruta: { f: number; x: number; y: number }[]; clics: number[]; leyenda: string; sale?: number }> = ({ pasos, keys, lavados = [], ruta, clics, leyenda, sale }) => {
  const f = useCuadro();
  const cam = camara(keys, f);
  const actual = [...pasos].reverse().find((p) => f >= p.f) ?? pasos[0];
  return (
    <AbsoluteFill>
      <Pagina cam={cam}>
        <Img src={tex(actual.n)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080 }} />
        {lavados.map((l, i) => (
          <Lavado key={i} r={l.r} desde={l.f} borde={l.borde} />
        ))}
      </Pagina>
      <Cursor cam={cam} ruta={ruta} clics={clics} entra={0} sale={sale ?? 9999} />
      <Leyenda texto={leyenda} desde={6} />
    </AbsoluteFill>
  );
};
const ABIERTA: Clave = { f: 0, cx: 960, cy: 540, z: 1.0 };
const menu = (k: 'agenda' | 'clientes' | 'bandeja') => {
  const c = centro(R(L.inicio[k]));
  return { x: c.x - 60, y: c.y + 4 };
};

export const RAgenda: React.FC = () => {
  const t = useT('r_agenda');
  const m = R(L.citas.manana);
  return (
    <Navega
      pasos={[{ n: 'citas', f: 0 }]}
      keys={[ABIERTA, { ...ABIERTA, f: t(0.8) }, { f: t(2.6), cx: 1104, cy: 430, z: 1.55 }, { f: t(4.8), cx: 1104, cy: 440, z: 1.58, ease: Easing.linear }, { ...ABIERTA, f: t(6) }]}
      lavados={[{ r: R(L.citas.renata), f: t(2.6) }, { r: { x: 725, y: m.y + 133, w: 758, h: 60 }, f: t(3.4) }]}
      ruta={[{ f: 0, ...menu('agenda') }, { f: t(4.6), ...menu('agenda') }, { f: t(5.8), ...menu('clientes') }]}
      clics={[2]}
      leyenda="Agenda: tus citas,|ya confirmadas."
    />
  );
};

export const RClientes: React.FC = () => {
  const t = useT('r_clientes');
  return (
    <Navega
      pasos={[{ n: 'clientes', f: 0 }]}
      keys={[ABIERTA, { ...ABIERTA, f: t(0.8) }, { f: t(2.6), cx: 1300, cy: 420, z: 1.55 }, { f: t(4.8), cx: 1300, cy: 430, z: 1.58, ease: Easing.linear }, { ...ABIERTA, f: t(6) }]}
      lavados={[{ r: R(L.clientes.trae), f: t(2.6) }, { r: R(L.clientes.pidio), f: t(3.6) }]}
      ruta={[{ f: 0, ...menu('clientes') }, { f: t(4.6), ...menu('clientes') }, { f: t(5.8), ...menu('bandeja') }]}
      clics={[2]}
      leyenda="Clientes: la ficha|de cada uno."
    />
  );
};

export const RBandeja: React.FC = () => {
  const t = useT('r_bandeja');
  const B = L.bandeja;
  const ap = centro(R(L.aprobar.aprobar1));
  const prog = centro(R(B.programadas));
  const he = centro(R(B.hecho));
  const ver = centro(R(L.hecho.verEn));
  return (
    <Navega
      pasos={[
        { n: 'aprobar', f: 0 },
        { n: 'tareas', f: t(6) },
        { n: 'hecho', f: t(9.5) },
      ]}
      keys={[
        ABIERTA,
        { ...ABIERTA, f: t(0.8) },
        { f: t(2.4), cx: 1130, cy: 330, z: 1.5 },
        { f: t(4.6), cx: 1150, cy: 330, z: 1.52, ease: Easing.linear },
        { f: t(5.6), cx: 1100, cy: 420, z: 1.15 },
        { f: t(8.4), cx: 1100, cy: 440, z: 1.2, ease: Easing.linear },
        { f: t(10.6), cx: 1000, cy: 380, z: 1.6 },
        { f: t(12.6), cx: 990, cy: 385, z: 1.65, ease: Easing.linear },
        { ...ABIERTA, f: t(14) },
      ]}
      lavados={[
        { r: R(L.aprobar.primero), f: t(2.4) },
        { r: R(L.hecho.fila), f: t(10.4), borde: false },
      ]}
      ruta={[
        { f: 0, ...menu('bandeja') },
        { f: t(1.2), ...menu('bandeja') },
        { f: t(3.4), x: ap.x + 6, y: ap.y + 6 },
        { f: t(5.4), x: prog.x, y: prog.y + 4 },
        { f: t(8.8), x: he.x, y: he.y + 4 },
        { f: t(11.6), x: ver.x + 30, y: ver.y + 8 },
      ]}
      clics={[2, t(4), t(5.8), t(9.2), t(12)]}
      leyenda="Bandeja: lo que apruebas,|lo programado y lo hecho."
    />
  );
};

export const RNegocio: React.FC = () => {
  const t = useT('r_negocio');
  const eng = { x: 264, y: 1058 };
  const perf = centro(R(L.ajustes.perfil));
  return (
    <Navega
      pasos={[
        { n: 'hecho', f: 0 },
        { n: 'ajustes', f: t(1.6) },
        { n: 'negocioPerfil', f: t(4.2) },
      ]}
      keys={[ABIERTA, { ...ABIERTA, f: t(3.6) }, { f: t(6.2), cx: 1110, cy: 640, z: 1.6 }, { f: t(10), cx: 1110, cy: 650, z: 1.64, ease: Easing.linear }]}
      lavados={[{ r: { x: 741, y: 636, w: 746, h: 130 }, f: t(6.2) }]}
      ruta={[
        { f: 0, x: 1100, y: 600 },
        { f: t(1.2), x: eng.x, y: eng.y },
        { f: t(3.4), x: perf.x - 40, y: perf.y + 4 },
      ]}
      clics={[t(1.4), t(3.8)]}
      sale={t(5)}
      leyenda="Tu negocio: tus precios,|horarios y reglas."
    />
  );
};

// ================================================================ 6 · Tus apps (pulsos 192–204): los logos se reparten cada vez más rápido
const LOGOS = ['gmail.svg', 'googlecalendar.svg', 'googlesheets.svg', 'googledrive.svg', 'excel.png', 'outlook.png', 'whatsapp.svg', 'stripe.svg', 'mercadopago.svg', 'paypal.svg', 'notion.svg', 'canva.png', 'asana.svg', 'calendly.svg', 'hubspot.svg', 'shopify.svg', 'quickbooks.svg', 'slack.svg'];
export const Apps: React.FC = () => {
  const f = useCuadro();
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
      <Titular etiqueta="6 · Tus apps" texto="Trabaja con las apps|que ya usas." desde={4} x={120} y={330} ancho={780} tam={84} />
      <Sub texto="Llena tus hojas,|cobra y agenda." desde={t(5)} x={120} y={600} />
    </AbsoluteFill>
  );
};

// ================================================================ 7 · Tú decides (pulsos 204–214)
export const Rutinas: React.FC = () => {
  const t = useT('rutinas');
  return (
    <AbsoluteFill>
      <Pantalla
        n="autonomia"
        keys={[
          { f: 0, cx: 960, cy: 560, z: 1.15 },
          { f: t(2.5), cx: 1070, cy: 632, z: 1.95 },
          { f: t(6), cx: 1074, cy: 636, z: 2.0, ease: Easing.linear },
        ]}
        lavados={[
          { r: { x: 688, y: 598, w: 762, h: 62 }, f: t(2.4), borde: false },
          { r: { x: 1337, y: 613, w: 113, h: 30 }, f: t(3.4) },
        ]}
      />
      <Leyenda texto="Lo que se repite,|lo hace solo." desde={t(0.4)} />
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
      <Titular etiqueta="8 · Avisos" texto="Te avisa de lo importante|por WhatsApp." desde={8} />
    </AbsoluteFill>
  );
};

// ================================================================ 9 · En tu celular (pulsos 224–236)
const CEL = { w: 440, h: 952, m: 12 };
export const Celular: React.FC = () => {
  const f = useCuadro();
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
      </div>
    </AbsoluteFill>
  );
};

// ================================================================ Cierre (pulsos 236–252) — foto de grupo
export const Cierre: React.FC = () => {
  const f = useCuadro();
  const t = useT('cierre');
  const golpe = spring({ frame: f, fps: 30, config: { damping: 12, stiffness: 160 } });
  const lema = rampa(f, 14, 22);
  const PIEZAS: { el: React.ReactNode; x: number; y: number; desde: [number, number]; rot: number; d: number }[] = [
    { el: <Corte n="hecho" r={R(L.hecho.verEn)} style={{ transform: 'scale(1.5)', transformOrigin: '0 0', borderRadius: 10 }} />, x: 1440, y: 120, desde: [600, -300], rot: 3, d: 2 },
    { el: <Corte n="negocioPerfil" r={{ x: 741, y: 636, w: 746, h: 130 }} style={{ borderRadius: 12, transform: 'scale(0.7)', transformOrigin: '0 0' }} />, x: 200, y: 110, desde: [-400, -400], rot: -2, d: 1 },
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
