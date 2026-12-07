import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
import type { PagoEntrante } from "./comun-ventas";
import { ErrorProveedor, argEntero, argTexto, consulta, esquema, herramienta, linea, pedirJson, unir } from "./_comun-1";
import { dinero, fecha3, llaveRechazada } from "./_comun-3";
import { aCentavos, argDiasEntre, argId, argMonto, coincidePersona, pesos } from "./_escribe";

/**
 * CONEKTA (por llave; developers.conekta.com, API 2.3.0, nov 2026):
 * - La persona copia su llave PRIVADA en panel.conekta.com → Desarrolladores
 *   → API Keys (empieza con "key_"). Sirve igual en modo prueba y producción:
 *   la llave dice cuál.
 * - Autenticación Bearer con la llave, Accept
 *   "application/vnd.conekta-v2.3.0+json" y Accept-Language "es".
 * - Valida con GET /companies/current (nombre de la empresa); si esa ruta no
 *   está disponible para la cuenta, con GET /orders?limit=1.
 * - Lee: GET /orders y GET /charges (limit hasta 250, search por correo o
 *   referencia; montos en centavos y fechas en segundos).
 * - Conekta no deja revocar la llave por API: se borra o rota en su panel.
 */

const NOMBRE = "Conekta";
const API = "https://api.conekta.io";
const ACEPTA = "application/vnd.conekta-v2.3.0+json";
const FORMA_LLAVE = /^key_[A-Za-z0-9]{10,100}$/;

function api<T>(llave: string, ruta: string, params: Record<string, string | number | undefined>, senal?: AbortSignal) {
  return pedirJson<T>(NOMBRE, `${API}${ruta}${consulta(params)}`, {
    encabezados: { Authorization: `Bearer ${llave}`, Accept: ACEPTA, "Accept-Language": "es" },
    senal,
    interpretar: (estado) => (estado === 401 ? "Conekta ya no reconoce la llave. Vuelve a pegar tu llave privada en Tu negocio › Apps." : undefined),
  });
}

const ESTADO: Record<string, string> = {
  paid: "pagado",
  pending_payment: "pendiente de pago",
  expired: "vencido",
  refunded: "reembolsado",
  partially_refunded: "reembolsado en parte",
  charged_back: "contracargo",
  pre_authorized: "preautorizado",
  voided: "anulado",
  declined: "rechazado",
  canceled: "cancelado",
};
const estado = (s?: string) => (s ? ESTADO[s] ?? linea(s, 30) : "");

type Metodo = { type?: string; brand?: string; last4?: string; reference?: string; bank?: string; clabe?: string };
type Cargo = { id?: string; amount?: number; currency?: string; status?: string; created_at?: number; paid_at?: number | null; description?: string; order_id?: string; payment_method?: Metodo };
type Orden = {
  id?: string;
  amount?: number;
  currency?: string;
  payment_status?: string;
  created_at?: number;
  customer_info?: { name?: string; email?: string; phone?: string };
  line_items?: { data?: { name?: string; quantity?: number }[] };
  charges?: { data?: Cargo[] };
};
type Lista<T> = { data?: T[]; has_more?: boolean };

const ESTADOS_ORDEN = ["paid", "pending_payment", "expired", "refunded", "partially_refunded", "charged_back", "pre_authorized", "voided", "declined", "canceled"];

function metodo(m?: Metodo): string {
  if (!m?.type) return "";
  const t = m.type.toLowerCase();
  if (t.includes("card")) return unir("tarjeta", linea(m.brand, 20), m.last4 ? `****${linea(m.last4, 4)}` : "");
  if (t.includes("cash") || t.includes("oxxo")) return "efectivo (OXXO u otra tienda)";
  if (t.includes("spei") || t.includes("bank")) return "transferencia SPEI";
  return linea(m.type, 30);
}

/** Los cargos pagados de las últimas 24 horas. */
export async function pagosEntrantesConekta(t: Tokens, senal: AbortSignal): Promise<PagoEntrante[]> {
  const r = await api<Lista<Cargo>>(t.access_token, "/charges", { limit: 50 }, senal);
  const desde = Date.now() / 1000 - 86_400;
  return (r.data ?? [])
    .filter((c) => c.status === "paid" && c.id && Number(c.paid_at ?? c.created_at ?? 0) >= desde)
    .map((c) => ({
      id: String(c.id),
      monto: (Number(c.amount) || 0) / 100,
      moneda: String(c.currency ?? "MXN"),
      quien: "",
      correo: "",
      concepto: c.description ?? "",
      fecha: new Date(Number(c.paid_at ?? c.created_at ?? 0) * 1000),
    }));
}

/* ---------------- Lo que HACE ---------------- */

