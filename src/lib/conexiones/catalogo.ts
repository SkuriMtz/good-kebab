import type { AppConectable, Autenticacion, CategoriaApp, IdApp, Proveedor } from "@/lib/nucleo-tipos";
import type { IdAgente } from "@/lib/agentes";
import { APPS_UN_CLIC } from "./apps-un-clic";

/**
 * CATÁLOGO DE APPS CONECTABLES (las 30 IdApp del contrato v2).
 *
 * - Fase 1: se conectan de verdad. Cada una se activa cuando su proveedor
 *   tiene sus variables en Vercel (OAuth) o cuando la persona pega SU llave
 *   en la tarjeta (se guarda cifrada).
 * - Fase 2: "clip", en camino (no tiene API pública para leer cobros);
 *   la tarjeta ofrece "Avísame" (tabla apps_interes).
 *
 * `puede` dice, en una línea y sin exagerar, qué hace la IA con la app. Casi
 * todo es de solo lectura; las que también HACEN algo (calendario, correo y
 * tareas) lo hacen según «Qué hace solo» (Ajustes): lo demás requiere tu aprobación.
 * `requiereAprobacion`: el proveedor pide revisar o aprobar la app antes de
 * que funcione con cualquier cuenta.
 *
 * Solo datos (sin claves): se puede importar en el navegador. Lo que depende
 * de Vercel (configurado, faltantes) vive en registro.ts, solo servidor.
 */

const META = "Meta pide revisar la app (App Review) y verificar tu negocio antes de que funcione con cualquier cuenta; mientras, solo con las cuentas de prueba de la app.";
const SHOPIFY = "Para ver nombres y correos de clientes en cualquier tienda, Shopify tiene que aprobar a Atendel para «datos protegidos de clientes»; mientras, solo se ven en tiendas de desarrollo.";
const INTUIT = "Intuit pide llenar el perfil y el cuestionario de la app para darte las llaves de producción; mientras, solo funciona con empresas de prueba (sandbox).";
const PERFIL_GOOGLE = "Google tiene que aprobar el acceso a la API de Perfil de Negocio (se pide con un formulario de Google) antes de poder leer reseñas.";

function app(
  id: IdApp,
  nombre: string,
  categoria: CategoriaApp,
  proveedor: Proveedor | null,
  autenticacion: Autenticacion | null,
  agentes: IdAgente[],
  puede: string,
  extra: { fase?: 1 | 2 | 3; requiereAprobacion?: string } = {},
): AppConectable {
  return { id, nombre, categoria, proveedor, autenticacion, agentes, puede, fase: extra.fase ?? 1, ...(extra.requiereAprobacion ? { requiereAprobacion: extra.requiereAprobacion } : {}) };
}

