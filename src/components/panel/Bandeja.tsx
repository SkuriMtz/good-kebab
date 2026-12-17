"use client";

import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icono } from "@/components/base/Iconos";
import { Marca } from "@/components/Logo";
import { AGENTE_POR_ID, AGENTES_INFO, type IdAgente } from "@/lib/agentes";
import { gruposAprobables, ordenarAprobar } from "@/lib/bandeja";
import { ContextoCuentas } from "./Armazon";
import { AvatarAgente } from "./Mensajes";
import { Desplegable, Enlace, TituloSeccion, Vacio, claseBoton, retrasoEscalon } from "./Piezas";

/* =====================================================================
   La Bandeja (documento «Cómo se ve cada pantalla», 5): lo que tu equipo te
   dejó listo, con tres pestañas.
   - Para aprobar (?vista=pendientes): una lista simple; cada renglón con el
     borde del color de su agente y Descartar · Editar · Aprobar.
   - Para revisar (&tab=revisar): la revisión del día y los archivos.
   - Hecho (&tab=hecho): lo que tu equipo ya terminó.
   El número de «Para aprobar» y el punto de «Para revisar» son los del menú.
   ===================================================================== */

export type TabBandeja = "aprobar" | "revisar" | "programadas" | "hecho";

const cifra = (n: number) => (n > 99 ? "99+" : String(n));

/** El título «Bandeja» y sus cuatro pestañas. `base`: su dirección (/panel?vista=pendientes). */
export function EncabezadoBandeja({ base, activa }: { base: string; activa: TabBandeja }) {
  const { pendientes, porRevisar } = useContext(ContextoCuentas);
  return (
    <>
      <TituloSeccion titulo="Bandeja" texto="Lo que tienes por aprobar, lo programado y lo que Atendel ya hizo." />
      <nav className="pc-pestanas" aria-label="Partes de la Bandeja">
        <Enlace href={base} className="pc-pestanas__tab" aria-current={activa === "aprobar" ? "page" : undefined}>
          <Icono nombre="check-circulo" tam={16} />
          Por aprobar
          {pendientes ? (
            <span className="pc-pestanas__cuenta" aria-label={`${pendientes} por aprobar`}>
              {cifra(pendientes)}
            </span>
          ) : null}
        </Enlace>
        <Enlace href={`${base}&tab=revisar`} className="pc-pestanas__tab" aria-current={activa === "revisar" ? "page" : undefined}>
          <Icono nombre="documento" tam={16} />
          Para revisar
          {porRevisar ? <span className="pc-pestanas__punto" role="img" aria-label="Hay algo nuevo por revisar" /> : null}
        </Enlace>
        <Enlace href={base.replace("vista=pendientes", "vista=tareas")} className="pc-pestanas__tab" aria-current={activa === "programadas" ? "page" : undefined}>
          <Icono nombre="reloj" tam={16} />
          Programadas
        </Enlace>
        <Enlace href={`${base}&tab=hecho`} className="pc-pestanas__tab" aria-current={activa === "hecho" ? "page" : undefined}>
          <Icono nombre="check-doble" tam={16} />
          Hecho
        </Enlace>
      </nav>
    </>
  );
}

/* ---------- El renglón (Para aprobar y Para revisar) ---------- */

/**
 * Línea 1: personaje chico, agente, qué es (negritas) y hace cuánto.
 * Línea 2: tipo y app. Línea 3: la vista previa de 2 líneas (al tocarla se
 * abre completa ahí mismo). Abajo, los botones. A la izquierda, el borde del
 * color del agente.
 */
