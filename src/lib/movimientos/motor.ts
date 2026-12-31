import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { guardarPendiente, hacerOEsperarDetalle, type DesenlaceAccion, type OpcionesAcciones } from "../acciones";
import type { IdAutonomia, ModoAutonomia } from "../ajustes";
import { citar } from "../avisos";
import type { Regla } from "../cerebro";
import { ErrorArgs } from "../conexiones/http";
import { APP_POR_ID } from "../conexiones/catalogo";
import { pesos } from "../conexiones/proveedores/_escribe";
import { herramientaPorNombre } from "../conexiones/registro";
import { conexionesVigentes } from "../conexiones/tokens";
import { ErrorIncierto, mensajeError } from "../herramientas/ciclo";
import { corredor } from "../herramientas/preparar";
import type { Herramienta } from "../nucleo-tipos";
import { limpiarCorto, nombreSeguro, notificar, type TipoAviso } from "../notificar";
import { appsActivas, argsCliente, CALENDARIOS, COBROS, elegir, LIBRETAS, LISTAS } from "./apps";
import { guardarClienteEnTodas } from "./clientes";
import { tieneHojas } from "./hojas";
import { hashIp, pasarLimite } from "../seguridad";
import { mandarAlCliente, pedirPlantillaSiFalta } from "./cliente";
import { dentroDeHorario } from "./horario";
import { conWhatsapp, YA_APARTADA, type CitaArgs } from "./herramientas";
import { diaLargo, indicacionPara, textos, type Intencion } from "./leer";

/**
 * EL MOTOR DE LOS MOVIMIENTOS: después de que Aura contesta un WhatsApp, hace
 * en tus apps lo que el cliente pidió (src/lib/whatsapp/responder.ts lo llama):
 *  - Cliente nuevo → lo guarda en tu CRM o tus contactos (si no estaba).
 *  - Pide cita → la pone en tu calendario y le confirma; si choca, le pide otra hora.
 *  - Mueve o cancela SU cita (solo las que Atendel le agendó a ese número).
 *  - Quiere pagar → link de pago con un precio de tu lista, por WhatsApp.
 *  - Pide algo que te toca a ti → un pendiente en tus tareas.
 * Cada movimiento pasa por la regla de «Qué hace solo» (src/lib/acciones.ts):
 * si esa categoría la haces tú, queda en «Para aprobar» y te avisa. Lo
 * importante te lo avisa al momento (WhatsApp y app); lo demás, junto y en el
 * resumen del día. Los argumentos los arma ESTE código (recetas fijas) con
 * datos ya revisados (src/lib/movimientos/leer.ts): la IA no elige qué hacer.
 */

export type ContextoMovimiento = {
  dueno: string;
  telefono: string;
  /** El nombre de su perfil de WhatsApp (de fuera: se limpia). */
  nombrePerfil: string | null;
  intenciones: Intencion[];
  zona: string;
  autonomia: Record<IdAutonomia, ModoAutonomia>;
  reglas: Regla[];
  /** El cliente intentó darle órdenes a Aura: nada de lo que la IA entendió se mueve. */
  sospechoso: boolean;
  /** Tu horario (perfil y Reglas): con él, una IA aparte revisa que la cita caiga en horario. */
  horario: string;
  /** Tus indicaciones por servicio (perfil): la del servicio va en la confirmación de la cita. */
  indicaciones?: string;
};

const TIEMPO_MS = 15_000;
/** Lo más que se le dedica a los movimientos de un mensaje (Aura ya usó hasta ~45 s de los 120 de la ruta). */
const PRESUPUESTO_MS = 50_000;
/** Lo más que un número puede tener agendado a la vez por WhatsApp (más, lo agendas tú). */
const MAX_CITAS_POR_NUMERO = 2;
/** Topes de movimientos (para que nadie llene tu agenda ni tu lista de aprobaciones). */
const TOPE_NUMERO_HORA = 6;
const TOPE_CUENTA_HORA = 60;
/** Lo que dice el calendario cuando la hora ya está ocupada (google-acciones.ts y microsoft-acciones.ts). */
const CHOCA = /a esa hora ya hay/;

