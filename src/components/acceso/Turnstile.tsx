"use client";

import { useEffect, useRef } from "react";

/**
 * Verificación de Cloudflare Turnstile. Solo se pinta si existe
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY; si no, no hay nada en la página.
 * El script se carga desde el código (la política de seguridad lo permite
 * porque lo pide un script con nonce) y el token se manda como `turnstile`.
 */

type Api = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: Api;
  }
}

export const TURNSTILE_CLAVE = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const URL_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let promesa: Promise<Api> | null = null;
function cargar(): Promise<Api> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  promesa ??= new Promise<Api>((ok, mal) => {
    const s = document.createElement("script");
    s.src = URL_SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? ok(window.turnstile) : mal(new Error("turnstile")));
    s.onerror = () => {
      promesa = null;
      mal(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return promesa;
}

/** Se pide desde que abre la pantalla, para que al tocar «Siguiente» la verificación salga luego luego. */
export function precargarTurnstile() {
  if (TURNSTILE_CLAVE) cargar().catch(() => {});
}

/** Si en este tiempo no contesta (y no le está pidiendo nada a la persona), se da por fallida. */
const TOPE_MS = 20_000;

/**
 * La caja de verificación. Se monta solo mientras se comprueba (en el lugar del
 * campo, ver FormularioAcceso) y avisa una vez: con el token o con que falló.
 */
export function Turnstile({ alToken, alFallar, etiqueta }: { alToken: (token: string) => void; alFallar: () => void; etiqueta: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const avisos = useRef({ alToken, alFallar });
  avisos.current = { alToken, alFallar };

  useEffect(() => {
    const el = caja.current;
    if (!TURNSTILE_CLAVE || !el) return;
    let vivo = true;
    let id: string | null = null;
    // El campo que tenía el foco ya no está: el foco se queda en su lugar
    el.focus({ preventScroll: true });
    const fallar = () => {
      if (vivo) avisos.current.alFallar();
    };
    let tope = window.setTimeout(fallar, TOPE_MS);
    cargar()
      .then((api) => {
        if (!vivo) return;
        id = api.render(el, {
          sitekey: TURNSTILE_CLAVE,
          // Del color de su fondo: en la compu el formulario es oscuro; en el celular, claro (acceso.css)
          theme: getComputedStyle(el).colorScheme.includes("light") ? "light" : "dark",
          callback: (t: string) => {
            window.clearTimeout(tope);
            if (vivo) avisos.current.alToken(t);
          },
          // Le pide tocar la casilla: que se tome su tiempo
          "before-interactive-callback": () => window.clearTimeout(tope),
          "after-interactive-callback": () => {
            window.clearTimeout(tope);
            tope = window.setTimeout(fallar, TOPE_MS);
          },
          "error-callback": () => {
            fallar();
            return true;
          },
        });
      })
      .catch(fallar);
    return () => {
      vivo = false;
      window.clearTimeout(tope);
      if (id && window.turnstile) window.turnstile.remove(id);
    };
  }, []);

  return <div ref={caja} className="acc__turnstile" role="group" aria-label={etiqueta} tabIndex={-1} />;
}
