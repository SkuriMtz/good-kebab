import type { ContextoHerramienta, Herramienta } from "@/lib/nucleo-tipos";
import { argCorreos, argTexto, ErrorArgs, linea, pedirJson } from "../http";
import { argEncabezados, argFilas, argLista, argRango, cuantasCeldas, exigirNombre, muestraFilas, type Celda } from "../hojas";
import { ErrorApi } from "../oauth";
import { exigirEscritura, pedido, sinPermiso } from "./google-acciones";
import { vigilarFormulario } from "../formularios-vigilados";

/**
 * GOOGLE: lo que Atendel HACE en Sheets, Drive, Contactos, Forms y el Perfil
 * de Negocio (además de Calendar, Gmail y Tareas, en google-acciones.ts).
 * - Cada herramienta trae `hace`: se hace al momento o espera tu aprobación
 *   según «Qué hace solo» (src/lib/acciones.ts).
 * - Sheets, Contactos y Forms piden su permiso de escribir la primera vez
 *   (botón «Dar permiso»). Drive usa drive.file: solo toca lo que creó Atendel
 *   o lo que tú elegiste, y el Perfil de Negocio ya tiene su permiso.
 * - Las celdas se limpian antes de escribir (src/lib/conexiones/hojas.ts):
 *   nada de fórmulas que saquen datos a internet.
 */

const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
const DRIVE = "https://www.googleapis.com/drive/v3/files";
const SUBIR = "https://www.googleapis.com/upload/drive/v3/files";
const PEOPLE = "https://people.googleapis.com/v1";
const FORMS = "https://forms.googleapis.com/v1/forms";
const ID = /^[A-Za-z0-9_-]{10,200}$/;

/** El id de un archivo de Google (o el link completo). */
function idDe(args: Record<string, unknown>, nombre: string, que: string): string {
  const t = argTexto(args, nombre, { requerido: true, max: 400 });
  const id = t.match(/\/(?:spreadsheets|document|presentation|forms|file|folders)\/d\/([A-Za-z0-9_-]{10,200})/)?.[1] ?? t.match(/\/folders\/([A-Za-z0-9_-]{10,200})/)?.[1] ?? t.match(/[?&]id=([A-Za-z0-9_-]{10,200})/)?.[1] ?? t;
  if (!ID.test(id)) throw new ErrorArgs(`«${nombre}» no parece el id ni el link de ${que}.`);
  return id;
}

/** Nombre de una pestaña en notación A1 ('Ventas 2026'). */
const pestanaA1 = (t: string) => `'${t.replace(/'/g, "''")}'`;

async function primeraPestana(ctx: ContextoHerramienta, id: string): Promise<{ titulo: string; pestanas: string[] }> {
  const info = await pedirJson<{ properties?: { title?: string }; sheets?: { properties?: { title?: string } }[] }>(`${SHEETS}/${id}?fields=properties.title,sheets.properties.title`, await pedido(ctx));
  const pestanas = (info.sheets ?? []).map((s) => s.properties?.title ?? "").filter(Boolean);
  return { titulo: info.properties?.title ?? "", pestanas };
}

/* ---------------- Google Sheets ---------------- */

const sheetsCrear: Herramienta = {
  nombre: "sheets_crear_hoja",
  descripcion:
    "CREA una hoja de cálculo nueva en el Google Drive del dueño (como un Excel), con encabezados y filas si se los das. Úsala para reportes, listas de clientes, inventarios o cuentas. Regresa el link.",
  app: "google_sheets",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      titulo: { type: "string", description: "Nombre del archivo (por ejemplo «Ventas de noviembre»)." },
      pestana: { type: "string", description: "Nombre de la pestaña (por omisión «Datos»)." },
      encabezados: { type: "array", items: { type: "string" }, description: "Títulos de las columnas." },
      filas: { type: "array", items: { type: "array", items: {} }, description: "Filas de datos: cada fila, una lista de celdas (texto o número). Máximo 500." },
    },
    required: ["titulo"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen(args) {
      const titulo = argTexto(args, "titulo", { requerido: true, max: 150 });
      const filas = argFilas(args, "filas");
      return `Crear la hoja «${linea(titulo, 80)}» en tu Google Drive${filas.length ? ` con ${filas.length} filas` : ""}`;
    },
  },
  async ejecutar(args, ctx) {
    const titulo = argTexto(args, "titulo", { requerido: true, max: 150 });
    const pestana = argTexto(args, "pestana", { max: 90 }) || "Datos";
    const encabezados = argEncabezados(args);
    const filas = argFilas(args, "filas");
    try {
      await exigirEscritura(ctx, "google_sheets", "crear hojas de cálculo");
      const p = await pedido(ctx);
      const h = await pedirJson<{ spreadsheetId?: string; spreadsheetUrl?: string }>(SHEETS, {
        ...p,
        metodo: "POST",
        cuerpo: { properties: { title: titulo }, sheets: [{ properties: { title: pestana } }] },
      });
      if (!h.spreadsheetId) throw new ErrorArgs("Google no regresó la hoja nueva.");
      const valores: Celda[][] = [...(encabezados.length ? [encabezados] : []), ...filas];
      if (valores.length) {
        await pedirJson(`${SHEETS}/${h.spreadsheetId}/values/${encodeURIComponent(`${pestanaA1(pestana)}!A1`)}?valueInputOption=USER_ENTERED`, { ...p, metodo: "PUT", cuerpo: { values: valores } });
      }
      return `Listo: creé la hoja «${linea(titulo, 120)}»${valores.length ? ` con ${valores.length} filas` : ""}. Link: ${h.spreadsheetUrl ?? `https://docs.google.com/spreadsheets/d/${h.spreadsheetId}`}`;
    } catch (e) {
      sinPermiso(e, "google_sheets", "crear hojas de cálculo");
    }
  },
};

