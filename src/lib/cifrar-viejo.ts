import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COLUMNAS_CIFRADAS, SIN_CIFRAR, columnaDueno, esColumnaJson, seCifra } from "./cifrado-datos";

/**
 * CIFRAR LO QUE YA ESTABA GUARDADO (27 dic, fase 2 del cifrado)
 *
 * Lo nuevo entra cifrado solo (cifrado-datos.ts). Esto pasa al formato de hoy ("d2.…", amarrado a su
 * dueño) lo que se guardó antes: busca en cada tabla las filas con algo en texto normal o en el formato
 * anterior y las vuelve a guardar con el cliente de servicio, que las cifra. Avanza por id, así que
 * nunca se atora con filas que no se cifran (los textos fijos). Se llama desde /api/trabajo?que=cifrar
 * (con la llave de la base); `faltan` dice cuántas quedan.
 */

const CIFRADO = '"d2.*"';
/** Lo que se guarda en texto normal a propósito: los textos fijos y los vacíos. */
const FIJOS = ["", ...SIN_CIFRAR].map((x) => `"${x}"`).join(",");

/** El filtro «alguna columna sin el formato de hoy» en el idioma de PostgREST. */
export function filtroSinCifrar(tabla: string): string {
  return Object.keys(COLUMNAS_CIFRADAS[tabla])
    .map((c) => (esColumnaJson(tabla, c) ? `${c}->>_c.is.null,${c}->>_c.not.like.${CIFRADO}` : `and(${c}.not.like.${CIFRADO},${c}.not.in.(${FIJOS}))`))
    .join(",");
}

export type ResultadoCifrar = { cifradas: Record<string, number>; faltan: Record<string, number>; errores: string[] };

export async function cifrarLoViejo(admin: SupabaseClient, o: { tanda?: number; ms?: number } = {}): Promise<ResultadoCifrar> {
  const { tanda = 200, ms = 60_000 } = o;
  const limite = Date.now() + ms;
  const r: ResultadoCifrar = { cifradas: {}, faltan: {}, errores: [] };
  const fallo = (tabla: string, que: string, e: { code?: string; message?: string }) => {
    console.error(`[cifrar-viejo] ${que}`, { tabla, code: e.code, message: e.message });
    if (!r.errores.includes(tabla)) r.errores.push(tabla);
  };
  for (const [tabla, columnas] of Object.entries(COLUMNAS_CIFRADAS)) {
    const lista = Object.keys(columnas);
    const dueno = columnaDueno(tabla);
    r.cifradas[tabla] = 0;
    for (let desde = "00000000-0000-0000-0000-000000000000"; Date.now() < limite; ) {
      const { data, error } = await admin.from(tabla).select(["id", dueno, ...lista].join(", ")).or(filtroSinCifrar(tabla)).gt("id", desde).order("id").limit(tanda);
      if (error) {
        fallo(tabla, "no se pudo leer", error);
        break;
      }
      const filas = (data ?? []) as unknown as Record<string, unknown>[];
      for (const fila of filas) {
        const cambio: Record<string, unknown> = {};
        for (const c of lista) if (seCifra(tabla, c, fila[c])) cambio[c] = fila[c];
        if (!Object.keys(cambio).length) continue;
        // El cliente de servicio cifra lo que se guarda (y, en correos resumidos, calcula con_accion)
        const { error: e } = await admin.from(tabla).update(cambio).eq(dueno, String(fila[dueno])).eq("id", String(fila.id));
        if (e) fallo(tabla, "no se pudo guardar", e);
        else r.cifradas[tabla]++;
      }
      if (filas.length < tanda) break;
      desde = String(filas[filas.length - 1].id);
    }
    const { count, error } = await admin.from(tabla).select("id", { count: "exact", head: true }).or(filtroSinCifrar(tabla));
    if (error) fallo(tabla, "no se pudo contar", error);
    else r.faltan[tabla] = count ?? 0;
  }
  return r;
}
