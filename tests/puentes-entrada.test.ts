import { beforeEach, describe, expect, it, vi } from "vitest";

type Llamada = { tabla: string; op: string; datos?: unknown; filtros: [string, unknown][] };
const llamadas: Llamada[] = [];
let huellaBuena = "";
let conectada = true;
const DUENO = "11111111-1111-4111-8111-111111111111";
const admin = {
  from(tabla: string) {
    const l: Llamada = { tabla, op: "select", filtros: [] };
    const q: unknown = new Proxy(
      {},
      {
        get(_, k) {
          if (k === "then") {
            llamadas.push(l);
            const data =
              tabla === "puentes_entrada" && l.filtros.some(([c, v]) => c === "clave_hash" && v === huellaBuena)
                ? { owner_id: DUENO }
                : tabla === "conexiones" && conectada
                  ? { estado: "activa" }
                  : null;
            return (ok: (v: unknown) => void) => ok({ data, error: null });
          }
          return (...a: unknown[]) => {
            const n = String(k);
            if (["insert", "upsert", "delete"].includes(n)) {
              l.op = n;
              l.datos = a[0];
            } else if (n === "eq") l.filtros.push([String(a[0]), a[1]]);
            return q;
          };
        },
      },
    );
    return q;
  },
};
const avisos: { tipo: string; chat: string }[] = [];
vi.mock("../src/lib/supabase/servicio", () => ({ clienteServicio: () => admin }));
vi.mock("../src/lib/seguridad", async (orig) => ({ ...(await orig<object>()), pasarLimite: async () => true }));
vi.mock("../src/lib/notificar", async (orig) => ({
  ...(await orig<object>()),
  notificar: async (_a: unknown, _d: string, x: { tipo: string; chat: string }) => {
    avisos.push(x);
    return "enviado";
  },
}));

const { leerAviso, huellaClave, nuevaClave } = await import("../src/lib/puentes-entrada");
const { POST } = await import("../src/app/api/puentes/entrada/[clave]/route");

const pedir = (clave: string, cuerpo: string, tipo = "application/json") =>
  POST(new Request(`https://atendel.example/api/puentes/entrada/${clave}`, { method: "POST", body: cuerpo, headers: { "content-type": tipo } }), { params: Promise.resolve({ clave }) });

beforeEach(() => {
  conectada = true;
  llamadas.length = 0;
  avisos.length = 0;
});

describe("lo que te mandan tus automatizaciones", () => {
  it("entiende JSON en español o inglés, formularios y texto suelto", () => {
    expect(leerAviso(JSON.stringify({ titulo: "Cliente nuevo", mensaje: "Ana, 55 1234 5678" }), "application/json")).toEqual({ titulo: "Cliente nuevo", texto: "Ana, 55 1234 5678" });
    expect(leerAviso(JSON.stringify({ title: "New sale", message: "$1,200" }), "application/json")).toEqual({ titulo: "New sale", texto: "$1,200" });
    expect(leerAviso("titulo=Hola&mensaje=Prueba", "application/x-www-form-urlencoded")).toEqual({ titulo: "Hola", texto: "Prueba" });
    expect(leerAviso("Solo un texto", "text/plain")).toEqual({ titulo: "Aviso de tu automatización", texto: "Solo un texto" });
  });

  it("sin «mensaje», pone los datos uno por renglón; y limpia lo raro", () => {
    const a = leerAviso(JSON.stringify({ nombre: "Ana", total: 1200, pagado: true }), "application/json");
    expect(a?.texto).toBe("nombre: Ana\ntotal: 1200\npagado: true");
    const b = leerAviso(JSON.stringify({ titulo: "A\u0000‮b", mensaje: "x​y" }), "application/json");
    expect(b).toEqual({ titulo: "A b", texto: "x y" });
    expect(leerAviso("{roto", "application/json")).toBeNull();
  });

  it("con la dirección correcta, guarda el aviso y te avisa", async () => {
    const clave = nuevaClave();
    huellaBuena = huellaClave(clave);
    const r = await pedir(clave, JSON.stringify({ titulo: "Cliente nuevo de Facebook", mensaje: "Ana López" }));
    expect(r.status).toBe(202);
    expect(llamadas.find((l) => l.tabla === "puentes_avisos" && l.op === "insert")?.datos).toEqual({ owner_id: DUENO, titulo: "Cliente nuevo de Facebook", texto: "Ana López" });
    expect(avisos[0]).toMatchObject({ tipo: "puente_aviso" });
    expect(avisos[0].chat).toContain("Ana López");
  });

  it("con una dirección que no existe o mal formada, no guarda nada", async () => {
    huellaBuena = huellaClave(nuevaClave());
    expect((await pedir(nuevaClave(), JSON.stringify({ titulo: "x" }))).status).toBe(404);
    expect((await pedir("corta", JSON.stringify({ titulo: "x" }))).status).toBe(404);
    expect(llamadas.some((l) => l.tabla === "puentes_avisos")).toBe(false);
    expect(avisos).toEqual([]);
  });

  it("si desconectaste «Zapier, Make o n8n», la dirección ya no sirve", async () => {
    const clave = nuevaClave();
    huellaBuena = huellaClave(clave);
    conectada = false;
    expect((await pedir(clave, JSON.stringify({ titulo: "x" }))).status).toBe(404);
    expect(llamadas.some((l) => l.tabla === "puentes_avisos")).toBe(false);
  });

  it("la clave nunca se guarda: solo su huella", () => {
    const clave = nuevaClave();
    expect(clave).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(huellaClave(clave)).toMatch(/^[0-9a-f]{64}$/);
    expect(huellaClave(clave)).not.toContain(clave);
  });
});
