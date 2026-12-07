import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
import type { EventoEntrante } from "./comun-ventas";
import { ErrorProveedor, argEntero, argTexto, basico, consulta, esquema, herramienta, linea, pedirJson, unir } from "./_comun-1";
import { argTexto as txt } from "../http";
import { enviarJson, argDia, argFechaHora, argCorreo, argTelefono, coincidePersona } from "./_escribe";

/**
 * ACUITY SCHEDULING (por llave; developers.acuityscheduling.com, nov 2026):
 * - La API usa HTTP Basic: el User ID (número) es el usuario y la API Key la
 *   contraseña. Están en Acuity → Integraciones → API. La persona pega
 *   "User ID:API key". Solo desde el servidor (nunca en el navegador).
 * - Base: https://acuityscheduling.com/api/v1 (me, appointments,
 *   appointment-types). Acuity también ofrece OAuth2, pero es para apps que
 *   conectan muchas cuentas; con la llave basta y no pide nada en Vercel.
 */

const NOMBRE = "Acuity";
const API = "https://acuityscheduling.com/api/v1";

function partes(llave: string) {
  const i = llave.indexOf(":");
  const usuario = (i > 0 ? llave.slice(0, i) : "").trim();
  const clave = (i > 0 ? llave.slice(i + 1) : "").trim();
  if (!/^\d{3,15}$/.test(usuario) || !/^[A-Za-z0-9]{16,128}$/.test(clave))
    throw new ErrorProveedor('Pega la llave de Acuity como "User ID:API key" (las encuentras en Acuity → Integraciones → API).');
  return { usuario, clave };
}

function api<T>(t: Tokens, ruta: string, params: Record<string, string | number | undefined> = {}, senal?: AbortSignal) {
  const usuario = t.extra?.usuario;
  if (!usuario) throw new ErrorProveedor("Falta el User ID de Acuity. Vuelve a pegar tu llave.");
  return pedirJson<T>(NOMBRE, `${API}${ruta}${consulta(params)}`, {
    encabezados: { Authorization: basico(usuario, t.access_token), Accept: "application/json" },
    senal,
    interpretar: (estado) => (estado === 401 ? { mensaje: "Acuity no reconoció la llave. Revisa tu User ID y tu API key.", status: 401 } : undefined),
  });
}

type Cita = {
  id: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  date?: string;
  time?: string;
  endTime?: string;
  type?: string;
  calendar?: string;
  price?: string;
  paid?: string;
  canceled?: boolean;
  notes?: string;
};

const hoy = (dias = 0) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);

const filaCita = (c: Cita) =>
  `- ${unir(
    `${linea(c.date, 40)} ${linea(c.time, 12)}${c.endTime ? `–${linea(c.endTime, 12)}` : ""}`.trim(),
    linea(c.type, 80),
    unir(linea([c.firstName, c.lastName].filter(Boolean).join(" "), 80), c.email, c.phone),
    c.calendar ? `con ${linea(c.calendar, 60)}` : "",
    c.price ? `$${c.price}${c.paid === "yes" ? " (pagado)" : ""}` : "",
    c.canceled ? "CANCELADA" : "",
    c.notes ? linea(c.notes, 120) : "",
    Number.isInteger(c.id) ? `id ${c.id}` : "",
  )}`;

/** Las citas próximas (60 días): cada una es una reserva. */
export async function eventosAcuity(t: Tokens, senal: AbortSignal): Promise<EventoEntrante[]> {
  const lista = await api<Cita[]>(t, "/appointments", { minDate: hoy(), maxDate: hoy(60), max: 50, direction: "ASC" }, senal);
  return lista
    .filter((c) => !c.canceled && Number.isInteger(c.id))
    .map((c) => ({
      id: String(c.id),
      tipo: "reserva" as const,
      quien: [c.firstName, c.lastName].filter(Boolean).join(" "),
      correo: c.email ?? "",
      telefono: c.phone ?? "",
      detalle: c.type ?? "",
      cuando: [c.date, c.time].filter(Boolean).join(" "),
      monto: null,
      moneda: "",
      ref: "",
    }));
}

