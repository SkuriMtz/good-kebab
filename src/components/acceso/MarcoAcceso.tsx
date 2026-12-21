"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Marca } from "@/components/Logo";
import { useIdioma } from "@/i18n/Idioma";
import { FondoTopografico } from "./FondoTopografico";
import { BordeHoja, ListonesAcceso } from "./ListonesAcceso";

/** Cómo luce la cabecera en celular: la de entrar o la de crear cuenta (los listones giran a la esquina). */
export type PoseCelular = "entrar" | "crear";

/**
 * La última página de acceso que se vio en celular y cuándo se cerró. Si la
 * siguiente abre enseguida (de «Entra» a «Crea una» o al revés, sin recargar),
 * no se repite la entrada completa: los listones solo giran de una pose a la
 * otra, como en el video. En el servidor y en la primera carga siempre es null.
 */
let ultima: { pose: PoseCelular; cuando: number } | null = null;

/** Cómo arranca la página en celular: la entrada completa, el giro de una pose a otra, o quieta. */
function arranque(celular: PoseCelular | undefined, intro: boolean) {
  if (!celular) return { entrada: undefined, desde: undefined };
  const reciente =
    ultima && typeof performance !== "undefined" && performance.now() - ultima.cuando < 1500 ? ultima : null;
  if (reciente && reciente.pose !== celular) return { entrada: "cambio", desde: reciente.pose };
  return { entrada: intro && !reciente ? "intro" : "quieto", desde: undefined };
}

/**
 * El marco de las páginas de acceso (entrar, crear cuenta, 404 y 500):
 * fondo oscuro a pantalla completa con listones de fragmentos, una tarjeta
 * oscura al centro (la marca, el título y lo que traiga) y, abajo, los
 * enlaces discretos. Estas páginas son SIEMPRE oscuras, también en modo
 * claro (data-tema="oscuro" vuelve a poner los colores oscuros aquí).
 *
 * Con `celular` (entrar, crear cuenta y completar), en pantallas de hasta
 * 767 px cambia a la entrada del video del dueño (21 dic): color de arranque,
 * la marca se arma al centro, sube a la esquina, los listones barren y la hoja
 * con el formulario sube desde abajo (todo en acceso.css, empieza con el primer
 * cuadro). En compu no cambia.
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
  /** En celular: la entrada del video, con la cabecera de esta pose. */
  celular?: PoseCelular;
  /** En celular: si se ve la entrada completa (no al volver con un error). */
  intro?: boolean;
  /** Solo para revisar la animación: congela la entrada en este segundo (?cuadro=1.8). */
  cuadro?: number;
}) {
  const { d } = useIdioma();
  const A = d.acceso;

  // Se decide una sola vez, al abrir (si no, al escribir se volvería a calcular)
  const [{ entrada, desde }] = useState(() => arranque(celular, intro));

  useEffect(() => {
    if (!celular) return;
    return () => {
      ultima = { pose: celular, cuando: performance.now() };
    };
  }, [celular]);

  const congelado =
    Boolean(celular) && typeof cuadro === "number" && Number.isFinite(cuadro) && cuadro >= 0 && cuadro <= 10;
  const estilo = congelado ? ({ "--acc-cuadro": `${cuadro}s` } as CSSProperties) : undefined;

  return (
    <div
      className="acc"
      data-tema="oscuro"
      data-cel={celular}
      data-entrada={entrada}
      data-desde={desde}
      data-congelado={congelado ? "" : undefined}
      style={estilo}
    >
      <FondoTopografico />
      <main id="contenido" tabIndex={-1} className="acc__centro" aria-labelledby={tituloId}>
        <section className="acc__tarjeta">
          <div className="acc__cabeza">
            {celular ? <ListonesAcceso /> : null}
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
            {celular ? <BordeHoja /> : null}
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
