// «Atendel, el asistente de tu negocio» (versión simple). Los tiempos (cuadros a 30 fps) están
// medidos sobre la voz; las dos primeras frases, palabra por palabra (ElevenLabs con tiempos).
// Reglas de diseño (frontend-design + lecciones del dueño): sin etiquetas en mayúsculas, un solo
// momento protagonista por escena, pantallas reales dentro de una ventana y el título debajo.
import React from 'react';
import { AbsoluteFill, Easing, Img, spring, staticFile, useCurrentFrame } from 'remotion';
import L from '../layout.json';
import {
  C,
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
} from '../piezas/base';

export const VOZ = 15;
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
const RUEDA = ['consultorio', 'estética', 'spa', 'veterinaria', 'negocio'];
// cada cambio empieza 4 cuadros antes de que la voz diga la palabra (tiempos de ElevenLabs)
const CAMBIOS = [97, 131, 161, 203];
const VENTANA_CAMBIO = 16;
const salidaQuint = Easing.out(Easing.poly(5));
const salidaBack = Easing.out(Easing.back(1.6));
const mezclaRueda = (u: number) => 0.7 * salidaQuint(u) + 0.3 * salidaBack(u);
const FILA = 136;

export const Apertura: React.FC = () => {
  const f = useCurrentFrame();
  const p = CAMBIOS.reduce((t, c) => t + mezclaRueda(Math.min(1, Math.max(0, (f - c) / VENTANA_CAMBIO))), 0);
  const marca = spring({ frame: f - 6, fps: 30, config: { damping: 13, stiffness: 140 } });
  const rueda = rampa(f, 62, 16);
  const texto: React.CSSProperties = { fontFamily: SANS, fontWeight: 400, fontSize: 124, letterSpacing: '-0.045em', lineHeight: `${FILA}px` };
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos opacidad={rampa(f, 0, 30)} />
      <div style={{ position: 'absolute', left: 160, top: 340 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: Math.min(1, marca * 1.3), transform: `translateY(${(1 - Math.min(1, marca)) * 10}px)` }}>
          <Marca tam={34} />
          <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '-0.02em', color: C.texto }}>Atendel</span>
        </div>
        <Palabras texto="El asistente de tu" desde={30} gap={5} dur={24} style={{ ...texto, marginTop: 34, color: '#f5f5f5' }} />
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
            {RUEDA.map((w, i) => {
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
const ANCHO_COL = 360;
const HUECO_COL = 40;

export const Equipo: React.FC = () => {
  const f = useCurrentFrame();
  const x0 = (1920 - (EQUIPO.length * ANCHO_COL + (EQUIPO.length - 1) * HUECO_COL)) / 2;
  return (
    <AbsoluteFill style={{ background: C.negro }}>
      <Fragmentos semilla={9} opacidad={0.7} />
      {EQUIPO.map((a, i) => {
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
// 2 · Pídele lo que necesites — el cursor escribe y la respuesta aparece por partes
// =====================================================================================
export const DUR_CHAT = 250;
const CAM_CHAT: Clave[] = [
  { f: 0, cx: 1104, cy: 515, z: 1.75 },
  { f: 94, cx: 1104, cy: 517, z: 1.82, ease: lineal },
  { f: 100, cx: 1104, cy: 517, z: 1.82, ease: lineal },
  { f: 136, cx: 1110, cy: 350, z: 1.45 },
  { f: 250, cx: 1110, cy: 356, z: 1.48, ease: lineal },
];
const R_CHAT: Rect[] = [
  { x: 1120, y: 74, w: 360, h: 56 },
  { x: 726, y: 148, w: 756, h: 94 },
  { x: 726, y: 244, w: 756, h: 94 },
  { x: 726, y: 346, w: 756, h: 216 },
];
export const Chat: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_CHAT, f);
  const t = L.chat0.tipeo;
  return (
    <Escenario>
      <Pagina cam={cam}>
        {f >= 100 ? (
          <>
            <Textura tex="chat1" />
            <Revela tex="chat1" partes={R_CHAT.map((r, i) => ({ r, f: [102, 112, 128, 146][i] }))} />
          </>
        ) : null}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - fundido(f, 100, 10) }}>
          <Textura tex="chat0" />
          <Tecleo tex="chat0b" caja={{ x: 768, y: 500, w: 672, h: 46 }} x0={t.x0} ws={t.ws} linea={{ x: 0, y: 509, w: 0, h: 28 }} fondo={C.caja} desde={26} hasta={86} fin={1392} />
        </div>
      </Pagina>
      <Cursor
        cam={cam}
       
        entra={6}
        sale={104}
        clics={[22, 94]}
        ruta={[
          { f: 6, x: 1330, y: 640 },
          { f: 20, x: 990, y: 523 },
          { f: 84, x: 990, y: 523 },
          { f: 92, x: 1416, y: 523 },
        ]}
      />
      <Leyenda texto="Pídele lo que necesites" />
    </Escenario>
  );
};

// =====================================================================================
// 3 · Las apps que ya usas — el directorio real de Apps: baja hasta «Documentos y hojas»,
//     se abre para ver cuántas hay y termina en Google Sheets y Excel (con el «+»).
// =====================================================================================
export const DUR_APPS = 474;
const FILAS_APPS = L.apps.filas as Record<string, Rect>;
const SHEETS = FILAS_APPS['Google Sheets'];
const EXCEL = FILAS_APPS['Excel'];
const CAM_APPS: Clave[] = [
  { f: 0, cx: 1104, cy: 470, z: 1.45 },
  { f: 86, cx: 1104, cy: 486, z: 1.48, ease: lineal },
  { f: 200, cx: 1104, cy: 1600, z: 1.5 },
  { f: 232, cx: 1104, cy: 1610, z: 1.52, ease: lineal },
  { f: 268, cx: 1104, cy: 1720, z: 0.92 },
  { f: 280, cx: 1104, cy: 1724, z: 0.93, ease: lineal },
  { f: 312, cx: 1306, cy: 1590, z: 2.0 },
  { f: 338, cx: 1306, cy: 1592, z: 2.02, ease: lineal },
  { f: 368, cx: 1306, cy: 1645, z: 1.9 },
  { f: 474, cx: 1306, cy: 1648, z: 1.94, ease: lineal },
];
export const Apps: React.FC = () => {
  const f = useCurrentFrame();
  const cam = camara(CAM_APPS, f);
  const hover = L.apps.hover;
  const sobre = fundido(f, 306, 6) * (1 - fundido(f, 360, 10));
  return (
    <Escenario semilla={13}>
      <Pagina cam={cam}>
        <Textura tex="apps" alto={L.apps.pageH} />
        {/* con el mouse encima: el renglón de Google Sheets se ilumina y sale el «+» */}
        {sobre > 0 ? (
          <div style={{ position: 'absolute', left: SHEETS.x, top: SHEETS.y, width: SHEETS.w, height: SHEETS.h, overflow: 'hidden', opacity: sobre }}>
            <Img src={staticFile('tex/apps-sheets.png')} style={{ position: 'absolute', left: -hover.fila.x, top: -hover.fila.y, width: 1920, height: 1080, maxWidth: 'none' }} />
          </div>
        ) : null}
        <Lavado r={{ ...FILAS_APPS['Gmail'], h: 115 }} desde={100} radio={12} borde={false} />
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
          { f: 290, x: 1560, y: 1700 },
          { f: 312, x: 1468, y: 1586 },
        ]}
      />
      <Leyenda texto="Trabaja con las apps que ya usas" />
    </Escenario>
  );
};

// =====================================================================================
// 4 · Presentaciones — Mira la arma en PowerPoint; y si «Mensajes a tu equipo» está en
//     «Automático», se la manda a tu equipo por WhatsApp sin que hagas nada (el ajuste real).
// =====================================================================================
export const DUR_PRESENTA = 270;
const TARJETA_PPT: Rect = { x: 734, y: 202, w: 520, h: 173 };
const AUTE = L.aute;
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
      <Leyenda texto="Te arma presentaciones y se las manda a tu equipo" personaje="tex/personaje-mira.png" desde={4} />
    </AbsoluteFill>
  );
};

