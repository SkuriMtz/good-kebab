"use client";

import { MotionConfig, motion } from "motion/react";
import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "@/components/base/Iconos";
import { Enlace } from "../Piezas";

/* =====================================================================
   La tarjeta de una cifra, con el código que mandó el dueño (StatsCard):
   vidrio, el título chico, el número grande y el cambio en verde con su
   flecha (en rojo si bajó), y el ícono en un cuadro con degradado. Sube un
   poco al pasar el mouse (whileHover y: -5). En los colores de Atendel: el
   degradado es el del agente de esa cifra. Con «reducir movimiento», no se
   mueve.
   ===================================================================== */

export type DatosTarjetaCifra = {
  titulo: string;
  /** El número ya formateado, o null si todavía no hay de dónde contarlo ("—"). */
  valor: string | null;
  /** Cambio en % contra el periodo anterior (null: no hay con qué comparar). */
  cambio: number | null;
  icono: NombreIcono;
  /** El degradado del cuadro del ícono (los colores de un agente). */
  degradado: string;
  /** Una línea gris abajo (qué es o cómo se llena). */
  detalle?: string;
  href?: string;
};

function TarjetaCifra({ titulo, valor, cambio, icono, degradado, detalle }: DatosTarjetaCifra) {
  return (
    <motion.div whileHover={{ y: -5 }} transition={{ type: "spring", stiffness: 400, damping: 28 }} className="pc-cifra-vidrio">
      <div className="pc-cifra-vidrio__fila">
        <div className="pc-cifra-vidrio__textos">
          <p className="pc-cifra-vidrio__titulo">{titulo}</p>
          <p className="pc-cifra-vidrio__valor">{valor ?? "—"}</p>
          {cambio !== null ? (
            <p className="pc-cifra-vidrio__cambio" data-baja={cambio < 0 ? "" : undefined} aria-label={`${cambio < 0 ? "Bajó" : "Subió"} ${Math.abs(cambio)} % contra el periodo anterior`}>
              <Icono nombre="flecha-arriba-derecha" tam={16} trazo={2} />
              {Math.abs(cambio)}%
            </p>
          ) : null}
        </div>
        <span className="pc-cifra-vidrio__icono" style={{ background: degradado }} aria-hidden="true">
          <Icono nombre={icono} tam={22} />
        </span>
      </div>
      {detalle ? <p className="pc-cifra-vidrio__detalle">{detalle}</p> : null}
    </motion.div>
  );
}

/** La fila de tarjetas (4 en compu, 2 en tablet, 1 en celular). */
export function FilaCifras({ tarjetas, children }: { tarjetas: DatosTarjetaCifra[]; children?: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ul className="pc-cifras-vidrio">
        {tarjetas.map((t) => (
          <li key={t.titulo}>
            {t.href ? (
              <Enlace href={t.href} className="pc-cifras-vidrio__enlace">
                <TarjetaCifra {...t} />
              </Enlace>
            ) : (
              <TarjetaCifra {...t} />
            )}
          </li>
        ))}
      </ul>
      {children}
    </MotionConfig>
  );
}
