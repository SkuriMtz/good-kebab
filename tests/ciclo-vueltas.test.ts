import { describe, expect, it } from "vitest";
import { huellaLlamada, responderConHerramientas, type HerramientaChat, type PeticionRonda } from "@/lib/herramientas/ciclo";

/** Un modelo de mentira: cada ronda regresa lo que diga el guion. */
function modelo(guion: { stop: string; usos?: { id: string; name: string; input: Record<string, unknown> }[] }[], vistos: PeticionRonda[]) {
  let i = 0;
  return (p: PeticionRonda) => {
    vistos.push(JSON.parse(JSON.stringify(p)));
    const paso = guion[Math.min(i++, guion.length - 1)];
    const final = {
      stop_reason: paso.stop,
      content: (paso.usos ?? []).map((u) => ({ type: "tool_use", ...u })),
    };
    return {
      async *[Symbol.asyncIterator]() {},
      finalMessage: async () => final,
      abort() {},
    } as never;
  };
}

describe("sin vueltas: la misma llamada no se repite en un mensaje", () => {
  it("la huella no depende del orden de los datos", () => {
    expect(huellaLlamada("x", { a: 1, b: { c: 2, d: 3 } })).toBe(huellaLlamada("x", { b: { d: 3, c: 2 }, a: 1 }));
    expect(huellaLlamada("x", { a: 1 })).not.toBe(huellaLlamada("x", { a: 2 }));
  });

  it("una consulta repetida usa lo que ya tiene y una acción nunca se hace dos veces", async () => {
    let lecturas = 0;
    let acciones = 0;
    const leer: HerramientaChat = { nombre: "leer_agenda", descripcion: "", esquema: {}, fuente: "Agenda", estado: "", ejecutar: async () => `cita ${++lecturas}` };
    const agendar: HerramientaChat = { nombre: "agendar", descripcion: "", esquema: {}, fuente: "Agenda", estado: "", hace: true, ejecutar: async () => `agendada ${++acciones}` };
    const vistos: PeticionRonda[] = [];
    await responderConHerramientas({
      pedir: modelo(
        [
          // Ronda 1: lee y agenda; además pide la misma lectura dos veces a la vez
          { stop: "tool_use", usos: [{ id: "1", name: "leer_agenda", input: { dia: "lunes" } }, { id: "2", name: "leer_agenda", input: { dia: "lunes" } }, { id: "3", name: "agendar", input: { hora: "10:00", dia: "lunes" } }] },
          // Ronda 2: otra vez lo mismo (con los datos en otro orden)
          { stop: "tool_use", usos: [{ id: "4", name: "agendar", input: { dia: "lunes", hora: "10:00" } }, { id: "5", name: "leer_agenda", input: { dia: "martes" } }] },
          { stop: "end_turn" },
        ],
        vistos,
      ),
      mensajes: [{ role: "user", content: "agenda a Ana el lunes a las 10" }],
      herramientas: [leer, agendar],
      alTexto: () => {},
      alEstado: () => {},
      senal: new AbortController().signal,
    });
    expect(lecturas).toBe(2); // lunes una vez y martes
    expect(acciones).toBe(1);
    const resultados = vistos[2].messages.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).filter((b) => (b as { type: string }).type === "tool_result") as { content: string }[];
    expect(resultados.map((r) => r.content).join("\n")).toMatch(/ya va en esta ronda/);
    expect(resultados.map((r) => r.content).join("\n")).toMatch(/YA se hizo en este mismo mensaje/);
  });

  it("una acción que falló no se reintenta igual; una consulta que falló sí", async () => {
    let lecturas = 0;
    let acciones = 0;
    const leer: HerramientaChat = {
      nombre: "leer_agenda",
      descripcion: "",
      esquema: {},
      fuente: "Agenda",
      estado: "",
      ejecutar: async () => {
        if (++lecturas === 1) throw new Error("se cayó la red");
        return "cita";
      },
    };
    const mandar: HerramientaChat = {
      nombre: "mandar",
      descripcion: "",
      esquema: {},
      fuente: "Correo",
      estado: "",
      hace: true,
      ejecutar: async () => {
        acciones++;
        throw new Error("no salió");
      },
    };
    const vistos: PeticionRonda[] = [];
    await responderConHerramientas({
      pedir: modelo(
        [
          { stop: "tool_use", usos: [{ id: "1", name: "leer_agenda", input: { dia: "lunes" } }, { id: "2", name: "mandar", input: { a: "ana" } }] },
          { stop: "tool_use", usos: [{ id: "3", name: "leer_agenda", input: { dia: "lunes" } }, { id: "4", name: "mandar", input: { a: "ana" } }] },
          { stop: "end_turn" },
        ],
        vistos,
      ),
      mensajes: [{ role: "user", content: "manda el correo a Ana" }],
      herramientas: [leer, mandar],
      alTexto: () => {},
      alEstado: () => {},
      senal: new AbortController().signal,
    });
    expect(lecturas).toBe(2);
    expect(acciones).toBe(1);
    const ultimos = vistos[2].messages.at(-1)?.content as { content: string }[];
    expect(ultimos.map((r) => r.content).join("\n")).toMatch(/no salió \(el error está arriba\)/);
  });
});
