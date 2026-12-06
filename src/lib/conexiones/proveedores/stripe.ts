import type { Adaptador, Herramienta, Tokens } from "@/lib/nucleo-tipos";
import { ErrorArgs, fechaMx, linea, pedirJson } from "../http";
import { ErrorApi } from "../oauth";
import { argDias, argLimite, consultar, desdeCentavos, dinero, haceDias, propDias, propLimite, senalCorta, sumar, totales } from "./comun-ventas";
import { formulario, pedirJson as pedirJson1 } from "./_comun-1";
import { aCentavos, argCorreo, argDiasEntre, argId, argMoneda, argMonto, argTelefono, claveUnica, coincidePersona, pesos } from "./_escribe";
import { argTexto } from "../http";

/**
 * STRIPE, por llave: la persona crea en su panel de Stripe una llave
 * RESTRINGIDA (rk_live_… o rk_test_…) con permiso de lectura en Balance,
 * Charges, PaymentIntents y Customers (y, para que HAGA cosas, de escritura
 * en Payment Links, Products, Prices, Customers, Invoices, Refunds y
 * Subscriptions), y la pega en la tarjeta.
 * Las llaves secretas (sk_…) se rechazan: dan permiso de todo.
 * Docs: https://docs.stripe.com/keys y https://docs.stripe.com/api
 * Tokens: access_token = la llave (cifrada); extra.cuenta y extra.modo.
 */

const API = "https://api.stripe.com/v1";
const APP = "Stripe";
const RESTRINGIDA = /^rk_(live|test)_[A-Za-z0-9]{10,}$/;
export const MENSAJE_NO_RESTRINGIDA = "Esa llave no es restringida: usa una llave restringida (empieza con rk_live_), con los permisos que quieras darle. Créala en Stripe → Desarrolladores → Llaves de API → Crear llave restringida.";

const pedido = (token: string, senal: AbortSignal) => ({ token, senal, proveedor: "stripe" as const });
const llaveDe = async (ctx: { token: () => Promise<Tokens> }) => (await ctx.token()).access_token;

type Lista<T> = { data?: T[]; has_more?: boolean };
type Cargo = {
  id: string;
  amount?: number;
  amount_refunded?: number;
  currency?: string;
  created?: number;
  status?: string;
  paid?: boolean;
  refunded?: boolean;
  description?: string | null;
  customer?: string | null;
  receipt_email?: string | null;
  billing_details?: { name?: string | null; email?: string | null } | null;
  payment_method_details?: { type?: string } | null;
  failure_message?: string | null;
};
type Intento = { id: string; amount?: number; currency?: string; created?: number; status?: string; description?: string | null; customer?: string | null };
type Saldo = { available?: { amount: number; currency: string }[]; pending?: { amount: number; currency: string }[] };
type Cuenta = { id?: string; email?: string | null; business_profile?: { name?: string | null } | null; settings?: { dashboard?: { display_name?: string | null } } | null };

const ESTADO_INTENTO: Record<string, string> = {
  requires_payment_method: "esperando el método de pago",
  requires_confirmation: "por confirmar",
  requires_action: "esperando que el cliente autorice",
  processing: "procesando",
  requires_capture: "autorizado, falta capturar",
  canceled: "cancelado",
  succeeded: "cobrado",
};

const quien = (c: Cargo) => linea(c.billing_details?.name || c.billing_details?.email || c.receipt_email || c.customer || "cliente sin nombre", 80);
const estadoCargo = (c: Cargo) =>
  c.refunded ? "reembolsado" : (c.amount_refunded ?? 0) > 0 ? "reembolso parcial" : c.status === "succeeded" ? "cobrado" : c.status === "pending" ? "pendiente" : c.status === "failed" ? "rechazado" : linea(c.status, 30);