const sheetsAgregarFilas: Herramienta = {
  nombre: "sheets_agregar_filas",
  descripcion: "AGREGA filas al final de una hoja de Google Sheets (id o link de la hoja; opcional, el nombre de la pestaña). No borra nada de lo que ya hay.",
  app: "google_sheets",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      spreadsheetId: { type: "string", description: "El id o el link de la hoja." },
      nombre_hoja: { type: "string", description: "El nombre del archivo de la hoja, tal como sale al buscarla (se revisa antes de escribir)." },
      pestana: { type: "string", description: "Nombre de la pestaña (por omisión, la primera)." },
      filas: { type: "array", items: { type: "array", items: {} }, description: "Las filas a agregar: cada una, una lista de celdas. Máximo 500." },
    },
    required: ["spreadsheetId", "nombre_hoja", "filas"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen(args) {
      const filas = argFilas(args, "filas", { requerido: true });
      return `Agregar ${filas.length === 1 ? "1 fila" : `${filas.length} filas`} a tu hoja «${linea(argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), 80)}» de Google Sheets: ${muestraFilas(filas)}`;
    },
  },
  async ejecutar(args, ctx) {
    const id = idDe(args, "spreadsheetId", "una hoja de Google");
    const filas = argFilas(args, "filas", { requerido: true });
    try {
      await exigirEscritura(ctx, "google_sheets", "escribir en tus hojas de cálculo");
      const p = await pedido(ctx);
      const info = await primeraPestana(ctx, id);
      exigirNombre(info.titulo, argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), "la hoja");
      const pestana = argTexto(args, "pestana", { max: 90 }) || info.pestanas[0] || "Sheet1";
      if (info.pestanas.length && !info.pestanas.includes(pestana)) throw new ErrorArgs(`La hoja no tiene la pestaña «${linea(pestana, 60)}». Tiene: ${info.pestanas.map((t) => linea(t, 40)).join(", ")}.`);
      await pedirJson(`${SHEETS}/${id}/values/${encodeURIComponent(`${pestanaA1(pestana)}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
        ...p,
        metodo: "POST",
        cuerpo: { values: filas },
      });
      return `Listo: agregué ${filas.length === 1 ? "1 fila" : `${filas.length} filas`} a «${linea(info.titulo, 100)}» (pestaña ${linea(pestana, 60)}).`;
    } catch (e) {
      sinPermiso(e, "google_sheets", "escribir en tus hojas de cálculo");
    }
  },
};

const sheetsCambiarCeldas: Herramienta = {
  nombre: "sheets_cambiar_celdas",
  descripcion: "CAMBIA los valores de un rango de una hoja de Google Sheets (por ejemplo «Ventas!B2:C4»): escribe encima de lo que haya ahí.",
  app: "google_sheets",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      spreadsheetId: { type: "string", description: "El id o el link de la hoja." },
      nombre_hoja: { type: "string", description: "El nombre del archivo de la hoja, tal como sale al buscarla (se revisa antes de escribir)." },
      rango: { type: "string", description: "Dónde escribir, en notación A1 (por ejemplo «Ventas!B2:C4» o «B2»)." },
      valores: { type: "array", items: { type: "array", items: {} }, description: "Los valores, fila por fila." },
    },
    required: ["spreadsheetId", "nombre_hoja", "rango", "valores"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen(args) {
      const rango = argRango(args, "rango");
      const v = argFilas(args, "valores", { requerido: true, maxFilas: 1000 });
      return `Cambiar ${cuantasCeldas(v) === 1 ? "1 celda" : `${cuantasCeldas(v)} celdas`} (${rango}) de tu hoja «${linea(argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), 80)}» de Google Sheets: ${muestraFilas(v)}`;
    },
  },
  async ejecutar(args, ctx) {
    const id = idDe(args, "spreadsheetId", "una hoja de Google");
    const rango = argRango(args, "rango");
    const v = argFilas(args, "valores", { requerido: true, maxFilas: 1000 });
    try {
      await exigirEscritura(ctx, "google_sheets", "escribir en tus hojas de cálculo");
      exigirNombre((await primeraPestana(ctx, id)).titulo, argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), "la hoja");
      const r = await pedirJson<{ updatedCells?: number }>(`${SHEETS}/${id}/values/${encodeURIComponent(rango)}?valueInputOption=USER_ENTERED`, {
        ...(await pedido(ctx)),
        metodo: "PUT",
        cuerpo: { values: v },
      });
      return `Listo: cambié ${r.updatedCells ?? cuantasCeldas(v)} celdas en ${rango}.`;
    } catch (e) {
      sinPermiso(e, "google_sheets", "escribir en tus hojas de cálculo");
    }
  },
};

