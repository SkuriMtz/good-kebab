import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Herramienta } from "../src/lib/nucleo-tipos";

/* ---------- Una base de datos de mentira: anota cada consulta y contesta lo que diga la prueba ---------- */
type Llamada = { tabla: string; op: string; datos?: unknown; filtros: [string, unknown][] };
type Respuesta = { data?: unknown; count?: number | null; error?: unknown };
/** Lo normal: lo que se guarda, se guarda (y regresa su id). */
const normal = (l: Llamada): Respuesta =>
  l.tabla === "acciones" && l.op === "insert" ? { data: { id: "33333333-3333-4333-8333-333333333333" } } : l.op === "upsert" ? { data: [{ telefono: "x" }] } : {};
let responder: (l: Llamada) => Respuesta = normal;
const llamadas: Llamada[] = [];
const admin = {
  from(tabla: string) {
    const l: Llamada = { tabla, op: "select", filtros: [] };
    const q: unknown = new Proxy(
      {},
      {
        get(_, k) {
          if (k === "then") {
            llamadas.push(l);
            const r = responder(l);
            return (ok: (v: unknown) => void) => ok({ data: null, error: null, count: null, ...r });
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
const filtro = (l: Llamada, k: string) => l.filtros.find(([c]) => c === k)?.[1];

/* ---------- Lo de fuera, simulado ---------- */
const corridas: { nombre: string; args: Record<string, unknown> }[] = [];
let resultadoApp: (h: Herramienta, args: Record<string, unknown>) => Promise<string> = async () => "Listo.";
const avisos: { tipo: string; chat?: string; corto: string }[] = [];
const alCliente: { telefono: string; texto: string }[] = [];
let conexiones: { proveedor: string; apps: string[]; estado: string }[] = [];
let enHorario: "dentro" | "fuera" | "no_se" = "dentro";
let pasa = true;
vi.mock("../src/lib/movimientos/horario", () => ({ dentroDeHorario: async () => enHorario }));
vi.mock("../src/lib/seguridad", async (orig) => ({ ...(await orig<object>()), pasarLimite: async () => pasa }));

vi.mock("../src/lib/supabase/servicio", () => ({ clienteServicio: () => admin }));
vi.mock("../src/lib/conexiones/tokens", async (orig) => ({ ...(await orig<object>()), conexionesVigentes: async () => conexiones, obtenerToken: async () => ({ access_token: "rk_test_x" }) }));
vi.mock("../src/lib/herramientas/preparar", () => ({
  corredor: () => async (h: Herramienta, args: Record<string, unknown>) => {
    corridas.push({ nombre: h.nombre, args });
    return resultadoApp(h, args);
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
vi.mock("../src/lib/movimientos/cliente", () => ({
  mandarAlCliente: async (_a: unknown, _d: string, c: { telefono: string; texto: string }) => {
    alCliente.push(c);
    return { ok: true };
  },
  dentroDeVentana: async () => true,
  pedirPlantillaSiFalta: async () => undefined,
  recordarConPlantilla: async () => ({ ok: false, error: "x" }),
}));

const { moverseTrasWhatsapp } = await import("../src/lib/movimientos/motor");
const { buscarHerramienta, conWhatsapp } = await import("../src/lib/movimientos/herramientas");
const { porQueEspera } = await import("../src/lib/acciones");
const { AJUSTES_INICIALES } = await import("../src/lib/ajustes");
const { herramientaPorNombre } = await import("../src/lib/conexiones/registro");
const { tocaRecordar } = await import("../src/lib/movimientos/recordar");
const { revisarPagos, pagosRecientes } = await import("../src/lib/movimientos/pagos");

const DUENO = "11111111-1111-4111-8111-111111111111";
const TEL = "5215511112222";
const CITA_ID = "22222222-2222-4222-8222-222222222222";
const ctx = (extra: Partial<Parameters<typeof moverseTrasWhatsapp>[1]> = {}) => ({
  dueno: DUENO,
  telefono: TEL,
  nombrePerfil: "Ana López",
  intenciones: [],
  zona: "America/Mexico_City",
  autonomia: { ...AJUSTES_INICIALES.autonomia },
  reglas: [],
  sospechoso: false,
  horario: "Lunes a sábado de 9:00 a 19:00",
  ...extra,
});
const enUnosDias = () => {
  const d = new Date(Date.now() + 3 * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
};

beforeEach(() => {
  llamadas.length = 0;
  corridas.length = 0;
  avisos.length = 0;
  alCliente.length = 0;
  conexiones = [{ proveedor: "google", apps: ["google_calendar", "google_contacts", "google_tasks"], estado: "activa" }];
  resultadoApp = async () => "Listo.";
  responder = normal;
  enHorario = "dentro";
  pasa = true;
  delete process.env.ANTHROPIC_API_KEY;
});

describe("el motor de los movimientos", () => {
  it("un cliente pide cita: la pone en tu calendario y te avisa", async () => {
    const dia = enUnosDias();
    resultadoApp = async (h) => (h.nombre.startsWith("google_contactos_buscar") ? "No hay contactos que coincidan." : "Listo: quedó la cita. (id ev123)");
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_nueva", dia, hora: "11:00", servicio: "Limpieza", nombre: "Ana López", enHorario: true }] }));
    const cita = corridas.find((c) => c.nombre === "google_calendar_crear_evento__whatsapp");
    expect(cita, JSON.stringify(corridas.map((c) => c.nombre))).toBeTruthy();
    expect((cita!.args.base as Record<string, unknown>).inicio).toBe(`${dia}T11:00`);
    expect(cita!.args.telefono).toBe(TEL);
    expect(String(cita!.args.mensaje)).toMatch(/^Listo, Ana: quedó tu cita de Limpieza/);
    expect(avisos.some((a) => a.tipo === "movio_cita" && /Agendé a Ana López/.test(a.corto))).toBe(true);
    // El cliente nuevo también quedó en tus contactos
    expect(corridas.some((c) => c.nombre === "google_contactos_crear")).toBe(true);
  });

  it("si la hora choca, le pide otra hora al cliente", async () => {
    const { ErrorArgs } = await import("../src/lib/conexiones/http");
    resultadoApp = async (h) => {
      if (h.nombre.includes("crear_evento")) throw new ErrorArgs("No la creé: a esa hora ya hay otro evento (11:00–12:00).");
      return "No hay contactos que coincidan.";
    };
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_nueva", dia: enUnosDias(), hora: "11:00", servicio: "Limpieza", nombre: "", enHorario: true }] }));
    expect(alCliente.some((m) => /ya está ocupado/.test(m.texto))).toBe(true);
    expect(avisos.some((a) => a.tipo === "movio_cita" && /ocupado/.test(a.corto))).toBe(true);
  });

  it("fuera de tu horario: no agenda, le pide otra hora al cliente y nada llega a tu Bandeja", async () => {
    enHorario = "fuera";
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_nueva", dia: enUnosDias(), hora: "23:00", servicio: "Limpieza", nombre: "", enHorario: true }] }));
    expect(corridas.some((c) => c.nombre.includes("crear_evento"))).toBe(false);
    expect(alCliente.some((m) => /no tenemos citas\. ¿Qué otro día u hora/.test(m.texto))).toBe(true);
    expect(llamadas.some((l) => l.tabla === "acciones" && l.op === "insert")).toBe(false);
    expect(avisos.some((a) => a.tipo === "movio_cita" && /le pedí otra hora/.test(a.corto))).toBe(true);
  });

  it("si no está claro tu horario, no agenda sola: te pide aprobación", async () => {
    for (const [h, segunAura] of [["no_se", true], ["dentro", false]] as const) {
      llamadas.length = corridas.length = avisos.length = 0;
      enHorario = h;
      await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_nueva", dia: enUnosDias(), hora: "11:00", servicio: "Limpieza", nombre: "", enHorario: segunAura }] }));
      expect(corridas.some((c) => c.nombre.includes("crear_evento"))).toBe(false);
      expect(llamadas.some((l) => l.tabla === "acciones" && l.op === "insert" && (l.datos as { herramienta: string }).herramienta === "google_calendar_crear_evento__whatsapp")).toBe(true);
      expect(avisos.some((a) => a.tipo === "accion_espera_ok")).toBe(true);
    }
  });

  it("no repite en tu lista algo que ya espera tu aprobación", async () => {
    // args va cifrado: se busca lo que espera de esa herramienta y se compara el teléfono ya descifrado
    responder = (l) => (l.tabla === "acciones" && l.op === "select" ? { data: [{ args: { telefono: TEL } }] } : normal(l));
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_nueva", dia: enUnosDias(), hora: "23:00", servicio: "Limpieza", nombre: "", enHorario: false }] }));
    expect(llamadas.some((l) => l.tabla === "acciones" && l.op === "insert")).toBe(false);
  });

  it("lo que espera tu aprobación para otro número no frena a este", async () => {
    responder = (l) => (l.tabla === "acciones" && l.op === "select" ? { data: [{ args: { telefono: "5215500000000" } }] } : normal(l));
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_nueva", dia: enUnosDias(), hora: "23:00", servicio: "Limpieza", nombre: "", enHorario: false }] }));
    expect(llamadas.some((l) => l.tabla === "acciones" && l.op === "insert")).toBe(true);
  });

  it("un número no aparta más de 2 citas", async () => {
    responder = (l) => (l.tabla === "citas_whatsapp" && l.op === "select" ? { data: [{ dia: "2026-12-20", hora: "10:00" }, { dia: "2026-12-21", hora: "10:00" }] } : normal(l));
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_nueva", dia: enUnosDias(), hora: "11:00", servicio: "Limpieza", nombre: "", enHorario: true }] }));
    expect(corridas.some((c) => c.nombre.includes("crear_evento"))).toBe(false);
    expect(avisos.some((a) => a.tipo === "movio_no_pudo" && /ya tiene 2/.test(a.corto))).toBe(true);
  });

  it("con muchos pedidos en una hora, frena y te avisa", async () => {
    pasa = false;
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "pendiente", que: "Llamarle" }] }));
    expect(corridas.filter((c) => !c.nombre.startsWith("google_contactos"))).toEqual([]);
    expect(avisos.some((a) => a.tipo === "movio_no_pudo")).toBe(true);
  });

  it("con dos citas, no adivina cuál cancelar: te avisa", async () => {
    responder = (l) =>
      l.tabla === "citas_whatsapp" && l.op === "select"
        ? { data: [{ id: CITA_ID, app: "google_calendar", dia: "2026-12-20", hora: "10:00", titulo: "A" }, { id: CITA_ID, app: "google_calendar", dia: "2026-12-22", hora: "10:00", titulo: "B" }] }
        : normal(l);
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_cancelar", cual: null }] }));
    expect(corridas.some((c) => c.nombre.includes("cancelar"))).toBe(false);
    expect(avisos.some((a) => a.tipo === "movio_no_pudo" && /no sé cuál/.test(a.chat ?? ""))).toBe(true);
  });

  it("con dos citas, si dice el día de la que quiere cancelar, cancela esa", async () => {
    const OTRA = "44444444-4444-4444-8444-444444444444";
    responder = (l) =>
      l.tabla === "citas_whatsapp" && l.op === "select"
        ? { data: [{ id: CITA_ID, app: "google_calendar", dia: "2026-12-20", hora: "10:00", titulo: "A" }, { id: OTRA, app: "google_calendar", dia: "2026-12-22", hora: "10:00", titulo: "B" }] }
        : normal(l);
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_cancelar", cual: { dia: "2026-12-22", hora: "" } }] }));
    const c = corridas.find((x) => x.nombre === "google_calendar_cancelar_evento__whatsapp");
    expect(c?.args.cita).toEqual({ accion: "cancelar", id: OTRA });
    // Un día que no es de ninguna: no adivina
    corridas.length = 0;
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_cancelar", cual: { dia: "2026-12-25", hora: "" } }] }));
    expect(corridas.some((x) => x.nombre.includes("cancelar"))).toBe(false);
  });

  it("solo cancela SU cita: sin una cita suya, no toca nada y te avisa", async () => {
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_cancelar", cual: null }] }));
    expect(corridas.some((c) => c.nombre.includes("cancelar"))).toBe(false);
    expect(avisos.some((a) => a.tipo === "movio_no_pudo")).toBe(true);
    const busca = llamadas.find((l) => l.tabla === "citas_whatsapp" && l.op === "select");
    expect(filtro(busca!, "telefono")).toBe(TEL);
    expect(filtro(busca!, "owner_id")).toBe(DUENO);
  });

  it("cancela la suya con la hora y el título que se guardaron", async () => {
    responder = (l) => (l.tabla === "citas_whatsapp" && l.op === "select" ? { data: [{ id: CITA_ID, app: "google_calendar", dia: "2026-12-20", hora: "10:00", titulo: "Limpieza — Ana López" }] } : normal(l));
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "cita_cancelar", cual: null }] }));
    const c = corridas.find((x) => x.nombre === "google_calendar_cancelar_evento__whatsapp");
    expect(c?.args.base).toEqual({ cuando: "2026-12-20T10:00", buscar: "Limpieza — Ana López" });
    expect(c?.args.cita).toEqual({ accion: "cancelar", id: CITA_ID });
  });

  it("si intentó darle órdenes a Aura, nada de lo que pidió se mueve", async () => {
    await moverseTrasWhatsapp(
      admin as never,
      ctx({ sospechoso: true, intenciones: [{ tipo: "quiere_pagar", concepto: "Limpieza", monto: 500 }, { tipo: "cita_cancelar", cual: null }] }),
    );
    expect(corridas.filter((c) => !c.nombre.startsWith("google_contactos"))).toEqual([]);
  });

  it("un link de pago, con Dinero en «con aprobación», espera tu OK", async () => {
    conexiones = [{ proveedor: "stripe", apps: ["stripe"], estado: "activa" }];
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [{ tipo: "quiere_pagar", concepto: "Limpieza", monto: 500 }] }));
    expect(corridas).toEqual([]);
    const espera = llamadas.find((l) => l.tabla === "acciones" && l.op === "insert");
    expect((espera?.datos as { herramienta: string; categoria: string }).herramienta).toBe("stripe_crear_link_de_pago__whatsapp");
    expect((espera?.datos as { categoria: string }).categoria).toBe("dinero");
  });

  it("sin CRM ni contactos, el cliente nuevo queda en tu hoja de clientes", async () => {
    conexiones = [{ proveedor: "google", apps: ["google_sheets"], estado: "activa" }];
    resultadoApp = async (h) => (h.nombre === "sheets_crear_hoja" ? "Listo. Link: https://docs.google.com/spreadsheets/d/hojaClientes12345/edit" : "Listo.");
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [] }));
    expect(corridas.map((c) => c.nombre)).toEqual(["sheets_crear_hoja", "sheets_agregar_filas"]);
    const fila = (corridas[1].args.filas as unknown[][])[0];
    expect(fila.slice(1)).toEqual(["Ana López", `+${TEL}`, "", "WhatsApp"]);
    expect(avisos.some((a) => a.tipo === "movio_cliente" && /Clientes — Atendel/.test(a.corto))).toBe(true);
  });

  it("con Excel (sin Google Sheets), la hoja de clientes va a tu OneDrive", async () => {
    conexiones = [{ proveedor: "microsoft", apps: ["excel"], estado: "activa" }];
    resultadoApp = async (h) => (h.nombre === "excel_crear_libro" ? "Listo: creé «Clientes — Atendel 1.xlsx». Link: https://x (id 01ABC!105)" : "Listo.");
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [] }));
    expect(corridas.map((c) => c.nombre)).toEqual(["excel_crear_libro", "excel_agregar_filas"]);
    expect(corridas[1].args).toMatchObject({ id: "01ABC!105", nombre_archivo: "Clientes — Atendel 1.xlsx" });
    const guardada = llamadas.find((l) => l.tabla === "hojas_atendel" && l.op === "upsert")?.datos as Record<string, unknown>;
    expect(guardada).toMatchObject({ app: "excel", spreadsheet_id: "01ABC!105" });
  });

  it("el cliente nuevo queda en TODAS tus libretas conectadas", async () => {
    conexiones = [
      { proveedor: "hubspot", apps: ["hubspot"], estado: "activa" },
      { proveedor: "google", apps: ["google_contacts"], estado: "activa" },
    ];
    resultadoApp = async (h) => (h.nombre === "google_contactos_buscar" ? "No hay contactos que coincidan." : "Listo.");
    await moverseTrasWhatsapp(admin as never, ctx({ intenciones: [] }));
    expect(corridas.map((x) => x.nombre)).toEqual(["hubspot_crear_contacto", "google_contactos_buscar", "google_contactos_crear"]);
    expect(avisos.find((a) => a.tipo === "movio_cliente")?.corto).toBe("Guardé a Ana López como cliente nuevo en HubSpot y tus Contactos de Google.");
  });

  it("lo que te toca a ti queda en tus tareas", async () => {
    await moverseTrasWhatsapp(admin as never, ctx({ nombrePerfil: null, intenciones: [{ tipo: "pendiente", que: "Mandarle la factura de noviembre" }] }));
    const t = corridas.find((c) => c.nombre === "google_tareas_crear");
    expect(String(t?.args.titulo)).toBe(`+${TEL} (WhatsApp): Mandarle la factura de noviembre`);
  });
});

