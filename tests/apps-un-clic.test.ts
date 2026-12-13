import { existsSync } from "fs";
import { join } from "path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/seguridad", () => ({ pasarLimite: async () => true }));
const { APPS_UN_CLIC } = await import("../src/lib/conexiones/apps-un-clic");
const { ADAPTADORES_UN_CLIC, enlacesDe } = await import("../src/lib/conexiones/proveedores/mcp-un-clic");
const { CATALOGO, PROVEEDORES, APPS_QUE_HACEN } = await import("../src/lib/conexiones/catalogo");

const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

describe("apps con un clic", () => {
  it("son muchas, con id de solo letras (como pide la tabla), sin repetir y con su logo", () => {
    expect(APPS_UN_CLIC.length).toBeGreaterThanOrEqual(70);
    const ids = APPS_UN_CLIC.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of APPS_UN_CLIC) {
      expect(a.id).toMatch(/^[a-z]{2,30}$/);
      expect(existsSync(join(process.cwd(), "public", a.logo))).toBe(true);
      expect(a.puede.startsWith("Con un clic: ")).toBe(true);
    }
    // Una sola vez en el catálogo y en los proveedores
    for (const id of ids) {
      expect(CATALOGO.filter((c) => c.id === id)).toHaveLength(1);
      expect(PROVEEDORES.filter((p) => p === id)).toHaveLength(1);
    }
    for (const id of ids) expect(APPS_QUE_HACEN).toContain(id);
  });

  it("cada una va solo a direcciones https fijas y lo que hace SIEMPRE espera tu aprobación", () => {
    for (const a of APPS_UN_CLIC) {
      const ad = ADAPTADORES_UN_CLIC[a.id];
      expect(ad.proveedor).toBe(a.id);
      expect(ad.variables).toEqual([]);
      const hacer = ad.herramientas.find((h) => h.nombre === `${a.id}_hacer`)!;
      expect(hacer).toBeTruthy();
      expect(hacer.hace?.categoria).toBe("nuevo");
      expect(hacer.hace?.categoriaDe?.({ herramienta: "create_anything" })).toBe("nuevo");
      expect(ad.herramientas.map((h) => h.nombre)).toEqual([`${a.id}_herramientas`, `${a.id}_consultar`, `${a.id}_hacer`]);
      for (const h of ad.herramientas) expect(h.nombre).toMatch(/^[a-z0-9_]{1,64}$/);
    }
  });

  it("los enlaces que se te muestran son solo del dominio de la app", () => {
    const r = enlacesDe(["cal.com"]);
    expect(r.test("cal.com")).toBe(true);
    expect(r.test("app.cal.com")).toBe(true);
    expect(r.test("evilcal.com")).toBe(false);
    expect(r.test("cal.com.malo.io")).toBe(false);
    expect(r.test("calxcom")).toBe(false);
    const dos = enlacesDe(["wix.com", "wixsite.com"]);
    expect(dos.test("tu-negocio.wixsite.com")).toBe(true);
    expect(dos.test("wix.com.co")).toBe(false);
  });

  it("si el registro pide secreto con Basic, los tokens se piden con Basic y el secreto no va en el cuerpo", async () => {
    const pedidos: { url: string; cuerpo: string; cabeceras: Record<string, string> }[] = [];
    globalThis.fetch = (async (u: string | URL, init?: RequestInit) => {
      pedidos.push({ url: String(u), cuerpo: String(init?.body ?? ""), cabeceras: (init?.headers ?? {}) as Record<string, string> });
      if (pedidos.length === 1) return json({ client_id: "fid_1", client_secret: "s3cr3t", token_endpoint_auth_method: "client_secret_basic" }, 201);
      return json({ access_token: "at", refresh_token: "rt", expires_in: 60 });
    }) as typeof fetch;
    const ad = ADAPTADORES_UN_CLIC.factorial;
    const r = await ad.prepararAutorizacion!({ state: "s", redirectUri: "https://good-kebab.vercel.app/api/conexiones/factorial/callback", codeChallenge: "c" });
    expect(JSON.parse(pedidos[0].cuerpo)).toMatchObject({ token_endpoint_auth_method: "client_secret_basic" });
    expect(r.guardar).toEqual({ client_id: "fid_1", client_secret: "s3cr3t", metodo: "client_secret_basic" });
    expect(new URL(r.url).searchParams.has("client_secret")).toBe(false);
    const t = await ad.intercambiar!({ code: "c0", redirectUri: "https://x/cb", codeVerifier: "v", guardado: r.guardar });
    const cuerpo = new URLSearchParams(pedidos[1].cuerpo);
    expect(cuerpo.has("client_secret")).toBe(false);
    expect(pedidos[1].cabeceras.Authorization).toBe(`Basic ${Buffer.from("fid_1:s3cr3t").toString("base64")}`);
    expect(t.extra).toMatchObject({ client_id: "fid_1", metodo: "client_secret_basic" });
    await ad.renovar!(t);
    expect(pedidos[2].cabeceras.Authorization).toMatch(/^Basic /);
    expect(new URLSearchParams(pedidos[2].cuerpo).get("refresh_token")).toBe("rt");
  });

  it("sin secreto va como cliente público (PKCE), aunque el servidor diga otra cosa", async () => {
    const cuerpos: string[] = [];
    globalThis.fetch = (async (_u: string | URL, init?: RequestInit) => {
      cuerpos.push(String(init?.body ?? ""));
      if (cuerpos.length === 1) return json({ client_id: "c_1", token_endpoint_auth_method: "client_secret_post" }, 201);
      return json({ access_token: "at" });
    }) as typeof fetch;
    const ad = ADAPTADORES_UN_CLIC.calcom;
    const r = await ad.prepararAutorizacion!({ state: "s", redirectUri: "https://x/cb", codeChallenge: "c" });
    expect(r.guardar).toEqual({ client_id: "c_1", metodo: "none" });
    expect(new URL(r.url).searchParams.get("resource")).toBe("https://mcp.cal.com/mcp");
    await ad.intercambiar!({ code: "c", redirectUri: "https://x/cb", codeVerifier: "v", guardado: r.guardar });
    expect(Object.fromEntries(new URLSearchParams(cuerpos[1]))).toMatchObject({ client_id: "c_1", resource: "https://mcp.cal.com/mcp" });
    expect(new URLSearchParams(cuerpos[1]).has("client_secret")).toBe(false);
  });

  it("un método guardado raro no se usa", async () => {
    globalThis.fetch = (async () => json({ access_token: "at" })) as typeof fetch;
    const t = await ADAPTADORES_UN_CLIC.monday.intercambiar!({ code: "c", redirectUri: "https://x/cb", codeVerifier: "v", guardado: { client_id: "m_1", client_secret: "x", metodo: "private_key_jwt" } });
    expect(t.extra?.metodo).toBeUndefined();
  });
});

describe("la ficha de cada app", async () => {
  const { QUE_ES } = await import("../src/lib/conexiones/que-es");
  it("toda app del catálogo dice qué es, en una frase corta", () => {
    for (const a of CATALOGO) {
      const t = QUE_ES[a.id];
      expect(t, a.id).toBeTruthy();
      expect(t.length, a.id).toBeLessThanOrEqual(110);
      expect(t.endsWith("."), a.id).toBe(true);
    }
  });
});
