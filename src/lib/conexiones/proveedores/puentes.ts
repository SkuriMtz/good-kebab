import { createHash } from "crypto";
import type { Adaptador, Tokens } from "@/lib/nucleo-tipos";
import { pasarLimite } from "@/lib/seguridad";
import { puenteAvisos } from "@/lib/puentes-entrada";
import { ErrorProveedor, esquema, herramienta } from "./_comun-1";

/**
 * PUENTES: Zapier, Make, n8n (y Pipedream, IFTTT o Activepieces). Con UNA conexión, Atendel
 * trabaja con las miles de apps que esos servicios conectan: la persona crea un escenario que
 * empieza con «Webhook» y pega su dirección aquí (se guarda cifrada, como una llave). Atendel le
 * manda {accion, datos} y el escenario decide qué hacer en sus apps.
 *
 * Seguridad:
 * - Solo direcciones https de esos servicios (lista de dominios): nunca una dirección interna
 *   ni cualquier sitio (contra SSRF). Sin seguir redirecciones.
 * - Mandar algo es una acción («Crear y cambiar cosas en tus apps»): pasa por la regla de
 *   src/lib/acciones.ts. Lo que contesta el escenario no se le pasa a la IA (solo si salió).
 * - Tope de envíos por hora por cuenta.
 */

const NOMBRE = "Zapier, Make o n8n";

const SERVICIOS: { nombre: string; host: RegExp }[] = [
  { nombre: "Zapier", host: /^hooks\.zapier\.com$/ },
  { nombre: "Make", host: /^hook\.[a-z0-9-]{2,20}\.make\.com$/ },
  { nombre: "n8n", host: /^[a-z0-9-]{1,63}\.app\.n8n\.cloud$/ },
  { nombre: "Pipedream", host: /^[a-z0-9]{8,40}\.m\.pipedream\.net$/ },
  { nombre: "IFTTT", host: /^maker\.ifttt\.com$/ },
  { nombre: "Activepieces", host: /^cloud\.activepieces\.com$/ },
];

/** La dirección del webhook, si es de uno de esos servicios (https, sin usuario ni puerto raro). */
export function direccionPuente(v: unknown): URL | null {
  if (typeof v !== "string" || v.length > 500) return null;
  let u: URL;
  try {
    u = new URL(v.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
  const host = u.hostname.toLowerCase();
  return SERVICIOS.some((s) => s.host.test(host)) ? u : null;
}

export const servicioDe = (u: URL) => SERVICIOS.find((s) => s.host.test(u.hostname.toLowerCase()))?.nombre ?? NOMBRE;

/** Los datos que van al escenario: solo texto, números o sí/no; máximo 30 y cortos. */
export function datosPuente(v: unknown): Record<string, string | number | boolean> {
  const r: Record<string, string | number | boolean> = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return r;
  for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 30)) {
    const clave = k.replace(/[^\p{L}\p{N}_ -]/gu, "").trim().slice(0, 40);
    if (!clave) continue;
    if (typeof x === "string") r[clave] = x.slice(0, 2000);
    else if (typeof x === "number" && Number.isFinite(x)) r[clave] = x;
    else if (typeof x === "boolean") r[clave] = x;
  }
  return r;
}

const accionDe = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 60) : "");

