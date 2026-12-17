"use client";

import { Fragment, useEffect, useState } from "react";
import { Icono, type NombreIcono } from "@/components/base/Iconos";
import { LOGO_APP } from "@/lib/conexiones/logos";
import type { PasoPanel } from "@/lib/pasos";
import { Enlace } from "./Piezas";
import { claseBoton } from "./piezas-estilo";

/**
 * Debajo de la caja del inicio (en la compu y en el celular, 17 dic, lo eligió el dueño):
 * - «Para empezar»: el siguiente primer paso con la línea de todos (los hechos en azul,
 *   el de ahora grande, los que faltan como puntitos). Solo mientras falte alguno.
 * - «Ten claro lo que viene en tu agenda»: propone conectar el calendario mientras no
 *   haya ninguna app conectada; «Ahora no» la quita en este aparato.
 * Con los pasos reales de la cuenta (lib/pasos.ts): nada inventado.
 */

const ICONO_PASO: Record<PasoPanel["id"], NombreIcono> = {
  equipo: "agentes",
  plantilla: "negocio",
  gmail: "correo",
  negocio: "documento",
  app: "enlace",
  chat: "mensaje",
  grupo: "usuarios",
};

const CLAVE_PROPUESTA = "atendel-propuesta-calendario";

export function ParaEmpezar({ pasos }: { pasos: PasoPanel[] }) {
  const siguiente = pasos.find((p) => !p.listo);
  const sinApp = pasos.some((p) => p.id === "app" && !p.listo);
  if (!siguiente && !sinApp) return null;
  const hechos = pasos.filter((p) => p.listo).length;
  return (
    <div className="pc-empezar">
      {siguiente ? (
        <Enlace href={siguiente.href} className="pc-empezar__tarjeta" aria-label={`Para empezar, ${hechos} de ${pasos.length}: ${siguiente.titulo}`}>
          <span className="pc-empezar__etq">
            Para empezar · <span className="cifras">{hechos} de {pasos.length}</span>
          </span>
          <span className="pc-empezar__titulo">{siguiente.titulo}</span>
          <span className="pc-empezar__linea" aria-hidden="true">
            {pasos.map((p, i) => {
              const estado = p.listo ? "listo" : p.id === siguiente.id ? "ahora" : "falta";
              return (
                <Fragment key={p.id}>
                  {i > 0 ? <span className="pc-empezar__une" data-gris={estado === "falta" ? "" : undefined} /> : null}
                  <span className="pc-empezar__paso" data-estado={estado}>
                    {estado === "falta" ? null : <Icono nombre={ICONO_PASO[p.id]} tam={estado === "ahora" ? 18 : 15} />}
                  </span>
                </Fragment>
              );
            })}
          </span>
          <span className="pc-empezar__detalle">{siguiente.detalle}</span>
        </Enlace>
      ) : null}
      {sinApp ? <PropuestaCalendario /> : null}
    </div>
  );
}

function PropuestaCalendario() {
  // Se lee en el navegador: hasta entonces no se ve (así no parpadea si ya dijiste «Ahora no»)
  const [ver, setVer] = useState(false);
  useEffect(() => {
    try {
      setVer(window.localStorage.getItem(CLAVE_PROPUESTA) !== "no");
    } catch {
      setVer(true);
    }
  }, []);
  if (!ver) return null;
  return (
    <section className="pc-propuesta" aria-labelledby="pc-propuesta-titulo">
      <span className="pc-propuesta__logos" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo */}
        <img src={LOGO_APP.google_calendar} alt="" width={24} height={24} />
        {/* eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo */}
        <img src={LOGO_APP.outlook_calendar} alt="" width={24} height={24} />
      </span>
      <h2 id="pc-propuesta-titulo" className="pc-propuesta__titulo">
        Ten claro lo que viene en tu agenda
      </h2>
      <p className="pc-propuesta__texto">Conecta tu calendario: busco horarios libres y evito choques.</p>
      <div className="pc-propuesta__botones">
        <button
          type="button"
          className={claseBoton("suave")}
          onClick={() => {
            setVer(false);
            try {
              window.localStorage.setItem(CLAVE_PROPUESTA, "no");
            } catch {
              /* sin almacenamiento: solo se esconde ahora */
            }
          }}
        >
          Ahora no
        </button>
        <Enlace href="/panel?conectar=google_calendar" className={claseBoton("principal")}>
          Conectar calendario
        </Enlace>
      </div>
    </section>
  );
}