function conektaHace<T>(llave: string, ruta: string, cuerpo: unknown, senal: AbortSignal) {
  return pedirJson<T>(NOMBRE, `${API}${ruta}`, {
    metodo: "POST",
    encabezados: { Authorization: `Bearer ${llave}`, Accept: ACEPTA, "Accept-Language": "es", "Content-Type": "application/json" },
    cuerpo: JSON.stringify(cuerpo),
    senal,
    interpretar: (estado, c) => {
      if (estado === 401) return "Conekta ya no reconoce la llave. Vuelve a pegar tu llave privada en Tu negocio › Apps.";
      const m = (c as { details?: { message?: unknown }[] } | null)?.details?.[0]?.message;
      return typeof m === "string" ? `Conekta dijo: ${linea(m, 200)}` : undefined;
    },
  });
}

const conektaLinkPago = herramienta({
  nombre: "conekta_crear_link_de_pago",
  descripcion: "CREA un link de pago de Conekta (tarjeta, efectivo en OXXO y transferencia SPEI) por un monto y concepto, para mandárselo a un cliente. Regresa el link.",
  app: "conekta",
  agentes: ["iris", "victor"],
  proveedor: NOMBRE,
  esquema: esquema(
    { concepto: { type: "string" }, monto: { type: "number", description: "Monto en pesos." }, dias_vigencia: { type: "integer", minimum: 1, maximum: 30, description: "Por omisión 7." } },
    ["concepto", "monto"],
  ),
  hace: { categoria: "dinero", resumen: (args) => `Crear un link de pago de Conekta por ${pesos(argMonto(args))} («${linea(argTexto(args, "concepto", 120), 80)}»)` },
  async ejecutar(args, ctx) {
    const concepto = argTexto(args, "concepto", 120);
    if (!concepto) throw new ErrorProveedor("Falta el concepto.");
    const monto = argMonto(args);
    const dias = argDiasEntre(args, "dias_vigencia", 1, 30, 7);
    const t = await ctx.token();
    const r = await conektaHace<{ url?: string }>(
      t.access_token,
      "/checkouts",
      {
        name: concepto,
        type: "PaymentLink",
        recurrent: false,
        expires_at: Math.floor(Date.now() / 1000) + dias * 86_400,
        allowed_payment_methods: ["card", "cash", "bank_transfer"],
        needs_shipping_contact: false,
        order_template: { currency: "MXN", line_items: [{ name: concepto, unit_price: aCentavos(monto), quantity: 1 }] },
      },
      ctx.senal,
    );
    return `Listo: link de pago por ${pesos(monto)} («${linea(concepto, 80)}», vale ${dias} días): ${r.url ?? "(Conekta no regresó el link)"}`;
  },
});

const conektaReembolso = herramienta({
  nombre: "conekta_reembolsar",
  descripcion: "REEMBOLSA una orden pagada de Conekta (completa o una parte). Necesita el id de la orden (ord_…, de la lista de órdenes) y de quién es (nombre o correo): se revisa antes.",
  app: "conekta",
  agentes: ["iris"],
  proveedor: NOMBRE,
  esquema: esquema({ orden: { type: "string" }, de_quien: { type: "string" }, monto: { type: "number" } }, ["orden", "de_quien"]),
  hace: {
    categoria: "dinero",
    resumen: (args) => {
      const monto = argMonto(args, "monto", { requerido: false });
      return `Reembolsar ${monto ? pesos(monto) : "completa"} la orden de ${linea(argTexto(args, "de_quien", 120), 60)} en Conekta (${argId(args, "orden", "una orden de Conekta", /^ord_[A-Za-z0-9]{6,40}$/)})`;
    },
  },
  async ejecutar(args, ctx) {
    const orden = argId(args, "orden", "una orden de Conekta", /^ord_[A-Za-z0-9]{6,40}$/);
    const monto = argMonto(args, "monto", { requerido: false });
    const t = await ctx.token();
    const o = await api<{ amount?: number; amount_refunded?: number; payment_status?: string; customer_info?: { name?: string; email?: string } }>(t.access_token, `/orders/${orden}`, {}, ctx.senal);
    if (!coincidePersona(argTexto(args, "de_quien", 120), [o.customer_info?.name, o.customer_info?.email]))
      throw new ErrorProveedor(`No lo hice: esa orden es de ${linea(o.customer_info?.name || o.customer_info?.email || "alguien más", 60)}. Revisa cuál es.`);
    if (o.payment_status !== "paid" && o.payment_status !== "partially_refunded") throw new ErrorProveedor("Solo se reembolsan órdenes pagadas.");
    const disponible = (o.amount ?? 0) - (o.amount_refunded ?? 0);
    const centavos = monto ? aCentavos(monto) : disponible;
    if (centavos <= 0 || centavos > disponible) throw new ErrorProveedor(`De esa orden solo quedan ${dinero(disponible, "MXN", { centavos: true })} por reembolsar.`);
    await conektaHace(t.access_token, `/orders/${orden}/refunds`, { reason: "requested_by_client", amount: centavos }, ctx.senal);
    return `Listo: reembolso de ${dinero(centavos, "MXN", { centavos: true })} a ${linea(o.customer_info?.name || o.customer_info?.email, 80)}.`;
  },
});

