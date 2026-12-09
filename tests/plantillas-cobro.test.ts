import { describe, expect, it } from "vitest";
import { hablaDeCobro } from "@/lib/acciones";
import { AJUSTES_INICIALES, AUTONOMIA_ELEGIBLE, limpiarAjustes } from "@/lib/ajustes";
import { GIROS, HUECO, plantillaDe, tieneHueco } from "@/lib/plantillas-giro";

describe("recordatorio de pago: sigue su interruptor", () => {
  it("detecta un mensaje que recuerda un pago", () => {
    expect(hablaDeCobro("Hola, Carla. Te recordamos que quedó pendiente el saldo de tu sesión.")).toBe(true);
    expect(hablaDeCobro("Tienes un pago pendiente de $500")).toBe(true);
    expect(hablaDeCobro("Falta tu pago del anticipo")).toBe(true);
    expect(hablaDeCobro("RECORDATORIO DE PAGO: sesión del martes")).toBe(true);
  });
  it("no frena un mensaje normal", () => {
    expect(hablaDeCobro("Hola, te confirmo tu cita de mañana a las 10:00.")).toBe(false);
    expect(hablaDeCobro("La limpieza cuesta $600 y dura una hora.")).toBe(false);
    expect(hablaDeCobro("")).toBe(false);
  });
});

describe("plantillas por tipo de negocio", () => {
  it("cada giro trae Reglas y 3 Rutinas, con el recordatorio de pago", () => {
    for (const g of GIROS) {
      const p = plantillaDe(g.id);
      expect(p.reglas.length).toBeGreaterThanOrEqual(4);
      expect(p.rutinas.length).toBe(3);
      expect(p.rutinas.some((r) => r.id === "pago")).toBe(true);
      expect(new Set(p.rutinas.map((r) => r.id)).size).toBe(3);
    }
  });
  it("las Rutinas siguen «Qué hace solo»: lo que no sale solo queda en la Bandeja", () => {
    for (const g of GIROS)
      for (const r of plantillaDe(g.id).rutinas) {
        expect(r.instruccion).toMatch(/según lo que elegí en «(Qué hace solo|Recordar pagos pendientes)»/);
        expect(r.instruccion).toMatch(/Bandeja para que (lo|los) apruebe/);
      }
  });
  it("no trae precios ni datos inventados: lo del negocio va en huecos", () => {
    for (const g of GIROS)
      for (const r of plantillaDe(g.id).reglas) {
        expect(r.texto).not.toMatch(/\$\s?\d/);
        if (/\$/.test(r.texto)) expect(tieneHueco(r.texto)).toBe(true);
      }
    expect(tieneHueco(`Avisar con ${HUECO} horas`)).toBe(true);
  });
});

describe("Qué hace solo: un interruptor para todo lo que manda", () => {
  it("trae los 9 que eliges, con recordar pagos, mandar a tu gente y lo de dinero en «Con aprobación» de entrada", () => {
    expect(AUTONOMIA_ELEGIBLE.map((x) => x.id)).toEqual(["preguntas", "precios", "citas", "seguimiento", "pagos", "correos", "apps", "equipo", "dinero"]);
    expect(AJUSTES_INICIALES.autonomia.pagos).toBe("pregunta");
    expect(AJUSTES_INICIALES.autonomia.equipo).toBe("pregunta");
    expect(AJUSTES_INICIALES.autonomia.dinero).toBe("pregunta");
  });
  it("lo de dinero se puede hacer automático (con advertencia en Ajustes); lo que tus Reglas no cubren sigue con candado", () => {
    expect(AUTONOMIA_ELEGIBLE.filter((x) => x.alerta).map((x) => x.id)).toEqual(["dinero"]);
    const a = limpiarAjustes({ autonomia: { preguntas: "solo", precios: "pregunta", pagos: "solo", dinero: "solo", nuevo: "solo" } }).autonomia;
    expect(a.preguntas).toBe("solo");
    expect(a.precios).toBe("pregunta");
    expect(a.pagos).toBe("solo");
    expect(a.dinero).toBe("solo");
    expect(a.nuevo).toBe("pregunta");
    expect(limpiarAjustes({ autonomia: { dinero: "otra cosa" } }).autonomia.dinero).toBe("pregunta");
  });
});

