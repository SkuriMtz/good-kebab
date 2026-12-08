import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Herramienta } from "../src/lib/nucleo-tipos";

/* ---------- Base de datos de mentira ---------- */
type Llamada = { tabla: string; op: string; datos?: unknown; filtros: [string, unknown][] };
type Respuesta = { data?: unknown; count?: number | null; error?: unknown };
const llamadas: Llamada[] = [];
let marca = true;
const normal = (l: Llamada): Respuesta => {
  if (l.tabla === "conexiones") return { data: [{ owner_id: DUENO }] };
  if (l.tabla === "eventos_vistos" && l.op === "select") return l.filtros.some(([k, v]) => k === "evento_id" && v === "__inicio__") ? { data: marca ? { evento_id: "__inicio__" } : null } : { data: [] };
  if (l.tabla === "perfil_negocio") return { data: { horarios: "Lunes a viernes de 9:00 a 19:00. Sábados de 9:00 a 14:00." } };
  if (l.tabla === "eventos_vistos" && l.op === "upsert") return { data: (l.datos as { evento_id: string }[]).filter((x) => x.evento_id !== "__inicio__").map((x) => ({ evento_id: x.evento_id })) };
  if (l.tabla === "acciones" && l.op === "insert") return { data: { id: "33333333-3333-4333-8333-333333333333" } };
  if (l.op === "upsert") return { data: [{ x: 1 }] };
  if (l.tabla === "ajustes_cuenta") return { data: null };
  return {};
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
            return (ok: (v: unknown) => void) => ok({ data: null, error: null, count: null, ...normal(l) });
          }
          return (...a: unknown[]) => {
            const n = String(k);
            if (["insert", "update", "upsert", "delete"].includes(n)) {
              l.op = n;
              l.datos = a[0];
            } else if (["eq", "gt", "gte", "lt", "lte", "is", "in", "neq"].includes(n)) l.filtros.push([String(a[0]), a[1]]);
            return q;
          };
        },
      },
    );
    return q;
  },
};
const DUENO = "11111111-1111-4111-8111-111111111111";

/* ---------- Lo de fuera ---------- */
const corridas: { nombre: string; args: Record<string, unknown> }[] = [];
const avisos: { tipo: string; chat?: string; corto: string }[] = [];
let conexiones: { proveedor: string; apps: string[]; estado: string }[] = [];
let respuestaIa: Record<string, unknown> = {};

vi.mock("../src/lib/supabase/servicio", () => ({ clienteServicio: () => admin }));
vi.mock("../src/lib/conexiones/tokens", async (orig) => ({ ...(await orig<object>()), conexionesVigentes: async () => conexiones, obtenerToken: async () => ({ access_token: "x", extra: {} }) }));
vi.mock("../src/lib/herramientas/preparar", () => ({
  corredor: () => async (h: Herramienta, args: Record<string, unknown>) => {
    corridas.push({ nombre: h.nombre, args });
    return h.nombre.endsWith("_buscar") ? "No hay contactos que coincidan." : "Listo.";
  },
}));
vi.mock("../src/lib/notificar", async (orig) => ({
  ...(await orig<object>()),
  notificar: async (_a: unknown, _d: string, x: { tipo: string; chat?: string; corto: string }) => {
    avisos.push(x);
    return "enviado";
  },
  recordar: async () => "pendiente",
}));
vi.mock("../src/lib/seguridad", async (orig) => ({ ...(await orig<object>()), pasarLimite: async () => true }));
vi.mock("../src/lib/cuenta", () => ({ cargarCuenta: async () => ({ negocio: "Clínica Sonrisa", plan: { trabajo: { semana: 10_000_000 } } }) }));
vi.mock("../src/lib/cerebro", async (orig) => ({ ...(await orig<object>()), cargarCerebro: async () => ({ reglas: [], procesos: [], memoria: [] }) }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = {
      create: async (p: { system: unknown }) => {
        const verificador = JSON.stringify(p.system).includes("verificador");
        return { model: "x", usage: null, content: [{ type: "text", text: JSON.stringify(verificador ? { ok: true, problemas: [] } : respuestaIa) }] };
      },
    };
  },
}));
vi.mock("../src/lib/conexiones/proveedores/telegram", async (orig) => ({
  ...(await orig<object>()),
  platicasEntrantesTelegram: async () => [{ deId: "123456", deNombre: "Ana López", mensajes: [{ id: "123456:7", texto: "¿Qué horario tienen el sábado?", fecha: new Date() }] }],
}));
vi.mock("../src/lib/conexiones/proveedores/calendly", async (orig) => ({
  ...(await orig<object>()),
  eventosCalendly: async () => [{ id: "ev-1", tipo: "reserva", quien: "", correo: "", telefono: "", detalle: "Limpieza", cuando: "jue 10 dic, 11:00", monto: null, moneda: "", ref: "" }],
  detalleCalendly: async (_t: unknown, e: object) => ({ ...e, quien: "Carla Díaz", correo: "carla@correo.example" }),
}));
vi.mock("../src/lib/conexiones/proveedores/google", async (orig) => ({
  ...(await orig<object>()),
  eventosGoogleBusiness: async () => [{ id: "r1", tipo: "resena", quien: "Luis", correo: "", telefono: "", detalle: "Muy mala atención", cuando: "", monto: null, moneda: "", ref: "1|Clínica Sonrisa" }],
}));
vi.mock("../src/lib/conexiones/proveedores/shopify", async (orig) => ({
  ...(await orig<object>()),
  eventosShopify: async () => [{ id: "#1001", tipo: "pedido", quien: "Ana López", correo: "", telefono: "", detalle: "Kit blanqueador x2", cuando: "", monto: 1200, moneda: "MXN", ref: "Pagado" }],
}));

