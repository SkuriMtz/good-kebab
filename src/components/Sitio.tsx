import type { ReactNode } from "react";
import { Barra } from "./Barra";
import { Footer } from "./Footer";
import { Escena } from "./escena/Escena";
import { ScrollSuave } from "./escena/ScrollSuave";
import { Escena3D } from "./escena3d/Escena3D";
import { CierreMarca } from "./inicio-dala/CierreMarca";
import { DialogoLista } from "./inicio-dala/DialogoLista";
import { FondoInicio } from "./inicio-dala/FondoInicio";
import type { PaginaCierre } from "./inicio-dala/frasesCierre";

/**
 * El marco de cada página pública: los fragmentos de fondo (fijos: solo se
 * mueve el contenido), la barra, el contenido y el pie. Los agentes ya no se
 * abren en una ventana: cada uno tiene su página (/agentes/lola).
 * - `fondo="particulas"` (por defecto): la escena de triangulitos, sobria y
 *   discreta (opacidad baja y casi invisible detrás del texto, lecciones 7, 11 y 13).
 * - `fondo="3d"`: la escena 3D completa (hoy ninguna página la usa).
 * - `fondo="ninguno"`: la página pone su propia escena.
 * - `fondo="figuras"`: el inicio por escenas (como la versión 7): la figura
 *   de triangulitos cambia de forma según la sección (data-escena), en su
 *   versión sobria.
 * - `fondo="inicio"`: el inicio igual a los videos de referencia: el fondo
 *   de figuras que sigue las 8 escenas (FondoInicio), el scroll suave del
 *   video (Lenis lerp 0.08), la barra encima del contenido y el pie delgado.
 * - `cierre`: al final, el cierre del inicio («Deja que Atendel lo haga» y el botón de la
 *   lista, sin la marca de fragmentos) y el pie delgado del inicio, en lugar del pie grande.
 *   Con el nombre de la página (p. ej., `cierre="precios"`), la primera frase es la suya.
 * - `pieDelgado`: se aceptaba para el pie delgado; ahora todas las páginas llevan el pie grande.
 * El pie siempre llega abajo, aunque la página sea corta. La barra es la
 * misma en todas las páginas públicas y «Avísame cuando abra» (los planes de
 * pago) abre la lista de espera ahí mismo (DialogoLista).
 */
export function Sitio({
  children,
  fondo = "particulas",
  cierre = false,
  pieDelgado = false,
}: {
  children: ReactNode;
  fondo?: "particulas" | "3d" | "ninguno" | "figuras" | "inicio";
  cierre?: boolean | PaginaCierre;
  pieDelgado?: boolean;
}) {
  const inicio = fondo === "inicio";
  return (
    <div className={`sitio sitio--${fondo}${cierre || pieDelgado ? " sitio--con-cierre" : ""}`}>
      {fondo === "3d" ? <Escena3D /> : inicio ? <FondoInicio /> : fondo === "particulas" || fondo === "figuras" ? <Escena sobrio /> : null}
      <ScrollSuave lerp={inicio ? 0.08 : undefined} />
      <Barra inicio={inicio} />
      <main id="contenido" tabIndex={-1} className="sitio__contenido sobre-escena">
        {children}
        {cierre ? <CierreMarca pagina={cierre === true ? undefined : cierre} /> : null}
      </main>
      {/* El pie grande en todas las páginas (con las mismas secciones que la barra) */}
      <div className="sobre-escena">
        <Footer />
      </div>
      <DialogoLista />
    </div>
  );
}
