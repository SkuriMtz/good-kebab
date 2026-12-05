// «Atendel, el asistente de tu negocio». Los tiempos (cuadros a 30 fps) están medidos sobre la
// voz; la apertura, el equipo y la de hojas y PowerPoint, palabra por palabra (ElevenLabs con tiempos).
// Reglas de diseño (frontend-design + lecciones del dueño): sin etiquetas en mayúsculas, un solo
// momento protagonista por escena y pantallas reales a pantalla completa con el título encima.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame } from 'remotion';
import L from '../layout.json';
import {
  C,
  CL,
  Cursor,
  Foco,
  Fragmentos,
  Lavado,
  Leyenda,
  Marca,
  Palabras,
  Pagina,
  Parche,
  Recorte,
  SANS,
  Tecleo,
  Textura,
  camara,
  rampa,
  type Clave,
  type Rect,
  Idioma,
  useEn,
  useTex,
} from '../piezas/base';

export const VOZ = 15;
// Idioma del video: la versión en inglés (para EE. UU.) cambia textos, tiempos y capturas (public/tex-en)
export { Idioma };
const fundido = (f: number, a: number, d = 8) => rampa(f, a, d, Easing.inOut(Easing.quad));
const lineal = (t: number) => t;

/** Aro azul que se cierra sobre algo (para señalarlo sin taparlo). */
const Aro: React.FC<{ r: Rect; desde: number; hasta?: number; radio?: number }> = ({ r, desde, hasta = 9999, radio = 12 }) => {
  const f = useCurrentFrame();
  if (f < desde || f > hasta + 14) return null;
  const k = spring({ frame: f - desde, fps: 30, config: { damping: 14, stiffness: 160 } });
  return (
    <div
      style={{
        position: 'absolute',
        left: r.x - 6,
        top: r.y - 6,
        width: r.w + 12,
        height: r.h + 12,
        borderRadius: radio,
        boxShadow: `0 0 0 2px ${C.enlace}`,
        opacity: Math.min(1, k * 1.3) * (1 - rampa(f, hasta, 14)),
        transform: `scale(${1.2 - 0.2 * k})`,
      }}
    />
  );
};

/** Partes de una captura que aparecen una tras otra (como una respuesta que se va escribiendo). */
const Revela: React.FC<{ tex: string; partes: { r: Rect; f: number }[] }> = ({ tex, partes }) => {
  const f = useCurrentFrame();
  return (
    <>
      {partes.map(({ r, f: desde }, i) => {
        const p = rampa(f, desde, 22);
        return (
          <React.Fragment key={i}>
            <Parche r={r} color={C.lienzo} />
            <Recorte tex={tex} r={r} style={{ opacity: p, transform: `translateY(${(1 - p) * 14}px)`, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined }} />
          </React.Fragment>
        );
      })}
    </>
  );
};

/** Escenario: negro, fragmentos discretos y la ventana con la pantalla. */
const Escenario: React.FC<{ children: React.ReactNode; semilla?: number }> = ({ children, semilla = 5 }) => (
  <AbsoluteFill style={{ background: C.negro }}>
    <Fragmentos semilla={semilla} opacidad={0.7} />
    {children}
  </AbsoluteFill>
);

// =====================================================================================
// 0 · Apertura — «El asistente de tu ___»: la palabra rueda por los tipos de negocio al
//     ritmo de la voz (vertical-word-roll-blur-cycle) y regresa a «negocio».
// =====================================================================================
export const DUR_APERTURA = 280;
export const DUR_APERTURA_EN = 230;
// cada cambio empieza 4 cuadros antes de que la voz diga la palabra (tiempos de ElevenLabs)
const APERTURA = {
  es: { frase: 'El asistente de tu', desde: 30, rueda: ['consultorio', 'estética', 'spa', 'veterinaria', 'negocio'], aparece: 66, cambios: [110, 145, 167, 202] },
  en: { frase: 'The assistant for your', desde: 24, rueda: ['clinic', 'salon', 'spa', 'vet clinic', 'business'], aparece: 54, cambios: [85, 107, 128, 156] },
};
const VENTANA_CAMBIO = 16;
const salidaQuint = Easing.out(Easing.poly(5));
const salidaBack = Easing.out(Easing.back(1.6));
const mezclaRueda = (u: number) => 0.7 * salidaQuint(u) + 0.3 * salidaBack(u);
const FILA = 136;

