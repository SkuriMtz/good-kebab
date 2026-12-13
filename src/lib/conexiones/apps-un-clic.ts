import type { IdAgente } from "@/lib/agentes";

/**
 * APPS CON UN CLIC (13 dic): las que tienen un servidor MCP OFICIAL de su empresa con registro
 * dinámico (OAuth 2.1 + PKCE, RFC 7591): la persona toca «Conectar», da permiso en la app y listo,
 * sin nada que configurar en Vercel y sin costo para Atendel. Se buscaron en el registro oficial
 * de MCP y en los sitios de cada empresa, y cada una se probó (registro y pantalla de permiso) con
 * la dirección de regreso de Atendel. La conexión vive en proveedores/mcp-un-clic.ts.
 *
 * Solo datos (sin claves): se puede importar en el navegador. El id es también el proveedor
 * (solo letras: así lo pide la tabla conexiones).
 */

type AppUnClic = {
  id: string;
  nombre: string;
  categoria: "mensajes" | "correo" | "agenda" | "reservas" | "documentos" | "clientes" | "pagos" | "contabilidad" | "resenas" | "facturacion" | "automatizacion";
  agentes: readonly IdAgente[];
  logo: string;
  /** Si además de leer puede HACER algo (siempre con tu OK). */
  hace: boolean;
  puede: string;
};