export const adaptador: Adaptador = {
  proveedor: "conekta",
  autenticacion: "llave",
  variables: [],

  async validarLlave(llave) {
    const k = llave.trim();
    if (!FORMA_LLAVE.test(k)) throw new ErrorProveedor('Esa no parece una llave privada de Conekta. Empieza con "key_" (está en tu panel → Desarrolladores → API Keys).');
    const t: Tokens = { access_token: k, extra: {} };
    try {
      const c = await api<{ id?: string; name?: string }>(k, "/companies/current", {});
      if (c.name) t.extra!.empresa = linea(c.name, 120);
    } catch (e) {
      if (e instanceof ErrorProveedor && e.status === 401) throw llaveRechazada(NOMBRE, "panel → Desarrolladores → API Keys, la llave privada");
      // Sin acceso a /companies/current: basta con poder leer órdenes
      try {
        await api(k, "/orders", { limit: 1 });
      } catch {
        throw llaveRechazada(NOMBRE, "panel → Desarrolladores → API Keys, la llave privada");
      }
    }
    return t;
  },

  async cuenta(t) {
    return t.extra?.empresa || "Cuenta de Conekta";
  },

  herramientas: [conektaLinkPago, conektaReembolso, 
    herramienta({
      nombre: "conekta_ordenes",
      descripcion:
        "Lista las órdenes de cobro recientes en Conekta (de la más nueva a la más vieja): fecha, monto, estado del pago, cliente y productos. Se puede buscar por correo o referencia y filtrar por estado. Solo lectura.",
      app: "conekta",
      agentes: ["iris"],
      proveedor: NOMBRE,
      esquema: esquema({
        buscar: { type: "string", description: "Correo del cliente o referencia de la orden." },
        estado: { type: "string", enum: ESTADOS_ORDEN, description: "Estado del pago (paid = pagadas, pending_payment = pendientes…). Vacío: todas." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántas órdenes. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const buscar = argTexto(args, "buscar", 120);
        const est = argTexto(args, "estado", 30);
        if (est && !ESTADOS_ORDEN.includes(est)) throw new ErrorProveedor(`"estado" puede ser ${ESTADOS_ORDEN.join(", ")}.`);
        const t = await ctx.token();
        const r = await api<Lista<Orden>>(t.access_token, "/orders", { limit: argEntero(args, "limite", 20, 1, 50), search: buscar || undefined, payment_status: est || undefined }, ctx.senal);
        const lista = r.data ?? [];
        if (!lista.length) return buscar || est ? "No encontré órdenes en Conekta con esos datos." : "No hay órdenes en Conekta.";
        return [
          `Órdenes de Conekta${buscar ? ` con "${linea(buscar, 60)}"` : ""} (${lista.length}${r.has_more ? ", hay más" : ""}):`,
          ...lista.map((o) => {
            const productos = (o.line_items?.data ?? [])
              .slice(0, 4)
              .map((p) => `${linea(p.name, 50)}${p.quantity && p.quantity > 1 ? ` x${p.quantity}` : ""}`)
              .filter(Boolean)
              .join(", ");
            return `- ${unir(
              fecha3(o.created_at),
              dinero(o.amount, o.currency, { centavos: true }),
              estado(o.payment_status),
              linea(o.customer_info?.name, 80),
              linea(o.customer_info?.email, 80),
              productos,
              metodo(o.charges?.data?.[0]?.payment_method),
              o.id ? `id ${linea(o.id, 40)}` : "",
            )}`;
          }),
        ].join("\n");
      },
    }),
    herramienta({
      nombre: "conekta_cargos",
      descripcion:
        "Lista los cargos (intentos de pago) recientes en Conekta: fecha, monto, estado, método (tarjeta, OXXO, SPEI), descripción y orden. Se puede buscar por correo o referencia. Solo lectura.",
      app: "conekta",
      agentes: ["iris"],
      proveedor: NOMBRE,
      esquema: esquema({
        buscar: { type: "string", description: "Correo o referencia." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántos cargos. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const buscar = argTexto(args, "buscar", 120);
        const t = await ctx.token();
        const r = await api<Lista<Cargo>>(t.access_token, "/charges", { limit: argEntero(args, "limite", 20, 1, 50), search: buscar || undefined }, ctx.senal);
        const lista = r.data ?? [];
        if (!lista.length) return buscar ? `No encontré cargos en Conekta con "${linea(buscar, 60)}".` : "No hay cargos en Conekta.";
        return [
          `Cargos de Conekta${buscar ? ` con "${linea(buscar, 60)}"` : ""} (${lista.length}${r.has_more ? ", hay más" : ""}):`,
          ...lista.map(
            (c) =>
              `- ${unir(
                fecha3(c.created_at),
                dinero(c.amount, c.currency, { centavos: true }),
                estado(c.status),
                metodo(c.payment_method),
                linea(c.description, 100),
                c.paid_at ? `pagado ${fecha3(c.paid_at)}` : "",
                c.order_id ? `orden ${linea(c.order_id, 40)}` : "",
              )}`,
          ),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as conekta };
