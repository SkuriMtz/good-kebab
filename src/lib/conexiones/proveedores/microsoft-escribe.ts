import type { ContextoHerramienta, Herramienta, IdApp } from "@/lib/nucleo-tipos";
import { argCorreos, argTexto, ErrorArgs, ErrorPermiso, linea, pedirJson } from "../http";
import { argEncabezados, argFilas, cuantasCeldas, exigirNombre, muestraFilas, type Celda } from "../hojas";
import { ErrorApi } from "../oauth";

/**
 * MICROSOFT: lo que Atendel HACE en Excel, OneDrive y los contactos de Outlook
 * (además del calendario, el correo y To Do, en microsoft-acciones.ts).
 * - Cada herramienta trae `hace`: se hace al momento o espera tu aprobación
 *   según «Qué hace solo» (src/lib/acciones.ts).
 * - Permisos: Files.ReadWrite (Excel y OneDrive) y Contacts.ReadWrite. Quien
 *   conectó antes de que existieran tiene que volver a conectar la app; el
 *   mensaje trae el botón.
 * - Las celdas se limpian antes de escribir (src/lib/conexiones/hojas.ts).
 */

const GRAPH = "https://graph.microsoft.com/v1.0";
const ID_GRAPH = /^[A-Za-z0-9_=+/!.-]{5,400}$/;
const CELDA = /^([A-Za-z]{1,3})(\d{1,7})$/;
const RANGO = /^[A-Za-z]{1,3}\d{1,7}(:[A-Za-z]{1,3}\d{1,7})?$/;
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** Un libro de Excel vacío con una hoja «Datos» (se sube y luego se escribe con la API de Excel). */
const LIBRO_VACIO = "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";

const pedido = async (ctx: ContextoHerramienta) => ({ token: (await ctx.token()).access_token, senal: ctx.senal, proveedor: "microsoft" as const });

function sinPermiso(e: unknown, app: IdApp, que: string): never {
  if (e instanceof ErrorApi && (e.status === 403 || e.status === 401))
    throw new ErrorPermiso(`Microsoft no dio permiso para ${que}. Vuelve a conectar la app para darle ese permiso: [Volver a conectar](/panel?conectar=${app})`, app, que);
  if (e instanceof ErrorApi && e.status === 404) throw new ErrorArgs("No encontré ese archivo o carpeta en tu OneDrive. Búscalo primero con onedrive_buscar.");
  throw e;
}

const idArchivo = (args: Record<string, unknown>, nombre = "id") => argTexto(args, nombre, { requerido: true, max: 400, patron: ID_GRAPH });