/* ---------------- Lo que HACE ---------------- */

function acuityHace<T>(t: Tokens, ruta: string, metodo: "POST" | "PUT", cuerpo: unknown, senal: AbortSignal) {
  const usuario = t.extra?.usuario;
  if (!usuario) throw new ErrorProveedor("Falta el User ID de Acuity. Vuelve a pegar tu llave.");
  return enviarJson<T>(NOMBRE, `${API}${ruta}`, { metodo, autorizacion: basico(usuario, t.access_token), cuerpo, senal, permiso: "Acuity no reconoció la llave o no dio permiso. Revisa tu User ID y tu API key." });
}
/* Lo aprobado dice de quién es la cita y qué día; antes de tocarla se revisa contra la cita real. */
const PROPS_QUIEN = {
  cliente: { type: "string", description: "Nombre o correo del cliente de esa cita (como sale en acuity_citas)." },
  dia: { type: "string", description: "Día de la cita, AAAA-MM-DD." },
};
const clienteDe = (args: Record<string, unknown>) => txt(args, "cliente", { requerido: true, max: 120 });
function idCita(args: Record<string, unknown>): number {
  const cita = Number(args.cita);
  if (!Number.isInteger(cita) || cita <= 0) throw new ErrorProveedor("Falta el id de la cita.");
  return cita;
}
async function exigirCita(t: Tokens, cita: number, args: Record<string, unknown>, senal: AbortSignal) {
  const c = await api<{ firstName?: string; lastName?: string; email?: string; datetime?: string; canceled?: boolean }>(t, `/appointments/${cita}`, {}, senal);
  if (c.canceled) throw new ErrorProveedor("Esa cita ya está cancelada.");
  if (!coincidePersona(clienteDe(args), [[c.firstName, c.lastName].filter(Boolean).join(" "), c.email]))
    throw new ErrorProveedor(`No lo hice: esa cita es de ${linea([c.firstName, c.lastName].filter(Boolean).join(" ") || "otra persona", 60)}, no de «${linea(clienteDe(args), 60)}». Revisa cuál es.`);
  // datetime viene con la hora del calendario («2026-12-15T10:00:00-0600»): sus primeros 10 caracteres son el día
  if ((c.datetime ?? "").slice(0, 10) !== argDia(args)) throw new ErrorProveedor(`No lo hice: esa cita es del ${linea((c.datetime ?? "").slice(0, 10), 10) || "otro día"}, no del ${argDia(args)}. Revisa cuál es.`);
}

const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "+0000");

const acuityAgendar = herramienta({
  nombre: "acuity_agendar_cita",
  descripcion: "AGENDA una cita en Acuity (tipo de cita por su id, de acuity_servicios; fecha y hora local; datos del cliente). Acuity le manda la confirmación al cliente.",
  app: "acuity",
  agentes: ["lola"],
  proveedor: NOMBRE,
  esquema: esquema(
    {
      tipo: { type: "integer", description: "Id del tipo de cita (servicio)." },
      inicio: { type: "string", description: "AAAA-MM-DDTHH:MM (hora local)." },
      nombre: { type: "string" },
      apellido: { type: "string" },
      correo: { type: "string" },
      telefono: { type: "string" },
    },
    ["tipo", "inicio", "nombre", "apellido", "correo"],
  ),
  hace: { categoria: "citas", resumen: (args) => `Agendar en Acuity a ${linea(`${txt(args, "nombre", { requerido: true, max: 60 })} ${txt(args, "apellido", { requerido: true, max: 60 })}`, 60)} el ${txt(args, "inicio", { requerido: true, max: 20 }).replace("T", " ")}` },
  async ejecutar(args, ctx) {
    const tipo = Number(args.tipo);
    if (!Number.isInteger(tipo) || tipo <= 0) throw new ErrorProveedor("Falta el id del tipo de cita.");
    const inicio = argFechaHora(args, "inicio", ctx.zona || "America/Mexico_City")!;
    if (inicio.getTime() < Date.now()) throw new ErrorProveedor("Esa fecha y hora ya pasaron.");
    const telefono = argTelefono(args);
    const r = await acuityHace<{ id?: number }>(await ctx.token(), "/appointments", "POST", {
      appointmentTypeID: tipo,
      datetime: iso(inicio),
      firstName: txt(args, "nombre", { requerido: true, max: 60 }),
      lastName: txt(args, "apellido", { requerido: true, max: 60 }),
      email: argCorreo(args, "correo", true),
      ...(telefono ? { phone: telefono } : {}),
    }, ctx.senal);
    return `Listo: quedó la cita en Acuity${r.id ? ` (id ${r.id})` : ""}; Acuity le manda la confirmación al cliente.`;
  },
});

