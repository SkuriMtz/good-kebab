import { beforeEach, describe, expect, it, vi } from "vitest";

/* ---------- Base de datos de mentira ---------- */
type Llamada = { tabla: string; op: string; datos?: unknown; filtros: [string, unknown][] };
const llamadas: Llamada[] = [];
const ANA = "5215511111111";
const LUIS = "5215522222222"; // pidió su baja
const CARLA = "5215533333333"; // ya recibió uno esta semana
const responde = (l: Llamada): unknown => {
  if (l.tabla === "whatsapp_numeros") return { phone_number_id: "1234567", waba_id: "7654321" };
  if (l.tabla === "bajas_whatsapp") return [{ telefono: LUIS }];
  if (l.tabla === "whatsapp_mensajes" && l.op === "select" && l.filtros.some(([k]) => k === "plantilla")) return [{ telefono: CARLA }];
  if (l.tabla === "whatsapp_mensajes" && l.op === "select")
    return [
      { telefono: ANA, nombre: "Ana López", creado_en: "2026-12-01T10:00:00Z" },
      { telefono: LUIS, nombre: "Luis", creado_en: "2026-12-01T09:00:00Z" },
      { telefono: CARLA, nombre: "Carla", creado_en: "2026-12-01T08:00:00Z" },
    ];
  return null;
};
const admin = {
  from(tabla: string) {
    const l: Llamada = { tabla, op: "select", filtros: [] };
    const q: unknown = new Proxy(
      {},
      {
        get(_, k) {
          if (k === "then") {
            llamadas.push(l);
            return (ok: (v: unknown) => void) => ok({ data: responde(l), error: null });
          }
          return (...a: unknown[]) => {
            const n = String(k);
            if (["insert", "update", "upsert", "delete"].includes(n)) {
              l.op = n;
              l.datos = a[0];
            } else if (["eq", "gte", "in"].includes(n)) l.filtros.push([String(a[0]), a[1]]);
            return q;
          };
        },
      },
    );
    return q;
  },
};
const DUENO = "11111111-1111-4111-8111-111111111111";

let estado = "aprobada";
const creadas: string[] = [];
const mandados: { a: string; variables: readonly string[] }[] = [];
vi.mock("../src/lib/supabase/servicio", () => ({ clienteServicio: () => admin }));
vi.mock("../src/lib/seguridad", async (orig) => ({ ...(await orig<object>()), pasarLimite: async () => true }));
vi.mock("../src/lib/cuenta", () => ({ cargarCuenta: async () => ({ negocio: "Clínica Sonrisa" }) }));
vi.mock("../src/lib/whatsapp/cloud", async (orig) => ({
  ...(await orig<object>()),
  estadoPlantilla: async () => estado,
  crearPlantilla: async (_t: string, _w: string, def: { nombre: string }) => {
    creadas.push(def.nombre);
    return true;
  },
  mandarPlantilla: async (o: { a: string; variables: readonly string[] }) => {
    mandados.push({ a: o.a, variables: o.variables });
    return { ok: true, waId: `wamid.${o.a}` };
  },
}));

const { esBaja, enlaceResena, leerArgs, primerNombre, whatsappEscribirAClientes, whatsappClientes } = await import("../src/lib/whatsapp/escribir-primero");
const ctx = { token: async () => ({ access_token: "x", extra: {} }), senal: AbortSignal.timeout(5000), dueno: DUENO };

beforeEach(() => {
  llamadas.length = 0;
  creadas.length = 0;
  mandados.length = 0;
  estado = "aprobada";
});