export const Apertura: React.FC = () => {
  const f = useCurrentFrame();
  const A = useEn() ? APERTURA.en : APERTURA.es;
  const p = A.cambios.reduce((t, c) => t + mezclaRueda(Math.min(1, Math.max(0, (f - c) / VENTANA_CAMBIO))), 0);
  const marca = spring({ frame: f - 6, fps: 30, config: { damping: 13, stiffness: 140 } });
  const rueda = rampa(f, A.aparece, 16);
  const texto: React.CSSProperties = { fontFamily: SANS, fontWeight: 400, fontSize: 124, letterSpacing: '-0.045em', lineHeight: `${FILA}px` };
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos opacidad={rampa(f, 0, 30)} />
      <div style={{ position: 'absolute', left: 160, top: 340 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: Math.min(1, marca * 1.3), transform: `translateY(${(1 - Math.min(1, marca)) * 10}px)` }}>
          <Marca tam={34} />
          <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '-0.02em', color: C.texto }}>Atendel</span>
        </div>
        <Palabras texto={A.frase} desde={A.desde} gap={5} dur={24} style={{ ...texto, marginTop: 34, color: '#f5f5f5' }} />
        {/* la rueda: la palabra de en medio en blanco; la siguiente se asoma abajo, gris y desenfocada */}
        <div
          style={{
            position: 'relative',
            height: FILA * 1.6,
            width: 1300,
            overflow: 'hidden',
            opacity: rueda,
            filter: rueda < 1 ? `blur(${(1 - rueda) * 10}px)` : undefined,
            maskImage: 'linear-gradient(to bottom, transparent 0, #000 9%, #000 60%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 9%, #000 60%, transparent 100%)',
          }}
        >
          <div style={{ position: 'absolute', left: 0, top: 6, transform: `translateY(${-p * FILA}px)` }}>
            {A.rueda.map((w, i) => {
              const d = Math.abs(i - p);
              const blur = d < 1 ? 3 * d : 3 + 2 * Math.min(d - 1, 1);
              const op = d < 1 ? 1 - 0.65 * d : Math.max(0.1, 0.35 - 0.23 * (d - 1));
              const blanco = Math.max(0, Math.min(1, 1 - 2.4 * d));
              const gris = Math.round(110 + (245 - 110) * blanco);
              return (
                <div key={i} style={{ ...texto, height: FILA, whiteSpace: 'nowrap', color: `rgb(${gris},${gris},${gris})`, opacity: op, filter: blur > 0.05 ? `blur(${blur}px)` : undefined }}>
                  {w}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// =====================================================================================
// 1 · Tu equipo — los cuatro personajes; cada uno se enciende cuando la voz lo nombra
//     y debajo salen las apps con las que trabaja (una app por cada cosa que hace).
// =====================================================================================
export const DUR_EQUIPO = 434;
const EQUIPO = [
  { id: 'aura', nombre: 'Aura', rol: 'WhatsApp y citas', color: C.agentes[0], f: 99, apps: 137, logos: ['whatsapp.svg', 'googlecalendar.svg', 'doctoralia.png', 'booksy.png'] },
  { id: 'altair', nombre: 'Altair', rol: 'Correo', color: C.agentes[1], f: 194, apps: 225, logos: ['gmail.svg', 'outlook.png'] },
  { id: 'rigel', nombre: 'Rigel', rol: 'Clientes', color: C.agentes[2], f: 257, apps: 288, logos: ['hubspot.svg', 'mailchimp.svg', 'instagram.svg', 'googlebusiness.png'] },
  { id: 'mira', nombre: 'Mira', rol: 'Documentos y cuentas', color: C.agentes[3], f: 322, apps: 348, logos: ['googlesheets.svg', 'excel.png', 'googledrive.svg', 'mercadopago.svg'] },
];
// en inglés: los nombres en el cuadro en que la voz los dice; los roles como en el sitio en inglés
const EQUIPO_EN = EQUIPO.map((a, i) => ({
  ...a,
  ...[
    { rol: 'WhatsApp & appointments', f: 74, apps: 106 },
    { rol: 'Email', f: 149, apps: 178 },
    { rol: 'Clients', f: 199, apps: 224 },
    { rol: 'Documents & numbers', f: 255, apps: 284 },
  ][i],
}));
export const DUR_EQUIPO_EN = 360;
export const POPS_EQUIPO = { es: EQUIPO.map((a) => a.f), en: EQUIPO_EN.map((a) => a.f) };
const ANCHO_COL = 360;
const HUECO_COL = 40;

export const Equipo: React.FC = () => {
  const f = useCurrentFrame();
  const equipo = useEn() ? EQUIPO_EN : EQUIPO;
  const x0 = (1920 - (equipo.length * ANCHO_COL + (equipo.length - 1) * HUECO_COL)) / 2;
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos semilla={9} opacidad={0.7} />
      {equipo.map((a, i) => {
        const entra = spring({ frame: f - (10 + i * 6), fps: 30, config: { damping: 16, stiffness: 110 } });
        const vivo = rampa(f, a.f, 12);
        const salto = spring({ frame: f - a.f, fps: 30, config: { damping: 10, stiffness: 180 } });
        const escala = f < a.f ? 0.94 : 0.94 + 0.06 * salto;
        const flota = Math.sin((f + i * 23) / 28) * 4;
        return (
          <div key={a.id} style={{ position: 'absolute', left: x0 + i * (ANCHO_COL + HUECO_COL), top: 262, width: ANCHO_COL, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Img
              src={staticFile(`tex/personaje-${a.id}.png`)}
              style={{
                width: 250,
                height: 262,
                opacity: Math.min(1, entra) * (0.32 + 0.68 * vivo),
                transform: `translateY(${(1 - Math.min(1, entra)) * 40 + flota}px) scale(${escala})`,
                filter: vivo < 1 ? `saturate(${0.35 + 0.65 * vivo})` : undefined,
              }}
            />
            <div style={{ marginTop: 26, fontFamily: SANS, fontWeight: 500, fontSize: 48, letterSpacing: '-0.03em', color: '#f5f5f5', opacity: 0.32 + 0.68 * vivo }}>{a.nombre}</div>
            <div style={{ marginTop: 6, fontFamily: SANS, fontSize: 28, letterSpacing: '-0.01em', color: C.texto2, opacity: vivo, transform: `translateY(${(1 - vivo) * 8}px)` }}>{a.rol}</div>
            <div style={{ marginTop: 30, display: 'flex', gap: 12 }}>
              {a.logos.map((l, j) => {
                const k = spring({ frame: f - (a.apps + j * 4), fps: 30, config: { damping: 12, stiffness: 190 } });
                return (
                  <div
                    key={l}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 16,
                      background: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      opacity: f < a.apps + j * 4 ? 0 : Math.min(1, k * 1.4),
                      transform: `scale(${0.6 + 0.4 * k})`,
                      boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.08)',
                    }}
                  >
                    <Img src={staticFile(`logos/${l}`)} style={{ width: 36, height: 36, objectFit: 'contain' }} />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// =====================================================================================
// 2 · ¿Cómo funciona? — una barra de chat como la de Atendel: escribes una petición; a los
//     3 s sale otra, a los 2 s otra, al segundo otra… y luego tantas que ya no se leen.
//     Las primeras cuatro las toma alguien del equipo («Trabajando…», como en el chat real).
// =====================================================================================
export const DUR_MONTAJE = 470;
const ROL = ['Atención', 'Correo', 'Clientes', 'Oficina'];
const NOMBRE = ['Aura', 'Altair', 'Rigel', 'Mira'];
const ID = ['aura', 'altair', 'rigel', 'mira'];
// solo cosas que Atendel sí hace (cada una con quien la atiende)
const LENTOS = [
  { texto: 'Confirma por WhatsApp las citas de mañana', agente: 0, teclea: 50, s: 100 },
  { texto: 'Resume los correos importantes de hoy', agente: 1, teclea: 164, s: 190 },
  { texto: 'Pide una reseña a los clientes de esta semana', agente: 2, teclea: 233, s: 250 },
  { texto: 'Arma una presentación con los números del mes', agente: 3, teclea: 272, s: 280 },
];
const RAPIDOS: [string, number][] = [
  ['Pásale la cita de las 4 al viernes', 0],
  ['Contéstale al proveedor que mandó la factura', 1],
  ['Escríbeles a los clientes que no han vuelto', 2],
  ['Revisa en Stripe cuánto cobré este mes', 3],
  ['Avísale a quien canceló que se abrió un lugar', 0],
  ['Busca el correo donde viene el contrato', 1],
  ['Dale seguimiento a quien preguntó precios', 2],
  ['Compara en una tabla los precios de 3 proveedores', 3],
  ['¿Qué horarios tengo libres el jueves?', 0],
  ['Ayúdame a responder la queja de ayer', 2],
  ['¿Qué correos llevan días sin respuesta?', 1],
  ['Haz un resumen de la semana en una página', 3],
  ['Recuérdales su cita a los de la tarde', 0],
  ['¿Quiénes son los clientes que más me compran?', 2],
  ['Redacta un correo para pedir una cotización', 1],
  ['¿Quién me ha pagado más en Stripe?', 3],
  ['Agenda a un cliente nuevo el lunes a las 10', 0],
  ['Manda una promoción a los clientes frecuentes', 2],
  ['Junta las facturas que llegaron esta semana', 1],
  ['¿Cuánto saldo tengo en Stripe?', 3],
  ['Contéstale a quien preguntó por los horarios', 0],
  ['¿Quién dejó de venir en los últimos 3 meses?', 2],
  ['¿Qué correo urgente tengo hoy?', 1],
  ['Redacta un aviso sobre el horario de diciembre', 3],
  ['Contesta los mensajes de WhatsApp de hoy', 0],
  ['Agradécele a quien nos recomendó', 2],
  ['Compara a mis proveedores de insumos', 3],
  ['Escríbeles a quienes preguntaron y no agendaron', 2],
];
// en inglés: las mismas peticiones (mismo orden, mismos tiempos); los roles como en el sitio en inglés
const ROL_EN = ['Front desk', 'Email', 'Clients', 'Office'];
const LENTOS_EN = LENTOS.map((p, i) => ({
  ...p,
  texto: ["Confirm tomorrow's appointments on WhatsApp", "Summarize today's important emails", "Ask this week's clients for a review", "Build a presentation with this month's numbers"][i],
}));
const RAPIDOS_EN: [string, number][] = [
  ['Move the 4 PM appointment to Friday', 0],
  ['Reply to the supplier who sent the invoice', 1],
  ["Write to the clients who haven't come back", 2],
  ['Check in Stripe how much I made this month', 3],
  ['Tell whoever canceled that a spot opened up', 0],
  ['Find the email with the contract', 1],
  ['Follow up with whoever asked about prices', 2],
  ['Compare prices from 3 suppliers in a table', 3],
  ['What times do I have open on Thursday?', 0],
  ["Help me reply to yesterday's complaint", 2],
  ['Which emails have gone days without a reply?', 1],
  ['Sum up the week on one page', 3],
  ['Remind the afternoon clients about their appointments', 0],
  ['Who are the clients who buy the most?', 2],
  ['Draft an email asking for a quote', 1],
  ['Who has paid me the most in Stripe?', 3],
  ['Book a new client Monday at 10', 0],
  ['Send a promotion to my regular clients', 2],
  ['Gather the invoices that came in this week', 1],
  ["What's my balance in Stripe?", 3],
  ['Reply to whoever asked about our hours', 0],
  ['Who stopped coming in the last 3 months?', 2],
  ['What urgent email do I have today?', 1],
  ['Draft a notice about our December hours', 3],
  ["Answer today's WhatsApp messages", 0],
  ['Thank whoever referred us', 2],
  ['Compare my supply vendors', 3],
  ["Write to those who asked but didn't book", 2],
];
// cuadros entre una petición y la siguiente: cada vez menos, hasta una por cuadro (y no paran: se desvanecen)
const PASOS = [9, 7, 6, 5, 4, 4, 3, 3, 3, 2, 2, 2, 2, 2, ...Array<number>(38).fill(1)];
const INICIO_RAPIDOS = 296;
type Pieza = { tarjeta: boolean; texto: string; agente: number; s: number; alto: number; dur: number; rapido: boolean };
const ALTO_GLOBO = 76;
const ALTO_TARJETA = 92;
const HUECO = 16;
const piezasDe = (lentos: typeof LENTOS, rapidos: [string, number][]): Pieza[] => {
  const out: Pieza[] = [];
  lentos.forEach((p, i) => {
    out.push({ tarjeta: false, texto: p.texto, agente: p.agente, s: p.s, alto: ALTO_GLOBO, dur: 12, rapido: false });
    out.push({ tarjeta: true, texto: '', agente: p.agente, s: p.s + (i === 3 ? 8 : 14), alto: ALTO_TARJETA, dur: 12, rapido: false });
  });
  let t = INICIO_RAPIDOS;
  PASOS.forEach((paso, k) => {
    const [texto, agente] = rapidos[k % rapidos.length];
    out.push({ tarjeta: false, texto, agente, s: t, alto: ALTO_GLOBO, dur: Math.max(3, Math.min(10, paso * 1.5)), rapido: true });
    t += paso;
  });
  return out;
};
// (las dos versiones tienen las mismas alturas y tiempos; solo cambia el texto)
const PIEZAS = piezasDe(LENTOS, RAPIDOS);
const PIEZAS_EN = piezasDe(LENTOS_EN, RAPIDOS_EN);
const ARRIBA = 96; // donde empieza la conversación
// la barra: al centro, baja cuando mandas la primera y al final sube debajo de la frase
const yBarraDe = (f: number) => interpolate(f, [100, 128, 374, 404], [498, 912, 912, 566], { ...CL, easing: Easing.inOut(Easing.cubic) });
const BARRA = { x: 372, w: 1176, h: 84 };
const entraPieza = (p: Pieza, f: number) => Easing.out(Easing.cubic)(Math.min(1, Math.max(0, (f - p.s) / p.dur)));
// cuánto se ha recorrido la conversación hacia arriba: lo nuevo siempre queda justo arriba de la barra
const recorrido = (f: number) => {
  const alto = PIEZAS.reduce((t, p) => t + (p.alto + HUECO) * entraPieza(p, f), 0) - HUECO;
  const sobra = ARRIBA + alto - (yBarraDe(f) - 28);
  const k = 30;
  return k * Math.log(1 + Math.exp(sobra / k));
};
const textoEnBarra = (f: number, lentos: typeof LENTOS, piezas: Pieza[]): { texto: string; escribiendo: boolean; rapido: boolean } => {
  for (const p of lentos) {
    if (f >= p.teclea && f < p.s) {
      const fin = p.s - 6;
      const n = Math.round(p.texto.length * Math.min(1, (f - p.teclea) / Math.max(1, fin - p.teclea)));
      return { texto: p.texto.slice(0, n), escribiendo: f < fin, rapido: false };
    }
  }
  const rapidos = piezas.filter((p) => p.rapido);
  for (let k = 0; k < rapidos.length; k++) {
    const desde = k === 0 ? 288 : rapidos[k - 1].s;
    if (f >= desde && f < rapidos[k].s) return { texto: rapidos[k].texto, escribiendo: false, rapido: true };
  }
  return { texto: '', escribiendo: false, rapido: false };
};

const Flecha: React.FC<{ color: string }> = ({ color }) => (
  <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
  </svg>
);

export const Montaje: React.FC = () => {
  const f = useCurrentFrame();
  const en = useEn();
  const piezas = en ? PIEZAS_EN : PIEZAS;
  const rol = en ? ROL_EN : ROL;
  const aparece = rampa(f, 4, 24);
  const yBarra = yBarraDe(f);
  const enBarra = textoEnBarra(f, en ? LENTOS_EN : LENTOS, piezas);
  const lleno = enBarra.texto.length > 0;
  const envio = LENTOS.reduce((m, p) => Math.max(m, 1 - Math.abs(f - p.s) / 3), 0);
  const desplazado = recorrido(f);
  const velocidad = Math.abs(desplazado - recorrido(f - 1));
  const desenfoque = Math.min(36, velocidad * 0.22);
  const pila = 1 - rampa(f, 376, 16, lineal);
  // empuje suave mientras llegan las primeras y se abre cuando ya son cientos
  const escala = interpolate(f, [100, 290, 368, 400], [1, 1.03, 0.95, 1], { ...CL, easing: Easing.inOut(Easing.quad) });
  const caret = enBarra.escribiendo || (!enBarra.rapido && Math.floor(f / 15) % 2 === 0);
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos semilla={17} opacidad={0.7} />
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <defs>
          <filter id="montaje-movimiento" x="-5%" y="-30%" width="110%" height="160%">
            <feGaussianBlur stdDeviation={`0 ${desenfoque.toFixed(2)}`} />
          </filter>
        </defs>
      </svg>
      <AbsoluteFill style={{ transform: `scale(${escala})` }}>
        {/* la conversación: tus peticiones a la derecha y, abajo de cada una, quién la toma */}
        {pila > 0 ? (
          <AbsoluteFill
            style={{
              opacity: pila,
              filter: desenfoque > 0.4 ? 'url(#montaje-movimiento)' : undefined,
              maskImage: 'linear-gradient(to bottom, transparent 0, #000 84px)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 84px)',
            }}
          >
            {piezas.map((p, i) => {
              const e = entraPieza(p, f);
              if (e <= 0) return null;
              const antes = piezas.slice(0, i).reduce((t, q) => t + (q.alto + HUECO) * entraPieza(q, f), 0);
              const y = ARRIBA + antes - desplazado + (1 - e) * 18;
              if (y + p.alto < -40 || y > 1100) return null;
              if (p.tarjeta) {
                return (
                  <div
                    key={i}
                    style={{
                      position: 'absolute',
                      left: BARRA.x,
                      top: y,
                      height: p.alto,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 18,
                      padding: '0 34px 0 18px',
                      borderRadius: 20,
                      border: `1px solid ${C.borde}`,
                      background: '#121212',
                      opacity: e,
                      fontFamily: SANS,
                      fontSize: 24,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    <Img src={staticFile(`tex/personaje-${ID[p.agente]}.png`)} style={{ width: 56, height: 59 }} />
                    <div>
                      <div>
                        <span style={{ fontWeight: 500, color: C.texto }}>{NOMBRE[p.agente]}</span>
                        <span style={{ color: C.texto2 }}> · {rol[p.agente]}</span>
                      </div>
                      <div style={{ marginTop: 4, color: C.texto2, opacity: 0.55 + 0.45 * Math.abs(Math.sin((f - p.s) / 9)) }}>{en ? 'Working…' : 'Trabajando…'}</div>
                    </div>
                  </div>
                );
              }
              return (
                <div key={i} style={{ position: 'absolute', right: 1920 - (BARRA.x + BARRA.w), top: y, height: p.alto, display: 'flex', alignItems: 'center', gap: 16, opacity: e }}>
                  {p.rapido ? <span style={{ width: 12, height: 12, borderRadius: 6, background: C.agentes[p.agente] }} /> : null}
                  <div
                    style={{
                      height: p.alto,
                      padding: '0 30px',
                      borderRadius: 24,
                      background: '#262626',
                      display: 'flex',
                      alignItems: 'center',
                      fontFamily: SANS,
                      fontSize: 29,
                      letterSpacing: '-0.01em',
                      color: C.texto,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p.texto}
                  </div>
                </div>
              );
            })}
          </AbsoluteFill>
        ) : null}
        {/* la barra para pedirle algo (como la del chat de Atendel) */}
        <div
          style={{
            position: 'absolute',
            left: BARRA.x,
            top: yBarra + (1 - aparece) * 24,
            width: BARRA.w,
            height: BARRA.h,
            borderRadius: 24,
            background: C.caja,
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06), 0 24px 60px rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            padding: '0 17px 0 26px',
            opacity: aparece,
          }}
        >
          <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={C.texto2} strokeWidth={1.7} strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              fontFamily: SANS,
              fontSize: 30,
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              color: lleno ? C.texto : '#7c7c7c',
              filter: enBarra.rapido && f > 340 ? 'blur(1.5px)' : undefined,
            }}
          >
            {lleno ? enBarra.texto : null}
            {caret ? <span style={{ display: 'inline-block', width: 2, height: 34, marginLeft: 2, background: C.texto }} /> : null}
            {lleno ? null : <span style={{ marginLeft: caret ? 2 : 4 }}>{en ? 'Ask Atendel anything…' : 'Pídele algo a Atendel…'}</span>}
          </div>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 25,
              display: 'grid',
              placeItems: 'center',
              background: lleno ? '#f5f5f5' : '#3a3a3a',
              transform: `scale(${1 - 0.12 * envio})`,
            }}
          >
            <Flecha color={lleno ? '#0f0f0f' : '#8a8a8a'} />
          </div>
        </div>
        {/* al final: la idea en una frase, arriba de la barra */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 404 }}>
          <Palabras texto={en ? 'One chat for your whole business.' : 'Un solo chat para todo tu negocio.'} desde={398} gap={4} dur={22} centrado style={{ fontFamily: SANS, fontWeight: 400, fontSize: 80, letterSpacing: '-0.04em', color: '#f5f5f5' }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// =====================================================================================
// 3 · Te contesta — la respuesta real a la primera petición: quién hizo qué y lo que falta
// =====================================================================================
export const DUR_CHAT = 170;
const CAM_CHAT: Clave[] = [
  { f: 0, cx: 1110, cy: 330, z: 1.58 },
  { f: 170, cx: 1110, cy: 354, z: 1.47, ease: lineal },
];
const R_CHAT: Rect[] = [
  { x: 1080, y: 74, w: 400, h: 56 },
  { x: 726, y: 148, w: 756, h: 94 },
  { x: 726, y: 244, w: 756, h: 94 },
  { x: 726, y: 346, w: 756, h: 216 },
];
export const Chat: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_CHAT, f);
  return (
    <Escenario>
      <Pagina cam={cam}>
        <Textura tex="chat1" />
        <Revela tex="chat1" partes={R_CHAT.map((r, i) => ({ r, f: [4, 16, 30, 46][i] }))} />
      </Pagina>
      <Leyenda texto={useEn() ? 'It tells you what it did' : 'Te contesta con lo que hizo'} />
    </Escenario>
  );
};

// =====================================================================================
// 4 · Las apps que ya usas — el directorio real de Apps: baja hasta «Documentos y hojas»,
//     se abre para ver cuántas hay y termina en Google Sheets y Excel (con el «+»).
// =====================================================================================
export const DUR_APPS = 474;
const FILAS_APPS = L.apps.filas as Record<string, Rect>;
const SHEETS = FILAS_APPS['Google Sheets'];
const EXCEL = FILAS_APPS['Excel'];
// «Documentos y hojas» (Google Sheets y Excel) queda alrededor de y = 1300 en la versión compacta
const CAM_APPS: Clave[] = [
  { f: 0, cx: 1104, cy: 440, z: 1.5 },
  { f: 86, cx: 1104, cy: 452, z: 1.52, ease: lineal },
  { f: 200, cx: 1104, cy: 1300, z: 1.5 },
  { f: 232, cx: 1104, cy: 1308, z: 1.52, ease: lineal },
  { f: 268, cx: 1104, cy: 1400, z: 0.92 },
  { f: 280, cx: 1104, cy: 1404, z: 0.93, ease: lineal },
  { f: 312, cx: 1306, cy: 1300, z: 2.0 },
  { f: 338, cx: 1306, cy: 1302, z: 2.02, ease: lineal },
  { f: 368, cx: 1306, cy: 1340, z: 1.9 },
  { f: 474, cx: 1306, cy: 1343, z: 1.94, ease: lineal },
];
export const Apps: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_APPS, f);
  const hover = L.apps.hover;
  const conMouse = useTex('apps-sheets');
  const sobre = fundido(f, 306, 6) * (1 - fundido(f, 360, 10));
  return (
    <Escenario semilla={13}>
      <Pagina cam={cam}>
        <Textura tex="apps" alto={L.apps.pageH} />
        {/* con el mouse encima: el renglón de Google Sheets se ilumina y sale el «+» */}
        {sobre > 0 ? (
          <div style={{ position: 'absolute', left: SHEETS.x, top: SHEETS.y, width: SHEETS.w, height: SHEETS.h, overflow: 'hidden', opacity: sobre }}>
            <Img src={conMouse} style={{ position: 'absolute', left: -hover.fila.x, top: -hover.fila.y, width: 1920, height: 1080, maxWidth: 'none' }} />
          </div>
        ) : null}
        <Lavado r={FILAS_APPS['Gmail']} desde={100} radio={12} borde={false} />
        <Lavado r={FILAS_APPS['Google Calendar']} desde={126} radio={12} borde={false} />
        <Lavado r={SHEETS} desde={190} radio={12} />
        <Lavado r={EXCEL} desde={368} radio={12} />
        <Lavado r={SHEETS} desde={388} radio={12} />
      </Pagina>
      <Cursor
        cam={cam}
       
        entra={290}
        sale={360}
        clics={[]}
        ruta={[
          { f: 290, x: 1560, y: 1410 },
          { f: 312, x: SHEETS.x + SHEETS.w - 32, y: SHEETS.y + SHEETS.h / 2 },
        ]}
      />
      <Leyenda texto={useEn() ? 'Works with the apps you already use' : 'Trabaja con las apps que ya usas'} />
    </Escenario>
  );
};

// =====================================================================================
// 5 · Presentaciones — Mira la arma en PowerPoint; y si «Mensajes a tu equipo» está en
//     «Automático», se la manda a tu equipo por WhatsApp sin que hagas nada (el ajuste real).
// =====================================================================================
export const DUR_PRESENTA = 270;
const TARJETA_PPT: Rect = { x: 734, y: 202, w: 520, h: 173 };
const AUTE_ES = L.aute;
const AUTE_EN = L.en.aute;
const CAM_PRESENTA: Clave[] = [
  { f: 0, cx: 1060, cy: 246, z: 1.86 },
  { f: 80, cx: 1052, cy: 262, z: 1.95, ease: lineal },
];
const CAM_EQUIPO_AUTO: Clave[] = [
  { f: 76, cx: 1070, cy: 560, z: 2.3 },
  { f: 100, cx: 1070, cy: 566, z: 2.0, ease: Easing.out(Easing.cubic) },
  { f: 270, cx: 1076, cy: 568, z: 2.06, ease: lineal },
];
export const Presenta: React.FC = () => {
  const f = useCurrentFrame();
  const k = spring({ frame: f - 44, fps: 30, config: { damping: 13, stiffness: 170 } });
  // a mitad de la escena, acercamiento y regreso al ajuste de «Qué hace solo»
  const sale = rampa(f, 72, 14, Easing.in(Easing.cubic));
  const entra = rampa(f, 78, 16, Easing.out(Easing.cubic));
  const camA = camara(CAM_PRESENTA, f);
  const camB = camara(CAM_EQUIPO_AUTO, f);
  const AUTE = useEn() ? AUTE_EN : AUTE_ES;
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      {f < 90 ? (
        <AbsoluteFill style={{ opacity: 1 - sale, transform: `scale(${1 + 0.12 * sale})`, filter: sale > 0 ? `blur(${12 * sale}px)` : undefined }}>
          <Pagina cam={camA}>
            <Textura tex="presenta" />
            <Revela
              tex="presenta"
              partes={[
                { r: { x: 1040, y: 70, w: 442, h: 60 }, f: 0 },
                { r: { x: 726, y: 140, w: 756, h: 60 }, f: 8 },
              ]}
            />
            <Parche r={TARJETA_PPT} color={C.lienzo} />
            {f >= 44 ? <Recorte tex="presenta" r={TARJETA_PPT} style={{ borderRadius: 12, opacity: Math.min(1, k * 1.3), transform: `scale(${0.9 + 0.1 * k}) translateY(${(1 - k) * 12}px)` }} /> : null}
            <Aro r={TARJETA_PPT} desde={58} hasta={72} radio={14} />
          </Pagina>
        </AbsoluteFill>
      ) : null}
      {f >= 76 ? (
        <AbsoluteFill style={{ opacity: entra, filter: entra < 1 ? `blur(${10 * (1 - entra)}px)` : undefined }}>
          <Pagina cam={camB}>
            <Textura tex="aute0" />
            {/* al tocar «Automático»: el selector de esa fila cambia (recorte de la captura ya cambiada) */}
            <Recorte tex="aute1" r={{ x: AUTE.grupo.x - 4, y: AUTE.grupo.y - 4, w: AUTE.grupo.w + 8, h: AUTE.grupo.h + 8 }} style={{ opacity: fundido(f, 110, 4) }} />
            {/* solo la fila de «Mensajes a tu equipo» (lo demás, incluido lo de dinero, queda oscuro) */}
            <Foco hueco={{ x: AUTE.titulo.x - 18, y: AUTE.titulo.y - 16, w: AUTE.grupo.x + AUTE.grupo.w - AUTE.titulo.x + 36, h: 82 }} opacidad={1} color="rgba(0,0,0,0.97)" radio={14} />
            <Aro r={AUTE.grupo} desde={118} radio={12} />
            <Lavado r={{ x: AUTE.texto.x - 8, y: AUTE.texto.y - 4, w: AUTE.texto.w + 16, h: AUTE.texto.h + 8 }} desde={150} radio={6} borde={false} />
          </Pagina>
          <Cursor
            cam={camB}
            entra={86}
            sale={150}
            clics={[108]}
            ruta={[
              { f: 86, x: 1560, y: 720 },
              { f: 104, x: AUTE.auto.x + AUTE.auto.w / 2, y: AUTE.auto.y + AUTE.auto.h / 2 },
            ]}
          />
        </AbsoluteFill>
      ) : null}
      <Leyenda texto={useEn() ? 'Builds presentations and sends them to your team' : 'Te arma presentaciones y se las manda a tu equipo'} personaje="tex/personaje-mira.png" desde={4} />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 6 · Rutinas — «cada lunes a las 8» se escribe, se guarda y queda en la lista
// =====================================================================================
export const DUR_RUTINAS = 275;
const CAM_RUTINAS: Clave[] = [
  { f: 0, cx: 1104, cy: 560, z: 1.75 },
  { f: 96, cx: 1104, cy: 562, z: 1.77, ease: lineal },
  { f: 118, cx: 1104, cy: 700, z: 1.8 },
  { f: 184, cx: 1104, cy: 742, z: 1.8, ease: lineal },
  { f: 214, cx: 1104, cy: 930, z: 1.75 },
  { f: 275, cx: 1104, cy: 932, z: 1.77, ease: lineal },
];
export const Rutinas: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_RUTINAS, f);
  const t = useEn() ? L.en.tar0.tipeo : L.tar0.tipeo;
  return (
    <Escenario semilla={21}>
      <Pagina cam={cam}>
        <Textura tex="tar1" />
        <Aro r={{ x: 720, y: 884, w: 768, h: 100 }} desde={214} hasta={268} radio={14} />
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - fundido(f, 182, 10) }}>
          <Textura tex="tar0" />
          <Tecleo tex="tar0b" caja={{ x: 737, y: 480, w: 734, h: 120 }} x0={t.x0} ws={t.ws} linea={{ x: 0, y: 489, w: 0, h: 24 }} fondo={C.lienzo} desde={22} hasta={72} fin={1104} />
          {f >= 22 ? <Recorte tex="tar0b" r={{ x: 1330, y: 860, w: 150, h: 50 }} /> : null}
          <Recorte tex="tar0c" r={{ x: 737, y: 755, w: 366, h: 48 }} style={{ opacity: fundido(f, 128, 5) }} />
          <Recorte tex="tar0c" r={{ x: 737, y: 809, w: 736, h: 48 }} style={{ opacity: fundido(f, 128, 5) }} />
          {f >= 128 ? <Recorte tex="tar0c" r={{ x: 1330, y: 860, w: 150, h: 50 }} /> : null}
          <Lavado r={{ x: 943, y: 641, w: 113, h: 32 }} desde={104} radio={16} />
          <Lavado r={{ x: 737, y: 687, w: 52, h: 32 }} desde={112} radio={16} />
          <Lavado r={{ x: 737, y: 813, w: 734, h: 40 }} desde={138} radio={8} />
        </div>
      </Pagina>
      <Cursor
        cam={cam}
       
        entra={6}
        sale={190}
        clics={[20, 104, 126, 178]}
        ruta={[
          { f: 6, x: 1560, y: 700 },
          { f: 18, x: 900, y: 540 },
          { f: 90, x: 900, y: 540 },
          { f: 100, x: 763, y: 703 },
          { f: 108, x: 763, y: 703 },
          { f: 122, x: 917, y: 779 },
          { f: 158, x: 917, y: 779 },
          { f: 172, x: 1408, y: 885 },
        ]}
      />
      <Leyenda texto={useEn() ? 'Schedule what repeats' : 'Programa lo que se repite'} />
    </Escenario>
  );
};

// =====================================================================================
// 7 · Bandeja — lo que tú apruebas: foco en un mensaje, «Aprobar» y el aviso para deshacer
// =====================================================================================
export const DUR_BANDEJA = 205;
const ROSA: Rect = { x: 720, y: 409, w: 768, h: 165 };
// la captura tiene el aviso centrado en la ventana (x = 960); el contenido está centrado en x = 1104
const TOSTADA_DX = 1104 - 960;
const CAM_BANDEJA: Clave[] = [
  { f: 0, cx: 1104, cy: 505, z: 1.35 },
  { f: 20, cx: 1104, cy: 505, z: 1.37, ease: lineal },
  { f: 60, cx: 1104, cy: 491, z: 1.9 },
  { f: 118, cx: 1104, cy: 495, z: 1.92, ease: lineal },
  { f: 156, cx: 1104, cy: 860, z: 1.45 },
  { f: 205, cx: 1104, cy: 866, z: 1.5, ease: lineal },
];
export const Bandeja: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_BANDEJA, f);
  const foco = rampa(f, 26, 18) * (1 - rampa(f, 122, 14));
  // en inglés la captura es nueva y el aviso ya sale centrado en el contenido; «Approved · Undo» es más angosto
  const en = useEn();
  return (
    <Escenario semilla={25}>
      <Pagina cam={cam}>
        <Textura tex="band0" />
        <Textura tex="band3" opacity={fundido(f, 122, 7)} />
        {/* «Aprobado · Deshacer» centrado en el contenido, como queda en el panel (antes salía centrado en toda la ventana) */}
        {en ? null : (
          <>
            <Parche r={{ x: 852, y: 1004, w: 216, h: 84 }} color={C.lienzo} style={{ opacity: fundido(f, 122, 7) }} />
            <Recorte tex="band3" r={{ x: 861, y: 1013, w: 198, h: 66 }} style={{ opacity: fundido(f, 122, 7), transform: `translateX(${TOSTADA_DX}px)` }} />
          </>
        )}
        <Foco hueco={ROSA} opacidad={foco} />
        <Aro r={en ? { x: 1034, y: 1016, w: 140, h: 38 } : { x: 875 + TOSTADA_DX, y: 1016, w: 170, h: 38 }} desde={160} radio={12} />
      </Pagina>
      <Cursor
        cam={cam}
       
        entra={56}
        sale={176}
        clics={[118]}
        ruta={[
          { f: 56, x: 1560, y: 720 },
          { f: 84, x: 1446, y: 543 },
          { f: 128, x: 1446, y: 543 },
          { f: 160, x: en ? 1146 : 999 + TOSTADA_DX, y: 1045 },
        ]}
      />
      <Leyenda texto={en ? 'You decide what to approve' : 'Tú decides qué aprobar'} />
    </Escenario>
  );
};

// =====================================================================================
// 8 · Avisos — te escribe por WhatsApp lo importante, a lo largo de los días (Miércoles,
//     Ayer, Hoy). Los textos son los avisos reales de Atendel (los «corto» de cada aviso,
//     src/lib/notificar.ts) con los datos del negocio de ejemplo; cada uno llega cuando la voz
//     lo nombra, con «escribiendo…» arriba, la hora del teléfono al día y una vibración suave.
// =====================================================================================
export const DUR_AVISOS = 350;
type Aviso = { lineas: string[]; hora: string; boton: boolean };
type ItemAv = { s: number; fecha?: string; aviso?: Aviso };
const ITEMS_AV: ItemAv[] = [
  { s: 50, fecha: 'Miércoles' },
  // el mensaje de cuando conectas tu WhatsApp para avisos
  { s: 60, aviso: { lineas: ['Listo: aquí te llegarán los', 'avisos de Atendel de lo', 'importante. Para dejar de', 'recibirlos, responde PARAR.'], hora: '09:00', boton: false } },
  { s: 116, aviso: { lineas: ['Se agendó una cita nueva para', 'el jue 10 de dic, 11:00.'], hora: '10:02', boton: true } },
  { s: 140, fecha: 'Ayer' },
  { s: 148, aviso: { lineas: ['Entró un pago en tus apps.'], hora: '11:15', boton: true } },
  { s: 172, aviso: { lineas: ['Te dejaron una reseña mala.'], hora: '18:40', boton: true } },
  { s: 196, fecha: 'Hoy' },
  { s: 204, aviso: { lineas: ['Necesito tu aprobación para:', 'cambiar la cita de Carla Díaz', 'a las 17:00.'], hora: '09:05', boton: true } },
  { s: 283, aviso: { lineas: ['Hice tu rutina «Noticias de mi', 'sector». Está en tu Bandeja.'], hora: '10:00', boton: true } },
];
// en inglés: los mismos avisos, cada uno cuando la voz en inglés lo nombra, con hora de 12 horas
export const DUR_AVISOS_EN = 300;
const ITEMS_AV_EN: ItemAv[] = [
  { s: 50, fecha: 'Wednesday' },
  { s: 60, aviso: { lineas: ["Done: Atendel's important", 'alerts will reach you here.', 'To stop receiving them,', 'reply STOP.'], hora: '9:00 AM', boton: false } },
  { s: 104, aviso: { lineas: ['A new appointment was booked', 'for Thu, Dec 10 at 11:00 AM.'], hora: '10:02 AM', boton: true } },
  { s: 118, fecha: 'Yesterday' },
  { s: 128, aviso: { lineas: ['New payment in your apps.'], hora: '11:15 AM', boton: true } },
  { s: 148, aviso: { lineas: ['You got a bad review.'], hora: '6:40 PM', boton: true } },
  { s: 158, fecha: 'Today' },
  { s: 168, aviso: { lineas: ['I need your approval to', "move Carla Díaz's appointment", 'to 5:00 PM.'], hora: '9:05 AM', boton: true } },
  { s: 228, aviso: { lineas: ['I ran your routine “Industry', 'news.” It’s in your Inbox.'], hora: '10:00 AM', boton: true } },
];
export const POPS_AVISOS = { es: ITEMS_AV.filter((it) => it.aviso).map((it) => it.s), en: ITEMS_AV_EN.filter((it) => it.aviso).map((it) => it.s) };
const LINEA_AV = 29;
const altoAviso = (a: Aviso) => 10 + LINEA_AV * a.lineas.length + 22 + (a.boton ? 49 : 6);
const ALTO_FECHA = 40;
const altoItem = (it: ItemAv) => (it.aviso ? altoAviso(it.aviso) : ALTO_FECHA);
const HUECO_AV = 12;
// el teléfono y su pantalla (coordenadas de la pantalla del teléfono)
const TEL = { x: 1150, y: 70, w: 500, h: 940 };
const PANT = { w: TEL.w - 24, h: TEL.h - 24 };
const CHAT_ARRIBA = 136;
const CHAT_ABAJO = PANT.h - 84;
const INICIO_AV = 16;
const ESCRIBE = 24; // cuadros de «escribiendo…» antes de cada aviso
const entraItem = (it: ItemAv, f: number) => Easing.out(Easing.cubic)(Math.min(1, Math.max(0, (f - it.s) / 12)));
const recorridoAvisos = (f: number, items: ItemAv[]) => {
  const alto = items.reduce((t, it) => t + (altoItem(it) + HUECO_AV) * entraItem(it, f), 0) - HUECO_AV;
  const sobra = INICIO_AV + alto - (CHAT_ABAJO - CHAT_ARRIBA - 16);
  const k = 24;
  return k * Math.log(1 + Math.exp(sobra / k));
};
const TEMAS_AV = [
  { t: 'Citas nuevas', f: 116 },
  { t: 'Pagos', f: 148 },
  { t: 'Reseñas', f: 172 },
  { t: 'Lo que espera tu aprobación', f: 204 },
  { t: 'Noticias de tu sector', f: 283 },
];
const TEMAS_AV_EN = [
  { t: 'New appointments', f: 104 },
  { t: 'Payments', f: 128 },
  { t: 'Reviews', f: 148 },
  { t: 'What needs your approval', f: 168 },
  { t: 'News from your industry', f: 228 },
];
const gris = (v: number) => {
  const c = Math.round(Math.max(0, Math.min(255, v)));
  return `rgb(${c},${c},${c})`;
};

const MensajeWa: React.FC<{ a: Aviso; abrir: string; style?: React.CSSProperties }> = ({ a, abrir, style }) => (
  <div
    style={{
      position: 'absolute',
      left: 16,
      width: 384,
      borderRadius: '4px 14px 14px 14px',
      background: '#202c33',
      boxShadow: '0 1px 1px rgba(0,0,0,0.25)',
      fontFamily: SANS,
      color: '#e9edef',
      overflow: 'hidden',
      ...style,
    }}
  >
    <div style={{ padding: '10px 14px 0', fontSize: 21, lineHeight: `${LINEA_AV}px`, letterSpacing: '-0.005em' }}>
      {a.lineas.map((l, i) => (
        <div key={i} style={{ whiteSpace: 'nowrap' }}>
          {l}
        </div>
      ))}
      <div style={{ height: 22, textAlign: 'right', fontSize: 15, lineHeight: '22px', color: '#8696a0' }}>{a.hora}</div>
    </div>
    {a.boton ? (
      <div style={{ height: 48, borderTop: '1px solid #2f3b43', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: '#53bdeb', fontSize: 21, fontWeight: 500 }}>
        <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#53bdeb" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
        </svg>
        {abrir}
      </div>
    ) : (
      <div style={{ height: 6 }} />
    )}
  </div>
);

export const Avisos: React.FC = () => {
  const f = useCurrentFrame();
  const tel = spring({ frame: f - 6, fps: 30, config: { damping: 16, stiffness: 110 } });
  const en = useEn();
  const items = en ? ITEMS_AV_EN : ITEMS_AV;
  const temas = en ? TEMAS_AV_EN : TEMAS_AV;
  const desplazado = recorridoAvisos(f, items);
  // «escribiendo…» un momento antes de cada aviso
  const escribe = items.reduce((m, it) => (it.aviso ? Math.max(m, rampa(f, it.s - ESCRIBE, 5, lineal) * (1 - rampa(f, it.s - 3, 4, lineal))) : m), 0);
  // la hora del teléfono: la del último aviso que llegó (en inglés, sin AM/PM, como en el iPhone)
  const ultimo = [...items].reverse().find((it) => it.aviso && f >= it.s);
  const reloj = ultimo?.aviso?.hora.replace(/ [AP]M$/, '') ?? (en ? '8:58' : '08:58');
  // vibra tantito cuando llega un aviso
  const vibra = items.reduce((v, it) => (it.aviso && f >= it.s && f < it.s + 9 ? Math.sin((f - it.s) * 2.6) * 2.4 * (1 - (f - it.s) / 9) : v), 0);
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos semilla={29} opacidad={0.7} />
      {/* a la izquierda: qué te avisa (se enciende lo que la voz va nombrando) */}
      <div style={{ position: 'absolute', left: 170, top: 300 }}>
        <Palabras texto={en ? 'Alerts you on WhatsApp' : 'Te avisa por WhatsApp'} desde={38} gap={4} dur={22} style={{ fontFamily: SANS, fontWeight: 400, fontSize: 84, letterSpacing: '-0.045em', color: '#f5f5f5', lineHeight: 1.1 }} />
        <div style={{ marginTop: 44, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {temas.map((tema, i) => {
            const aparece = rampa(f, 60 + i * 5, 18);
            const prende = rampa(f, tema.f - 2, 10);
            const siguiente = temas[i + 1];
            const baja = siguiente ? rampa(f, siguiente.f - 2, 10) : 0;
            return (
              <div
                key={tema.t}
                style={{
                  fontFamily: SANS,
                  fontSize: 42,
                  letterSpacing: '-0.025em',
                  lineHeight: 1.15,
                  color: gris(64 + (245 - 64) * prende - (245 - 140) * baja),
                  opacity: aparece,
                  transform: `translateY(${(1 - aparece) * 12}px)`,
                }}
              >
                {tema.t}
              </div>
            );
          })}
        </div>
      </div>
      {/* el teléfono con el chat de avisos de Atendel */}
      <div
        style={{
          position: 'absolute',
          left: TEL.x,
          top: TEL.y,
          width: TEL.w,
          height: TEL.h,
          borderRadius: 72,
          background: '#0a0a0a',
          boxShadow: '0 0 0 2px #2c2c2c, 0 40px 120px rgba(0,0,0,0.6)',
          opacity: Math.min(1, tel * 1.3),
          transform: `translateY(${(1 - Math.min(1, tel)) * 70}px) translateX(${vibra}px)`,
        }}
      >
        <div style={{ position: 'absolute', left: 12, top: 12, width: PANT.w, height: PANT.h, borderRadius: 60, overflow: 'hidden', background: '#0b141a' }}>
          {/* barra de estado */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56, background: '#1f2c34' }}>
            <div style={{ position: 'absolute', left: 46, top: 17, fontFamily: SANS, fontSize: 21, fontWeight: 600, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{reloj}</div>
            <div style={{ position: 'absolute', left: PANT.w / 2 - 60, top: 12, width: 120, height: 32, borderRadius: 16, background: '#000' }} />
            <svg style={{ position: 'absolute', right: 40, top: 20 }} width={66} height={18} viewBox="0 0 66 18">
              {[0, 1, 2, 3].map((i) => (
                <rect key={i} x={i * 6} y={12 - i * 3.5} width={4} height={5 + i * 3.5} rx={1} fill="#fff" />
              ))}
              <rect x={32} y={2} width={28} height={14} rx={4} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.5} />
              <rect x={35} y={5} width={19} height={8} rx={2} fill="#fff" />
              <rect x={61.5} y={6.5} width={2.5} height={5} rx={1} fill="#fff" fillOpacity={0.6} />
            </svg>
          </div>
          {/* encabezado del chat: «escribiendo…» cuando viene un aviso */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 56, height: 80, background: '#1f2c34', display: 'flex', alignItems: 'center', gap: 14, padding: '0 18px' }}>
            <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#e9edef" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <div style={{ width: 50, height: 50, borderRadius: 25, background: '#0f0f0f', display: 'grid', placeItems: 'center', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
              <Marca tam={30} />
            </div>
            <div style={{ position: 'relative', height: 50, flex: 1 }}>
              <div style={{ position: 'absolute', left: 0, top: 12 - 11 * escribe, fontFamily: SANS, fontSize: 24, fontWeight: 500, color: '#e9edef', letterSpacing: '-0.01em' }}>Atendel</div>
              <div style={{ position: 'absolute', left: 0, top: 30, fontFamily: SANS, fontSize: 17, color: '#00a884', opacity: escribe }}>{en ? 'typing…' : 'escribiendo…'}</div>
            </div>
          </div>
          {/* la conversación, con la fecha de cada día */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: CHAT_ARRIBA, height: CHAT_ABAJO - CHAT_ARRIBA, overflow: 'hidden' }}>
            {items.map((it, i) => {
              const e = entraItem(it, f);
              if (e <= 0) return null;
              const antes = items.slice(0, i).reduce((t, q) => t + (altoItem(q) + HUECO_AV) * entraItem(q, f), 0);
              const y = INICIO_AV + antes - desplazado;
              if (y + altoItem(it) < -20 || y > CHAT_ABAJO - CHAT_ARRIBA + 20) return null;
              if (it.fecha) {
                return (
                  <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: y, height: ALTO_FECHA, display: 'flex', justifyContent: 'center', alignItems: 'center', opacity: e }}>
                    <div style={{ padding: '6px 14px', borderRadius: 9, background: '#182229', fontFamily: SANS, fontSize: 17, color: '#8696a0', transform: `scale(${0.9 + 0.1 * e})` }}>{it.fecha}</div>
                  </div>
                );
              }
              const k = spring({ frame: f - it.s, fps: 30, config: { damping: 15, stiffness: 170 } });
              return <MensajeWa key={i} a={it.aviso!} abrir={en ? 'Open Atendel' : 'Abrir Atendel'} style={{ top: y + (1 - Math.min(1, k)) * 22, opacity: e, transform: `scale(${0.93 + 0.07 * Math.min(1.02, k)})`, transformOrigin: '0 0' }} />;
            })}
          </div>
          {/* para escribir (como en cualquier chat) */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: CHAT_ABAJO, bottom: 0, background: '#0b141a', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px 10px' }}>
            <div style={{ flex: 1, height: 54, borderRadius: 27, background: '#1f2c34', display: 'flex', alignItems: 'center', padding: '0 20px', fontFamily: SANS, fontSize: 21, color: '#8696a0' }}>{en ? 'Message' : 'Mensaje'}</div>
            <div style={{ width: 54, height: 54, borderRadius: 27, background: '#00a884', display: 'grid', placeItems: 'center' }}>
              <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#0b141a" strokeWidth={2.2} strokeLinecap="round">
                <rect x={9} y={3} width={6} height={11} rx={3} fill="#0b141a" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// =====================================================================================
// 9 · Cierre — el equipo y la marca
// =====================================================================================
export const DUR_CIERRE = 240;
export const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const marca = spring({ frame: f - 14, fps: 30, config: { damping: 14, stiffness: 90 } });
  const alNegro = rampa(f, 222, 18, Easing.inOut(Easing.quad));
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos semilla={3} opacidad={rampa(f, 0, 30) * 0.8} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - alNegro }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: -30 }}>
          <div style={{ display: 'flex', gap: 26, marginBottom: 34 }}>
            {EQUIPO.map((a, i) => {
              const k = spring({ frame: f - (4 + i * 5), fps: 30, config: { damping: 14, stiffness: 140 } });
              return <Img key={a.id} src={staticFile(`tex/personaje-${a.id}.png`)} style={{ width: 92, height: 97, opacity: Math.min(1, k * 1.3), transform: `translateY(${(1 - Math.min(1, k)) * 24 + Math.sin((f + i * 20) / 26) * 3}px)` }} />;
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, opacity: Math.min(1, marca * 1.2), transform: `scale(${0.86 + 0.14 * marca})`, filter: marca < 0.98 ? `blur(${(1 - marca) * 10}px)` : undefined }}>
            <Marca tam={100} />
            <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 136, letterSpacing: '-0.045em', color: '#f5f5f5', lineHeight: 1 }}>Atendel</span>
          </div>
          <Palabras texto={useEn() ? 'The assistant for your business' : 'El asistente de tu negocio'} desde={47} gap={4} dur={20} dy={0.4} blur={9} centrado style={{ marginTop: 34, fontFamily: SANS, fontSize: 46, letterSpacing: '-0.02em', color: C.texto2 }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};


