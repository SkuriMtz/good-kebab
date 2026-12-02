import type { CSSProperties, ReactNode } from "react";
import { Marca } from "@/components/Logo";
import { Icono } from "@/components/base/Iconos";
import { AGENTE_POR_ID, type IdAgente } from "@/lib/agentes";
import { AvatarAgente } from "./Mensajes";
import { Enlace } from "./Piezas";
import { retrasoEscalon } from "./piezas-estilo";

/**
 * «Hoy»: lo que hay debajo del saludo y la caja de Atendel, en una sola
 * columna, con filas y líneas finas (como la Agenda):
 * - Primeros pasos: solo mientras falte alguno, con su avance.
 * - Para aprobar: lo que requiere tu aprobación (máximo 5 filas; lo demás, en la Bandeja).
 * - Lo que viene: las próximas corridas de tus Rutinas y tu agenda.
 * - Lo que ya hice: lo último que se terminó, con quién lo hizo.
 * - Tu equipo hoy: en qué anda cada uno (se pasa armado en `equipo`).
 * Los agentes trabajan «en la cocina»: aquí solo se ven como la firma chica
 * de quién preparó o hizo cada cosa. Sin datos que inventar: lo mismo sirve
 * para /panel (datos reales) y /pruebalo (ejemplo).
 */

export type FilaTeNecesita = {
  id: string;
  titulo: string;
  detalle?: string;
  /** Quién lo preparó; sin agente, la firma es Atendel. */
  agente?: IdAgente;
  href: string;
};
export type FilaViene = { id: string; titulo: string; cuando: string };
export type FilaHecha = { id: string; titulo: string; agente: IdAgente; hace: string; href?: string };
export type PasoHoy = { id: string; titulo: string; detalle?: string; href: string; listo: boolean };
/** Lo de cada empleado en «Tu equipo hoy». */
export type EmpleadoHoy = { agente: IdAgente; trabajando: string | null; hoy: number };

/** La firma chica: el personaje y su nombre (o el logo de Atendel si no es de un agente). */
export function Firma({ agente }: { agente?: IdAgente }) {
  return (
    <span className="pc-hoy__firma">
      {agente ? <AvatarAgente agente={agente} tam={18} /> : <Marca className="pc-hoy__marca" />}
      <span>{agente ? AGENTE_POR_ID[agente].nombre : "Atendel"}</span>
    </span>
  );
}

const MAX_FILAS = 5;
const MAX_HECHO = 3;
const entra = (i: number) => ({ "--d": `${retrasoEscalon(i)}ms` }) as CSSProperties;

