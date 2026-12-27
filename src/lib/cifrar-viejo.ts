import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COLUMNAS_CIFRADAS, esColumnaJson } from "./cifrado-datos";

/**
 * CIFRAR LO QUE YA ESTABA GUARDADO (27 dic, fase 2 del cifrado)
 *
 * Lo nuevo entra cifrado solo (cifrado-datos.ts). Esto pasa a cifrado lo que se guardó antes: busca
 * en cada tabla de `COLUMNAS_CIFRADAS` las filas con alguna columna todavía en texto normal y las
 * vuelve a guardar con el cliente de servicio, que las cifra. Va por tandas (`tanda` filas por tabla);
 * se llama desde /api/trabajo?que=cifrar (con la llave de la base) hasta que regresa 0.
 * Las marcas fijas que no se cifran («[Mandó un audio]», «Avisos de Atendel») salen cada vez: no
 * cambian nada.
 */

/** El filtro «alguna columna sin cifrar» en el idioma de PostgREST. */
function filtroSinCifrar(tabla: string): string {
  return Object.keys(COLUMNAS_CIFRADAS[tabla])
    .map((c) => (esColumnaJson(tabla, c) ? `${c}->>_c.is.null` : `${c}.not.like."d1.*"`))
    .join(",");
}

export async function cifrarLoViejo(admin: SupabaseClient, tanda = 200): Promise<{ cifradas: Record<string, number>; errores: string[] }> {
  const cifradas: Record<string, number> = {};
  const errores: string[] = [];
  for (const [tabla, columnas] of Object.entries(COLUMNAS_CIFRADAS)) {
    const lista = Object.keys(columnas);
    const { data, error } = await admin.from(tabla).select(["id", ...lista].join(", ")).or(filtroSinCifrar(tabla)).limit(tanda);
    if (error) {
      console.error("[cifrar-viejo] no se pudo leer", { tabla, code: error.code, message: error.message });
      errores.push(tabla);
      continue;
    }
    let n = 0;
    for (const fila of (data ?? []) as unknown as Record<string, unknown>[]) {
      const cambio: Record<string, unknown> = {};
      for (const c of lista) if (fila[c] !== null && fila[c] !== undefined) cambio[c] = fila[c];
      if (!Object.keys(cambio).length) continue;
      // Con el cliente de servicio: lo que se guarda aquí sale cifrado (y, en correos, con su con_accion)
      const { error: e } = await admin.from(tabla).update(cambio).eq("id", fila.id as string);
      if (e) {
        console.error("[cifrar-viejo] no se pudo guardar", { tabla, code: e.code, message: e.message });
        if (!errores.includes(tabla)) errores.push(tabla);
        continue;
      }
      n++;
    }
    cifradas[tabla] = n;
  }
  return { cifradas, errores };
}
