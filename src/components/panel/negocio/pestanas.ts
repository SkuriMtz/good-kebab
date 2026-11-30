/*
 * Las pestañas de Tu negocio. Aparte de TuNegocio.tsx (que es solo del
 * navegador) porque el servidor también las usa (src/app/panel/page.tsx).
 */

/** Cómo va · Perfil y documentos · Reglas (con los Procesos) · Memoria · Apps. */
export const PESTANAS_NEGOCIO = ["como-va", "perfil", "reglas", "memoria", "apps"] as const;
export type PestanaNegocio = (typeof PESTANAS_NEGOCIO)[number];
/** Las direcciones viejas siguen sirviendo: documentos va con el perfil, procesos con las reglas y estadísticas es «Cómo va». */
const ANTES: Record<string, PestanaNegocio> = { documentos: "perfil", procesos: "reglas", estadisticas: "como-va" };
export const pestanaDe = (v: string | null | undefined): PestanaNegocio =>
  ANTES[v ?? ""] ?? ((PESTANAS_NEGOCIO as readonly string[]).includes(v ?? "") ? (v as PestanaNegocio) : "como-va");