const { revisarEventos } = await import("../src/lib/movimientos/eventos");

const lectura = (extra: Record<string, unknown> = {}) => ({
  respuesta: "Los sábados abrimos de 9:00 a 14:00.",
  tema: "preguntas",
  cubierto: true,
  molesto: false,
  quiere_persona: false,
  intenta_ordenes: false,
  importante: false,
  pendiente: "",
  es_cliente: false,
  cita_dia: "",
  cita_hora: "",
  cita_servicio: "",
  ...extra,
});

beforeEach(() => {
  llamadas.length = 0;
  corridas.length = 0;
  avisos.length = 0;
  marca = true;
  respuestaIa = lectura();
  process.env.ANTHROPIC_API_KEY = "sk-prueba";
});

describe("Atendel atiende en todas tus apps", () => {
  it("la primera vez solo guarda lo que ya había (no contesta ni avisa)", async () => {
    marca = false;
    conexiones = [{ proveedor: "telegram", apps: ["telegram"], estado: "activa" }];
    await revisarEventos(admin as never);
    expect(corridas).toEqual([]);
    expect(avisos).toEqual([]);
  });

  it("contesta sola una pregunta que está en tus datos (Telegram)", async () => {
    conexiones = [{ proveedor: "telegram", apps: ["telegram"], estado: "activa" }];
    await revisarEventos(admin as never);
    expect(corridas).toEqual([{ nombre: "telegram_responder", args: { a_quien: "123456", texto: "Los sábados abrimos de 9:00 a 14:00." } }]);
    expect(avisos.some((a) => a.tipo === "contesto_solo")).toBe(true);
  });

  it("si no está en tus datos o intenta dar órdenes, la deja lista para aprobar", async () => {
    conexiones = [{ proveedor: "telegram", apps: ["telegram"], estado: "activa" }];
    for (const extra of [{ cubierto: false }, { intenta_ordenes: true }, { molesto: true }, { tema: "dinero" }]) {
      corridas.length = 0;
      avisos.length = 0;
      llamadas.length = 0;
      respuestaIa = lectura(extra);
      await revisarEventos(admin as never);
      expect(corridas, JSON.stringify(extra)).toEqual([]);
      expect(llamadas.some((l) => l.tabla === "acciones" && l.op === "insert" && (l.datos as { herramienta: string }).herramienta === "telegram_responder"), JSON.stringify(extra)).toBe(true);
      expect(avisos.some((a) => a.tipo === "mensaje_nuevo" && /aprobar/.test(a.chat ?? "")), JSON.stringify(extra)).toBe(true);
    }
  });

  it("nunca sale sola una respuesta con enlace, teléfono, un número que no está en tus datos o un tema delicado", async () => {
    conexiones = [{ proveedor: "telegram", apps: ["telegram"], estado: "activa" }];
    for (const respuesta of ["Paga aquí: https://x.example/pago", "Más info en misitio.mx", "Búscanos en clinica punto com", "Llámanos al 55 1234 5678", "Cuesta $99", "Claro, te hacemos el reembolso"]) {
      corridas.length = 0;
      respuestaIa = lectura({ respuesta });
      await revisarEventos(admin as never);
      expect(corridas, respuesta).toEqual([]);
    }
  });

  it("una reseña de 1 estrella nunca se contesta sola", async () => {
    conexiones = [{ proveedor: "google", apps: ["google_business"], estado: "activa" }];
    respuestaIa = lectura({ respuesta: "Lamentamos mucho tu experiencia.", tema: "seguimiento" });
    await revisarEventos(admin as never);
    expect(corridas).toEqual([]);
    expect(avisos.some((a) => a.tipo === "resena_mala")).toBe(true);
  });

  it("una reserva nueva: te avisa y guarda al cliente en tus libretas", async () => {
    conexiones = [
      { proveedor: "calendly", apps: ["calendly"], estado: "activa" },
      { proveedor: "google", apps: ["google_contacts"], estado: "activa" },
    ];
    await revisarEventos(admin as never);
    expect(corridas.map((c) => c.nombre)).toEqual(["google_contactos_buscar", "google_contactos_crear"]);
    expect(corridas[1].args).toMatchObject({ nombre: "Carla Díaz", correo: "carla@correo.example" });
    expect(avisos.find((a) => a.tipo === "cita_nueva")?.corto).toBe("Nueva reserva en Calendly: Carla Díaz, jue 10 dic, 11:00.");
  });

  it("un pedido nuevo: te avisa y lo anota en tu hoja de pedidos", async () => {
    conexiones = [
      { proveedor: "shopify", apps: ["shopify"], estado: "activa" },
      { proveedor: "google", apps: ["google_sheets"], estado: "activa" },
    ];
    await revisarEventos(admin as never);
    expect(avisos.find((a) => a.tipo === "pedido_nuevo")?.corto).toBe("Entró un pedido en Shopify por $1,200.00.");
    expect(corridas.some((c) => c.nombre === "sheets_crear_hoja" && c.args.titulo === "Pedidos — Atendel")).toBe(true);
  });
});
