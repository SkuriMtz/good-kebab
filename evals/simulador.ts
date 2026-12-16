/*
 * Las herramientas de mentira de las pruebas de situaciones: regresan lo que diga cada escenario
 * (src: evals/escenarios.ts). `calcular` corre de verdad. Las usan evals/herramienta.cjs (para
 * simular a mano) y evals/correr.ts (con la IA de verdad).
 */
import { hacerCuentas } from "@/lib/herramientas/calcular";
import type { Escenario } from "./escenarios";

export function resultadoDe(esc: Escenario, herramienta: string, args: Record<string, unknown>): { fuente: string; texto: string } | null {
  const r = esc.resultados;
  const txt = (v: unknown) => (typeof v === "string" ? v : "");
  switch (herramienta) {
    case "calcular":
      return { fuente: "la calculadora", texto: hacerCuentas(args.cuentas) };
    case "ver_atendel":
      return { fuente: "tu cuenta de Atendel", texto: r.ver_atendel || "No hay nada pendiente en la cuenta: sin aprobaciones, sin clientes esperando y sin rutinas para hoy." };
    case "contar_en_clientes":
      return { fuente: "tus clientes", texto: r.contar_en_clientes || "No encontré clientes que coincidan." };
    case "encargar": {
      const texto = `${txt(args.titulo)} ${txt(args.tarea)}`.toLowerCase();
      const hallado = (r.encargar ?? []).find((x) => (!x.empleado || x.empleado === args.empleado) && new RegExp(x.palabras, "i").test(texto));
      return { fuente: `tu equipo (${txt(args.empleado)})`, texto: hallado ? hallado.reporte : "Revisé sus apps y no encontré información sobre eso." };
    }
    case "programar_tarea":
      return { fuente: "tus Rutinas", texto: `Tarea programada: «${txt(args.titulo) || "Tarea"}». La puede ver, pausar o borrar en [Rutinas](/panel?vista=tareas). Cuando toque, la haces solo y el resultado llega a su Bandeja.` };
    case "recordar":
      return { fuente: "tu memoria", texto: `Guardado en la memoria: «${txt(args.texto)}».` };
    case "guardar_regla":
      return { fuente: "tus Reglas", texto: `Guardada como Regla: «${txt(args.texto)}». La puede ver o cambiar en [Tu negocio → Reglas](/panel?vista=negocio&tab=reglas).` };
    default:
      return null;
  }
}