export const CATALOGO: readonly AppConectable[] = [
  // Google (un cliente OAuth)
  app("gmail", "Gmail", "correo", "google", "oauth", ["clara"], "Leer y resumir tus correos, y mandar o contestar correos por ti (con tu aprobación, salvo que elijas que lo haga solo)."),
  app("google_calendar", "Google Calendar", "agenda", "google", "oauth", ["lola"], "Ver tu agenda, y crear, mover o cancelar citas por ti (revisa antes que no choquen)."),
  app("google_tasks", "Tareas de Google", "agenda", "google", "oauth", ["iris"], "Ver tus pendientes, y crear o completar tareas por ti."),
  app("google_drive", "Google Drive", "documentos", "google", "oauth", ["iris"], "Leer los archivos que tú elijas de tu Drive, y crear documentos y carpetas, moverlos o renombrarlos por ti."),
  app("google_sheets", "Google Sheets", "documentos", "google", "oauth", ["iris"], "Leer tus hojas de cálculo para sacar cuentas, y crear hojas nuevas o escribir en ellas por ti."),
  app("google_contacts", "Contactos de Google", "clientes", "google", "oauth", ["victor", "lola"], "Buscar los datos de tus clientes en tus contactos, y guardar o actualizar contactos por ti."),
  app("google_business", "Perfil de Negocio de Google", "resenas", "google", "oauth", ["victor"], "Leer tus reseñas de Google y contestarlas por ti.", {
    requiereAprobacion: PERFIL_GOOGLE,
  }),
  // Microsoft (Graph)
  app("outlook", "Outlook", "correo", "microsoft", "oauth", ["clara"], "Leer y resumir tus correos de Outlook o Hotmail, y mandar o contestar correos por ti (con tu aprobación, salvo que elijas que lo haga solo)."),
  app("outlook_calendar", "Calendario de Outlook", "agenda", "microsoft", "oauth", ["lola"], "Ver tu calendario de Outlook, y crear, mover o cancelar citas por ti (revisa antes que no choquen)."),
  app("microsoft_todo", "Microsoft To Do", "agenda", "microsoft", "oauth", ["iris"], "Ver tus listas de pendientes, y crear o completar tareas por ti."),
  app("onedrive", "OneDrive", "documentos", "microsoft", "oauth", ["iris"], "Buscar y leer tus archivos de OneDrive, y crear carpetas, mover, renombrar o borrar archivos por ti."),
  app("excel", "Excel", "documentos", "microsoft", "oauth", ["iris"], "Leer tus archivos de Excel en OneDrive, y crear libros nuevos o escribir en ellos por ti."),
  app("outlook_contacts", "Contactos de Outlook", "clientes", "microsoft", "oauth", ["victor", "lola"], "Buscar los datos de tus clientes en tus contactos de Outlook, y guardar o actualizar contactos por ti."),
  // Mensajes
  app("whatsapp_business", "WhatsApp Business", "mensajes", "meta", "oauth", ["lola"], "Contestar a tus clientes por WhatsApp (solo o con tu aprobación), agendar sus citas y mandarles recordatorios.", {
    requiereAprobacion: META,
  }),
  app("instagram", "Instagram", "mensajes", "meta", "oauth", ["lola", "victor"], "Leer los mensajes directos de tu cuenta de negocio y contestarlos por ti (con tu aprobación).", { requiereAprobacion: META }),
  app("messenger", "Messenger", "mensajes", "meta", "oauth", ["lola", "victor"], "Leer los mensajes de tu página de Facebook y contestarlos por ti (con tu aprobación).", { requiereAprobacion: META }),
  app("telegram", "Telegram", "mensajes", "telegram", "llave", ["lola"], "Leer los mensajes que recibe el bot de tu negocio y contestarlos por ti."),
  app("automatizaciones", "Zapier, Make o n8n", "automatizacion", "puentes", "llave", ["lola", "clara", "victor", "iris"], "Mandarle acciones a tu escenario de Zapier, Make o n8n para hacer cosas en miles de apps más (siempre con tus reglas de aprobación)."),
  app("zapier", "Zapier (miles de apps)", "automatizacion", "zapier", "oauth", ["lola", "clara", "victor", "iris"], "Con un clic: Atendel usa las acciones que tú elijas en Zapier para trabajar en miles de apps más (redes sociales, hojas, CRM, SMS…). Lo que haga ahí espera tu OK."),
  app("conector_mcp", "Conector MCP", "automatizacion", "mcp", "llave", ["lola", "clara", "victor", "iris"], "Usar las herramientas de tu servidor MCP (Zapier MCP, Make, n8n o Stripe): consultar y hacer cosas en tus apps, con tus reglas de aprobación."),
  app("slack", "Slack", "mensajes", "slack", "oauth", ["iris"], "Leer los canales de tu equipo para resumir lo que pasó y mandar mensajes a un canal por ti."),
  // Agenda y reuniones
  app("calendly", "Calendly", "agenda", "calendly", "oauth", ["lola"], "Ver las citas que agendan en Calendly, cancelarlas y crear links de un solo uso para agendar."),
  app("zoom", "Zoom", "agenda", "zoom", "oauth", ["lola"], "Ver tus próximas reuniones de Zoom y crear reuniones por ti."),
  // Documentos, datos y trabajo
  app("notion", "Notion", "documentos", "notion", "oauth", ["iris"], "Con un clic: buscar y leer tus páginas de Notion, y crear o actualizar páginas por ti."),
  app("canva", "Canva", "documentos", "canva", "oauth", ["iris"], "Con un clic: buscar tus diseños de Canva, crear diseños nuevos y exportarlos por ti."),
  app("asana", "Asana", "documentos", "asana", "oauth", ["iris"], "Ver tus proyectos y tareas de Asana, y crear o actualizar tareas por ti."),
  app("dropbox", "Dropbox", "documentos", "dropbox", "oauth", ["iris"], "Buscar y leer tus archivos de Dropbox, y crear carpetas y archivos, moverlos o borrarlos por ti."),
  app("airtable", "Airtable", "documentos", "airtable", "llave", ["iris"], "Leer tus bases y tablas de Airtable, y agregar registros por ti."),
  app("trello", "Trello", "documentos", "trello", "llave", ["iris"], "Ver tus tableros y tarjetas de Trello, y crear tarjetas por ti."),
  app("todoist", "Todoist", "agenda", "todoist", "llave", ["iris"], "Ver tus pendientes de Todoist, y crear o completar tareas por ti."),
  // Clientes (CRM)
  app("hubspot", "HubSpot", "clientes", "hubspot", "oauth", ["victor"], "Ver tus contactos y negocios en HubSpot, y crear o actualizar contactos y negocios por ti."),
  // v3 · Ventas, CRM, formularios y reseñas (E)
  app("zoho_crm", "Zoho CRM", "clientes", "zoho", "oauth", ["victor"], "Buscar tus contactos y tratos en Zoho CRM, y crear contactos y tratos por ti."),
  app("pipedrive", "Pipedrive", "clientes", "pipedrive", "oauth", ["victor"], "Buscar tus personas y tratos en Pipedrive, y crear personas, tratos y actividades por ti."),
  app("kommo", "Kommo", "clientes", "kommo", "oauth", ["victor"], "Buscar tus leads y contactos en Kommo, y crear leads y tareas por ti."),
  app("google_forms", "Google Forms", "clientes", "google", "oauth", ["victor"], "Leer las respuestas de tus formularios de Google, avisarte cuando alguien llena uno y crear formularios nuevos por ti."),
  app("typeform", "Typeform", "clientes", "typeform", "oauth", ["victor"], "Ver tus formularios de Typeform, leer sus respuestas y crear formularios nuevos por ti."),
  app("mailchimp", "Mailchimp", "clientes", "mailchimp", "oauth", ["victor"], "Ver tus audiencias y campañas, agregar contactos y preparar o mandar campañas por ti (mandar, siempre con tu aprobación)."),
  app("facebook_resenas", "Reseñas de Facebook", "resenas", "meta", "oauth", ["victor"], "Leer las recomendaciones y reseñas de tu página de Facebook. Solo lectura.", { requiereAprobacion: META }),
  // v3 · Reservas y citas (E). Las que no tienen API pública quedan en camino (fase 2), sin inventar.
  app("acuity", "Acuity Scheduling", "reservas", "acuity", "llave", ["lola"], "Ver tus citas y servicios en Acuity, y agendar, mover o cancelar citas por ti."),
  app("simplybook", "SimplyBook.me", "reservas", "simplybook", "llave", ["lola"], "Ver tus reservas, las de un cliente y tus servicios en SimplyBook.me, y cancelar reservas por ti."),
  app("setmore", "Setmore", "reservas", null, null, ["lola"], "Aún no tiene conexión pública: Setmore da su API solo a cuentas Pro que aprueba por correo.", { fase: 2 }),
  app("agendapro", "AgendaPro", "reservas", null, null, ["lola"], "Aún no tiene conexión pública: AgendaPro no publica la documentación de su API.", { fase: 2 }),
  app("fresha", "Fresha", "reservas", null, null, ["lola"], "Aún no tiene conexión pública: Fresha no ofrece una API para conectar tu cuenta.", { fase: 2 }),
  app("booksy", "Booksy", "reservas", null, null, ["lola"], "Aún no tiene conexión pública: Booksy abre su API solo a socios aprobados.", { fase: 2 }),
  app("doctoralia", "Doctoralia", "reservas", null, null, ["lola"], "Aún no tiene conexión pública: la API de Doctoralia es solo para empresas de software médico.", { fase: 2 }),
  // Pagos y ventas
  app("stripe", "Stripe", "pagos", "stripe", "llave", ["iris", "victor"], "Ver tus cobros, y crear links de pago, clientes y facturas, reembolsar o cancelar suscripciones por ti (lo de dinero, con tu aprobación)."),
  app("mercado_pago", "Mercado Pago", "pagos", "mercadopago", "oauth", ["iris"], "Ver los pagos que recibes, y crear links de pago o reembolsar por ti (lo de dinero, con tu aprobación)."),
  app("mercado_libre", "Mercado Libre", "pagos", "mercadolibre", "oauth", ["iris", "victor"], "Ver tus ventas y preguntas, contestar preguntas de compradores y cambiar precio o cantidad de tus publicaciones por ti."),
  app("shopify", "Shopify", "pagos", "shopify", "oauth", ["iris", "victor"], "Ver los pedidos, el inventario y los clientes de tu tienda, y crear códigos de descuento o notas en pedidos por ti.", {
    requiereAprobacion: SHOPIFY,
  }),
  app("tienda_nube", "Tiendanube", "pagos", "tiendanube", "oauth", ["iris", "victor"], "Ver los pedidos y productos de tu tienda, y crear cupones o marcar pedidos como enviados por ti."),
  app("clip", "Clip", "pagos", null, null, ["clara", "victor"], "Ver las ventas que cobras con tu terminal Clip.", { fase: 2 }),
  // v3 · Pagos en México (G)
  app("paypal", "PayPal", "pagos", "paypal", "llave", ["iris"], "Ver tus movimientos de PayPal, y mandar facturas o reembolsar por ti (lo de dinero, con tu aprobación)."),
  app("conekta", "Conekta", "pagos", "conekta", "llave", ["iris"], "Ver tus órdenes y cargos (tarjeta, OXXO y SPEI), y crear links de pago o reembolsar por ti (lo de dinero, con tu aprobación)."),
  app("openpay", "Openpay", "pagos", "openpay", "llave", ["iris", "victor"], "Ver tus cargos y clientes, y crear referencias de pago en tienda o reembolsar por ti (lo de dinero, con tu aprobación)."),
  app("square", "Square", "pagos", "square", "oauth", ["iris", "victor", "lola"], "Ver tus pagos, clientes y citas, y crear links de pago, guardar clientes, reembolsar o cancelar citas por ti."),
  // Contabilidad (Zoho Books va con el mismo OAuth de Zoho que Zoho CRM)
  app("zoho_books", "Zoho Books", "contabilidad", "zoho", "oauth", ["clara", "iris"], "Ver tus facturas y clientes de Zoho Books, y dejar facturas en borrador por ti."),
  // v3 · Contabilidad y facturas (G)
  app("facturama", "Facturama", "contabilidad", "facturama", "llave", ["iris", "victor"], "Ver tus facturas (CFDI) y timbrar facturas nuevas por ti, siempre con tu aprobación."),
  app("alegra", "Alegra", "contabilidad", "alegra", "llave", ["iris", "victor"], "Ver tus facturas, cobros y contactos de Alegra, y crear clientes o facturas (sin timbrar) por ti."),
  app("holded", "Holded", "contabilidad", "holded", "llave", ["iris", "victor"], "Ver tus facturas, presupuestos, pedidos y contactos de Holded, guardar contactos nuevos y crear presupuestos y facturas (las facturas, con tu OK)."),
  app("quickbooks", "QuickBooks", "contabilidad", "quickbooks", "oauth", ["iris", "victor"], "Ver tus facturas, pagos y clientes de QuickBooks, y crear facturas por ti.", {
    requiereAprobacion: INTUIT,
  }),
  // Facturación
  app("cfdi", "Facturas CFDI", "facturacion", "facturapi", "llave", ["iris"], "Leer tus facturas electrónicas, y timbrar o cancelar facturas (CFDI) por ti, siempre con tu aprobación."),
  // Con un clic por su servidor MCP oficial (apps-un-clic.ts): todo lo que hagan ahí, con tu OK
  ...APPS_UN_CLIC.map((a) => app(a.id, a.nombre, a.categoria, a.id, "oauth", [...a.agentes], a.puede)),
];

