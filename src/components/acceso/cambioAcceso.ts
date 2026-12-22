/**
 * El paso de «Entrar» a «Crear cuenta» (o al revés) en celular, sin recargar.
 *
 * Al tocar el enlace se marca la salida aquí y la página que se va empieza a
 * moverse (la hoja blanca, la ola y el río) mientras Next trae la otra. La que
 * llega sigue el MISMO movimiento desde donde va (no lo vuelve a empezar), así
 * que no hay parpadeo: es un solo movimiento de principio a fin, como en el video.
 */
export type PoseAcceso = "entrar" | "crear";

export type Salida = { de: PoseAcceso; a: PoseAcceso; inicio: number };

let salida: Salida | null = null;

export function marcarSalida(de: PoseAcceso, a: PoseAcceso) {
  salida = { de, a, inicio: performance.now() };
}

/** La salida en curso, si fue hace poco (después ya no cuenta). */
export function salidaReciente(maxMs = 2500): Salida | null {
  if (!salida || typeof performance === "undefined") return null;
  return performance.now() - salida.inicio < maxMs ? salida : null;
}

/** Cuánto dura el paso completo (s): la hoja, la ola y el río van juntos. */
export const DURA_CAMBIO = 0.95;
/** Cuánto dura el giro del río de una pose a la otra (s). */
export const CAMBIO_RIO = 1.2;
/** Cuánto tarda en irse lo de la página anterior antes de que entre lo nuevo (s). */
export const SALE = 0.2;

/** Dónde quedaron las partículas del río al cambiar de página: la nueva sigue desde ahí. */
export type EstadoRio = {
  tiempo: number;
  cuando: number;
  s: Float32Array[];
  ab: Float32Array;
};
let rio: EstadoRio | null = null;
export function guardarRio(e: EstadoRio) {
  rio = e;
}
export function rioReciente(maxMs = 2500): EstadoRio | null {
  if (!rio || typeof performance === "undefined") return null;
  return performance.now() - rio.cuando < maxMs ? rio : null;
}
