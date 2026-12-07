import "server-only";
import { ErrorArgs, linea } from "../conexiones/http";
import { herramientaPorNombre } from "../conexiones/registro";
import type { Herramienta } from "../nucleo-tipos";
import { clienteServicio } from "../supabase/servicio";
import { NUMERO } from "../whatsapp/cloud";
import { CALENDARIOS, COBROS } from "./apps";
import { mandarAlCliente } from "./cliente";
import { diaValido, idDe, instanteLocal, limpio, linkDe, nombreLimpio } from "./leer";

/**
 * MOVIMIENTOS QUE ADEMÁS LE AVISAN AL CLIENTE POR WHATSAPP: agendar (o mover o
 * cancelar) en tu calendario y confirmárselo, o crear un link de pago y
 * mandárselo. Son la herramienta de la app (la misma de siempre) + el mensaje
 * al cliente, en una sola acción: así, cuando algo espera tu aprobación, con
 * un clic se hace todo y el resumen dice exactamente qué le va a llegar.
 *
 * - No existen en el chat (no están en el registro de apps): solo las arma el
 *   motor (src/lib/movimientos/motor.ts) y las encuentra /api/acciones/[id]
 *   con `buscarHerramienta`.
 * - Su categoría es la de la herramienta de la app (citas, dinero…) y el
 *   mensaje al cliente pasa por el verificador de Reglas (textoQueSale).
 * - Solo le escribe al número que le escribió al negocio (y en las 24 h de WhatsApp).
 */