export const APPS_UN_CLIC = [
  { id: "calcom", nombre: "Cal.com", categoria: "reservas", agentes: ["lola"], logo: "/apps/calcom.png", hace: true, puede: "Con un clic: ver tus citas y tipos de cita de Cal.com y, con tu OK, agendar, mover o cancelar citas." },
  { id: "savvycal", nombre: "SavvyCal", categoria: "reservas", agentes: ["lola"], logo: "/apps/savvycal.png", hace: true, puede: "Con un clic: ver tus citas y links de SavvyCal y, con tu OK, agendar o cancelar citas." },
  { id: "tidycal", nombre: "TidyCal", categoria: "reservas", agentes: ["lola"], logo: "/apps/tidycal.png", hace: true, puede: "Con un clic: ver tus reservas y tipos de cita de TidyCal y, con tu OK, agendar o cancelar." },
  { id: "ticktick", nombre: "TickTick", categoria: "agenda", agentes: ["iris"], logo: "/apps/ticktick.svg", hace: true, puede: "Con un clic: ver tus pendientes de TickTick y, con tu OK, crear o completar tareas." },
  { id: "akiflow", nombre: "Akiflow", categoria: "agenda", agentes: ["iris"], logo: "/apps/akiflow.svg", hace: true, puede: "Con un clic: ver tus tareas y tu plan del día en Akiflow y, con tu OK, crear o mover tareas." },
  { id: "sunsama", nombre: "Sunsama", categoria: "agenda", agentes: ["iris"], logo: "/apps/sunsama.png", hace: true, puede: "Con un clic: ver tu plan del día en Sunsama y, con tu OK, agregar o mover tareas." },
  { id: "fireflies", nombre: "Fireflies", categoria: "agenda", agentes: ["iris"], logo: "/apps/fireflies.png", hace: false, puede: "Con un clic: leer las notas y resúmenes de tus reuniones grabadas en Fireflies." },
  { id: "otter", nombre: "Otter", categoria: "agenda", agentes: ["iris"], logo: "/apps/otter.png", hace: false, puede: "Con un clic: leer las transcripciones y resúmenes de tus reuniones en Otter." },
  { id: "fathom", nombre: "Fathom", categoria: "agenda", agentes: ["iris"], logo: "/apps/fathom.svg", hace: false, puede: "Con un clic: leer los resúmenes y pendientes de tus reuniones grabadas en Fathom." },
  { id: "tldv", nombre: "tl;dv", categoria: "agenda", agentes: ["iris"], logo: "/apps/tldv.png", hace: false, puede: "Con un clic: leer las notas y momentos clave de tus reuniones en tl;dv." },
  { id: "readai", nombre: "Read AI", categoria: "agenda", agentes: ["iris"], logo: "/apps/readai.png", hace: false, puede: "Con un clic: leer los resúmenes y pendientes de tus reuniones en Read AI." },
  { id: "granola", nombre: "Granola", categoria: "agenda", agentes: ["iris"], logo: "/apps/granola.png", hace: false, puede: "Con un clic: leer las notas de tus reuniones en Granola." },
  { id: "krisp", nombre: "Krisp", categoria: "agenda", agentes: ["iris"], logo: "/apps/krisp.png", hace: false, puede: "Con un clic: leer las notas y transcripciones de tus reuniones en Krisp." },
  { id: "attio", nombre: "Attio", categoria: "clientes", agentes: ["victor"], logo: "/apps/attio.png", hace: true, puede: "Con un clic: buscar tus contactos y tratos en Attio y, con tu OK, crear o actualizar registros." },
  { id: "close", nombre: "Close", categoria: "clientes", agentes: ["victor"], logo: "/apps/close.png", hace: true, puede: "Con un clic: buscar tus leads y oportunidades en Close y, con tu OK, crear leads, notas o tareas." },
  { id: "insightly", nombre: "Insightly", categoria: "clientes", agentes: ["victor"], logo: "/apps/insightly.png", hace: true, puede: "Con un clic: buscar tus contactos y oportunidades en Insightly y, con tu OK, crear o actualizar registros." },
  { id: "folk", nombre: "folk", categoria: "clientes", agentes: ["victor"], logo: "/apps/folk.png", hace: true, puede: "Con un clic: buscar tus contactos y grupos en folk y, con tu OK, crear o actualizar contactos." },
  { id: "twenty", nombre: "Twenty", categoria: "clientes", agentes: ["victor"], logo: "/apps/twenty.svg", hace: true, puede: "Con un clic: buscar tus personas, empresas y oportunidades en Twenty y, con tu OK, crear o actualizar registros." },
  { id: "highlevel", nombre: "HighLevel", categoria: "clientes", agentes: ["victor"], logo: "/apps/highlevel.png", hace: true, puede: "Con un clic: buscar tus contactos, citas y oportunidades en HighLevel y, con tu OK, crear o actualizar." },
  { id: "jotform", nombre: "Jotform", categoria: "clientes", agentes: ["victor"], logo: "/apps/jotform.png", hace: true, puede: "Con un clic: ver tus formularios de Jotform y leer sus respuestas y, con tu OK, crear formularios." },
  { id: "tally", nombre: "Tally", categoria: "clientes", agentes: ["victor"], logo: "/apps/tally.png", hace: true, puede: "Con un clic: ver tus formularios de Tally y leer sus respuestas y, con tu OK, crear formularios." },
  { id: "fillout", nombre: "Fillout", categoria: "clientes", agentes: ["victor"], logo: "/apps/fillout.png", hace: false, puede: "Con un clic: ver tus formularios de Fillout y leer sus respuestas." },
  { id: "klaviyo", nombre: "Klaviyo", categoria: "clientes", agentes: ["victor"], logo: "/apps/klaviyo.png", hace: true, puede: "Con un clic: ver tus listas, campañas y resultados en Klaviyo y, con tu OK, preparar campañas o agregar contactos." },
  { id: "mailerlite", nombre: "MailerLite", categoria: "clientes", agentes: ["victor"], logo: "/apps/mailerlite.png", hace: true, puede: "Con un clic: ver tus suscriptores y campañas en MailerLite y, con tu OK, agregar suscriptores o preparar campañas." },
  { id: "kit", nombre: "Kit (ConvertKit)", categoria: "clientes", agentes: ["victor"], logo: "/apps/kit.svg", hace: true, puede: "Con un clic: ver tus suscriptores y correos en Kit y, con tu OK, agregar suscriptores o etiquetas." },
  { id: "getresponse", nombre: "GetResponse", categoria: "clientes", agentes: ["victor"], logo: "/apps/getresponse.png", hace: true, puede: "Con un clic: ver tus contactos y campañas en GetResponse y, con tu OK, agregar contactos." },
  { id: "beehiiv", nombre: "beehiiv", categoria: "clientes", agentes: ["victor"], logo: "/apps/beehiiv.png", hace: true, puede: "Con un clic: ver tus suscriptores y publicaciones en beehiiv y, con tu OK, preparar publicaciones." },
  { id: "aweber", nombre: "AWeber", categoria: "clientes", agentes: ["victor"], logo: "/apps/aweber.png", hace: true, puede: "Con un clic: ver tus listas y suscriptores en AWeber y, con tu OK, agregar suscriptores." },
  { id: "emailoctopus", nombre: "EmailOctopus", categoria: "clientes", agentes: ["victor"], logo: "/apps/emailoctopus.png", hace: true, puede: "Con un clic: ver tus listas y campañas en EmailOctopus y, con tu OK, agregar contactos." },
  { id: "flodesk", nombre: "Flodesk", categoria: "clientes", agentes: ["victor"], logo: "/apps/flodesk.png", hace: true, puede: "Con un clic: ver tus suscriptores y segmentos en Flodesk y, con tu OK, agregar suscriptores." },
  { id: "hootsuite", nombre: "Hootsuite", categoria: "clientes", agentes: ["victor"], logo: "/apps/hootsuite.svg", hace: true, puede: "Con un clic: ver tus publicaciones y resultados en Hootsuite y, con tu OK, programar publicaciones." },
  { id: "metricool", nombre: "Metricool", categoria: "clientes", agentes: ["victor"], logo: "/apps/metricool.png", hace: true, puede: "Con un clic: ver los resultados de tus redes en Metricool y, con tu OK, programar publicaciones." },
  { id: "planoly", nombre: "Planoly", categoria: "clientes", agentes: ["victor"], logo: "/apps/planoly.png", hace: true, puede: "Con un clic: ver tu calendario de publicaciones en Planoly y, con tu OK, programar publicaciones." },
  { id: "agorapulse", nombre: "Agorapulse", categoria: "clientes", agentes: ["victor"], logo: "/apps/agorapulse.png", hace: true, puede: "Con un clic: ver tus publicaciones y mensajes de redes en Agorapulse y, con tu OK, programar publicaciones." },
  { id: "bird", nombre: "Bird", categoria: "mensajes", agentes: ["lola"], logo: "/apps/bird.png", hace: true, puede: "Con un clic: ver tus conversaciones y contactos en Bird (WhatsApp, SMS y correo) y, con tu OK, mandar mensajes." },
  { id: "sinch", nombre: "Sinch", categoria: "mensajes", agentes: ["lola"], logo: "/apps/sinch.png", hace: false, puede: "Con un clic: consultar números de teléfono con Sinch (si son válidos y de qué tipo)." },
  { id: "quo", nombre: "Quo (OpenPhone)", categoria: "mensajes", agentes: ["lola"], logo: "/apps/quo.png", hace: true, puede: "Con un clic: ver tus llamadas y mensajes en Quo y, con tu OK, guardar contactos o mandar mensajes." },
  { id: "kixie", nombre: "Kixie", categoria: "mensajes", agentes: ["lola"], logo: "/apps/kixie.png", hace: true, puede: "Con un clic: ver tus llamadas y mensajes en Kixie y, con tu OK, mandar mensajes." },
  { id: "gocardless", nombre: "GoCardless", categoria: "pagos", agentes: ["iris"], logo: "/apps/gocardless.png", hace: true, puede: "Con un clic: ver tus cobros y clientes en GoCardless (lo de dinero, siempre con tu OK)." },
  { id: "bigcommerce", nombre: "BigCommerce", categoria: "pagos", agentes: ["iris"], logo: "/apps/bigcommerce.svg", hace: true, puede: "Con un clic: ver los pedidos, productos y clientes de tu tienda BigCommerce y, con tu OK, actualizar productos." },
  { id: "kajabi", nombre: "Kajabi", categoria: "pagos", agentes: ["iris"], logo: "/apps/kajabi.png", hace: true, puede: "Con un clic: ver tus cursos, ofertas y alumnos en Kajabi y, con tu OK, agregar contactos o contenido." },
  { id: "podia", nombre: "Podia", categoria: "pagos", agentes: ["iris"], logo: "/apps/podia.png", hace: false, puede: "Con un clic: ver tus productos, ventas y alumnos en Podia." },
  { id: "monday", nombre: "monday.com", categoria: "documentos", agentes: ["iris"], logo: "/apps/monday.svg", hace: true, puede: "Con un clic: ver tus tableros y elementos de monday.com y, con tu OK, crear o actualizar elementos." },
  { id: "clickup", nombre: "ClickUp", categoria: "documentos", agentes: ["iris"], logo: "/apps/clickup.svg", hace: true, puede: "Con un clic: ver tus espacios y tareas de ClickUp y, con tu OK, crear o actualizar tareas." },
  { id: "basecamp", nombre: "Basecamp", categoria: "documentos", agentes: ["iris"], logo: "/apps/basecamp.svg", hace: true, puede: "Con un clic: ver tus proyectos, pendientes y mensajes de Basecamp y, con tu OK, crear pendientes." },
  { id: "atlassian", nombre: "Jira y Confluence", categoria: "documentos", agentes: ["iris"], logo: "/apps/atlassian.svg", hace: true, puede: "Con un clic: buscar tus tickets de Jira y páginas de Confluence y, con tu OK, crear o actualizar." },
  { id: "linear", nombre: "Linear", categoria: "documentos", agentes: ["iris"], logo: "/apps/linear.svg", hace: true, puede: "Con un clic: ver tus proyectos y tareas de Linear y, con tu OK, crear o actualizar tareas." },
  { id: "evernote", nombre: "Evernote", categoria: "documentos", agentes: ["iris"], logo: "/apps/evernote.svg", hace: true, puede: "Con un clic: buscar y leer tus notas de Evernote y, con tu OK, crear notas." },
  { id: "craft", nombre: "Craft", categoria: "documentos", agentes: ["iris"], logo: "/apps/craft.png", hace: true, puede: "Con un clic: buscar y leer tus documentos de Craft y, con tu OK, crear documentos." },
  { id: "mem", nombre: "Mem", categoria: "documentos", agentes: ["iris"], logo: "/apps/mem.png", hace: true, puede: "Con un clic: buscar y leer tus notas de Mem y, con tu OK, crear notas." },
  { id: "pcloud", nombre: "pCloud", categoria: "documentos", agentes: ["iris"], logo: "/apps/pcloud.png", hace: true, puede: "Con un clic: buscar y leer tus archivos de pCloud y, con tu OK, crear carpetas o archivos." },
  { id: "baserow", nombre: "Baserow", categoria: "documentos", agentes: ["iris"], logo: "/apps/baserow.svg", hace: true, puede: "Con un clic: leer tus bases y tablas de Baserow y, con tu OK, agregar o cambiar filas." },
  { id: "nocodb", nombre: "NocoDB", categoria: "documentos", agentes: ["iris"], logo: "/apps/nocodb.png", hace: true, puede: "Con un clic: leer tus bases y tablas de NocoDB y, con tu OK, agregar o cambiar filas." },
  { id: "pandadoc", nombre: "PandaDoc", categoria: "documentos", agentes: ["iris"], logo: "/apps/pandadoc.png", hace: true, puede: "Con un clic: ver tus documentos y su estado en PandaDoc y, con tu OK, crear documentos o mandarlos a firmar." },
  { id: "boldsign", nombre: "BoldSign", categoria: "documentos", agentes: ["iris"], logo: "/apps/boldsign.png", hace: true, puede: "Con un clic: ver tus documentos y firmas en BoldSign y, con tu OK, mandarlos a firmar." },
  { id: "miro", nombre: "Miro", categoria: "documentos", agentes: ["iris"], logo: "/apps/miro.svg", hace: true, puede: "Con un clic: ver tus tableros de Miro y, con tu OK, agregar notas o diagramas." },
  { id: "lucid", nombre: "Lucid", categoria: "documentos", agentes: ["iris"], logo: "/apps/lucid.svg", hace: true, puede: "Con un clic: buscar tus diagramas de Lucid y, con tu OK, crear diagramas." },
  { id: "whimsical", nombre: "Whimsical", categoria: "documentos", agentes: ["iris"], logo: "/apps/whimsical.png", hace: true, puede: "Con un clic: ver tus tableros de Whimsical y, con tu OK, crear diagramas o documentos." },
  { id: "webflow", nombre: "Webflow", categoria: "documentos", agentes: ["iris"], logo: "/apps/webflow.svg", hace: true, puede: "Con un clic: ver tu sitio de Webflow y su contenido y, con tu OK, actualizar textos o el CMS." },
  { id: "wix", nombre: "Wix", categoria: "documentos", agentes: ["iris"], logo: "/apps/wix.svg", hace: true, puede: "Con un clic: ver tu sitio de Wix (reservas, tienda, contactos) y, con tu OK, actualizarlo." },
  { id: "framer", nombre: "Framer", categoria: "documentos", agentes: ["iris"], logo: "/apps/framer.svg", hace: true, puede: "Con un clic: ver tu sitio de Framer y, con tu OK, actualizar su contenido." },
  { id: "hostinger", nombre: "Hostinger", categoria: "documentos", agentes: ["iris"], logo: "/apps/hostinger.svg", hace: false, puede: "Con un clic: ver tus sitios y dominios de Hostinger." },
  { id: "duda", nombre: "Duda", categoria: "documentos", agentes: ["iris"], logo: "/apps/duda.png", hace: true, puede: "Con un clic: ver tus sitios de Duda y, con tu OK, actualizar su contenido." },
  { id: "deepl", nombre: "DeepL", categoria: "documentos", agentes: ["iris"], logo: "/apps/deepl.svg", hace: false, puede: "Con un clic: traducir textos con tu cuenta de DeepL." },
  { id: "descript", nombre: "Descript", categoria: "documentos", agentes: ["iris"], logo: "/apps/descript.svg", hace: true, puede: "Con un clic: ver tus proyectos de Descript y, con tu OK, editar o exportar videos." },
  { id: "heygen", nombre: "HeyGen", categoria: "documentos", agentes: ["iris"], logo: "/apps/heygen.png", hace: true, puede: "Con un clic: con tu OK, crear videos con tu cuenta de HeyGen." },
  { id: "synthesia", nombre: "Synthesia", categoria: "documentos", agentes: ["iris"], logo: "/apps/synthesia.png", hace: true, puede: "Con un clic: ver tus videos de Synthesia y, con tu OK, crear videos nuevos." },
  { id: "factorial", nombre: "Factorial", categoria: "documentos", agentes: ["iris"], logo: "/apps/factorial.png", hace: true, puede: "Con un clic: ver a tu equipo, sus ausencias y turnos en Factorial y, con tu OK, registrar ausencias." },
  { id: "workable", nombre: "Workable", categoria: "documentos", agentes: ["iris"], logo: "/apps/workable.png", hace: true, puede: "Con un clic: ver tus vacantes y candidatos en Workable y, con tu OK, moverlos de etapa." },
  { id: "teamtailor", nombre: "Teamtailor", categoria: "documentos", agentes: ["iris"], logo: "/apps/teamtailor.png", hace: true, puede: "Con un clic: ver tus vacantes y candidatos en Teamtailor y, con tu OK, actualizarlos." },
  { id: "greenhouse", nombre: "Greenhouse", categoria: "documentos", agentes: ["iris"], logo: "/apps/greenhouse.svg", hace: false, puede: "Con un clic: ver tus vacantes y candidatos en Greenhouse." },
  { id: "harvest", nombre: "Harvest", categoria: "documentos", agentes: ["iris"], logo: "/apps/harvest.png", hace: true, puede: "Con un clic: ver tus horas y proyectos en Harvest y, con tu OK, registrar horas." },
  { id: "everhour", nombre: "Everhour", categoria: "documentos", agentes: ["iris"], logo: "/apps/everhour.png", hace: true, puede: "Con un clic: ver tus horas y proyectos en Everhour y, con tu OK, registrar horas." },
  { id: "timecamp", nombre: "TimeCamp", categoria: "documentos", agentes: ["iris"], logo: "/apps/timecamp.png", hace: true, puede: "Con un clic: ver tus horas en TimeCamp y, con tu OK, registrar horas." },
  { id: "make", nombre: "Make (miles de apps)", categoria: "automatizacion", agentes: ["lola", "clara", "victor", "iris"], logo: "/apps/make.svg", hace: true, puede: "Con un clic: con un clic, usar los escenarios de Make que tú elijas para trabajar en miles de apps más." },
] as const satisfies readonly AppUnClic[];

export type IdUnClic = (typeof APPS_UN_CLIC)[number]["id"];
