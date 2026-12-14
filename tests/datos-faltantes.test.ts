import { describe, expect, it } from "vitest";
import { datosFaltantes } from "../src/lib/datos-faltantes";

/** Un cliente de Supabase de mentiras: cada tabla regresa lo que se le dé. */
function sesion(filas: { perfil_dueno?: unknown; perfil_negocio?: unknown; consentimientos?: unknown[]; error?: boolean }) {
  const consulta = (tabla: string) => {
    const res = () =>
      filas.error ? { data: null, error: { message: "x" } } : { data: tabla === "consentimientos" ? (filas.consentimientos ?? []) : ((filas as Record<string, unknown>)[tabla] ?? null), error: null };
    const q = { select: () => q, eq: () => q, limit: () => Promise.resolve(res()), maybeSingle: () => Promise.resolve(res()) };
    return q;
  };
  return { from: consulta } as never;
}

describe("datos obligatorios que faltan (entrar con Google sin crear cuenta)", () => {
  it("sin teléfono, sin tipo y sin Términos: pide los tres", async () => {
    expect(await datosFaltantes(sesion({}), "u1")).toEqual({ telefono: true, tipo: true, acepta: true });
  });
  it("con todo, no pide nada", async () => {
    expect(await datosFaltantes(sesion({ perfil_dueno: { telefono: "5512345678" }, perfil_negocio: { tipo: "clinica" }, consentimientos: [{ documento: "terminos" }] }), "u1")).toBeNull();
  });
  it("solo pide lo que falta", async () => {
    expect(await datosFaltantes(sesion({ perfil_dueno: { telefono: "5512345678" }, consentimientos: [{ documento: "terminos" }] }), "u1")).toEqual({ telefono: false, tipo: true, acepta: false });
  });
  it("si no se pudo leer, no bloquea", async () => {
    expect(await datosFaltantes(sesion({ error: true }), "u1")).toBeNull();
  });
});
