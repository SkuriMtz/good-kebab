import type { CSSProperties, ReactNode } from "react";
import { Icono } from "@/components/base/Iconos";
import { BarraBuscar, Enlace, Odometro, Pildoras, Tarjeta, TituloSeccion, Vacio } from "@/components/panel/Piezas";
import { AGENTE_POR_ID, type IdAgente } from "@/lib/agentes";
import { cambio, PERIODOS, sumarDias, type Dia, type Periodo } from "@/lib/estadisticas";
import { enlaceNegocio, lunesDe, type Cifra, type DatosNegocio, type DestinoNegocio } from "@/lib/estadisticas-negocio";
import { Calor } from "./Calor";
import { cifra, cuenta, DIAS_CORTOS, fechaConDia, lista, rangoTexto } from "./formato";
import { Grafica } from "./Grafica";
import "./negocio.css";

/* =====================================================================
   Estadísticas centradas en EL NEGOCIO (palabras del dueño), al estilo de
   Mercury: buscador ancho, título grande, periodo en píldoras, tarjetas de
   borde fino y una gráfica de área suave. Sirve igual para /panel (datos
   de cargarNegocio) y /pruebalo (datosNegocioEjemplo). Se pinta dentro de
   la columna de 768 px del armazón, con las piezas compartidas del panel
   (src/components/panel/Piezas.tsx).
   - Los agentes salen SOLO como crédito ("lo atendió Aura"), nunca en un
     ranking.
   - Todo se pica: un cliente lleva a Correo (?de=), un tema a Pendientes
     (?accion=), una hora o un día a la actividad (?hora=, ?dia=) y una
     cita a Citas. Los enlaces se arman con `base`.
   - Lo que no se guarda todavía muestra "—" y cómo se llena.
   - Sin funciones en las props de lo que corre en el navegador: se puede
     pintar desde una página del servidor.
   Animaciones (ANIMACIONES.md, puntos 2 a 5): tarjetas escalonadas,
   odómetro en las cifras, la línea que se dibuja y la cruz con burbuja.
   ===================================================================== */

export type PropsVistaNegocio = {
  datos: DatosNegocio;
  periodo: Periodo;
  /** Raíz de los enlaces: "/panel" o "/pruebalo". */
  base: string;
  /** Junto al rango de fechas (en /pruebalo, la insignia "Datos de ejemplo"). */
  insignia?: ReactNode;
  /** Dentro de Tu negocio > Cómo va: sin su buscador (ya está en el menú). Las cifras, con el
   *  diseño de antes (las tarjetas de vidrio de TarjetaCifra.tsx se quitaron a pedido del dueño). */
  enPestana?: boolean;
};

const LOLA = "Se llena cuando conectes WhatsApp con Aura.";
const CLARA_O_LOLA = "Se llena cuando Altair lea tus correos o conectes WhatsApp con Aura.";
const nombre = (a: IdAgente | null) => (a ? AGENTE_POR_ID[a].nombre : null);

