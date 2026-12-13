import type { Adaptador } from "@/lib/nucleo-tipos";
import { ErrorProveedor, argEntero, argTexto, consulta, esquema, herramienta, linea, pedirJson, unir } from "./_comun-1";
import { argDia, dinero, fecha3, isoMx, llaveRechazada } from "./_comun-3";
import { argTexto as txt } from "../http";
import { argCorreo, argMonto, argMoneda, argTelefono, enviarJson, pesos } from "./_escribe";

/**
 * HOLDED (por llave; API v2, holded.com/es/desarrolladores, nov 2026; la v1
 * con el encabezado "key" quedó obsoleta):
 * - La persona crea una clave en Holded → Ajustes → API (de lectura, o
 *   también de escritura para que Atendel haga cosas) y la pega.
 * - "Authorization: Bearer <clave>". Base https://api.holded.com/api/v2.
 * - Valida con GET /account (permiso account:info.read); si la clave no
 *   tiene ese permiso, con GET /invoices?limit=1.
 * - Lee (paginación por cursor, limit hasta 100, sort=-date):
 *   GET /invoices (sales:invoices.read), /contacts y /contacts/search
 *   (contacts:contacts.read), /estimates, /sales-orders, /proformas,
 *   /sales-receipts y /waybills.
 * - HACE (con permisos de escritura en la clave; siguen «Qué hace solo»):
 *   POST /contacts (contacts:contacts.write) con su nota, POST /estimates
 *   (sales:estimates.write) y POST /invoices (sales:invoices.write; dinero:
 *   siempre espera el OK del dueño). El cliente se busca por su nombre exacto
 *   (un solo resultado) y va por contact_id; los conceptos van en items
 *   (name, units, price), sin impuestos (se agregan en Holded si aplican).
 * - No hay API para revocar la clave: se borra en Ajustes → API.
 */

const NOMBRE = "Holded";
const API = "https://api.holded.com/api/v2";

function api<T>(clave: string, ruta: string, params: Record<string, string | number | undefined>, senal?: AbortSignal) {
  return pedirJson<T>(NOMBRE, `${API}${ruta}${consulta(params)}`, {
    encabezados: { Authorization: `Bearer ${clave}`, Accept: "application/json" },
    senal,
    interpretar: (estado) => {
      if (estado === 401) return "Holded ya no reconoce la clave. Vuelve a pegarla en Tu negocio › Apps.";
      if (estado === 403) return "La clave de Holded no tiene permiso para esto. Dale el permiso en Holded → Ajustes → API.";
      return undefined;
    },
  });
}

type Pagina<T> = { items?: T[]; has_more?: boolean; cursor?: string | null };
type Documento = {
  id?: string;
  document_number?: string | null;
  contact_name?: string | null;
  description?: string | null;
  date?: string | null;
  due_date?: string | null;
  total?: string;
  currency?: string;
  status?: string;
  payments_total?: string;
  payments_pending?: string;
};
type Contacto = { id?: string; name?: string; trade_name?: string | null; code?: string | null; email?: string | null; mobile?: string | null; phone?: string | null; type?: string | null };

const ESTADO: Record<string, string> = {
  pending: "pendiente",
  completed: "cobrado",
  partial: "cobrado en parte",
  cancelled: "cancelado",
  failed: "fallido",
  overdue: "vencido",
  outstanding: "por cobrar",
};
const TIPO_CONTACTO: Record<string, string> = { client: "cliente", debtor: "deudor", supplier: "proveedor", creditor: "acreedor", lead: "prospecto" };
const DOCUMENTOS = {
  presupuestos: { ruta: "/estimates", nombre: "Presupuestos" },
  pedidos: { ruta: "/sales-orders", nombre: "Pedidos de venta" },
  proformas: { ruta: "/proformas", nombre: "Proformas" },
  tickets: { ruta: "/sales-receipts", nombre: "Tickets de venta" },
  albaranes: { ruta: "/waybills", nombre: "Albaranes" },
} as const;
type TipoDoc = keyof typeof DOCUMENTOS;
const ESTADOS_DOC = ["pending", "completed", "partial", "cancelled", "failed", "overdue"];

