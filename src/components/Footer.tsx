import Link from "next/link";
import { BotonTema } from "./BotonTema";
import { Marca } from "./Logo";
import { legalesPie, menuSitio } from "./sitio/menu-sitio";
import { t } from "@/i18n";
import { BotonIdioma } from "@/i18n/Idioma";
import { idiomaServidor } from "@/i18n/servidor";
import { CORREO_CONTACTO } from "@/lib/sitio";

/**
 * Pie del sitio (como el pie grande de un sitio de producto): a la izquierda la
 * marca, una línea de qué es Atendel y cómo escribirnos; a la derecha una
 * columna por cada desplegable de la barra (Agentes, Cómo se usa, Precios,
 * Ayuda) y Legal. Abajo, la franja con el año, Entrar, el idioma y el tema.
 * Salen de los mismos datos que la barra (src/components/sitio/menu-sitio.ts).
 */
export async function Footer() {
  const idioma = await idiomaServidor();
  const d = t(idioma);
  const { grupos, pie } = menuSitio(idioma);
  const columnas = [
    ...grupos.map((g) => ({ id: g.id, titulo: g.etiqueta, enlaces: [g.arriba, ...g.secciones.flatMap((s) => s.items), ...(g.id === "agentes" && g.abajo ? [{ ...g.abajo, titulo: d.barra.pruebalo }] : [])] })),
    { id: "legal", titulo: pie.legal, enlaces: legalesPie(idioma) },
  ]
    // Cada enlace una sola vez (el correo ya va junto a la marca)
    .map((c, _, todas) => ({ ...c, enlaces: c.enlaces.filter((l) => !l.href.startsWith("mailto:") && !(c.id !== "legal" && todas.some((o) => o.id === "legal" && o.enlaces.some((x) => x.href === l.href)))) }));
  return (
    <footer className="pie-sitio">
      <div className="pie-sitio__arriba">
        <div className="pie-sitio__marca">
          <Link href="/" className="pie-sitio__logo" aria-label={d.barra.inicio}>
            <Marca className="pie-sitio__logo-marca" />
            <span aria-hidden="true">Atendel</span>
          </Link>
          <p className="pie-sitio__lema">{pie.lema}</p>
          <a href={`mailto:${CORREO_CONTACTO}`} className="pie-sitio__enlace">
            {pie.escribe}: {CORREO_CONTACTO}
          </a>
          <p className="pie-sitio__sello">{d.pie.sello}</p>
        </div>

        <nav className="pie-sitio__columnas" aria-label={d.pie.aria}>
          {columnas.map((c) => (
            <div key={c.id} className="pie-sitio__columna">
              <h2 className="pie-sitio__titulo" id={`pie-${c.id}`}>
                {c.titulo}
              </h2>
              <ul className="pie-sitio__lista" aria-labelledby={`pie-${c.id}`}>
                {c.enlaces.map((l) => (
                  <li key={l.href + l.titulo}>
                    {l.href.startsWith("mailto:") ? (
                      <a href={l.href} className="pie-sitio__enlace">
                        {l.titulo}
                      </a>
                    ) : (
                      <Link href={l.href} className="pie-sitio__enlace">
                        {l.titulo}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="pie-sitio__franja">
        <div className="pie-sitio__franja-fila">
          <div className="pie-sitio__legal">
            <Marca className="pie-sitio__franja-marca" />
            <p className="pie-sitio__derechos">© {new Date().getFullYear()} Atendel</p>
            <p className="pie-sitio__derechos">{pie.derechos}</p>
            <ul className="pie-sitio__franja-enlaces" aria-label={d.pie.franja}>
              <li>
                <Link href="/entrar" className="pie-sitio__enlace pie-sitio__enlace--chico">
                  {d.barra.entrar}
                </Link>
              </li>
            </ul>
          </div>
          <div className="pie-sitio__ajustes">
            <BotonIdioma />
            <BotonTema variante="selector" />
          </div>
        </div>
      </div>
    </footer>
  );
}
