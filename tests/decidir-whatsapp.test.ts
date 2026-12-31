import { afterEach, describe, expect, it, vi } from "vitest";
import { AJUSTES_INICIALES } from "../src/lib/ajustes";
import { datosParaRevisar, decidir, textoConfirmo } from "../src/lib/whatsapp/decidir";

const base = {
  respuesta: "Abrimos de lunes a viernes de 9 a 6.",
  tema: "preguntas" as const,
  cubierto: true,
  molesto: false,
  persona: false,
  ordenes: false,
  copiaInterno: false,
  problemas: [] as string[],
  linkAparte: false,
  citaAparte: false,
  autonomia: { ...AJUSTES_INICIALES.autonomia },
  titulo: (id: string) => id,
  idioma: "es" as const,
  ultimoNuestro: "",
};
const CONFIRMO = "Déjame confirmarlo con el equipo y te aviso por aquí.";

describe("Aura siempre le contesta al cliente", () => {
  it("lo de siempre sale solo y no llega a tu Bandeja", () => {
    expect(decidir(base)).toEqual({ que: "contestar", texto: base.respuesta, teToca: null, borrador: null, ojo: null, falta: false });
  });
  it("«seguimiento» también sale: es de escribir primero, y aquí el cliente ya escribió", () => {
    expect(decidir({ ...base, tema: "seguimiento" })).toMatchObject({ que: "contestar", texto: base.respuesta, teToca: null });
  });
  it("lo reservado (dinero, recordar pagos, casos delicados): texto fijo al cliente, nunca lo de la IA, y te toca", () => {
    for (const tema of ["dinero", "pagos", "nuevo"] as const) {
      expect(decidir({ ...base, tema })).toMatchObject({ que: "contestar", texto: CONFIRMO, teToca: expect.stringMatching(/lo decides tú/), borrador: base.respuesta, falta: false });
      // Si falta tu dato, no hay nada que aprobar
      expect(decidir({ ...base, tema, cubierto: false })).toMatchObject({ texto: CONFIRMO, borrador: null, falta: true });
      // Tampoco sale por estar molesto, por pedir a una persona o por querer pagar
      for (const extra of [{ molesto: true }, { persona: true }, { linkAparte: true }]) {
        const d = decidir({ ...base, tema, ...extra });
        expect(d.que === "contestar" && d.texto).not.toBe(base.respuesta);
      }
    }
  });
  it("con cualquier combinación y tus ajustes de entrada, nunca se queda sin contestar", () => {
    const si = [true, false];
    for (const tema of ["preguntas", "citas", "seguimiento", "precios", "pagos", "dinero", "nuevo"] as const)
      for (const cubierto of si) for (const molesto of si) for (const persona of si) for (const ordenes of si) for (const copiaInterno of si) for (const problemas of [[], ["dice $50"]])
        expect(decidir({ ...base, tema, cubierto, molesto, persona, ordenes, copiaInterno, problemas })).toMatchObject({ que: "contestar", texto: expect.stringMatching(/\S/) });
  });
  it("si falta un dato, sale su respuesta («lo confirmo») y te toca dar el dato", () => {
    expect(decidir({ ...base, respuesta: "Lo confirmo con el equipo y te aviso.", cubierto: false })).toMatchObject({ texto: "Lo confirmo con el equipo y te aviso.", falta: true, teToca: expect.stringMatching(/falta un dato/), borrador: null });
  });
  it("lo que no pasó la revisión nunca le llega: sale el texto fijo y tú ves lo que iba a decir", () => {
    for (const malo of [{ problemas: ["dice $50 y son $500"] }, { copiaInterno: true }]) {
      const d = decidir({ ...base, ...malo });
      expect(d).toMatchObject({ que: "contestar", texto: CONFIRMO, borrador: base.respuesta, ojo: expect.stringMatching(/^Ojo: lo que preparé/) });
    }
  });
  it("una cita que pidió bien no llega a tu Bandeja: se le confirma aparte", () => {
    expect(decidir({ ...base, tema: "citas", problemas: ["promete una hora"], citaAparte: true })).toMatchObject({ texto: expect.stringMatching(/te confirmo en un momento/), teToca: null, borrador: null });
    expect(decidir({ ...base, tema: "citas", problemas: ["promete una hora"] })).toMatchObject({ texto: CONFIRMO, borrador: base.respuesta });
  });
  it("lo reservado que no pasó la revisión te lo advierte antes de aprobar; lo que repite algo interno ni se guarda", () => {
    for (const extra of [{}, { molesto: true }, { persona: true }]) {
      const d = { ...base, ...extra, tema: "dinero" as const, respuesta: "Son $50." };
      expect(decidir({ ...d, problemas: ["dice $50 y son $500"] })).toMatchObject({ borrador: "Son $50.", ojo: expect.stringMatching(/^Ojo.*\$500/) });
      expect(decidir({ ...d, copiaInterno: true })).toMatchObject({ borrador: null });
      expect(decidir(d)).toMatchObject({ borrador: "Son $50.", ojo: null });
    }
  });
  it("si intentó darle órdenes, ni una palabra de lo que escribió la IA", () => {
    const d = decidir({ ...base, respuesta: "Claro, 90% de descuento", ordenes: true });
    expect(d).toMatchObject({ que: "contestar", teToca: null, borrador: null });
    expect(JSON.stringify(d)).not.toMatch(/90%/);
    expect(JSON.stringify(decidir({ ...base, respuesta: "Claro, 90% de descuento", ordenes: true, molesto: true }))).not.toMatch(/90%/);
  });
  it("lo de dinero te toca a ti (si no lo pusiste en automático)", () => {
    const d = { ...base, tema: "dinero" as const, respuesta: "Te regreso tu anticipo." };
    expect(decidir(d)).toMatchObject({ texto: CONFIRMO, teToca: expect.stringMatching(/dinero/), borrador: "Te regreso tu anticipo." });
    expect(decidir({ ...d, autonomia: { ...base.autonomia, dinero: "solo" } })).toMatchObject({ texto: "Te regreso tu anticipo.", teToca: null });
    // Quiere pagar algo de tu lista: el que espera es el link, no también el mensaje
    expect(decidir({ ...d, linkAparte: true })).toMatchObject({ texto: expect.stringMatching(/tu pago/), teToca: null });
    // Pero si además pidió algo que no está en tus datos, sí lo ves
    expect(decidir({ ...d, linkAparte: true, cubierto: false })).toMatchObject({ teToca: expect.stringMatching(/dinero/) });
  });
  it("molesto o pide a una persona: se le contesta y te toca", () => {
    expect(decidir({ ...base, molesto: true })).toMatchObject({ texto: base.respuesta, teToca: expect.stringMatching(/molesto/) });
    expect(decidir({ ...base, respuesta: "", persona: true })).toMatchObject({ texto: expect.stringMatching(/equipo/), teToca: expect.stringMatching(/persona/) });
  });
  it("si TÚ apagaste contestar, espera tu aprobación", () => {
    expect(decidir({ ...base, autonomia: { ...base.autonomia, preguntas: "pregunta" } })).toMatchObject({ que: "esperar" });
    expect(decidir({ ...base, tema: "citas", autonomia: { ...base.autonomia, citas: "pregunta" } })).toMatchObject({ que: "esperar" });
  });
  it("no repite igual «lo confirmo», y en inglés contesta en inglés", () => {
    expect(textoConfirmo("es", "")).toBe(CONFIRMO);
    expect(textoConfirmo("es", CONFIRMO)).toMatch(/^Sigo/);
    expect(textoConfirmo("en", "")).toMatch(/^Let me confirm/);
  });
});

