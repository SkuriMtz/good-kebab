"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Marca } from "@/components/Logo";
import { useIdioma } from "@/i18n/Idioma";
import { FondoTopografico } from "./FondoTopografico";
import { RioAcceso, type PoseRio } from "./RioAcceso";
import { DURA_CAMBIO, SALE, llegarQuieta, marca, marcarSalida, salidaReciente, tocaQuieta } from "./cambioAcceso";

/** Cómo luce la cabecera en celular: la de entrar o la de crear cuenta (el río gira a la esquina). */
export type PoseCelular = PoseRio;

/**
 * La última página de acceso que se vio: si sigue abierta (Next arma la nueva
 * antes de cerrar la anterior) o cuándo se cerró. Si la siguiente abre
 * enseguida (de «Entra» a «Crea una» o al revés, sin recargar), no se repite
 * la entrada completa: el río solo gira de una pose a la otra, como en el video.
 * En el servidor y en la primera carga siempre es null.
 */
let ultima: { pose: PoseCelular; abierta: boolean; cuando: number } | null = null;

/** Las dos páginas entre las que se pasa con movimiento en celular. */
const RUTAS: Record<PoseCelular, string> = { entrar: "/entrar", crear: "/crear-cuenta" };

/** Las animaciones del paso entre las dos páginas (las que van con el reloj del toque). */
const DEL_PASO = new Set([
  "accHojaACrear",
  "accHojaAEntrar",
  "accHojaSubeACrear",
  "accHojaBajaAEntrar",
  "accOlaACrear",
  "accOlaAEntrar",
]);
/** En el navegador; en el servidor basta useEffect (no se usa). */
const useAntesDePintar = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Amarra la hoja, la ola y el pie al momento exacto del toque: así la página
 * que llega sigue el movimiento justo donde iba la que se fue, aunque haya
 * tardado en armarse (sin saltos para atrás ni para adelante).
 */
function amarrarAlToque(raiz: HTMLElement | null, inicio: number) {
  if (!raiz || typeof document === "undefined" || !document.timeline) return;
  for (const el of raiz.querySelectorAll<HTMLElement>(".acc__hoja, .acc__pie, .acc__hoja-borde")) {
    for (const a of el.getAnimations?.() ?? []) {
      const nombre = (a as Animation & { animationName?: string }).animationName;
      if (!nombre || !DEL_PASO.has(nombre)) continue;
      const retraso = Number(a.effect?.getTiming().delay) || 0;
      try {
        a.startTime = inicio - retraso;
      } catch {
        // Si el navegador no deja, se queda con su retraso de CSS (casi igual)
      }
    }
  }
}

/**
 * Cómo arranca la página en celular: la entrada completa, el paso desde la otra
 * página (siguiendo el movimiento que empezó al tocar el enlace) o quieta.
 * `ya` es cuánto lleva ese movimiento (s) cuando esta página aparece.
 */
function arranque(celular: PoseCelular | undefined, intro: boolean) {
  const nada = { entrada: undefined, desde: undefined, ya: 0 };
  if (!celular) return nada;
  if (tocaQuieta()) return { entrada: "quieto", desde: undefined, ya: 0 };
  const sal = salidaReciente();
  if (sal && sal.a === celular && sal.de !== celular)
    return { entrada: "cambio", desde: sal.de, ya: Math.max(0, (performance.now() - sal.inicio) / 1000) };
  const reciente =
    ultima && (ultima.abierta || (typeof performance !== "undefined" && performance.now() - ultima.cuando < 1500))
      ? ultima
      : null;
  if (reciente && reciente.pose !== celular) return { entrada: "cambio", desde: reciente.pose, ya: 0 };
  return { entrada: intro && !reciente ? "intro" : "quieto", desde: undefined, ya: 0 };
}