/** Le manda algo al escenario. Regresa el código HTTP (o lanza un error para personas). */
async function mandar(u: URL, cuerpo: Record<string, unknown>, senal?: AbortSignal): Promise<number> {
  let r: Response;
  try {
    r = await fetch(u, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      redirect: "manual",
      cache: "no-store",
      signal: senal ? AbortSignal.any([senal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ErrorProveedor(`Tu escenario de ${servicioDe(u)} no respondió. Revisa que esté encendido e intenta otra vez.`);
  }
  await r.body?.cancel().catch(() => {});
  if (r.status >= 300 && r.status < 400) throw new ErrorProveedor(`Tu escenario de ${servicioDe(u)} quiso mandarme a otra dirección; por seguridad no la sigo. Revisa la dirección del webhook.`);
  if (r.status === 404 || r.status === 410) throw new ErrorProveedor(`${servicioDe(u)} ya no reconoce esa dirección: el escenario se borró o está apagado. Vuelve a pegar la dirección en Tu negocio › Apps.`);
  if (!r.ok) throw new ErrorProveedor(`Tu escenario de ${servicioDe(u)} respondió con un error (${r.status}).`, r.status);
  return r.status;
}

const puenteMandar = herramienta({
  nombre: "puente_mandar",
  descripcion:
    "Le manda una acción al escenario de Zapier, Make o n8n que conectó el dueño, para que haga cosas en CUALQUIERA de sus apps (publicar en redes, agregar una fila, crear una tarjeta, mandar un SMS…). Manda «accion» (qué hacer, en pocas palabras, como la espera su escenario) y «datos» (texto, números o sí/no). El escenario decide qué hacer: úsala cuando el dueño lo pida o cuando no haya una herramienta propia para esa app.",
  app: "automatizaciones",
  agentes: ["lola", "clara", "victor", "iris"],
  proveedor: NOMBRE,
  esquema: esquema(
    {
      accion: { type: "string", description: "Qué hacer, en pocas palabras (p. ej. «publicar en Facebook», «agregar cliente», «crear factura»)." },
      datos: { type: "object", description: "Los datos para esa acción (hasta 30, texto, números o sí/no).", additionalProperties: { type: ["string", "number", "boolean"] } },
    },
    ["accion"],
  ),
  hace: {
    categoria: "apps",
    textoQueSale: (a) => Object.values(datosPuente(a.datos)).filter((x) => typeof x === "string").join("\n"),
    resumen: (a) => {
      const accion = accionDe(a.accion);
      if (!accion) throw new ErrorProveedor("Dime qué acción le mando a tu escenario.");
      const datos = Object.entries(datosPuente(a.datos))
        .map(([k, v]) => `${k}: ${String(v).replace(/\s+/g, " ").slice(0, 60)}`)
        .join(" · ");
      return `Mandarle a tu Zapier, Make o n8n «${accion}»${datos ? ` (${datos})` : ""}`.slice(0, 480);
    },
  },
  async ejecutar(args, ctx) {
    const accion = accionDe(args.accion);
    if (!accion) throw new ErrorProveedor("Dime qué acción le mando a tu escenario.");
    const t = await ctx.token();
    const u = direccionPuente(t.access_token);
    if (!u) throw new ErrorProveedor("La dirección de tu escenario ya no es válida: vuelve a pegarla en Tu negocio › Apps.");
    // El tope va por escenario, con la dirección en huella (la dirección es secreta y no se guarda)
    if (!(await pasarLimite(`puente:${createHash("sha256").update(u.toString()).digest("hex").slice(0, 32)}`, 60, 3600, false))) throw new ErrorProveedor("Ya le mandé muchas cosas a tu escenario en la última hora. Intenta más tarde.");
    await mandar(u, { accion, datos: datosPuente(args.datos), de: "Atendel", enviado_en: new Date().toISOString() }, ctx.senal);
    return `Listo: se lo mandé a tu escenario de ${servicioDe(u)} («${accion}»). Lo que pase después lo hace tu escenario.`;
  },
});

export const adaptador: Adaptador = {
  proveedor: "puentes",
  autenticacion: "llave",
  variables: [],

  async validarLlave(llave): Promise<Tokens> {
    const u = direccionPuente(llave);
    if (!u)
      throw new ErrorProveedor(
        "Pega la dirección del webhook de tu escenario: de Zapier (https://hooks.zapier.com/…), Make (https://hook….make.com/…) o n8n Cloud (https://….app.n8n.cloud/webhook/…).",
      );
    // Una prueba: así tu escenario conoce cómo llegan los datos (Zapier y Make la piden para configurarse)
    await mandar(u, { accion: "prueba", datos: { mensaje: "Hola desde Atendel: así te van a llegar las acciones." }, de: "Atendel", enviado_en: new Date().toISOString() });
    return { access_token: u.toString(), extra: { servicio: servicioDe(u), host: u.hostname } };
  },

  async cuenta(t) {
    return t.extra?.servicio ? `${t.extra.servicio} (${t.extra.host ?? ""})` : NOMBRE;
  },

  herramientas: [puenteMandar, puenteAvisos],
};

/** Con el nombre del proveedor, como lo importa el registro. */
export { adaptador as puentes };
