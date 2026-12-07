import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
import type { PagoEntrante } from "./comun-ventas";
import { ErrorProveedor, argEntero, argTexto, consulta, esquema, herramienta, linea, pedirJson, unir } from "./_comun-1";
import { basic3, diaMx, dinero, fecha3, llaveRechazada, partirLlave, sinAcentos } from "./_comun-3";
import { argCorreo, argDiasEntre, argId, argMonto, coincidePersona, pesos } from "./_escribe";

/**
 * OPENPAY MÉXICO (por llave; documents.openpay.mx y SDKs oficiales, nov 2026):
 * - La persona copia su ID de comercio y su llave PRIVADA ("sk_…") en
 *   dashboard.openpay.mx → Configuración → Llaves de API y pega
 *   "merchantId:privateKey".
 * - HTTP Basic con la llave privada como usuario y contraseña vacía.
 *   Producción https://api.openpay.mx/v1/{merchantId}; si la llave es de
 *   pruebas, https://sandbox-api.openpay.mx/v1/{merchantId}.
 * - Valida con GET /v1/{merchantId} (nombre y correo del comercio).
 * - Lee: GET /v1/{merchantId}/charges y /customers (creation[gte],
 *   creation[lte], offset y limit hasta 100). Montos en pesos.
 * - No hay API para revocar la llave: se regenera en el panel de Openpay.
 */

const NOMBRE = "Openpay";
const HOST = { produccion: "https://api.openpay.mx", sandbox: "https://sandbox-api.openpay.mx" } as const;
type Ambiente = keyof typeof HOST;
const FORMATO = "merchantId:privateKey (tu ID de comercio y tu llave privada sk_…, separados por dos puntos)";
const FORMA_COMERCIO = /^m[a-z0-9]{10,40}$/;
const FORMA_LLAVE = /^sk_[A-Za-z0-9]{10,100}$/;

const ambienteDe = (t: Tokens): Ambiente => (t.extra?.ambiente === "sandbox" ? "sandbox" : "produccion");

function api<T>(ambiente: Ambiente, comercio: string, llave: string, ruta: string, params: Record<string, string | number | undefined>, senal?: AbortSignal) {
  return pedirJson<T>(NOMBRE, `${HOST[ambiente]}/v1/${comercio}${ruta}${consulta(params)}`, {
    encabezados: { Authorization: basic3(llave, ""), Accept: "application/json" },
    senal,
    interpretar: (estado) => (estado === 401 ? "Openpay ya no reconoce la llave. Vuelve a pegar tu llave privada en Tu negocio › Apps." : undefined),
  });
}

const deTokens = <T>(t: Tokens, ruta: string, params: Record<string, string | number | undefined>, senal: AbortSignal) => {
  const comercio = t.extra?.comercio ?? "";
  if (!FORMA_COMERCIO.test(comercio)) throw new ErrorProveedor("Falta el ID de comercio de Openpay. Vuelve a pegar tu llave en Tu negocio › Apps.");
  return api<T>(ambienteDe(t), comercio, t.access_token, ruta, params, senal);
};

const ESTADO: Record<string, string> = {
  completed: "pagado",
  in_progress: "en proceso",
  charge_pending: "pendiente de pago",
  failed: "falló",
  cancelled: "cancelado",
  refunded: "reembolsado",
  chargeback_pending: "contracargo pendiente",
  chargeback_accepted: "contracargo aceptado",
  chargeback_adjustment: "ajuste por contracargo",
};
const ESTADOS = Object.keys(ESTADO);

type Cargo = {
  id?: string;
  amount?: number;
  currency?: string;
  status?: string;
  creation_date?: string;
  operation_date?: string;
  description?: string;
  method?: string;
  order_id?: string;
  error_message?: string | null;
  card?: { brand?: string; card_number?: string; holder_name?: string };
  customer_id?: string | null;
};
type Cliente = { id?: string; name?: string; last_name?: string; email?: string; phone_number?: string; creation_date?: string; external_id?: string | null };

function metodo(c: Cargo): string {
  if (c.method === "card") return unir("tarjeta", linea(c.card?.brand, 20), c.card?.card_number ? `****${c.card.card_number.slice(-4)}` : "");
  if (c.method === "store") return "efectivo en tienda";
  if (c.method === "bank_account") return "transferencia SPEI";
  return linea(c.method, 30);
}

