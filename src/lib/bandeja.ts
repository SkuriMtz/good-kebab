import type { CategoriaApp } from "./nucleo-tipos";

/**
 * Bandeja › Para aprobar (documento «Cómo se ve cada pantalla», 5.1), sin
 * pintar nada: el orden de la lista y cuándo se ofrece «Aprobar todo lo de…».
 * Lo usan /panel, /pruebalo y las pruebas.
 */

/** Lo mínimo para ordenar y agrupar un renglón. */
export type RenglonOrden = { id: string; urgente?: boolean; en?: string; grupo?: { id: string; nombre: string } };

/** Lo urgente primero; después lo más nuevo arriba (lo que no trae fecha conserva su lugar). */
export function ordenarAprobar<T extends RenglonOrden>(lista: T[]): T[] {
  return lista
    .map((x, i) => ({ x, i }))
    .sort((a, b) => {
      const u = Number(Boolean(b.x.urgente)) - Number(Boolean(a.x.urgente));
      if (u) return u;
      if (a.x.en && b.x.en && a.x.en !== b.x.en) return b.x.en.localeCompare(a.x.en);
      return a.i - b.i;
    })
    .map(({ x }) => x);
}

/** Los grupos que se pueden aprobar de un jalón. Nunca correos ni dinero: esos no traen `grupo`. */
export const MINIMO_GRUPO = 3;

/** Los grupos con 3 o más renglones (en el orden en que aparecen). */
export function gruposAprobables<T extends RenglonOrden>(lista: T[]): { id: string; nombre: string; ids: string[] }[] {
  const grupos = new Map<string, { id: string; nombre: string; ids: string[] }>();
  for (const x of lista) {
    if (!x.grupo) continue;
    const g = grupos.get(x.grupo.id) ?? { id: x.grupo.id, nombre: x.grupo.nombre, ids: [] };
    g.ids.push(x.id);
    grupos.set(x.grupo.id, g);
  }
  return [...grupos.values()].filter((g) => g.ids.length >= MINIMO_GRUPO);
}

/** Qué es, en una palabra (línea 2 del renglón), según la app donde se hace. */
export function tipoDeCategoria(c: CategoriaApp | undefined): string {
  switch (c) {
    case "correo":
      return "Correo";
    case "agenda":
    case "reservas":
      return "Cita";
    case "mensajes":
      return "Mensaje";
    case "pagos":
    case "facturacion":
    case "contabilidad":
      return "Pago";
    default:
      return "Tarea";
  }
}
