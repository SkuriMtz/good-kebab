import { describe, expect, it } from "vitest";
import { argsCliente, elegir, CALENDARIOS, COBROS, LIBRETAS, LISTAS } from "../src/lib/movimientos/apps";
import { diaLargo, fechaAgendable, idDe, instanteLocal, leerIntenciones, limpio, linkDe, nombreLimpio, precioDelConcepto, textos } from "../src/lib/movimientos/leer";
import { herramientaPorNombre } from "../src/lib/conexiones/registro";

const ZONA = "America/Mexico_City";
// Lunes 7 de diciembre de 2026, 10:00 en la Ciudad de México
const AHORA = Date.UTC(2026, 11, 7, 16, 0);
const PRECIOS = "Limpieza dental $500. Blanqueamiento $1,200. Consulta $350.50\nHorario: lunes a viernes de 9:00 a 18:00. Tel 55 1234 5678. 10% de descuento en efectivo.";
const leer = (v: unknown) => leerIntenciones(v, { zona: ZONA, ahora: AHORA, precios: PRECIOS });
const base = { dia: "", hora: "", servicio: "", nombre: "", en_horario: false, concepto: "", monto: 0, que: "", dia_actual: "", hora_actual: "" };

describe("lo que la IA entendió del mensaje", () => {
  it("una cita con día y hora en el futuro se acepta", () => {
    const r = leer([{ ...base, tipo: "cita_nueva", dia: "2026-12-10", hora: "11:00", servicio: "Limpieza", nombre: "Ana López", en_horario: true }]);
    expect(r).toEqual([{ tipo: "cita_nueva", dia: "2026-12-10", hora: "11:00", servicio: "Limpieza", nombre: "Ana López", enHorario: true }]);
  });
  it("fechas que no existen, pasadas, muy pronto o muy lejos no se agendan", () => {
    for (const [dia, hora] of [
      ["2026-02-30", "10:00"],
      ["2026-12-06", "10:00"],
      ["2026-12-07", "10:10"],
      ["2027-12-07", "10:00"],
      ["2026-12-10", "25:00"],
      ["10/12/2026", "10:00"],
    ])
      expect(leer([{ ...base, tipo: "cita_nueva", dia, hora }]), `${dia} ${hora}`).toEqual([]);
  });
  it("la hora local respeta la zona del negocio", () => {
    expect(instanteLocal("2026-12-10", "11:00", ZONA)?.toISOString()).toBe("2026-12-10T17:00:00.000Z");
    expect(instanteLocal("2026-07-10", "11:00", "America/Tijuana")?.toISOString()).toBe("2026-07-10T18:00:00.000Z");
    expect(fechaAgendable("2026-12-07", "11:00", ZONA, AHORA)).toBe(true);
  });
  it("cobra solo con un precio que está en tu lista", () => {
    expect(leer([{ ...base, tipo: "quiere_pagar", concepto: "Blanqueamiento", monto: 1200 }])).toEqual([{ tipo: "quiere_pagar", concepto: "Blanqueamiento", monto: 1200 }]);
    // El cliente dice que cuesta 1 peso: no se cobra solo, queda como pendiente
    const r = leer([{ ...base, tipo: "quiere_pagar", concepto: "Blanqueamiento", monto: 1 }]);
    expect(r[0].tipo).toBe("pendiente");
    expect(precioDelConcepto("Consulta", 350.5, PRECIOS)).toBe(true);
    expect(precioDelConcepto("Consulta", 35, PRECIOS)).toBe(false);
  });
  it("el monto tiene que ser EL precio de ese servicio (no una hora, un teléfono ni otro servicio)", () => {
    expect(precioDelConcepto("Consulta", 9, PRECIOS)).toBe(false);
    expect(precioDelConcepto("Consulta", 18, PRECIOS)).toBe(false);
    expect(precioDelConcepto("Consulta", 5678, PRECIOS)).toBe(false);
    expect(precioDelConcepto("Consulta", 10, PRECIOS)).toBe(false);
    expect(precioDelConcepto("Limpieza dental", 1200, PRECIOS)).toBe(false);
    const lista = "Consulta completa $800; Consulta de valoración $350; Corte 250 pesos";
    expect(precioDelConcepto("Consulta completa", 800, lista)).toBe(true);
    expect(precioDelConcepto("Consulta completa", 350, lista)).toBe(false);
    expect(precioDelConcepto("Corte de cabello", 250, lista)).toBe(true);
    expect(precioDelConcepto("Pago", 800, lista)).toBe(false);
    // En un solo renglón con comas: cada precio con su servicio
    const renglon = "Limpieza $500, Blanqueamiento $2,500 y uñas acrílicas $350";
    expect(precioDelConcepto("Limpieza", 500, renglon)).toBe(true);
    expect(precioDelConcepto("Limpieza", 2500, renglon)).toBe(false);
    expect(precioDelConcepto("Uñas acrílicas", 350, renglon)).toBe(true);
    expect(precioDelConcepto("Uñas", 350, "Uñas $350")).toBe(true);
    // El precio antes del nombre
    const alReves = "$500 Limpieza, $2,500 Blanqueamiento";
    expect(precioDelConcepto("Limpieza", 500, alReves)).toBe(true);
    expect(precioDelConcepto("Limpieza", 2500, alReves)).toBe(false);
    expect(precioDelConcepto("Blanqueamiento", 2500, "$500 limpieza y $2,500 blanqueamiento")).toBe(true);
    // Dos precios para lo mismo: no se adivina
    expect(precioDelConcepto("Consulta", 350, "Consulta $350\nConsulta $800")).toBe(false);
    expect(precioDelConcepto("Corte y peinado", 300, "Corte y peinado $300")).toBe(true);
    // Lo que «no incluye» o va entre paréntesis no es el nombre de ese precio
    expect(precioDelConcepto("Blanqueamiento", 500, "Limpieza $500 (no incluye blanqueamiento)")).toBe(false);
    expect(precioDelConcepto("Blanqueamiento", 500, "Limpieza (sin blanqueamiento) $500")).toBe(false);
    expect(precioDelConcepto("Limpieza", 500, "Limpieza (sin blanqueamiento) $500")).toBe(false);
    expect(precioDelConcepto("Limpieza", 500, "Limpieza $500 (no incluye blanqueamiento)")).toBe(true);
    expect(precioDelConcepto("Corte", 250, "Corte $250 más propina")).toBe(true);
    expect(precioDelConcepto("Propina", 250, "Corte $250 más propina")).toBe(false);
    // Un precio «desde» no es un precio fijo
    expect(precioDelConcepto("Tinte", 800, "Tinte desde $800")).toBe(false);
  });
  it("uno de cada tipo y cancelar gana a mover", () => {
    const r = leer([
      { ...base, tipo: "cita_mover", dia: "2026-12-11", hora: "12:00" },
      { ...base, tipo: "cita_cancelar" },
      { ...base, tipo: "cita_cancelar" },
      { ...base, tipo: "pendiente", que: "Mandarle la factura" },
    ]);
    expect(r.map((x) => x.tipo)).toEqual(["cita_cancelar", "pendiente"]);
  });
  it("entiende cuál de sus citas quiere cambiar", () => {
    expect(leer([{ ...base, tipo: "cita_cancelar", dia_actual: "2026-12-22", hora_actual: "10:00" }])).toEqual([{ tipo: "cita_cancelar", cual: { dia: "2026-12-22", hora: "10:00" } }]);
    expect(leer([{ ...base, tipo: "cita_cancelar", dia_actual: "el viernes" }])).toEqual([{ tipo: "cita_cancelar", cual: null }]);
  });
  it("lo que no es lista o trae tipos raros se ignora", () => {
    expect(leer("cita")).toEqual([]);
    expect(leer([{ ...base, tipo: "borrar_todo" }])).toEqual([]);
  });
});