describe("las acciones que además avisan por WhatsApp", () => {
  it("solo existen para el calendario y los cobros", () => {
    expect(buscarHerramienta("google_calendar_crear_evento__whatsapp")?.app).toBe("google_calendar");
    expect(buscarHerramienta("stripe_crear_link_de_pago__whatsapp")?.hace?.categoria).toBe("dinero");
    expect(buscarHerramienta("gmail_enviar_correo__whatsapp")).toBeNull();
    expect(buscarHerramienta("google_calendar_crear_evento")?.nombre).toBe("google_calendar_crear_evento");
  });

  it("el resumen dice qué le va a llegar al cliente; al verificador va lo que pidió", () => {
    const h = buscarHerramienta("google_calendar_crear_evento__whatsapp")!;
    const args = { base: { titulo: "Limpieza — Ana", inicio: "2099-12-20T10:00" }, telefono: TEL, nombre: "Ana", mensaje: "Listo, Ana: quedó tu cita.", revisar: "Limpieza" };
    expect(h.hace!.resumen(args, "America/Mexico_City")).toMatch(/Google Calendar, y avisarle a Ana por WhatsApp: «Listo, Ana: quedó tu cita\.»/);
    expect(h.hace!.textoQueSale!(args)).toBe("Limpieza");
    expect(() => h.hace!.resumen({ ...args, telefono: "123" }, "America/Mexico_City")).toThrow();
  });

  it("si otro mensaje ya apartó esa cita, no se crea otra ni se confirma dos veces", async () => {
    const base = herramientaPorNombre("google_calendar_crear_evento")!;
    const spy = vi.spyOn(base, "ejecutar");
    responder = (l) => (l.tabla === "citas_whatsapp" && l.op === "insert" ? { error: { code: "23505" } } : normal(l));
    await expect(
      conWhatsapp(base).ejecutar(
        { base: { titulo: "Limpieza — Ana", inicio: "2026-12-20T10:00" }, telefono: TEL, nombre: "Ana", mensaje: "Listo.", cita: { accion: "crear", dia: "2026-12-20", hora: "10:00", servicio: "Limpieza", titulo: "Limpieza — Ana" } },
        { token: async () => ({ access_token: "x" }), senal: new AbortController().signal, dueno: DUENO },
      ),
    ).rejects.toThrow(/ya quedó apartada/);
    expect(spy).not.toHaveBeenCalled();
    expect(alCliente).toEqual([]);
    spy.mockRestore();
  });

  it("si el calendario falla, suelta lo apartado", async () => {
    const base = herramientaPorNombre("google_calendar_crear_evento")!;
    const spy = vi.spyOn(base, "ejecutar").mockRejectedValue(new Error("se cayó"));
    responder = (l) => (l.tabla === "citas_whatsapp" && l.op === "insert" ? { data: { id: CITA_ID } } : normal(l));
    await expect(
      conWhatsapp(base).ejecutar(
        { base: { titulo: "Limpieza — Ana", inicio: "2026-12-20T10:00" }, telefono: TEL, nombre: "Ana", mensaje: "Listo.", cita: { accion: "crear", dia: "2026-12-20", hora: "10:00", servicio: "Limpieza", titulo: "Limpieza — Ana" } },
        { token: async () => ({ access_token: "x" }), senal: new AbortController().signal, dueno: DUENO },
      ),
    ).rejects.toThrow(/se cayó/);
    expect(llamadas.some((l) => l.tabla === "citas_whatsapp" && l.op === "delete")).toBe(true);
    spy.mockRestore();
  });

  it("no mueve una cita que no es de ese cliente", async () => {
    const base = herramientaPorNombre("google_calendar_cancelar_evento")!;
    const spy = vi.spyOn(base, "ejecutar");
    responder = () => ({ data: null });
    const h = conWhatsapp(base);
    await expect(
      h.ejecutar({ base: { cuando: "2026-12-20T10:00" }, telefono: TEL, nombre: "Ana", mensaje: "Listo.", cita: { accion: "cancelar", id: CITA_ID } }, { token: async () => ({ access_token: "x" }), senal: new AbortController().signal, dueno: DUENO }),
    ).rejects.toThrow(/no es de ese cliente/);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("al agendar guarda de quién es la cita y le confirma", async () => {
    const base = herramientaPorNombre("google_calendar_crear_evento")!;
    const spy = vi.spyOn(base, "ejecutar").mockResolvedValue("Listo: quedó. (id ev_9)");
    responder = (l) => (l.tabla === "citas_whatsapp" && l.op === "insert" ? { data: { id: CITA_ID } } : normal(l));
    const h = conWhatsapp(base);
    const r = await h.ejecutar(
      { base: { titulo: "Limpieza — Ana", inicio: "2026-12-20T10:00" }, telefono: TEL, nombre: "Ana", mensaje: "Listo, Ana: quedó tu cita.", cita: { accion: "crear", dia: "2026-12-20", hora: "10:00", servicio: "Limpieza", titulo: "Limpieza — Ana" } },
      { token: async () => ({ access_token: "x" }), senal: new AbortController().signal, dueno: DUENO, zona: "America/Mexico_City" },
    );
    const guardada = llamadas.find((l) => l.tabla === "citas_whatsapp" && l.op === "insert")?.datos as Record<string, unknown>;
    expect(guardada).toMatchObject({ owner_id: DUENO, telefono: TEL, dia: "2026-12-20", hora: "10:00", inicio: "2026-12-20T16:00:00.000Z" });
    // Se apartó ANTES de crear el evento y luego se le puso el id que dio el calendario
    const orden = llamadas.filter((l) => l.tabla === "citas_whatsapp").map((l) => l.op);
    expect(orden).toEqual(["insert", "update"]);
    expect((llamadas.find((l) => l.tabla === "citas_whatsapp" && l.op === "update")?.datos as Record<string, unknown>).evento_id).toBe("ev_9");
    expect(alCliente).toEqual([{ telefono: TEL, nombre: "Ana", texto: "Listo, Ana: quedó tu cita." }]);
    expect(r).toMatch(/Le avisé a Ana por WhatsApp/);
    spy.mockRestore();
  });
});

describe("la regla de «Qué hace solo» con recetas", () => {
  const h = { hace: { categoria: "citas" as const, resumen: () => "x" } };
  const o = { autonomia: { ...AJUSTES_INICIALES.autonomia }, origen: "whatsapp" as const, externo: () => true, zona: "America/Mexico_City" };
  it("algo de fuera frena a la IA libre, pero no a una receta del código", async () => {
    expect(await porQueEspera(h, {}, o)).toMatch(/cosas de fuera/);
    expect(await porQueEspera(h, {}, { ...o, receta: true })).toBeNull();
  });
  it("la receta igual respeta «Qué hace solo»", async () => {
    expect(await porQueEspera(h, {}, { ...o, receta: true, autonomia: { ...o.autonomia, citas: "pregunta" } })).toMatch(/requerir tu aprobación/);
  });
});

describe("el recordatorio del día antes", () => {
  it("sale el día anterior, de 10:00 a 20:00 de tu zona", () => {
    // 9 de diciembre, 11:00 en la Ciudad de México
    const ahora = new Date("2026-12-09T17:00:00Z");
    expect(tocaRecordar("2026-12-10", "America/Mexico_City", ahora)).toBe(true);
    expect(tocaRecordar("2026-12-11", "America/Mexico_City", ahora)).toBe(false);
    expect(tocaRecordar("2026-12-10", "America/Mexico_City", new Date("2026-12-09T14:00:00Z"))).toBe(false);
    expect(tocaRecordar("2026-12-10", "America/Mexico_City", new Date("2026-12-10T03:00:00Z"))).toBe(false);
  });
});

describe("los pagos que entran", () => {
  const cargo = { id: "ch_nuevo123", amount: 120000, currency: "mxn", created: Math.floor(Date.now() / 1000) - 60, status: "succeeded", paid: true, description: "Blanqueamiento =HYPERLINK(\"x\")", billing_details: { name: "Ana López", email: "ana@correo.example" } };
  const conFetch = () =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ data: [cargo, { ...cargo, id: "ch_fallido1", status: "failed" }] }), { status: 200 })),
    );

  it("lee los pagos aprobados de Stripe, limpios", async () => {
    conFetch();
    const r = await pagosRecientes("stripe", "rk_test_x", new AbortController().signal);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: "ch_nuevo123", monto: 1200, moneda: "MXN", quien: "Ana López", correo: "ana@correo.example", app: "Stripe" });
    vi.unstubAllGlobals();
  });

  it("la primera vez solo guarda lo que ya había, sin avisar", async () => {
    conFetch();
    conexiones = [{ proveedor: "stripe", apps: ["stripe"], estado: "activa" }];
    responder = (l) => (l.tabla === "conexiones" ? { data: [{ owner_id: DUENO }] } : normal(l));
    await revisarPagos(admin as never);
    // Guarda la marca de inicio y los que ya había
    const guardados = (llamadas.find((l) => l.tabla === "pagos_vistos" && l.op === "upsert")?.datos as { pago_id: string }[]).map((x) => x.pago_id);
    expect(guardados).toEqual(["__inicio__", "ch_nuevo123"]);
    expect(avisos).toEqual([]);
    vi.unstubAllGlobals();
  });

  it("si la primera vez no había pagos, el primer pago real SÍ se avisa", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 })));
    conexiones = [{ proveedor: "stripe", apps: ["stripe"], estado: "activa" }];
    responder = (l) => (l.tabla === "conexiones" ? { data: [{ owner_id: DUENO }] } : normal(l));
    await revisarPagos(admin as never);
    const guardados = (llamadas.find((l) => l.tabla === "pagos_vistos" && l.op === "upsert")?.datos as { pago_id: string }[]).map((x) => x.pago_id);
    expect(guardados).toEqual(["__inicio__"]);
    vi.unstubAllGlobals();
  });

  it("también avisa los pagos de PayPal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            transaction_details: [
              { transaction_info: { transaction_id: "8AB12345CD678901E", transaction_amount: { value: "350.00", currency_code: "MXN" }, transaction_subject: "Consulta" }, payer_info: { email_address: "ana@correo.example", payer_name: { alternate_full_name: "Ana López" } } },
              { transaction_info: { transaction_id: "COMISION1234", transaction_amount: { value: "-12.00", currency_code: "MXN" } } },
            ],
          }),
          { status: 200 },
        ),
      ),
    );
    conexiones = [{ proveedor: "paypal", apps: ["paypal"], estado: "activa" }];
    responder = (l) => {
      if (l.tabla === "conexiones") return { data: [{ owner_id: DUENO }] };
      if (l.tabla === "pagos_vistos" && l.op === "select") return { data: { pago_id: "__inicio__" } };
      if (l.tabla === "pagos_vistos" && l.op === "upsert") return { data: [{ pago_id: "8AB12345CD678901E" }] };
      return normal(l);
    };
    await revisarPagos(admin as never);
    expect(avisos.find((a) => a.tipo === "cobro_entro")?.corto).toBe("Entró un pago de $350.00 de Ana López por PayPal.");
    // Las comisiones (montos negativos) no son pagos que entraron
    const apartados = (llamadas.find((l) => l.tabla === "pagos_vistos" && l.op === "upsert")?.datos as { pago_id: string }[]).map((x) => x.pago_id);
    expect(apartados).toEqual(["8AB12345CD678901E"]);
    vi.unstubAllGlobals();
  });

  it("un pago nuevo: te avisa y lo anota en tu hoja de pagos", async () => {
    conFetch();
    conexiones = [
      { proveedor: "stripe", apps: ["stripe"], estado: "activa" },
      { proveedor: "google", apps: ["google_sheets"], estado: "activa" },
    ];
    resultadoApp = async (h) => (h.nombre === "sheets_crear_hoja" ? "Listo: creé la hoja «Pagos — Atendel». Link: https://docs.google.com/spreadsheets/d/abcdefghij1234567890/edit" : "Listo.");
    responder = (l) => {
      if (l.tabla === "conexiones") return { data: [{ owner_id: DUENO }] };
      if (l.tabla === "pagos_vistos" && l.op === "select") return { data: { pago_id: "__inicio__" } };
      if (l.tabla === "pagos_vistos" && l.op === "upsert") return { data: [{ pago_id: "ch_nuevo123" }] };
      return normal(l);
    };
    await revisarPagos(admin as never);
    expect(avisos.find((a) => a.tipo === "cobro_entro")?.corto).toBe("Entró un pago de $1,200.00 de Ana López por Stripe.");
    const agregar = corridas.find((c) => c.nombre === "sheets_agregar_filas");
    expect(agregar?.args.spreadsheetId).toBe("abcdefghij1234567890");
    expect(agregar?.args.nombre_hoja).toBe("Pagos — Atendel");
    const fila = (agregar?.args.filas as unknown[][])[0];
    // No empieza con «=»: en la hoja es texto (y la herramienta igual lo pasa por celdaSegura)
    expect(fila.slice(1)).toEqual(["Ana López", "ana@correo.example", "Blanqueamiento =HYPERLINK(\"x\")", 1200, "MXN", "Stripe", "ch_nuevo123"]);
    vi.unstubAllGlobals();
  });
});
