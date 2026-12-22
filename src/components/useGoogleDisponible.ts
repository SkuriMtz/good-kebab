"use client";

import { useEffect, useState } from "react";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Pregunta a Supabase si el inicio de sesión con Google ya está activado.
 * Así el botón de Google solo aparece cuando de verdad funciona (si no,
 * Supabase muestra una página de error poco amigable).
 */
/**
 * La respuesta, guardada mientras la página siga abierta: al pasar de «Entrar» a
 * «Crear cuenta» (o al revés) el botón ya sale desde el primer cuadro, sin
 * aparecer de golpe a medio movimiento y empujar lo de abajo.
 * (En la primera carga es null, igual que en el servidor.)
 */
let respuesta: boolean | null = null;

export function useGoogleDisponible() {
  const [disponible, setDisponible] = useState(() => respuesta ?? false);

  useEffect(() => {
    if (respuesta !== null) {
      setDisponible(respuesta);
      return;
    }
    let cancelado = false;
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((r) => (r.ok ? r.json() : null))
      .then((datos) => {
        respuesta = Boolean(datos?.external?.google);
        if (!cancelado) setDisponible(respuesta);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, []);

  return disponible;
}