describe("textos limpios", () => {
  it("sin enlaces, correos ni símbolos de formato", () => {
    expect(limpio("Ve a https://malo.example/x y escribe a yo@malo.example **ya**", 200)).toBe("Ve a y escribe a ya");
    expect(limpio("Paga en pago-banco.mx/x o bit.ly/abc", 200)).toBe("Paga en o");
    expect(nombreLimpio("Ana <b>López</b> 555-1234")).toBe("Ana b López b -");
    expect(nombreLimpio("María José O'Brien")).toBe("María José O'Brien");
  });
  it("lo que se le contesta al cliente lo arma el código", () => {
    expect(diaLargo("2026-12-10")).toBe("jueves, 10 de diciembre");
    expect(textos.citaLista("Ana", "Limpieza", "2026-12-10", "11:00")).toBe(
      "Listo, Ana: quedó tu cita de Limpieza el jueves, 10 de diciembre a las 11:00. Si necesitas cambiarla o cancelarla, escríbenos por aquí.",
    );
    expect(textos.citaLista("", "Cita", "2026-12-10", "11:00")).toMatch(/^Listo: quedó tu cita el jueves/);
  });
  it("saca el link y el id de lo que regresan las apps", () => {
    expect(linkDe("Listo: link de pago por $500 («Limpieza»): https://buy.stripe.com/abc123.")).toBe("https://buy.stripe.com/abc123");
    expect(linkDe("Listo: link (Stripe no regresó el link)")).toBeNull();
    expect(linkDe("http://inseguro.example/x")).toBeNull();
    expect(idDe("Listo: quedó «Limpieza — Ana» el jue 10 dic, 11:00–12:00 en el Google Calendar. (id abc_123)")).toBe("abc_123");
  });
});