/** Lista paginada de cargos de los últimos `dias` (máximo `paginas` × 100). */
async function cargosDesde(token: string, senal: AbortSignal, dias: number, maximo: number, paginas = 1): Promise<Cargo[]> {
  const desde = Math.floor(haceDias(dias).getTime() / 1000);
  const todos: Cargo[] = [];
  let despues = "";
  for (let i = 0; i < paginas && todos.length < maximo; i++) {
    const q = new URLSearchParams({ limit: String(Math.min(100, maximo - todos.length)), "created[gte]": String(desde) });
    if (despues) q.set("starting_after", despues);
    const d = await pedirJson<Lista<Cargo>>(`${API}/charges?${q}`, pedido(token, senal));
    const lote = d.data ?? [];
    todos.push(...lote);
    if (!d.has_more || !lote.length) break;
    despues = lote[lote.length - 1].id;
  }
  return todos;
}

/* ---------------- Herramientas (solo lectura) ---------------- */

const pagosRecientes: Herramienta = {
  nombre: "stripe_pagos_recientes",
  descripcion:
    "Pagos recientes de la cuenta de Stripe de la persona (solo lectura): cobros con tarjeta (cobrados, rechazados o reembolsados) y pagos que siguen sin completarse. Regresa fecha, monto, estado y cliente, más el total cobrado.",
  app: "stripe",
  agentes: ["iris"],
  esquema: { type: "object", properties: { dias: propDias(90), limite: propLimite(50) }, additionalProperties: false },
  async ejecutar(args, ctx) {
    const dias = argDias(args);
    const limite = argLimite(args);
    return consultar(APP, ctx.senal, async (senal) => {
      const token = await llaveDe(ctx);
      const desde = String(Math.floor(haceDias(dias).getTime() / 1000));
      const [cargos, intentos] = await Promise.allSettled([
        cargosDesde(token, senal, dias, limite),
        pedirJson<Lista<Intento>>(`${API}/payment_intents?${new URLSearchParams({ limit: "50", "created[gte]": desde })}`, pedido(token, senal)),
      ]);
      if (cargos.status === "rejected" && intentos.status === "rejected") throw cargos.reason;
      const lineas: string[] = [];
      if (cargos.status === "fulfilled") {
        const cobrado = new Map<string, number>();
        for (const c of cargos.value) if (c.status === "succeeded") sumar(cobrado, c.currency, desdeCentavos((c.amount ?? 0) - (c.amount_refunded ?? 0), c.currency));
        lineas.push(`Cobros de los últimos ${dias} días (${cargos.value.length}${cargos.value.length >= limite ? ", los más recientes" : ""}). Cobrado neto: ${totales(cobrado)}.`);
        for (const c of cargos.value) {
          const falla = c.status === "failed" && c.failure_message ? ` (${linea(c.failure_message, 80)})` : "";
          lineas.push(`- ${fechaMx((c.created ?? 0) * 1000)} · ${dinero(desdeCentavos(c.amount, c.currency), c.currency)} · ${estadoCargo(c)}${falla} · ${quien(c)}${c.description ? ` · ${linea(c.description, 80)}` : ""} · id ${c.id}`);
        }
        if (!cargos.value.length) lineas.push("- No hay cobros en ese periodo.");
      } else if (cargos.reason instanceof ErrorApi && cargos.reason.status === 401) {
        throw cargos.reason;
      } else {
        lineas.push("(La llave no deja ver los cobros: dale permiso de lectura en «Charges».)");
      }
      if (intentos.status === "fulfilled") {
        const abiertos = (intentos.value.data ?? []).filter((i) => i.status && i.status !== "succeeded" && i.status !== "canceled");
        if (abiertos.length) {
          lineas.push("", `Pagos sin completar (${abiertos.length}):`);
          for (const i of abiertos.slice(0, 15)) lineas.push(`- ${fechaMx((i.created ?? 0) * 1000)} · ${dinero(desdeCentavos(i.amount, i.currency), i.currency)} · ${ESTADO_INTENTO[i.status ?? ""] ?? linea(i.status, 30)}${i.description ? ` · ${linea(i.description, 80)}` : ""}`);
        }
      } else if (intentos.reason instanceof ErrorApi && intentos.reason.status === 401) {
        throw intentos.reason;
      }
      return lineas.join("\n");
    });
  },
};

