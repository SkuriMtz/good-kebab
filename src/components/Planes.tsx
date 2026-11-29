import Link from "next/link";
import { Boton } from "./base/Boton";
import { Etiqueta } from "./base/Etiqueta";
import { Icono } from "./base/Iconos";
import { BotonLista } from "./inicio-dala/BotonLista";
import { planesDe, t, type Idioma } from "@/i18n";
import type { Plan } from "@/lib/planes";

const NOMBRE_CORTO: Record<Plan["id"], string> = { free: "Free", one: "One", max: "Max" };

/**
 * Los planes de src/lib/planes.ts en UN solo panel de vidrio, con dos tarjetas:
 * - Free, el único que se usa hoy: resaltado con sutileza (filo #8c93fb arriba y una capa más
 *   de vidrio), con el único botón principal, «Empieza gratis» (lleva a crear la cuenta).
 * - Los planes de pago (One y Max) juntos y sin precio: «Muy pronto», lo que traerá cada uno
 *   (de planes.ts) y un solo botón, «Avísame cuando abra», a la lista de espera.
 * En compu las filas (cabeza, precio, equipo, lo que incluye y botón) quedan alineadas entre las
 * dos tarjetas (subgrid). No hay ningún botón que cambie el plan de una cuenta.
 */
export function Planes({
  hrefLista = "/lista",
  nivelTitulo = 3,
  idioma = "es",
  variante = "normal",
}: {
  /** A dónde lleva «Avísame cuando abra» fuera del inicio (en el inicio, abre la lista ahí mismo). */
  hrefLista?: string;
  nivelTitulo?: 2 | 3;
  idioma?: Idioma;
  /** "inicio": con el estilo del inicio (negro, líneas finas, violeta solo en los botones). */
  variante?: "normal" | "inicio";
}) {
  const Titulo = `h${nivelTitulo}` as "h2" | "h3";
  const T = t(idioma).tarjetasPlanes;
  const inicio = variante === "inicio";
  const planes = planesDe(idioma);
  const free = planes.find((p) => p.id === "free") ?? planes[0];
  const pagos = planes.filter((p) => p.id !== "free");
  const incluye = (lista: string[]) => (
    <ul className="plan__incluye">
      {lista.map((x) => (
        <li key={x}>
          <Icono nombre="check" tam={16} tono={inicio ? undefined : "cielo"} />
          <span>{x}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <ol className={`planes planes--dos${inicio ? " planes--inicio" : ""}`} aria-label={T.aria}>
      <li className="plan plan--hoy" aria-labelledby="plan-free">
        <div className="plan__cabeza">
          <Etiqueta tono={inicio ? "tenue" : "cielo"}>{T.disponibleHoy}</Etiqueta>
          <Titulo id="plan-free" className="plan__nombre">
            <span className="sr-only">Atendel </span>
            {NOMBRE_CORTO.free}
          </Titulo>
        </div>
        <div className="plan__precio">
          <p className="plan__monto">{free.precio}</p>
          <p className="t-cuerpo">{free.resumen}</p>
        </div>
        <div className="plan__equipo">
          <p className="plan__cuatro">{T.incluyeCuatro}</p>
        </div>
        {incluye(free.incluye)}
        <div className="plan__accion">
          {inicio ? (
            <Link href="/crear-cuenta" className="boton-lista plan__boton">
              <span className="boton-lista__texto">{T.empiezaGratis}</span>
            </Link>
          ) : (
            <Boton href="/crear-cuenta" tam="grande" bloque>
              {T.empiezaGratis}
            </Boton>
          )}
          <p className="t-caption">{T.sinContrasena}</p>
        </div>
      </li>

      <li className="plan plan--pago" aria-labelledby="plan-pago">
        <div className="plan__cabeza">
          <Etiqueta tono="tenue">{T.pagoEtiqueta}</Etiqueta>
          <Titulo id="plan-pago" className="plan__nombre">
            <span className="sr-only">Atendel </span>
            {T.pagoNombre}
          </Titulo>
        </div>
        <div className="plan__precio">
          <p className="plan__monto plan__monto--pronto">{T.proximamente}</p>
          <p className="t-cuerpo">{T.pagoResumen}</p>
        </div>
        <div className="plan__equipo">
          <p className="plan__cuatro">{T.incluyeCuatro}</p>
        </div>
        <div className="plan__pagos">
          {pagos.map((p) => (
            <div key={p.id} className="plan__pago">
              <p className="plan__pago-nombre">
                {NOMBRE_CORTO[p.id]}
                <span>{p.uso}</span>
              </p>
              {incluye(p.incluye)}
            </div>
          ))}
        </div>
        <div className="plan__accion">
          {inicio ? (
            <BotonLista className="boton-lista--contorno plan__boton">{T.avisame}</BotonLista>
          ) : (
            <Boton href={hrefLista} variante="fantasma" tam="grande" bloque>
              {T.avisame}
            </Boton>
          )}
          <p className="t-caption">{T.porAnunciar}</p>
        </div>
      </li>
    </ol>
  );
}
