"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { Icono } from "@/components/base/Iconos";
import { AGENTE_POR_ID, AGENTES_INFO, type IdAgente } from "@/lib/agentes";
import { APP_POR_ID } from "@/lib/conexiones/catalogo";
import { LOGO_APP } from "@/lib/conexiones/logos";
import { PERIODOS, rangos, type Periodo } from "@/lib/estadisticas";
import type { ItemHecho } from "@/lib/hecho";
import type { IdApp } from "@/lib/nucleo-tipos";
import { AvatarAgente } from "./Mensajes";
import { EncabezadoBandeja } from "./Bandeja";
import { Desplegable, Enlace, Vacio, retrasoEscalon } from "./Piezas";
import { Seccion } from "./Secciones";

/* =====================================================================
   Bandeja › Hecho (documento «Cómo se ve cada pantalla», 5.3): lo que tu
   equipo ya terminó, agrupado por día con su título gris (HOY, AYER,
   LUNES 30). Cada renglón: hora, agente, qué hizo, si lo aprobaste tú y la
   app. Sin botones: al tocarlo se abre el detalle. Se filtra por agente y
   por periodo (Hoy · Esta semana · Este mes).
   ===================================================================== */

const zona = "America/Mexico_City";
const diaDe = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date(iso));
const formatoHora = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zona });
const formatoDia = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", timeZone: zona });

function nombreDia(dia: string, hoy: string, ayer: string) {
  if (dia === hoy) return "Hoy";
  if (dia === ayer) return "Ayer";
  return formatoDia.format(new Date(`${dia}T18:00:00Z`)).replace(",", "");
}

export function Hecho({ items, ahora, base, demo = false }: { items: ItemHecho[]; ahora: number; /** La dirección de la Bandeja (?vista=pendientes). */ base: string; demo?: boolean }) {
  const [quien, setQuien] = useState<"todos" | IdAgente>("todos");
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const hoy = diaDe(new Date(ahora).toISOString());
  const ayer = diaDe(new Date(ahora - 86_400_000).toISOString());
  const { desde, hasta } = rangos(periodo, hoy).actual;
  const enPeriodo = items.filter((i) => {
    const d = diaDe(i.en);
    return d >= desde && d <= hasta;
  });
  const filtrados = quien === "todos" ? enPeriodo : enPeriodo.filter((i) => i.agente === quien);
  const dias = useMemo(() => {
    const grupos = new Map<string, ItemHecho[]>();
    for (const it of filtrados) {
      const d = diaDe(it.en);
      grupos.set(d, [...(grupos.get(d) ?? []), it]);
    }
    return [...grupos.entries()];
  }, [filtrados]);
  let n = 0;

  return (
    <Seccion>
      <EncabezadoBandeja base={base} activa="hecho" />
      <div className="pc-bandeja__barra">
        <div className="pc-bandeja__filtros">
          <Desplegable
            etiqueta="Agente"
            activa={quien}
            alElegir={(id) => setQuien(id as "todos" | IdAgente)}
            opciones={[{ id: "todos", etiqueta: "Todos" }, ...AGENTES_INFO.map((a) => ({ id: a.id, etiqueta: a.nombre }))]}
          />
          <Desplegable etiqueta="Periodo" activa={periodo} alElegir={(id) => setPeriodo(id as Periodo)} opciones={PERIODOS.map((p) => ({ id: p.id, etiqueta: p.etiqueta }))} />
        </div>
        {demo ? <span className="pc-estado">Datos de ejemplo</span> : null}
      </div>
      {dias.length ? (
        dias.map(([dia, lista]) => (
          <section key={dia} className="pc-hecho__dia" aria-label={nombreDia(dia, hoy, ayer)}>
            <h2 className="pc-hecho__titulo-dia">{nombreDia(dia, hoy, ayer)}</h2>
            <ol className="pc-hecho">
              {lista.map((it) => {
                const fila = (
                  <>
                    <span className="pc-hecho__hora cifras">{formatoHora.format(new Date(it.en))}</span>
                    <AvatarAgente agente={it.agente} tam={22} />
                    <span className="pc-hecho__textos">
                      <span className="pc-hecho__que">
                        {(it.archivoHref || it.externo) && it.href ? (
                          <Enlace href={it.href} className="pc-hecho__que--enlace">
                            {it.titulo}
                          </Enlace>
                        ) : (
                          it.titulo
                        )}
                        {it.aprobado ? <span className="pc-hecho__tuyo">Aprobado por ti</span> : null}
                      </span>
                      {it.detalle ? (
                        <span className="pc-hecho__detalle">
                          <strong>{AGENTE_POR_ID[it.agente].nombre}:</strong> {it.detalle}
                        </span>
                      ) : null}
                      {it.archivo ? (
                        it.archivoHref ? (
                          <a href={it.archivoHref} className="pc-hecho__archivo pc-hecho__archivo--enlace" title={`Descargar ${it.archivo}`}>
                            <Icono nombre="documento" tam={14} />
                            {it.archivo}
                          </a>
                        ) : (
                          <span className="pc-hecho__archivo">
                            <Icono nombre="documento" tam={14} />
                            {it.archivo}
                          </span>
                        )
                      ) : null}
                      {it.externo ? (
                        <a href={it.externo.href} target="_blank" rel="noopener noreferrer" className="pc-hecho__ver">
                          {it.externo.app in LOGO_APP ? (
                            // eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo
                            <img src={LOGO_APP[it.externo.app as IdApp]} alt="" width={16} height={16} />
                          ) : null}
                          Ver en {APP_POR_ID[it.externo.app as IdApp]?.nombre ?? "la app"}
                          <Icono nombre="flecha-arriba-derecha" tam={13} />
                        </a>
                      ) : null}
                    </span>
                    <span className="pc-hecho__apps">
                      {(it.apps ?? []).map((a) =>
                        a in LOGO_APP ? (
                          <span key={a} className="pc-hecho__app">
                            {/* eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo */}
                            <img src={LOGO_APP[a as IdApp]} alt="" width={14} height={14} />
                            {APP_POR_ID[a as IdApp]?.nombre ?? a}
                          </span>
                        ) : null,
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={it.id} className="pc-entra" style={{ "--d": `${retrasoEscalon(n++)}ms` } as CSSProperties}>
                    {/* Con archivo o «Ver en…», la fila no es un enlace (el título sí): no se anidan enlaces */}
                    {it.href && !it.archivoHref && !it.externo ? (
                      <Enlace href={it.href} className="pc-hecho__fila pc-hecho__fila--picable">
                        {fila}
                      </Enlace>
                    ) : (
                      <div className="pc-hecho__fila">{fila}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))
      ) : (
        <Vacio
          agente="iris"
          titulo={items.length ? "Nada en este periodo" : "Todavía no hay nada hecho"}
          texto={items.length ? "Prueba con otro periodo o con otro agente." : "Pídele algo a Atendel en el chat: lo que tu equipo termine aparece aquí, con lo que entregó."}
        />
      )}
    </Seccion>
  );
}
