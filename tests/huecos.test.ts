import { describe, expect, it } from "vitest";
import { cuandoTexto, horasLibres, horasParaOfrecer, intervalosValidos } from "@/lib/movimientos/huecos";
import { instanteLocal } from "@/lib/movimientos/leer";
import { leerArgs, whatsappEscribirAClientes } from "@/lib/whatsapp/escribir-primero";

const ZONA = "America/Mexico_City";
const DIA = "2026-12-17"; // jueves
const en = (hora: string) => instanteLocal(DIA, hora, ZONA)!.getTime();

describe("llenar huecos: los horarios libres de mañana", () => {
  it("revisa lo que regresa la IA del horario", () => {
    expect(intervalosValidos([{ de: "9:00", a: "14:00" }, { de: "16:00", a: "19:00" }])).toEqual([
      { de: "09:00", a: "14:00" },
      { de: "16:00", a: "19:00" },
    ]);
    expect(intervalosValidos([{ de: "14:00", a: "09:00" }, { de: "25:00", a: "26:00" }, { de: "x", a: "y" }])).toEqual([]);
    expect(intervalosValidos("cerrado")).toEqual([]);
  });

  it("cada hora en la que cabe una cita de 60 minutos sin chocar con tu agenda", () => {
    const intervalos = [
      { de: "09:00", a: "14:00" },
      { de: "16:00", a: "19:00" },
    ];
    // Ocupado de 10:00 a 11:30 y de 16:00 a 17:00
    const ocupado = [
      { inicio: en("10:00"), fin: en("11:30") },
      { inicio: en("16:00"), fin: en("17:00") },
    ];
    expect(horasLibres(intervalos, ocupado, DIA, ZONA)).toEqual(["09:00", "12:00", "13:00", "17:00", "18:00"]);
    expect(horasLibres(intervalos, [{ inicio: en("09:00"), fin: en("19:00") }], DIA, ZONA)).toEqual([]);
  });

  it("ofrece hasta 3 horas repartidas y arma el texto de la plantilla", () => {
    expect(horasParaOfrecer(["09:00", "12:00", "13:00", "17:00", "18:00"])).toEqual(["09:00", "13:00", "18:00"]);
    expect(horasParaOfrecer(["10:00"])).toEqual(["10:00"]);
    expect(cuandoTexto(DIA, ["09:00", "13:00", "18:00"])).toBe("mañana jueves a las 09:00, 13:00 o 18:00");
    expect(cuandoTexto(DIA, ["10:00"])).toBe("mañana jueves a las 10:00");
  });

  it("el mensaje: sin enlaces, siempre con tu aprobación, y no sale si ya pasó la hora", () => {
    const ANA = "5215511111111";
    expect(leerArgs({ tipo: "huecos", telefonos: [ANA], mensaje: "mañana jueves a las 10:00" }).mensaje).toBe("mañana jueves a las 10:00");
    expect(() => leerArgs({ tipo: "huecos", telefonos: [ANA], mensaje: "mañana en misitio.mx" })).toThrow(/enlaces/);
    expect(() => leerArgs({ tipo: "huecos", telefonos: [ANA], mensaje: "" })).toThrow(/cuándo/);
    expect(() => leerArgs({ tipo: "huecos", telefonos: [ANA], mensaje: "mañana jueves a las 10:00", vence: new Date(Date.now() - 60_000).toISOString() })).toThrow(/ya empezaron/);
    expect(leerArgs({ tipo: "huecos", telefonos: [ANA], mensaje: "mañana jueves a las 10:00", vence: new Date(Date.now() + 3_600_000).toISOString() }).tipo).toBe("huecos");
    expect(whatsappEscribirAClientes.hace?.categoriaDe?.({ tipo: "huecos", telefonos: [ANA], mensaje: "mañana a las 10:00" })).toBe("masivos");
    expect(whatsappEscribirAClientes.hace?.resumen({ tipo: "huecos", telefonos: [ANA, "5215522222222"], mensaje: "mañana jueves a las 10:00" }, ZONA)).toBe(
      "Escribirle por WhatsApp a 2 clientes para ofrecerle un horario libre: «Hola [nombre], en [tu negocio] tenemos espacio mañana jueves a las 10:00. ¿Te gustaría apartarlo? Contéstanos por aquí y te lo guardamos.»",
    );
  });
});