const saldo: Herramienta = {
  nombre: "stripe_saldo",
  descripcion: "Saldo de la cuenta de Stripe (solo lectura): lo disponible para depositar y lo que sigue pendiente, por moneda.",
  app: "stripe",
  agentes: ["iris"],
  esquema: { type: "object", properties: {}, additionalProperties: false },
  async ejecutar(_args, ctx) {
    return consultar(APP, ctx.senal, async (senal) => {
      const d = await pedirJson<Saldo>(`${API}/balance`, pedido(await llaveDe(ctx), senal));
      const fila = (xs: Saldo["available"]) => {
        const m = new Map<string, number>();
        for (const x of xs ?? []) sumar(m, x.currency, desdeCentavos(x.amount, x.currency));
        return totales(m);
      };
      return [`Saldo de Stripe:`, `- Disponible: ${fila(d.available)}`, `- Pendiente (aún no se libera): ${fila(d.pending)}`].join("\n");
    });
  },
};

const mejoresClientes: Herramienta = {
  nombre: "stripe_clientes_con_mas_pagos",
  descripcion:
    "Clientes que más han pagado por Stripe en un periodo (solo lectura): suma de cobros exitosos menos reembolsos, cuántos pagos hizo cada uno y su último pago. Revisa hasta 300 cobros.",
  app: "stripe",
  agentes: ["iris", "victor"],
  esquema: { type: "object", properties: { dias: propDias(365, 90), limite: propLimite(20, 10) }, additionalProperties: false },
  async ejecutar(args, ctx) {
    const dias = argDias(args, 365, 90);
    const limite = argLimite(args, 20, 10);
    return consultar(APP, ctx.senal, async (senal) => {
      const cargos = await cargosDesde(await llaveDe(ctx), senal, dias, 300, 3);
      const grupos = new Map<string, { nombre: string; total: Map<string, number>; pagos: number; ultimo: number; orden: number }>();
      for (const c of cargos) {
        if (c.status !== "succeeded") continue;
        const clave = c.customer || c.billing_details?.email || c.receipt_email || c.billing_details?.name || "";
        if (!clave) continue;
        const g = grupos.get(clave) ?? { nombre: quien(c), total: new Map(), pagos: 0, ultimo: 0, orden: 0 };
        const neto = desdeCentavos((c.amount ?? 0) - (c.amount_refunded ?? 0), c.currency);
        sumar(g.total, c.currency, neto);
        g.pagos += 1;
        g.ultimo = Math.max(g.ultimo, c.created ?? 0);
        // Para ordenar se usa la moneda principal (MXN) y, si no, el total en su moneda
        g.orden += Number.isFinite(neto) ? neto : 0;
        if (g.nombre === "cliente sin nombre" || g.nombre.startsWith("cus_")) g.nombre = quien(c);
        grupos.set(clave, g);
      }
      const top = Array.from(grupos.values())
        .sort((a, b) => b.orden - a.orden)
        .slice(0, limite);
      if (!top.length) return `No hay pagos exitosos con cliente identificado en los últimos ${dias} días.`;
      return [
        `Clientes con más pagos en los últimos ${dias} días (de ${cargos.length} cobros revisados):`,
        ...top.map((g, i) => `${i + 1}. ${g.nombre} · ${totales(g.total)} · ${g.pagos} pago${g.pagos === 1 ? "" : "s"} · último ${fechaMx(g.ultimo * 1000, true)}`),
      ].join("\n");
    });
  },
};

/* ---------------- El adaptador ---------------- */

/* ---------------- Lo que HACE (con una llave restringida que también puede escribir) ---------------- */

const PERMISO_STRIPE =
  "A tu llave de Stripe le falta permiso para hacer esto. En Stripe → Desarrolladores → Llaves de API, edita tu llave restringida y dale permiso de escritura en Payment Links, Products, Prices, Customers, Invoices, Refunds y Subscriptions (lo que quieras que haga); luego vuelve a pegarla en Tu negocio › Apps.";
const MONEDAS_STRIPE = ["MXN", "USD", "EUR", "CAD"];

