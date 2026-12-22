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
  quizaMedir();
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

/** Al volver deslizando (el teléfono ya anima el paso): la página que llega no hace el suyo. */
let quieta = 0;
export function llegarQuieta() {
  quieta = performance.now();
}
export function tocaQuieta() {
  return typeof performance !== "undefined" && quieta > 0 && performance.now() - quieta < 1500;
}

/* ---- TEMPORAL: medir el paso cuadro por cuadro (?medir=1). Se quita antes de publicar. ---- */
export const marcas: string[] = [];
export function marca(que: string) {
  if (salida) marcas.push(`${que}@${(performance.now() - salida.inicio).toFixed(0)}`);
}
export function quizaMedir() {
  if (typeof window === "undefined") return;
  try {
    if (new URL(window.location.href).searchParams.get("medir") === "1") sessionStorage.setItem("acc-medir", "1");
    if (sessionStorage.getItem("acc-medir") !== "1") return;
  } catch {
    return;
  }
  const t0 = performance.now();
  marcas.length = 0;
  const filas: { t: number; y: number; n: number; vt: boolean; op: number; of: number; ruta: string }[] = [];
  const paso = () => {
    const t = performance.now() - t0;
    const hojas = document.querySelectorAll<HTMLElement>(".acc .acc__hoja");
    const hoja = hojas[hojas.length - 1];
    const tit = document.querySelector<HTMLElement>(".acc .acc__titulo");
    filas.push({
      t,
      y: hoja ? Math.round(hoja.getBoundingClientRect().top * 10) / 10 : -1,
      n: document.querySelectorAll(".acc").length,
      vt: document.documentElement.classList.contains("vt-pagina"),
      op: tit ? Math.round(Number(getComputedStyle(tit).opacity) * 100) / 100 : -1,
      of: (() => {
        const f = document.querySelector<HTMLElement>(".acc .acc__hoja > form, .acc .acc__hoja > :not(svg)");
        return f ? Math.round(Number(getComputedStyle(f).opacity) * 100) / 100 : -1;
      })(),
      ruta: window.location.pathname === "/entrar" ? "E" : "C",
    });
    if (t < 1500) requestAnimationFrame(paso);
    else mostrar();
  };
  const mostrar = () => {
    let huecoMax = 0;
    let saltos = 0;
    let atras = 0;
    const dir = Math.sign((filas[filas.length - 1]?.y ?? 0) - (filas[0]?.y ?? 0));
    const lineas: string[] = [];
    for (let i = 1; i < filas.length; i++) {
      const a = filas[i - 1];
      const b = filas[i];
      huecoMax = Math.max(huecoMax, b.t - a.t);
      const dy = b.y - a.y;
      if (Math.abs(dy) > 9) saltos++;
      if (dir && Math.sign(dy) === -dir && Math.abs(dy) > 0.6 && b.t < 500) atras++;
    }
    for (const f of filas) lineas.push(`${f.t.toFixed(0)}${f.ruta} y${f.y} n${f.n}${f.vt ? " VT" : ""} f${f.of}`);
    const caja = document.createElement("pre");
    caja.id = "acc-medicion";
    caja.style.cssText =
      "position:fixed;z-index:99999;left:0;right:0;top:0;max-height:45vh;pointer-events:none;opacity:.92;overflow:auto;margin:0;padding:6px;background:#fff;color:#000;font:10px/1.25 monospace;white-space:pre-wrap";
    caja.textContent =
      `cuadros ${filas.length} hueco-max ${huecoMax.toFixed(0)}ms saltos>9px ${saltos} hacia-atras ${atras}\n` +
      `marcas: ${marcas.join(" ")}\n` +
      lineas.join(" | ");
    document.getElementById("acc-medicion")?.remove();
    document.body.appendChild(caja);
  };
  requestAnimationFrame(paso);
}
