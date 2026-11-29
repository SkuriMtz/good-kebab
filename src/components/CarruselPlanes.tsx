"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icono } from "./base/Iconos";

/**
 * Los planes en el celular (menos de 1024 px): uno a la vez. Arriba, una flecha a cada lado y los
 * nombres (Free · One · Max) con una píldora que se desliza al que está a la vista; las tarjetas se
 * deslizan de lado (las que salen se achican y se apagan un poco). Solo con los botones, no con el
 * dedo. En compu se ven los tres juntos y los controles no aparecen.
 * Las tarjetas que no están a la vista quedan `inert` (no se llega a ellas con el teclado ni con
 * el lector de pantalla). Con «reducir movimiento», cambian sin animación (planes en conversion.css).
 */
export function CarruselPlanes({
  nombres,
  textos,
  children,
}: {
  nombres: string[];
  textos: { region: string; anterior: string; siguiente: string };
  children: ReactNode;
}) {
  const [actual, setActual] = useState(0);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const celular = window.matchMedia("(max-width: 1023px)");
    const aplicar = () => {
      el.querySelectorAll<HTMLElement>(".plan").forEach((plan, k) => {
        const activo = k === actual;
        plan.toggleAttribute("data-activo", activo);
        const escondido = celular.matches && !activo;
        plan.toggleAttribute("inert", escondido);
        if (escondido) plan.setAttribute("aria-hidden", "true");
        else plan.removeAttribute("aria-hidden");
      });
    };
    aplicar();
    celular.addEventListener("change", aplicar);
    return () => celular.removeEventListener("change", aplicar);
  }, [actual]);

  const ir = (k: number) => setActual(Math.max(0, Math.min(nombres.length - 1, k)));

  return (
    <div
      ref={caja}
      className="planes-carrusel"
      style={{ "--actual": actual, "--cuantos": nombres.length } as CSSProperties}
      role="region"
      aria-roledescription="carrusel"
      aria-label={textos.region}
    >
      <div className="planes-carrusel__controles">
        <button type="button" className="planes-carrusel__flecha planes-carrusel__flecha--atras" onClick={() => ir(actual - 1)} disabled={actual === 0} aria-label={textos.anterior}>
          <Icono nombre="flecha" tam={18} />
        </button>
        <div className="planes-carrusel__nombres">
          {nombres.map((n, k) => (
            <button key={n} type="button" className="planes-carrusel__nombre" aria-pressed={k === actual} onClick={() => ir(k)}>
              {n}
            </button>
          ))}
        </div>
        <button type="button" className="planes-carrusel__flecha" onClick={() => ir(actual + 1)} disabled={actual === nombres.length - 1} aria-label={textos.siguiente}>
          <Icono nombre="flecha" tam={18} />
        </button>
      </div>
      <div className="planes-carrusel__ventana">{children}</div>
    </div>
  );
}