async function stripeHace<T>(ctx: { token: () => Promise<Tokens>; senal: AbortSignal }, ruta: string, campos: Record<string, string> = {}, o: { metodo?: "POST" | "DELETE"; clave?: string } = {}): Promise<T> {
  const llave = await llaveDe(ctx);
  const borrar = o.metodo === "DELETE";
  return pedirJson1<T>(APP, `${API}${ruta}`, {
    metodo: o.metodo ?? "POST",
    encabezados: { Authorization: `Bearer ${llave}`, ...(borrar ? {} : { "Content-Type": "application/x-www-form-urlencoded" }), ...(o.clave ? { "Idempotency-Key": o.clave } : {}) },
    cuerpo: borrar ? undefined : formulario(campos),
    senal: ctx.senal,
    interpretar: (estado, cuerpo) => {
      if (estado === 401 || estado === 403) return PERMISO_STRIPE;
      const m = (cuerpo as { error?: { message?: unknown } } | null)?.error?.message;
      return typeof m === "string" ? `Stripe dijo: ${linea(m, 200)}` : undefined;
    },
  });
}
async function stripeLee<T>(ctx: { token: () => Promise<Tokens>; senal: AbortSignal }, ruta: string): Promise<T> {
  try {
    return await pedirJson<T>(`${API}${ruta}`, pedido(await llaveDe(ctx), ctx.senal));
  } catch (e) {
    if (e instanceof ErrorApi && e.status === 404) throw new ErrorArgs("No encontré eso en Stripe. Revisa el id.");
    if (e instanceof ErrorApi && (e.status === 401 || e.status === 403)) throw new ErrorArgs(PERMISO_STRIPE);
    throw e;
  }
}
function monedaStripe(args: Record<string, unknown>): string {
  const m = argMoneda(args);
  if (!MONEDAS_STRIPE.includes(m)) throw new ErrorArgs(`Con Stripe uso ${MONEDAS_STRIPE.join(", ")}.`);
  return m;
}
const deQuien = (args: Record<string, unknown>) => argTexto(args, "de_quien", { requerido: true, max: 120 });
/** ¿El nombre o correo que se aprobó es el de ese pago? */
function exigirQuien(dicho: string, datos: (string | null | undefined)[]) {
  if (!coincidePersona(dicho, datos))
    throw new ErrorArgs(`No lo hice: ese pago no es de «${linea(dicho, 60)}» (es de ${linea(datos.filter(Boolean)[0] ?? "alguien sin nombre", 60)}). Revisa cuál es.`);
}

const stripeLinkPago: Herramienta = {
  nombre: "stripe_crear_link_de_pago",
  descripcion: "CREA un link de pago de Stripe por un monto y concepto (para mandárselo a un cliente por WhatsApp o correo). Regresa el link.",
  app: "stripe",
  agentes: ["iris", "victor"],
  esquema: {
    type: "object",
    properties: {
      concepto: { type: "string", description: "Qué se cobra (por ejemplo «Anticipo — Facial Ana López»)." },
      monto: { type: "number", description: "Monto en pesos (por ejemplo 350)." },
      moneda: { type: "string", description: "MXN por omisión." },
    },
    required: ["concepto", "monto"],
    additionalProperties: false,
  },
  hace: {
    categoria: "dinero",
    resumen: (args) => `Crear un link de pago de Stripe por ${pesos(argMonto(args), monedaStripe(args))} («${linea(argTexto(args, "concepto", { requerido: true, max: 120 }), 80)}»)`,
  },
  async ejecutar(args, ctx) {
    const concepto = argTexto(args, "concepto", { requerido: true, max: 120 });
    const monto = argMonto(args);
    const moneda = monedaStripe(args);
    const precio = await stripeHace<{ id?: string }>(ctx, "/prices", { currency: moneda.toLowerCase(), unit_amount: String(aCentavos(monto)), "product_data[name]": concepto });
    if (!precio.id || !/^price_[A-Za-z0-9]+$/.test(precio.id)) throw new ErrorArgs("Stripe no regresó el precio.");
    const link = await stripeHace<{ url?: string }>(ctx, "/payment_links", { "line_items[0][price]": precio.id, "line_items[0][quantity]": "1" }, { clave: claveUnica() });
    return `Listo: link de pago por ${pesos(monto, moneda)} («${linea(concepto, 80)}»): ${link.url ?? "(Stripe no regresó el link)"}`;
  },
};