// =====================================================================================
// Fotos (solo en la versión con fotos): una toma quieta con un acercamiento lento, un poco
// más oscura para que case con el resto, y una viñeta suave. Fotos de Higgsfield, sin caras.
// =====================================================================================
export const DUR_FOTO = 95;
export const DUR_FOTO_INICIO = 105;
export const Foto: React.FC<{ src: string; dur: number; origen?: string; aparece?: boolean }> = ({ src, dur, origen = '50% 50%', aparece }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, dur], [0, 1], CL);
  const z = 1.03 + 0.09 * t;
  return (
    <AbsoluteFill style={{ background: C.negro, overflow: 'hidden', opacity: aparece ? rampa(f, 0, 26, Easing.inOut(Easing.quad)) : 1 }}>
      <Img src={staticFile(src)} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, objectFit: 'cover', transformOrigin: origen, transform: `scale(${z})`, filter: 'brightness(0.8) saturate(0.92)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 75% 70% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)' }} />
    </AbsoluteFill>
  );
};

// =====================================================================================
// WhatsApp — responde tus WhatsApp por ti: el WhatsApp del negocio de ejemplo, de noche;
// Sofía Ramírez pregunta y Aura le contesta al momento con los horarios y precios del perfil
// (src/lib/demo-negocio.ts). La cita no se da por hecha: le dice que se la confirma, como
// hace de verdad (src/lib/whatsapp/responder.ts). Preguntas, precios y citas: los hace sola de entrada.
// =====================================================================================
export const DUR_WHATSAPP = 300;
type MsjWa = { yo: boolean; lineas: string[]; hora: string; s: number };
const CONVERSACION: MsjWa[] = [
  { yo: false, lineas: ['Hola, ¿a qué hora abren mañana?', '¿Y cuánto cuesta el servicio básico?'], hora: '21:48', s: 30 },
  { yo: true, lineas: ['¡Hola, Sofía! Mañana abrimos de', '10:00 a 19:00 y el servicio básico', 'cuesta $350. ¿Te aparto un lugar?'], hora: '21:48', s: 88 },
  { yo: false, lineas: ['Sí, a las 4 porfa'], hora: '21:49', s: 146 },
  { yo: true, lineas: ['Va. Te confirmo tu cita de', 'mañana a las 4:00 en un momento.'], hora: '21:49', s: 178 },
];
const TEMAS_WA = [
  { t: 'Al momento', f: 136 },
  { t: 'A cualquier hora', f: 164 },
  { t: 'Con tus horarios y precios', f: 209 },
];
// en inglés: la misma plática (mismos tiempos); las palabras de la izquierda, cuando la voz en inglés las dice
const CONVERSACION_EN: MsjWa[] = [
  { yo: false, lineas: ['Hi! What time do you open', 'tomorrow? And how much is the', 'basic service?'], hora: '9:48 PM', s: 30 },
  { yo: true, lineas: ["Hi Sofía! Tomorrow we're open", 'from 10 AM to 7 PM, and the', 'basic service is $35. Want me', 'to save you a spot?'], hora: '9:48 PM', s: 88 },
  { yo: false, lineas: ['Yes, at 4 please'], hora: '9:49 PM', s: 146 },
  { yo: true, lineas: ["Sure! I'll confirm your", 'appointment for tomorrow at', '4:00 PM in just a moment.'], hora: '9:49 PM', s: 178 },
];
const TEMAS_WA_EN = [
  { t: 'Instantly', f: 125 },
  { t: 'Any time of day', f: 148 },
  { t: 'With your hours and prices', f: 186 },
];
const altoMsj = (m: MsjWa) => 10 + 29 * m.lineas.length + 22 + 6 + (m.yo ? 28 : 0);

