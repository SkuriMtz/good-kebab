import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { IdAgente } from "@/lib/agentes";

/**
 * Antes abrían la ficha del agente en una ventana; ya no hay ventana: los dos llevan a su página
 * (/agentes/lola). Se quedan con su nombre para no tocar a quien los usa.
 */
export function BotonFicha({
  agente,
  children,
  className = "btn btn--suave",
  style,
  ariaLabel,
}: {
  agente: IdAgente;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}) {
  return (
    <Link href={`/agentes/${agente}`} className={className} style={style} aria-label={ariaLabel}>
      {children}
    </Link>
  );
}

/** Enlace a la página de un agente (/agentes/lola). */
export function EnlaceFicha({ agente, children, className = "" }: { agente: IdAgente; children: ReactNode; className?: string }) {
  return (
    <Link href={`/agentes/${agente}`} className={className}>
      {children}
    </Link>
  );
}