const acuityCancelar = herramienta({
  nombre: "acuity_cancelar_cita",
  descripcion: "CANCELA una cita de Acuity (id de la cita, nombre o correo del cliente y el día, como salen en acuity_citas) y Acuity le avisa al cliente.",
  app: "acuity",
  agentes: ["lola"],
  proveedor: NOMBRE,
  esquema: esquema({ cita: { type: "integer" }, ...PROPS_QUIEN, motivo: { type: "string" } }, ["cita", "cliente", "dia"]),
  hace: { categoria: "citas", resumen: (args) => `Cancelar en Acuity la cita de ${linea(clienteDe(args), 60)} del ${argDia(args)} (${idCita(args)})` },
  async ejecutar(args, ctx) {
    const cita = idCita(args);
    const t = await ctx.token();
    await exigirCita(t, cita, args, ctx.senal);
    await acuityHace(t, `/appointments/${cita}/cancel`, "PUT", { cancelNote: txt(args, "motivo", { max: 500 }) || "Cancelada por el negocio" }, ctx.senal);
    return "Listo: cancelé la cita; Acuity le avisa al cliente.";
  },
});

const acuityMover = herramienta({
  nombre: "acuity_mover_cita",
  descripcion: "CAMBIA la fecha y hora de una cita de Acuity (id de la cita, nombre o correo del cliente y el día actual de la cita, como salen en acuity_citas; nueva hora local). Acuity revisa que haya lugar y le avisa al cliente.",
  app: "acuity",
  agentes: ["lola"],
  proveedor: NOMBRE,
  esquema: esquema({ cita: { type: "integer" }, ...PROPS_QUIEN, inicio: { type: "string", description: "Nueva hora, AAAA-MM-DDTHH:MM." } }, ["cita", "cliente", "dia", "inicio"]),
  hace: {
    categoria: "citas",
    resumen: (args) => `Mover en Acuity la cita de ${linea(clienteDe(args), 60)} del ${argDia(args)} (${idCita(args)}) al ${txt(args, "inicio", { requerido: true, max: 20 }).replace("T", " ")}`,
  },
  async ejecutar(args, ctx) {
    const cita = idCita(args);
    const inicio = argFechaHora(args, "inicio", ctx.zona || "America/Mexico_City")!;
    if (inicio.getTime() < Date.now()) throw new ErrorProveedor("Esa fecha y hora ya pasaron.");
    const t = await ctx.token();
    await exigirCita(t, cita, args, ctx.senal);
    await acuityHace(t, `/appointments/${cita}/reschedule`, "PUT", { datetime: iso(inicio) }, ctx.senal);
    return "Listo: moví la cita; Acuity le avisa al cliente.";
  },
});