const stripeCliente: Herramienta = {
  nombre: "stripe_crear_cliente",
  descripcion: "GUARDA un cliente nuevo en Stripe (nombre, correo y teléfono).",
  app: "stripe",
  agentes: ["iris", "victor"],
  esquema: { type: "object", properties: { nombre: { type: "string" }, correo: { type: "string" }, telefono: { type: "string" } }, required: ["nombre"], additionalProperties: false },
  hace: { categoria: "apps", resumen: (args) => `Guardar a «${linea(argTexto(args, "nombre", { requerido: true, max: 120 }), 80)}» como cliente en Stripe` },
  async ejecutar(args, ctx) {
    const nombre = argTexto(args, "nombre", { requerido: true, max: 120 });
    const correo = argCorreo(args);
    const telefono = argTelefono(args);
    const c = await stripeHace<{ id?: string }>(ctx, "/customers", { name: nombre, ...(correo ? { email: correo } : {}), ...(telefono ? { phone: telefono } : {}) }, { clave: claveUnica() });
    return `Listo: guardé a «${linea(nombre, 120)}» en Stripe${c.id ? ` (id ${c.id})` : ""}.`;
  },
};

type CargoDetalle = { id?: string; amount?: number; amount_refunded?: number; currency?: string; billing_details?: { name?: string | null; email?: string | null } | null; receipt_email?: string | null; refunded?: boolean };

const stripeReembolso: Herramienta = {
  nombre: "stripe_reembolsar",
  descripcion: "REEMBOLSA un pago de Stripe (completo o una parte). Necesita el id del pago (ch_… o pi_…, de stripe_pagos_recientes) y de quién es (nombre o correo): se revisa antes de devolver.",
  app: "stripe",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      pago: { type: "string", description: "Id del pago (ch_… o pi_…)." },
      de_quien: { type: "string", description: "Nombre o correo de quien pagó." },
      monto: { type: "number", description: "Cuánto devolver. Sin monto, se devuelve completo." },
      moneda: { type: "string", description: "Moneda del pago (MXN por omisión): tiene que ser la misma del pago." },
    },
    required: ["pago", "de_quien"],
    additionalProperties: false,
  },
  hace: {
    categoria: "dinero",
    resumen: (args) => {
      const monto = argMonto(args, "monto", { requerido: false });
      return `Reembolsar ${monto ? pesos(monto, monedaStripe(args)) : "completo"} el pago de ${linea(deQuien(args), 60)} en Stripe (${argId(args, "pago", "un pago de Stripe", /^(ch|py|pi)_[A-Za-z0-9]{6,}$/)})`;
    },
  },
  async ejecutar(args, ctx) {
    const pago = argId(args, "pago", "un pago de Stripe", /^(ch|py|pi)_[A-Za-z0-9]{6,}$/);
    const monto = argMonto(args, "monto", { requerido: false });
    let cargo: CargoDetalle;
    if (pago.startsWith("pi_")) {
      const pi = await stripeLee<{ latest_charge?: CargoDetalle | string | null }>(ctx, `/payment_intents/${pago}?expand[]=latest_charge`);
      if (!pi.latest_charge || typeof pi.latest_charge === "string") throw new ErrorArgs("Ese pago todavía no tiene un cobro hecho; no hay qué reembolsar.");
      cargo = pi.latest_charge;
    } else cargo = await stripeLee<CargoDetalle>(ctx, `/charges/${pago}`);
    exigirQuien(deQuien(args), [cargo.billing_details?.name, cargo.billing_details?.email, cargo.receipt_email]);
    if (cargo.refunded) throw new ErrorArgs("Ese pago ya está reembolsado completo.");
    // Lo aprobado decía una moneda: si el pago es en otra, no se hace (200 USD no son 200 MXN)
    if (monto && (cargo.currency ?? "").toUpperCase() !== monedaStripe(args))
      throw new ErrorArgs(`No lo hice: ese pago es en ${(cargo.currency ?? "").toUpperCase().slice(0, 3) || "otra moneda"}, no en ${monedaStripe(args)}. Revisa el monto y la moneda.`);
    const disponible = desdeCentavos((cargo.amount ?? 0) - (cargo.amount_refunded ?? 0), cargo.currency);
    if (monto && monto > disponible) throw new ErrorArgs(`De ese pago solo quedan ${dinero(disponible, cargo.currency)} por reembolsar.`);
    const r = await stripeHace<{ id?: string; status?: string; amount?: number; currency?: string }>(
      ctx,
      "/refunds",
      { charge: cargo.id ?? pago, ...(monto ? { amount: String(aCentavos(monto)) } : {}) },
      { clave: claveUnica() },
    );
    return `Listo: reembolso de ${dinero(desdeCentavos(r.amount ?? 0, r.currency), r.currency)} a ${linea(cargo.billing_details?.name || cargo.billing_details?.email, 80)} (${linea(r.status, 20)}).`;
  },
};