// =====================================================================================
// 5 · Rutinas — «cada lunes a las 8» se escribe, se guarda y queda en la lista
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
  const t = L.tar0.tipeo;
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
      <Leyenda texto="Programa lo que se repite" />
    </Escenario>
  );
};

// =====================================================================================
// 6 · Bandeja — lo que tú apruebas: foco en un mensaje, «Aprobar» y el aviso para deshacer
// =====================================================================================
export const DUR_BANDEJA = 205;
const ROSA: Rect = { x: 720, y: 409, w: 768, h: 165 };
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
  return (
    <Escenario semilla={25}>
      <Pagina cam={cam}>
        <Textura tex="band0" />
        <Textura tex="band3" opacity={fundido(f, 122, 7)} />
        <Foco hueco={ROSA} opacidad={foco} />
        <Aro r={{ x: 874, y: 1013, w: 172, h: 44 }} desde={160} radio={14} />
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
          { f: 160, x: 999, y: 1036 },
        ]}
      />
      <Leyenda texto="Tú decides qué aprobar" />
    </Escenario>
  );
};

// =====================================================================================
// 7 · Cierre — el equipo, la marca y «Empieza gratis»
// =====================================================================================
export const DUR_CIERRE = 270;
export const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const marca = spring({ frame: f - 14, fps: 30, config: { damping: 14, stiffness: 90 } });
  const boton = spring({ frame: f - 155, fps: 30, config: { damping: 12, stiffness: 170 } });
  const alNegro = rampa(f, 255, 15, Easing.inOut(Easing.quad));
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
          <Palabras texto="El asistente de tu negocio" desde={47} gap={4} dur={20} dy={0.4} blur={9} centrado style={{ marginTop: 34, fontFamily: SANS, fontSize: 46, letterSpacing: '-0.02em', color: C.texto2 }} />
          <div
            style={{
              marginTop: 52,
              padding: '22px 46px',
              borderRadius: 12,
              background: C.accion,
              color: '#ffffff',
              fontFamily: SANS,
              fontWeight: 500,
              fontSize: 34,
              letterSpacing: '-0.01em',
              opacity: f < 155 ? 0 : Math.min(1, boton * 1.4),
              transform: `scale(${0.8 + 0.2 * boton})`,
            }}
          >
            Empieza gratis
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