export function VistaNegocio({ datos, periodo, base, insignia, enPestana = false }: PropsVistaNegocio) {
  const ir = (d: DestinoNegocio) => enlaceNegocio(d, base);
  const contra = PERIODOS.find((p) => p.id === periodo)?.contra ?? "";
  const { canales, serie } = datos;
  let orden = 0;
  const siguiente = () => orden++;

  const picoDia = serie && serie.actual.length ? serie.actual.indexOf(Math.max(...serie.actual)) : -1;
  const resumenGrafica =
    serie && picoDia >= 0
      ? `Clientes por día, ${rangoTexto(datos.actual.desde, datos.actual.hasta).toLowerCase()}. El día con más fue el ${fechaConDia(serie.dias[picoDia])}, con ${cuenta(serie.actual[picoDia], "cliente", "clientes")}. La línea punteada es el periodo anterior.`
      : "";
  const lunes = lunesDe(datos.hoy);

  const porCanal = [
    { id: "whatsapp", nombre: "WhatsApp", valor: datos.respuestas.valor, color: "var(--neg-whatsapp)" },
    { id: "correo", nombre: "Correo", valor: datos.correos.valor, color: "var(--neg-correo)" },
  ].filter((c): c is { id: string; nombre: string; valor: number; color: string } => c.valor !== null);
  const citasTotal = (datos.citas.agendadas.valor ?? 0) + (datos.citas.reagendadas ?? 0) + (datos.citas.canceladas ?? 0);

  return (
    <section className="neg neg2" aria-label={`Cómo va ${datos.negocio}`}>
      {enPestana ? null : <BarraBuscar texto="Busca un cliente, un tema o una cita" />}

      {/* Como en el resumen de una tienda: el periodo y contra qué se compara, en una fila */}
      <div className="neg2-filtros">
        <Pildoras etiqueta="Periodo" activa={periodo} opciones={PERIODOS.map((p) => ({ id: p.id, etiqueta: p.etiqueta, href: ir({ tipo: "periodo", periodo: p.id }) }))} />
        <span className="neg2-chip">
          <Icono nombre="calendario" tam={14} />
          {rangoTexto(datos.actual.desde, datos.actual.hasta)}
        </span>
        <span className="neg2-chip neg2-chip--tenue">Comparado con: {rangoTexto(datos.anterior.desde, datos.anterior.hasta)}</span>
        {insignia}
      </div>

      {datos.recortado && <p className="neg-aviso">Tienes mucho movimiento: los números más viejos pueden quedarse un poco cortos.</p>}

      <div className="neg2-rejilla">
        {/* 1. Clientes atendidos, con su gráfica (ocupa dos columnas) */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta neg2-doble" etiqueta="Clientes atendidos">
          <Cabeza2 titulo="Clientes atendidos" />
          <Numero2 cifra={datos.clientes} contra={contra} />
          {datos.clientes.nuevos !== null && (
            <p className="neg2-detalle">
              <span className="neg-punto neg-punto--nuevo" aria-hidden="true" /> {cuenta(datos.clientes.nuevos, "nuevo", "nuevos")}
              <span className="neg-punto" aria-hidden="true" /> {datos.clientes.regresan} {datos.clientes.regresan === 1 ? "regresa" : "regresan"}
            </p>
          )}
          {serie ? (
            <>
              <Grafica
                key={`${periodo}-${datos.actual.hasta}`}
                dias={serie.dias}
                diasAntes={serie.diasAntes}
                actual={serie.actual}
                antes={serie.antes}
                una="cliente"
                varias="clientes"
                base={base}
                resumen={resumenGrafica}
              />
              <div className="neg2-leyenda" aria-hidden="true">
                <span>
                  <i className="neg-linea-ej" /> {rangoTexto(datos.actual.desde, datos.actual.hasta)}
                </span>
                <span>
                  <i className="neg-linea-ej neg-linea-ej--antes" /> {rangoTexto(datos.anterior.desde, datos.anterior.hasta)}
                </span>
              </div>
            </>
          ) : (
            <Vacio icono="grafica" titulo="Todavía no hay clientes que contar" texto={CLARA_O_LOLA} />
          )}
        </Tarjeta>

        {/* 2. Por dónde llegan */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta" etiqueta="Atendido por canal">
          <Cabeza2 titulo="Atendido por canal" />
          {porCanal.some((c) => c.valor > 0) ? <Dona partes={porCanal} /> : <Vacio icono="mensaje" titulo="Todavía no hay mensajes ni correos" texto={CLARA_O_LOLA} />}
        </Tarjeta>

        {/* 3. Citas: agendadas, reagendadas y canceladas */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta" etiqueta="Citas" href={ir({ tipo: "citas" })}>
          <Cabeza2 titulo="Citas" ir />
          <Numero2 cifra={datos.citas.agendadas} contra={contra} />
          {datos.citas.canceladas !== null ? (
            <Desglose
              total={citasTotal}
              partes={[
                { nombre: "Agendadas", valor: datos.citas.agendadas.valor ?? 0 },
                { nombre: "Reagendadas", valor: datos.citas.reagendadas ?? 0 },
                { nombre: "Canceladas", valor: datos.citas.canceladas },
              ]}
            />
          ) : (
            <p className="neg2-detalle">{LOLA}</p>
          )}
        </Tarjeta>

        {/* 4. Mensajes que contestó tu equipo */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta" etiqueta="Mensajes contestados" href={ir({ tipo: "actividad" })}>
          <Cabeza2 titulo="Mensajes contestados" ir />
          <Numero2 cifra={datos.respuestas} contra={contra} />
          <p className="neg2-detalle">
            {datos.respuestas.conversaciones !== null ? `En ${cuenta(datos.respuestas.conversaciones, "conversación", "conversaciones")}` : LOLA}
          </p>
          {datos.series.respuestas ? <Linea serie={datos.series.respuestas} /> : null}
        </Tarjeta>

        {/* 5. Correos de clientes */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta" etiqueta="Correos atendidos" href={ir({ tipo: "correo" })}>
          <Cabeza2 titulo="Correos atendidos" ir />
          <Numero2 cifra={datos.correos} contra={contra} />
          <p className="neg2-detalle">{datos.correos.conAccion !== null ? `${cuenta(datos.correos.conAccion, "traía", "traían")} algo que hacer` : "Se llena cuando Altair lea tus correos."}</p>
          {datos.series.correos ? <Linea serie={datos.series.correos} /> : null}
        </Tarjeta>

        {/* 6. Lo que más preguntan */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta" etiqueta="Lo que más preguntan">
          <Cabeza2 titulo="Lo que más preguntan" />
          {datos.temas.length ? (
            <ul className="neg2-lista">
              {datos.temas.map((t) => (
                <li key={t.texto}>
                  <Enlace href={ir({ tipo: "tema", accion: t.accion })} className="neg2-fila">
                    <span className="neg2-fila__nombre" title={t.texto}>
                      {t.texto}
                    </span>
                    <span className="neg2-fila__num">{t.total}</span>
                    <span className="neg2-barra" aria-hidden="true">
                      <i style={{ transform: `scaleX(${t.total / datos.temas[0].total})` }} />
                    </span>
                  </Enlace>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio icono="mensaje" titulo={canales.correo ? "En este periodo nadie pidió algo" : "Todavía no hay temas"} texto={canales.correo ? undefined : CLARA_O_LOLA} />
          )}
        </Tarjeta>

        {/* 7. Quién te escribe más */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta" etiqueta="Quién te escribe más">
          <Cabeza2 titulo="Quién te escribe más" />
          {datos.quienes.length ? (
            <ul className="neg2-lista">
              {datos.quienes.map((c) => (
                <li key={c.clave}>
                  <Enlace href={ir({ tipo: "cliente", nombre: c.nombre, canal: c.canal })} className="neg2-fila neg2-fila--cliente">
                    <span className="neg-inicial" aria-hidden="true">
                      {c.nombre.trim().charAt(0).toLocaleUpperCase("es-MX")}
                    </span>
                    <span className="neg2-fila__nombre">
                      {c.nombre}
                      {c.nuevo && <span className="neg-nuevo">Nuevo</span>}
                      <span className="neg2-fila__de">{c.canal === "whatsapp" ? "WhatsApp" : "Correo"}</span>
                    </span>
                    <span className="neg2-fila__num">{c.total}</span>
                  </Enlace>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio icono="usuarios" titulo={canales.correo ? "En este periodo no te escribió nadie" : "Todavía no hay clientes"} texto={canales.correo ? undefined : CLARA_O_LOLA} />
          )}
        </Tarjeta>

        {/* 8. Citas de esta semana */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta" etiqueta="Citas de esta semana">
          <Cabeza2 titulo="Citas de esta semana" detalle={rangoTexto(lunes, sumarDias(lunes, 6))} />
          {datos.semana ? <Semana semana={datos.semana} hoy={datos.hoy} base={base} /> : <Vacio icono="calendario" titulo="Todavía no hay citas que contar" texto={LOLA} />}
        </Tarjeta>

        {/* 9. Días y horas (a lo ancho) */}
        <Tarjeta como="article" indice={siguiente()} className="neg2-tarjeta neg2-triple" etiqueta="Días y horas con más movimiento">
          <Cabeza2 titulo="Días y horas con más movimiento" detalle={canales.whatsapp ? "Mensajes y correos de tus clientes" : "Tus correos y tu chat del panel"} />
          {datos.calor ? (
            <Calor calor={datos.calor} diasTop={datos.diasTop} horasTop={datos.horasTop} base={base} />
          ) : (
            <Vacio icono="reloj" titulo="Todavía no hay movimiento" texto="Se llena en cuanto tu equipo atienda algo." />
          )}
        </Tarjeta>
      </div>

      {datos.ahorro !== null && (
        <p className="neg-ahorro pc-entra" style={{ "--d": `${Math.min(240, orden * 40)}ms` } as CSSProperties}>
          <Icono nombre="rayo" tam={16} />
          <span>
            Tu equipo te ahorró <strong>{cifra(datos.ahorro)}</strong> {datos.ahorro === 1 ? "conversación" : "conversaciones"}
          </span>
          <span className="neg-ahorro__de">· {canales.whatsapp ? "chats de WhatsApp que atendió Aura y correos que leyó Altair" : "correos que leyó Altair"}</span>
        </p>
      )}
    </section>
  );
}

/* ---------- Piezas del tablero (como el resumen de una tienda) ---------- */

function Cabeza2({ titulo, detalle, ir = false }: { titulo: string; detalle?: string; ir?: boolean }) {
  return (
    <div className="neg2-cabeza">
      <h2 className="neg2-titulo">{titulo}</h2>
      {ir ? <Icono nombre="chevron-derecha" tam={16} className="neg2-ir" /> : null}
      {detalle ? <span className="neg2-cabeza__detalle">{detalle}</span> : null}
    </div>
  );
}

/** El número grande y, junto, cuánto cambió contra el periodo anterior. */
function Numero2({ cifra: c, contra }: { cifra: Cifra; contra: string }) {
  return (
    <div className="neg2-numero">
      <Odometro valor={c.valor} className="neg2-cifra" />
      <Cambio cifra={c} contra={contra} />
    </div>
  );
}

/** Una dona con sus partes y su leyenda (por canal). */
function Dona({ partes }: { partes: { id: string; nombre: string; valor: number; color: string }[] }) {
  const total = partes.reduce((t, p) => t + p.valor, 0) || 1;
  const r = 42;
  const largo = 2 * Math.PI * r;
  let ya = 0;
  return (
    <div className="neg2-dona">
      <svg viewBox="0 0 120 120" role="img" aria-label={partes.map((p) => `${p.nombre}: ${p.valor}`).join(", ")}>
        <g transform="rotate(-90 60 60)">
        <circle cx="60" cy="60" r={r} className="neg2-dona__pista" />
        {partes.map((p) => {
          const tramo = (p.valor / total) * largo;
          const el = (
            <circle
              key={p.id}
              cx="60"
              cy="60"
              r={r}
              className="neg2-dona__parte"
              style={{ stroke: p.color, strokeDasharray: `${Math.max(0, tramo - 2)} ${largo}`, strokeDashoffset: -ya }}
            />
          );
          ya += tramo;
          return el;
        })}
        </g>
        <text x="60" y="58" className="neg2-dona__total">
          {cifra(total)}
        </text>
        <text x="60" y="74" className="neg2-dona__de">
          en total
        </text>
      </svg>
      <ul className="neg2-dona__leyenda">
        {partes.map((p) => (
          <li key={p.id}>
            <i style={{ background: p.color }} aria-hidden="true" />
            <span>{p.nombre}</span>
            <strong>{cifra(p.valor)}</strong>
            <span className="neg2-tenue">{Math.round((p.valor / total) * 100)} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Columnas con su porcentaje, su número y su barra (como el desglose de una tienda). */
function Desglose({ total, partes }: { total: number; partes: { nombre: string; valor: number }[] }) {
  const maximo = Math.max(1, ...partes.map((p) => p.valor));
  return (
    <ol className="neg2-desglose">
      {partes.map((p) => (
        <li key={p.nombre}>
          <span className="neg2-desglose__nombre">{p.nombre}</span>
          <span className="neg2-desglose__cifra">
            <strong>{total ? Math.round((p.valor / total) * 100) : 0} %</strong> {p.valor}
          </span>
          <span className="neg2-desglose__pista" aria-hidden="true">
            <i style={{ transform: `scaleY(${p.valor / maximo})` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Una línea chica del periodo (y la punteada del anterior). */
function Linea({ serie }: { serie: { actual: number[]; antes: number[] } }) {
  const maximo = Math.max(1, ...serie.actual, ...serie.antes);
  const puntos = (v: number[]) => v.map((y, i) => `${v.length > 1 ? (i / (v.length - 1)) * 100 : 0},${30 - (y / maximo) * 26}`).join(" ");
  return (
    <svg className="neg2-linea" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      {serie.antes.length ? <polyline points={puntos(serie.antes)} className="neg2-linea__antes" /> : null}
      <polyline points={puntos(serie.actual)} className="neg2-linea__actual" />
    </svg>
  );
}

/* ---------- Piezas ---------- */

function Cabeza({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <div className="neg-caja__cabeza">
      <h2 className="neg-caja__titulo">{titulo}</h2>
      {detalle && <p className="neg-detalle">{detalle}</p>}
    </div>
  );
}

function Cambio({ cifra: c, contra }: { cifra: Cifra; contra: string }) {
  const delta = cambio(c.valor, c.antes);
  if (delta === null) return c.valor === null ? null : <p className="neg-cambio neg-cambio--igual">Sin periodo anterior para comparar</p>;
  const tono = delta > 0 ? "sube" : delta < 0 ? "baja" : "igual";
  return (
    <p className={`neg-cambio neg-cambio--${tono}`}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        {tono === "igual" ? <path d="M3 8h10" /> : tono === "sube" ? <path d="M4.5 11.5l7-7M5.5 4.5h6v6" /> : <path d="M4.5 4.5l7 7M11.5 5.5v6h-6" />}
      </svg>
      <span className="pc-oculto">{tono === "sube" ? "Subió" : tono === "baja" ? "Bajó" : "Igual"}</span>
      {Math.abs(delta)} %<span className="neg-cambio__contra"> {contra}</span>
    </p>
  );
}

function Numero({
  indice,
  href,
  titulo,
  cifra: c,
  contra,
  detalle,
  credito,
}: {
  indice: number;
  href: string;
  titulo: string;
  cifra: Cifra;
  contra: string;
  detalle: string;
  credito: string | null;
}) {
  return (
    <Tarjeta href={href} indice={indice} className="neg-numero">
      <span className="neg-etiqueta">{titulo}</span>
      <Odometro valor={c.valor} className="neg-cifra neg-cifra--mediana" />
      <Cambio cifra={c} contra={contra} />
      <span className="neg-detalle">{detalle}</span>
      {credito && <span className="neg-credito">{credito}</span>}
      <Icono nombre="chevron" tam={16} className="neg-numero__ir" />
    </Tarjeta>
  );
}

function Semana({ semana, hoy, base }: { semana: { dia: Dia; citas: number }[]; hoy: Dia; base: string }) {
  const maximo = Math.max(1, ...semana.map((d) => d.citas));
  const total = semana.reduce((t, d) => t + d.citas, 0);
  return (
    <div className="neg-semana">
      <p className="neg-semana__total">
        <Odometro valor={total} className="neg-cifra neg-cifra--mediana" />
        <span className="neg-detalle">{total === 1 ? "cita" : "citas"} · las agenda Aura</span>
      </p>
      <ol className="neg-semana__barras">
        {semana.map((d, j) => (
          <li key={d.dia}>
            <Enlace
              href={enlaceNegocio({ tipo: "citas", dia: d.dia }, base)}
              className="neg-semana__dia"
              data-hoy={d.dia === hoy ? "" : undefined}
              data-pasado={d.dia < hoy ? "" : undefined}
              aria-label={`${fechaConDia(d.dia)}${d.dia === hoy ? " (hoy)" : ""}: ${cuenta(d.citas, "cita", "citas")}`}
            >
              <span className="neg-semana__num" aria-hidden="true">
                {d.citas}
              </span>
              <span className="neg-semana__pista" aria-hidden="true">
                <i style={{ transform: `scaleY(${d.citas / maximo})`, "--j": j } as CSSProperties} />
              </span>
              <span className="neg-semana__nombre" aria-hidden="true">
                {DIAS_CORTOS[j]}
              </span>
            </Enlace>
          </li>
        ))}
      </ol>
    </div>
  );
}
