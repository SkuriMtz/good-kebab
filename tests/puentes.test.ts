import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/seguridad", async (orig) => ({ ...(await orig<object>()), pasarLimite: async () => true }));

const { direccionPuente, datosPuente, puentes } = await import("../src/lib/conexiones/proveedores/puentes");

const ZAP = "https://hooks.zapier.com/hooks/catch/123/abc/";
type Pedido = { url: string; init: RequestInit };
function simularFetch(status: number) {
  const pedidos: Pedido[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL | string, init: RequestInit) => {
      pedidos.push({ url: String(url), init });
      return new Response(status === 204 ? null : "ok", { status });
    }),
  );
  return pedidos;
}
afterEach(() => vi.unstubAllGlobals());

describe("puente con Zapier, Make y n8n", () => {
  it("solo acepta direcciones https de esos servicios (nunca una interna)", () => {
    for (const ok of [ZAP, "https://hook.us1.make.com/abc123", "https://mi-negocio.app.n8n.cloud/webhook/xyz", "https://eo1a2b3c4d5e6f7.m.pipedream.net"]) expect(direccionPuente(ok), ok).not.toBeNull();
    for (const mal of [
      "http://hooks.zapier.com/hooks/catch/1/a",
      "https://hooks.zapier.com.example.com/x",
      "https://localhost/webhook",
      "https://169.254.169.254/latest/meta-data",
      "https://user:pw@hooks.zapier.com/hooks/catch/1/a",
      "https://hooks.zapier.com:8443/hooks/catch/1/a",
      "https://n8n.mi-servidor.com/webhook/x",
      "javascript:alert(1)",
    ])
      expect(direccionPuente(mal), mal).toBeNull();
  });

  it("los datos van limpios: solo texto, números o sí/no, máximo 30", () => {
    const d = datosPuente({ nombre: "Ana", total: 1200, pagado: true, raro: { a: 1 }, lista: [1], "<x>": "y", ...Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`k${i}`, "v"])) });
    expect(d).toMatchObject({ nombre: "Ana", total: 1200, pagado: true, x: "y" });
    expect(d).not.toHaveProperty("raro");
    expect(Object.keys(d).length).toBeLessThanOrEqual(30);
  });

  it("al conectar manda una prueba y guarda la dirección", async () => {
    const pedidos = simularFetch(200);
    const t = await puentes.validarLlave!(` ${ZAP} `);
    expect(t.access_token).toBe(ZAP);
    expect(t.extra).toMatchObject({ servicio: "Zapier", host: "hooks.zapier.com" });
    expect(pedidos).toHaveLength(1);
    expect(JSON.parse(String(pedidos[0].init.body))).toMatchObject({ accion: "prueba", de: "Atendel" });
    expect(pedidos[0].init.redirect).toBe("manual");
  });

  it("si la dirección no es de esos servicios, ni siquiera la llama", async () => {
    const pedidos = simularFetch(200);
    await expect(puentes.validarLlave!("https://ejemplo.com/webhook")).rejects.toThrow(/Zapier/);
    expect(pedidos).toHaveLength(0);
  });

  it("manda la acción; si el escenario redirige o ya no existe, lo dice", async () => {
    const mandar = puentes.herramientas.find((h) => h.nombre === "puente_mandar")!;
    const ctx = { token: async () => ({ access_token: ZAP, extra: { servicio: "Zapier" } }), senal: AbortSignal.timeout(5000) };
    let pedidos = simularFetch(200);
    expect(await mandar.ejecutar({ accion: "publicar en Facebook", datos: { texto: "Mañana abrimos a las 9." } }, ctx)).toMatch(/se lo mandé a tu escenario de Zapier/);
    expect(JSON.parse(String(pedidos[0].init.body))).toMatchObject({ accion: "publicar en Facebook", datos: { texto: "Mañana abrimos a las 9." } });
    pedidos = simularFetch(302);
    await expect(mandar.ejecutar({ accion: "x" }, ctx)).rejects.toThrow(/no la sigo/);
    simularFetch(404);
    await expect(mandar.ejecutar({ accion: "x" }, ctx)).rejects.toThrow(/ya no reconoce/);
    expect(mandar.hace?.categoria).toBe("apps");
  });
});
