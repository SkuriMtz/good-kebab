import { describe, expect, it, vi } from "vitest";
import { AJUSTES_INICIALES } from "../src/lib/ajustes";

/* El revisor de intención de mentira: «sí lo pidió» solo si el dueño dijo «agéndame» */
const vistos: { pedido: readonly string[]; accion: string }[] = [];
vi.mock("../src/lib/intencion", async (orig) => ({
  ...(await orig<object>()),
  loPidioElDueno: async (pedido: readonly string[], accion: string) => {
    vistos.push({ pedido, accion });
    return pedido.some((p) => /agéndame/i.test(p)) && /cita/i.test(accion);
  },
}));
const { porQueEspera } = await import("../src/lib/acciones");

const cita = { hace: { categoria: "citas" as const, resumen: () => "Crear la cita «Corte — Ana López» el jueves 10 de diciembre a las 11:00" } };
const cobro = { hace: { categoria: "dinero" as const, resumen: () => "Crear un link de pago de $600 para Ana López" } };
const chat = { origen: "chat" as const, zona: "America/Mexico_City", reglas: [], autonomia: { ...AJUSTES_INICIALES.autonomia }, externo: () => true };

describe("con datos de fuera en la plática: lo que pediste claramente se hace", () => {
  it("si el revisor ve que tú lo pediste, se hace directo (sin «Aprobar y hacer»)", async () => {
    vistos.length = 0;
    expect(await porQueEspera(cita, {}, { ...chat, pedidoDelDueno: ["Agéndame a Ana López el jueves a las 11 para corte"] })).toBeNull();
    // El revisor solo ve lo que escribió el dueño y la acción COMPLETA (no un resumen)
    expect(vistos).toHaveLength(1);
    expect(vistos[0].pedido).toEqual(["Agéndame a Ana López el jueves a las 11 para corte"]);
    expect(JSON.parse(vistos[0].accion)).toMatchObject({ resumen: cita.hace.resumen(), datos: {} });
  });
  it("si no lo pediste (por ejemplo, salió de un correo), espera tu OK", async () => {
    expect(await porQueEspera(cita, {}, { ...chat, pedidoDelDueno: ["Resume mis correos de hoy"] })).toMatch(/cosas de fuera/);
  });
  it("sin lo que escribió el dueño (texto pegado de fuera), espera", async () => {
    expect(await porQueEspera(cita, {}, { ...chat, pedidoDelDueno: undefined })).toMatch(/cosas de fuera/);
  });
  it("un correo, enlace o teléfono que no escribiste nunca pasa directo (regla fija, sin IA)", async () => {
    vistos.length = 0;
    const args = { titulo: "Corte", invitados: ["ana@x.example", "otro@malo.example"] };
    expect(await porQueEspera(cita, args, { ...chat, pedidoDelDueno: ["Agéndame a Ana López (ana@x.example) el jueves"] })).toMatch(/cosas de fuera/);
    expect(vistos).toEqual([]);
    expect(await porQueEspera(cita, { titulo: "Corte", invitados: ["ana@x.example"] }, { ...chat, pedidoDelDueno: ["Agéndame a Ana López (ana@x.example) el jueves"] })).toBeNull();
  });
  it("lo pesado (dinero) siempre espera, aunque lo pidas", async () => {
    expect(await porQueEspera(cobro, {}, { ...chat, pedidoDelDueno: ["Agéndame a Ana y mándale su link de pago"] })).not.toBeNull();
  });
  it("fuera del chat (trabajo por su cuenta) el revisor no cuenta", async () => {
    expect(await porQueEspera(cita, {}, { ...chat, origen: "trabajo", autonomia: { ...chat.autonomia, citas: "solo" }, pedidoDelDueno: ["Agéndame a Ana"] })).toMatch(/cosas de fuera/);
  });
});
