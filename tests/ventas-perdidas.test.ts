import { describe, expect, it, vi } from "vitest";

/* Base de datos de mentira: quién escribió y qué citas hay */
const ANA = "5215511111111"; // escribió hace 2 días y no agendó
const LUIS = "5215522222222"; // escribió hace 2 días y ya tiene cita próxima
const CARLA = "5215533333333"; // escribió hace 3 días y agendó hace 2 semanas
const BETO = "5215544444444"; // escribió hace 20 días: fuera de la semana
const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
const responde = (tabla: string, filtros: [string, unknown][]): unknown => {
  if (tabla === "whatsapp_mensajes")
    return [
      { telefono: ANA, nombre: "Ana", creado_en: hace(2) },
      { telefono: LUIS, nombre: "Luis", creado_en: hace(2) },
      { telefono: CARLA, nombre: "Carla", creado_en: hace(3) },
      { telefono: BETO, nombre: "Beto", creado_en: hace(20) },
    ];
  if (tabla === "citas_whatsapp" && filtros.some(([k]) => k === "inicio")) return [{ telefono: LUIS }];
  if (tabla === "citas_whatsapp") return [{ telefono: CARLA }];
  if (tabla === "bajas_whatsapp") return [];
  return null;
};
const admin = {
  from(tabla: string) {
    const filtros: [string, unknown][] = [];
    const q: unknown = new Proxy(
      {},
      {
        get(_, k) {
          if (k === "then") return (ok: (v: unknown) => void) => ok({ data: responde(tabla, filtros), error: null });
          return (...a: unknown[]) => {
            if (["eq", "gte", "in"].includes(String(k))) filtros.push([String(a[0]), a[1]]);
            return q;
          };
        },
      },
    );
    return q;
  },
};
vi.mock("../src/lib/supabase/servicio", () => ({ clienteServicio: () => admin }));

describe("ventas perdidas: escribieron y no agendaron", () => {
  it("solo quien escribió en la semana y no tiene cita próxima ni reciente", async () => {
    const { quienesNoAgendaron } = await import("@/lib/whatsapp/escribir-primero");
    const r = await quienesNoAgendaron(admin as never, "dueno", 7);
    expect([...r.keys()]).toEqual([ANA]);
    expect((await quienesNoAgendaron(admin as never, "dueno", 30)).has(BETO)).toBe(true);
  });

  it("la herramienta del chat los lista con sin_cita", async () => {
    const { whatsappClientes } = await import("@/lib/whatsapp/escribir-primero");
    const texto = await whatsappClientes.ejecutar({ sin_cita: true }, { dueno: "dueno", zona: "America/Mexico_City" } as never);
    expect(texto).toContain("Escribieron en los últimos 7 días y no agendaron (1 de 1):");
    expect(texto).toContain(`Ana · ${ANA}`);
    expect(texto).not.toContain("Luis");
    const todos = await whatsappClientes.ejecutar({}, { dueno: "dueno", zona: "America/Mexico_City" } as never);
    expect(todos).toContain("Clientes que te han escrito por WhatsApp (4 de 4):");
  });
});
