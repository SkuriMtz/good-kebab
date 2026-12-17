import { describe, expect, it } from "vitest";
import { instruccionDePlan, partesDe } from "@/lib/plan-accion";

describe("El plan que se aprueba y se hace", () => {
  it("limpia las partes guardadas (sin vacías, con tope)", () => {
    const partes = partesDe([{ titulo: "Lo primero", texto: "Busca a la competencia" }, { titulo: "", texto: "x" }, { titulo: "Después", texto: "  " }, 5, null]);
    expect(partes).toEqual([{ titulo: "Lo primero", texto: "Busca a la competencia" }]);
    expect(partesDe("no es lista")).toEqual([]);
    expect(partesDe(Array.from({ length: 20 }, (_, i) => ({ titulo: `P${i}`, texto: "algo" })))).toHaveLength(8);
  });

  it("arma la instrucción paso por paso, cabe en la tarea y recuerda que lo de otros espera", () => {
    const ins = instruccionDePlan("Plan del día", [
      { titulo: "Lo primero", texto: "Busca 3 clínicas de la competencia y sus precios." },
      { titulo: "Después", texto: "Ponlos en una hoja de Sheets y en Excel." },
    ]);
    expect(ins).toContain("1. Lo primero: Busca 3 clínicas");
    expect(ins).toContain("2. Después: Ponlos en una hoja");
    expect(ins).toContain("déjalo listo para su aprobación");
    const larga = instruccionDePlan("Plan", Array.from({ length: 8 }, () => ({ titulo: "Paso", texto: "x".repeat(1200) })));
    expect(larga.length).toBeLessThanOrEqual(2000);
  });
});
