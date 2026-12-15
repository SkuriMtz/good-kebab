import { describe, expect, it } from "vitest";
import { calcularNegocio, filaCita, filasWhatsapp } from "@/lib/estadisticas-negocio";

// Miércoles 10 de diciembre de 2025, a mediodía en Ciudad de México
const HOY = "2025-12-10";
const a = (dia: string, hora = "18:00:00") => `${dia}T${hora}Z`;

describe("Cómo va con WhatsApp y citas de verdad", () => {
  const wa = filasWhatsapp([
    // De lo más nuevo a lo más viejo, como se leen
    { telefono: "5215511111111", nombre: null, direccion: "saliente", estado: "enviado", creado_en: a("2025-12-10", "18:05:00") },
    { telefono: "5215511111111", nombre: "Ana", direccion: "entrante", estado: "respondido", creado_en: a("2025-12-10") },
    { telefono: "5215522222222", nombre: "Ana", direccion: "entrante", estado: "respondido", creado_en: a("2025-12-09") },
    { telefono: "5215522222222", nombre: null, direccion: "saliente", estado: "error", creado_en: a("2025-12-09", "18:01:00") },
    { telefono: "5215533333333", nombre: null, direccion: "entrante", estado: "sin_respuesta", creado_en: a("2025-12-08") },
  ]);

  it("cada cliente por su teléfono (aunque dos se llamen igual) y del equipo solo lo que salió", () => {
    expect(wa.map((w) => [w.clave, w.cliente, w.de])).toEqual([
      ["5215511111111", "Ana", "equipo"],
      ["5215511111111", "Ana", "cliente"],
      ["5215522222222", "Ana", "cliente"],
      ["5215533333333", "+52 55 3333 3333", "cliente"],
    ]);
    const d = calcularNegocio({ negocio: "Estudio Luna", periodo: "semana", hoy: HOY, correos: [], mensajes: [], conversaciones: [], whatsapp: wa, citas: [] });
    expect(d.canales).toEqual({ correo: false, whatsapp: true, citas: true });
    expect(d.clientes.valor).toBe(3);
    expect(d.respuestas.valor).toBe(1);
    expect(d.citas.agendadas.valor).toBe(0);
  });

  it("las citas que agendó Aura: las del periodo y la semana por día (sin las canceladas)", () => {
    const citas = [
      filaCita({ id: "1", telefono: "5215511111111", nombre: "Ana", dia: "2025-12-11", estado: "activa", creado_en: a("2025-12-09") }),
      filaCita({ id: "2", telefono: "5215522222222", nombre: null, dia: "2025-12-12", estado: "cancelada", creado_en: a("2025-12-09") }),
      // Agendada hace semanas para esta semana: cuenta en la semana, no en el periodo
      filaCita({ id: "3", telefono: "5215533333333", nombre: null, dia: "2025-12-12", estado: "activa", creado_en: a("2025-11-20") }),
    ];
    expect(citas[1]).toEqual({ cliente: "+52 55 2222 2222", dia: "2025-12-12", creado_en: a("2025-12-09"), estado: "cancelada" });
    const d = calcularNegocio({ negocio: "Estudio Luna", periodo: "semana", hoy: HOY, correos: [], mensajes: [], conversaciones: [], whatsapp: wa, citas });
    expect(d.citas.agendadas.valor).toBe(2);
    expect(d.citas.canceladas).toBe(1);
    expect(d.semana?.find((s) => s.dia === "2025-12-11")?.citas).toBe(1);
    expect(d.semana?.find((s) => s.dia === "2025-12-12")?.citas).toBe(1);
  });

  it("sin WhatsApp: «—» (null), nada inventado", () => {
    const d = calcularNegocio({ negocio: "Estudio Luna", periodo: "semana", hoy: HOY, correos: [], mensajes: [], conversaciones: [] });
    expect(d.canales.whatsapp).toBe(false);
    expect(d.citas.agendadas.valor).toBeNull();
  });
});

describe("la Agenda: cada cita como se ve", async () => {
  const { citaAgenda, hoyEn } = await import("@/lib/agenda");
  const base = { id: "1", telefono: "5215511111111", nombre: null, servicio: null, titulo: "Cita: Limpieza facial", dia: "2025-12-11", hora: "10:30", estado: "activa" as const, confirmada_en: null, recordatorio: null, recordatorio_horas: null };

  it("por confirmar, confirmó o cancelada; su nombre o su número; el servicio o el título", () => {
    expect(citaAgenda(base)).toEqual({ id: "1", dia: "2025-12-11", hora: "10:30", cliente: "+52 55 1111 1111", servicio: "Cita: Limpieza facial", estado: "por_confirmar", recordada: false });
    expect(citaAgenda({ ...base, nombre: " Ana ", servicio: "Limpieza", confirmada_en: "2025-12-10T18:00:00Z", recordatorio_horas: "enviado" })).toMatchObject({ cliente: "Ana", servicio: "Limpieza", estado: "confirmada", recordada: true });
    expect(citaAgenda({ ...base, estado: "cancelada", confirmada_en: "2025-12-10T18:00:00Z" }).estado).toBe("cancelada");
  });

  it("hoy, en la zona del negocio", () => {
    // 3 de la mañana del 11 en UTC: todavía es 10 en Ciudad de México y en Tijuana
    const t = new Date("2025-12-11T03:00:00Z");
    expect(hoyEn("America/Mexico_City", t)).toBe("2025-12-10");
    expect(hoyEn("America/Tijuana", t)).toBe("2025-12-10");
    expect(hoyEn("Europe/Madrid", t)).toBe("2025-12-11");
  });
});

describe("la Agenda no truena con una zona rara", async () => {
  const { hoyEn } = await import("@/lib/agenda");
  it("usa la del centro de México", () => {
    expect(hoyEn("Marte/Olimpo", new Date("2025-12-11T03:00:00Z"))).toBe("2025-12-10");
  });
});
