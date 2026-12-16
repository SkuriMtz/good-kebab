import { describe, expect, it } from "vitest";
import { huellaLlamada, MAX_IGUALES, responderConHerramientas, type HerramientaChat, type PeticionRonda } from "@/lib/herramientas/ciclo";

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

const ronda = (id: string, name: string, input: Record<string, unknown>) => ({ stop: "tool_use", usos: [{ id, name, input }] });

describe("freno de vueltas (capa 2): solo corta un ciclo sin fin", () => {
  it("la huella no depende del orden de los datos", () => {
    expect(huellaLlamada("x", { a: 1, b: { c: 2, d: 3 } })).toBe(huellaLlamada("x", { b: { d: 3, c: 2 }, a: 1 }));
    expect(huellaLlamada("x", { a: 1 })).not.toBe(huellaLlamada("x", { a: 2 }));
  });

  it("lo de siempre no cambia: lo mismo se puede pedir hasta 3 veces (una acción repetida o un reintento sí se hacen)", async () => {
    let acciones = 0;
    let intentos = 0;
    const mandar: HerramientaChat = { nombre: "mandar", descripcion: "", esquema: {}, fuente: "WhatsApp", estado: "", hace: true, ejecutar: async () => `mandado ${++acciones}` };
    const agendar: HerramientaChat = {
      nombre: "agendar",
      descripcion: "",
      esquema: {},
      fuente: "Agenda",
      estado: "",
      hace: true,
      ejecutar: async () => {
        if (++intentos === 1) throw new Error("se cayó la red");
        return "agendada";
      },
    };
    await responderConHerramientas({
      pedir: modelo([ronda("1", "mandar", { a: "ana" }), ronda("2", "mandar", { a: "ana" }), ronda("3", "agendar", { hora: "10" }), ronda("4", "agendar", { hora: "10" }), { stop: "end_turn" }], []),
      mensajes: [{ role: "user", content: "mándale dos veces el recordatorio a Ana y agéndala a las 10" }],
      herramientas: [mandar, agendar],
      alTexto: () => {},
      alEstado: () => {},
      senal: new AbortController().signal,
    });
    expect(acciones).toBe(2);
    expect(intentos).toBe(2);
  });

  it("desde la 4ª vez igual ya no se corre y se le dice que use lo que ya salió", async () => {
    let lecturas = 0;
    const leer: HerramientaChat = { nombre: "leer_agenda", descripcion: "", esquema: {}, fuente: "Agenda", estado: "", ejecutar: async () => `cita ${++lecturas}` };
    const vistos: PeticionRonda[] = [];
    await responderConHerramientas({
      pedir: modelo([ronda("1", "leer_agenda", { dia: "lunes" }), ronda("2", "leer_agenda", { dia: "lunes" }), ronda("3", "leer_agenda", { dia: "lunes" }), ronda("4", "leer_agenda", { dia: "lunes" }), { stop: "end_turn" }], vistos),
      mensajes: [{ role: "user", content: "¿qué tengo el lunes?" }],
      herramientas: [leer],
      alTexto: () => {},
      alEstado: () => {},
      senal: new AbortController().signal,
    });
    expect(lecturas).toBe(MAX_IGUALES);
    const ultimos = vistos[4].messages.at(-1)?.content as { content: string }[];
    expect(ultimos.map((r) => r.content).join("\n")).toMatch(/Ya pediste esto mismo 3 veces/);
  });
});
