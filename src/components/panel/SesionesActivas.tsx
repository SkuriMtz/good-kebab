"use client";

import { useEffect, useState } from "react";

/**
 * «Dónde iniciaste sesión» (Ajustes › Privacidad y seguridad): las sesiones
 * abiertas de verdad (/api/cuenta/sesiones), con su dispositivo, ubicación
 * aproximada, inicio y última actividad, y cuál es la actual. Con la tabla de
 * Ajustes (pc-aj-tabla), como «Personas de tu negocio». En /pruebalo, un ejemplo.
 */

export type SesionVista = { dispositivo: string; ubicacion: string | null; inicio: string; ultima: string; actual: boolean };

const EJEMPLO = (ahora: number): SesionVista[] => [
  { dispositivo: "Chrome (macOS)", ubicacion: "Ciudad de México, México", inicio: new Date(ahora - 12 * 86_400_000).toISOString(), ultima: new Date(ahora - 60_000).toISOString(), actual: true },
  { dispositivo: "Safari (iOS)", ubicacion: "Monterrey, Nuevo León, México", inicio: new Date(ahora - 26 * 86_400_000).toISOString(), ultima: new Date(ahora - 20 * 3_600_000).toISOString(), actual: false },
];

export function SesionesActivas({ demo, zona }: { demo: boolean; zona: string }) {
  const [lista, setLista] = useState<SesionVista[] | null>(() => (demo ? EJEMPLO(Date.now()) : null));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (demo) return;
    let vivo = true;
    fetch("/api/cuenta/sesiones", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json().catch(() => ({}))) as { sesiones?: SesionVista[]; error?: string };
        if (!vivo) return;
        if (!r.ok || !Array.isArray(j.sesiones)) {
          setError(j.error ?? "No se pudieron leer tus sesiones. Intenta de nuevo en un momento.");
          setLista([]);
          return;
        }
        setLista(j.sesiones);
      })
      .catch(() => {
        if (!vivo) return;
        setError("No se pudieron leer tus sesiones. Revisa tu conexión.");
        setLista([]);
      });
    return () => {
      vivo = false;
    };
  }, [demo]);

  const fecha = (iso: string) => {
    try {
      return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zona }).format(new Date(iso)).replace(".", "");
    } catch {
      return new Date(iso).toLocaleString("es-MX");
    }
  };

  if (lista === null) return <p className="pc-aj-cargando">Cargando…</p>;
  if (error) return <p className="pc-aj-nota pc-aj-nota--error">{error}</p>;
  if (!lista.length) return <p className="pc-aj-nota">No hay sesiones abiertas.</p>;
  return (
    <div className="pc-aj-tabla" role="table" aria-label="Dónde iniciaste sesión">
      <div className="pc-aj-tabla__fila pc-aj-tabla__fila--sesiones pc-aj-tabla__fila--cabeza" role="row">
        <span role="columnheader">Dispositivo</span>
        <span role="columnheader">Ubicación</span>
        <span role="columnheader">Inicio de sesión</span>
        <span role="columnheader">Última actividad</span>
      </div>
      {lista.map((s, i) => (
        <div key={i} className="pc-aj-tabla__fila pc-aj-tabla__fila--sesiones" role="row">
          <span role="cell" className="pc-aj-tabla__nombre">
            {s.dispositivo}
            {s.actual ? <span className="pc-estado pc-estado--exito">Actual</span> : null}
          </span>
          <span role="cell" className="pc-aj-tabla__tu">
            {s.ubicacion ?? "Sin ubicación"}
          </span>
          <span role="cell" className="pc-aj-tabla__tu cifras">
            <span className="pc-aj-tabla__etiqueta">Inicio de sesión: </span>
            {fecha(s.inicio)}
          </span>
          <span role="cell" className="pc-aj-tabla__tu cifras">
            <span className="pc-aj-tabla__etiqueta">Última actividad: </span>
            {fecha(s.ultima)}
          </span>
        </div>
      ))}
    </div>
  );
}