export const SUFIJO = "__whatsapp";
/** Lo que dice cuando otro mensaje ya apartó esa misma cita (el motor no avisa nada: ya se hizo). */
export const YA_APARTADA = "Esa cita ya quedó apartada.";
const BASES = new Set<string>([...CALENDARIOS.flatMap((c) => [c.crear, c.mover, c.cancelar]), ...COBROS.map((c) => c.crear)]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Lo que se guarda de la cita para saber de quién es (tabla citas_whatsapp). */
export type CitaArgs =
  | { accion: "crear"; dia: string; hora: string; servicio: string; titulo: string }
  | { accion: "mover"; id: string; dia: string; hora: string }
  | { accion: "cancelar"; id: string };

type Args = { base: Record<string, unknown>; telefono: string; nombre: string; mensaje: string; revisar: string; cita: CitaArgs | null };

function leerArgs(args: Record<string, unknown>): Args {
  const base = args.base;
  if (!base || typeof base !== "object" || Array.isArray(base)) throw new ErrorArgs("Faltan los datos de la acción.");
  const telefono = typeof args.telefono === "string" ? args.telefono : "";
  if (!NUMERO.test(telefono)) throw new ErrorArgs("El número del cliente no es válido.");
  const mensaje = typeof args.mensaje === "string" ? args.mensaje.trim().slice(0, 1000) : "";
  if (!mensaje) throw new ErrorArgs("Falta el mensaje para el cliente.");
  let cita: CitaArgs | null = null;
  const c = args.cita as Record<string, unknown> | null | undefined;
  if (c && typeof c === "object") {
    const dia = String(c.dia ?? "");
    const hora = String(c.hora ?? "");
    const id = String(c.id ?? "");
    if (c.accion === "crear" && diaValido(dia) && HORA.test(hora)) cita = { accion: "crear", dia, hora, servicio: limpio(c.servicio, 80), titulo: limpio(c.titulo, 200) || "Cita" };
    else if (c.accion === "mover" && UUID.test(id) && diaValido(dia) && HORA.test(hora)) cita = { accion: "mover", id, dia, hora };
    else if (c.accion === "cancelar" && UUID.test(id)) cita = { accion: "cancelar", id };
    else throw new ErrorArgs("Los datos de la cita no son válidos.");
  }
  return { base: base as Record<string, unknown>, telefono, nombre: nombreLimpio(args.nombre, 80), mensaje, revisar: limpio(args.revisar, 200), cita };
}

const quien = (a: Pick<Args, "nombre" | "telefono">) => a.nombre || `+${a.telefono}`;

/** La herramienta de la app + el aviso al cliente por WhatsApp. */
export function conWhatsapp(base: Herramienta): Herramienta {
  if (!base.hace || !BASES.has(base.nombre)) throw new Error(`${base.nombre} no se puede combinar con WhatsApp.`);
  const hace = base.hace;
  return {
    nombre: `${base.nombre}${SUFIJO}`,
    descripcion: `${base.descripcion} Y le avisa al cliente por WhatsApp.`,
    app: base.app,
    agentes: base.agentes,
    esquema: { type: "object", properties: {}, additionalProperties: true },
    hace: {
      categoria: hace.categoria,
      categoriaDe: (args) => {
        const b = (args.base ?? {}) as Record<string, unknown>;
        return hace.categoriaDe?.(b) ?? hace.categoria;
      },
      // El mensaje al cliente es una plantilla fija del código que solo sale DESPUÉS de que la app
      // lo hizo («Listo: quedó tu cita…»): al verificador de Reglas va lo que vino de fuera (el
      // servicio o el concepto que pidió), no la plantilla (si no, la frenaría siempre por decir «quedó»)
      textoQueSale: (args) => {
        const a = leerArgs(args);
        return [hace.textoQueSale?.(a.base) ?? "", a.revisar].filter(Boolean).join("\n");
      },
      resumen(args, zona) {
        const a = leerArgs(args);
        const msg = a.mensaje.replace("{link}", "(el link)");
        return `${hace.resumen(a.base, zona)}, y avisarle a ${linea(quien(a), 60)} por WhatsApp: «${linea(msg, 220)}»`;
      },
    },
    async ejecutar(args, ctx) {
      const a = leerArgs(args);
      const dueno = ctx.dueno;
      const admin = clienteServicio();
      if (!dueno || !admin) throw new ErrorArgs("Esto solo se puede hacer desde el servidor de Atendel.");
      const zona = ctx.zona || "America/Mexico_City";
      // La cita que se mueve o cancela tiene que ser de ESE cliente y seguir activa
      if (a.cita && a.cita.accion !== "crear") {
        const { data } = await admin.from("citas_whatsapp").select("id").eq("id", a.cita.id).eq("owner_id", dueno).eq("telefono", a.telefono).eq("estado", "activa").maybeSingle();
        if (!data) throw new ErrorArgs("Esa cita ya no está activa (o no es de ese cliente).");
      }
      // Una cita nueva se APARTA antes de crearla en el calendario (índice único por número, día y hora):
      // si llegan dos mensajes casi juntos pidiendo lo mismo, solo uno la crea y la confirma
      let apartada: string | null = null;
      if (a.cita?.accion === "crear") {
        const inicio = instanteLocal(a.cita.dia, a.cita.hora, zona);
        const { data, error } = await admin
          .from("citas_whatsapp")
          .insert({
            owner_id: dueno,
            telefono: a.telefono,
            nombre: a.nombre || null,
            servicio: a.cita.servicio || null,
            app: base.app,
            titulo: a.cita.titulo,
            dia: a.cita.dia,
            hora: a.cita.hora,
            inicio: (inicio ?? new Date()).toISOString(),
          })
          .select("id")
          .single();
        if (error?.code === "23505") throw new ErrorArgs(`${YA_APARTADA} Ese cliente ya tiene esa cita.`);
        if (error || !data) throw new ErrorArgs("No pude apartar la cita (algo falló al guardarla). Intenta en un momento.");
        apartada = String(data.id);
      }
      let r: string;
      try {
        r = await base.ejecutar(a.base, ctx);
      } catch (e) {
        // No quedó en el calendario: se suelta lo apartado
        if (apartada) await admin.from("citas_whatsapp").delete().eq("id", apartada).eq("owner_id", dueno);
        throw e;
      }

      // Lo que queda registrado de la cita (de quién es), con la hora y el id de la app
      if (a.cita) {
        const ahora = new Date().toISOString();
        if (apartada) {
          // Si la app no dio id, igual queda marcada como creada («sin_id»): una fila con evento_id vacío es una que se cortó a medias
          await admin.from("citas_whatsapp").update({ evento_id: idDe(r) ?? "sin_id", actualizado_en: ahora }).eq("id", apartada).eq("owner_id", dueno);
        } else if (a.cita.accion === "mover") {
          const inicio = instanteLocal(a.cita.dia, a.cita.hora, zona);
          await admin
            .from("citas_whatsapp")
            .update({ dia: a.cita.dia, hora: a.cita.hora, inicio: (inicio ?? new Date()).toISOString(), recordatorio: null, actualizado_en: ahora })
            .eq("id", a.cita.id)
            .eq("owner_id", dueno);
        } else if (a.cita.accion === "cancelar") {
          await admin.from("citas_whatsapp").update({ estado: "cancelada", actualizado_en: ahora }).eq("id", a.cita.id).eq("owner_id", dueno);
        }
      }

      let texto = a.mensaje;
      if (texto.includes("{link}")) {
        const link = linkDe(r);
        if (!link) return `${r} No le mandé nada a ${quien(a)}: la app no regresó el link.`;
        texto = texto.replace("{link}", link);
      }
      const envio = await mandarAlCliente(admin, dueno, { telefono: a.telefono, nombre: a.nombre, texto });
      return envio.ok ? `${r} Le avisé a ${quien(a)} por WhatsApp.` : `${r} Pero no le pude avisar a ${quien(a)} por WhatsApp (${envio.error}). Avísale tú.`;
    },
  };
}

/** Una herramienta por su nombre: las de las apps y las que además avisan por WhatsApp. */
export function buscarHerramienta(nombre: string): Herramienta | null {
  const h = herramientaPorNombre(nombre);
  if (h) return h;
  if (!nombre.endsWith(SUFIJO)) return null;
  const base = herramientaPorNombre(nombre.slice(0, -SUFIJO.length));
  return base && BASES.has(base.nombre) ? conWhatsapp(base) : null;
}