const stripeFactura: Herramienta = {
  nombre: "stripe_crear_factura",
  descripcion: "CREA Y MANDA una factura (cobro) de Stripe al correo de un cliente: el cliente la paga en línea. Si el cliente no existe en Stripe, lo crea. Regresa el link de la factura.",
  app: "stripe",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      correo: { type: "string", description: "Correo del cliente (ahí le llega)." },
      nombre: { type: "string", description: "Nombre del cliente (si es nuevo)." },
      concepto: { type: "string" },
      monto: { type: "number", description: "Monto en pesos." },
      moneda: { type: "string" },
      dias_para_pagar: { type: "integer", minimum: 1, maximum: 60, description: "Por omisión 7." },
    },
    required: ["correo", "concepto", "monto"],
    additionalProperties: false,
  },
  hace: {
    categoria: "dinero",
    textoQueSale: (args) => (typeof args.concepto === "string" ? args.concepto : ""),
    resumen: (args) => `Mandarle a ${argCorreo(args, "correo", true)} una factura de Stripe por ${pesos(argMonto(args), monedaStripe(args))} («${linea(argTexto(args, "concepto", { requerido: true, max: 200 }), 80)}»)`,
  },
  async ejecutar(args, ctx) {
    const correo = argCorreo(args, "correo", true);
    const nombre = argTexto(args, "nombre", { max: 120 });
    const concepto = argTexto(args, "concepto", { requerido: true, max: 200 });
    const monto = argMonto(args);
    const moneda = monedaStripe(args);
    const dias = argDiasEntre(args, "dias_para_pagar", 1, 60, 7);
    const ya = await stripeLee<{ data?: { id: string }[] }>(ctx, `/customers?${new URLSearchParams({ email: correo, limit: "1" })}`);
    const cliente = ya.data?.[0]?.id ?? (await stripeHace<{ id?: string }>(ctx, "/customers", { email: correo, ...(nombre ? { name: nombre } : {}) }, { clave: claveUnica() })).id;
    if (!cliente || !/^cus_[A-Za-z0-9]+$/.test(cliente)) throw new ErrorArgs("Stripe no regresó el cliente.");
    const factura = await stripeHace<{ id?: string }>(ctx, "/invoices", { customer: cliente, collection_method: "send_invoice", days_until_due: String(dias), auto_advance: "false", currency: moneda.toLowerCase() }, { clave: claveUnica() });
    if (!factura.id || !/^in_[A-Za-z0-9]+$/.test(factura.id)) throw new ErrorArgs("Stripe no regresó la factura.");
    await stripeHace(ctx, "/invoiceitems", { customer: cliente, invoice: factura.id, amount: String(aCentavos(monto)), currency: moneda.toLowerCase(), description: concepto }, { clave: claveUnica() });
    await stripeHace(ctx, `/invoices/${factura.id}/finalize`);
    const enviada = await stripeHace<{ hosted_invoice_url?: string }>(ctx, `/invoices/${factura.id}/send`);
    return `Listo: le mandé a ${correo} la factura por ${pesos(monto, moneda)} (vence en ${dias} días).${enviada.hosted_invoice_url ? ` Link: ${enviada.hosted_invoice_url}` : ""}`;
  },
};

