/**
 * TOPE DE CORREOS QUE ATENDEL MANDA DESDE TU GMAIL U OUTLOOK
 *
 * Aunque cada correo pase por «Qué hace solo» y tus Reglas, nada frenaba el
 * VOLUMEN: una rutina mal escrita, o alguien que le pide al agente «manda esto
 * a todos», podía sacar cientos de correos desde tu cuenta en un día. Eso hace
 * que Gmail o Microsoft te suspendan el envío, o que tus correos empiecen a
 * caer en spam (también los que mandas tú).
 *
 * Tope: 100 destinatarios al día por cuenta de Atendel (cada destinatario
 * cuenta uno). Gmail personal permite ~500 al día; quedarse muy abajo cuida tu
 * reputación de envío. Si la base no responde, se deja pasar (como el resto de
 * los límites de acceso): el tope es contra abuso, no un candado de seguridad.
 */

export const TOPE_CORREOS_DIA = 100;

export const MENSAJE_TOPE_CORREOS = `Hoy ya salieron ${TOPE_CORREOS_DIA} correos desde tu cuenta con Atendel. Para que tus correos no empiecen a caer en spam ni te frenen el envío, no mando más hasta mañana. Si es urgente, mándalo tú desde tu correo.`;

/** El contador compartido (pasarLimite en el servidor; uno falso en pruebas). */
export type Pasar = (clave: string, max: number, segundos: number, siFalla: boolean) => Promise<boolean>;

/**
 * ¿Cabe este correo (con `destinatarios` personas) en el tope del día? Cuenta
 * uno por destinatario. Sin dueño conocido no se puede contar y se deja pasar.
 */
export async function pasaTopeCorreos(pasar: Pasar, dueno: string | undefined, destinatarios: number): Promise<boolean> {
  if (!dueno) return true;
  const n = Math.max(1, Math.min(Math.floor(destinatarios) || 1, 50));
  for (let i = 0; i < n; i++) {
    if (!(await pasar(`correos-salen:${dueno}`, TOPE_CORREOS_DIA, 86_400, true))) return false;
  }
  return true;
}
