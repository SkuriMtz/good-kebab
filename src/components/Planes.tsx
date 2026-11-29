import Link from "next/link";
import { CarruselPlanes } from "./CarruselPlanes";
import { Boton } from "./base/Boton";
import { Etiqueta } from "./base/Etiqueta";
import { Icono } from "./base/Iconos";
import { BotonLista } from "./inicio-dala/BotonLista";
import { planesDe, t, type Idioma } from "@/i18n";
import type { Plan } from "@/lib/planes";

const NOMBRE_CORTO: Record<Plan["id"], string> = { free: "Free", one: "One", max: "Max" };

/**
 * Los tres planes (Free, One y Max) de src/lib/planes.ts en un solo panel:
 * - Free, el único que se usa hoy: resaltado con sutileza (filo arriba y una capa más de vidrio),
 *   con el único botón principal, «Empieza gratis» (lleva a crear la cuenta).
 * - One y Max, sin precio todavía: «Muy pronto», lo que traerá cada uno y «Avísame cuando abra»
 *   (la lista de espera).
 * En compu van los tres juntos, con las filas alineadas entre columnas (subgrid). En el celular,
 * uno a la vez, con flechas y los nombres arriba (CarruselPlanes). Ningún botón cambia el plan de
 * una cuenta.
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
  return (
    <CarruselPlanes nombres={planes.map((p) => NOMBRE_CORTO[p.id])} textos={{ region: T.aria, anterior: T.anterior, siguiente: T.siguiente }}>
      <ol className={`planes${inicio ? " planes--inicio" : ""}`} aria-label={T.aria}>
        {planes.map((p) => {
          const hoy = p.id === "free";
          return (
            <li key={p.id} className={`plan${hoy ? " plan--hoy" : ""}`} aria-labelledby={`plan-${p.id}`}>
              <div className="plan__cabeza">
                <Etiqueta tono={hoy && !inicio ? "cielo" : "tenue"}>{hoy ? T.disponibleHoy : T.nivel(p.nivel)}</Etiqueta>
                <Titulo id={`plan-${p.id}`} className="plan__nombre">
                  <span className="sr-only">Atendel </span>
                  {NOMBRE_CORTO[p.id]}
                </Titulo>
              </div>

              <div className="plan__precio">
                <p className={`plan__monto${p.precio ? "" : " plan__monto--pronto"}`}>{p.precio ?? T.proximamente}</p>
                <p className="t-cuerpo">{p.resumen}</p>
              </div>

              <div className="plan__equipo">
                <p className="plan__cuatro">{T.incluyeCuatro}</p>
              </div>

              <ul className="plan__incluye">
                {p.incluye.map((x) => (
                  <li key={x}>
                    <Icono nombre="check" tam={16} tono={inicio ? undefined : "cielo"} />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>

              <div className="plan__accion">
                {hoy ? (
                  inicio ? (
                    <Link href="/crear-cuenta" className="boton-lista plan__boton">
                      <span className="boton-lista__texto">{T.empiezaGratis}</span>
                    </Link>
                  ) : (
                    <Boton href="/crear-cuenta" tam="grande" bloque>
                      {T.empiezaGratis}
                    </Boton>
                  )
                ) : inicio ? (
                  <BotonLista className="boton-lista--contorno plan__boton">{T.avisame}</BotonLista>
                ) : (
                  <Boton href={hrefLista} variante="fantasma" tam="grande" bloque>
                    {T.avisame}
                  </Boton>
                )}
                <p className="t-caption">{hoy ? T.sinContrasena : T.porAnunciar}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </CarruselPlanes>
  );
}