export function FilaBandeja({
  agente,
  titulo,
  hace,
  etiquetas,
  tipo,
  texto,
  extra,
  acciones,
  mandando = false,
  indice = 0,
}: {
  agente?: IdAgente | null;
  titulo: string;
  hace?: string;
  /** «Nuevo», «Muy pronto», «Editado»… junto al título. */
  etiquetas?: ReactNode;
  /** Línea 2: «Correo · Gmail». */
  tipo?: string;
  /** La vista previa (2 líneas; se abre completa al tocarla). */
  texto?: string;
  /** Debajo de la vista previa: el correo que llegó, la edición, una nota o un error. */
  extra?: ReactNode;
  acciones?: ReactNode;
  /** Ya lo aprobaste: gris, con «Mandando…», mientras sale. */
  mandando?: boolean;
  indice?: number;
}) {
  const [abierta, setAbierta] = useState(false);
  const nombre = agente ? AGENTE_POR_ID[agente].nombre : "Atendel";
  return (
    <article
      className="pc-bfila pc-entra"
      data-agente={agente ?? "atendel"}
      data-mandando={mandando ? "" : undefined}
      aria-label={titulo}
      aria-busy={mandando || undefined}
      style={{ "--d": `${retrasoEscalon(indice)}ms` } as CSSProperties}
    >
      <div className="pc-bfila__linea">
        {agente ? <AvatarAgente agente={agente} tam={20} /> : <Marca className="pc-bfila__marca" />}
        <span className="pc-bfila__agente">{nombre}</span>
        <h3 className="pc-bfila__titulo">{titulo}</h3>
        {etiquetas}
        {mandando ? <span className="pc-bfila__hace">Mandando…</span> : hace ? <span className="pc-bfila__hace">{hace}</span> : null}
      </div>
      {tipo ? <p className="pc-bfila__tipo">{tipo}</p> : null}
      {texto ? (
        <button type="button" className="pc-bfila__previa" data-abierta={abierta ? "" : undefined} aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}>
          {texto}
        </button>
      ) : null}
      {extra}
      {acciones && !mandando ? <div className="pc-bfila__acciones">{acciones}</div> : null}
    </article>
  );
}

/* ---------- Para aprobar ---------- */

export type ItemAprobar = {
  id: string;
  agente?: IdAgente;
  titulo: string;
  /** Línea 2: «Correo · Gmail», «Mensaje · WhatsApp Business». */
  tipo: string;
  /** Cuándo llegó (ISO), para ordenar; `hace` es cómo se lee. */
  en?: string;
  hace?: string;
  /** Lo urgente va primero. */
  urgente?: boolean;
  /** Lo que sale (la vista previa). */
  texto?: string;
  /** Si viene de fuera (un correo, un mensaje): el original, citado y plegado. Es texto de fuera: solo se muestra. */
  original?: { de: string; texto: string; etiqueta?: string };
  /** Una línea al pie: qué pasa al aprobar, o por qué espera. */
  nota?: string;
  /** Envíos que todavía no pueden salir (WhatsApp sin conectar): «Muy pronto». */
  pronto?: boolean;
  /** Se puede cambiar el texto antes de aprobar. */
  editable?: boolean;
  /** Sin texto todavía (hay que escribirlo antes de aprobar). */
  requiereTexto?: boolean;
  /** Solo para cosas de bajo riesgo del mismo tipo (nunca correos ni dinero). */
  grupo?: { id: string; nombre: string };
  /** Lo hace de verdad (después de los 5 segundos de «Deshacer»). Regresa un error o null. */
  aprobar?: (texto?: string) => Promise<string | null>;
  descartar?: () => Promise<string | null>;
  etiquetaDescartar?: string;
  /** En lugar de Descartar · Editar · Aprobar (p. ej. un correo sin respuesta lista). */
  otros?: ReactNode;
};

type Pendiente = { timer: number; hacer: () => void };
const ESPERA = 5000;

/**
 * La lista de «Para aprobar». Al aprobar, el renglón se pone gris con
 * «Mandando…» y sale un aviso «Aprobado · Deshacer»; lo de verdad se hace a
 * los 5 segundos (así Deshacer funciona porque todavía no salió). Si cambias
 * de pantalla antes, se hace en ese momento.
 */
