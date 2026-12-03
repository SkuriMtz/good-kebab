import { filasEjemplo } from "@/components/dashboard/estadisticas-negocio/ejemplo";
import { AGENTE_POR_ID, type IdAgente } from "@/lib/agentes";
import { diaLocal, horaLocal, rangos, type Periodo } from "@/lib/estadisticas";
import { nombreRemitente } from "./remitente";

/**
 * Las filas de la Actividad (lo que pasó, en orden), sin pintar nada: las usan
 * la pantalla completa (Actividad.tsx) y el bloque ACTIVIDAD de Tu negocio ›
 * Cómo va. Sin "use client": la página del servidor las arma con sus datos.
 */

export type AppActividad = "whatsapp" | "correo" | "chat";
export const APPS_ACTIVIDAD: { id: AppActividad; nombre: string }[] = [
  { id: "whatsapp", nombre: "WhatsApp" },
  { id: "correo", nombre: "Correo" },
  { id: "chat", nombre: "Chat del panel" },
];
export const esAppActividad = (v: unknown): v is AppActividad => typeof v === "string" && APPS_ACTIVIDAD.some((a) => a.id === v);

export type FilaActividad = { id: string; cuando: string; agente?: IdAgente; app?: AppActividad; texto: string; detalle?: string; href?: string };

export type ConvActividad = { id: string; agente: string; titulo: string; actualizado_en: string };
export type ResumenActividad = { id: string; remitente: string | null; asunto: string | null; accion_sugerida: string | null; creado_en: string };

const ZONA = "America/Mexico_City";
const formatoHora = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ZONA });
const formatoFecha = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ZONA });

/** /panel: conversaciones con tu equipo y correos que leyó Altair, los más recientes primero. */
export function filasActividadReal({ conversaciones, resumenes, hora, dia, tope = 60 }: { conversaciones: ConvActividad[]; resumenes: ResumenActividad[]; hora?: number; dia?: string; tope?: number }): FilaActividad[] {
  return [
    ...conversaciones.map((c) => ({
      en: c.actualizado_en,
      f: { id: `c-${c.id}`, agente: c.agente as IdAgente, app: "chat" as const, texto: `Conversación con ${AGENTE_POR_ID[c.agente as IdAgente]?.nombre ?? "tu equipo"}`, detalle: c.titulo, href: `/panel?c=${encodeURIComponent(c.id)}` },
    })),
    ...resumenes.map((r) => {
      const quien = nombreRemitente(r.remitente);
      return { en: r.creado_en, f: { id: `r-${r.id}`, agente: "clara" as IdAgente, app: "correo" as const, texto: `Altair leyó un correo de ${quien}`, detalle: r.asunto || "(sin asunto)", href: `/panel?vista=correo&de=${encodeURIComponent(quien)}` } };
    }),
  ]
    .filter((x) => (hora === undefined || horaLocal(x.en) === hora) && (!dia || diaLocal(x.en) === dia))
    .sort((a, b) => b.en.localeCompare(a.en))
    .slice(0, tope)
    .map((x) => ({ ...x.f, cuando: formatoFecha.format(new Date(x.en)) }));
}

/**
 * /pruebalo: sale de las MISMAS filas que las cifras de ejemplo (filasEjemplo):
 * una hora o un día que se pica en Cómo va muestra aquí sus conversaciones y
 * correos. El total cuenta igual que el mapa de calor: cada mensaje de
 * WhatsApp y cada correo del periodo.
 */
export function actividadEjemplo({ hora, dia, periodo, ahora, tope = 60 }: { hora?: number; dia?: string; periodo: Periodo; ahora: number; tope?: number }): { filas: FilaActividad[]; total: number; mas: number } {
  const { hoy, whatsapp, correos } = filasEjemplo(new Date(ahora));
  const r = rangos(periodo, hoy).actual;
  const desde = dia ?? r.desde;
  const hasta = dia ?? r.hasta;
  const dentro = (iso: string) => {
    const d = diaLocal(iso);
    return d >= desde && d <= hasta && (hora === undefined || horaLocal(iso) === hora);
  };
  const msjs = whatsapp.filter((w) => dentro(w.creado_en));
  const mails = correos.filter((c) => dentro(c.creado_en));
  const porConv = new Map<string, { cliente: string; en: string; n: number; tema?: string; agente: IdAgente }>();
  for (const w of msjs) {
    const c = porConv.get(w.conversacion) ?? { cliente: w.cliente, en: w.creado_en, n: 0, tema: undefined, agente: w.agente };
    c.n += 1;
    if (w.creado_en < c.en) c.en = w.creado_en;
    if (w.tema) c.tema = w.tema;
    porConv.set(w.conversacion, c);
  }
  const todas = [
    ...[...porConv.entries()].map(([id, c]) => ({
      en: c.en,
      f: { id: `w-${id}`, agente: "lola" as IdAgente, app: "whatsapp" as const, texto: `Aura atendió a ${c.cliente} por WhatsApp`, detalle: `${c.tema ?? "Siguió la conversación"} · ${c.n} ${c.n === 1 ? "mensaje" : "mensajes"}`, href: `/pruebalo?vista=citas&de=${encodeURIComponent(c.cliente)}` },
    })),
    ...mails.map((c, i) => {
      const accion = c.accion_sugerida && !/^ninguna/i.test(c.accion_sugerida) ? c.accion_sugerida : null;
      return { en: c.creado_en, f: { id: `c-${i}-${c.creado_en}`, agente: "clara" as IdAgente, app: "correo" as const, texto: `Altair leyó un correo de ${c.remitente}`, detalle: accion ?? "Sin acción", href: `/pruebalo?vista=correo&de=${encodeURIComponent(c.remitente ?? "")}` } };
    }),
  ].sort((a, b) => b.en.localeCompare(a.en));
  const formato = dia || periodo === "hoy" ? formatoHora : formatoFecha;
  const filas = todas.slice(0, tope).map((x) => ({ ...x.f, cuando: formato.format(new Date(x.en)) }));
  return { filas, total: msjs.length + mails.length, mas: Math.max(0, todas.length - tope) };
}

/** «en los últimos 7 días», «esta semana»…, para el total de la Actividad. */
export const FRASE_ACTIVIDAD: Record<Periodo, string> = { hoy: " hoy", semana: " esta semana", mes: " este mes", "7d": " en los últimos 7 días", "30d": " en los últimos 30 días" };