export const adaptador: Adaptador = {
  proveedor: "acuity",
  autenticacion: "llave",
  variables: [],

  async validarLlave(llave) {
    const { usuario, clave } = partes(llave);
    const t: Tokens = { access_token: clave, extra: { usuario } };
    const yo = await api<{ name?: string; email?: string }>(t, "/me");
    if (yo.email) t.extra!.correo = yo.email;
    if (yo.name) t.extra!.nombre = yo.name;
    return t;
  },

  async cuenta(t) {
    if (t.extra?.correo || t.extra?.nombre) return (t.extra.correo || t.extra.nombre) as string;
    const yo = await api<{ name?: string; email?: string }>(t, "/me");
    return yo.email || yo.name || "Cuenta de Acuity";
  },

  herramientas: [acuityAgendar, acuityCancelar, acuityMover, 
    herramienta({
      nombre: "acuity_citas",
      descripcion: "Lista las próximas citas agendadas en Acuity Scheduling (fecha, hora, servicio, cliente y quién atiende). Solo lectura.",
      app: "acuity",
      agentes: ["lola"],
      proveedor: NOMBRE,
      esquema: esquema({
        dias: { type: "integer", minimum: 1, maximum: 60, description: "Cuántos días hacia adelante, desde hoy. Por defecto 7." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántas citas como máximo. Por defecto 25." },
      }),
      async ejecutar(args, ctx) {
        const dias = argEntero(args, "dias", 7, 1, 60);
        const lista = await api<Cita[]>(
          await ctx.token(),
          "/appointments",
          { minDate: hoy(), maxDate: hoy(dias), max: argEntero(args, "limite", 25, 1, 50), direction: "ASC" },
          ctx.senal,
        );
        if (!lista.length) return `No hay citas en Acuity en los próximos ${dias} días.`;
        return [`Citas en Acuity, próximos ${dias} días (${lista.length}):`, ...lista.map(filaCita)].join("\n");
      },
    }),
    herramienta({
      nombre: "acuity_citas_cliente",
      descripcion: "Busca las citas de un cliente en Acuity Scheduling por su correo, teléfono o nombre (pasadas y futuras). Solo lectura.",
      app: "acuity",
      agentes: ["lola"],
      proveedor: NOMBRE,
      esquema: esquema({
        correo: { type: "string", description: "Correo del cliente." },
        telefono: { type: "string", description: "Teléfono del cliente." },
        nombre: { type: "string", description: "Nombre y apellido del cliente." },
      }),
      async ejecutar(args, ctx) {
        const correo = argTexto(args, "correo", 200);
        const telefono = argTexto(args, "telefono", 40);
        const [nombre, ...resto] = argTexto(args, "nombre", 120).split(/\s+/).filter(Boolean);
        if (!correo && !telefono && !nombre) throw new ErrorProveedor("Dime el correo, el teléfono o el nombre del cliente.");
        const lista = await api<Cita[]>(
          await ctx.token(),
          "/appointments",
          { email: correo || undefined, phone: telefono || undefined, firstName: nombre, lastName: resto.join(" ") || undefined, max: 30, direction: "DESC" },
          ctx.senal,
        );
        if (!lista.length) return "No encontré citas de ese cliente en Acuity.";
        return [`Citas del cliente en Acuity (${lista.length}, de la más reciente):`, ...lista.map(filaCita)].join("\n");
      },
    }),
    herramienta({
      nombre: "acuity_servicios",
      descripcion: "Lista los servicios (tipos de cita) de Acuity Scheduling con su duración, precio y categoría. Solo lectura.",
      app: "acuity",
      agentes: ["lola"],
      proveedor: NOMBRE,
      esquema: esquema({}),
      async ejecutar(_args, ctx) {
        const tipos = await api<{ id: number; name?: string; duration?: number; price?: string; category?: string; active?: boolean; schedulingUrl?: string }[]>(
          await ctx.token(),
          "/appointment-types",
          {},
          ctx.senal,
        );
        const activos = tipos.filter((x) => x.active !== false);
        if (!activos.length) return "No hay servicios activos en Acuity.";
        return [
          `Servicios en Acuity (${activos.length}):`,
          ...activos.map((x) => `- ${unir(linea(x.name, 80), x.duration ? `${x.duration} min` : "", x.price ? `$${x.price}` : "", linea(x.category, 60), x.schedulingUrl)}`),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as acuity };