/* ---------------- Lo que HACE ---------------- */

function openpayHace<T>(t: Tokens, ruta: string, cuerpo: unknown, senal: AbortSignal) {
  const comercio = t.extra?.comercio ?? "";
  if (!FORMA_COMERCIO.test(comercio)) throw new ErrorProveedor("Falta el ID de comercio de Openpay. Vuelve a pegar tu llave en Tu negocio › Apps.");
  return pedirJson<T>(NOMBRE, `${HOST[ambienteDe(t)]}/v1/${comercio}${ruta}`, {
    metodo: "POST",
    encabezados: { Authorization: basic3(t.access_token, ""), Accept: "application/json", "Content-Type": "application/json" },
    cuerpo: JSON.stringify(cuerpo),
    senal,
    interpretar: (estado, c) => {
      if (estado === 401) return "Openpay ya no reconoce la llave. Vuelve a pegar tu llave privada en Tu negocio › Apps.";
      const m = (c as { description?: unknown } | null)?.description;
      return typeof m === "string" ? `Openpay dijo: ${linea(m, 200)}` : undefined;
    },
  });
}

const openpayTienda = herramienta({
  nombre: "openpay_crear_pago_en_tienda",
  descripcion: "CREA una referencia de pago en efectivo de Openpay (para pagar en tiendas como OXXO, 7-Eleven o farmacias) por un monto y concepto. Regresa la referencia y el código de barras para mandárselos al cliente.",
  app: "openpay",
  agentes: ["iris", "victor"],
  proveedor: NOMBRE,
  esquema: esquema(
    {
      nombre: { type: "string", description: "Nombre del cliente." },
      correo: { type: "string", description: "Correo del cliente." },
      concepto: { type: "string" },
      monto: { type: "number", description: "Monto en pesos." },
      dias_vigencia: { type: "integer", minimum: 1, maximum: 30, description: "Por omisión 3." },
    },
    ["nombre", "correo", "concepto", "monto"],
  ),
  hace: { categoria: "dinero", resumen: (args) => `Crear una referencia de pago en tienda de Openpay por ${pesos(argMonto(args))} para ${linea(argTexto(args, "nombre", 120), 60)} («${linea(argTexto(args, "concepto", 120), 80)}»)` },
  async ejecutar(args, ctx) {
    const nombre = argTexto(args, "nombre", 120);
    const concepto = argTexto(args, "concepto", 120);
    if (!nombre || !concepto) throw new ErrorProveedor("Faltan el nombre del cliente o el concepto.");
    const correo = argCorreo(args, "correo", true);
    const monto = argMonto(args);
    const dias = argDiasEntre(args, "dias_vigencia", 1, 30, 3);
    const vence = new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 19);
    const c = await openpayHace<{ payment_method?: { reference?: string; barcode_url?: string } }>(
      await ctx.token(),
      "/charges",
      { method: "store", amount: monto, description: concepto, due_date: vence, customer: { name: nombre, email: correo } },
      ctx.senal,
    );
    const ref = c.payment_method?.reference;
    if (!ref) throw new ErrorProveedor("Openpay no regresó la referencia.");
    return `Listo: referencia de pago en tienda por ${pesos(monto)} para ${linea(nombre, 80)} (vale ${dias} días): ${linea(ref, 60)}${c.payment_method?.barcode_url ? `. Código de barras: ${c.payment_method.barcode_url}` : ""}`;
  },
});