const sheetsBorrarRango: Herramienta = {
  nombre: "sheets_borrar_rango",
  descripcion: "BORRA los valores de un rango de una hoja de Google Sheets (deja las celdas vacías; no borra la pestaña).",
  app: "google_sheets",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      spreadsheetId: { type: "string", description: "El id o el link de la hoja." },
      nombre_hoja: { type: "string", description: "El nombre del archivo de la hoja, tal como sale al buscarla (se revisa antes de escribir)." },
      rango: { type: "string", description: "Qué borrar, en notación A1 (por ejemplo «Ventas!A10:F20»)." },
    },
    required: ["spreadsheetId", "nombre_hoja", "rango"],
    additionalProperties: false,
  },
  hace: {
    categoria: "nuevo",
    resumen: (args) => `Borrar lo que hay en ${argRango(args, "rango")} de tu hoja «${linea(argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), 80)}» de Google Sheets`,
  },
  async ejecutar(args, ctx) {
    const id = idDe(args, "spreadsheetId", "una hoja de Google");
    const rango = argRango(args, "rango");
    try {
      await exigirEscritura(ctx, "google_sheets", "escribir en tus hojas de cálculo");
      exigirNombre((await primeraPestana(ctx, id)).titulo, argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), "la hoja");
      await pedirJson(`${SHEETS}/${id}/values/${encodeURIComponent(rango)}:clear`, { ...(await pedido(ctx)), metodo: "POST", cuerpo: {} });
      return `Listo: dejé vacío ${rango}.`;
    } catch (e) {
      sinPermiso(e, "google_sheets", "escribir en tus hojas de cálculo");
    }
  },
};

const sheetsNuevaPestana: Herramienta = {
  nombre: "sheets_nueva_pestana",
  descripcion: "AGREGA una pestaña nueva a una hoja de Google Sheets (por ejemplo, una por mes), con encabezados si se los das.",
  app: "google_sheets",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      spreadsheetId: { type: "string", description: "El id o el link de la hoja." },
      nombre_hoja: { type: "string", description: "El nombre del archivo de la hoja, tal como sale al buscarla (se revisa antes de escribir)." },
      pestana: { type: "string", description: "Nombre de la pestaña nueva." },
      encabezados: { type: "array", items: { type: "string" }, description: "Títulos de las columnas (opcional)." },
    },
    required: ["spreadsheetId", "nombre_hoja", "pestana"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen: (args) => `Agregar la pestaña «${linea(argTexto(args, "pestana", { requerido: true, max: 90 }), 60)}» a tu hoja «${linea(argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), 80)}» de Google Sheets`,
  },
  async ejecutar(args, ctx) {
    const id = idDe(args, "spreadsheetId", "una hoja de Google");
    const pestana = argTexto(args, "pestana", { requerido: true, max: 90 });
    const encabezados = argEncabezados(args);
    try {
      await exigirEscritura(ctx, "google_sheets", "escribir en tus hojas de cálculo");
      exigirNombre((await primeraPestana(ctx, id)).titulo, argTexto(args, "nombre_hoja", { requerido: true, max: 150 }), "la hoja");
      const p = await pedido(ctx);
      await pedirJson(`${SHEETS}/${id}:batchUpdate`, { ...p, metodo: "POST", cuerpo: { requests: [{ addSheet: { properties: { title: pestana } } }] } });
      if (encabezados.length)
        await pedirJson(`${SHEETS}/${id}/values/${encodeURIComponent(`${pestanaA1(pestana)}!A1`)}?valueInputOption=USER_ENTERED`, { ...p, metodo: "PUT", cuerpo: { values: [encabezados] } });
      return `Listo: agregué la pestaña «${linea(pestana, 80)}».`;
    } catch (e) {
      sinPermiso(e, "google_sheets", "escribir en tus hojas de cálculo");
    }
  },
};

/* ---------------- Google Drive (drive.file) ---------------- */

/** Sube un archivo con su contenido de texto (multipart de Drive). */
async function subirTexto(ctx: ContextoHerramienta, meta: Record<string, unknown>, texto: string): Promise<{ id?: string; name?: string; webViewLink?: string }> {
  const p = await pedido(ctx);
  const borde = `atendel${Math.random().toString(36).slice(2)}`;
  const cuerpo = [`--${borde}`, "Content-Type: application/json; charset=UTF-8", "", JSON.stringify(meta), `--${borde}`, "Content-Type: text/plain; charset=UTF-8", "", texto, `--${borde}--`, ""].join("\r\n");
  const res = await fetch(`${SUBIR}?uploadType=multipart&fields=id,name,webViewLink`, {
    method: "POST",
    headers: { Authorization: `Bearer ${p.token}`, "Content-Type": `multipart/related; boundary=${borde}` },
    body: cuerpo,
    cache: "no-store",
    signal: p.senal,
  });
  if (!res.ok) throw new ErrorApi(res.status, "google", `Drive respondió ${res.status}`);
  return (await res.json().catch(() => ({}))) as { id?: string; name?: string; webViewLink?: string };
}

const TIPOS_DOC: Record<string, string> = {
  documento: "application/vnd.google-apps.document",
  texto: "text/plain",
};