function lineaDocumento(d: Documento): string {
  const pendiente = Number(d.payments_pending ?? 0);
  return `- ${unir(
    d.document_number ? linea(d.document_number, 30) : "",
    fecha3(d.date, true),
    linea(d.contact_name, 80),
    `total ${dinero(d.total, d.currency)}`,
    pendiente > 0 ? `por cobrar ${dinero(pendiente, d.currency)}` : "",
    d.due_date ? `vence ${fecha3(d.due_date, true)}` : "",
    d.status ? ESTADO[d.status] ?? linea(d.status, 20) : "",
    linea(d.description, 80),
  )}`;
}

/* ---------------- Lo que HACE ---------------- */

const SIN_PERMISO = "La clave de Holded no tiene permiso para hacer esto. En Holded → Ajustes → API dale permiso de escritura (contactos, presupuestos o facturas) o crea otra clave, y pégala de nuevo en Tu negocio › Apps.";

function holdedHace<T>(clave: string, ruta: string, cuerpo: unknown, senal: AbortSignal) {
  return enviarJson<T>(NOMBRE, `${API}${ruta}`, { autorizacion: `Bearer ${clave}`, cuerpo, senal, permiso: SIN_PERMISO });
}

/** El cliente por su nombre exacto: uno solo (si hay varios o ninguno, no se adivina). */
async function contactoPorNombre(clave: string, nombre: string, senal: AbortSignal): Promise<{ id: string; nombre: string }> {
  const r = await api<Pagina<Contacto>>(clave, "/contacts/search", { name: nombre, limit: 10 }, senal);
  const exactos = (r.items ?? []).filter((c) => c.id && (c.name ?? "").trim().toLowerCase() === nombre.trim().toLowerCase());
  if (exactos.length !== 1)
    throw new ErrorProveedor(exactos.length ? `Hay ${exactos.length} contactos llamados «${linea(nombre, 60)}» en Holded: dime cuál (su correo o teléfono).` : `No encontré a «${linea(nombre, 60)}» en Holded. Escribe su nombre exacto, o guárdalo primero como contacto.`);
  return { id: String(exactos[0].id), nombre: linea(exactos[0].name, 100) };
}

/** Los conceptos de un presupuesto o una factura (hasta 10): nombre, cantidad y precio por unidad. */
type Concepto = { nombre: string; cantidad: number; precio: number };
function argConceptos(args: Record<string, unknown>): Concepto[] {
  const crudos = Array.isArray(args.conceptos) ? args.conceptos : [];
  if (!crudos.length) throw new ErrorProveedor("Faltan los «conceptos»: qué se cobra, cuántos y a qué precio.");
  if (crudos.length > 10) throw new ErrorProveedor("Como máximo 10 conceptos por documento.");
  return crudos.map((c, i) => {
    const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
    const nombre = txt(o, "nombre", { requerido: true, max: 200 });
    const cantidad = Number(o.cantidad ?? 1);
    if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 10_000) throw new ErrorProveedor(`La cantidad del concepto ${i + 1} no es válida.`);
    return { nombre, cantidad: Math.round(cantidad * 100) / 100, precio: argMonto(o, "precio") };
  });
}
const totalDe = (cs: Concepto[]) => Math.round(cs.reduce((n, c) => n + c.cantidad * c.precio, 0) * 100) / 100;
/** Un monto en la moneda elegida o, si no se eligió, sin símbolo (va en la moneda de la cuenta de Holded): lo que apruebas es lo que se crea. */
const monto = (n: number, moneda: string) => (moneda ? pesos(n, moneda) : new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n));
const enMoneda = (moneda: string) => (moneda ? "" : " en la moneda de tu cuenta de Holded");
const listaConceptos = (cs: Concepto[], moneda: string) => cs.map((c) => `${c.cantidad} × ${linea(c.nombre, 60)} (${monto(c.precio, moneda)})`).join(", ");
const ESQUEMA_CONCEPTOS = {
  type: "array",
  maxItems: 10,
  items: {
    type: "object",
    properties: { nombre: { type: "string" }, cantidad: { type: "number", description: "Por omisión 1." }, precio: { type: "number", description: "Precio por unidad, sin impuestos." } },
    required: ["nombre", "precio"],
    additionalProperties: false,
  },
} as const;
const hoyMx = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const holdedContacto = herramienta({
  nombre: "holded_crear_contacto",
  descripcion: "GUARDA un contacto nuevo en Holded (cliente o prospecto): nombre, correo, teléfono, RFC o NIF y una nota opcional.",
  app: "holded",
  agentes: ["iris", "victor"],
  proveedor: NOMBRE,
  esquema: esquema(
    {
      nombre: { type: "string" },
      tipo: { type: "string", enum: ["cliente", "prospecto"], description: "Por omisión cliente." },
      correo: { type: "string" },
      telefono: { type: "string" },
      rfc: { type: "string", description: "RFC o NIF (opcional)." },
      nota: { type: "string", description: "Una nota para el contacto (opcional)." },
    },
    ["nombre"],
  ),
  hace: { categoria: "apps", resumen: (args) => `Guardar a «${linea(txt(args, "nombre", { requerido: true, max: 120 }), 60)}» como ${args.tipo === "prospecto" ? "prospecto" : "cliente"} en Holded` },
  async ejecutar(args, ctx) {
    const nombre = txt(args, "nombre", { requerido: true, max: 120 });
    const correo = argCorreo(args);
    const telefono = argTelefono(args);
    const rfc = txt(args, "rfc", { max: 20 }).toUpperCase();
    if (rfc && !/^[A-Z0-9Ñ&-]{8,20}$/.test(rfc)) throw new ErrorProveedor("Ese RFC o NIF no tiene la forma correcta.");
    const nota = txt(args, "nota", { max: 1000 });
    const t = await ctx.token();
    await holdedHace(
      t.access_token,
      "/contacts",
      {
        name: nombre,
        type: args.tipo === "prospecto" ? "lead" : "client",
        ...(correo ? { email: correo } : {}),
        ...(telefono ? { mobile: telefono } : {}),
        ...(rfc ? { vat_number: rfc } : {}),
        ...(nota ? { notes: [{ name: "Nota de Atendel", description: nota }] } : {}),
      },
      ctx.senal,
    );
    return `Listo: guardé a «${linea(nombre, 120)}» en Holded.`;
  },
});

