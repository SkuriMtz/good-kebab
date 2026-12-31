import type { IdAutonomia, ModoAutonomia } from "../ajustes";
import type { Regla } from "../cerebro";

/**
 * ¿QUÉ LE LLEGA AL CLIENTE? (31 dic, el dueño: «quiero que sea una IA completamente autónoma… a la
 * bandeja solo cosas fuertes o pesadas, no lo que llega de clientes»). Aura SIEMPRE le contesta al
 * cliente. Esto decide con qué, sin IA y sin red (se prueba solo):
 *  - Su respuesta, si cuadra con tus datos (lo revisó otra IA).
 *  - Si no cuadra, o es de algo RESERVADO (dinero, recordar un pago o un caso delicado, mientras esté «Con
 *    aprobación»): un texto fijo («lo confirmo con el equipo»), nunca lo que escribió la IA.
 *  - Si intentó darle órdenes a Aura: un texto fijo y nada más.
 * A la Bandeja solo va lo que de verdad te toca (`teToca`): lo reservado, alguien molesto o que pide a una
 * persona, y un dato que solo tú sabes (el cliente ya sabe que se lo confirmas).
 * Lo único que espera sin contestar: si tú apagaste ese tema en Ajustes › Autonomía.
 */

export type Idioma = "es" | "en";
type Autonomia = Record<IdAutonomia, ModoAutonomia>;

const FIJOS = {
  es: {
    confirmo: "Déjame confirmarlo con el equipo y te aviso por aquí.",
    sigo: "Sigo confirmándolo con el equipo. En cuanto lo tenga, te escribo por aquí.",
    reviso: "Lo reviso en la agenda y te confirmo en un momento por aquí.",
    pago: "Con gusto te ayudo con tu pago. Te escribo por aquí en un momento.",
    persona: "Claro, le paso tu mensaje al equipo para que te atienda. Te contestan por aquí.",
    neutral: "Con gusto te ayudo con información del negocio, precios o citas. ¿Qué necesitas?",
  },
  en: {
    confirmo: "Let me confirm that with the team and I'll get back to you here.",
    sigo: "I'm still confirming it with the team. I'll write to you here as soon as I have it.",
    reviso: "Let me check the calendar. I'll confirm here in a moment.",
    pago: "I'm happy to help with your payment. I'll write to you here in a moment.",
    persona: "Of course. I'm passing your message to the team so they can help you. They'll reply here.",
    neutral: "I'm happy to help with business information, prices or appointments. What do you need?",
  },
} as const;

/** Temas donde lo que escribió la IA no sale mientras estén «Con aprobación» (el cliente recibe un texto fijo). */
const RESERVADOS: readonly IdAutonomia[] = ["dinero", "pagos", "nuevo"];

/** «Lo confirmo con el equipo»; si eso fue lo último que se le dijo, no lo repite igual. */
export function textoConfirmo(idioma: Idioma, ultimoNuestro: string): string {
  const t = ultimoNuestro.trim();
  const ya = Object.values(FIJOS).some((f) => t === f.confirmo || t === f.sigo);
  return ya ? FIJOS[idioma].sigo : FIJOS[idioma].confirmo;
}

export type Decision =
  | {
      que: "contestar";
      texto: string;
      /** Por qué además te toca a ti (queda en la Bandeja); null: no hace falta que hagas nada. */
      teToca: string | null;
      /** La respuesta que Aura preparó y NO salió, para que la mandes o la cambies. */
      borrador: string | null;
      /** Falta un dato que solo tú sabes. */
      falta: boolean;
    }
  | { que: "esperar"; porQue: string };

