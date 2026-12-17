"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Icono, type NombreIcono } from "@/components/base/Iconos";
import { Texto } from "@/components/Texto";
import { AGENTE_POR_ID, type IdAgente } from "@/lib/agentes";
import type { IdPlan } from "@/lib/planes";
import { createClient } from "@/lib/supabase/client";
import { AvatarAgente } from "./Mensajes";
import { enlacePide } from "@/lib/datos-fuera";
import { Desplegable, Enlace, Modal, TituloSeccion, Vacio, claseBoton } from "./Piezas";
import { FilaBandeja } from "./Bandeja";
import { Seccion } from "./Secciones";
import { RevisionDiaria, type DatosRevision } from "./RevisionDiaria";

/* =====================================================================
   OFICINA: lo que tu equipo te dejó mientras no estabas (una presentación,
   un Excel, un informe). Llega "por revisar"; lo abres y lo apruebas o
   pides cambios (eso va al chat, con Atendel). Solo cambia tu revisión:
   el archivo no se toca. En /panel sale de la tabla archivos (RLS: solo
   lo tuyo; solo puedes cambiar la revisión); en /pruebalo, de ejemplo.
   ===================================================================== */

export type Revision = "revisar" | "aprobado" | "cambios";
export type TipoArchivo = "pptx" | "xlsx" | "docx" | "pdf" | "informe";

/** Lo que se ve al abrirlo en la demostración (en la cuenta real se descarga el archivo). */
export type VistaPrevia =
  | { tipo: "tabla"; columnas: string[]; filas: string[][]; nota?: string }
  | { tipo: "laminas"; laminas: { titulo: string; puntos: string[] }[] }
  | { tipo: "texto"; partes: { titulo: string; texto: string }[] };

export type ItemOficina = {
  id: string;
  nombre: string;
  tipo: TipoArchivo;
  agente: IdAgente | null;
  /** Cuándo te lo dejó (ISO). */
  en: string;
  revision: Revision;
  /** Para qué es, en una línea. */
  detalle?: string;
  /** Dónde se descarga (cuenta real). */
  abrir?: string;
  /** La conversación donde se pidió (cuenta real). */
  conversacion?: string;
  vista?: VistaPrevia;
  /** De dónde viene en la cuenta real: un archivo, o algo que hicieron por su cuenta (tabla trabajos). */
  tabla?: "archivos" | "trabajos";
};

const TIPOS: Record<TipoArchivo, { nombre: string; icono: NombreIcono }> = {
  pptx: { nombre: "Presentación", icono: "documento" },
  xlsx: { nombre: "Excel", icono: "documento" },
  docx: { nombre: "Documento", icono: "documento" },
  pdf: { nombre: "PDF", icono: "documento" },
  informe: { nombre: "Informe", icono: "documento" },
};

const ESTADO: Record<Revision, { texto: string; clase: string }> = {
  revisar: { texto: "Por revisar", clase: "pc-estado pc-estado--atencion" },
  aprobado: { texto: "Aprobado", clase: "pc-estado pc-estado--exito" },
  cambios: { texto: "Pediste cambios", clase: "pc-estado" },
};

function cuando(iso: string, ahora: number) {
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 60_000));
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

/** La miniatura de la tarjeta: un dibujo chiquito según el tipo (sin colores de marca). */
function Miniatura({ tipo }: { tipo: TipoArchivo }) {
  return (
    <span className="pc-oficina__mini" data-tipo={tipo} aria-hidden="true">
      {tipo === "xlsx" ? (
        <span className="pc-oficina__mini-tabla">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} />
          ))}
        </span>
      ) : tipo === "pptx" ? (
        <span className="pc-oficina__mini-lamina">
          <span />
          <span />
          <span />
        </span>
      ) : (
        <span className="pc-oficina__mini-hoja">
          <span />
          <span />
          <span />
          <span />
        </span>
      )}
      <span className="pc-oficina__mini-tipo">{tipo === "informe" ? "IA" : tipo.toUpperCase()}</span>
    </span>
  );
}