const nombreApp = (app: string) => (APP_POR_ID as Record<string, { nombre: string } | undefined>)[app]?.nombre ?? "tu app";

export async function moverseTrasWhatsapp(admin: SupabaseClient, c: ContextoMovimiento): Promise<string[]> {
  const empezo = Date.now();
  const hechos: string[] = [];
  const conexiones = await conexionesVigentes(admin, c.dueno).catch(() => []);
  const correr = corredor(admin, c.dueno, c.zona);
  const o: OpcionesAcciones = { autonomia: c.autonomia, origen: "whatsapp", externo: () => true, zona: c.zona, reglas: c.reglas, receta: true, callado: true };
  const nombre = nombreSeguro(c.nombrePerfil, "");
  const quien = nombre || `+${c.telefono}`;

  const avisar = (tipo: TipoAviso, chat: string, corto: string, enlace?: string) =>
    notificar(admin, c.dueno, { tipo, agente: "lola", chat, corto: limpiarCorto(corto, 280), ...(enlace ? { enlace } : {}) }).catch(() => undefined);

  /** Hace (o deja para aprobar) una herramienta; los errores de la app regresan como texto. */
  async function hacer(h: Herramienta, args: Record<string, unknown>): Promise<DesenlaceAccion | { estado: "error"; error: string; deArgs: boolean } | { estado: "incierto" }> {
    try {
      return await hacerOEsperarDetalle(c.dueno, h, args, o, () => correr(h, args, AbortSignal.timeout(TIEMPO_MS)), "lola");
    } catch (e) {
      // La app no contestó: no se sabe si se hizo. Nunca «no pude, hazlo tú» (quedaría doble): que lo revise
      if (e instanceof ErrorIncierto) {
        let que = "";
        try {
          que = h.hace?.resumen(args, c.zona) ?? "";
        } catch {
          que = "";
        }
        await avisar("movio_no_pudo", `Con ${citar(quien, 80)}: ${que ? `${citar(que, 200)}. ` : ""}${e.paraPersona}`, `No sé si se hizo lo de ${quien}: revísalo en ${nombreApp(h.app)}.`);
        return { estado: "incierto" };
      }
      return { estado: "error", error: e instanceof ErrorArgs ? e.message : mensajeError(e, nombreApp(h.app)).replace(/^No se pudo usar la herramienta: /, "").replace(/ Díselo a la persona tal cual\.$/, ""), deArgs: e instanceof ErrorArgs };
    }
  }

  /** Queda en «Para aprobar» con un motivo propio (por ejemplo, fuera de tu horario). */
  async function esperar(h: Herramienta, args: Record<string, unknown>, motivo: string): Promise<boolean> {
    // Una sola cosa igual esperando por número: no se repite en tu lista de aprobaciones
    // args va cifrado (cifrado-datos.ts): no se busca en la base, se compara ya descifrado
    const { data: iguales } = await admin
      .from("acciones")
      .select("args")
      .eq("owner_id", c.dueno)
      .eq("estado", "esperando")
      .eq("herramienta", h.nombre)
      .order("creado_en", { ascending: false })
      .limit(500);
    if ((iguales ?? []).some((a) => (a.args as { telefono?: unknown })?.telefono === c.telefono)) return false;
    let resumen: string;
    try {
      resumen = h.hace!.resumen(args, c.zona);
    } catch {
      return false;
    }
    const id = await guardarPendiente(c.dueno, h, args, resumen, motivo, o);
    if (!id) return false;
    await avisar("accion_espera_ok", `Necesito tu aprobación para esto: ${citar(resumen, 400)}.\n\nTe pregunto porque ${motivo}.\n\n[Aprobar y hacer](/panel?aprobar=${id})`, `Necesito tu aprobación para: ${resumen}.`, `/panel?aprobar=${id}`);
    return true;
  }

  // 1. Cliente nuevo: a tu CRM o tus contactos (una sola vez por número)
  await clienteNuevo().catch((e) => console.error("Movimientos: cliente nuevo", e instanceof Error ? e.message : e));
  if (c.sospechoso || !c.intenciones.length) return hechos;
  // Topes: por número y por cuenta, por hora (el número va en hash)
  const porNumero = await pasarLimite(`movimientos:${c.dueno}:${hashIp(`tel|${c.telefono}`)}`, TOPE_NUMERO_HORA, 3600, false);
  const porCuenta = porNumero && (await pasarLimite(`movimientos:${c.dueno}`, TOPE_CUENTA_HORA, 3600, false));
  if (!porNumero || !porCuenta) {
    await avisar(
      "movio_no_pudo",
      `${citar(quien, 80)} pidió algo por WhatsApp, pero ${porNumero ? "ya hice muchos movimientos en la última hora" : "ese número ya pidió muchas cosas en la última hora"}, así que no hice nada más por ahora. Revísalo tú.`,
      `${quien} pidió algo más por WhatsApp; por seguridad no lo hice. Revísalo tú.`,
    );
    return hechos;
  }

  for (const i of c.intenciones) {
    // Un tope de tiempo para todo (la ruta vive 120 s y antes contestó): lo que no alcance, te lo dejo dicho
    if (Date.now() - empezo > PRESUPUESTO_MS) {
      await avisar("movio_no_pudo", `${citar(quien, 80)} pidió varias cosas por WhatsApp y no me alcanzó el tiempo para todas. Revisa la plática.`, `${quien} pidió varias cosas; revisa la plática.`);
      break;
    }
    try {
      if (i.tipo === "cita_nueva") await citaNueva(i);
      else if (i.tipo === "cita_mover" || i.tipo === "cita_cancelar") await citaCambia(i);
      else if (i.tipo === "quiere_pagar") await quierePagar(i);
      else if (i.tipo === "pendiente") await pendiente(i.que);
    } catch (e) {
      console.error("Movimientos:", i.tipo, e instanceof Error ? e.message : e);
    }
  }
  return hechos;

  async function clienteNuevo() {
    const activas = appsActivas(conexiones);
    if (!LIBRETAS.some((l) => activas.has(l.app)) && !tieneHojas(activas)) return;
    // Se aparta el número primero: si llegan dos mensajes juntos, solo uno lo guarda
    const { data: apartado } = await admin
      .from("clientes_whatsapp")
      .upsert({ owner_id: c.dueno, telefono: c.telefono, app: "todas" }, { onConflict: "owner_id,telefono", ignoreDuplicates: true })
      .select("telefono");
    if (!apartado?.length) return;
    // Si ya te había escrito antes de hoy, no es nuevo: ya lo tienes
    const { count } = await admin
      .from("whatsapp_mensajes")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", c.dueno)
      .eq("telefono", c.telefono)
      .eq("direccion", "entrante")
      .lt("creado_en", new Date(Date.now() - 86_400_000).toISOString());
    if ((count ?? 0) > 0) return;
    // En TODAS tus libretas conectadas (CRM y contactos), o en tu hoja de clientes si no tienes ninguna
    const donde = await guardarClienteEnTodas(admin, c.dueno, { nombre, telefono: c.telefono, correo: "", canal: "WhatsApp" }, { zona: c.zona, autonomia: c.autonomia, origen: "whatsapp", agente: "lola", activas });
    // Si no quedó en ningún lado, se suelta el número para intentarlo con su siguiente mensaje
    if (!donde.length) {
      await admin.from("clientes_whatsapp").delete().eq("owner_id", c.dueno).eq("telefono", c.telefono);
      return;
    }
    hechos.push("cliente");
    await avisar("movio_cliente", `Guardé a ${citar(quien, 80)} como cliente nuevo en ${donde.join(" y ")} (te escribió por primera vez por WhatsApp).`, `Guardé a ${quien} como cliente nuevo en ${donde.join(" y ")}.`);
  }


  async function citaNueva(i: Extract<Intencion, { tipo: "cita_nueva" }>) {
    const cal = elegir(CALENDARIOS, conexiones);
    const persona = i.nombre || nombre;
    const cuando = `${diaLargo(i.dia)} a las ${i.hora}`;
    if (!cal) {
      await avisar(
        "movio_no_pudo",
        `${citar(quien, 80)} pidió una cita (${citar(i.servicio, 60)}) el ${cuando}, pero no tienes calendario conectado, así que no la pude agendar. Agéndala tú y conecta Google Calendar u Outlook en [Tu negocio → Apps](/panel?vista=negocio&tab=apps) para que lo haga yo.`,
        `${quien} pidió cita el ${cuando}; conecta tu calendario para que la agende yo.`,
        "/panel?vista=negocio&tab=apps",
      );
      return;
    }
    // Lo que se cortó a medias (apartada hace más de 10 minutos y nunca llegó al calendario) se suelta
    await admin
      .from("citas_whatsapp")
      .delete()
      .eq("owner_id", c.dueno)
      .eq("telefono", c.telefono)
      .is("evento_id", null)
      .lt("creado_en", new Date(Date.now() - 10 * 60_000).toISOString());
    // Si ya tiene esa misma cita, no se repite; y un número no aparta más de MAX_CITAS_POR_NUMERO a la vez
    const { data: suyas } = await admin
      .from("citas_whatsapp")
      .select("dia, hora")
      .eq("owner_id", c.dueno)
      .eq("telefono", c.telefono)
      .eq("estado", "activa")
      .gt("inicio", new Date().toISOString())
      .limit(10);
    if ((suyas ?? []).some((x) => x.dia === i.dia && x.hora === i.hora)) return;
    if ((suyas ?? []).length >= MAX_CITAS_POR_NUMERO) {
      await avisar(
        "movio_no_pudo",
        `${citar(quien, 80)} pidió otra cita (${citar(i.servicio, 60)}) el ${cuando}, pero ya tiene ${(suyas ?? []).length} próximas que agendé yo. Si de verdad quiere otra, agéndala tú.`,
        `${quien} pidió otra cita el ${cuando}; ya tiene ${(suyas ?? []).length} próximas. Agéndala tú si hace falta.`,
      );
      return;
    }
    const titulo = `${i.servicio} — ${persona || `+${c.telefono}`}`.slice(0, 120);
    const base = herramientaPorNombre(cal.crear)!;
    const cita: CitaArgs = { accion: "crear", dia: i.dia, hora: i.hora, servicio: i.servicio, titulo };
    const args = {
      base: {
        titulo,
        inicio: `${i.dia}T${i.hora}`,
        duracion_min: 60,
        descripcion: `Agendada por Aura (Atendel) desde WhatsApp.\nCliente: ${persona || "(sin nombre)"}\nTeléfono: +${c.telefono}`,
      },
      telefono: c.telefono,
      nombre: persona,
      mensaje: textos.citaLista(persona.split(" ")[0] ?? "", i.servicio, i.dia, i.hora, indicacionPara(i.servicio, c.indicaciones ?? "")),
      revisar: i.servicio === "Cita" ? "" : i.servicio,
      cita,
    };
    const h = conWhatsapp(base);
    // Lo revisa también una IA aparte que solo ve tu horario. Fuera de él: se le pide otra hora. Sin saberlo: te pregunta
    const horario = await dentroDeHorario(admin, c.dueno, { horario: c.horario, dia: i.dia, hora: i.hora });
    if (horario === "fuera") return pedirOtraHora(i.dia, i.hora, "pidió cita");
    if (!i.enHorario || horario !== "dentro") {
      if (await esperar(h, args, "no está claro que esa hora esté dentro de tu horario (agrégalo a tu perfil o a tus Reglas para que agende solo)")) hechos.push("cita_espera");
      return;
    }
    const d = await hacer(h, args);
    if (d.estado === "hecho") {
      hechos.push("cita");
      await avisar(
        "movio_cita",
        `Agendé a ${citar(quien, 80)} el ${cuando} (${citar(i.servicio, 60)}) en tu ${nombreApp(cal.app)}.\n\n${citar(d.resultado, 400)}`,
        `Agendé a ${quien} el ${cuando} en tu ${nombreApp(cal.app)}.`,
      );
      // Para que el recordatorio del día antes pueda salir aunque pasen 24 horas (lo pide a Meta una vez)
      await pedirPlantillaSiFalta(admin, c.dueno).catch(() => undefined);
    } else if (d.estado === "error") {
      // Otro mensaje del mismo cliente ya la apartó (y la confirmó): nada más que hacer
      if (d.error.startsWith(YA_APARTADA)) return;
      if (d.deArgs && CHOCA.test(d.error)) {
        // Choca con otra cita: se le pide otra hora al cliente
        const envio = await mandarAlCliente(admin, c.dueno, { telefono: c.telefono, nombre: c.nombrePerfil, texto: textos.citaOcupada(i.dia, i.hora) });
        await avisar(
          "movio_cita",
          `${citar(quien, 80)} pidió cita el ${cuando}, pero ya tienes algo a esa hora. ${envio.ok ? "Le pedí otra hora por WhatsApp." : "No le pude pedir otra hora por WhatsApp: contéstale tú."}`,
          `${quien} pidió cita el ${cuando}, pero ya estaba ocupado; ${envio.ok ? "le pedí otra hora" : "contéstale tú"}.`,
        );
      } else {
        await avisar("movio_no_pudo", `${citar(quien, 80)} pidió cita el ${cuando} y no la pude agendar: ${citar(d.error, 300)} Agéndala tú.`, `No pude agendar la cita de ${quien} del ${cuando}. Agéndala tú.`);
      }
    }
  }

  /** Tu horario dice claro que a esa hora no atiendes: se le pide otra al cliente (nada va a tu Bandeja). */
  async function pedirOtraHora(dia: string, hora: string, que: string) {
    const cuando = `${diaLargo(dia)} a las ${hora}`;
    const envio = await mandarAlCliente(admin, c.dueno, { telefono: c.telefono, nombre: c.nombrePerfil, texto: textos.citaFuera(dia, hora) });
    await avisar(
      envio.ok ? "movio_cita" : "movio_no_pudo",
      `${citar(quien, 80)} ${que} el ${cuando}, fuera de tu horario. ${envio.ok ? "Le pedí otro día u hora por WhatsApp." : "No le pude pedir otra hora por WhatsApp: contéstale tú."}`,
      `${quien} ${que} el ${cuando}, fuera de tu horario; ${envio.ok ? "le pedí otra hora" : "contéstale tú"}.`,
    );
  }

  async function citaCambia(i: Extract<Intencion, { tipo: "cita_mover" | "cita_cancelar" }>) {
    // Solo SUS citas: las que Atendel le agendó a este número y que todavía no pasan
    const { data: filas } = await admin
      .from("citas_whatsapp")
      .select("id, app, dia, hora, titulo, servicio")
      .eq("owner_id", c.dueno)
      .eq("telefono", c.telefono)
      .eq("estado", "activa")
      .not("evento_id", "is", null)
      .gt("inicio", new Date().toISOString())
      .order("inicio", { ascending: true })
      .limit(3);
    const que = i.tipo === "cita_cancelar" ? "cancelar" : "mover";
    // Con más de una cita: la del día (y hora) que dijo; si no queda una sola, no se adivina y te toca a ti
    let suyas = filas ?? [];
    if (suyas.length > 1 && i.cual) {
      const cual = i.cual;
      suyas = suyas.filter((x) => x.dia === cual.dia && (!cual.hora || x.hora === cual.hora));
    }
    if (suyas.length > 1 || (!suyas.length && (filas ?? []).length > 1)) {
      await avisar(
        "movio_no_pudo",
        `${citar(quien, 80)} pidió ${que} su cita por WhatsApp, pero tiene ${(filas ?? []).length} próximas y no sé cuál. Revísalo tú en tu agenda.`,
        `${quien} pidió ${que} una de sus citas; revísalo tú.`,
      );
      return;
    }
    const fila = suyas[0];
    if (!fila) {
      await avisar(
        "movio_no_pudo",
        `${citar(quien, 80)} pidió ${que} su cita por WhatsApp, pero no encontré una que yo le haya agendado. Revísalo tú en tu agenda.`,
        `${quien} pidió ${que} su cita; revísalo tú en tu agenda.`,
      );
      return;
    }
    const cal = CALENDARIOS.find((x) => x.app === fila.app);
    if (!cal || !elegir([cal], conexiones)) {
      await avisar("movio_no_pudo", `${citar(quien, 80)} pidió ${que} su cita, pero tu ${nombreApp(String(fila.app))} ya no está conectado.`, `${quien} pidió ${que} su cita; vuelve a conectar tu calendario.`);
      return;
    }
    const antes = `${diaLargo(String(fila.dia))} a las ${fila.hora}`;
    const cual = { cuando: `${fila.dia}T${fila.hora}`, buscar: String(fila.titulo).slice(0, 100) };
    if (i.tipo === "cita_cancelar") {
      const h = conWhatsapp(herramientaPorNombre(cal.cancelar)!);
      const d = await hacer(h, { base: cual, telefono: c.telefono, nombre, mensaje: textos.citaCancelada(String(fila.dia), String(fila.hora)), cita: { accion: "cancelar", id: String(fila.id) } });
      if (d.estado === "hecho") {
        hechos.push("cita_cancelada");
        await avisar("movio_cita", `${citar(quien, 80)} canceló su cita del ${antes}: la quité de tu ${nombreApp(cal.app)} y se lo confirmé.`, `${quien} canceló su cita del ${antes}; ya la quité de tu agenda.`);
      } else if (d.estado === "error") {
        await avisar("movio_no_pudo", `${citar(quien, 80)} pidió cancelar su cita del ${antes} y no pude: ${citar(d.error, 300)} Hazlo tú.`, `No pude cancelar la cita de ${quien} del ${antes}. Hazlo tú.`);
      }
      return;
    }
    const despues = `${diaLargo(i.dia)} a las ${i.hora}`;
    const h = conWhatsapp(herramientaPorNombre(cal.mover)!);
    const args = { base: { ...cual, nuevo_inicio: `${i.dia}T${i.hora}` }, telefono: c.telefono, nombre, mensaje: textos.citaMovida(i.dia, i.hora), cita: { accion: "mover", id: String(fila.id), dia: i.dia, hora: i.hora } };
    const horario = await dentroDeHorario(admin, c.dueno, { horario: c.horario, dia: i.dia, hora: i.hora });
    if (horario === "fuera") return pedirOtraHora(i.dia, i.hora, "quería mover su cita");
    if (!i.enHorario || horario !== "dentro") {
      await esperar(h, args, "no está claro que la nueva hora esté dentro de tu horario");
      return;
    }
    const d = await hacer(h, args);
    if (d.estado === "hecho") {
      hechos.push("cita_movida");
      await avisar("movio_cita", `Moví la cita de ${citar(quien, 80)} del ${antes} al ${despues} en tu ${nombreApp(cal.app)} y se lo confirmé.`, `Moví la cita de ${quien} al ${despues}.`);
    } else if (d.estado === "error") {
      if (d.deArgs && CHOCA.test(d.error)) {
        const envio = await mandarAlCliente(admin, c.dueno, { telefono: c.telefono, nombre: c.nombrePerfil, texto: textos.citaOcupada(i.dia, i.hora) });
        await avisar("movio_cita", `${citar(quien, 80)} quería mover su cita al ${despues}, pero ya tienes algo a esa hora. ${envio.ok ? "Le pedí otra hora." : "Contéstale tú."}`, `${quien} quería mover su cita al ${despues}, pero estaba ocupado.`);
      } else {
        await avisar("movio_no_pudo", `${citar(quien, 80)} pidió mover su cita del ${antes} al ${despues} y no pude: ${citar(d.error, 300)} Hazlo tú.`, `No pude mover la cita de ${quien}. Hazlo tú.`);
      }
    }
  }

  async function quierePagar(i: Extract<Intencion, { tipo: "quiere_pagar" }>) {
    const cobro = elegir(COBROS, conexiones);
    const monto = pesos(i.monto);
    if (!cobro) {
      await pendiente(`Quiere pagar ${monto} de ${i.concepto}; no tienes una app de cobros conectada para mandarle un link.`);
      return;
    }
    const h = conWhatsapp(herramientaPorNombre(cobro.crear)!);
    // El mismo link al mismo cliente no se repite en 30 minutos (hecho o esperando tu aprobación)
    // args va cifrado (cifrado-datos.ts): no se busca en la base, se compara ya descifrado
    const { data: recientes } = await admin
      .from("acciones")
      .select("args")
      .eq("owner_id", c.dueno)
      .eq("herramienta", h.nombre)
      .in("estado", ["esperando", "haciendo", "hecha"])
      .gte("creado_en", new Date(Date.now() - 30 * 60_000).toISOString())
      .limit(500);
    if ((recientes ?? []).some((a) => (a.args as { telefono?: unknown })?.telefono === c.telefono)) return;
    const d = await hacer(h, { base: { concepto: i.concepto, monto: i.monto }, telefono: c.telefono, nombre, mensaje: textos.linkDePago(i.concepto, monto), revisar: i.concepto });
    if (d.estado === "hecho") {
      hechos.push("pago");
      await avisar("movio_pago", `${citar(quien, 80)} quería pagar ${monto} de ${citar(i.concepto, 80)}: le mandé el link de ${nombreApp(cobro.app)} por WhatsApp.`, `Le mandé a ${quien} un link de pago por ${monto} (${i.concepto}).`);
    } else if (d.estado === "error") {
      await avisar("movio_no_pudo", `${citar(quien, 80)} quiere pagar ${monto} de ${citar(i.concepto, 80)} y no pude crear el link: ${citar(d.error, 300)}`, `${quien} quiere pagar ${monto}; no pude crear el link.`);
    }
  }

  async function pendiente(que: string) {
    const lista = elegir(LISTAS, conexiones);
    const titulo = `${quien} (WhatsApp): ${que}`.slice(0, 200);
    const nota = `Lo pidió por WhatsApp (+${c.telefono}). Lo anotó Atendel.`;
    if (lista) {
      const h = herramientaPorNombre(lista.crear)!;
      const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: c.zona, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const args = lista.app === "todoist" ? { titulo, descripcion: nota, cuando: "hoy" } : { titulo, notas: nota, fecha: hoy };
      const d = await hacer(h, args);
      if (d.estado === "hecho") {
        hechos.push("pendiente");
        await avisar("movio_pendiente", `Te dejé un pendiente en ${nombreApp(lista.app)}: «${citar(titulo, 200)}».`, `Te dejé un pendiente en ${nombreApp(lista.app)}: ${titulo}`);
        return;
      }
      if (d.estado === "esperando") return;
    }
    // Sin lista de tareas (o no se pudo): al menos te avisa
    await avisar("movio_pendiente", `${citar(quien, 80)} pidió algo que te toca a ti: «${citar(que, 200)}».${lista ? "" : " Conecta Google Tasks, To Do o Todoist y te lo dejo como pendiente."}`, `${quien} pidió algo que te toca a ti: ${que}`);
  }
}