describe("mandar a tu gente pasa por la misma regla", () => {
  // Cuando lo hace por su cuenta (sin que se lo pidas), sigue «Autonomía»
  const base = { origen: "trabajo" as const, zona: "America/Mexico_City", reglas: [] };
  const equipo = (texto: string) => ({ hace: { categoria: "equipo" as const, textoQueSale: () => texto, resumen: () => "" } });
  it("con «Te pregunta», espera tu OK", async () => {
    const { porQueEspera } = await import("@/lib/acciones");
    const r = await porQueEspera(equipo("Mañana abrimos a las 9."), {}, { ...base, autonomia: { ...AJUSTES_INICIALES.autonomia }, externo: () => false });
    expect(r).not.toBeNull();
  });
  it("con «Lo hace solo» pero con algo de fuera en la plática, espera", async () => {
    const { porQueEspera } = await import("@/lib/acciones");
    const r = await porQueEspera(equipo("Mañana abrimos a las 9."), {}, { ...base, autonomia: { ...AJUSTES_INICIALES.autonomia, equipo: "solo" }, externo: () => true });
    expect(r).not.toBeNull();
  });
  it("si recuerda un pago y «Recordar pagos» pregunta, espera aunque mandar a tu gente sea solo", async () => {
    const { porQueEspera } = await import("@/lib/acciones");
    const r = await porQueEspera(equipo("Recuérdale a Carla su saldo pendiente."), {}, { ...base, autonomia: { ...AJUSTES_INICIALES.autonomia, equipo: "solo", pagos: "pregunta" }, externo: () => false });
    expect(r).toMatch(/Recordar pagos pendientes/);
  });
});

describe("lo que tú le pides se hace; solo lo pesado espera", () => {
  const chat = { origen: "chat" as const, zona: "America/Mexico_City", reglas: [], autonomia: { ...AJUSTES_INICIALES.autonomia } };
  const accion = (categoria: "equipo" | "correos" | "dinero" | "masivos" | "nuevo", texto = "Mañana abrimos a las 9.") => ({ hace: { categoria, textoQueSale: () => texto, resumen: () => "" } });
  it("en el chat, un correo o un mensaje que pediste sale aunque «Autonomía» diga «Con aprobación»", async () => {
    const { porQueEspera } = await import("@/lib/acciones");
    expect(await porQueEspera(accion("correos"), {}, { ...chat, externo: () => false })).toBeNull();
    expect(await porQueEspera(accion("equipo", "Recuérdale a Carla su saldo pendiente."), {}, { ...chat, externo: () => false })).toBeNull();
  });
  it("dinero, mensajes a varios clientes y lo nuevo siempre esperan, aunque tú lo pidas", async () => {
    const { porQueEspera } = await import("@/lib/acciones");
    for (const c of ["dinero", "masivos", "nuevo"] as const) expect(await porQueEspera(accion(c), {}, { ...chat, externo: () => false }), c).not.toBeNull();
  });
  it("si en la plática hay algo de fuera (un correo), por seguridad espera", async () => {
    const { porQueEspera } = await import("@/lib/acciones");
    expect(await porQueEspera(accion("correos"), {}, { ...chat, externo: () => true })).toMatch(/cosas de fuera/);
  });
  it("en tus Rutinas también se hace, pero pasa por tus Reglas", async () => {
    const { porQueEspera } = await import("@/lib/acciones");
    expect(await porQueEspera(accion("correos", ""), {}, { ...chat, origen: "tarea", externo: () => false })).toBeNull();
  });
});
