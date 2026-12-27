import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COLUMNAS_CIFRADAS, ILEGIBLE, SIN_CIFRAR, columnaDueno, formaJson, seCifra } from "./cifrado-datos";

/**
 * CIFRAR LO QUE YA ESTABA GUARDADO (27 dic, fase 2 del cifrado)
 *
 * Lo nuevo entra cifrado solo (cifrado-datos.ts). Esto cifra lo que se guardó antes de que una columna
 * se cifrara: busca en cada tabla las filas con algo en texto normal y las vuelve a guardar con el
 * cliente de servicio, que las cifra. Avanza en orden, así que nunca se atora con filas que no se cifran
 * (los textos fijos). Lo que no se pudo leer no se toca: guardarlo encima lo borraría. Se llama desde
 * /api/trabajo?que=cifrar (con la llave de la base); `faltan` dice cuántas quedan.
 */

const CIFRADO = '"d2.*"';
/** Lo que se guarda en texto normal a propósito: los textos fijos y los vacíos. */
const FIJOS = ["", ...SIN_CIFRAR].map((x) => `"${x}"`).join(",");

/** Lo que distingue cada fila: su id o, en las tablas sin id, su llave dentro de la cuenta (la primera da el orden). */
const LLAVE: Readonly<Record<string, readonly string[]>> = { correos_vistos: ["mensaje_id", "proveedor"], agenda_vista: ["evento_id", "proveedor"] };
const PRIMER_ID = "00000000-0000-0000-0000-000000000000";

/** El filtro «alguna columna sin cifrar» en el idioma de PostgREST. */
export function filtroSinCifrar(tabla: string): string {
  return Object.keys(COLUMNAS_CIFRADAS[tabla])
    .map((c) => {
      const forma = formaJson(tabla, c);
      if (forma === "objeto") return `and(${c}->>_c.is.null,${c}.neq."{}")`;
      if (forma === "lista") return `${c}->0->>_c.is.null`;
      return `and(${c}.not.like.${CIFRADO},${c}.not.in.(${FIJOS}))`;
    })
    .join(",");
}

/** Lo que no se pudo descifrar llega así: no se vuelve a guardar. */
const sePerderia = (v: unknown) => v === ILEGIBLE;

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
    const llave = LLAVE[tabla] ?? ["id"];
    r.cifradas[tabla] = 0;
    for (let desde = llave[0] === "id" ? PRIMER_ID : ""; Date.now() < limite; ) {
      const { data, error } = await admin.from(tabla).select([...llave, dueno, ...lista].join(", ")).or(filtroSinCifrar(tabla)).gt(llave[0], desde).order(llave[0]).limit(tanda);
      if (error) {
        fallo(tabla, "no se pudo leer", error);
        break;
      }
      const filas = (data ?? []) as unknown as Record<string, unknown>[];
      for (const fila of filas) {
        const cambio: Record<string, unknown> = {};
        for (const c of lista) if (seCifra(tabla, c, fila[c]) && !sePerderia(fila[c])) cambio[c] = fila[c];
        if (!Object.keys(cambio).length) continue;
        // El cliente de servicio cifra lo que se guarda (y, en correos resumidos, calcula con_accion)
        let guardar = admin.from(tabla).update(cambio).eq(dueno, String(fila[dueno]));
        for (const k of llave) guardar = guardar.eq(k, String(fila[k]));
        const { error: e } = await guardar;
        if (e) fallo(tabla, "no se pudo guardar", e);
        else r.cifradas[tabla]++;
      }
      if (filas.length < tanda) break;
      desde = String(filas[filas.length - 1][llave[0]]);
    }
    const { count, error } = await admin.from(tabla).select(llave[0], { count: "exact", head: true }).or(filtroSinCifrar(tabla));
    if (error) fallo(tabla, "no se pudo contar", error);
    else r.faltan[tabla] = count ?? 0;
  }
  return r;
}