export const APP_POR_ID = Object.fromEntries(CATALOGO.map((a) => [a.id, a])) as Record<IdApp, AppConectable>;

export const esIdApp = (v: unknown): v is IdApp => typeof v === "string" && Object.prototype.hasOwnProperty.call(APP_POR_ID, v);

/**
 * Las apps donde Atendel también HACE cosas (mandar correos; crear, mover y cancelar citas;
 * crear y completar tareas, tarjetas y registros), según «Qué hace solo». Las demás solo se leen.
 * Si se agrega una acción nueva en conexiones/proveedores, va aquí también.
 */
export const APPS_QUE_HACEN: readonly IdApp[] = ["gmail", "outlook", "google_calendar", "outlook_calendar", "google_tasks", "microsoft_todo", "todoist", "trello", "airtable",
  "google_drive", "google_sheets", "google_contacts", "google_business", "google_forms",
  "onedrive", "excel", "outlook_contacts",
  "stripe", "mercado_pago", "paypal", "conekta", "openpay", "square",
  "hubspot", "zoho_crm", "pipedrive", "kommo", "mailchimp", "shopify", "tienda_nube", "mercado_libre",
  "slack", "telegram", "zoom", "dropbox", "calendly", "acuity", "notion", "canva", "asana", "typeform", "simplybook",
  "cfdi", "facturama", "alegra", "holded", "quickbooks", "zoho_books", "messenger", "instagram", "whatsapp_business", "automatizaciones", "conector_mcp", "zapier",
  // Todas pueden hacer algo con su herramienta «_hacer» (siempre con tu OK)
  ...APPS_UN_CLIC.map((a) => a.id)];

