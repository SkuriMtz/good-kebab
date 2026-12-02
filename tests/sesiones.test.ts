import { describe, expect, it } from "vitest";
import { lugarDeEncabezados, nombreDispositivo, textoLugar } from "@/lib/sesiones";

const enc = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null });

describe("Dónde iniciaste sesión", () => {
  it("nombra el dispositivo como «Navegador (sistema)»", () => {
    expect(nombreDispositivo("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")).toBe("Chrome (macOS)");
    expect(nombreDispositivo("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")).toBe("Safari (iOS)");
    expect(nombreDispositivo("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("Edge (Windows)");
    expect(nombreDispositivo("")).toBe("Dispositivo desconocido");
  });
  it("lee la ubicación de Vercel sin la IP y la escribe en español", () => {
    const l = lugarDeEncabezados(enc({ "x-vercel-ip-city": "Monterrey", "x-vercel-ip-country-region": "NLE", "x-vercel-ip-country": "MX", "x-forwarded-for": "1.2.3.4" }));
    expect(l).toEqual({ ciudad: "Monterrey", region: "NLE", pais: "MX" });
    expect(textoLugar(l)).toBe("Monterrey, Nuevo León, México");
    expect(textoLugar(lugarDeEncabezados(enc({ "x-vercel-ip-city": "Mexico%20City", "x-vercel-ip-country-region": "CMX", "x-vercel-ip-country": "MX" })))).toBe("Ciudad de México, México");
  });
  it("lo raro o vacío no pasa", () => {
    expect(lugarDeEncabezados(enc({ "x-vercel-ip-city": "%E0%A4%A", "x-vercel-ip-country-region": "<script>", "x-vercel-ip-country": "MEX" }))).toEqual({ ciudad: null, region: null, pais: null });
    expect(textoLugar({ ciudad: null, region: null, pais: null })).toBeNull();
  });
});