const driveCrearDocumento: Herramienta = {
  nombre: "drive_crear_documento",
  descripcion: "CREA un documento de Google Docs (o un archivo de texto) en el Drive del dueño con el texto que le des: cartas, avisos, políticas, notas. Opcional: la carpeta (id o link). Regresa el link.",
  app: "google_drive",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      nombre: { type: "string", description: "Nombre del archivo." },
      texto: { type: "string", description: "El contenido completo." },
      tipo: { type: "string", enum: ["documento", "texto"], description: "Google Docs (por omisión) o archivo de texto." },
      carpeta: { type: "string", description: "Id o link de la carpeta (opcional)." },
    },
    required: ["nombre", "texto"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen: (args) => `Crear el documento «${linea(argTexto(args, "nombre", { requerido: true, max: 150 }), 80)}» en tu Google Drive: «${linea(argTexto(args, "texto", { requerido: true, max: 200_000 }), 140)}»`,
  },
  async ejecutar(args, ctx) {
    const nombre = argTexto(args, "nombre", { requerido: true, max: 150 });
    const texto = argTexto(args, "texto", { requerido: true, max: 200_000 });
    const tipo = TIPOS_DOC[argTexto(args, "tipo", { max: 20 }) || "documento"];
    if (!tipo) throw new ErrorArgs("«tipo» tiene que ser «documento» o «texto».");
    const carpeta = args.carpeta ? idDe(args, "carpeta", "una carpeta de Drive") : "";
    const a = await subirTexto(ctx, { name: nombre, mimeType: tipo, ...(carpeta ? { parents: [carpeta] } : {}) }, texto);
    return `Listo: creé «${linea(a.name ?? nombre, 120)}» en tu Drive.${a.webViewLink ? ` Link: ${a.webViewLink}` : ""}`;
  },
};

const driveCrearCarpeta: Herramienta = {
  nombre: "drive_crear_carpeta",
  descripcion: "CREA una carpeta en el Google Drive del dueño (opcional, dentro de otra carpeta).",
  app: "google_drive",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { nombre: { type: "string" }, dentro_de: { type: "string", description: "Id o link de la carpeta donde va (opcional)." } },
    required: ["nombre"],
    additionalProperties: false,
  },
  hace: { categoria: "apps", resumen: (args) => `Crear la carpeta «${linea(argTexto(args, "nombre", { requerido: true, max: 150 }), 80)}» en tu Google Drive` },
  async ejecutar(args, ctx) {
    const nombre = argTexto(args, "nombre", { requerido: true, max: 150 });
    const dentro = args.dentro_de ? idDe(args, "dentro_de", "una carpeta de Drive") : "";
    const c = await pedirJson<{ id?: string; webViewLink?: string }>(`${DRIVE}?fields=id,webViewLink`, {
      ...(await pedido(ctx)),
      metodo: "POST",
      cuerpo: { name: nombre, mimeType: "application/vnd.google-apps.folder", ...(dentro ? { parents: [dentro] } : {}) },
    });
    return `Listo: creé la carpeta «${linea(nombre, 120)}».${c.webViewLink ? ` Link: ${c.webViewLink}` : ""}${c.id ? ` (id ${c.id})` : ""}`;
  },
};

/** drive.file solo deja tocar lo que creó Atendel o lo que eligió el dueño: si no, se dice claro. */
function sinAcceso(e: unknown): never {
  if (e instanceof ErrorApi && (e.status === 404 || e.status === 403))
    throw new ErrorArgs("No tengo acceso a ese archivo: solo puedo cambiar lo que creé yo o lo que elegiste en «Elegir archivos de Drive» (Tu negocio › Apps).");
  throw e;
}

const driveMover: Herramienta = {
  nombre: "drive_mover_archivo",
  descripcion: "MUEVE un archivo de Google Drive a otra carpeta (solo archivos que creó Atendel o que el dueño eligió).",
  app: "google_drive",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      archivo: { type: "string", description: "Id o link del archivo." },
      nombre_archivo: { type: "string", description: "El nombre del archivo (se revisa antes de moverlo)." },
      carpeta: { type: "string", description: "Id o link de la carpeta destino." },
      nombre_carpeta: { type: "string", description: "El nombre de la carpeta destino (se revisa)." },
    },
    required: ["archivo", "nombre_archivo", "carpeta", "nombre_carpeta"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen: (args) =>
      `Mover «${linea(argTexto(args, "nombre_archivo", { requerido: true, max: 150 }), 80)}» a la carpeta «${linea(argTexto(args, "nombre_carpeta", { requerido: true, max: 150 }), 80)}» de tu Google Drive`,
  },
  async ejecutar(args, ctx) {
    const id = idDe(args, "archivo", "un archivo de Drive");
    const carpeta = idDe(args, "carpeta", "una carpeta de Drive");
    const p = await pedido(ctx);
    try {
      const a = await pedirJson<{ name?: string; parents?: string[] }>(`${DRIVE}/${id}?fields=name,parents`, p);
      exigirNombre(a.name, argTexto(args, "nombre_archivo", { requerido: true, max: 150 }));
      const c = await pedirJson<{ name?: string; mimeType?: string }>(`${DRIVE}/${carpeta}?fields=name,mimeType`, p);
      if (c.mimeType !== "application/vnd.google-apps.folder") throw new ErrorArgs("El destino no es una carpeta de Drive.");
      exigirNombre(c.name, argTexto(args, "nombre_carpeta", { requerido: true, max: 150 }), "la carpeta");
      const quitar = (a.parents ?? []).filter((x) => ID.test(x)).join(",");
      await pedirJson(`${DRIVE}/${id}?${new URLSearchParams({ addParents: carpeta, ...(quitar ? { removeParents: quitar } : {}), fields: "id" })}`, { ...p, metodo: "PATCH", cuerpo: {} });
      return `Listo: moví «${linea(a.name, 120)}» a la otra carpeta.`;
    } catch (e) {
      sinAcceso(e);
    }
  },
};

