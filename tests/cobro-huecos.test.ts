import { describe, expect, it } from "vitest";
import { correoCanonico, huellaCanonica } from "@/lib/acceso-servidor";
import { planVigente } from "@/lib/cuenta";

const AHORA = Date.parse("2026-12-17T18:00:00Z");

describe("Huecos para usar Atendel de paga sin pagar", () => {
  it("«nombre+1@»: el mismo correo con +algo o con puntos (Gmail) es el mismo", () => {
    expect(correoCanonico("Ana.Perez+2@Gmail.com")).toBe("anaperez@gmail.com");
    expect(correoCanonico("anaperez@googlemail.com")).toBe("anaperez@gmail.com");
    expect(correoCanonico("ana+prueba@clinica.mx")).toBe("ana@clinica.mx");
    // Fuera de Gmail, los puntos sí cuentan (son correos distintos)
    expect(correoCanonico("ana.perez@clinica.mx")).toBe("ana.perez@clinica.mx");
    expect(huellaCanonica("a.na+1@gmail.com")).toBe(huellaCanonica("ana@gmail.com"));
    expect(huellaCanonica("ana@clinica.mx")).not.toBe(huellaCanonica("ana2@clinica.mx"));
    expect(huellaCanonica("ana@gmail.com")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("«canceló y nadie revisa»: el plan de paga vencido es Free desde ya", () => {
    expect(planVigente({ plan: "one", pagado_hasta: "2026-12-16T00:00:00Z" }, AHORA)).toBe("free");
    expect(planVigente({ plan: "one", pagado_hasta: "2026-12-31T00:00:00Z" }, AHORA)).toBe("one");
    // Sin fecha: no vence (lo que el dueño da a mano)
    expect(planVigente({ plan: "max", pagado_hasta: null }, AHORA)).toBe("max");
    expect(planVigente(null, AHORA)).toBeUndefined();
  });
});
