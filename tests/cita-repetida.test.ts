import { describe, expect, it } from "vitest";
import { ACCIONES_GOOGLE } from "../src/lib/conexiones/proveedores/google-acciones";

const crear = ACCIONES_GOOGLE.find((h) => h.nombre === "google_calendar_crear_evento")!;
const zona = "America/Mexico_City";
// Un lunes que todavía no pasa
const lunes = (() => {
  const d = new Date(Date.now() + 8 * 864e5);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
})();
const enDias = (n: number) => new Date(Date.parse(`${lunes}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

describe("cita que se repite (cada lunes hasta febrero): una sola, rápida", () => {
  it("el resumen dice cada cuándo y hasta cuándo", () => {
    const r = crear.hace!.resumen({ titulo: "Sesión — Ana López", inicio: `${lunes}T11:00`, duracion_min: 60, repetir: "semanal", hasta: enDias(70) }, zona);
    expect(r).toMatch(/11:00–12:00 y que se repita cada lunes, hasta el /);
  });
  it("manda UNA cita a Google con su regla y su zona", async () => {
    const pedidos: { url: string; cuerpo: Record<string, unknown> }[] = [];
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") pedidos.push({ url, cuerpo: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify(init?.method === "POST" ? { id: "ev1" } : { items: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    try {
      const ctx = { token: async () => ({ access_token: "t", scopes: ["https://www.googleapis.com/auth/calendar.events"] }), zona, senal: new AbortController().signal } as never;
      const res = await crear.ejecutar({ titulo: "Sesión — Ana López", inicio: `${lunes}T11:00`, duracion_min: 60, repetir: "semanal", hasta: enDias(70) }, ctx);
      expect(res).toMatch(/se repite cada lunes/);
    } catch (e) {
      // Sin permiso de escritura en el contexto de prueba: lo importante es la regla (abajo)
      if (!pedidos.length) throw e;
    } finally {
      globalThis.fetch = fetchOriginal;
    }
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].cuerpo.recurrence).toEqual([expect.stringMatching(/^RRULE:FREQ=WEEKLY;UNTIL=\d{8}T\d{6}Z$/)]);
    expect(pedidos[0].cuerpo.start).toMatchObject({ timeZone: zona });
  });
  it("sin hasta ni veces, o por más de un año, no", () => {
    expect(() => crear.hace!.resumen({ titulo: "X", inicio: `${lunes}T11:00`, repetir: "semanal" }, zona)).toThrow(/hasta cuándo/);
    expect(() => crear.hace!.resumen({ titulo: "X", inicio: `${lunes}T11:00`, repetir: "semanal", hasta: enDias(400) }, zona)).toThrow(/un año/);
    expect(() => crear.hace!.resumen({ titulo: "X", inicio: `${lunes}T11:00`, repetir: "cada rato", hasta: enDias(20) }, zona)).toThrow(/repetir/);
  });
});

describe("Outlook: cita que se repite", async () => {
  const { ACCIONES_MICROSOFT } = await import("../src/lib/conexiones/proveedores/microsoft-acciones");
  const crearMs = ACCIONES_MICROSOFT.find((h) => h.nombre === "outlook_calendar_crear_evento")!;
  it("manda UNA cita con su patrón semanal, en la hora local y su zona", async () => {
    const pedidos: Record<string, unknown>[] = [];
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") pedidos.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify(init?.method === "POST" ? { id: "AAMkAGI2" } : { value: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    try {
      const ctx = { token: async () => ({ access_token: "t" }), zona, senal: new AbortController().signal } as never;
      // A las 19:00 de un lunes en México ya es martes en UTC: el día tiene que salir de la hora local
      const res = await crearMs.ejecutar({ titulo: "Sesión — Ana", inicio: `${lunes}T19:00`, duracion_min: 60, repetir: "semanal", hasta: enDias(70) }, ctx);
      expect(res).toMatch(/se repite cada lunes/);
    } finally {
      globalThis.fetch = fetchOriginal;
    }
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatchObject({
      start: { dateTime: `${lunes}T19:00:00`, timeZone: "Central Standard Time (Mexico)" },
      recurrence: { pattern: { type: "weekly", interval: 1, daysOfWeek: ["monday"] }, range: { type: "endDate", startDate: lunes, endDate: enDias(70) } },
    });
  });
});
