"use client";

import { MotionConfig, motion } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { Icono, type NombreIcono } from "@/components/base/Iconos";
import { AGENTE_POR_ID, type IdAgente } from "@/lib/agentes";
import { PERSONAJES } from "@/lib/personajes";
import { Enlace, abrirBuscador } from "../Piezas";
import "./tablero-inicio.css";

/* =====================================================================
   El tablero del inicio (muestra): lo que ves al entrar al panel.
   Con la idea del «Admin Dashboard V2» que mandó el dueño, en los colores
   de Atendel: el saludo y lo que te espera, la gráfica de clientes
   atendidos (7 días · 30 días · este mes), lo que terminó cada agente (sus
   colores) y las cifras en tarjetas de vidrio que suben al pasar el mouse.
   Solo cifras que existen: lo que no se puede contar sale «—», y el cambio
   (verde o rojo) solo si hay con qué comparar.
   ===================================================================== */

export type IdPeriodoTablero = "7d" | "30d" | "mes";

export type GraficaTablero = {
  /** Un valor por día, del más viejo al de hoy. */
  valores: number[];
  /** La etiqueta corta de cada día, abajo de su barra ("lun 24", "3"…). */
  etiquetas: string[];
  /** La fecha completa de cada día ("lunes 3 de noviembre"), para el globito y el lector de pantalla. */
  fechas: string[];
  total: number | null;
  antes: number | null;
};

export type TarjetaTablero = {
  id: string;
  icono: NombreIcono;
  /** El número ya formateado ("12", "43 %"), o null si no hay de dónde contarlo. */
  valor: string | null;
  etiqueta: string;
  detalle?: string;
  /** Cifra actual y la del periodo anterior, para el cambio en porcentaje. */
  comparar?: { valor: number | null; antes: number | null };
  /** De quién es (un puntito de su color junto a la etiqueta). */
  agente?: IdAgente;
  /** Una barrita de avance (0–1), p. ej. el uso del plan. */
  barra?: number;
  href?: string;
};

export type DatosTablero = {
  saludo: string;
  /** "sábado 29 de noviembre". */
  fecha: string;
  /** Lo que espera algo de ti (el número de la Bandeja). */
  enBandeja: number;
  graficas: Record<IdPeriodoTablero, GraficaTablero>;
  porAgente: { agente: IdAgente; total: number }[];
  tarjetas: TarjetaTablero[];
  hrefs: { bandeja: string; pedir: string; comoVa: string; hecho: string };
  demo?: boolean;
};

const PERIODOS: { id: IdPeriodoTablero; etiqueta: string; texto: string }[] = [
  { id: "7d", etiqueta: "7 días", texto: "en los últimos 7 días" },
  { id: "30d", etiqueta: "30 días", texto: "en los últimos 30 días" },
  { id: "mes", etiqueta: "Este mes", texto: "en lo que va del mes" },
];

const numero = (n: number) => n.toLocaleString("es-MX");

/** El cambio contra el periodo anterior, en %, o null si no hay con qué comparar. */
function cambio(c?: { valor: number | null; antes: number | null }) {
  if (!c || c.valor === null || c.antes === null || c.antes <= 0) return null;
  return Math.round(((c.valor - c.antes) / c.antes) * 100);
}

function Cambio({ valor }: { valor: number | null }) {
  if (valor === null) return null;
  const sube = valor >= 0;
  return (
    <span className={`tab-cambio${sube ? "" : " tab-cambio--baja"}`} aria-label={`${sube ? "Subió" : "Bajó"} ${Math.abs(valor)} % contra el periodo anterior`}>
      {sube ? "+" : "−"}
      {Math.abs(valor)}%
    </span>
  );
}

/** Una tarjeta de vidrio que sube un poco al pasar el mouse (con «reducir movimiento», no se mueve). */
function Vidrio({ className = "", children, href, etiqueta }: { className?: string; children: ReactNode; href?: string; etiqueta?: string }) {
  const cuerpo = (
    <motion.div className={`tab-vidrio ${className}`} whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 420, damping: 30 }}>
      {children}
    </motion.div>
  );
  return href ? (
    <Enlace href={href} className="tab-enlace" aria-label={etiqueta}>
      {cuerpo}
    </Enlace>
  ) : (
    cuerpo
  );
}

