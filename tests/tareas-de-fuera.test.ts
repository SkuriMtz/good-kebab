import { describe, expect, it } from "vitest";
import { herramientaProgramar } from "../src/lib/tareas";

/** Lo que se guarda al programar una Rutina desde el chat. */
async function programar(turno: { externo: boolean; contexto?: boolean }) {
  const filas: Record<string, unknown>[] = [];
  const base = { from: () => ({ insert: async (f: Record<string, unknown>) => (filas.push(f), { error: null }) }) };
  await herramientaProgramar(base as never, "dueno-1", "America/Mexico_City", turno).ejecutar(
    { titulo: "Resumen", instruccion: "Mándale el resumen a ana@ejemplo.com", tipo: "diaria", hora: "09:00" },
    new AbortController().signal,
  );
  return filas[0];
}

describe("Rutinas pedidas en el chat", () => {
  it("con correos o datos de apps a la vista, queda pausada y marcada: activarla no la vuelve «palabras del dueño»", async () => {
    expect(await programar({ externo: true })).toMatchObject({ activa: false, de_fuera: true, owner_id: "dueno-1" });
    expect(await programar({ externo: false, contexto: true })).toMatchObject({ activa: false, de_fuera: true });
  });
  it("en un chat limpio, corre sola y cuenta como lo que tú pediste", async () => {
    expect(await programar({ externo: false })).toMatchObject({ activa: true, de_fuera: false });
  });
});