function Previa({ vista }: { vista: VistaPrevia }) {
  if (vista.tipo === "tabla")
    return (
      <div className="pc-previa">
        <div className="pc-previa__tabla-caja">
          <table className="pc-previa__tabla">
            <thead>
              <tr>
                {vista.columnas.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vista.filas.map((f, i) => (
                <tr key={i}>
                  {f.map((c, j) => (
                    <td key={j} className={j ? "cifras" : undefined}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {vista.nota ? <p className="pc-previa__nota">{vista.nota}</p> : null}
      </div>
    );
  if (vista.tipo === "laminas")
    return (
      <ol className="pc-previa pc-previa__laminas">
        {vista.laminas.map((l, i) => (
          <li key={l.titulo} className="pc-previa__lamina">
            <span className="pc-previa__numero cifras">{i + 1}</span>
            <p className="pc-previa__lamina-titulo">{l.titulo}</p>
            <ul>
              {l.puntos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    );
  return (
    <div className="pc-previa pc-previa__hoja">
      {vista.partes.map((p) => (
        <section key={p.titulo}>
          <h3>{p.titulo}</h3>
          {/* Con formato (listas, negritas y enlaces solo a rutas de Atendel), como en el chat */}
          <div className="pc-previa__texto">
            <Texto texto={p.texto} />
          </div>
        </section>
      ))}
    </div>
  );
}

/** El filtro de «Para revisar»: qué es cada cosa. */
type Clase = "informes" | "presentaciones" | "borradores" | "reglas";
const CLASES: { id: "todos" | Clase; etiqueta: string }[] = [
  { id: "todos", etiqueta: "Todos" },
  { id: "informes", etiqueta: "Informes" },
  { id: "presentaciones", etiqueta: "Presentaciones" },
  { id: "borradores", etiqueta: "Borradores" },
  { id: "reglas", etiqueta: "Reglas propuestas" },
];
const claseDe = (i: ItemOficina): Clase => (i.tipo === "pptx" ? "presentaciones" : /^reglas propuestas/i.test(i.nombre) ? "reglas" : /^borrador/i.test(i.nombre) ? "borradores" : "informes");

/** Línea 2: qué es («Presentación · 8 diapositivas», «Informe»). */
function tipoDe(i: ItemOficina) {
  if (claseDe(i) === "reglas") return "Reglas propuestas · De lo que me dijiste este mes";
  if (claseDe(i) === "borradores") return "Borrador";
  const n = i.vista?.tipo === "laminas" ? i.vista.laminas.length : 0;
  return [TIPOS[i.tipo].nombre, n ? `${n} ${n === 1 ? "diapositiva" : "diapositivas"}` : null].filter(Boolean).join(" · ");
}

/**
 * Bandeja › Para revisar (documento «Cómo se ve cada pantalla», 5.2): arriba
 * la revisión del día; abajo lo que tu equipo preparó, con el mismo renglón
 * de «Para aprobar». «Abrir» lo muestra; al cerrarlo sin pedir cambios pasa a
 * Hecho como revisado. «Pedir cambios» lleva al chat con el archivo nombrado.
 */
export function Oficina({
  items,
  ahora,
  alAprobar,
  alPedirCambios,
  hrefPedir,
  arriba,
  encabezado,
  alCambiarPlan,
  alAprobarPlan,
}: {
  /** Arriba de los archivos: la revisión diaria de tu equipo. */
  arriba?: ReactNode;
  /** El título «Bandeja» y sus pestañas. */
  encabezado?: ReactNode;
  items: ItemOficina[];
  ahora: number;
  /** Lo marca revisado (pasa a Hecho). Devuelve un error o null. */
  alAprobar: (id: string) => Promise<string | null> | string | null;
  /** Lo marca «Pediste cambios» (después se abre el chat). Devuelve un error o null. */
  alPedirCambios: (item: ItemOficina) => Promise<string | null> | string | null;
  /** El chat con un texto ya escrito. */
  hrefPedir: (texto: string) => string;
  /** El plan de Mira (tabla trabajos): «Pedir cambios» ahí mismo y Mira lo rehace. Devuelve un error o null. */
  alCambiarPlan?: (item: ItemOficina, pedido: string) => Promise<string | null>;
  /** «Aprobar el plan»: Atendel lo hace. Devuelve un error o null. */
  alAprobarPlan?: (item: ItemOficina) => Promise<string | null>;
}) {
  const [clase, setClase] = useState<"todos" | Clase>("todos");
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  // Siempre la versión de ahora (si Mira rehízo el plan, se ve el nuevo)
  const abierto = abiertoId ? (items.find((x) => x.id === abiertoId) ?? null) : null;
  const setAbierto = (i: ItemOficina | null) => setAbiertoId(i ? i.id : null);
  /** Planes (17 dic): pedir cambios ahí mismo y aprobar para que Atendel lo haga. */
  const esPlan = (i: ItemOficina | null) => Boolean(i && i.tabla === "trabajos" && alAprobarPlan && alCambiarPlan);
  const [cambiando, setCambiando] = useState(false);
  const [pedido, setPedido] = useState("");
  const [ocupado, setOcupado] = useState<"cambios" | "aprobar" | null>(null);
  const [errorPlan, setErrorPlan] = useState<string | null>(null);
  const abrirPlan = (i: ItemOficina, conCambios: boolean) => {
    setAbierto(i);
    setCambiando(conCambios);
    setPedido("");
    setErrorPlan(null);
  };
  async function mandarCambios() {
    if (!abierto || !alCambiarPlan || pedido.trim().length < 3) return;
    setOcupado("cambios");
    setErrorPlan(null);
    const e = await alCambiarPlan(abierto, pedido.trim());
    setOcupado(null);
    if (e) return setErrorPlan(e);
    setCambiando(false);
    setPedido("");
    setAviso({ tono: "ok", texto: "Mira rehízo el plan con tus cambios. Revísalo y apruébalo cuando te guste." });
  }
  async function aprobarPlan() {
    if (!abierto || !alAprobarPlan) return;
    setOcupado("aprobar");
    setErrorPlan(null);
    const e = await alAprobarPlan(abierto);
    setOcupado(null);
    if (e) return setErrorPlan(e);
    setAbiertoId(null);
    setAviso({ tono: "ok", texto: "Aprobaste el plan: Atendel ya lo está haciendo. Lo que termine llega a Hecho y lo que cambie algo en tus apps o le llegue a otras personas te lo deja listo en Por aprobar." });
  }
  const [aviso, setAviso] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);

  const pendientes = items.filter((i) => i.revision !== "aprobado");
  const lista = clase === "todos" ? pendientes : pendientes.filter((i) => claseDe(i) === clase);

  /** Ya lo viste (o lo descartas): pasa a Hecho como revisado. */
  async function revisado(i: ItemOficina, texto: string) {
    const e = await alAprobar(i.id);
    setAviso(e ? { tono: "error", texto: e } : { tono: "ok", texto });
  }
  const cerrar = () => {
    // Un plan no se da por revisado al cerrarlo: se aprueba, se cambia o se descarta
    if (abierto && abierto.revision === "revisar" && !esPlan(abierto)) void revisado(abierto, `«${abierto.nombre}» pasó a Hecho como revisado.`);
    setAbierto(null);
    setCambiando(false);
  };

  return (
    <Seccion>
      {encabezado ?? <TituloSeccion titulo="Para revisar" texto="La revisión del día y lo que tu equipo preparó." />}
      {arriba}
      <div className="pc-bandeja__barra">
        <div className="pc-bandeja__filtros">
          <Desplegable etiqueta="Qué ver" activa={clase} alElegir={(id) => setClase(id as "todos" | Clase)} opciones={CLASES.map((c) => ({ ...c, cuenta: (c.id === "todos" ? pendientes.length : pendientes.filter((i) => claseDe(i) === c.id).length) || undefined }))} />
        </div>
      </div>
      {aviso ? (
        <p className={`pc-citas-aviso${aviso.tono === "error" ? " pc-citas-aviso--error" : ""}`} role={aviso.tono === "error" ? "alert" : "status"}>
          <Icono nombre={aviso.tono === "error" ? "alerta" : "check"} tam={16} trazo={2} />
          {aviso.texto}
        </p>
      ) : null}

      {lista.length ? (
        <div className="pc-bandeja__lista">
          {lista.map((i, n) => {
            const reglas = claseDe(i) === "reglas";
            const pedir = hrefPedir(`Corrige «${i.nombre}» que me dejaste: `);
            const abrir = i.vista ? (
              <button type="button" className={claseBoton("principal", true)} onClick={() => setAbierto(i)}>
                {reglas ? "Ver" : "Abrir"}
              </button>
            ) : i.abrir ? (
              <a href={i.abrir} className={claseBoton("principal", true)} onClick={() => void revisado(i, `«${i.nombre}» pasó a Hecho como revisado.`)}>
                Abrir
              </a>
            ) : null;
            return (
              <FilaBandeja
                key={i.id}
                indice={n}
                agente={i.agente}
                titulo={i.nombre}
                hace={cuando(i.en, ahora)}
                tipo={tipoDe(i)}
                texto={i.detalle}
                etiquetas={i.revision === "cambios" ? <span className="pc-estado">Pediste cambios</span> : <span className="pc-estado pc-estado--azul">Nuevo</span>}
                acciones={
                  esPlan(i) ? (
                    <>
                      <button type="button" className={claseBoton("fantasma", true)} onClick={() => void revisado(i, `Descartaste «${i.nombre}».`)}>
                        Descartar
                      </button>
                      <button type="button" className={claseBoton("borde", true)} onClick={() => abrirPlan(i, true)}>
                        Pedir cambios
                      </button>
                      <button type="button" className={claseBoton("principal", true)} onClick={() => abrirPlan(i, false)}>
                        Abrir
                      </button>
                    </>
                  ) : reglas ? (
                    <>
                      <button type="button" className={claseBoton("fantasma", true)} onClick={() => void revisado(i, "Descartaste las reglas propuestas.")}>
                        Descartar
                      </button>
                      {abrir}
                    </>
                  ) : (
                    <>
                      <Enlace href={pedir} className={claseBoton("borde", true)} onClick={() => void alPedirCambios(i)}>
                        Pedir cambios
                      </Enlace>
                      {i.tipo === "pptx" && i.abrir && i.vista ? (
                        <a href={i.abrir} className={claseBoton("borde", true)}>
                          Descargar
                        </a>
                      ) : null}
                      {abrir}
                    </>
                  )
                }
              />
            );
          })}
        </div>
      ) : (
        <Vacio agente="iris" titulo={clase === "todos" ? "Nada por revisar" : "Nada de eso por revisar"} texto="Aquí llega lo que tu equipo prepara." />
      )}

      {/* Abrir: lo que trae; al cerrarlo sin pedir cambios, pasa a Hecho como revisado */}
      <Modal
        abierto={abierto !== null}
        alCerrar={cerrar}
        ancho="ancho"
        titulo={abierto?.nombre ?? ""}
        descripcion={abierto ? `${abierto.agente ? `${AGENTE_POR_ID[abierto.agente].nombre} · ` : ""}${tipoDe(abierto)} · ${cuando(abierto.en, ahora)}` : undefined}
        pie={
          abierto && esPlan(abierto) ? (
            cambiando ? (
              <>
                <button type="button" className={claseBoton("fantasma")} onClick={() => setCambiando(false)} disabled={ocupado !== null}>
                  Cancelar
                </button>
                <button type="button" className={claseBoton("principal")} onClick={() => void mandarCambios()} disabled={ocupado !== null || pedido.trim().length < 3} aria-busy={ocupado === "cambios" || undefined}>
                  {ocupado === "cambios" ? "Mira lo está rehaciendo…" : "Mandar cambios"}
                </button>
              </>
            ) : (
              <>
                <button type="button" className={claseBoton("fantasma")} onClick={() => setCambiando(true)} disabled={ocupado !== null}>
                  Pedir cambios
                </button>
                <button type="button" className={claseBoton("principal")} onClick={() => void aprobarPlan()} disabled={ocupado !== null} aria-busy={ocupado === "aprobar" || undefined}>
                  {ocupado === "aprobar" ? "Poniéndolo a trabajar…" : "Aprobar el plan"}
                </button>
              </>
            )
          ) : abierto ? (
            <>
              <Enlace
                href={hrefPedir(`Corrige «${abierto.nombre}» que me dejaste: `)}
                className={claseBoton("fantasma")}
                onClick={() => {
                  void alPedirCambios(abierto);
                  setAbierto(null);
                }}
              >
                Pedir cambios
              </Enlace>
              <button type="button" className={claseBoton("principal")} onClick={cerrar}>
                Listo
              </button>
            </>
          ) : null
        }
      >
        {abierto?.vista ? <Previa vista={abierto.vista} /> : null}
        {abierto && esPlan(abierto) ? (
          <div className="pc-plan-pie">
            {cambiando ? (
              <label className="pc-plan-cambios">
                <span className="pc-plan-cambios__titulo">¿Qué le cambias al plan?</span>
                <textarea
                  value={pedido}
                  onChange={(e) => setPedido(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Por ejemplo: primero busca los precios de la competencia y ponlos en Sheets."
                  autoFocus
                />
              </label>
            ) : (
              <p className="pc-plan-nota">Al aprobarlo, Atendel lo hace: investiga y prepara todo. Como el plan salió de tus correos y apps, lo que cambie algo en tus apps o le llegue a otras personas te lo deja listo en Por aprobar, con un toque.</p>
            )}
            {errorPlan ? (
              <p className="pc-plan-error" role="alert">
                {errorPlan}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </Seccion>
  );
}

/** El plan de Mira: rehacerlo con tus cambios o aprobarlo para que Atendel lo haga (/api/bandeja/plan). */
async function llamarPlan(cuerpo: { id: string; accion: "cambios" | "aprobar"; texto?: string }): Promise<{ error: string } | { partes: { titulo: string; texto: string }[]; detalle?: string | null }> {
  try {
    const res = await fetch("/api/bandeja/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
    const j = (await res.json().catch(() => ({}))) as { error?: unknown; partes?: unknown; detalle?: unknown };
    if (!res.ok) return { error: typeof j.error === "string" ? j.error : "No se pudo. Intenta de nuevo." };
    const partes = Array.isArray(j.partes) ? (j.partes as { titulo: string; texto: string }[]) : [];
    return { partes, detalle: typeof j.detalle === "string" ? j.detalle : null };
  } catch {
    return { error: "Se cortó tu conexión y no sé si alcanzó a llegar. Espera a que vuelva y ábrelo otra vez antes de repetirlo." };
  }
}

/** La Oficina de la cuenta real: aprobar guarda la revisión; pedir cambios la guarda y abre el chat con lo que pediste. */
export function OficinaReal({
  items,
  ahora,
  revision,
  hoy,
  hora,
  activa,
  zona,
  porAprobar,
  encabezado,
  plan,
}: {
  plan: IdPlan;
  /** "Para aprobar": lo que espera tu visto bueno (va arriba de todo). */
  porAprobar?: ReactNode;
  /** En lugar del título «Oficina» (en la Bandeja: su título y sus pestañas). */
  encabezado?: ReactNode;
  zona: string;
  items: ItemOficina[];
  ahora: number;
  revision: DatosRevision | null;
  hoy: string;
  hora: string;
  activa: boolean;
}) {
  const router = useRouter();
  const [lista, setLista] = useState(items);
  // Ya la viste: se marca leída (solo cambia leido_en)
  useEffect(() => {
    if (!revision?.id || revision.leida) return;
    void createClient().from("revisiones").update({ leido_en: new Date().toISOString() }).eq("id", revision.id).then(() => router.refresh());
  }, [revision?.id, revision?.leida, router]);
  const marcar = async (id: string, revision: Revision) => {
    const tabla = lista.find((x) => x.id === id)?.tabla ?? "archivos";
    const { error } = await createClient().from(tabla).update({ revision, revisado_en: new Date().toISOString() }).eq("id", id);
    if (error) return "No se pudo guardar. Intenta de nuevo.";
    setLista((l) => l.map((x) => (x.id === id ? { ...x, revision } : x)));
    router.refresh();
    return null;
  };
  return (
    <Oficina
      items={lista}
      ahora={ahora}
      encabezado={encabezado}
      arriba={
        <>
          {porAprobar}
          <RevisionDiaria
          revision={revision}
          hoy={hoy}
          hora={hora}
          activa={activa}
          zona={zona}
          plan={plan}
          hrefAjustes="/panel?vista=ajustes&seccion=autonomia"
          alRevisar={async () => {
            const { error } = await createClient().rpc("revisar_ahora");
            if (error) return "No se pudo revisar ahora. Intenta de nuevo.";
            router.refresh();
            return null;
          }}
          />
        </>
      }
      alAprobar={(id) => marcar(id, "aprobado")}
      alPedirCambios={(item) => marcar(item.id, "cambios")}
      hrefPedir={(t) => enlacePide(t, true)}
      alCambiarPlan={async (item, pedido) => {
        const r = await llamarPlan({ id: item.id, accion: "cambios", texto: pedido });
        if ("error" in r) return r.error;
        setLista((l) => l.map((x) => (x.id === item.id ? { ...x, revision: "revisar", detalle: r.detalle ?? x.detalle, vista: { tipo: "texto", partes: r.partes } } : x)));
        return null;
      }}
      alAprobarPlan={async (item) => {
        const r = await llamarPlan({ id: item.id, accion: "aprobar" });
        if ("error" in r) return r.error;
        setLista((l) => l.map((x) => (x.id === item.id ? { ...x, revision: "aprobado" } : x)));
        router.refresh();
        return null;
      }}
    />
  );
}