const driveRenombrar: Herramienta = {
  nombre: "drive_renombrar_archivo",
  descripcion: "CAMBIA el nombre de un archivo o carpeta de Google Drive (solo los que creó Atendel o que el dueño eligió).",
  app: "google_drive",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      archivo: { type: "string", description: "Id o link del archivo." },
      nombre_actual: { type: "string", description: "Cómo se llama ahora (se revisa antes de cambiarlo)." },
      nombre: { type: "string", description: "El nombre nuevo." },
    },
    required: ["archivo", "nombre_actual", "nombre"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen: (args) =>
      `Cambiarle el nombre a «${linea(argTexto(args, "nombre_actual", { requerido: true, max: 150 }), 80)}» en tu Google Drive por «${linea(argTexto(args, "nombre", { requerido: true, max: 150 }), 80)}»`,
  },
  async ejecutar(args, ctx) {
    const id = idDe(args, "archivo", "un archivo de Drive");
    const nombre = argTexto(args, "nombre", { requerido: true, max: 150 });
    try {
      const p = await pedido(ctx);
      const a = await pedirJson<{ name?: string }>(`${DRIVE}/${id}?fields=name`, p);
      exigirNombre(a.name, argTexto(args, "nombre_actual", { requerido: true, max: 150 }));
      await pedirJson(`${DRIVE}/${id}?fields=id`, { ...p, metodo: "PATCH", cuerpo: { name: nombre } });
      return `Listo: ahora se llama «${linea(nombre, 120)}».`;
    } catch (e) {
      sinAcceso(e);
    }
  },
};

const drivePapelera: Herramienta = {
  nombre: "drive_mandar_a_papelera",
  descripcion: "MANDA A LA PAPELERA un archivo de Google Drive (no carpetas; se puede recuperar 30 días). Solo archivos que creó Atendel o que el dueño eligió.",
  app: "google_drive",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { archivo: { type: "string", description: "Id o link del archivo." }, nombre_archivo: { type: "string", description: "El nombre del archivo (se revisa antes)." } },
    required: ["archivo", "nombre_archivo"],
    additionalProperties: false,
  },
  hace: { categoria: "nuevo", resumen: (args) => `Mandar «${linea(argTexto(args, "nombre_archivo", { requerido: true, max: 150 }), 80)}» de tu Google Drive a la papelera (se recupera en 30 días)` },
  async ejecutar(args, ctx) {
    const id = idDe(args, "archivo", "un archivo de Drive");
    try {
      const p = await pedido(ctx);
      const a = await pedirJson<{ name?: string; mimeType?: string }>(`${DRIVE}/${id}?fields=name,mimeType`, p);
      if (a.mimeType === "application/vnd.google-apps.folder") throw new ErrorArgs("Por seguridad solo mando archivos a la papelera, no carpetas completas.");
      exigirNombre(a.name, argTexto(args, "nombre_archivo", { requerido: true, max: 150 }));
      await pedirJson(`${DRIVE}/${id}?fields=id`, { ...p, metodo: "PATCH", cuerpo: { trashed: true } });
      return `Listo: mandé «${linea(a.name, 120)}» a la papelera de Drive (se recupera en 30 días).`;
    } catch (e) {
      sinAcceso(e);
    }
  },
};

/* ---------------- Contactos de Google ---------------- */

type PersonaG = {
  resourceName?: string;
  etag?: string;
  names?: { displayName?: string }[];
  emailAddresses?: { value?: string }[];
  phoneNumbers?: { value?: string }[];
  biographies?: { value?: string }[];
};
const TELEFONO = /^[+\d][\d\s().-]{5,24}$/;

function argTelefono(args: Record<string, unknown>, nombre: string): string {
  const t = argTexto(args, nombre, { max: 30 });
  if (t && !TELEFONO.test(t)) throw new ErrorArgs(`«${t}» no parece un teléfono.`);
  return t;
}