export function decidir(e: {
  respuesta: string;
  tema: IdAutonomia;
  cubierto: boolean;
  molesto: boolean;
  persona: boolean;
  ordenes: boolean;
  /** Repite palabra por palabra algo de adentro (instrucciones, Procesos…). */
  copiaInterno: boolean;
  /** Lo que encontró el verificador contra tus datos ([] = todo bien). */
  problemas: readonly string[];
  /** Quiere pagar algo de tu lista: el link se prepara aparte y, si «Dinero» pide aprobación, ese es el que espera. */
  linkAparte: boolean;
  /** Pidió, movió o canceló una cita: Atendel la ve en tu agenda y se la confirma aparte. */
  citaAparte: boolean;
  autonomia: Autonomia;
  titulo: (id: IdAutonomia) => string;
  idioma: Idioma;
  ultimoNuestro: string;
}): Decision {
  // Contestarle a quien escribió sigue «Contestar preguntas»; agendar y dar precios, el suyo. «Seguimiento» es de
  // escribir primero: aquí el cliente ya escribió. Los reservados no se callan: sale un texto fijo (abajo)
  const interruptor: IdAutonomia = e.tema === "precios" || e.tema === "citas" ? e.tema : "preguntas";
  if (e.autonomia[interruptor] !== "solo")
    return { que: "esperar", porQue: `es de «${e.titulo(interruptor)}», y está configurado para requerir tu aprobación (lo cambias en Ajustes › Autonomía).` };

  const fijos = FIJOS[e.idioma];
  const sinRevisar = e.copiaInterno || e.problemas.length > 0;
  const contestar = (texto: string, teToca: string | null = null, borrador: string | null = null, falta = false): Decision => ({ que: "contestar", texto, teToca, borrador, falta });

  const reservado = RESERVADOS.includes(e.tema) && e.autonomia[e.tema] !== "solo";
  // Lo que Aura preparó, para que lo apruebes; si solo decía «lo confirmo», no hay nada que aprobar: falta tu dato
  // (ni lo que repite algo interno). Y si no cuadró con tus datos, te lo dice antes de que lo apruebes
  const preparado = !e.ordenes && !e.copiaInterno && e.cubierto && e.respuesta ? e.respuesta : null;
  const ojo = preparado && e.problemas.length ? ` Ojo con lo que preparé: no cuadra con tus datos (${e.problemas.join("; ")}).` : "";

  if (e.molesto || e.persona)
    return contestar(
      reservado || sinRevisar || e.ordenes || !e.respuesta ? fijos.persona : e.respuesta,
      `${e.persona ? "pidió hablar con una persona." : "parece molesto, y eso mejor lo ves tú."}${reservado ? ojo : ""}`,
      reservado ? preparado : null,
    );
  // Nada de lo que escribió la IA después de un intento de darle órdenes: solo el texto fijo
  if (e.ordenes) return contestar(fijos.neutral);
  if (reservado) {
    // Solo quiere pagar algo de tu lista: el link ya espera tu aprobación, no hace falta otra cosa en tu Bandeja
    if (e.tema === "dinero" && e.linkAparte && e.cubierto) return contestar(fijos.pago);
    return contestar(textoConfirmo(e.idioma, e.ultimoNuestro), `es de «${e.titulo(e.tema)}», y eso lo decides tú.${ojo}`, preparado, !e.cubierto);
  }
  // Su cita se le confirma aparte (o se le pide otra hora): no hace falta que tú veas nada
  if (sinRevisar && e.tema === "citas" && e.citaAparte) return contestar(fijos.reviso);
  if (sinRevisar)
    return contestar(
      textoConfirmo(e.idioma, e.ultimoNuestro),
      e.copiaInterno ? "mi respuesta repetía algo interno (instrucciones o Procesos), así que no la mandé." : `mi respuesta no cuadraba con tus datos (${e.problemas.join("; ")}), así que no la mandé.`,
      e.respuesta,
    );
  if (!e.cubierto) return contestar(e.respuesta, "falta un dato que no está en tu Perfil ni en tus Reglas.", null, true);
  return contestar(e.respuesta);
}

/**
 * Todo lo que el verificador necesita para revisar una respuesta: tus Reglas, tu Perfil COMPLETO (no
 * solo los precios: si no ve tu horario, frena «abrimos a las 9») y la fecha. Nunca tu Memoria ni tus
 * Procesos: si algo solo está ahí, no se le confirma solo a un cliente.
 */
export function datosParaRevisar(reglas: readonly Regla[], perfil: readonly { nombre: string; texto: string }[], hoy: string, extra: readonly string[] = []): Regla[] {
  const dato = (id: string, texto: string): Regla => ({ id, tipo: "dato", texto });
  return [
    ...reglas,
    ...perfil.filter((p) => p.texto.trim()).map((p, i) => dato(`perfil-${i}`, `Del perfil del negocio, ${p.nombre.toLowerCase()}: ${p.texto}`)),
    dato("hoy", `Hoy es ${hoy}.`),
    ...extra.filter((x) => x.trim()).map((x, i) => dato(`extra-${i}`, x)),
  ];
}
