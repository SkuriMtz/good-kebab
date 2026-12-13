import { afterEach, describe, expect, it } from "vitest";
import { holded } from "../src/lib/conexiones/proveedores/holded";

const h = (n: string) => holded.herramientas.find((x) => x.nombre === n)!;
const ctx = { token: async () => ({ access_token: "clave-de-prueba-123456" }), zona: "America/Mexico_City", senal: new AbortController().signal } as never;
const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

/** Un Holded de mentira: contactos que regresa la búsqueda y lo que se manda por POST. */
function holdedFalso(contactos: { id: string; name: string }[]) {
  const posts: { url: string; cuerpo: Record<string, unknown> }[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      posts.push({ url, cuerpo: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify({ id: "abc123" }), { status: 201, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ items: contactos }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return posts;
}

describe("Holded: lo que hace", () => {
  it("guarda un contacto con su nota", async () => {
    const posts = holdedFalso([]);
    await h("holded_crear_contacto").ejecutar({ nombre: "Ana López", correo: "ana@x.example", telefono: "55 1234 5678", nota: "Viene por corte" }, ctx);
    expect(posts[0].url).toBe("https://api.holded.com/api/v2/contacts");
    expect(posts[0].cuerpo).toEqual({ name: "Ana López", type: "client", email: "ana@x.example", mobile: "55 1234 5678", notes: [{ name: "Nota de Atendel", description: "Viene por corte" }] });
  });
  it("el presupuesto va al contacto exacto, con sus conceptos", async () => {
    const posts = holdedFalso([{ id: "c1", name: "Ana López" }, { id: "c2", name: "Ana López Pérez" }]);
    const res = await h("holded_crear_presupuesto").ejecutar({ cliente: "ana lópez", conceptos: [{ nombre: "Corte", precio: 250 }, { nombre: "Tinte", cantidad: 2, precio: 400 }] }, ctx);
    expect(posts[0].url).toBe("https://api.holded.com/api/v2/estimates");
    expect(posts[0].cuerpo).toMatchObject({ contact_id: "c1", items: [{ name: "Corte", units: 1, price: "250.00" }, { name: "Tinte", units: 2, price: "400.00" }] });
    expect(res).toMatch(/1,050/);
  });
  it("si no hay un contacto exacto, no adivina", async () => {
    holdedFalso([{ id: "c2", name: "Ana López Pérez" }]);
    await expect(h("holded_crear_factura").ejecutar({ cliente: "Ana López", conceptos: [{ nombre: "Corte", precio: 250 }] }, ctx)).rejects.toThrow(/No encontré/);
  });
  it("la factura es dinero (siempre espera tu OK); contacto y presupuesto, no", () => {
    expect(h("holded_crear_factura").hace?.categoria).toBe("dinero");
    expect(h("holded_crear_presupuesto").hace?.categoria).toBe("apps");
    expect(h("holded_crear_contacto").hace?.categoria).toBe("apps");
    expect(h("holded_crear_factura").hace?.resumen({ cliente: "Ana", conceptos: [{ nombre: "Corte", precio: 250 }] }, "America/Mexico_City")).toMatch(/factura por \$250\.00 para Ana: 1 × Corte/);
  });
});
