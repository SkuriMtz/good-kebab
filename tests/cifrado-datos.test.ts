import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLUMNAS_CIFRADAS, ILEGIBLE, cifrarDato, cifrarFilas, conCifrado, descifrarDato, esColumnaJson, esDatoCifrado, esperaRespuesta } from "../src/lib/cifrado-datos";
import { AUDIO_SIN_TEXTO } from "../src/lib/whatsapp/notas-de-voz";

const LLAVE = randomBytes(32).toString("base64");
let antes: string | undefined;

beforeAll(() => {
  antes = process.env.ATENDEL_LLAVE_CIFRADO;
  process.env.ATENDEL_LLAVE_CIFRADO = LLAVE;
});
afterAll(() => {
  if (antes === undefined) delete process.env.ATENDEL_LLAVE_CIFRADO;
  else process.env.ATENDEL_LLAVE_CIFRADO = antes;
});

/** Una consulta falsa de Supabase: guarda lo que le mandan y responde con `respuesta`. */
function clienteFalso(respuesta: unknown) {
  const guardado: { tabla?: string; metodo?: string; carga?: unknown } = {};
  const consulta = (tabla: string): Record<string, unknown> => {
    const q: Record<string, unknown> = {
      select: () => q,
      eq: () => q,
      order: () => q,
      limit: () => q,
      insert: (carga: unknown) => ((guardado.tabla = tabla), (guardado.metodo = "insert"), (guardado.carga = carga), q),
      update: (carga: unknown) => ((guardado.tabla = tabla), (guardado.metodo = "update"), (guardado.carga = carga), q),
      then: (ok: (r: unknown) => unknown) => Promise.resolve(ok({ data: respuesta, error: null })),
    };
    return q;
  };
  return { cliente: { from: consulta, rpc: () => "rpc" }, guardado };
}