const openpayReembolso = herramienta({
  nombre: "openpay_reembolsar",
  descripcion: "REEMBOLSA un cargo con tarjeta de Openpay (completo o una parte). Necesita el id del cargo (de la lista de cargos) y de quién es; si el cargo trae el nombre de la tarjeta, se revisa.",
  app: "openpay",
  agentes: ["iris"],
  proveedor: NOMBRE,
  esquema: esquema({ cargo: { type: "string" }, de_quien: { type: "string" }, monto: { type: "number" } }, ["cargo", "de_quien"]),
  hace: {
    categoria: "dinero",
    resumen: (args) => {
      const monto = argMonto(args, "monto", { requerido: false });
      return `Reembolsar ${monto ? pesos(monto) : "completo"} el cargo de ${linea(argTexto(args, "de_quien", 120), 60)} en Openpay (${argId(args, "cargo", "un cargo de Openpay", /^[A-Za-z0-9]{10,40}$/)})`;
    },
  },
  async ejecutar(args, ctx) {
    const cargo = argId(args, "cargo", "un cargo de Openpay", /^[A-Za-z0-9]{10,40}$/);
    const monto = argMonto(args, "monto", { requerido: false });
    const t = await ctx.token();
    const c = await deTokens<{ amount?: number; status?: string; method?: string; card?: { holder_name?: string }; customer_id?: string; refund?: unknown }>(t, `/charges/${cargo}`, {}, ctx.senal);
    if (c.method !== "card") throw new ErrorProveedor("Openpay solo reembolsa cargos con tarjeta.");
    if (c.refund) throw new ErrorProveedor("Ese cargo ya tiene un reembolso.");
    // Quién pagó: el nombre de la tarjeta y el cliente de Openpay; si no se puede confirmar, no se reembolsa
    const datos: (string | undefined)[] = [c.card?.holder_name];
    if (c.customer_id && /^[A-Za-z0-9]{5,40}$/.test(c.customer_id)) {
      const cli = await deTokens<{ name?: string; last_name?: string; email?: string }>(t, `/customers/${c.customer_id}`, {}, ctx.senal).catch(() => ({}) as { name?: string; last_name?: string; email?: string });
      datos.push([cli.name, cli.last_name].filter(Boolean).join(" "), cli.email);
    }
    if (!coincidePersona(argTexto(args, "de_quien", 120), datos)) throw new ErrorProveedor("No lo hice: no pude confirmar que ese cargo sea de esa persona. Revisa el id o hazlo desde Openpay.");
    if (c.status !== "completed") throw new ErrorProveedor("Solo se reembolsan cargos completados.");
    if (monto && monto > (c.amount ?? 0)) throw new ErrorProveedor(`Ese cargo fue de ${pesos(c.amount ?? 0)}; no puedo devolver más.`);
    await openpayHace(t, `/charges/${cargo}/refund`, { description: "Reembolso pedido por el negocio", ...(monto ? { amount: monto } : {}) }, ctx.senal);
    return `Listo: reembolso de ${pesos(monto || c.amount || 0)}.`;
  },
});

/** Los cargos completados de ayer y hoy (Openpay filtra por día). */
export async function pagosEntrantesOpenpay(t: Tokens, senal: AbortSignal): Promise<PagoEntrante[]> {
  const r = await deTokens<Cargo[]>(t, "/charges", { "creation[gte]": diaMx(1), status: "completed", offset: 0, limit: 100 }, senal);
  return (Array.isArray(r) ? r : [])
    .filter((c) => c.status === "completed" && c.id)
    .map((c) => ({
      id: String(c.id),
      monto: Number(c.amount) || 0,
      moneda: String(c.currency ?? "MXN"),
      quien: c.card?.holder_name ?? "",
      correo: "",
      concepto: c.description ?? "",
      fecha: new Date(String(c.operation_date || c.creation_date || "")),
    }));
}

