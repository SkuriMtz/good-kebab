import { describe, expect, it } from "vitest";
import { ErrorIncierto, esSinRespuesta, responderConHerramientas, type HerramientaChat, type PeticionRonda } from "@/lib/herramientas/ciclo";
import { ErrorArgs } from "@/lib/conexiones/http";
import { ErrorProveedor } from "@/lib/conexiones/proveedores/_comun-1";

/** Un modelo de mentira: cada ronda regresa lo que diga el guion. */
function modelo(guion: { stop: string; usos?: { id: string; name: string; input: Record<string, unknown> }[] }[], vistos: PeticionRonda[]) {
  let i = 0;
  return (p: PeticionRonda) => {
    vistos.push(JSON.parse(JSON.stringify(p)));
    const paso = guion[Math.min(i++, guion.length - 1)];
    const final = { stop_reason: paso.stop, content: (paso.usos ?? []).map((u) => ({ type: "tool_use", ...u })) };
    return { async *[Symbol.asyncIterator]() {}, finalMessage: async () => final, abort() {} } as never;
  };
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nombrado = (nombre: string) => Object.assign(new Error("x"), { name: nombre });

describe("Cortes de internet y apps lentas", () => {
  it("sabe cuándo una app no contestó (no es lo mismo que «no se hizo»)", () => {
    expect(esSinRespuesta(nombrado("TimeoutError"))).toBe(true);
    expect(esSinRespuesta(nombrado("AbortError"))).toBe(true);
    expect(esSinRespuesta(new TypeError("fetch failed"))).toBe(true);
    expect(esSinRespuesta({ status: 503 })).toBe(true);
    expect(esSinRespuesta(new ErrorProveedor("Stripe tardó demasiado", 0, true))).toBe(true);
    // Una respuesta clara de la app sí dice que no se hizo
    expect(esSinRespuesta(new ErrorProveedor("No existe", 404))).toBe(false);
    expect(esSinRespuesta(new ErrorArgs("Falta el monto"))).toBe(false);
    expect(esSinRespuesta(new TypeError("x is not a function"))).toBe(false);
    expect(esSinRespuesta(null)).toBe(false);
  });

  it("si se corta la conexión (o tocas Detener) a media acción, lo que ya salió termina; lo que solo lee se corta", async () => {
    const corte = new AbortController();
    let senalCobro: AbortSignal | null = null;
    let senalLectura: AbortSignal | null = null;
    let cobrado = false;
    const cobrar: HerramientaChat = {
      nombre: "cobrar",
      descripcion: "",
      esquema: {},
      fuente: "Stripe",
      estado: "",
      hace: true,
      ejecutar: async (_a, senal) => {
        senalCobro = senal;
        await esperar(60);
        cobrado = true;
        return "cobrado";
      },
    };
    const leer: HerramientaChat = {
      nombre: "leer",
      descripcion: "",
      esquema: {},
      fuente: "Stripe",
      estado: "",
      ejecutar: async (_a, senal) => {
        senalLectura = senal;
        await esperar(60);
        return "pagos";
      },
    };
    setTimeout(() => corte.abort(), 15);
    await responderConHerramientas({
      pedir: modelo(
        [
          {
            stop: "tool_use",
            usos: [
              { id: "1", name: "cobrar", input: { monto: 500 } },
              { id: "2", name: "leer", input: {} },
            ],
          },
          { stop: "end_turn" },
        ],
        [],
      ),
      mensajes: [{ role: "user", content: "cóbrale 500 a Ana" }],
      herramientas: [cobrar, leer],
      alTexto: () => {},
      alEstado: () => {},
      senal: corte.signal,
    });
    expect(cobrado).toBe(true);
    expect((senalCobro as AbortSignal | null)?.aborted).toBe(false);
    expect((senalLectura as AbortSignal | null)?.aborted).toBe(true);
  });

  it("si la app no contesta a tiempo, la IA sabe que NO SABE si se hizo (y no lo repite a ciegas)", async () => {
    const vistos: PeticionRonda[] = [];
    const mandar: HerramientaChat = {
      nombre: "mandar_correo",
      descripcion: "",
      esquema: {},
      fuente: "Gmail",
      estado: "",
      hace: true,
      ejecutar: async () => {
        throw new ErrorProveedor("Gmail tardó demasiado en responder. Intenta de nuevo en un momento.", 0, true);
      },
    };
    await responderConHerramientas({
      pedir: modelo([{ stop: "tool_use", usos: [{ id: "1", name: "mandar_correo", input: { para: "ana@x.com" } }] }, { stop: "end_turn" }], vistos),
      mensajes: [{ role: "user", content: "mándale el correo a Ana" }],
      herramientas: [mandar],
      alTexto: () => {},
      alEstado: () => {},
      senal: new AbortController().signal,
    });
    const resultado = (vistos[1].messages.at(-1)?.content as { content: string }[]).map((r) => r.content).join("\n");
    expect(resultado).toMatch(/NO SÉ si se hizo/);
    expect(resultado).toMatch(/No lo vuelvas a intentar/);
  });

  it("a la persona se le dice claro, sin «intenta de nuevo»", () => {
    const e = new ErrorIncierto("Stripe");
    expect(e).toBeInstanceOf(ErrorArgs);
    expect(e.paraPersona).toBe("Stripe no contestó a tiempo, así que no sé si se hizo. Revísalo en Stripe antes de volver a pedirlo.");
    expect(e.paraPersona).not.toMatch(/intenta de nuevo/i);
  });
});