/**
 * El marco de las páginas de acceso (entrar, crear cuenta, 404 y 500):
 * fondo oscuro a pantalla completa con listones de fragmentos, una tarjeta
 * oscura al centro (la marca, el título y lo que traiga) y, abajo, los
 * enlaces discretos. Estas páginas son SIEMPRE oscuras, también en modo
 * claro (data-tema="oscuro" vuelve a poner los colores oscuros aquí).
 *
 * Con `celular` (entrar, crear cuenta y completar), en pantallas de hasta
 * 767 px es igual al video que mandó el dueño (21 dic): arriba, en negro, la
 * marca y el título con el río de partículas de la portada (RioAcceso); abajo,
 * la hoja clara con el formulario y su borde ondulado. La entrada también es la
 * del video (en acceso.css, empieza con el primer cuadro). En compu no cambia.
 */
export function MarcoAcceso({
  titulo,
  tituloId = "acceso-titulo",
  texto,
  children,
  pie,
  etiqueta,
  notaPrivada = false,
  celular,
  intro = true,
  cuadro,
}: {
  titulo: string;
  tituloId?: string;
  texto?: string;
  children?: ReactNode;
  /** Lo que va debajo del contenido, dentro de la tarjeta (el enlace entre entrar y crear). */
  pie?: ReactNode;
  /** Etiqueta chica sobre el título (ej. "Error 404"). */
  etiqueta?: string;
  /** Muestra la nota de navegación privada al pie de la página. */
  notaPrivada?: boolean;
  /** En celular: el diseño del video, con la cabecera de esta pose. */
  celular?: PoseCelular;
  /** En celular: si se ve la entrada completa (no al volver con un error). */
  intro?: boolean;
  /** Solo para revisar la animación: congela la entrada en este segundo (?cuadro=1.8). */
  cuadro?: number;
}) {
  const { d } = useIdioma();
  const A = d.acceso;

  // Se decide una sola vez, al abrir (si no, al escribir se volvería a calcular)
  const [{ entrada, desde, ya }] = useState(() => {
    marca(`render-${celular}`);
    return arranque(celular, intro);
  });
  const router = useRouter();
  const raiz = useRef<HTMLDivElement>(null);
  /** A qué página se va (mientras lo de esta sale con movimiento). */
  const [sale, setSale] = useState<PoseCelular | null>(null);

  // La que llega y la que se va: amarradas al mismo reloj (el del toque)
  useAntesDePintar(() => {
    const sal = salidaReciente();
    marca(`layout-${celular}-${sale ?? entrada}`);
    if (sal && (entrada === "cambio" || sale)) amarrarAlToque(raiz.current, sal.inicio);
  }, [entrada, sale]);

  /** Empieza a irse hacia `destino` (al tocar el enlace o con «atrás»). */
  const empezarSalida = (destino: PoseCelular) => {
    if (!celular || destino === celular) return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    marcarSalida(celular, destino);
    setSale(destino);
    return true;
  };

  // «Atrás» del navegador entre las dos páginas: lo mismo que tocar el enlace
  useEffect(() => {
    if (!celular) return;
    const alPaso = (e: Event) => {
      const { hacia, deslizando } = (e as CustomEvent<{ hacia: string; deslizando: boolean }>).detail ?? {};
      if (deslizando) {
        llegarQuieta();
        return;
      }
      const destino = (Object.keys(RUTAS) as PoseCelular[]).find((p) => RUTAS[p] === hacia);
      if (destino) empezarSalida(destino);
    };
    window.addEventListener("acceso-paso", alPaso);
    return () => window.removeEventListener("acceso-paso", alPaso);
    // empezarSalida solo usa celular (y setSale, que no cambia)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celular]);

  // Tener lista la otra página, para que llegue rápido
  useEffect(() => {
    if (!celular) return;
    router.prefetch(RUTAS[celular === "entrar" ? "crear" : "entrar"]);
  }, [celular, router]);

  /** Al tocar «Crea una» o «Entra»: en celular, empieza el movimiento aquí y luego cambia de página. */
  const alTocar = (e: MouseEvent<HTMLDivElement>) => {
    if (!celular || sale || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest?.("a");
    if (!a || a.target === "_blank") return;
    let ruta: string;
    try {
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      ruta = url.pathname;
    } catch {
      return;
    }
    const destino = (Object.keys(RUTAS) as PoseCelular[]).find((p) => RUTAS[p] === ruta);
    if (!destino || destino === celular) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    if (!empezarSalida(destino)) return;
    e.preventDefault();
    // Se cambia de página cuando lo de esta ya salió (si no, desaparecía de golpe);
    // mientras, la hoja ya se está deslizando
    window.setTimeout(() => {
      marca("push");
      router.push(RUTAS[destino], { scroll: false });
    }, SALE * 1000 - 20);
  };

  useEffect(() => {
    if (!celular) return;
    const esta = { pose: celular, abierta: true, cuando: 0 };
    ultima = esta;
    return () => {
      esta.abierta = false;
      esta.cuando = performance.now();
    };
  }, [celular]);

  const congelado =
    Boolean(celular) && typeof cuadro === "number" && Number.isFinite(cuadro) && cuadro >= 0 && cuadro <= 10;
  const estilo = congelado
    ? ({ "--acc-cuadro": `${cuadro}s` } as CSSProperties)
    : entrada === "cambio"
      ? ({
          // El movimiento sigue desde donde va (si la página tardó, ya va más adelantado)
          "--acc-ya": `${Math.min(ya, DURA_CAMBIO).toFixed(3)}s`,
          // Lo nuevo entra cuando lo anterior ya salió
          "--acc-espera": `${Math.max(0, SALE - ya).toFixed(3)}s`,
        } as CSSProperties)
      : undefined;

  return (
    <div
      ref={raiz}
      className="acc"
      data-tema="oscuro"
      data-cel={celular}
      data-entrada={entrada}
      data-desde={desde}
      data-congelado={congelado ? "" : undefined}
      data-sale={sale ?? undefined}
      style={estilo}
      onClickCapture={alTocar}
    >
      <FondoTopografico />
      <main id="contenido" tabIndex={-1} className="acc__centro" aria-labelledby={tituloId}>
        <section className="acc__tarjeta">
          <div className="acc__cabeza">
            {celular ? (
              <RioAcceso pose={celular} entrada={entrada} desde={desde} cuadro={congelado ? cuadro : undefined} />
            ) : null}
            <Link href="/" className="acc__marca" aria-label={A.inicio}>
              <Marca className="acc__marca-svg" />
              <span className="acc__marca-nombre" aria-hidden="true">
                Atendel
              </span>
            </Link>
            {etiqueta ? <p className="acc__etiqueta">{etiqueta}</p> : null}
            <h1 id={tituloId} className="acc__titulo" tabIndex={-1}>
              {titulo}
            </h1>
            {texto ? <p className="acc__texto">{texto}</p> : null}
          </div>
          <div className="acc__hoja">
            {celular ? (
              <svg
                className="acc__hoja-borde"
                viewBox="0 0 390 40"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M0 24 C110 12 220 0 312 4 C352 6 376 10 390 13 V42 H0 Z" />
              </svg>
            ) : null}
            {children}
            {pie ? <div className="acc__pie-tarjeta">{pie}</div> : null}
          </div>
        </section>
      </main>
      <footer className="acc__pie">
        <nav aria-label={A.pie.aria}>
          <ul>
            <li>
              <Link href="/preguntas">{A.pie.ayuda}</Link>
            </li>
            <li>
              <Link href="/terminos">{A.pie.terminos}</Link>
            </li>
            <li>
              <Link href="/privacidad">{A.pie.privacidad}</Link>
            </li>
          </ul>
        </nav>
        {notaPrivada ? <p>{A.pie.privado}</p> : null}
      </footer>
    </div>
  );
}
