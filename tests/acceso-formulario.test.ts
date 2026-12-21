import { describe, expect, it } from "vitest";
import { destinoSeguro, edadDe, leerCuadro, leerFecha, soloDigitos } from "../src/lib/acceso-formulario";

describe("acceso-formulario", () => {
  it("lee fechas reales y rechaza las inventadas", () => {
    expect(leerFecha("2000-02-29")).toEqual({ a: 2000, m: 2, d: 29 });
    expect(leerFecha("2001-02-29")).toBeNull();
    expect(leerFecha("20-01-2000")).toBeNull();
    expect(leerFecha("")).toBeNull();
  });

  it("calcula la edad con el cumpleaños exacto", () => {
    const hoy = new Date(2026, 10, 17);
    expect(edadDe("2008-11-17", hoy)).toBe(18);
    expect(edadDe("2008-11-18", hoy)).toBe(17);
    expect(edadDe("2030-01-01", hoy)).toBeNull();
  });

  it("solo navega a rutas propias", () => {
    expect(destinoSeguro("/panel")).toBe("/panel");
    expect(destinoSeguro("//malo.com")).toBe("/panel");
    expect(destinoSeguro("https://malo.com")).toBe("/panel");
    expect(destinoSeguro(undefined)).toBe("/panel");
  });

  it("deja solo seis dígitos", () => {
    expect(soloDigitos("12a3-4 5678")).toBe("123456");
  });

  it("solo congela la entrada con un segundo válido (0 a 10)", () => {
    expect(leerCuadro("1.8")).toBe(1.8);
    expect(leerCuadro("0")).toBe(0);
    expect(leerCuadro("10")).toBe(10);
    expect(leerCuadro("11")).toBeUndefined();
    expect(leerCuadro("-1")).toBeUndefined();
    expect(leerCuadro("1e3")).toBeUndefined();
    expect(leerCuadro("abc")).toBeUndefined();
    expect(leerCuadro(undefined)).toBeUndefined();
    expect(leerCuadro(["1"])).toBeUndefined();
  });
});
