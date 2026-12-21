"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Marca } from "@/components/Logo";
import { useIdioma } from "@/i18n/Idioma";
import { FondoTopografico } from "./FondoTopografico";

/** Qué página de acceso es, en celular (para saber si se viene de la otra). */
export type PoseCelular = "entrar" | "crear";

/**
 * La última página de acceso que se vio: si sigue abierta (Next arma la nueva
 * antes de cerrar la anterior) o cuándo se cerró. Si la siguiente abre
 * enseguida (de «Entra» a «Crea una» o al revés, sin recargar), no se repite
 * la entrada completa: solo entran el título y el formulario nuevos.
 * En el servidor y en la primera carga siempre es null.
 */
let ultima: { pose: PoseCelular; abierta: boolean; cuando: number } | null = null;

/** Cómo arranca la página en celular: la entrada completa, el cambio de página, o quieta. */
function arranque(celular: PoseCelular | undefined, intro: boolean) {
  if (!celular) return undefined;
  const reciente =
    ultima && (ultima.abierta || (typeof performance !== "undefined" && performance.now() - ultima.cuando < 1500))
      ? ultima
      : null;
  if (reciente && reciente.pose !== celular) return "cambio";
  return intro && !reciente ? "intro" : "quieto";
}

/**
 * El marco de las páginas de acceso (entrar, crear cuenta, 404 y 500):
 * fondo oscuro a pantalla completa con listones de fragmentos, una tarjeta
 * oscura al centro (la marca, el título y lo que traiga) y, abajo, los
 * enlaces discretos. Estas páginas son SIEMPRE oscuras, también en modo
 * claro (data-tema="oscuro" vuelve a poner los colores oscuros aquí).
 *
 * Con `celular` (entrar, crear cuenta y completar), en pantallas de hasta
 * 767 px se abre con la secuencia del video que mandó el dueño (21 dic), con
 * el mismo diseño de la compu: la marca se arma al centro, aparece «Atendel»,
 * la marca vuela a su lugar en la tarjeta mientras el mapa de fragmentos entra
 * girando desde abajo a la izquierda y la tarjeta sube (todo en acceso.css,
 * empieza con el primer cuadro). En compu no cambia.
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
  /** En celular: la entrada del video. */
  celular?: PoseCelular;
  /** En celular: si se ve la entrada completa (no al volver con un error). */
  intro?: boolean;
  /** Solo para revisar la animación: congela la entrada en este segundo (?cuadro=1.8). */
  cuadro?: number;
}) {
  const { d } = useIdioma();
  const A = d.acceso;

  // Se decide una sola vez, al abrir (si no, al escribir se volvería a calcular)
  const [entrada] = useState(() => arranque(celular, intro));
  const marcaRef = useRef<HTMLAnchorElement>(null);
  const salidaRef = useRef<HTMLDivElement>(null);
  const nombreRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!celular) return;
    const esta = { pose: celular, abierta: true, cuando: 0 };
    ultima = esta;
    return () => {
      esta.abierta = false;
      esta.cuando = performance.now();
    };
  }, [celular]);

  // La marca grande del centro vuela al lugar exacto de la marca de la tarjeta:
  // se mide dónde queda la tarjeta ya quieta (sin el desplazamiento de su subida).
  useEffect(() => {
    if (entrada !== "intro") return;
    const salida = salidaRef.current;
    const marca = marcaRef.current;
    const nombre = nombreRef.current;
    if (!salida || !marca || !window.matchMedia("(max-width: 767px)").matches) return;
    const medir = () => {
      const tarjeta = marca.closest(".acc__tarjeta");
      const subida = tarjeta ? new DOMMatrixReadOnly(getComputedStyle(tarjeta).transform).m42 : 0;
      const r = marca.getBoundingClientRect();
      const x = r.left + r.width / 2 - window.innerWidth / 2;
      const y = r.top - subida + r.height / 2 - window.innerHeight / 2;
      salida.style.setProperty("--acc-dx", `${x.toFixed(1)}px`);
      salida.style.setProperty("--acc-dy", `${y.toFixed(1)}px`);
      if (nombre) salida.style.setProperty("--acc-corre", `${((8 + nombre.offsetWidth) / 2).toFixed(1)}px`);
    };
    medir();
    // La tarjeta cambia de alto después (llega el botón de Google, cargan las letras): se vuelve a medir
    const tarjeta = marca.closest(".acc__tarjeta");
    const observador = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    if (tarjeta && observador) observador.observe(tarjeta);
    void document.fonts?.ready.then(medir);
    window.addEventListener("resize", medir);
    return () => {
      observador?.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [entrada]);

  const congelado =
    Boolean(celular) && typeof cuadro === "number" && Number.isFinite(cuadro) && cuadro >= 0 && cuadro <= 10;
  const estilo = congelado ? ({ "--acc-cuadro": `${cuadro}s` } as CSSProperties) : undefined;

  return (
    <div
      className="acc"
      data-tema="oscuro"
      data-cel={celular}
      data-entrada={entrada}
      data-congelado={congelado ? "" : undefined}
      style={estilo}
    >
      <div className="acc__fondo-giro" aria-hidden="true">
        <FondoTopografico />
      </div>
      {entrada === "intro" ? (
        <div ref={salidaRef} className="acc__salida" aria-hidden="true">
          <span className="acc__salida-grupo">
            <Marca className="acc__marca-svg" />
            <span ref={nombreRef} className="acc__marca-nombre">
              Atendel
            </span>
          </span>
        </div>
      ) : null}
      <main id="contenido" tabIndex={-1} className="acc__centro" aria-labelledby={tituloId}>
        <section className="acc__tarjeta">
          <Link ref={marcaRef} href="/" className="acc__marca" aria-label={A.inicio}>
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
          {children}
          {pie ? <div className="acc__pie-tarjeta">{pie}</div> : null}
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
