import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLUMNAS_CIFRADAS, ILEGIBLE, cifrarDato, conCifrado, descifrarDato, esDatoCifrado, esperaRespuesta, formaJson, idDelPase } from "../src/lib/cifrado-datos";
import { cifrarLoViejo, filtroSinCifrar } from "../src/lib/cifrar-viejo";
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

const ANA = "11111111-1111-4111-8111-111111111111";
const BETO = "22222222-2222-4222-8222-222222222222";

/** El cliente REAL de Supabase con una red falsa: se ve exactamente qué sale hacia la base. */
function clienteReal(respuesta: (p: { metodo: string; url: URL; cuerpo: unknown }) => unknown, sesion: (() => Promise<string | null>) | null = null) {
  const pedidos: { metodo: string; url: URL; cuerpo: unknown }[] = [];
  const red = async (url: RequestInfo | URL, init?: RequestInit) => {
    const p = { metodo: init?.method ?? "GET", url: new URL(String(url)), cuerpo: init?.body ? (JSON.parse(String(init.body)) as unknown) : null };
    pedidos.push(p);
    return new Response(JSON.stringify(respuesta(p) ?? []), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const c = createClient("https://ejemplo.supabase.co", "llave", { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: red } });
  return { cliente: conCifrado(c, sesion), pedidos };
}

describe("cifrado de los datos de los clientes", () => {
  it("cifra y descifra un mensaje de WhatsApp", () => {
    const c = cifrarDato("whatsapp_mensajes", "texto", ANA, "Hola, ¿tienen cita el martes? 🙂");
    expect(esDatoCifrado(c)).toBe(true);
    expect(String(c)).not.toContain("martes");
    expect(descifrarDato("whatsapp_mensajes", "texto", ANA, c)).toBe("Hola, ¿tienen cita el martes? 🙂");
  });

  it("el mismo texto cifrado dos veces no se ve igual", () => {
    expect(cifrarDato("memoria", "texto", ANA, "Abre a las 9")).not.toBe(cifrarDato("memoria", "texto", ANA, "Abre a las 9"));
  });

  it("un texto cifrado no se puede pegar en otra columna o tabla", () => {
    const c = cifrarDato("clientes_casos", "pidio", ANA, "Una limpieza");
    expect(descifrarDato("clientes_casos", "quedo", ANA, c)).toBe(ILEGIBLE);
    expect(descifrarDato("memoria", "texto", ANA, c)).toBe(ILEGIBLE);
  });

  it("si alguien lo altera, no se lee", () => {
    const c = String(cifrarDato("memoria", "texto", ANA, "Cierra a las 7"));
    const alterado = c.slice(0, -2) + (c.endsWith("A") ? "BB" : "AA");
    expect(descifrarDato("memoria", "texto", ANA, alterado)).toBe(ILEGIBLE);
  });

  it("lo de antes (sin cifrar) se lee tal cual", () => {
    expect(descifrarDato("whatsapp_mensajes", "texto", ANA, "Mensaje viejo")).toBe("Mensaje viejo");
  });

  it("no cifra columnas fuera de la lista, vacíos, nulos, la marca del audio ni lo que pasa del largo", () => {
    expect(cifrarDato("whatsapp_mensajes", "telefono", ANA, "5215512345678")).toBe("5215512345678");
    expect(cifrarDato("whatsapp_mensajes", "texto", ANA, "")).toBe("");
    expect(cifrarDato("whatsapp_mensajes", "texto", ANA, null)).toBe(null);
    expect(cifrarDato("whatsapp_mensajes", "texto", ANA, AUDIO_SIN_TEXTO)).toBe(AUDIO_SIN_TEXTO);
    const largo = "a".repeat(COLUMNAS_CIFRADAS.memoria.texto + 1);
    expect(cifrarDato("memoria", "texto", ANA, largo)).toBe(largo);
  });

  it("cabe en lo que acepta la base (migración 0062: 6 veces el largo + 64)", () => {
    for (const [tabla, columnas] of Object.entries(COLUMNAS_CIFRADAS)) {
      for (const [columna, limite] of Object.entries(columnas)) {
        if (!Number.isFinite(limite) || formaJson(tabla, columna)) continue;
        const peor = "😀".repeat(limite);
        expect(String(cifrarDato(tabla, columna, ANA, peor)).length).toBeLessThanOrEqual(6 * limite + 64);
      }
    }
  });

  it("el texto cifrado de una cuenta no se lee en otra (aunque se filtre una copia de la base)", () => {
    const c = cifrarDato("mensajes", "contenido", ANA, "Lo que le escribí a Atendel");
    expect(descifrarDato("mensajes", "contenido", ANA, c)).toBe("Lo que le escribí a Atendel");
    expect(descifrarDato("mensajes", "contenido", BETO, c)).toBe(ILEGIBLE);
    expect(descifrarDato("mensajes", "contenido", undefined, c)).toBe(ILEGIBLE);
  });

  it("con la librería real: lo que sale hacia la base va cifrado y lo que regresa se lee", async () => {
    let guardado: Record<string, unknown> = {};
    const { cliente, pedidos } = clienteReal((p) => {
      if (p.metodo === "POST") guardado = p.cuerpo as Record<string, unknown>;
      return p.metodo === "GET" ? [{ id: 1, pidio: guardado.pidio, owner_id: ANA }] : null;
    });
    await cliente.from("clientes_casos").insert({ owner_id: ANA, telefono: "5215512345678", pidio: "Cotización de 3 lentes" });
    expect(guardado.telefono).toBe("5215512345678");
    expect(esDatoCifrado(guardado.pidio)).toBe(true);
    expect(JSON.stringify(pedidos[0].cuerpo)).not.toContain("lentes");
    const { data } = await cliente.from("clientes_casos").select("id, pidio").eq("owner_id", ANA);
    // Se pidió al dueño de más para descifrar y no aparece en el resultado
    expect(pedidos[1].url.searchParams.get("select")).toBe("id,pidio,owner_id");
    expect(data).toEqual([{ id: 1, pidio: "Cotización de 3 lentes" }]);
  });

  it("al cambiar una fila, el dueño sale del filtro (aunque venga después del update)", async () => {
    const { cliente, pedidos } = clienteReal(() => null);
    const { error } = await cliente.from("acciones").update({ estado: "hecha", resultado: "Se mandó el correo a Ana" }).eq("id", 1).eq("owner_id", ANA);
    expect(error).toBeNull();
    const cuerpo = pedidos[0].cuerpo as Record<string, unknown>;
    expect(cuerpo.estado).toBe("hecha");
    expect(descifrarDato("acciones", "resultado", ANA, cuerpo.resultado)).toBe("Se mandó el correo a Ana");
  });

  it("si no se sabe de quién es, no se manda nada (nunca sale en texto normal)", async () => {
    const { cliente, pedidos } = clienteReal(() => null);
    const { error } = await cliente.from("acciones").update({ resultado: "Algo de un cliente" }).eq("id", 1);
    expect(error?.code).toBe("sin_cifrar");
    expect(pedidos).toEqual([]);
    // Sin nada que cifrar no hace falta saberlo
    expect((await cliente.from("acciones").update({ estado: "hecha" }).eq("id", 1)).error).toBeNull();
  });

  it("con la sesión de alguien, lo que se guarda sin owner_id es de esa persona", async () => {
    const { cliente, pedidos } = clienteReal(() => null, async () => BETO);
    await cliente.from("memoria").insert({ texto: "Cierra a las 7" });
    expect(descifrarDato("memoria", "texto", BETO, (pedidos[0].cuerpo as Record<string, unknown>).texto)).toBe("Cierra a las 7");
  });

  it("varias filas de una vez, con single() y los correos resumidos (de su negocio)", async () => {
    let fila: Record<string, unknown> = {};
    const { cliente, pedidos } = clienteReal((p) => {
      if (p.metodo === "POST") fila = (p.cuerpo as Record<string, unknown>[])[0];
      return { remitente: fila.remitente, negocio_id: "n1" };
    });
    await cliente.from("resumenes_correo").insert([{ negocio_id: "n1", remitente: "Ana", accion_sugerida: "Contestar" }]);
    expect((pedidos[0].cuerpo as Record<string, unknown>[])[0].con_accion).toBe(true);
    // con_accion también va en la lista de columnas (si no, la base la ignoraría)
    expect(pedidos[0].url.searchParams.get("columns")).toContain("con_accion");
    const { data } = await cliente.from("resumenes_correo").select("remitente").limit(1).single();
    expect(data).toEqual({ remitente: "Ana" });
  });

  it("el id de la persona sale de su pase de sesión", () => {
    const pase = ["x", Buffer.from(JSON.stringify({ sub: ANA })).toString("base64url"), "y"].join(".");
    expect(idDelPase(pase)).toBe(ANA);
    expect(idDelPase("nada")).toBeNull();
    expect(idDelPase(undefined)).toBeNull();
  });

  it("lo viejo se cifra por páginas, sin atorarse, y cuenta solo lo que cambió", async () => {
    const filas = [1, 2, 3].map((n) => ({ id: `0000000${n}-0000-4000-8000-000000000000`, owner_id: ANA, contenido: n === 2 ? "" : `Mensaje ${n}` }));
    const { cliente, pedidos } = clienteReal((p) => {
      if (p.metodo !== "GET" || !p.url.pathname.endsWith("/mensajes")) return [];
      const desde = (p.url.searchParams.get("id") ?? "").replace("gt.", "");
      return filas.filter((f) => f.id > desde).slice(0, 2);
    });
    const r = await cifrarLoViejo(cliente as never, { tanda: 2 });
    expect(r.errores).toEqual([]);
    expect(r.cifradas.mensajes).toBe(2);
    const cambios = pedidos.filter((p) => p.metodo === "PATCH");
    expect(cambios).toHaveLength(2);
    for (const c of cambios) expect(esDatoCifrado((c.cuerpo as Record<string, unknown>).contenido)).toBe(true);
    expect(filtroSinCifrar("acciones")).toContain('and(args->>_c.is.null,args.neq."{}")');
    expect(filtroSinCifrar("trabajos")).toContain("partes->0->>_c.is.null");
  });

  it("al cifrar lo viejo, lo que no se pudo leer no se guarda encima (se perdería)", async () => {
    const deOtro = cifrarDato("acciones", "resumen", BETO, "Texto de Beto");
    const { cliente, pedidos } = clienteReal((p) => (p.metodo === "GET" && p.url.pathname.endsWith("/acciones") ? [{ id: "00000001-0000-4000-8000-000000000000", owner_id: ANA, args: {}, resumen: deOtro, motivo: "Es un cobro", resultado: null }] : []));
    const r = await cifrarLoViejo(cliente as never);
    expect(r.cifradas.acciones).toBe(1);
    const cambio = pedidos.find((p) => p.metodo === "PATCH")!.cuerpo as Record<string, unknown>;
    expect(Object.keys(cambio)).toEqual(["motivo"]);
  });

  it("las tablas sin id (correos vistos) se cambian por su llave completa", async () => {
    const { cliente, pedidos } = clienteReal((p) => (p.metodo === "GET" && p.url.pathname.endsWith("/correos_vistos") ? [{ mensaje_id: "m1", proveedor: "google", owner_id: ANA, de: "Ana <ana@ejemplo.com>", asunto: "Mi cita" }] : []));
    const r = await cifrarLoViejo(cliente as never);
    expect(r.cifradas.correos_vistos).toBe(1);
    const cambio = pedidos.find((p) => p.metodo === "PATCH")!;
    expect(Object.fromEntries(["owner_id", "proveedor", "mensaje_id"].map((k) => [k, cambio.url.searchParams.get(k)]))).toEqual({ owner_id: `eq.${ANA}`, proveedor: "eq.google", mensaje_id: "eq.m1" });
    expect(JSON.stringify(cambio.cuerpo)).not.toContain("ana@ejemplo.com");
  });

  it("el formato anterior, sin dueño, ya no se lee", () => {
    const c = String(cifrarDato("mensajes", "contenido", ANA, "Hola"));
    const viejo = c.replace(/^d2/, "d1");
    expect(esDatoCifrado(viejo)).toBe(false);
    expect(descifrarDato("mensajes", "contenido", BETO, viejo)).toBe(viejo);
  });

  it("las listas (pasos de un trabajo, a quién va un envío) se guardan como [{_c}]", () => {
    const partes = [{ titulo: "Clientes por recuperar", texto: "Ana López" }, { titulo: "Qué sigue", texto: "Escribirle" }];
    const c = cifrarDato("trabajos", "partes", ANA, partes) as { _c: string }[];
    expect(c).toHaveLength(1);
    expect(JSON.stringify(c)).not.toContain("Ana");
    expect(descifrarDato("trabajos", "partes", ANA, c)).toEqual(partes);
    expect(descifrarDato("trabajos", "partes", BETO, c)).toEqual([]);
    // Una lista de más de lo permitido se queda igual: la base la rechaza como siempre
    const larga = Array.from({ length: 51 }, () => ({ nombre: "x", whatsapp: "5215512345678" }));
    expect(cifrarDato("envios", "destinatarios", ANA, larga)).toBe(larga);
    expect(cifrarDato("envios", "destinatarios", ANA, [])).toEqual([]);
  });

  it("los datos de una acción (JSON) se guardan como {_c} y se leen completos", () => {
    const args = { para: "ana@ejemplo.com", asunto: "Tu cita", cuerpo: "Te esperamos el martes", telefono: "5215512345678" };
    const c = cifrarDato("acciones", "args", ANA, args) as { _c: string };
    expect(Object.keys(c)).toEqual(["_c"]);
    expect(esDatoCifrado(c._c)).toBe(true);
    expect(JSON.stringify(c)).not.toContain("ana@ejemplo.com");
    expect(descifrarDato("acciones", "args", ANA, c)).toEqual(args);
    // Lo de antes (sin cifrar) se lee igual; lo alterado sale vacío: una acción sin datos no se puede hacer
    expect(descifrarDato("acciones", "args", ANA, args)).toEqual(args);
    expect(descifrarDato("acciones", "args", ANA, { _c: c._c.slice(0, -2) + "AA" })).toEqual({});
  });

  it("un correo resumido guarda si espera respuesta (con_accion) antes de cifrar la acción", () => {
    expect(esperaRespuesta("Responder confirmando la cita")).toBe(true);
    expect(esperaRespuesta("Ninguna")).toBe(false);
    expect(esperaRespuesta("ninguna acción")).toBe(false);
    expect(esperaRespuesta("Nada urgente")).toBe(false);
    expect(esperaRespuesta("  ")).toBe(false);
    expect(esperaRespuesta(null)).toBe(false);
  });

  it("el chat, los títulos y los encargos se cifran; el tema fijo de los avisos no", () => {
    expect(esDatoCifrado(cifrarDato("mensajes", "contenido", ANA, "¿Cuántas citas tengo mañana?"))).toBe(true);
    expect(esDatoCifrado(cifrarDato("conversaciones", "titulo", ANA, "Citas de mañana"))).toBe(true);
    expect(esDatoCifrado(cifrarDato("encargos", "resultado", ANA, "Listo: 3 citas"))).toBe(true);
    expect(cifrarDato("conversaciones", "tema", ANA, "Avisos de Atendel")).toBe("Avisos de Atendel");
  });

  it("las tablas sin datos de clientes quedan igual", async () => {
    const { cliente, pedidos } = clienteReal(() => null);
    await cliente.from("tareas").insert({ texto: "hola" });
    expect(pedidos[0].cuerpo).toEqual({ texto: "hola" });
  });
});