/* ---------- La gráfica de barras ---------- */

function Barras({ grafica }: { grafica: GraficaTablero }) {
  const max = Math.max(1, ...grafica.valores);
  // Tres rayas: 0, la mitad y el tope (el primer número redondo y par que alcanza; así la mitad es entera)
  const tope = [2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100].find((t) => t >= max) ?? Math.ceil(max / 50) * 50;
  const n = grafica.valores.length;
  const cada = n <= 7 ? 1 : n <= 16 ? 2 : 5;
  return (
    <div className="tab-barras" style={{ ["--n" as string]: n }}>
      <div className="tab-barras__rayas" aria-hidden="true">
        {[tope, tope / 2, 0].map((v) => (
          <span key={v}>{numero(Math.round(v))}</span>
        ))}
      </div>
      <ol className="tab-barras__lista">
        {grafica.valores.map((v, i) => (
          <li key={`${grafica.etiquetas[i]}-${i}`} className="tab-barras__dia" data-hoy={i === n - 1 ? "" : undefined}>
            <span className="tab-barras__barra" style={{ ["--alto" as string]: v / tope }} title={`${grafica.fechas[i]}: ${numero(v)}`}>
              <span className="tab-barras__valor">{numero(v)}</span>
            </span>
            <span className="tab-barras__etiqueta" aria-hidden={i % cada !== (n - 1) % cada ? true : undefined}>
              {i % cada === (n - 1) % cada ? grafica.etiquetas[i] : ""}
            </span>
            <span className="sr-only">
              {grafica.fechas[i]}: {numero(v)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- La dona: lo que terminó cada agente ---------- */

function Dona({ partes }: { partes: { agente: IdAgente; total: number }[] }) {
  const total = partes.reduce((t, p) => t + p.total, 0);
  const R = 46;
  const C = 2 * Math.PI * R;
  const hueco = partes.filter((p) => p.total > 0).length > 1 ? 6 : 0;
  let va = 0;
  return (
    <div className="tab-dona">
      <svg viewBox="0 0 120 120" className="tab-dona__svg" role="img" aria-label={`Lo que terminó cada uno: ${partes.map((p) => `${AGENTE_POR_ID[p.agente].nombre} ${p.total}`).join(", ")}`}>
        <circle cx="60" cy="60" r={R} className="tab-dona__fondo" />
        {total
          ? partes.map((p) => {
              const largo = (p.total / total) * C;
              const trazo = Math.max(0, largo - hueco);
              const el = (
                <circle
                  key={p.agente}
                  cx="60"
                  cy="60"
                  r={R}
                  className="tab-dona__parte"
                  stroke={PERSONAJES[p.agente].color}
                  strokeDasharray={`${trazo} ${C - trazo}`}
                  strokeDashoffset={-va}
                />
              );
              va += largo;
              return p.total ? el : null;
            })
          : null}
      </svg>
      <div className="tab-dona__centro" aria-hidden="true">
        <strong>{numero(total)}</strong>
        <span>{total === 1 ? "cosa" : "cosas"}</span>
      </div>
    </div>
  );
}

/* ---------- El tablero ---------- */

export function TableroInicio({ datos }: { datos: DatosTablero }) {
  const [periodo, setPeriodo] = useState<IdPeriodoTablero>("7d");
  const idGrafica = useId();
  const g = datos.graficas[periodo];
  const p = PERIODOS.find((x) => x.id === periodo) ?? PERIODOS[0];
  const cambioGrafica = cambio({ valor: g.total, antes: g.antes });

  return (
    <MotionConfig reducedMotion="user">
      <div className="tab">
        <div className="tab-arriba">
          {/* Parece un campo, pero abre el buscador del panel (⌘K) */}
          <button type="button" className="tab-buscar" onClick={abrirBuscador} aria-keyshortcuts="Meta+K Control+K">
            <Icono nombre="buscar" tam={16} />
            <span>Busca clientes, conversaciones, archivos…</span>
            <kbd className="tab-buscar__atajo" aria-hidden="true">
              ⌘K
            </kbd>
          </button>
        </div>

        <section className="tab-lienzo" aria-labelledby="tab-saludo">
          <header className="tab-cabeza">
            <div>
              <h1 id="tab-saludo" className="tab-saludo">
                {datos.saludo}
              </h1>
              <p className="tab-subtitulo">
                <span className="tab-subtitulo__fecha">{datos.fecha}</span>
                {datos.enBandeja ? (
                  <>
                    {" · "}
                    {datos.enBandeja === 1 ? "1 cosa espera tu atención" : `${numero(datos.enBandeja)} cosas esperan tu atención`}
                  </>
                ) : (
                  " · Nada te espera por ahora"
                )}
              </p>
            </div>
            <div className="tab-acciones">
              <Enlace href={datos.hrefs.bandeja} className="tab-boton">
                <Icono nombre="bandeja" tam={16} />
                Ver la Bandeja
              </Enlace>
              <Enlace href={datos.hrefs.pedir} className="tab-boton tab-boton--principal">
                <Icono nombre="mas" tam={16} />
                Pedirle algo a Atendel
              </Enlace>
            </div>
          </header>

          <div className="tab-fila">
            <Vidrio className="tab-grafica">
              <div className="tab-tarjeta__cabeza">
                <div>
                  <h2 className="tab-tarjeta__titulo" id={idGrafica}>
                    Clientes atendidos
                  </h2>
                  <p className="tab-tarjeta__texto">
                    {g.total === null ? "Cuando conectes WhatsApp o tu correo, aquí ves cuántos atendió tu equipo." : `${numero(g.total)} ${p.texto}`}
                    <Cambio valor={cambioGrafica} />
                  </p>
                </div>
                <div className="tab-periodos" role="radiogroup" aria-labelledby={idGrafica}>
                  {PERIODOS.map((x) => (
                    <button key={x.id} type="button" role="radio" aria-checked={periodo === x.id} className="tab-periodos__boton" onClick={() => setPeriodo(x.id)}>
                      {x.etiqueta}
                    </button>
                  ))}
                </div>
              </div>
              {g.total === null ? <div className="tab-grafica__vacia" /> : <Barras grafica={g} />}
            </Vidrio>

            <Vidrio className="tab-agentes" href={datos.hrefs.hecho} etiqueta="Ver lo que terminó tu equipo">
              <div className="tab-tarjeta__cabeza">
                <div>
                  <h2 className="tab-tarjeta__titulo">Lo que terminó tu equipo</h2>
                  <p className="tab-tarjeta__texto">Últimos 7 días, por agente</p>
                </div>
                <Icono nombre="flecha-arriba-derecha" tam={16} className="tab-tarjeta__ir" />
              </div>
              <Dona partes={datos.porAgente} />
              <ul className="tab-leyenda">
                {datos.porAgente.map((x) => (
                  <li key={x.agente}>
                    <i style={{ background: PERSONAJES[x.agente].color }} aria-hidden="true" />
                    <span>{AGENTE_POR_ID[x.agente].nombre}</span>
                    <strong>{numero(x.total)}</strong>
                  </li>
                ))}
              </ul>
            </Vidrio>
          </div>

          <ul className="tab-cifras">
            {datos.tarjetas.map((t) => {
              const c = cambio(t.comparar);
              return (
                <li key={t.id}>
                  <Vidrio className="tab-cifra" href={t.href} etiqueta={t.href ? `${t.etiqueta}: ${t.valor ?? "sin datos"}` : undefined}>
                    <div className="tab-cifra__arriba">
                      <span className="tab-cifra__icono" aria-hidden="true">
                        <Icono nombre={t.icono} tam={16} />
                      </span>
                      <Cambio valor={c} />
                    </div>
                    <strong className="tab-cifra__valor">{t.valor ?? "—"}</strong>
                    <span className="tab-cifra__etiqueta">
                      {t.agente ? <i style={{ background: PERSONAJES[t.agente].color }} aria-hidden="true" /> : null}
                      {t.etiqueta}
                    </span>
                    {t.detalle ? <span className="tab-cifra__detalle">{t.detalle}</span> : null}
                    {t.barra !== undefined ? (
                      <span className="tab-cifra__barra" aria-hidden="true">
                        <span style={{ transform: `scaleX(${Math.min(1, Math.max(0, t.barra))})` }} />
                      </span>
                    ) : null}
                  </Vidrio>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </MotionConfig>
  );
}