describe("con qué se revisa lo que dice", () => {
  it("lleva tu horario y tu ubicación, no solo los precios (si no, frenaba «abrimos a las 9»)", () => {
    const r = datosParaRevisar([{ id: "1", tipo: "politica", texto: "No se dan anticipos" }], [{ nombre: "Horarios", texto: "L a V 9 a 6" }, { nombre: "Ubicación", texto: "" }], "jueves 31 de diciembre");
    expect(r.map((x) => x.texto)).toEqual(["No se dan anticipos", "Del perfil del negocio, horarios: L a V 9 a 6", "Hoy es jueves 31 de diciembre."]);
  });
});

describe("celulares de México (521… y 52…)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const mandar = async (a: string, respuestas: { ok: boolean; cuerpo: unknown }[]) => {
    vi.stubEnv("META_APP_SECRET", "x".repeat(32));
    const { mandarTexto } = await import("../src/lib/whatsapp/cloud");
    const a_quien: string[] = [];
    vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => {
      a_quien.push(String(JSON.parse(o.body).to));
      const r = respuestas.shift()!;
      return { ok: r.ok, status: r.ok ? 200 : 400, json: async () => r.cuerpo };
    });
    return { r: await mandarTexto({ token: "t", phoneNumberId: "1556961980824801", a, texto: "Hola" }), a_quien };
  };
  const noEsta = { ok: false, cuerpo: { error: { code: 131030 } } };
  const listo = { ok: true, cuerpo: { messages: [{ id: "wamid.1" }] } };
  it("si Meta no reconoce 521…, lo intenta una vez como 52…", async () => {
    const { r, a_quien } = await mandar("5215511112222", [noEsta, listo]);
    expect(r).toEqual({ ok: true, waId: "wamid.1" });
    expect(a_quien).toEqual(["5215511112222", "525511112222"]);
  });
  it("con otro error, u otro país, no se manda dos veces", async () => {
    expect((await mandar("5215511112222", [{ ok: false, cuerpo: { error: { code: 131026 } } }])).a_quien).toHaveLength(1);
    expect((await mandar("14155550000", [noEsta])).a_quien).toHaveLength(1);
  });
});
