"use client";

import { useContext } from "react";
import { Icono } from "@/components/base/Iconos";
import { ContextoCuentas } from "./Armazon";
import { Enlace, TituloSeccion } from "./Piezas";

/* =====================================================================
   La Bandeja: todo lo que tu equipo te deja, en un solo lugar y con tres
   pestañas (antes eran «Para aprobar», la Oficina y Hecho, por separado).
   - Para aprobar (?vista=pendientes): lo que requiere tu aprobación.
   - Para revisar (&tab=revisar): la revisión del día, archivos e informes.
   - Hecho (&tab=hecho): lo que tu equipo ya terminó.
   Los números son los mismos del menú (ContextoCuentas).
   ===================================================================== */

export type TabBandeja = "aprobar" | "revisar" | "hecho";

const TEXTO: Record<TabBandeja, string> = {
  aprobar: "Lo que tu equipo dejó listo y requiere tu aprobación.",
  revisar: "Lo que Atendel revisó y te dejó: la revisión del día, archivos e informes.",
  hecho: "Lo que tu equipo ya terminó.",
};

const cifra = (n: number) => (n > 99 ? "99+" : String(n));

/** El título «Bandeja» y sus tres pestañas. `base`: la dirección de la Bandeja (/panel?vista=pendientes). */
export function EncabezadoBandeja({ base, activa, texto }: { base: string; activa: TabBandeja; texto?: string }) {
  const { pendientes, porRevisar } = useContext(ContextoCuentas);
  return (
    <>
      <TituloSeccion titulo="Bandeja" texto={texto ?? TEXTO[activa]} />
      <nav className="pc-pestanas" aria-label="Partes de la Bandeja">
        <Enlace href={base} className="pc-pestanas__tab" aria-current={activa === "aprobar" ? "page" : undefined}>
          <Icono nombre="check-circulo" tam={16} />
          Para aprobar
          {pendientes ? (
            <span className="pc-pestanas__cuenta" aria-label={`${pendientes} por aprobar`}>
              {cifra(pendientes)}
            </span>
          ) : null}
        </Enlace>
        <Enlace href={`${base}&tab=revisar`} className="pc-pestanas__tab" aria-current={activa === "revisar" ? "page" : undefined}>
          <Icono nombre="documento" tam={16} />
          Para revisar
          {porRevisar ? (
            <span className="pc-pestanas__cuenta" aria-label={`${porRevisar} por revisar`}>
              {cifra(porRevisar)}
            </span>
          ) : null}
        </Enlace>
        <Enlace href={`${base}&tab=hecho`} className="pc-pestanas__tab" aria-current={activa === "hecho" ? "page" : undefined}>
          <Icono nombre="check-doble" tam={16} />
          Hecho
        </Enlace>
      </nav>
    </>
  );
}