describe("Escribirle primero a tus clientes", () => {
  it("reconoce cuando un cliente pide su baja, y solo entonces", () => {
    for (const t of ["BAJA", "Ya no quiero mensajes", "stop", "No me manden más mensajes", "ya no quiero recibir promociones."]) expect(esBaja(t), t).toBe(true);
    for (const t of ["¿Tienen baja de precio?", "quiero una cita", "dame de baja la cita del jueves y agéndame otra", "Hola"]) expect(esBaja(t), t).toBe(false);
  });

  it("solo acepta enlaces de reseñas de Google o Facebook", () => {
    expect(enlaceResena("https://g.page/r/abc123/review")).toBe("https://g.page/r/abc123/review");
    expect(enlaceResena("https://search.google.com/local/writereview?placeid=x")).not.toBeNull();
    for (const mal of ["http://g.page/r/abc/review", "https://g.page.example.com/x", "https://evil.example/review", "javascript:alert(1)", "https://user:pw@g.page/x"]) expect(enlaceResena(mal), mal).toBeNull();
  });

  it("revisa lo que pide: el aviso sin enlaces y la reseña con su enlace", () => {
    expect(() => leerArgs({ tipo: "aviso", todos: true, mensaje: "Promo en misitio.mx" })).toThrow(/enlaces/);
    expect(() => leerArgs({ tipo: "aviso", todos: true, mensaje: "Ve https://x.example" })).toThrow(/enlaces/);
    expect(() => leerArgs({ tipo: "resena", telefonos: [ANA] })).toThrow(/enlace/);
    expect(() => leerArgs({ tipo: "regreso" })).toThrow(/a quién/);
    expect(leerArgs({ tipo: "regreso", telefonos: ["+52 1 55 1111 1111"] }).telefonos).toEqual([ANA]);
  });

  it("a varios clientes o un aviso: siempre con tu aprobación", () => {
    const cat = whatsappEscribirAClientes.hace!.categoriaDe!;
    expect(cat({ tipo: "regreso", telefonos: [ANA] })).toBe("seguimiento");
    expect(cat({ tipo: "regreso", telefonos: [ANA, CARLA] })).toBe("masivos");
    expect(cat({ tipo: "resena", todos: true })).toBe("masivos");
    expect(cat({ tipo: "aviso", telefonos: [ANA], mensaje: "Cerramos el lunes." })).toBe("masivos");
  });

  it("el nombre del cliente va limpio y solo el primero", () => {
    expect(primerNombre("Ana López")).toBe("Ana");
    expect(primerNombre("<b>Luis</b> x")).toBe("bLuisb");
    expect(primerNombre("{{1}}")).toBe("");
  });

  it("la primera vez le pide a Meta la plantilla y no manda nada", async () => {
    estado = "no_existe";
    const r = await whatsappEscribirAClientes.ejecutar({ tipo: "regreso", todos: true }, ctx);
    expect(creadas).toEqual(["atendel_te_esperamos"]);
    expect(mandados).toEqual([]);
    expect(r).toMatch(/le pedí a Meta/);
  });

  it("con la plantilla aprobada: nunca a quien pidió su baja ni a quien ya recibió uno esta semana", async () => {
    const r = await whatsappEscribirAClientes.ejecutar({ tipo: "regreso", todos: true }, ctx);
    expect(mandados).toEqual([{ a: ANA, variables: ["Ana", "Clínica Sonrisa"] }]);
    expect(r).toMatch(/1 cliente/);
    expect(r).toMatch(/1 pidieron no recibir mensajes/);
    expect(r).toMatch(/1 ya recibieron uno/);
    const guardado = llamadas.find((l) => l.tabla === "whatsapp_mensajes" && l.op === "insert")?.datos as Record<string, unknown>;
    expect(guardado).toMatchObject({ owner_id: DUENO, telefono: ANA, direccion: "saliente", plantilla: "atendel_te_esperamos" });
  });

  it("a un número que nunca le escribió al negocio no le escribe", async () => {
    const r = await whatsappEscribirAClientes.ejecutar({ tipo: "regreso", telefonos: ["5215599999999"] }, ctx);
    expect(mandados).toEqual([]);
    expect(r).toMatch(/no te han escrito/);
  });

  it("la lista de clientes marca a quien pidió su baja", async () => {
    const r = await whatsappClientes.ejecutar({}, ctx);
    expect(r).toContain(`Luis · ${LUIS}`);
    expect(r).toMatch(/Luis · \d+ · escribió el .+ · pidió no recibir mensajes/);
  });
});