const contactosCrear: Herramienta = {
  nombre: "google_contactos_crear",
  descripcion: "GUARDA un contacto nuevo en los Contactos de Google del dueño (nombre, teléfono, correo y notas).",
  app: "google_contacts",
  agentes: ["victor", "lola"],
  esquema: {
    type: "object",
    properties: {
      nombre: { type: "string" },
      telefono: { type: "string" },
      correo: { type: "string" },
      notas: { type: "string", description: "Por ejemplo, qué servicio toma o cómo llegó." },
    },
    required: ["nombre"],
    additionalProperties: false,
  },
  hace: { categoria: "apps", resumen: (args) => `Guardar a «${linea(argTexto(args, "nombre", { requerido: true, max: 120 }), 80)}» en tus Contactos de Google` },
  async ejecutar(args, ctx) {
    const nombre = argTexto(args, "nombre", { requerido: true, max: 120 });
    const telefono = argTelefono(args, "telefono");
    const correo = args.correo ? argCorreos({ c: [args.correo] }, "c")[0] : "";
    const notas = argTexto(args, "notas", { max: 1000 });
    try {
      await exigirEscritura(ctx, "google_contacts", "guardar tus contactos");
      await pedirJson(`${PEOPLE}/people:createContact?personFields=names`, {
        ...(await pedido(ctx)),
        metodo: "POST",
        cuerpo: {
          names: [{ unstructuredName: nombre }],
          ...(telefono ? { phoneNumbers: [{ value: telefono }] } : {}),
          ...(correo ? { emailAddresses: [{ value: correo }] } : {}),
          ...(notas ? { biographies: [{ value: notas, contentType: "TEXT_PLAIN" }] } : {}),
        },
      });
      return `Listo: guardé a «${linea(nombre, 120)}» en tus Contactos de Google.`;
    } catch (e) {
      sinPermiso(e, "google_contacts", "guardar tus contactos");
    }
  },
};

const contactosEditar: Herramienta = {
  nombre: "google_contactos_editar",
  descripcion: "ACTUALIZA un contacto de Google: lo busca por nombre, correo o teléfono (tiene que salir uno solo) y le cambia el nombre o las notas, o le agrega un teléfono o un correo.",
  app: "google_contacts",
  agentes: ["victor", "lola"],
  esquema: {
    type: "object",
    properties: {
      buscar: { type: "string", description: "Nombre, correo o teléfono del contacto." },
      nombre: { type: "string", description: "Nombre nuevo (opcional)." },
      agregar_telefono: { type: "string" },
      agregar_correo: { type: "string" },
      notas: { type: "string", description: "Notas nuevas (reemplazan las anteriores)." },
    },
    required: ["buscar"],
    additionalProperties: false,
  },
  hace: { categoria: "apps", resumen: (args) => `Actualizar el contacto «${linea(argTexto(args, "buscar", { requerido: true, max: 120 }), 80)}» en tus Contactos de Google` },
  async ejecutar(args, ctx) {
    const buscar = argTexto(args, "buscar", { requerido: true, max: 120 });
    const nombre = argTexto(args, "nombre", { max: 120 });
    const telefono = argTelefono(args, "agregar_telefono");
    const correo = args.agregar_correo ? argCorreos({ c: [args.agregar_correo] }, "c")[0] : "";
    const notas = argTexto(args, "notas", { max: 1000 });
    if (!nombre && !telefono && !correo && !notas) throw new ErrorArgs("Dime qué le cambio al contacto (nombre, teléfono, correo o notas).");
    try {
      await exigirEscritura(ctx, "google_contacts", "actualizar tus contactos");
      const p = await pedido(ctx);
      const campos = "names,emailAddresses,phoneNumbers,biographies";
      // Google pide una búsqueda "de calentamiento" antes de la primera de verdad
      await pedirJson(`${PEOPLE}/people:searchContacts?query=&readMask=names`, p).catch(() => null);
      const d = await pedirJson<{ results?: { person?: PersonaG }[] }>(`${PEOPLE}/people:searchContacts?${new URLSearchParams({ query: buscar, readMask: campos, pageSize: "5" })}`, p);
      const lista = (d.results ?? []).map((r) => r.person).filter((x): x is PersonaG => Boolean(x?.resourceName && /^people\/[A-Za-z0-9_-]{1,100}$/.test(x.resourceName)));
      if (!lista.length) throw new ErrorArgs(`No encontré a «${linea(buscar, 80)}» en tus contactos.`);
      if (lista.length > 1) throw new ErrorArgs(`Encontré ${lista.length} contactos así (${lista.map((x) => linea(x.names?.[0]?.displayName, 40)).join(", ")}). Dime el correo o el teléfono para saber cuál.`);
      const c = lista[0];
      const cambia: string[] = [];
      const cuerpo: Record<string, unknown> = { etag: c.etag };
      if (nombre) {
        cuerpo.names = [{ unstructuredName: nombre }];
        cambia.push("names");
      }
      if (telefono) {
        cuerpo.phoneNumbers = [...(c.phoneNumbers ?? []), { value: telefono }];
        cambia.push("phoneNumbers");
      }
      if (correo) {
        cuerpo.emailAddresses = [...(c.emailAddresses ?? []), { value: correo }];
        cambia.push("emailAddresses");
      }
      if (notas) {
        cuerpo.biographies = [{ value: notas, contentType: "TEXT_PLAIN" }];
        cambia.push("biographies");
      }
      await pedirJson(`${PEOPLE}/${c.resourceName}:updateContact?updatePersonFields=${cambia.join(",")}`, { ...p, metodo: "PATCH", cuerpo });
      return `Listo: actualicé a «${linea(nombre || c.names?.[0]?.displayName, 120)}» en tus Contactos de Google.`;
    } catch (e) {
      sinPermiso(e, "google_contacts", "actualizar tus contactos");
    }
  },
};

/* ---------------- Perfil de Negocio: contestar reseñas ---------------- */

type ResenaG = { name?: string; reviewer?: { displayName?: string }; comment?: string; reviewReply?: { comment?: string } };

