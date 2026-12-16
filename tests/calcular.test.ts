import { describe, expect, it } from "vitest";
import { evaluar, hacerCuentas } from "@/lib/herramientas/calcular";

describe("calculadora exacta (capa 2)", () => {
  it("hace cuentas de negocio sin errores de decimales", () => {
    expect(evaluar("1200 + 850.50 + 3200")).toBe(5250.5);
    expect(evaluar("0.1 + 0.2")).toBe(0.3);
    expect(evaluar("(3 * 450 + 600) * 1.16")).toBe(2262);
    expect(evaluar("1000 * 16%")).toBe(160);
    expect(evaluar("$1200 - $350")).toBe(850);
    expect(evaluar("2 + 3 * 4")).toBe(14);
    expect(evaluar("-5 + 2")).toBe(-3);
    expect(evaluar("1.02 ^ 2")).toBe(1.0404);
    expect(evaluar("3 × 150")).toBe(450);
  });

  it("funciones: suma, promedio, min, max, redondear", () => {
    expect(evaluar("suma(1200, 850.5, 3200)")).toBe(5250.5);
    expect(evaluar("promedio(10, 20, 30)")).toBe(20);
    expect(evaluar("max(3, 9, 4) - min(3, 9, 4)")).toBe(6);
    expect(evaluar("redondear(10 / 3, 2)")).toBe(3.33);
    expect(evaluar("redondear(2.675, 2)")).toBe(2.68);
    expect(evaluar("sum(1, 2) + avg(2, 4)")).toBe(6);
  });

  it("dice claro por qué no puede", () => {
    expect(() => evaluar("1,200 + 5")).toThrow(/comas de miles/);
    expect(() => evaluar("10 / 0")).toThrow(/dividir entre cero/);
    expect(() => evaluar("2 +")).toThrow(/incompleta/);
    expect(() => evaluar("(2 + 3")).toThrow(/falta/);
    expect(() => evaluar("raiz(9)")).toThrow(/no conozco/);
    expect(() => evaluar("process.exit(1)")).toThrow();
    expect(() => evaluar("1".repeat(1001))).toThrow(/muy larga/);
    expect(() => evaluar("(".repeat(60) + "1" + ")".repeat(60))).toThrow(/paréntesis/);
  });

  it("varias cuentas con su nombre; las que fallan no tumban a las demás", () => {
    const r = hacerCuentas([
      { nombre: "Total de la semana", expresion: "suma(1200, 850.50, 3200)" },
      { nombre: "Malo", expresion: "5 / 0" },
    ]);
    expect(r).toMatch(/Total de la semana = 5,250\.5/);
    expect(r).toMatch(/Malo: no se pudo, no se puede dividir entre cero/);
    expect(hacerCuentas([])).toMatch(/ninguna cuenta/);
  });
});
