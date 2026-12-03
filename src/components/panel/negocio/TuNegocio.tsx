"use client";

import { Fragment, type ReactNode } from "react";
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
  comoVa,
}: {
  tab: PestanaNegocio;
  plan: IdPlan;
  conectada?: string | null;
  error?: string | null;
  app?: string | null;
  /** La pestaña Cómo va ya armada (VistaNegocio). */
  comoVa?: ReactNode;
}) {
  const fuente = useFuenteNegocio();
  const href = (t: PestanaNegocio) => `${fuente.base}?vista=negocio&tab=${t}`;
  return (
    <Seccion ancha={tab === "como-va"}>
      <TituloSeccion titulo="Tu negocio" texto="Cómo va y lo que sabe Atendel de ti." acciones={fuente.demo ? <span className="pc-estado">Datos de ejemplo</span> : undefined} />
      {/* Las partes: pestañas con ícono y línea debajo; un separador fino después de Cómo va */}
      <nav className="pc-pestanas" aria-label="Partes de Tu negocio">
        {PESTANAS_NEGOCIO.map((t) => (
          <Fragment key={t}>
            <Enlace href={href(t)} className="pc-pestanas__tab" aria-current={tab === t ? "page" : undefined}>
              <Icono nombre={ICONOS[t]} tam={16} />
              {ETIQUETAS[t]}
            </Enlace>
            {t === "como-va" ? <span className="pc-pestanas__separador" aria-hidden="true" /> : null}
          </Fragment>
        ))}
      </nav>
      {tab === "perfil" || tab === "reglas" || tab === "memoria" ? <p className="pc-negocio__nota">Esto es lo que sabe Atendel de tu negocio. Mientras más completo, mejor contesta.</p> : null}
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