const stripeCancelarSuscripcion: Herramienta = {
  nombre: "stripe_cancelar_suscripcion",
  descripcion: "CANCELA una suscripción de Stripe de un cliente (deja de cobrarle). Necesita el id (sub_…) y de quién es (nombre o correo): se revisa antes.",
  app: "stripe",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { suscripcion: { type: "string", description: "Id de la suscripción (sub_…)." }, de_quien: { type: "string", description: "Nombre o correo del cliente." } },
    required: ["suscripcion", "de_quien"],
    additionalProperties: false,
  },
  hace: { categoria: "dinero", resumen: (args) => `Cancelar en Stripe la suscripción de ${linea(deQuien(args), 60)} (deja de cobrarle)` },
  async ejecutar(args, ctx) {
    const sub = argId(args, "suscripcion", "una suscripción de Stripe", /^sub_[A-Za-z0-9]{6,}$/);
    const s = await stripeLee<{ status?: string; customer?: { name?: string | null; email?: string | null } | string }>(ctx, `/subscriptions/${sub}?expand[]=customer`);
    const c = typeof s.customer === "object" ? s.customer : null;
    exigirQuien(deQuien(args), [c?.name, c?.email]);
    if (s.status === "canceled") throw new ErrorArgs("Esa suscripción ya estaba cancelada.");
    await stripeHace(ctx, `/subscriptions/${sub}`, {}, { metodo: "DELETE" });
    return `Listo: cancelé la suscripción de ${linea(c?.name || c?.email, 80)}; ya no se le cobra.`;
  },
};

export const stripe: Adaptador = {
  proveedor: "stripe",
  autenticacion: "llave",
  variables: [],
  async validarLlave(llave) {
    const k = llave.trim();
    if (/^(sk|pk)_/.test(k)) throw new ErrorArgs(MENSAJE_NO_RESTRINGIDA);
    if (!RESTRINGIDA.test(k)) throw new ErrorArgs("Esa no parece una llave de Stripe: usa una llave restringida de solo lectura (empieza con rk_live_).");
    try {
      await pedirJson(`${API}/balance`, { token: k, senal: senalCorta(), proveedor: "stripe" });
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) throw new ErrorArgs("Stripe no reconoce esa llave. Revisa que la copiaste completa.");
      if (e instanceof ErrorApi && e.status === 403) throw new ErrorArgs("La llave no tiene permiso para ver el saldo: en Stripe, dale permiso de lectura en «Balance».");
      throw new ErrorArgs("No se pudo revisar la llave con Stripe. Intenta de nuevo.");
    }
    const extra: Record<string, string> = { modo: k.startsWith("rk_live_") ? "live" : "test" };
    try {
      const c = await pedirJson<Cuenta>(`${API}/account`, { token: k, senal: senalCorta(), proveedor: "stripe" });
      const nombre = c.business_profile?.name || c.settings?.dashboard?.display_name || c.email || "";
      if (nombre) extra.cuenta = linea(nombre, 120);
    } catch {
      /* sin permiso de "Account" también sirve; la tarjeta dice "Stripe" */
    }
    if (extra.modo === "test") extra.cuenta = `${extra.cuenta ?? "Stripe"} (modo de prueba)`;
    return { access_token: k, extra };
  },
  async cuenta(t) {
    return t.extra?.cuenta ?? "Tu cuenta de Stripe";
  },
  herramientas: [stripeLinkPago, stripeCliente, stripeReembolso, stripeFactura, stripeCancelarSuscripcion, pagosRecientes, saldo, mejoresClientes],
};
