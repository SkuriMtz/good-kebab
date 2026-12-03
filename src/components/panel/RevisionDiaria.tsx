"use client";

import { useState } from "react";
import { Icono } from "@/components/base/Iconos";
import { AGENTE_POR_ID } from "@/lib/agentes";
import type { IdPlan } from "@/lib/planes";
import { AvatarAgente } from "./Mensajes";
import { Enlace, claseBoton } from "./Piezas";

/**
 * La revisión diaria: cada día, a la hora que elegiste, cada agente revisó
 * su parte y dejó lo que falta (lo arma la base de datos, migración 0015).
 * Arriba de la Oficina. "Revisar ahora" la vuelve a hacer al momento.
 */

export { partesDe, type DatosRevision, type FaltaRevision, type ParteRevision } from "./revision";
import type { DatosRevision } from "./revision";

const formatoDia = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function RevisionDiaria({
  revision,
  hoy,
  hora,
  activa,
  alRevisar,
  hrefAjustes,
  zona,
  plan,
}: {
  /** La zona horaria de la cuenta (la misma en el servidor y en el navegador). */
  zona: string;
  revision: DatosRevision | null;
  /** AAAA-MM-DD de hoy en la zona de la cuenta. */
  hoy: string;
  /** La hora elegida en Ajustes ("08:00"). */
  hora: string;
  activa: boolean;
  /** Vuelve a revisar al momento; devuelve un error o null. */
  alRevisar: () => Promise<string | null> | string | null;
  hrefAjustes: string;
  /** En Free la revisión diaria no viene: se dice en qué plan está. */
  plan: IdPlan;
}) {
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deHoy = revision?.fecha === hoy;
  const formatoHora = new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit", hourCycle: "h23", timeZone: zona });
  const titulo = revision ? `${deHoy ? "Revisión de hoy" : `Revisión del ${formatoDia.format(new Date(`${revision.fecha}T12:00:00Z`))}`} · ${formatoHora.format(new Date(revision.creado))}` : "Revisión diaria";

  async function revisar() {
    setRevisando(true);
    setError(null);
    const e = await alRevisar();
    setRevisando(false);
    if (e) setError(e);
  }

  if (plan === "free")
    return (
      <section className="pc-revision" aria-labelledby="pc-revision-titulo">
        <div className="pc-revision__cabeza">
          <h2 id="pc-revision-titulo" className="pc-revision__titulo">
            Revisión diaria
          </h2>
        </div>
        <p className="pc-revision__resumen">
          La revisión diaria está en One. <Enlace href="/precios">Ver los planes</Enlace>
        </p>
      </section>
    );

  // Una línea por agente con lo que le falta
  const conFaltas = revision?.partes.filter((p) => p.faltan.length) ?? [];
  return (
    <section className="pc-revision" aria-labelledby="pc-revision-titulo">
      <div className="pc-revision__cabeza">
        <h2 id="pc-revision-titulo" className="pc-revision__titulo">
          {titulo}
        </h2>
        <button type="button" className={claseBoton("borde", true)} onClick={revisar} disabled={revisando}>
          <Icono nombre="recargar" tam={14} />
          {revisando ? "Revisando…" : "Revisar ahora"}
        </button>
      </div>
      {error ? (
        <p className="pc-citas-aviso pc-citas-aviso--error" role="alert">
          <Icono nombre="alerta" tam={16} />
          {error}
        </p>
      ) : null}
      {conFaltas.length ? (
        <ul className="pc-revision__lineas">
          {conFaltas.map((p) => (
            <li key={p.agente}>
              <Enlace href={p.faltan[0].href} className="pc-revision__linea">
                <AvatarAgente agente={p.agente} tam={18} />
                <span className="pc-revision__linea-texto">
                  <strong>{AGENTE_POR_ID[p.agente].nombre}:</strong> {p.faltan.map((f) => f.texto.replace(/\.$/, "")).join(" · ")}
                </span>
                <Icono nombre="chevron-derecha" tam={14} />
              </Enlace>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pc-revision__resumen">
          {revision ? "Todo en orden: no falta nada." : activa ? `Tu equipo revisa todo solo, cada día a las ${hora}. La primera revisión llega a esa hora.` : "La revisión diaria está apagada."}
        </p>
      )}
      <p className="pc-revision__pie">
        {activa ? `Revisan solos cada día a las ${hora}, aunque no entres. ` : "Puedes prenderla para que revisen solos cada día. "}
        <Enlace href={hrefAjustes}>{activa ? "Cambiar la hora" : "Prenderla"}</Enlace>
      </p>
    </section>
  );
}
