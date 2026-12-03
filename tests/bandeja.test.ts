import { describe, expect, it } from "vitest";
import { gruposAprobables, ordenarAprobar, tipoDeCategoria } from "@/lib/bandeja";

describe("Bandeja › Para aprobar", () => {
  it("lo urgente va primero y luego lo más nuevo", () => {
    const lista = [
      { id: "viejo", en: "2026-12-01T10:00:00Z" },
      { id: "nuevo", en: "2026-12-03T10:00:00Z" },
      { id: "urgente", en: "2026-11-30T10:00:00Z", urgente: true },
      { id: "sin-fecha" },
    ];
    expect(ordenarAprobar(lista).map((x) => x.id)).toEqual(["urgente", "nuevo", "viejo", "sin-fecha"]);
  });

  it("aprobar en grupo solo con 3 o más del mismo grupo", () => {
    const g = { id: "confirmar", nombre: "confirmar citas" };
    expect(gruposAprobables([{ id: "a", grupo: g }, { id: "b", grupo: g }])).toEqual([]);
    expect(gruposAprobables([{ id: "a", grupo: g }, { id: "b", grupo: g }, { id: "c", grupo: g }, { id: "d" }])).toEqual([{ id: "confirmar", nombre: "confirmar citas", ids: ["a", "b", "c"] }]);
  });

  it("nombra el tipo según la app", () => {
    expect(tipoDeCategoria("correo")).toBe("Correo");
    expect(tipoDeCategoria("agenda")).toBe("Cita");
    expect(tipoDeCategoria("pagos")).toBe("Pago");
    expect(tipoDeCategoria(undefined)).toBe("Tarea");
  });
});