describe("qué app hace cada cosa", () => {
  const con = (...apps: string[]) => [{ estado: "activa", apps }];
  it("elige la primera que tienes conectada", () => {
    expect(elegir(CALENDARIOS, con("outlook_calendar", "google_calendar"))?.app).toBe("google_calendar");
    expect(elegir(CALENDARIOS, con("outlook_calendar"))?.app).toBe("outlook_calendar");
    expect(elegir(CALENDARIOS, [{ estado: "error", apps: ["google_calendar"] }])).toBeNull();
    expect(elegir(LIBRETAS, con("google_contacts", "hubspot"))?.app).toBe("hubspot");
  });
  it("todas las herramientas de las listas existen y hacen algo", () => {
    const nombres = [
      ...CALENDARIOS.flatMap((c) => [c.crear, c.mover, c.cancelar]),
      ...LIBRETAS.flatMap((l) => [l.crear, ...(l.buscar ? [l.buscar] : [])]),
      ...LISTAS.map((l) => l.crear),
      ...COBROS.map((c) => c.crear),
    ];
    for (const n of nombres) expect(herramientaPorNombre(n), n).not.toBeNull();
    for (const l of [...CALENDARIOS, ...LIBRETAS, ...LISTAS, ...COBROS]) expect(herramientaPorNombre(l.crear)?.hace, l.crear).toBeTruthy();
  });
  it("arma los datos del cliente como los pide cada app", () => {
    expect(argsCliente("zoho_crm", { nombre: "Ana", telefono: "5215511112222", nota: "" })).toEqual({ apellido: "Ana", telefono: "5215511112222" });
    expect(argsCliente("hubspot", { nombre: "Ana López", telefono: "52155", nota: "" })).toEqual({ nombre: "Ana", apellido: "López", telefono: "52155" });
    for (const l of LIBRETAS) {
      const h = herramientaPorNombre(l.crear)!;
      expect(() => h.hace!.resumen(argsCliente(l.app, { nombre: "Ana López", telefono: "5215511112222", nota: "Llegó por WhatsApp" }), ZONA), l.crear).not.toThrow();
    }
  });
});

describe("el recordatorio con plantilla (después de 24 horas)", () => {
  it("arma el texto que le llega al cliente", async () => {
    const { textoRecordatorio, PLANTILLA_RECORDATORIO } = await import("../src/lib/whatsapp/cloud");
    expect(PLANTILLA_RECORDATORIO).toMatch(/^[a-z0-9_]{1,512}$/);
    expect(textoRecordatorio(["Ana", "limpieza dental", "jueves, 10 de diciembre", "11:00"])).toBe(
      "Hola Ana, te recordamos tu cita de limpieza dental el jueves, 10 de diciembre a las 11:00. Si necesitas cambiarla o cancelarla, contéstanos por aquí.",
    );
  });
});

describe("indicaciones por servicio al agendar", () => {
  const PERFIL = [
    "- Limpieza facial: ven sin maquillaje",
    "Peeling químico: no te expongas al sol 48 horas después. Más info en https://ejemplo.com/peeling",
    "Todas: llega 10 minutos antes",
    "Notas sueltas sin dos puntos",
  ].join("\n");

  it("la del servicio que más se parece, con punto y sin enlaces", async () => {
    const { indicacionPara } = await import("@/lib/movimientos/leer");
    expect(indicacionPara("limpieza facial profunda", PERFIL)).toBe("ven sin maquillaje.");
    expect(indicacionPara("Peeling", PERFIL)).toBe("no te expongas al sol 48 horas después. Más info en.");
  });

  it("si no hay una clara, la de «Todas»; si tampoco, nada", async () => {
    const { indicacionPara } = await import("@/lib/movimientos/leer");
    expect(indicacionPara("Masaje", PERFIL)).toBe("llega 10 minutos antes.");
    expect(indicacionPara("Cita", PERFIL)).toBe("llega 10 minutos antes.");
    expect(indicacionPara("Limpieza", "Limpieza facial: sin maquillaje\nLimpieza dental: sin comer")).toBe("");
    expect(indicacionPara("Masaje", "Limpieza facial: sin maquillaje")).toBe("");
    expect(indicacionPara("Masaje", "")).toBe("");
  });

  it("va en la confirmación de la cita", async () => {
    const { textos } = await import("@/lib/movimientos/leer");
    expect(textos.citaLista("Ana", "Limpieza", "2026-12-10", "11:00", "ven sin maquillaje.")).toBe(
      "Listo, Ana: quedó tu cita de Limpieza el jueves, 10 de diciembre a las 11:00. Toma en cuenta: ven sin maquillaje. Si necesitas cambiarla o cancelarla, escríbenos por aquí.",
    );
  });
});