describe("cifrado de los datos de los clientes", () => {
  it("cifra y descifra un mensaje de WhatsApp", () => {
    const c = cifrarDato("whatsapp_mensajes", "texto", "Hola, ¿tienen cita el martes? 🙂");
    expect(esDatoCifrado(c)).toBe(true);
    expect(String(c)).not.toContain("martes");
    expect(descifrarDato("whatsapp_mensajes", "texto", c)).toBe("Hola, ¿tienen cita el martes? 🙂");
  });

  it("el mismo texto cifrado dos veces no se ve igual", () => {
    expect(cifrarDato("memoria", "texto", "Abre a las 9")).not.toBe(cifrarDato("memoria", "texto", "Abre a las 9"));
  });

  it("un texto cifrado no se puede pegar en otra columna o tabla", () => {
    const c = cifrarDato("clientes_casos", "pidio", "Una limpieza");
    expect(descifrarDato("clientes_casos", "quedo", c)).toBe(ILEGIBLE);
    expect(descifrarDato("memoria", "texto", c)).toBe(ILEGIBLE);
  });

  it("si alguien lo altera, no se lee", () => {
    const c = String(cifrarDato("memoria", "texto", "Cierra a las 7"));
    const alterado = c.slice(0, -2) + (c.endsWith("A") ? "BB" : "AA");
    expect(descifrarDato("memoria", "texto", alterado)).toBe(ILEGIBLE);
  });

  it("lo de antes (sin cifrar) se lee tal cual", () => {
    expect(descifrarDato("whatsapp_mensajes", "texto", "Mensaje viejo")).toBe("Mensaje viejo");
  });

  it("no cifra columnas fuera de la lista, vacíos, nulos, la marca del audio ni lo que pasa del largo", () => {
    expect(cifrarDato("whatsapp_mensajes", "telefono", "5215512345678")).toBe("5215512345678");
    expect(cifrarDato("whatsapp_mensajes", "texto", "")).toBe("");
    expect(cifrarDato("whatsapp_mensajes", "texto", null)).toBe(null);
    expect(cifrarDato("whatsapp_mensajes", "texto", AUDIO_SIN_TEXTO)).toBe(AUDIO_SIN_TEXTO);
    const largo = "a".repeat(COLUMNAS_CIFRADAS.memoria.texto + 1);
    expect(cifrarDato("memoria", "texto", largo)).toBe(largo);
  });

  it("cabe en lo que acepta la base (migración 0062: 6 veces el largo + 64)", () => {
    for (const [tabla, columnas] of Object.entries(COLUMNAS_CIFRADAS)) {
      for (const [columna, limite] of Object.entries(columnas)) {
        if (!Number.isFinite(limite) || esColumnaJson(tabla, columna)) continue;
        const peor = "😀".repeat(limite);
        expect(String(cifrarDato(tabla, columna, peor)).length).toBeLessThanOrEqual(6 * limite + 64);
      }
    }
  });

  it("el cliente envuelto cifra al guardar y descifra al leer", async () => {
    const c = cifrarDato("clientes_casos", "pidio", "Cotización de 3 lentes");
    const { cliente, guardado } = clienteFalso([{ id: 1, telefono: "5215512345678", pidio: c }]);
    const envuelto = conCifrado(cliente);
    await envuelto.from("clientes_casos").insert({ telefono: "5215512345678", pidio: "Cotización de 3 lentes" });
    expect(guardado.metodo).toBe("insert");
    expect((guardado.carga as { telefono: string }).telefono).toBe("5215512345678");
    expect(esDatoCifrado((guardado.carga as { pidio: string }).pidio)).toBe(true);
    const leido = (await envuelto.from("clientes_casos").select().eq().order().limit()) as unknown as { data: { pidio: string }[] };
    expect(leido.data[0].pidio).toBe("Cotización de 3 lentes");
  });

  it("los datos de una acción (JSON) se guardan como {_c} y se leen completos", () => {
    const args = { para: "ana@ejemplo.com", asunto: "Tu cita", cuerpo: "Te esperamos el martes", telefono: "5215512345678" };
    const c = cifrarDato("acciones", "args", args) as { _c: string };
    expect(Object.keys(c)).toEqual(["_c"]);
    expect(esDatoCifrado(c._c)).toBe(true);
    expect(JSON.stringify(c)).not.toContain("ana@ejemplo.com");
    expect(descifrarDato("acciones", "args", c)).toEqual(args);
    // Lo de antes (sin cifrar) se lee igual; lo alterado sale vacío: una acción sin datos no se puede hacer
    expect(descifrarDato("acciones", "args", args)).toEqual(args);
    expect(descifrarDato("acciones", "args", { _c: c._c.slice(0, -2) + "AA" })).toEqual({});
  });

  it("un correo resumido guarda si espera respuesta (con_accion) antes de cifrar la acción", () => {
    expect(esperaRespuesta("Responder confirmando la cita")).toBe(true);
    expect(esperaRespuesta("Ninguna")).toBe(false);
    expect(esperaRespuesta("ninguna acción")).toBe(false);
    expect(esperaRespuesta("Nada urgente")).toBe(false);
    expect(esperaRespuesta("  ")).toBe(false);
    expect(esperaRespuesta(null)).toBe(false);
    const fila = cifrarFilas("resumenes_correo", { negocio_id: "n1", remitente: "Ana", accion_sugerida: "Contestar hoy" }) as Record<string, unknown>;
    expect(fila.con_accion).toBe(true);
    expect(esDatoCifrado(fila.accion_sugerida)).toBe(true);
    expect(esDatoCifrado(fila.remitente)).toBe(true);
    const sin = cifrarFilas("resumenes_correo", { accion_sugerida: "Ninguna" }) as Record<string, unknown>;
    expect(sin.con_accion).toBe(false);
  });

  it("el chat, los títulos y los encargos se cifran; el tema fijo de los avisos no", () => {
    expect(esDatoCifrado(cifrarDato("mensajes", "contenido", "¿Cuántas citas tengo mañana?"))).toBe(true);
    expect(esDatoCifrado(cifrarDato("conversaciones", "titulo", "Citas de mañana"))).toBe(true);
    expect(esDatoCifrado(cifrarDato("encargos", "resultado", "Listo: 3 citas"))).toBe(true);
    expect(cifrarDato("conversaciones", "tema", "Avisos de Atendel")).toBe("Avisos de Atendel");
  });

  it("las tablas sin datos de clientes quedan igual", async () => {
    const { cliente, guardado } = clienteFalso([{ id: 1, texto: "hola" }]);
    const envuelto = conCifrado(cliente);
    await envuelto.from("tareas").insert({ texto: "hola" });
    expect(guardado.carga).toEqual({ texto: "hola" });
    expect(envuelto.rpc()).toBe("rpc");
  });
});