const Palomitas: React.FC = () => (
  <svg width={20} height={13} viewBox="0 0 20 13" fill="none" stroke="#53bdeb" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 4 }}>
    <path d="M1 7l3.5 3.5L11 3M8 10.5L14.5 4M11.5 10.5L18 4" />
  </svg>
);

export const Whatsapp: React.FC = () => {
  const f = useCurrentFrame();
  const tel = spring({ frame: f - 6, fps: 30, config: { damping: 16, stiffness: 110 } });
  const en = useEn();
  const conversacion = en ? CONVERSACION_EN : CONVERSACION;
  let y = 62;
  const tops = conversacion.map((m) => {
    const t = y;
    y += altoMsj(m) + 12;
    return t;
  });
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos semilla={33} opacidad={0.7} />
      {/* a la izquierda: lo que hace (se enciende con la voz) */}
      <div style={{ position: 'absolute', left: 170, top: 250, width: 900 }}>
        <Img src={staticFile('tex/personaje-aura.png')} style={{ width: 96, height: 101, opacity: rampa(f, 10, 18), transform: `translateY(${(1 - rampa(f, 10, 18)) * 16}px)` }} />
        <Palabras texto={en ? 'Answers your WhatsApp for you' : 'Responde tus WhatsApp por ti'} desde={18} gap={4} dur={22} style={{ marginTop: 20, fontFamily: SANS, fontWeight: 400, fontSize: 84, letterSpacing: '-0.045em', color: '#f5f5f5', lineHeight: 1.05 }} />
        <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {(en ? TEMAS_WA_EN : TEMAS_WA).map((tema, i) => {
            const aparece = rampa(f, 70 + i * 5, 18);
            const prende = rampa(f, tema.f - 2, 10);
            return (
              <div key={tema.t} style={{ fontFamily: SANS, fontSize: 42, letterSpacing: '-0.025em', lineHeight: 1.15, color: gris(64 + (245 - 64) * prende), opacity: aparece, transform: `translateY(${(1 - aparece) * 12}px)` }}>
                {tema.t}
              </div>
            );
          })}
        </div>
      </div>
      {/* el teléfono: el WhatsApp del negocio */}
      <div style={{ position: 'absolute', left: TEL.x, top: TEL.y, width: TEL.w, height: TEL.h, borderRadius: 72, background: '#0a0a0a', boxShadow: '0 0 0 2px #2c2c2c, 0 40px 120px rgba(0,0,0,0.6)', opacity: Math.min(1, tel * 1.3), transform: `translateY(${(1 - Math.min(1, tel)) * 70}px)` }}>
        <div style={{ position: 'absolute', left: 12, top: 12, width: PANT.w, height: PANT.h, borderRadius: 60, overflow: 'hidden', background: '#0b141a' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56, background: '#1f2c34' }}>
            <div style={{ position: 'absolute', left: 46, top: 17, fontFamily: SANS, fontSize: 21, fontWeight: 600, color: '#fff' }}>{en ? (f < 146 ? '9:48' : '9:49') : f < 146 ? '21:48' : '21:49'}</div>
            <div style={{ position: 'absolute', left: PANT.w / 2 - 60, top: 12, width: 120, height: 32, borderRadius: 16, background: '#000' }} />
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 56, height: 80, background: '#1f2c34', display: 'flex', alignItems: 'center', gap: 14, padding: '0 18px' }}>
            <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#e9edef" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <div style={{ width: 50, height: 50, borderRadius: 25, background: '#6b7c85', display: 'grid', placeItems: 'center', fontFamily: SANS, fontSize: 20, fontWeight: 600, color: '#fff' }}>SR</div>
            <div>
              <div style={{ fontFamily: SANS, fontSize: 24, fontWeight: 500, color: '#e9edef', letterSpacing: '-0.01em' }}>Sofía Ramírez</div>
              <div style={{ fontFamily: SANS, fontSize: 17, color: '#8696a0' }}>{en ? 'online' : 'en línea'}</div>
            </div>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: CHAT_ARRIBA, height: CHAT_ABAJO - CHAT_ARRIBA, overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 16, display: 'flex', justifyContent: 'center' }}>
              <div style={{ padding: '6px 14px', borderRadius: 9, background: '#182229', fontFamily: SANS, fontSize: 17, color: '#8696a0' }}>{en ? 'Today' : 'Hoy'}</div>
            </div>
            {conversacion.map((m, i) => {
              if (f < m.s) return null;
              const k = spring({ frame: f - m.s, fps: 30, config: { damping: 15, stiffness: 170 } });
              const e = Math.min(1, k);
              return (
                <div key={i} style={{ position: 'absolute', top: tops[i] + (1 - e) * 20, ...(m.yo ? { right: 16 } : { left: 16 }), display: 'flex', flexDirection: 'column', alignItems: m.yo ? 'flex-end' : 'flex-start', opacity: Math.min(1, k * 1.3) }}>
                  <div style={{ borderRadius: m.yo ? '14px 4px 14px 14px' : '4px 14px 14px 14px', background: m.yo ? '#005c4b' : '#202c33', padding: '10px 14px 6px', fontFamily: SANS, fontSize: 21, lineHeight: '29px', color: '#e9edef', boxShadow: '0 1px 1px rgba(0,0,0,0.25)' }}>
                    {m.lineas.map((l, j) => (
                      <div key={j} style={{ whiteSpace: 'nowrap' }}>
                        {l}
                      </div>
                    ))}
                    <div style={{ height: 22, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', fontSize: 15, color: m.yo ? '#8fb8ad' : '#8696a0' }}>
                      {m.hora}
                      {m.yo ? <Palomitas /> : null}
                    </div>
                  </div>
                  {/* quién contestó (para que se vea que no fuiste tú) */}
                  {m.yo ? (
                    <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, fontFamily: SANS, fontSize: 15, color: C.agentes[0], opacity: rampa(f, m.s + 8, 10) }}>
                      <Img src={staticFile('tex/personaje-aura.png')} style={{ width: 18, height: 19 }} />
                      {en ? 'Replied by Aura · Atendel' : 'Respondió Aura · Atendel'}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: CHAT_ABAJO, bottom: 0, background: '#0b141a', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px 10px' }}>
            <div style={{ flex: 1, height: 54, borderRadius: 27, background: '#1f2c34', display: 'flex', alignItems: 'center', padding: '0 20px', fontFamily: SANS, fontSize: 21, color: '#8696a0' }}>{en ? 'Message' : 'Mensaje'}</div>
            <div style={{ width: 54, height: 54, borderRadius: 27, background: '#00a884' }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
