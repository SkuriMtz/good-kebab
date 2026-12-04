import { describe, expect, it } from "vitest";
import { avisoParaChat, esSuManana, horaLocal, leerHallazgos, normalizarUrl, pedidoDelNegocio, textoParaWhatsapp } from "@/lib/afuera";
import { GRUPOS_AVISO, avisoApagado, limpiarAjustes } from "@/lib/ajustes";
import { AVISOS } from "@/lib/notificar";

describe("lo de afuera: el texto que sale por WhatsApp", () => {
  it("deja pasar un titular normal", () => {
    expect(textoParaWhatsapp("Pronostican lluvias fuertes en la CDMX el jueves y el viernes por la tarde.")).toBe(
      "Pronostican lluvias fuertes en la CDMX el jueves y el viernes por la tarde.",
    );
  });

  it("no deja pasar enlaces, correos, dominios ni teléfonos", () => {
    expect(textoParaWhatsapp("Revisa https://sat-avisos.example antes del viernes")).toBeNull();
    expect(textoParaWhatsapp("Nueva regla del SAT, detalles en www.sat-falso.com")).toBeNull();
    expect(textoParaWhatsapp("Escribe a soporte@banco-falso.mx para tu reembolso")).toBeNull();
    expect(textoParaWhatsapp("Corte de agua el lunes; informes en atencion.sacmex.gob.mx")).toBeNull();
    expect(textoParaWhatsapp("Aviso de corte de luz: informes al 55 1234 5678 hoy")).toBeNull();
  });

  it("no deja pasar lo que pide algo (llamar, entrar, dar un código)", () => {
    expect(textoParaWhatsapp("Llama hoy para no perder tu registro ante el SAT")).toBeNull();
    expect(textoParaWhatsapp("Verifica tu cuenta para seguir recibiendo pagos con tarjeta")).toBeNull();
    expect(textoParaWhatsapp("Comparte tu código de verificación con el asesor del banco")).toBeNull();
    expect(textoParaWhatsapp("Ganaste un premio por ser cliente frecuente de tu proveedor")).toBeNull();
  });

  it("no deja pasar textos vacíos o muy cortos", () => {
    expect(textoParaWhatsapp("")).toBeNull();
    expect(textoParaWhatsapp("Lluvia")).toBeNull();
    expect(textoParaWhatsapp(42)).toBeNull();
  });
});

