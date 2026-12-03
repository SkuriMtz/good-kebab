"use client";

import type { ReactNode } from "react";
import { MAX_DOCUMENTOS_POR_PLAN, MAX_MB_DOCUMENTOS_POR_PLAN } from "@/lib/nucleo-tipos";
import type { IdPlan } from "@/lib/planes";
import { Icono, type NombreIcono } from "@/components/base/Iconos";
import { Enlace, TituloSeccion } from "../Piezas";
import { Seccion } from "../Secciones";
import { AppsNegocio } from "./Apps";
import { MemoriaNegocio, ProcesosNegocio, ReglasNegocio } from "./Cerebro";
import { DocumentosNegocio } from "./Documentos";
import { useFuenteNegocio } from "./fuente";
import { PerfilNegocioVista } from "./Perfil";
import { PESTANAS_NEGOCIO, type PestanaNegocio } from "./pestanas";

export { PESTANAS_NEGOCIO, pestanaDe, type PestanaNegocio } from "./pestanas";

const ETIQUETAS: Record<PestanaNegocio, string> = { "como-va": "Cómo va", perfil: "Perfil y documentos", reglas: "Reglas", memoria: "Memoria", apps: "Apps" };
const ICONOS: Record<PestanaNegocio, NombreIcono> = { "como-va": "grafica", perfil: "documento", reglas: "escudo", memoria: "estrella", apps: "enlace" };

/**
 * Tu negocio (?vista=negocio&tab=como-va|perfil|reglas|memoria|apps), con 5 pestañas:
 * - Cómo va: las cifras y gráficas del negocio (`comoVa`, lo arma la página con sus datos).
 * - Perfil y documentos: lo que Atendel sabe de tu negocio y los archivos que le subiste.
 * - Reglas: tus reglas y cómo se hacen las cosas (los Procesos).
 * - Memoria: lo que Atendel recuerda.
 * - Apps: las apps a las que puede entrar.
 * Las pestañas son enlaces (la dirección cambia y atrás funciona). Los datos salen de la fuente:
 * la API real en /panel y el ejemplo de Estudio Luna en /pruebalo.
 */
export function TuNegocio({
  tab,
  plan,
  conectada,
  error,
  app,
  arriba,
  comoVa,
}: {
  tab: PestanaNegocio;
  plan: IdPlan;
  conectada?: string | null;
  error?: string | null;
  app?: string | null;
  /** Lo importante (el banner que antes iba en el Tablero), arriba de todo. */
  arriba?: ReactNode;
  /** La pestaña Cómo va ya armada (VistaNegocio con enPestana). */
  comoVa?: ReactNode;
}) {
  const fuente = useFuenteNegocio();
  const href = (t: PestanaNegocio) => `${fuente.base}?vista=negocio&tab=${t}`;
  return (
    <Seccion ancha={tab === "como-va"}>
      <TituloSeccion
        titulo="Tu negocio"
        texto="Cómo va y lo que Atendel sabe de tu negocio. Mientras más le cuentes, mejor trabaja."
        acciones={fuente.demo ? <span className="pc-estado">Datos de ejemplo</span> : undefined}
      />
      {arriba}
      {/* Las partes: pestañas con ícono y línea debajo */}
        <nav className="pc-pestanas" aria-label="Partes de Tu negocio">
          {PESTANAS_NEGOCIO.map((t) => (
            <Enlace key={t} href={href(t)} className="pc-pestanas__tab" aria-current={tab === t ? "page" : undefined}>
              <Icono nombre={ICONOS[t]} tam={16} />
              {ETIQUETAS[t]}
            </Enlace>
          ))}
        </nav>
      {/* Cada pestaña entra de nuevo (key): su entrada escalonada vuelve a correr */}
      <div key={tab} className="pc-negocio" id="pc-negocio-panel">
        {tab === "como-va" ? (
          comoVa
        ) : tab === "perfil" ? (
          <>
            <PerfilNegocioVista />
            <h2 className="pc-negocio__sub">Documentos</h2>
            <DocumentosNegocio max={MAX_DOCUMENTOS_POR_PLAN[plan]} maxMb={MAX_MB_DOCUMENTOS_POR_PLAN[plan]} />
          </>
        ) : tab === "reglas" ? (
          <>
            <ReglasNegocio />
            <h2 className="pc-negocio__sub">Cómo se hacen las cosas</h2>
            <ProcesosNegocio />
          </>
        ) : tab === "memoria" ? (
          <MemoriaNegocio />
        ) : (
          <AppsNegocio conectada={conectada} error={error} app={app} />
        )}
      </div>
    </Seccion>
  );
}