const responderResena: Herramienta = {
  nombre: "google_business_responder_resena",
  descripcion:
    "CONTESTA una reseña de Google del negocio (la respuesta es pública). Usa su «resena_id» (sale en google_business_resenas) para contestar justo esa; sin id, se busca por el nombre exacto de quien la escribió entre las recientes y tiene que salir una sola. Si ya tiene respuesta, la reemplaza.",
  app: "google_business",
  agentes: ["victor"],
  esquema: {
    type: "object",
    properties: {
      autor: { type: "string", description: "Nombre de quien escribió la reseña (como sale en Google)." },
      resena_id: { type: "string", description: "El id de la reseña (de google_business_resenas). Con él se contesta justo esa." },
      negocio: { type: "string", description: "Parte del nombre del negocio, si tiene varios (opcional)." },
      texto: { type: "string", description: "La respuesta, lista para publicarse." },
    },
    required: ["autor", "texto"],
    additionalProperties: false,
  },
  hace: {
    categoria: "seguimiento",
    textoQueSale: (args) => (typeof args.texto === "string" ? args.texto : ""),
    resumen: (args) => `Contestar en Google la reseña de ${linea(argTexto(args, "autor", { requerido: true, max: 120 }), 60)}: «${linea(argTexto(args, "texto", { requerido: true, max: 4000 }), 160)}»`,
  },
  async ejecutar(args, ctx) {
    const autor = argTexto(args, "autor", { requerido: true, max: 120 }).toLowerCase();
    const id = argTexto(args, "resena_id", { max: 200 });
    if (id && !/^[A-Za-z0-9_-]{1,200}$/.test(id)) throw new ErrorArgs("Ese id de reseña no es válido. Búscalo con google_business_resenas.");
    const negocio = argTexto(args, "negocio", { max: 120 }).toLowerCase();
    const texto = argTexto(args, "texto", { requerido: true, max: 4000 });
    const p = await pedido(ctx);
    const cuentas = await pedirJson<{ accounts?: { name?: string }[] }>("https://mybusinessaccountmanagement.googleapis.com/v1/accounts", p);
    const cuenta = cuentas.accounts?.[0]?.name;
    if (!cuenta || !/^accounts\/\d+$/.test(cuenta)) throw new ErrorArgs("La cuenta de Google no tiene negocios en Perfil de Negocio.");
    const locs = await pedirJson<{ locations?: { name?: string; title?: string }[] }>(`https://mybusinessbusinessinformation.googleapis.com/v1/${cuenta}/locations?readMask=name,title&pageSize=10`, p);
    const lugares = (locs.locations ?? []).filter((x) => /^locations\/\d+$/.test(x.name ?? "") && (!negocio || (x.title ?? "").toLowerCase().includes(negocio)));
    const encontradas: ResenaG[] = [];
    if (id) {
      // Justo esa reseña (por su id), en el negocio donde esté
      for (const l of lugares) {
        try {
          encontradas.push(await pedirJson<ResenaG>(`https://mybusiness.googleapis.com/v4/${cuenta}/${l.name}/reviews/${id}`, p));
          break;
        } catch (e) {
          if (!(e instanceof ErrorApi && e.status === 404)) throw e;
        }
      }
      if (!encontradas.length) throw new ErrorArgs("No encontré esa reseña en tus negocios de Google.");
      // Que sea de quien dice el resumen que aprobaste (o que ves): si no, no se contesta
      if (!(encontradas[0].reviewer?.displayName ?? "").toLowerCase().includes(autor)) throw new ErrorArgs(`Esa reseña no es de «${linea(autor, 60)}», es de «${linea(encontradas[0].reviewer?.displayName, 60)}».`);
    } else {
      for (const l of lugares) {
        const r = await pedirJson<{ reviews?: ResenaG[] }>(`https://mybusiness.googleapis.com/v4/${cuenta}/${l.name}/reviews?pageSize=50&orderBy=${encodeURIComponent("updateTime desc")}`, p);
        encontradas.push(...(r.reviews ?? []).filter((x) => (x.reviewer?.displayName ?? "").toLowerCase().includes(autor)));
      }
      // Si hay varias, cuenta solo la de nombre exacto
      const exactas = encontradas.filter((x) => (x.reviewer?.displayName ?? "").trim().toLowerCase() === autor.trim());
      if (encontradas.length > 1 && exactas.length === 1) encontradas.splice(0, encontradas.length, exactas[0]);
    }
    if (!encontradas.length) throw new ErrorArgs(`No encontré una reseña reciente de «${linea(autor, 60)}».`);
    if (encontradas.length > 1) throw new ErrorArgs(`Encontré ${encontradas.length} reseñas de «${linea(autor, 60)}». Usa su id (sale en google_business_resenas) para contestar justo esa.`);
    const nombre = encontradas[0].name ?? "";
    if (!/^accounts\/\d+\/locations\/\d+\/reviews\/[A-Za-z0-9_-]{1,200}$/.test(nombre)) throw new ErrorArgs("Google no regresó bien esa reseña.");
    await pedirJson(`https://mybusiness.googleapis.com/v4/${nombre}/reply`, { ...p, metodo: "PUT", cuerpo: { comment: texto } });
    return `Listo: contesté la reseña de ${linea(encontradas[0].reviewer?.displayName, 80)} en Google.`;
  },
};

