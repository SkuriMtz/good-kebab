import { afterEach, describe, expect, it, vi } from "vitest";

const vigilados: { form_id: string; titulo: string }[] = [];
const guardados: { dueno: string; id: string; titulo: string }[] = [];
vi.mock("../src/lib/conexiones/formularios-vigilados", () => ({
  ID_FORM: /^[A-Za-z0-9_-]{20,100}$/,
  MAX_VIGILADOS: 20,
  formulariosVigilados: async () => vigilados,
  vigilarFormulario: async (dueno: string, id: string, titulo: string) => {
    guardados.push({ dueno, id, titulo });
    return null;
  },
  dejarDeVigilar: async () => true,
}));
const { eventosGoogleForms, google } = await import("../src/lib/conexiones/proveedores/google");

const FORM = "1FAIpQLSf_abcdefghijklmnopqrstu";
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
  vigilados.length = 0;
  guardados.length = 0;
});

describe("Google Forms: te aviso cuando alguien llena tu formulario", () => {
  it("cada respuesta nueva de un formulario vigilado es un aviso, con nombre, correo y teléfono", async () => {
    vigilados.push({ form_id: FORM, titulo: "Citas" });
    const urls: string[] = [];
    globalThis.fetch = (async (url: string) => {
      urls.push(url);
      if (url.includes("/responses")) return json({ responses: [{ responseId: "R1", answers: { a: { questionId: "q1", textAnswers: { answers: [{ value: "Ana López" }] } }, b: { questionId: "q2", textAnswers: { answers: [{ value: "ana@x.example" }] } }, c: { questionId: "q3", textAnswers: { answers: [{ value: "55 1234 5678" }] } } } }] });
      return json({ info: { title: "Agenda tu cita" }, items: [{ title: "Tu nombre", questionItem: { question: { questionId: "q1" } } }, { title: "Correo", questionItem: { question: { questionId: "q2" } } }, { title: "Teléfono", questionItem: { question: { questionId: "q3" } } }] });
    }) as typeof fetch;
    const ev = await eventosGoogleForms({ access_token: "t" }, new AbortController().signal, "dueno-1");
    expect(ev).toEqual([
      expect.objectContaining({ id: `${FORM}:R1`, tipo: "formulario", quien: "Ana López", correo: "ana@x.example", telefono: "55 1234 5678", ref: "Agenda tu cita" }),
    ]);
    expect(urls.some((u) => u.includes("filter=timestamp"))).toBe(true);
  });
  it("sin dueño o sin formularios vigilados, nada", async () => {
    expect(await eventosGoogleForms({ access_token: "t" }, new AbortController().signal)).toEqual([]);
    expect(await eventosGoogleForms({ access_token: "t" }, new AbortController().signal, "dueno-1")).toEqual([]);
  });
  it("«avísame de este formulario» lo guarda con su título (revisa que se pueda leer)", async () => {
    globalThis.fetch = (async () => json({ info: { title: "Agenda tu cita" } })) as typeof fetch;
    const h = google.herramientas.find((x) => x.nombre === "google_forms_avisar")!;
    const ctx = { token: async () => ({ access_token: "t" }), senal: new AbortController().signal, dueno: "dueno-1" } as never;
    expect(await h.ejecutar({ formulario: `https://docs.google.com/forms/d/${FORM}/edit` }, ctx)).toMatch(/te aviso cuando alguien llene «Agenda tu cita»/);
    expect(guardados).toEqual([{ dueno: "dueno-1", id: FORM, titulo: "Agenda tu cita" }]);
    await expect(h.ejecutar({ formulario: "https://docs.google.com/forms/d/e/abc/viewform" }, ctx)).rejects.toThrow(/no parece/);
  });
});