/** Una ruta de carpeta de OneDrive («Facturas/2026»), sin «..». */
function argRuta(args: Record<string, unknown>, nombre: string): string {
  const t = argTexto(args, nombre, { max: 300 }).replace(/^\/+|\/+$/g, "");
  if (!t) return "";
  const partes = t.split("/").map((x) => x.trim());
  if (partes.some((x) => !x || x === "." || x === ".." || /[\\:*?"<>|#%\u0000-\u001f]/.test(x))) throw new ErrorArgs(`«${linea(t, 80)}» no parece una carpeta de OneDrive (por ejemplo «Facturas/2026»).`);
  return partes.join("/");
}
const enRuta = (ruta: string) => ruta.split("/").map(encodeURIComponent).join("/");

/** Un nombre de archivo sin caracteres que OneDrive no acepta. */
function argNombre(args: Record<string, unknown>, nombre: string): string {
  const t = argTexto(args, nombre, { requerido: true, max: 150 }).replace(/[\\/:*?"<>|#%]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t === "." || t === "..") throw new ErrorArgs("Ese nombre de archivo no sirve.");
  return t;
}

/** El nombre real del archivo (y si es carpeta), para revisarlo contra lo que se aprobó. */
async function itemDe(ctx: ContextoHerramienta, id: string): Promise<{ name?: string; folder?: unknown }> {
  return pedirJson<{ name?: string; folder?: unknown }>(`${GRAPH}/me/drive/items/${encodeURIComponent(id)}?$select=name,folder`, await pedido(ctx));
}
const NOMBRE_ARCHIVO = { type: "string", description: "El nombre del archivo, tal como sale en onedrive_buscar (se revisa antes de tocarlo)." };
const dichoNombre = (args: Record<string, unknown>) => argTexto(args, "nombre_archivo", { requerido: true, max: 150 });
async function revisarNombre(ctx: ContextoHerramienta, id: string, args: Record<string, unknown>) {
  exigirNombre((await itemDe(ctx, id)).name, dichoNombre(args));
}

/* ---------------- Excel ---------------- */

const letra = (n: number) => {
  let s = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
};
const numero = (l: string) => l.toUpperCase().split("").reduce((n, c) => n * 26 + (c.charCodeAt(0) - 64), 0);

/** El rango que ocupan esos valores empezando en una celda («B2» + 3×2 → «B2:C4»). */
export function rangoDesde(celda: string, filas: Celda[][]): string {
  const m = celda.match(CELDA);
  if (!m) throw new ErrorArgs(`«${linea(celda, 20)}» no parece una celda (por ejemplo «B2»).`);
  const ancho = Math.max(1, ...filas.map((f) => f.length));
  const col = numero(m[1]);
  const fila = Number(m[2]);
  return `${letra(col)}${fila}:${letra(col + ancho - 1)}${fila + filas.length - 1}`;
}
/** Graph quiere todas las filas del mismo ancho. */
const parejas = (filas: Celda[][]): Celda[][] => {
  const ancho = Math.max(1, ...filas.map((f) => f.length));
  return filas.map((f) => [...f, ...Array<Celda>(ancho - f.length).fill("")]);
};
const hojaUrl = (id: string, hoja: string) => `${GRAPH}/me/drive/items/${encodeURIComponent(id)}/workbook/worksheets/${encodeURIComponent(hoja.replace(/'/g, "''"))}`;

async function hojaDe(ctx: ContextoHerramienta, id: string, pedida: string): Promise<string> {
  const d = await pedirJson<{ value?: { name?: string }[] }>(`${GRAPH}/me/drive/items/${encodeURIComponent(id)}/workbook/worksheets?$select=name`, await pedido(ctx));
  const nombres = (d.value ?? []).map((x) => x.name ?? "").filter(Boolean);
  if (!pedida) return nombres[0] ?? "Hoja1";
  if (!nombres.includes(pedida)) throw new ErrorArgs(`El libro no tiene la hoja «${linea(pedida, 60)}». Tiene: ${nombres.map((x) => linea(x, 40)).join(", ")}.`);
  return pedida;
}

async function escribirRango(ctx: ContextoHerramienta, id: string, hoja: string, desde: string, filas: Celda[][]) {
  const valores = parejas(filas);
  await pedirJson(`${hojaUrl(id, hoja)}/range(address='${rangoDesde(desde, valores)}')`, { ...(await pedido(ctx)), metodo: "PATCH", cuerpo: { values: valores } });
}

const excelCrear: Herramienta = {
  nombre: "excel_crear_libro",
  descripcion: "CREA un archivo de Excel nuevo en el OneDrive del dueño, con encabezados y filas si se los das (reportes, listas, inventarios). Opcional: la carpeta («Reportes/2026»). Regresa el link.",
  app: "excel",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: {
      nombre: { type: "string", description: "Nombre del archivo (sin .xlsx)." },
      carpeta: { type: "string", description: "Carpeta de OneDrive, por ejemplo «Reportes/2026» (opcional; si no existe, OneDrive la crea)." },
      encabezados: { type: "array", items: { type: "string" } },
      filas: { type: "array", items: { type: "array", items: {} }, description: "Filas de datos: cada una, una lista de celdas. Máximo 500." },
    },
    required: ["nombre"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen(args) {
      const filas = argFilas(args, "filas");
      return `Crear el Excel «${linea(argNombre(args, "nombre"), 80)}» en tu OneDrive${filas.length ? ` con ${filas.length} filas` : ""}`;
    },
  },
  async ejecutar(args, ctx) {
    const nombre = argNombre(args, "nombre").replace(/\.xlsx$/i, "");
    const carpeta = argRuta(args, "carpeta");
    const encabezados = argEncabezados(args);
    const filas = argFilas(args, "filas");
    try {
      const p = await pedido(ctx);
      const ruta = enRuta(carpeta ? `${carpeta}/${nombre}.xlsx` : `${nombre}.xlsx`);
      const res = await fetch(`${GRAPH}/me/drive/root:/${ruta}:/content?@microsoft.graph.conflictBehavior=rename`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${p.token}`, "Content-Type": XLSX },
        body: Buffer.from(LIBRO_VACIO, "base64"),
        cache: "no-store",
        signal: p.senal,
      });
      if (!res.ok) throw new ErrorApi(res.status, "microsoft", `OneDrive respondió ${res.status}`);
      const item = (await res.json()) as { id?: string; name?: string; webUrl?: string };
      if (!item.id || !ID_GRAPH.test(item.id)) throw new ErrorArgs("OneDrive no regresó el archivo nuevo.");
      const valores: Celda[][] = [...(encabezados.length ? [encabezados] : []), ...filas];
      if (valores.length) await escribirRango(ctx, item.id, "Datos", "A1", valores);
      return `Listo: creé «${linea(item.name ?? `${nombre}.xlsx`, 120)}»${valores.length ? ` con ${valores.length} filas` : ""}.${item.webUrl ? ` Link: ${item.webUrl}` : ""} (id ${item.id})`;
    } catch (e) {
      sinPermiso(e, "excel", "crear archivos de Excel");
    }
  },
};

const excelAgregarFilas: Herramienta = {
  nombre: "excel_agregar_filas",
  descripcion: "AGREGA filas debajo de lo que ya hay en una hoja de un Excel de OneDrive (id del archivo, de onedrive_buscar). No borra nada.",
  app: "excel",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { nombre_archivo: NOMBRE_ARCHIVO,
      id: { type: "string", description: "El id del archivo de Excel." },
      hoja: { type: "string", description: "Nombre de la hoja (por omisión, la primera)." },
      filas: { type: "array", items: { type: "array", items: {} }, description: "Las filas a agregar. Máximo 500." },
    },
    required: ["id", "nombre_archivo", "filas"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen(args) {
      const filas = argFilas(args, "filas", { requerido: true });
      return `Agregar ${filas.length === 1 ? "1 fila" : `${filas.length} filas`} a tu Excel «${linea(dichoNombre(args), 80)}»: ${muestraFilas(filas)}`;
    },
  },
  async ejecutar(args, ctx) {
    const id = idArchivo(args);
    const filas = argFilas(args, "filas", { requerido: true });
    try {
      await revisarNombre(ctx, id, args);
      const hoja = await hojaDe(ctx, id, argTexto(args, "hoja", { max: 100 }));
      const usado = await pedirJson<{ address?: string; values?: unknown[][] }>(`${hojaUrl(id, hoja)}/usedRange(valuesOnly=true)?$select=address,values`, await pedido(ctx));
      const vacio = !(usado.values ?? []).some((f) => f.some((c) => c !== "" && c !== null));
      const ultima = Number(usado.address?.match(/(\d+)$/)?.[1] ?? "0");
      const desde = `A${vacio ? 1 : ultima + 1}`;
      await escribirRango(ctx, id, hoja, desde, filas);
      return `Listo: agregué ${filas.length === 1 ? "1 fila" : `${filas.length} filas`} a la hoja «${linea(hoja, 60)}» (desde la fila ${desde.slice(1)}).`;
    } catch (e) {
      sinPermiso(e, "excel", "escribir en tus archivos de Excel");
    }
  },
};

const excelCambiarCeldas: Herramienta = {
  nombre: "excel_cambiar_celdas",
  descripcion: "CAMBIA celdas de una hoja de un Excel de OneDrive: escribe los valores empezando en una celda (por ejemplo «B2») y encima de lo que haya.",
  app: "excel",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { nombre_archivo: NOMBRE_ARCHIVO,
      id: { type: "string", description: "El id del archivo de Excel." },
      hoja: { type: "string", description: "Nombre de la hoja (por omisión, la primera)." },
      desde: { type: "string", description: "La celda donde empieza, por ejemplo «B2»." },
      valores: { type: "array", items: { type: "array", items: {} }, description: "Los valores, fila por fila." },
    },
    required: ["id", "nombre_archivo", "desde", "valores"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen(args) {
      const v = argFilas(args, "valores", { requerido: true, maxFilas: 1000 });
      return `Cambiar ${cuantasCeldas(v) === 1 ? "1 celda" : `${cuantasCeldas(v)} celdas`} de tu Excel «${linea(dichoNombre(args), 80)}» desde ${argTexto(args, "desde", { requerido: true, max: 12, patron: CELDA })}: ${muestraFilas(v)}`;
    },
  },
  async ejecutar(args, ctx) {
    const id = idArchivo(args);
    const desde = argTexto(args, "desde", { requerido: true, max: 12, patron: CELDA }).toUpperCase();
    const v = argFilas(args, "valores", { requerido: true, maxFilas: 1000 });
    try {
      await revisarNombre(ctx, id, args);
      const hoja = await hojaDe(ctx, id, argTexto(args, "hoja", { max: 100 }));
      await escribirRango(ctx, id, hoja, desde, v);
      return `Listo: cambié ${cuantasCeldas(v)} celdas de la hoja «${linea(hoja, 60)}» (${rangoDesde(desde, parejas(v))}).`;
    } catch (e) {
      sinPermiso(e, "excel", "escribir en tus archivos de Excel");
    }
  },
};

const excelBorrarRango: Herramienta = {
  nombre: "excel_borrar_rango",
  descripcion: "BORRA el contenido de un rango de una hoja de un Excel de OneDrive (por ejemplo «A10:F20»); no borra la hoja.",
  app: "excel",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { nombre_archivo: NOMBRE_ARCHIVO, id: { type: "string" }, hoja: { type: "string" }, rango: { type: "string", description: "Por ejemplo «A10:F20»." } },
    required: ["id", "nombre_archivo", "rango"],
    additionalProperties: false,
  },
  hace: { categoria: "nuevo", resumen: (args) => `Borrar lo que hay en ${argTexto(args, "rango", { requerido: true, max: 20, patron: RANGO })} de tu Excel «${linea(dichoNombre(args), 80)}»` },
  async ejecutar(args, ctx) {
    const id = idArchivo(args);
    const rango = argTexto(args, "rango", { requerido: true, max: 20, patron: RANGO }).toUpperCase();
    try {
      await revisarNombre(ctx, id, args);
      const hoja = await hojaDe(ctx, id, argTexto(args, "hoja", { max: 100 }));
      await pedirJson(`${hojaUrl(id, hoja)}/range(address='${rango}')/clear`, { ...(await pedido(ctx)), metodo: "POST", cuerpo: { applyTo: "Contents" } });
      return `Listo: dejé vacío ${rango} de la hoja «${linea(hoja, 60)}».`;
    } catch (e) {
      sinPermiso(e, "excel", "escribir en tus archivos de Excel");
    }
  },
};

const excelNuevaHoja: Herramienta = {
  nombre: "excel_nueva_hoja",
  descripcion: "AGREGA una hoja nueva a un Excel de OneDrive (por ejemplo, una por mes), con encabezados si se los das.",
  app: "excel",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { nombre_archivo: NOMBRE_ARCHIVO, id: { type: "string" }, hoja: { type: "string", description: "Nombre de la hoja nueva." }, encabezados: { type: "array", items: { type: "string" } } },
    required: ["id", "nombre_archivo", "hoja"],
    additionalProperties: false,
  },
  hace: { categoria: "apps", resumen: (args) => `Agregar la hoja «${linea(argTexto(args, "hoja", { requerido: true, max: 31 }), 40)}» a tu Excel «${linea(dichoNombre(args), 80)}»` },
  async ejecutar(args, ctx) {
    const id = idArchivo(args);
    const hoja = argTexto(args, "hoja", { requerido: true, max: 31 }).replace(/[\\/?*[\]:]/g, " ").trim();
    const encabezados = argEncabezados(args);
    try {
      await revisarNombre(ctx, id, args);
      await pedirJson(`${GRAPH}/me/drive/items/${encodeURIComponent(id)}/workbook/worksheets/add`, { ...(await pedido(ctx)), metodo: "POST", cuerpo: { name: hoja } });
      if (encabezados.length) await escribirRango(ctx, id, hoja, "A1", [encabezados]);
      return `Listo: agregué la hoja «${linea(hoja, 60)}».`;
    } catch (e) {
      sinPermiso(e, "excel", "escribir en tus archivos de Excel");
    }
  },
};

/* ---------------- OneDrive ---------------- */

async function idCarpeta(ctx: ContextoHerramienta, ruta: string): Promise<string> {
  const c = await pedirJson<{ id?: string; folder?: unknown }>(`${GRAPH}/me/drive/root:/${enRuta(ruta)}?$select=id,folder`, await pedido(ctx));
  if (!c.id || !c.folder || !ID_GRAPH.test(c.id)) throw new ErrorArgs(`«${linea(ruta, 80)}» no es una carpeta de tu OneDrive.`);
  return c.id;
}

const onedriveCrearCarpeta: Herramienta = {
  nombre: "onedrive_crear_carpeta",
  descripcion: "CREA una carpeta en el OneDrive del dueño (opcional, dentro de otra: «Clientes/2026»).",
  app: "onedrive",
  agentes: ["iris"],
  esquema: { type: "object", properties: { nombre: { type: "string" }, dentro_de: { type: "string", description: "Ruta de la carpeta donde va (opcional)." } }, required: ["nombre"], additionalProperties: false },
  hace: { categoria: "apps", resumen: (args) => `Crear la carpeta «${linea(argNombre(args, "nombre"), 80)}» en tu OneDrive` },
  async ejecutar(args, ctx) {
    const nombre = argNombre(args, "nombre");
    const dentro = argRuta(args, "dentro_de");
    try {
      const c = await pedirJson<{ webUrl?: string }>(`${GRAPH}/me/drive/${dentro ? `root:/${enRuta(dentro)}:` : "root"}/children`, {
        ...(await pedido(ctx)),
        metodo: "POST",
        cuerpo: { name: nombre, folder: {}, "@microsoft.graph.conflictBehavior": "rename" },
      });
      return `Listo: creé la carpeta «${linea(nombre, 120)}»${dentro ? ` en ${linea(dentro, 80)}` : ""}.${c.webUrl ? ` Link: ${c.webUrl}` : ""}`;
    } catch (e) {
      sinPermiso(e, "onedrive", "crear carpetas en tu OneDrive");
    }
  },
};

const onedriveCrearTexto: Herramienta = {
  nombre: "onedrive_crear_archivo_texto",
  descripcion: "CREA un archivo de texto (.txt) en el OneDrive del dueño con el contenido que le des (notas, avisos, listas).",
  app: "onedrive",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { nombre: { type: "string" }, texto: { type: "string" }, carpeta: { type: "string", description: "Ruta de la carpeta (opcional)." } },
    required: ["nombre", "texto"],
    additionalProperties: false,
  },
  hace: { categoria: "apps", resumen: (args) => `Crear el archivo «${linea(argNombre(args, "nombre"), 80)}» en tu OneDrive: «${linea(argTexto(args, "texto", { requerido: true, max: 200_000 }), 140)}»` },
  async ejecutar(args, ctx) {
    const nombre = argNombre(args, "nombre").replace(/\.txt$/i, "");
    const texto = argTexto(args, "texto", { requerido: true, max: 200_000 });
    const carpeta = argRuta(args, "carpeta");
    try {
      const p = await pedido(ctx);
      const res = await fetch(`${GRAPH}/me/drive/root:/${enRuta(carpeta ? `${carpeta}/${nombre}.txt` : `${nombre}.txt`)}:/content?@microsoft.graph.conflictBehavior=rename`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${p.token}`, "Content-Type": "text/plain; charset=utf-8" },
        body: texto,
        cache: "no-store",
        signal: p.senal,
      });
      if (!res.ok) throw new ErrorApi(res.status, "microsoft", `OneDrive respondió ${res.status}`);
      const item = (await res.json()) as { name?: string; webUrl?: string };
      return `Listo: creé «${linea(item.name, 120)}» en tu OneDrive.${item.webUrl ? ` Link: ${item.webUrl}` : ""}`;
    } catch (e) {
      sinPermiso(e, "onedrive", "crear archivos en tu OneDrive");
    }
  },
};

const onedriveMover: Herramienta = {
  nombre: "onedrive_mover",
  descripcion: "MUEVE un archivo de OneDrive (id, de onedrive_buscar) a otra carpeta (ruta, por ejemplo «Facturas/2026»).",
  app: "onedrive",
  agentes: ["iris"],
  esquema: { type: "object", properties: { nombre_archivo: NOMBRE_ARCHIVO, id: { type: "string" }, carpeta: { type: "string", description: "Ruta de la carpeta destino." } }, required: ["id", "nombre_archivo", "carpeta"], additionalProperties: false },
  hace: { categoria: "apps", resumen: (args) => `Mover «${linea(dichoNombre(args), 80)}» de tu OneDrive a «${linea(argRuta(args, "carpeta"), 80)}»` },
  async ejecutar(args, ctx) {
    const id = idArchivo(args);
    const ruta = argRuta(args, "carpeta");
    if (!ruta) throw new ErrorArgs("Dime a qué carpeta lo muevo.");
    try {
      await revisarNombre(ctx, id, args);
      const destino = await idCarpeta(ctx, ruta);
      const i = await pedirJson<{ name?: string }>(`${GRAPH}/me/drive/items/${encodeURIComponent(id)}`, { ...(await pedido(ctx)), metodo: "PATCH", cuerpo: { parentReference: { id: destino } } });
      return `Listo: moví «${linea(i.name, 120)}» a ${linea(ruta, 80)}.`;
    } catch (e) {
      sinPermiso(e, "onedrive", "mover archivos en tu OneDrive");
    }
  },
};

const onedriveRenombrar: Herramienta = {
  nombre: "onedrive_renombrar",
  descripcion: "CAMBIA el nombre de un archivo o carpeta de OneDrive (id, de onedrive_buscar). Conserva la extensión si no la das.",
  app: "onedrive",
  agentes: ["iris"],
  esquema: {
    type: "object",
    properties: { id: { type: "string" }, nombre_actual: { type: "string", description: "Cómo se llama ahora (se revisa antes)." }, nombre: { type: "string" } },
    required: ["id", "nombre_actual", "nombre"],
    additionalProperties: false,
  },
  hace: {
    categoria: "apps",
    resumen: (args) => `Cambiarle el nombre a «${linea(argTexto(args, "nombre_actual", { requerido: true, max: 150 }), 80)}» en tu OneDrive por «${linea(argNombre(args, "nombre"), 80)}»`,
  },
  async ejecutar(args, ctx) {
    const id = idArchivo(args);
    let nombre = argNombre(args, "nombre");
    try {
      const p = await pedido(ctx);
      const antes = await pedirJson<{ name?: string }>(`${GRAPH}/me/drive/items/${encodeURIComponent(id)}?$select=name`, p);
      exigirNombre(antes.name, argTexto(args, "nombre_actual", { requerido: true, max: 150 }));
      const ext = antes.name?.match(/\.[A-Za-z0-9]{1,8}$/)?.[0];
      if (ext && !/\.[A-Za-z0-9]{1,8}$/.test(nombre)) nombre += ext;
      await pedirJson(`${GRAPH}/me/drive/items/${encodeURIComponent(id)}`, { ...p, metodo: "PATCH", cuerpo: { name: nombre } });
      return `Listo: «${linea(antes.name, 80)}» ahora se llama «${linea(nombre, 120)}».`;
    } catch (e) {
      sinPermiso(e, "onedrive", "cambiar nombres en tu OneDrive");
    }
  },
};

const onedrivePapelera: Herramienta = {
  nombre: "onedrive_mandar_a_papelera",
  descripcion: "MANDA A LA PAPELERA de OneDrive un archivo (id y nombre, de onedrive_buscar; no carpetas). Se puede recuperar desde la papelera.",
  app: "onedrive",
  agentes: ["iris"],
  esquema: { type: "object", properties: { nombre_archivo: NOMBRE_ARCHIVO, id: { type: "string" } }, required: ["id", "nombre_archivo"], additionalProperties: false },
  hace: { categoria: "nuevo", resumen: (args) => `Mandar «${linea(dichoNombre(args), 80)}» de tu OneDrive a la papelera (se puede recuperar)` },
  async ejecutar(args, ctx) {
    const id = idArchivo(args);
    try {
      const p = await pedido(ctx);
      const i = await itemDe(ctx, id);
      if (i.folder) throw new ErrorArgs("Por seguridad solo mando archivos a la papelera, no carpetas completas.");
      exigirNombre(i.name, dichoNombre(args));
      await pedirJson(`${GRAPH}/me/drive/items/${encodeURIComponent(id)}`, { ...p, metodo: "DELETE" });
      return `Listo: mandé «${linea(i.name, 120)}» a la papelera de OneDrive.`;
    } catch (e) {
      sinPermiso(e, "onedrive", "borrar archivos de tu OneDrive");
    }
  },
};

/* ---------------- Contactos de Outlook ---------------- */

type ContactoM = { id?: string; displayName?: string; emailAddresses?: { address?: string; name?: string }[]; mobilePhone?: string | null; businessPhones?: string[]; personalNotes?: string };
const TELEFONO = /^[+\d][\d\s().-]{5,24}$/;
function argTelefono(args: Record<string, unknown>, nombre: string): string {
  const t = argTexto(args, nombre, { max: 30 });
  if (t && !TELEFONO.test(t)) throw new ErrorArgs(`«${t}» no parece un teléfono.`);
  return t;
}

const contactosCrear: Herramienta = {
  nombre: "outlook_contactos_crear",
  descripcion: "GUARDA un contacto nuevo en los contactos de Outlook del dueño (nombre, teléfono, correo y notas).",
  app: "outlook_contacts",
  agentes: ["victor", "lola"],
  esquema: {
    type: "object",
    properties: { nombre: { type: "string" }, telefono: { type: "string" }, correo: { type: "string" }, notas: { type: "string" } },
    required: ["nombre"],
    additionalProperties: false,
  },
  hace: { categoria: "apps", resumen: (args) => `Guardar a «${linea(argTexto(args, "nombre", { requerido: true, max: 120 }), 80)}» en tus contactos de Outlook` },
  async ejecutar(args, ctx) {
    const nombre = argTexto(args, "nombre", { requerido: true, max: 120 });
    const telefono = argTelefono(args, "telefono");
    const correo = args.correo ? argCorreos({ c: [args.correo] }, "c")[0] : "";
    const notas = argTexto(args, "notas", { max: 1000 });
    try {
      await pedirJson(`${GRAPH}/me/contacts`, {
        ...(await pedido(ctx)),
        metodo: "POST",
        cuerpo: {
          displayName: nombre,
          givenName: nombre,
          ...(telefono ? { mobilePhone: telefono } : {}),
          ...(correo ? { emailAddresses: [{ address: correo, name: nombre }] } : {}),
          ...(notas ? { personalNotes: notas } : {}),
        },
      });
      return `Listo: guardé a «${linea(nombre, 120)}» en tus contactos de Outlook.`;
    } catch (e) {
      sinPermiso(e, "outlook_contacts", "guardar tus contactos");
    }
  },
};

const contactosEditar: Herramienta = {
  nombre: "outlook_contactos_editar",
  descripcion: "ACTUALIZA un contacto de Outlook: lo busca por nombre, correo o teléfono (tiene que salir uno solo) y le cambia el nombre, el teléfono, las notas, o le agrega un correo.",
  app: "outlook_contacts",
  agentes: ["victor", "lola"],
  esquema: {
    type: "object",
    properties: { buscar: { type: "string" }, nombre: { type: "string" }, telefono: { type: "string" }, agregar_correo: { type: "string" }, notas: { type: "string" } },
    required: ["buscar"],
    additionalProperties: false,
  },
  hace: { categoria: "apps", resumen: (args) => `Actualizar el contacto «${linea(argTexto(args, "buscar", { requerido: true, max: 120 }), 80)}» en tus contactos de Outlook` },
  async ejecutar(args, ctx) {
    const buscar = argTexto(args, "buscar", { requerido: true, max: 120 }).toLowerCase();
    const nombre = argTexto(args, "nombre", { max: 120 });
    const telefono = argTelefono(args, "telefono");
    const correo = args.agregar_correo ? argCorreos({ c: [args.agregar_correo] }, "c")[0] : "";
    const notas = argTexto(args, "notas", { max: 1000 });
    if (!nombre && !telefono && !correo && !notas) throw new ErrorArgs("Dime qué le cambio al contacto (nombre, teléfono, correo o notas).");
    try {
      const p = await pedido(ctx);
      const d = await pedirJson<{ value?: ContactoM[] }>(`${GRAPH}/me/contacts?$top=500&$select=id,displayName,emailAddresses,mobilePhone,businessPhones`, p);
      const lista = (d.value ?? []).filter(
        (c) =>
          c.id &&
          ID_GRAPH.test(c.id) &&
          [c.displayName, c.mobilePhone, ...(c.businessPhones ?? []), ...(c.emailAddresses ?? []).map((e) => e.address)].some((x) => (x ?? "").toLowerCase().includes(buscar)),
      );
      if (!lista.length) throw new ErrorArgs(`No encontré a «${linea(buscar, 80)}» en tus contactos de Outlook.`);
      if (lista.length > 1) throw new ErrorArgs(`Encontré ${lista.length} contactos así (${lista.slice(0, 5).map((x) => linea(x.displayName, 40)).join(", ")}). Dime el correo o el teléfono.`);
      const c = lista[0];
      await pedirJson(`${GRAPH}/me/contacts/${encodeURIComponent(c.id!)}`, {
        ...p,
        metodo: "PATCH",
        cuerpo: {
          ...(nombre ? { displayName: nombre, givenName: nombre } : {}),
          ...(telefono ? { mobilePhone: telefono } : {}),
          ...(correo ? { emailAddresses: [...(c.emailAddresses ?? []), { address: correo }].slice(0, 3) } : {}),
          ...(notas ? { personalNotes: notas } : {}),
        },
      });
      return `Listo: actualicé a «${linea(nombre || c.displayName, 120)}» en tus contactos de Outlook.`;
    } catch (e) {
      sinPermiso(e, "outlook_contacts", "actualizar tus contactos");
    }
  },
};

export const ESCRIBE_MICROSOFT: Herramienta[] = [
  excelCrear,
  excelAgregarFilas,
  excelCambiarCeldas,
  excelBorrarRango,
  excelNuevaHoja,
  onedriveCrearCarpeta,
  onedriveCrearTexto,
  onedriveMover,
  onedriveRenombrar,
  onedrivePapelera,
  contactosCrear,
  contactosEditar,
];