/* ---------------- Google Forms: crear formularios ---------------- */

const TIPOS_PREGUNTA = ["texto", "parrafo", "opcion", "casillas", "lista"] as const;
type PreguntaForm = { titulo: string; tipo: (typeof TIPOS_PREGUNTA)[number]; opciones: string[]; obligatoria: boolean };

function leerPreguntas(args: Record<string, unknown>): PreguntaForm[] {
  const v = args.preguntas;
  if (!Array.isArray(v) || !v.length) throw new ErrorArgs("Faltan las preguntas del formulario.");
  if (v.length > 40) throw new ErrorArgs("Máximo 40 preguntas.");
  return v.map((x, i) => {
    const q = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const titulo = argTexto(q, "titulo", { requerido: true, max: 300 });
    const tipo = (argTexto(q, "tipo", { max: 20 }) || "texto") as PreguntaForm["tipo"];
    if (!TIPOS_PREGUNTA.includes(tipo)) throw new ErrorArgs(`La pregunta ${i + 1} tiene un tipo que no conozco («${linea(tipo, 20)}»).`);
    const opciones = argLista(q, "opciones", { max: 30, maxLargo: 200 });
    if (["opcion", "casillas", "lista"].includes(tipo) && opciones.length < 2) throw new ErrorArgs(`La pregunta ${i + 1} necesita al menos 2 opciones.`);
    return { titulo, tipo, opciones, obligatoria: q.obligatoria === true };
  });
}

const formsCrear: Herramienta = {
  nombre: "google_forms_crear",
  descripcion: "CREA un formulario de Google Forms (encuestas de satisfacción, registro de clientes, citas) con sus preguntas. Regresa el link para responderlo.",
  app: "google_forms",
  agentes: ["iris", "victor"],
  esquema: {
    type: "object",
    properties: {
      titulo: { type: "string" },
      descripcion: { type: "string" },
      preguntas: {
        type: "array",
        items: {
          type: "object",
          properties: {
            titulo: { type: "string" },
            tipo: { type: "string", enum: [...TIPOS_PREGUNTA], description: "texto (corto), parrafo, opcion (una), casillas (varias) o lista (desplegable)." },
            opciones: { type: "array", items: { type: "string" } },
            obligatoria: { type: "boolean" },
          },
          required: ["titulo"],
        },
      },
    },
    required: ["titulo", "preguntas"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen: (args) => `Crear el formulario «${linea(argTexto(args, "titulo", { requerido: true, max: 200 }), 80)}» con ${leerPreguntas(args).length} preguntas en tu Google Forms`,
  },
  async ejecutar(args, ctx) {
    const titulo = argTexto(args, "titulo", { requerido: true, max: 200 });
    const descripcion = argTexto(args, "descripcion", { max: 2000 });
    const preguntas = leerPreguntas(args);
    try {
      await exigirEscritura(ctx, "google_forms", "crear formularios");
      const p = await pedido(ctx);
      const f = await pedirJson<{ formId?: string; responderUri?: string }>(FORMS, { ...p, metodo: "POST", cuerpo: { info: { title: titulo, documentTitle: titulo } } });
      if (!f.formId || !ID.test(f.formId)) throw new ErrorArgs("Google no regresó el formulario nuevo.");
      const TIPO_OPCION = { opcion: "RADIO", casillas: "CHECKBOX", lista: "DROP_DOWN" } as const;
      const requests: unknown[] = [
        ...(descripcion ? [{ updateFormInfo: { info: { description: descripcion }, updateMask: "description" } }] : []),
        ...preguntas.map((q, index) => ({
          createItem: {
            location: { index },
            item: {
              title: q.titulo,
              questionItem: {
                question: {
                  required: q.obligatoria,
                  ...(q.tipo === "texto" || q.tipo === "parrafo"
                    ? { textQuestion: { paragraph: q.tipo === "parrafo" } }
                    : { choiceQuestion: { type: TIPO_OPCION[q.tipo], options: q.opciones.map((value) => ({ value })) } }),
                },
              },
            },
          },
        })),
      ];
      await pedirJson(`${FORMS}/${f.formId}:batchUpdate`, { ...p, metodo: "POST", cuerpo: { requests } });
      // Los que crea Atendel quedan vigilados: te avisa cuando alguien los llene
      const vigilado = ctx.dueno ? !(await vigilarFormulario(ctx.dueno, f.formId, titulo).catch(() => "error")) : false;
      return `Listo: creé el formulario «${linea(titulo, 120)}» con ${preguntas.length} preguntas.${f.responderUri ? ` Link para responder: ${f.responderUri}` : ""} Para editarlo: https://docs.google.com/forms/d/${f.formId}/edit${vigilado ? " Te aviso cuando alguien lo llene." : ""}`;
    } catch (e) {
      sinPermiso(e, "google_forms", "crear formularios");
    }
  },
};

export const ESCRIBE_GOOGLE: Herramienta[] = [
  sheetsCrear,
  sheetsAgregarFilas,
  sheetsCambiarCeldas,
  sheetsBorrarRango,
  sheetsNuevaPestana,
  driveCrearDocumento,
  driveCrearCarpeta,
  driveMover,
  driveRenombrar,
  drivePapelera,
  contactosCrear,
  contactosEditar,
  responderResena,
  formsCrear,
];