export function Hoy({
  teNecesita,
  total,
  hrefTeNecesita,
  viene,
  hrefPiloto,
  hrefCitas,
  hecho,
  hrefHecho,
  pasos = [],
  equipo,
}: {
  /** Los primeros pasos (hechos y por hacer): el bloque se ve mientras falte alguno. */
  pasos?: PasoHoy[];
  /** «Tu equipo hoy» (TuEquipoHoy), al final. */
  equipo?: ReactNode;
  teNecesita: FilaTeNecesita[];
  /** Cuánto espera en total (puede ser más que las filas que se ven). */
  total: number;
  hrefTeNecesita: string;
  viene: FilaViene[];
  hrefPiloto: string;
  hrefCitas: string;
  hecho: FilaHecha[];
  hrefHecho: string;
}) {
  const filas = teNecesita.slice(0, MAX_FILAS);
  const hechos = pasos.filter((p) => p.listo).length;
  const faltan = pasos.filter((p) => !p.listo);
  return (
    <div className="pc-hoy">
      {faltan.length ? (
        <section className="pc-hoy__bloque pc-hoy-pasos" aria-labelledby="pc-hoy-pasos">
          <header className="pc-hoy__cabeza">
            <h2 id="pc-hoy-pasos" className="pc-hoy__titulo">
              Primeros pasos
              <span className="pc-hoy__cuenta cifras">
                {hechos} de {pasos.length}
              </span>
            </h2>
          </header>
          <span className="pc-hoy-pasos__barra" aria-hidden="true">
            <span style={{ transform: `scaleX(${pasos.length ? hechos / pasos.length : 0})` }} />
          </span>
          <ul className="pc-hoy__filas">
            {faltan.map((p, i) => (
              <li key={p.id} className="pc-entra" style={entra(i)}>
                <Enlace href={p.href} className="pc-hoy__fila">
                  <span className="pc-hoy__textos">
                    <span className="pc-hoy__que">{p.titulo}</span>
                    {p.detalle ? <span className="pc-hoy__detalle">{p.detalle}</span> : null}
                  </span>
                  <Icono nombre="chevron-derecha" tam={16} />
                </Enlace>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="pc-hoy__bloque" aria-labelledby="pc-hoy-necesita">
        <header className="pc-hoy__cabeza">
          <h2 id="pc-hoy-necesita" className="pc-hoy__titulo">
            Para aprobar
            {total > 0 ? <span className="pc-hoy__cuenta cifras">{total}</span> : null}
          </h2>
          {total > 0 ? (
            <Enlace href={hrefTeNecesita} className="pc-hoy__ver">
              Ver todo ({total})
            </Enlace>
          ) : null}
        </header>
        {filas.length ? (
          <ul className="pc-hoy__filas">
            {filas.map((f, i) => (
              <li key={f.id} className="pc-entra" style={entra(i)}>
                <Enlace href={f.href} className="pc-hoy__fila">
                  <span className="pc-hoy__textos">
                    <span className="pc-hoy__que">{f.titulo}</span>
                    {f.detalle ? <span className="pc-hoy__detalle">{f.detalle}</span> : null}
                  </span>
                  <Firma agente={f.agente} />
                </Enlace>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pc-hoy__vacio">
            <Icono nombre="check" tam={16} trazo={2} />
            No hay pendientes de aprobación.
          </p>
        )}
      </section>

      <section className="pc-hoy__bloque" aria-labelledby="pc-hoy-viene">
        <header className="pc-hoy__cabeza">
          <h2 id="pc-hoy-viene" className="pc-hoy__titulo">
            Lo que viene
          </h2>
          <Enlace href={hrefPiloto} className="pc-hoy__ver">
            Ver rutinas
          </Enlace>
        </header>
        <ul className="pc-hoy__filas">
          {viene.map((f, i) => (
            <li key={f.id} className="pc-entra" style={entra(i)}>
              <Enlace href={hrefPiloto} className="pc-hoy__fila">
                <span className="pc-hoy__textos">
                  <span className="pc-hoy__que">{f.titulo}</span>
                  <span className="pc-hoy__detalle">{f.cuando}</span>
                </span>
              </Enlace>
            </li>
          ))}
          <li className="pc-entra" style={entra(viene.length)}>
            <Enlace href={hrefCitas} className="pc-hoy__fila">
              <span className="pc-hoy__textos">
                <span className="pc-hoy__que">Ver tu agenda de hoy</span>
              </span>
              <Icono nombre="chevron-derecha" tam={16} />
            </Enlace>
          </li>
        </ul>
        {!viene.length ? <p className="pc-hoy__nota">Aún no hay nada programado. Pídele a Atendel algo como «cada lunes revisa mis ventas».</p> : null}
      </section>

      <section className="pc-hoy__bloque" aria-labelledby="pc-hoy-hecho">
        <header className="pc-hoy__cabeza">
          <h2 id="pc-hoy-hecho" className="pc-hoy__titulo">
            Lo que ya hice
          </h2>
          {hecho.length ? (
            <Enlace href={hrefHecho} className="pc-hoy__ver">
              Ver todo
            </Enlace>
          ) : null}
        </header>
        {hecho.length ? (
          <ul className="pc-hoy__filas">
            {hecho.slice(0, MAX_HECHO).map((f, i) => {
              const dentro = (
                <>
                  <span className="pc-hoy__textos">
                    <span className="pc-hoy__que">{f.titulo}</span>
                    <span className="pc-hoy__detalle">{f.hace}</span>
                  </span>
                  <Firma agente={f.agente} />
                </>
              );
              return (
                <li key={f.id} className="pc-entra" style={entra(i)}>
                  {f.href ? (
                    <Enlace href={f.href} className="pc-hoy__fila">
                      {dentro}
                    </Enlace>
                  ) : (
                    <div className="pc-hoy__fila pc-hoy__fila--quieta">{dentro}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="pc-hoy__vacio">Todavía no he terminado nada. Pídeme algo arriba.</p>
        )}
      </section>

      {equipo}
    </div>
  );
}

/** «Tu equipo hoy»: en qué anda cada empleado (trabajando, lo que terminó hoy o disponible). */
export function TuEquipoHoy({ equipo, href }: { equipo: EmpleadoHoy[]; href: string }) {
  return (
    <section className="pc-hoy__bloque pc-hoy-equipo" aria-labelledby="pc-hoy-equipo">
      <header className="pc-hoy__cabeza">
        <h2 id="pc-hoy-equipo" className="pc-hoy__titulo">
          Tu equipo hoy
        </h2>
        <Enlace href={href} className="pc-hoy__ver">
          Ver a tu equipo
        </Enlace>
      </header>
      <ul className="pc-hoy-equipo__lista">
        {equipo.map((e, i) => (
          <li key={e.agente} className="pc-entra" style={entra(i)}>
            <Enlace href={href} className="pc-hoy-equipo__ficha">
              <AvatarAgente agente={e.agente} tam={28} />
              <span className="pc-hoy__textos">
                <span className="pc-hoy__que">{AGENTE_POR_ID[e.agente].nombre}</span>
                <span className="pc-hoy__detalle">
                  {e.trabajando ? (
                    <>
                      <i className="pc-hoy-equipo__punto" aria-hidden="true" />
                      {e.trabajando}
                    </>
                  ) : e.hoy ? (
                    `Terminó ${e.hoy} ${e.hoy === 1 ? "cosa" : "cosas"} hoy`
                  ) : (
                    "Disponible"
                  )}
                </span>
              </span>
            </Enlace>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** «hace 5 min», «hace 3 h», «ayer», «12 nov»: lo corto que cabe en una línea gris. */
export function haceTexto(iso: string, ahora: number, zona = "America/Mexico_City") {
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 60_000));
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  if (min < 60 * 24) return `hace ${Math.round(min / 60)} h`;
  const dia = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date(t));
  if (dia(Date.parse(iso)) === dia(ahora - 86_400_000)) return "ayer";
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: zona }).format(new Date(iso)).replace(".", "");
}
