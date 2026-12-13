import { describe, expect, it } from "vitest";
import { elegirModelo } from "../src/lib/elegir-modelo";

const max = { modelos: ["rapido", "avanzado"] as const };
const free = { modelos: ["rapido"] as const };
const libre = { sesion: { usado: 0, limite: 100, reinicia: null }, semana: { usado: 0, limite: 100, reinicia: null } };

describe("elegirModelo", () => {
  it("lo de todos los días va con Rápido", () => {
    expect(elegirModelo({ mensaje: "¿Qué citas tengo mañana?", plan: max, uso: libre })).toBe("rapido");
    expect(elegirModelo({ mensaje: "Contéstale a Mariana que sí hay lugar el jueves", plan: max, uso: libre })).toBe("rapido");
  });
  it("lo pesado va con Avanzado si el plan lo trae", () => {
    expect(elegirModelo({ mensaje: "Analiza mis ventas del mes y compáralas con el anterior", plan: max, uso: libre })).toBe("avanzado");
    expect(elegirModelo({ mensaje: "Hazme un reporte en Excel de mis clientes", plan: max, uso: libre })).toBe("avanzado");
    expect(elegirModelo({ mensaje: "Revisa este contrato", plan: max, uso: libre })).toBe("avanzado");
    expect(elegirModelo({ mensaje: "x".repeat(1300), plan: max, uso: libre })).toBe("avanzado");
  });
  it("Free siempre Rápido", () => {
    expect(elegirModelo({ mensaje: "Analiza mis ventas", plan: free, uso: libre })).toBe("rapido");
  });
  it("con voz, siempre Rápido", () => {
    expect(elegirModelo({ mensaje: "Analiza mis ventas", plan: max, uso: libre, voz: true })).toBe("rapido");
  });
  it("si ya va muy usado el límite, cuida lo que queda", () => {
    const usado = { ...libre, sesion: { usado: 75, limite: 100, reinicia: null } };
    expect(elegirModelo({ mensaje: "Analiza mis ventas", plan: max, uso: usado })).toBe("rapido");
  });
  it("no se confunde con palabras que contienen otras", () => {
    expect(elegirModelo({ mensaje: "¿Me reportas cómo va lo de hoy?", plan: max, uso: libre })).toBe("rapido");
  });
});

describe("hacer cosas en las apps: Sonnet donde el plan lo trae", async () => {
  const { pideHacer, modeloQueHace } = await import("../src/lib/elegir-modelo");
  const { PLAN_POR_ID, MODELOS, MODELO_HACER } = await import("../src/lib/planes");
  const { ahoraEn } = await import("../src/lib/ahora");
  it("distingue pedir que haga algo de solo platicar", () => {
    expect(pideHacer("Agéndame a Ana López el jueves a las 11")).toBe(true);
    expect(pideHacer("Mándale un correo a Luis con la cotización")).toBe(true);
    expect(pideHacer("Cancela la cita de mañana")).toBe(true);
    expect(pideHacer("hola, ¿cómo estás?")).toBe(false);
    expect(pideHacer("¿Qué horario tenemos los sábados?")).toBe(false);
  });
  it("Sonnet para hacer en planes con Avanzado; Rápido en el gratis; Avanzado para lo pesado", () => {
    expect(modeloQueHace({ mensaje: "Agenda a Ana", plan: PLAN_POR_ID.one })).toEqual(MODELO_HACER);
    expect(modeloQueHace({ mensaje: "Agenda a Ana", plan: PLAN_POR_ID.free })).toEqual(MODELOS.rapido);
    expect(modeloQueHace({ mensaje: "Haz un reporte de ventas y compáralo", plan: PLAN_POR_ID.one })).toEqual(MODELOS.avanzado);
    // Con el límite casi lleno, cuida lo que queda
    const casiLleno = { sesion: { usado: 90, limite: 100, reinicia: null }, semana: { usado: 10, limite: 100, reinicia: null } };
    expect(modeloQueHace({ mensaje: "Agenda a Ana", plan: PLAN_POR_ID.one, uso: libre })).toEqual(MODELO_HACER);
    expect(modeloQueHace({ mensaje: "Agenda a Ana", plan: PLAN_POR_ID.one, uso: casiLleno }).api).toBe("claude-haiku-5-5");
  });
  it("la IA sabe qué día es (en la zona del negocio)", () => {
    expect(ahoraEn("America/Mexico_City", new Date("2026-12-13T18:30:00Z"))).toMatch(/^AHORA: domingo, 13 de diciembre de 2026, 12:30/);
  });
});
