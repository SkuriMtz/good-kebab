import type { IdAgente } from "./agentes";
import { AGENTE_POR_ID } from "./agentes";

/**
 * Los "Primeros pasos" del panel, con lo que de verdad ya hizo la persona.
 * Puro (sin red): lo usan el servidor (para contar los pendientes) y la
 * barra del panel (el círculo de avance).
 */
export type PasoPanel = { id: "equipo" | "plantilla" | "gmail" | "chat" | "grupo" | "negocio" | "app"; titulo: string; detalle: string; listo: boolean; href: string };

/** Con cuántos temas del perfil se da por hecho "Completa tu negocio". */
export const MIN_CAMPOS_PERFIL = 3;

const nombres = (ids: readonly IdAgente[]) => {
  const n = ids.map((id) => AGENTE_POR_ID[id].nombre);
  if (n.length < 2) return n.join("");
  const ultimo = n[n.length - 1];
  return `${n.slice(0, -1).join(", ")} ${/^[iIíÍ]/.test(ultimo) ? "e" : "y"} ${ultimo}`;
};

export function pasosPanel(d: {
  activos: readonly IdAgente[];
  conGmail: boolean;
  conConversaciones: boolean;
  conGrupo: boolean;
  conGrupos: boolean;
  /** Temas del perfil de Tu negocio con algo escrito. */
  camposPerfil?: number;
  /** ¿Hay alguna app conectada (sin error)? */
  conApp?: boolean;
  /** ¿Ya tiene alguna Regla? (con la plantilla de su giro o escrita a mano) */
  conReglas?: boolean;
}): PasoPanel[] {
  return [
    { id: "equipo", titulo: "Elige a tu equipo", detalle: nombres(d.activos), listo: d.activos.length > 0, href: "/panel/agentes" },
    { id: "plantilla", titulo: "Elige tu tipo de negocio", detalle: "Reglas y rutinas recomendadas para tu tipo de negocio.", listo: Boolean(d.conReglas), href: "/panel?vista=negocio&tab=reglas" },
    { id: "gmail", titulo: "Conecta tu Gmail", detalle: "Altair lo lee y, con tu aprobación, contesta por ti.", listo: d.conGmail, href: "/panel?vista=correo#gmail" },
    { id: "negocio", titulo: "Completa tu negocio", detalle: "Horarios, precios y políticas. O llénalo con tus chats de WhatsApp.", listo: (d.camposPerfil ?? 0) >= MIN_CAMPOS_PERFIL, href: "/panel?vista=negocio&tab=perfil" },
    { id: "app", titulo: "Conecta una app", detalle: "Tu correo, tu agenda o tus archivos. La quitas cuando quieras.", listo: Boolean(d.conApp), href: "/panel?vista=negocio&tab=apps" },
    { id: "chat", titulo: "Tu primera conversación", detalle: "Pídele algo a un agente.", listo: d.conConversaciones, href: "/panel?vista=chat" },
    ...(d.conGrupos ? [{ id: "grupo" as const, titulo: "Tu primer grupo", detalle: "Junta a dos agentes en un chat.", listo: d.conGrupo, href: "/panel?vista=chat" }] : []),
  ];
}