function documentoHolded(tipo: "presupuesto" | "factura") {
  const ruta = tipo === "presupuesto" ? "/estimates" : "/invoices";
  return herramienta({
    nombre: tipo === "presupuesto" ? "holded_crear_presupuesto" : "holded_crear_factura",
    descripcion:
      tipo === "presupuesto"
        ? "CREA un presupuesto en Holded para un contacto que ya existe (por su nombre exacto), con sus conceptos (nombre, cantidad y precio). No lo manda: queda en Holded para revisarlo y enviarlo."
        : "CREA una factura de venta en Holded para un contacto que ya existe (por su nombre exacto), con sus conceptos. Es dinero: siempre espera el OK del dueño. No la manda: queda en Holded.",
    app: "holded",
    agentes: ["iris", "victor"],
    proveedor: NOMBRE,
    esquema: esquema(
      {
        cliente: { type: "string", description: "Nombre exacto del contacto en Holded." },
        conceptos: ESQUEMA_CONCEPTOS,
        moneda: { type: "string", description: "MXN, EUR, USD… (por omisión, la de tu cuenta de Holded)." },
        dias_para_pagar: { type: "integer", minimum: 0, maximum: 90 },
        nota: { type: "string", description: "Una nota para el documento (opcional)." },
      },
      ["cliente", "conceptos"],
    ),
    hace: {
      categoria: tipo === "presupuesto" ? "apps" : "dinero",
      resumen(args) {
        const cs = argConceptos(args);
        const moneda = args.moneda ? argMoneda(args) : "";
        return `Crear en Holded ${tipo === "presupuesto" ? "un presupuesto" : "una factura"} por ${monto(totalDe(cs), moneda)}${enMoneda(moneda)} para ${linea(txt(args, "cliente", { requerido: true, max: 120 }), 60)}: ${listaConceptos(cs, moneda)}`;
      },
    },
    async ejecutar(args, ctx) {
      const cliente = txt(args, "cliente", { requerido: true, max: 120 });
      const cs = argConceptos(args);
      const moneda = args.moneda ? argMoneda(args) : "";
      const dias = Number.isInteger(Number(args.dias_para_pagar)) ? Math.min(90, Math.max(0, Number(args.dias_para_pagar))) : 0;
      const nota = txt(args, "nota", { max: 1000 });
      const t = await ctx.token();
      const c = await contactoPorNombre(t.access_token, cliente, ctx.senal);
      const hoy = hoyMx();
      const vence = new Date(Date.parse(`${hoy}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
      const r = await holdedHace<{ id?: string }>(
        t.access_token,
        ruta,
        {
          contact_id: c.id,
          date: hoy,
          due_date: vence,
          ...(moneda ? { currency: moneda } : {}),
          ...(nota ? { notes: nota } : {}),
          items: cs.map((x) => ({ name: x.nombre, type: "service", units: x.cantidad, price: x.precio.toFixed(2) })),
        },
        ctx.senal,
      );
      return `Listo: creé en Holded ${tipo === "presupuesto" ? "el presupuesto" : "la factura"} por ${monto(totalDe(cs), moneda)}${enMoneda(moneda)} para ${c.nombre}, sin impuestos (agrégalos en Holded si aplican).${r.id ? ` (id ${linea(r.id, 40)})` : ""}`;
    },
  });
}

function filtrosFecha(args: Record<string, unknown>) {
  const desde = argDia(args, "desde");
  const hasta = argDia(args, "hasta");
  return { start_date: desde ? isoMx(desde) : undefined, end_date: hasta ? isoMx(hasta, true) : undefined };
}

export const adaptador: Adaptador = {
  proveedor: "holded",
  autenticacion: "llave",
  variables: [],

  async validarLlave(llave) {
    const clave = llave.trim();
    if (!/^[A-Za-z0-9_.-]{16,200}$/.test(clave)) throw new ErrorProveedor("Esa no parece una clave de la API de Holded (créala en Holded → Ajustes → API).");
    const extra: Record<string, string> = {};
    try {
      const c = await api<Record<string, unknown>>(clave, "/account", {});
      const datos = (c.data && typeof c.data === "object" ? c.data : c) as Record<string, unknown>;
      const nombre = [datos.name, datos.company_name, datos.trade_name, datos.email].find((v) => typeof v === "string" && v.trim());
      if (nombre) extra.nombre = linea(nombre, 120);
    } catch (e) {
      if (e instanceof ErrorProveedor && e.status === 401) throw llaveRechazada(NOMBRE, "Holded → Ajustes → API");
      // Sin permiso para la cuenta: basta con poder leer facturas
      try {
        await api(clave, "/invoices", { limit: 1 });
      } catch {
        throw llaveRechazada(NOMBRE, "Holded → Ajustes → API; dale permiso de lectura de facturas");
      }
    }
    return { access_token: clave, extra };
  },

  async cuenta(t) {
    return t.extra?.nombre || "Cuenta de Holded";
  },

  herramientas: [
    holdedContacto,
    documentoHolded("presupuesto"),
    documentoHolded("factura"),
    herramienta({
      nombre: "holded_facturas",
      descripcion:
        "Lista las facturas de venta de Holded, de la más nueva a la más vieja: número, fecha, cliente, total, lo que falta por cobrar, vencimiento y estado. Se puede filtrar por estado y fechas. Solo lectura.",
      app: "holded",
      agentes: ["iris", "victor"],
      proveedor: NOMBRE,
      esquema: esquema({
        estado: { type: "string", enum: [...ESTADOS_DOC, "outstanding"], description: "pending = pendientes, outstanding = por cobrar, overdue = vencidas, completed = cobradas…" },
        desde: { type: "string", description: "Fecha inicial AAAA-MM-DD." },
        hasta: { type: "string", description: "Fecha final AAAA-MM-DD." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántas facturas. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const estado = argTexto(args, "estado", 20);
        if (estado && !ESTADO[estado]) throw new ErrorProveedor(`"estado" puede ser ${Object.keys(ESTADO).join(", ")}.`);
        const fechas = filtrosFecha(args);
        const t = await ctx.token();
        const r = await api<Pagina<Documento>>(t.access_token, "/invoices", { limit: argEntero(args, "limite", 20, 1, 50), sort: "-date", status: estado || undefined, ...fechas }, ctx.senal);
        const lista = r.items ?? [];
        if (!lista.length) return estado || fechas.start_date || fechas.end_date ? "No encontré facturas en Holded con esos datos." : "No hay facturas en Holded.";
        return [`Facturas de Holded (${lista.length}${r.has_more ? ", hay más" : ""}, de la más reciente):`, ...lista.map(lineaDocumento)].join("\n");
      },
    }),
    herramienta({
      nombre: "holded_contactos",
      descripcion:
        "Busca contactos en Holded (clientes, proveedores y prospectos): nombre, RFC o NIF, correo y teléfonos. Busca por nombre (empieza con), o exacto por correo o teléfono. Sin texto, regresa los primeros. Solo lectura.",
      app: "holded",
      agentes: ["iris", "victor"],
      proveedor: NOMBRE,
      esquema: esquema({
        buscar: { type: "string", description: "Nombre (o el inicio del nombre), correo o teléfono." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántos contactos. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const buscar = argTexto(args, "buscar", 120);
        const limite = argEntero(args, "limite", 20, 1, 50);
        const t = await ctx.token();
        const telefono = buscar.replace(/[\s()-]/g, "");
        const r = !buscar
          ? await api<Pagina<Contacto>>(t.access_token, "/contacts", { limit: limite }, ctx.senal)
          : buscar.includes("@")
            ? await api<Pagina<Contacto>>(t.access_token, "/contacts", { email: buscar, limit: limite }, ctx.senal)
            : /^\+?\d{7,15}$/.test(telefono)
              ? await api<Pagina<Contacto>>(t.access_token, "/contacts", { phone: telefono, limit: limite }, ctx.senal)
              : await api<Pagina<Contacto>>(t.access_token, "/contacts/search", { name: buscar, limit: limite }, ctx.senal);
        let lista = r.items ?? [];
        // Holded busca el teléfono fijo y el móvil por separado
        if (!lista.length && buscar && /^\+?\d{7,15}$/.test(telefono)) lista = (await api<Pagina<Contacto>>(t.access_token, "/contacts", { mobile: telefono, limit: limite }, ctx.senal)).items ?? [];
        if (!lista.length) return buscar ? `No encontré contactos en Holded con "${linea(buscar, 60)}".` : "No hay contactos en Holded.";
        return [
          `Contactos de Holded${buscar ? ` con "${linea(buscar, 60)}"` : ""} (${lista.length}${r.has_more ? ", hay más" : ""}):`,
          ...lista.map(
            (c) =>
              `- ${unir(
                linea(c.name, 100) || "Sin nombre",
                c.trade_name && c.trade_name !== c.name ? linea(c.trade_name, 60) : "",
                linea(c.code, 20),
                linea(c.email, 80),
                linea(c.mobile, 30),
                linea(c.phone, 30),
                c.type ? TIPO_CONTACTO[c.type] ?? linea(c.type, 20) : "",
              )}`,
          ),
        ].join("\n");
      },
    }),
    herramienta({
      nombre: "holded_documentos",
      descripcion:
        "Lista otros documentos de venta de Holded, del más nuevo al más viejo: presupuestos, pedidos de venta, proformas, tickets de venta o albaranes (número, fecha, cliente, total y estado). Solo lectura.",
      app: "holded",
      agentes: ["iris"],
      proveedor: NOMBRE,
      esquema: esquema(
        {
          tipo: { type: "string", enum: Object.keys(DOCUMENTOS), description: "Qué documentos: presupuestos, pedidos, proformas, tickets o albaranes." },
          estado: { type: "string", enum: ESTADOS_DOC, description: "Filtrar por estado. Vacío: todos." },
          desde: { type: "string", description: "Fecha inicial AAAA-MM-DD." },
          hasta: { type: "string", description: "Fecha final AAAA-MM-DD." },
          limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántos documentos. Por defecto 20." },
        },
        ["tipo"],
      ),
      async ejecutar(args, ctx) {
        const tipo = argTexto(args, "tipo", 20) as TipoDoc;
        const doc = DOCUMENTOS[tipo];
        if (!doc) throw new ErrorProveedor(`"tipo" puede ser ${Object.keys(DOCUMENTOS).join(", ")}.`);
        const estado = argTexto(args, "estado", 20);
        if (estado && !ESTADOS_DOC.includes(estado)) throw new ErrorProveedor(`"estado" puede ser ${ESTADOS_DOC.join(", ")}.`);
        const t = await ctx.token();
        const r = await api<Pagina<Documento>>(t.access_token, doc.ruta, { limit: argEntero(args, "limite", 20, 1, 50), sort: "-date", status: estado || undefined, ...filtrosFecha(args) }, ctx.senal);
        const lista = r.items ?? [];
        if (!lista.length) return `No hay ${doc.nombre.toLowerCase()} en Holded con esos datos.`;
        return [`${doc.nombre} de Holded (${lista.length}${r.has_more ? ", hay más" : ""}, del más reciente):`, ...lista.map(lineaDocumento)].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as holded };