export const adaptador: Adaptador = {
  proveedor: "openpay",
  autenticacion: "llave",
  variables: [],

  async validarLlave(llave) {
    const [comercio, privada] = partirLlave(llave, NOMBRE, FORMATO);
    if (!FORMA_COMERCIO.test(comercio) || !FORMA_LLAVE.test(privada)) throw new ErrorProveedor(`Esa no parece una llave de Openpay. Pega ${FORMATO}.`);
    for (const ambiente of ["produccion", "sandbox"] as const) {
      try {
        const m = await api<{ id?: string; name?: string; email?: string }>(ambiente, comercio, privada, "", {});
        const extra: Record<string, string> = { comercio, ambiente };
        if (m.name) extra.nombre = linea(m.name, 120);
        if (m.email) extra.correo = linea(m.email, 120);
        return { access_token: privada, extra };
      } catch (e) {
        // 401/404 en producción: puede ser una llave de pruebas
        if (!(e instanceof ErrorProveedor) || ![401, 403, 404].includes(e.status)) throw e;
      }
    }
    throw llaveRechazada(NOMBRE, "panel de Openpay → Configuración → Llaves de API");
  },

  async cuenta(t) {
    return unir(t.extra?.nombre || t.extra?.correo || "Openpay", ambienteDe(t) === "sandbox" ? "pruebas (Sandbox)" : "") || "Cuenta de Openpay";
  },

  herramientas: [openpayTienda, openpayReembolso, 
    herramienta({
      nombre: "openpay_cargos",
      descripcion:
        "Lista los cargos recientes en Openpay (tarjeta, efectivo en tienda o SPEI), del más nuevo al más viejo: fecha, monto, estado, método, descripción y orden. Solo lectura.",
      app: "openpay",
      agentes: ["iris"],
      proveedor: NOMBRE,
      esquema: esquema({
        dias: { type: "integer", minimum: 1, maximum: 365, description: "Cuántos días hacia atrás. Por defecto 30." },
        estado: { type: "string", enum: ESTADOS, description: "completed = pagados, charge_pending = pendientes, failed = fallidos… Vacío: todos." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántos cargos. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const dias = argEntero(args, "dias", 30, 1, 365);
        const limite = argEntero(args, "limite", 20, 1, 50);
        const est = argTexto(args, "estado", 30);
        if (est && !ESTADO[est]) throw new ErrorProveedor(`"estado" puede ser ${ESTADOS.join(", ")}.`);
        const t = await ctx.token();
        const r = await deTokens<Cargo[]>(t, "/charges", { "creation[gte]": diaMx(dias), status: est || undefined, offset: 0, limit: 100 }, ctx.senal);
        const lista = (Array.isArray(r) ? r : [])
          .slice()
          .sort((a, b) => String(b.creation_date ?? "").localeCompare(String(a.creation_date ?? "")))
          .slice(0, limite);
        if (!lista.length) return `No hay cargos en Openpay en los últimos ${dias} días${est ? ` con estado ${ESTADO[est]}` : ""}.`;
        return [
          `Cargos de Openpay, últimos ${dias} días (${lista.length}, del más reciente):`,
          ...lista.map(
            (c) =>
              `- ${unir(
                fecha3(c.operation_date || c.creation_date),
                dinero(c.amount, c.currency),
                c.status ? ESTADO[c.status] ?? linea(c.status, 30) : "",
                metodo(c),
                linea(c.card?.holder_name, 60),
                linea(c.description, 100),
                c.order_id ? `orden ${linea(c.order_id, 40)}` : "",
                c.id ? `id ${linea(c.id, 40)}` : "",
                c.error_message ? `motivo: ${linea(c.error_message, 80)}` : "",
              )}`,
          ),
        ].join("\n");
      },
    }),
    herramienta({
      nombre: "openpay_clientes",
      descripcion: "Lista o busca los clientes guardados en Openpay (nombre, correo, teléfono y alta). Sin texto, regresa los más recientes. Solo lectura.",
      app: "openpay",
      agentes: ["iris", "victor"],
      proveedor: NOMBRE,
      esquema: esquema({
        buscar: { type: "string", description: "Nombre, correo o teléfono a buscar." },
        limite: { type: "integer", minimum: 1, maximum: 50, description: "Cuántos clientes. Por defecto 20." },
      }),
      async ejecutar(args, ctx) {
        const buscar = sinAcentos(argTexto(args, "buscar", 120));
        const limite = argEntero(args, "limite", 20, 1, 50);
        const t = await ctx.token();
        const r = await deTokens<Cliente[]>(t, "/customers", { offset: 0, limit: 100 }, ctx.senal);
        const lista = (Array.isArray(r) ? r : [])
          .filter((c) => !buscar || sinAcentos([c.name, c.last_name, c.email, c.phone_number, c.external_id].filter(Boolean).join(" ")).includes(buscar))
          .sort((a, b) => String(b.creation_date ?? "").localeCompare(String(a.creation_date ?? "")))
          .slice(0, limite);
        if (!lista.length) return buscar ? "No encontré clientes en Openpay con ese texto (se revisaron los 100 más recientes)." : "No hay clientes guardados en Openpay.";
        return [
          `Clientes de Openpay${buscar ? " que coinciden" : ""} (${lista.length}):`,
          ...lista.map(
            (c) =>
              `- ${unir(
                linea([c.name, c.last_name].filter(Boolean).join(" "), 80) || "Sin nombre",
                linea(c.email, 80),
                linea(c.phone_number, 30),
                c.creation_date ? `alta ${fecha3(c.creation_date, true)}` : "",
                c.external_id ? `ref ${linea(c.external_id, 40)}` : "",
              )}`,
          ),
        ].join("\n");
      },
    }),
  ],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as openpay };