export function ListaAprobar({
  items,
  arriba,
  alTerminar,
  agenteInicial,
}: {
  items: ItemAprobar[];
  /** Junto al filtro (p. ej. quitar el filtro «De: …»). */
  arriba?: ReactNode;
  /** Cuando algo se aprobó o descartó de verdad. */
  alTerminar?: (item: ItemAprobar, como: "aprobado" | "descartado") => void;
  /** Con qué agente empieza el filtro (desde «Sus pendientes» de un agente). */
  agenteInicial?: IdAgente;
}) {
  const [agente, setAgente] = useState<"todos" | IdAgente>(agenteInicial ?? "todos");
  const [estados, setEstados] = useState<Record<string, "mandando" | "quitado">>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [editados, setEditados] = useState<Record<string, string>>({});
  const [editando, setEditando] = useState<string | null>(null);
  const [borrador, setBorrador] = useState("");
  const [aviso, setAviso] = useState<{ n: number; texto: string; deshacer?: () => void } | null>(null);
  const pendientes = useRef(new Map<string, Pendiente>());

  // Si te vas antes de los 5 segundos, lo que aprobaste o descartaste se hace ya
  useEffect(() => {
    const mapa = pendientes.current;
    const vaciar = () => {
      for (const [clave, p] of mapa) {
        window.clearTimeout(p.timer);
        mapa.delete(clave);
        p.hacer();
      }
    };
    window.addEventListener("pagehide", vaciar);
    return () => {
      window.removeEventListener("pagehide", vaciar);
      vaciar();
    };
  }, []);

  // El aviso se va solo
  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso((a) => (a?.n === aviso.n ? null : a)), ESPERA);
    return () => window.clearTimeout(t);
  }, [aviso]);

  const ordenados = useMemo(() => ordenarAprobar(items), [items]);
  const vivos = ordenados.filter((i) => estados[i.id] !== "quitado");
  const visibles = agente === "todos" ? vivos : vivos.filter((i) => i.agente === agente);
  const grupos = gruposAprobables(visibles.filter((i) => !estados[i.id] && i.aprobar && !i.pronto));

  const quitarDe = <T,>(r: Record<string, T>, ids: string[]) => Object.fromEntries(Object.entries(r).filter(([k]) => !ids.includes(k)));

  function lanzar(ids: string[], como: "aprobado" | "descartado") {
    const textos = Object.fromEntries(ids.map((id) => [id, editados[id]]));
    setEstados((e) => ({ ...e, ...Object.fromEntries(ids.map((id) => [id, como === "aprobado" ? "mandando" : "quitado"])) }));
    setErrores((e) => quitarDe(e, ids));
    if (editando && ids.includes(editando)) setEditando(null);
    const clave = `${como}-${ids.join(",")}-${Date.now()}`;
    const hacer = () => {
      pendientes.current.delete(clave);
      for (const id of ids) {
        const it = items.find((x) => x.id === id);
        const fn = como === "aprobado" ? it?.aprobar : it?.descartar;
        void (fn ? fn(textos[id]) : Promise.resolve(null))
          .catch(() => "Se cortó tu conexión y no sé si alcanzó a llegar. Espera a que vuelva y revisa en Hecho antes de repetirlo.")
          .then((error) => {
            if (error) {
              setEstados((e) => quitarDe(e, [id]));
              setErrores((e) => ({ ...e, [id]: error }));
              return;
            }
            setEstados((e) => ({ ...e, [id]: "quitado" }));
            if (it) alTerminar?.(it, como);
          });
      }
    };
    const timer = window.setTimeout(hacer, ESPERA);
    pendientes.current.set(clave, { timer, hacer });
    const texto = como === "descartado" ? "Descartado" : ids.length > 1 ? `Aprobaste ${ids.length}` : "Aprobado";
    setAviso({
      n: Date.now(),
      texto,
      deshacer: () => {
        window.clearTimeout(timer);
        pendientes.current.delete(clave);
        setEstados((e) => quitarDe(e, ids));
        setAviso(null);
      },
    });
  }

  const agentesFiltro = AGENTES_INFO.map((a) => ({ id: a.id, etiqueta: a.nombre, cuenta: vivos.filter((i) => i.agente === a.id).length || undefined }));

  return (
    <>
      <div className="pc-bandeja__barra">
        <div className="pc-bandeja__filtros">
          <Desplegable etiqueta="Agente" activa={agente} alElegir={(id) => setAgente(id as "todos" | IdAgente)} opciones={[{ id: "todos", etiqueta: "Todos", cuenta: vivos.length || undefined }, ...agentesFiltro]} />
          {arriba}
        </div>
        {grupos.map((g) => (
          <button key={g.id} type="button" className={claseBoton("borde", true)} onClick={() => lanzar(g.ids, "aprobado")}>
            Aprobar todo lo de {g.nombre}
          </button>
        ))}
      </div>

      {visibles.length ? (
        <div className="pc-bandeja__lista">
          {visibles.map((it, i) => {
            const nombre = it.agente ? AGENTE_POR_ID[it.agente].nombre : "Atendel";
            const texto = editados[it.id] ?? it.texto;
            const sinTexto = Boolean(it.requiereTexto && !texto?.trim());
            const enEdicion = editando === it.id;
            return (
              <FilaBandeja
                key={it.id}
                indice={i}
                agente={it.agente}
                titulo={it.titulo}
                hace={it.hace}
                mandando={estados[it.id] === "mandando"}
                tipo={it.tipo}
                texto={enEdicion ? undefined : texto}
                etiquetas={
                  <>
                    {it.urgente ? <span className="pc-estado pc-estado--atencion">Urgente</span> : null}
                    {it.pronto ? <span className="pc-estado">Muy pronto</span> : null}
                    {editados[it.id] !== undefined ? <span className="pc-estado">Editado</span> : null}
                  </>
                }
                extra={
                  <>
                    {it.original ? (
                      <details className="pc-bfila__original">
                        <summary>
                          {it.original.etiqueta ?? "Ver el correo que llegó"}
                          <Icono nombre="chevron-derecha" tam={14} />
                        </summary>
                        <blockquote>
                          <strong>{it.original.de}:</strong> {it.original.texto}
                        </blockquote>
                      </details>
                    ) : null}
                    {enEdicion ? (
                      <div className="pc-bfila__edicion">
                        <p className="pc-bfila__ayuda">{nombre} lo manda así. Cámbialo y queda listo para aprobar.</p>
                        <textarea className="pc-campo__entrada" rows={4} maxLength={4096} value={borrador} onChange={(e) => setBorrador(e.target.value)} aria-label={`Texto de «${it.titulo}»`} autoFocus />
                        <div className="pc-bfila__acciones">
                          <button type="button" className={claseBoton("fantasma", true)} onClick={() => setEditando(null)}>
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className={claseBoton("principal", true)}
                            disabled={!borrador.trim()}
                            onClick={() => {
                              setEditados((e) => ({ ...e, [it.id]: borrador.trim() }));
                              setEditando(null);
                            }}
                          >
                            Guardar
                          </button>
                        </div>
                      </div>
                    ) : null}
                    {it.nota && !enEdicion ? <p className="pc-bfila__nota">{it.nota}</p> : null}
                    {errores[it.id] ? (
                      <p className="pc-bfila__error" role="alert">
                        <Icono nombre="alerta" tam={14} />
                        {errores[it.id]}
                      </p>
                    ) : null}
                  </>
                }
                acciones={
                  enEdicion ? null : it.otros ? (
                    it.otros
                  ) : (
                    <>
                      {it.descartar ? (
                        <button type="button" className={claseBoton("fantasma", true)} onClick={() => lanzar([it.id], "descartado")}>
                          {it.etiquetaDescartar ?? "Descartar"}
                        </button>
                      ) : null}
                      {it.editable ? (
                        <button
                          type="button"
                          className={claseBoton("borde", true)}
                          onClick={() => {
                            setBorrador(texto ?? "");
                            setEditando(it.id);
                          }}
                        >
                          {sinTexto ? "Escribir respuesta" : "Editar"}
                        </button>
                      ) : null}
                      {it.aprobar ? (
                        <button type="button" className={claseBoton("principal", true)} disabled={sinTexto} onClick={() => lanzar([it.id], "aprobado")}>
                          Aprobar
                        </button>
                      ) : null}
                    </>
                  )
                }
              />
            );
          })}
        </div>
      ) : (
        <Vacio agente="lola" titulo={agente === "todos" ? "Nada por aprobar" : `Nada de ${AGENTE_POR_ID[agente].nombre} por aprobar`} texto="Tu equipo te avisa cuando deje algo listo." />
      )}

      {aviso ? (
        <div className="pc-bandeja__aviso" role="status">
          <span>{aviso.texto}</span>
          {aviso.deshacer ? (
            <button type="button" className="pc-bandeja__deshacer" onClick={aviso.deshacer}>
              Deshacer
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