describe("lo de afuera: lo que entregó la IA", () => {
  const urls = ["https://www.ejemplo-noticias.mx/cdmx/lluvias-jueves/", "https://diario.example/salud/nueva-norma?utm=1"];
  const hoy = "2026-12-04";
  const bueno = {
    titular: "Pronostican lluvias fuertes en la CDMX el jueves por la tarde.",
    por_que: "Puede haber cancelaciones y retrasos en las citas de la tarde.",
    que_hacer: "Confirma las citas del jueves un día antes.",
    fecha: "2026-12-03",
    fuente: "Ejemplo Noticias",
    url: "http://ejemplo-noticias.mx/cdmx/lluvias-jueves",
  };

  it("solo cuenta lo que salió de verdad en las búsquedas", () => {
    const r = leerHallazgos({ hallazgos: [bueno, { ...bueno, url: "https://inventado.example/nota" }] }, urls, hoy);
    expect(r).toHaveLength(1);
    expect(r[0].host).toBe("ejemplo-noticias.mx");
    expect(r[0].url).toBe("ejemplo-noticias.mx/cdmx/lluvias-jueves");
  });

  it("máximo 2, sin repetir la misma nota y sin noticias viejas", () => {
    const otra = { ...bueno, titular: "Nueva norma de salud para consultorios a partir de enero.", url: "https://diario.example/salud/nueva-norma" };
    const vieja = { ...bueno, fecha: "2026-11-01", url: "https://diario.example/salud/nueva-norma" };
    expect(leerHallazgos({ hallazgos: [bueno, bueno, otra, otra] }, urls, hoy)).toHaveLength(2);
    expect(leerHallazgos({ hallazgos: [vieja] }, urls, hoy)).toHaveLength(0);
  });

  it("aguanta respuestas raras", () => {
    expect(leerHallazgos(null, urls, hoy)).toEqual([]);
    expect(leerHallazgos({ hallazgos: "nada" }, urls, hoy)).toEqual([]);
    expect(leerHallazgos({ hallazgos: [{ titular: "corto", por_que: "x", url: urls[0] }] }, urls, hoy)).toEqual([]);
  });

  it("lo que se muestra en el chat pasa por los mismos filtros que el WhatsApp", () => {
    // Un porqué con enlace o teléfono: ese aviso no sale
    expect(leerHallazgos({ hallazgos: [{ ...bueno, por_que: "Lee [esto](https://malo.example) antes de abrir." }] }, urls, hoy)).toEqual([]);
    expect(leerHallazgos({ hallazgos: [{ ...bueno, por_que: "Para reprogramar, informes al 55 1234 5678 hoy." }] }, urls, hoy)).toEqual([]);
    // Una sugerencia que pide algo se quita; una fuente con dominio se cambia por el sitio verificado
    const [h] = leerHallazgos({ hallazgos: [{ ...bueno, que_hacer: "Llama al 800 123 4567 para tu reembolso", fuente: "noticias-falsas.com" }] }, urls, hoy);
    expect(h.que_hacer).toBe("");
    expect(h.fuente).toBe("ejemplo-noticias.mx");
    const chat = avisoParaChat(h);
    expect(chat).not.toMatch(/\d{3}\s?\d{3}\s?\d{4}|https?:|\]\(/);
    expect(avisoParaChat(leerHallazgos({ hallazgos: [bueno] }, urls, hoy)[0])).toContain("Fuente: Ejemplo Noticias (ejemplo-noticias.mx), 2026-12-03.");
  });

  it("normaliza las direcciones", () => {
    expect(normalizarUrl("https://www.Ejemplo.mx/a/b/?x=1#y")).toEqual({ clave: "ejemplo.mx/a/b", host: "ejemplo.mx" });
    expect(normalizarUrl("javascript:alert(1)")).toBeNull();
    expect(normalizarUrl("https://localhost/x")).toBeNull();
  });
});

describe("lo de afuera: cuándo y con qué", () => {
  it("la mañana es de 8 a 12, a su hora", () => {
    const ahora = new Date("2026-12-04T15:30:00Z"); // 9:30 en la Ciudad de México
    expect(horaLocal("America/Mexico_City", ahora)).toEqual({ dia: "2026-12-04", hora: 9 });
    expect(esSuManana(9)).toBe(true);
    expect(esSuManana(7)).toBe(false);
    expect(esSuManana(12)).toBe(false);
    // Una zona que no existe usa la de la Ciudad de México
    expect(horaLocal("Marte/Olympus", ahora).hora).toBe(9);
  });

  it("sin ubicación o sin saber a qué se dedica, no se busca", () => {
    expect(pedidoDelNegocio({ tipo: "dentista", ubicacion: "" }, "Estudio Luna", "2026-12-04", [])).toBeNull();
    expect(pedidoDelNegocio({ ubicacion: "Coyoacán, CDMX" }, "Estudio Luna", "2026-12-04", [])).toBeNull();
    const p = pedidoDelNegocio({ tipo: "dentista", ubicacion: "Coyoacán, CDMX" }, "Estudio Luna", "2026-12-04", ["Lluvias el jueves"]);
    expect(p).toContain("Tipo: Consultorio dental");
    expect(p).toContain("Dónde está: Coyoacán, CDMX");
    expect(p).toContain("- Lluvias el jueves");
  });

  it("es un aviso importante que se puede apagar en Ajustes", () => {
    expect(AVISOS.afecta_negocio.nivel).toBe("importante");
    expect(GRUPOS_AVISO.some((g) => g.id === "afuera" && (g.tipos as readonly string[]).includes("afecta_negocio"))).toBe(true);
    const aj = limpiarAjustes({ avisos: { apagados: ["afuera"] } });
    expect(avisoApagado(aj.avisos, "afecta_negocio")).toBe(true);
  });
});