/** Lo que el sitio dice de cada app: la lee, la lee y hace cosas, o todavía no (falta el permiso del proveedor o no tiene conexión pública). */
export type EstadoPublico = "lee" | "hace" | "pronto";
export const estadoPublico = (a: AppConectable): EstadoPublico =>
  a.fase !== 1 || a.requiereAprobacion || !a.proveedor ? "pronto" : APPS_QUE_HACEN.includes(a.id) ? "hace" : "lee";

/** Los proveedores del contrato (en el orden de Proveedor). */
export const PROVEEDORES: readonly Proveedor[] = [
  "google",
  "microsoft",
  "notion",
  "meta",
  "telegram",
  "puentes",
  "mcp",
  "calendly",
  "zoom",
  "dropbox",
  "slack",
  "trello",
  "airtable",
  "hubspot",
  "stripe",
  "mercadopago",
  "mercadolibre",
  "shopify",
  "tiendanube",
  "facturapi",
  // v3 (E): reservas y CRM
  "acuity",
  "simplybook",
  "zoho",
  "pipedrive",
  "kommo",
  "typeform",
  "mailchimp",
  // v3 (G): pagos en México y contabilidad
  "paypal",
  "conekta",
  "openpay",
  "square",
  "facturama",
  "alegra",
  "holded",
  "quickbooks",
  // Tareas
  "todoist",
  // Con un clic (servidor MCP oficial)
  "canva",
  "asana",
  "zapier",
  ...APPS_UN_CLIC.map((a) => a.id),
];

export const esProveedor = (v: unknown): v is Proveedor => typeof v === "string" && (PROVEEDORES as readonly string[]).includes(v);

/** Las apps que se conectan de verdad (fase 1) de un proveedor. */
export const appsDeProveedor = (p: Proveedor): IdApp[] => CATALOGO.filter((a) => a.fase === 1 && a.proveedor === p).map((a) => a.id);

/** La llave con la que se cifran los tokens: sin ella no se guarda ninguna conexión. */
export const VARIABLE_LLAVE = "ATENDEL_LLAVE_CIFRADO";

/** Drive usa el permiso `drive.file`: sin el Picker no hay forma de elegir archivos. */
export const VARIABLES_PICKER = ["NEXT_PUBLIC_GOOGLE_API_KEY", "NEXT_PUBLIC_GOOGLE_APP_ID"] as const;
