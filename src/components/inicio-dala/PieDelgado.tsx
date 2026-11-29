import Link from "next/link";
import { BotonTema } from "@/components/BotonTema";
import { textosServidor } from "@/i18n/servidor";
import { legalesCompletos } from "@/lib/legal";

/** Lo que no cabe en la barra de arriba (Para quién es, Apps y Descargar) va primero. */
const ENLACES = [
  { href: "/para-quien-es", id: "paraQuien" },
  { href: "/apps", id: "apps" },
  { href: "/descargar", id: "descargar" },
  { href: "/agentes", id: "agentes" },
  { href: "/precios", id: "precios" },
  { href: "/preguntas", id: "preguntas" },
  { href: "/contacto", id: "contacto" },
] as const;

const ENLACES_LEGALES = [
  { href: "/privacidad", id: "privacidad" },
  { href: "/terminos", id: "terminos" },
  { href: "/cookies", id: "cookies" },
  { href: "/privacy", id: "centro" },
] as const;

/**
 * El pie delgado del inicio, como el del video: una línea casi invisible
 * arriba, el aviso a la izquierda, los enlaces en mayúsculas al centro y,
 * en lugar de redes sociales, el botón del tema a la derecha.
 */
export async function PieDelgado() {
  const d = await textosServidor();
  const enlaces = legalesCompletos() ? [...ENLACES, ...ENLACES_LEGALES] : ENLACES;
  // Apps y Descargar se llaman igual que en la barra
  const texto = (id: (typeof enlaces)[number]["id"]) => (id === "apps" || id === "descargar" ? d.barra[id] : d.pie[id]);
  return (
    <footer className="pie-delgado">
      <p className="pie-delgado__aviso">© Atendel</p>
      <nav aria-label={d.pie.aria} className="pie-delgado__nav">
        <ul className="pie-delgado__lista">
          {enlaces.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className="pie-delgado__enlace">
                {texto(e.id)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <BotonTema className="pie-delgado__tema" />
    </footer>
  );
}
