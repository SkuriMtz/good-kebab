"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icono } from "@/components/base/Iconos";
import { LOGO_APP } from "@/lib/conexiones/logos";
import type { CasoFicha, EstadoCliente, FichaCliente, VisitaCliente } from "@/lib/clientes";
import { Enlace, Pildoras, TituloSeccion, Vacio, claseBoton } from "./Piezas";
import { Seccion } from "./Secciones";

/* =====================================================================
   CLIENTES (17 dic, lo eligió el dueño): la ficha de cada cliente, no su
   plática (esa ya se ve en tu WhatsApp). Cada cuánto viene, su próxima cita,
   sus visitas y a quién traer de vuelta, con «Abrir en WhatsApp».
   En el celular: la lista y, al tocar, la ficha (con «‹ Clientes»).
   En la compu: la lista a la izquierda y la ficha a la derecha.
   ===================================================================== */

type Filtro = "todos" | "volver" | "nuevos";

const MESES = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const MESES_ANIO = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const SEMANA = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
const MES_ANIO = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
const fechaDe = (dia: string) => new Date(`${dia}T12:00:00Z`);

function fecha(dia: string, hoy: string) {
  return (dia.slice(0, 4) === hoy.slice(0, 4) ? MESES : MESES_ANIO).format(fechaDe(dia)).replace(/\./g, "");
}

/** «2 semanas», «3 meses» */
function lapso(dias: number) {
  if (dias <= 1) return "1 día";
  if (dias < 14) return `${dias} días`;
  if (dias < 60) return `${Math.round(dias / 7)} semanas`;
  const meses = Math.round(dias / 30);
  return meses === 1 ? "1 mes" : `${meses} meses`;
}

const cada = (dias: number) => (dias <= 1 ? "diario" : dias === 7 ? "cada semana" : `cada ${lapso(dias)}`);

function iniciales(c: FichaCliente) {
  const partes = (c.nombre ?? "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return c.telefono.slice(-2);
  return (partes[0][0] + (partes[1]?.[0] ?? "")).toUpperCase();
}

function lineaDe(c: FichaCliente, hoy: string) {
  const partes: string[] = [];
  if (c.cadaDias) partes.push(`Viene ${cada(c.cadaDias)}`);
  if (c.proxima) partes.push(`próxima: ${fecha(c.proxima.dia, hoy)}, ${c.proxima.hora}`);
  else if (c.visitas[0]) partes.push(`última vez: ${fecha(c.visitas[0].dia, hoy)}`);
  else if (c.casos[0]?.pidio) partes.push(c.casos[0].pidio);
  else partes.push("todavía no tiene citas");
  const texto = partes.join(" · ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function estadoDe(c: FichaCliente, hoy: string): { estado: EstadoCliente; texto: string } {
  if (c.estado === "nuevo") return { estado: "nuevo", texto: "Nuevo" };
  if (c.estado === "traer_de_vuelta") {
    return {
      estado: "traer_de_vuelta",
      texto: c.extranamosEn ? `Le escribimos «te extrañamos» el ${fecha(c.extranamosEn.slice(0, 10), hoy)}` : `Lleva ${lapso(c.diasSinVenir ?? 0)} sin venir`,
    };
  }
  return { estado: "al_dia", texto: "Al día" };
}

export function ClientesVista({ clientes, hoy }: { clientes: FichaCliente[] | null; /** Hoy en la zona del negocio (AAAA-MM-DD). */ hoy: string }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [elegido, setElegido] = useState<string | null>(null);
  const lista = useMemo(() => clientes ?? [], [clientes]);
  const volver = lista.filter((c) => c.estado === "traer_de_vuelta").length;
  const nuevos = lista.filter((c) => c.estado === "nuevo").length;
  const visibles = lista.filter((c) => (filtro === "volver" ? c.estado === "traer_de_vuelta" : filtro === "nuevos" ? c.estado === "nuevo" : true));
  // En la compu se ve la ficha del primero si no has elegido; en el celular, solo la que tocaste
  const ficha = visibles.find((c) => c.telefono === elegido) ?? visibles[0] ?? null;

  const resumen =
    clientes === null
      ? undefined
      : lista.length
        ? `${lista.length} ${lista.length === 1 ? "cliente" : "clientes"}${volver ? ` · ${volver} para traer de vuelta` : ""}`
        : "La ficha de cada cliente: cada cuánto viene, su próxima cita y a quién traer de vuelta.";

  return (
    <Seccion ancha>
      <TituloSeccion titulo="Clientes" texto={resumen} />
      {clientes === null ? (
        <p className="pc-aviso" role="alert">
          No se pudieron leer tus clientes. Intenta de nuevo en un momento.
        </p>
      ) : !lista.length ? (
        <Vacio icono="clientes" titulo="Todavía no hay clientes" texto="Aquí aparece cada cliente cuando Aura atienda tu WhatsApp o agende sus citas: cada cuánto viene, su próxima cita y a quién traer de vuelta. Su plática la ves en tu WhatsApp." />
      ) : (
        <div className="pc-clientes" data-viendo={elegido ? "" : undefined}>
          <div className="pc-clientes__izq">
            <Pildoras
              etiqueta="Qué clientes ver"
              activa={filtro}
              alElegir={(id) => {
                setFiltro(id as Filtro);
                setElegido(null);
              }}
              opciones={[
                { id: "todos", etiqueta: "Todos", cuenta: lista.length },
                { id: "volver", etiqueta: "Traer de vuelta", cuenta: volver },
                { id: "nuevos", etiqueta: "Nuevos", cuenta: nuevos },
              ]}
            />
            {visibles.length ? (
              <ul className="pc-clientes__lista">
                {visibles.map((c) => {
                  const e = estadoDe(c, hoy);
                  return (
                    <li key={c.telefono}>
                      <button type="button" className="pc-cli" aria-current={ficha?.telefono === c.telefono ? "true" : undefined} onClick={() => setElegido(c.telefono)}>
                        <span className="pc-cli__ini" aria-hidden="true">
                          {iniciales(c)}
                        </span>
                        <span className="pc-cli__textos">
                          <span className="pc-cli__nombre">{c.nombre ?? c.legible}</span>
                          <span className="pc-cli__linea">{lineaDe(c, hoy)}</span>
                          <span className="pc-cli__estado" data-estado={e.estado}>
                            {e.texto}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="pc-clientes__nada">{filtro === "volver" ? "Nadie ha dejado de venir. Todos van a su ritmo." : "No hay clientes nuevos."}</p>
            )}
          </div>
          {ficha ? <Ficha c={ficha} hoy={hoy} alVolver={() => setElegido(null)} /> : null}
        </div>
      )}
    </Seccion>
  );
}

function Visita({ v, hoy }: { v: VisitaCliente; hoy: string }) {
  return (
    <li className="pc-ficha__visita">
      <span>
        {fecha(v.dia, hoy)}
        {v.servicio ? ` · ${v.servicio}` : ""}
      </span>
      <span className="cifras">{v.hora}</span>
    </li>
  );
}

/** Cómo quedó cada caso (capa 2, CRM), en palabras. */
const ESTADO_CASO: Record<string, string> = { abierto: "Pendiente", cotizado: "Cotizado", agendado: "Agendado", cerrado: "Hecho", perdido: "No se hizo", con_el_dueno: "Lo ves tú" };
const PESOS = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 });

function Caso({ k, hoy }: { k: CasoFicha; hoy: string }) {
  const quedo = [k.quedo, k.monto != null && !(k.quedo ?? "").includes("$") ? PESOS.format(k.monto) : ""].filter(Boolean).join(" · ");
  return (
    <li className="pc-ficha__visita">
      <span>
        {fecha(k.fecha.slice(0, 10), hoy)}
        {k.pidio ? ` · ${k.pidio}` : ""}
        {quedo ? <span className="pc-ficha__sub" style={{ display: "block" }}>{quedo}</span> : null}
      </span>
      <span className="cifras">{ESTADO_CASO[k.estado] ?? k.estado}</span>
    </li>
  );
}

function Ficha({ c, hoy, alVolver }: { c: FichaCliente; hoy: string; alVolver: () => void }) {
  const router = useRouter();
  const [regresando, setRegresando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const pregunta = `Cuéntame del cliente ${c.legible}: sus citas, cada cuánto viene y si hay que hacer algo.`;
  /** Pase a humano: se lo regresas a Aura (vuelve a contestarle). */
  async function regresarAAura() {
    setRegresando(true);
    setAviso(null);
    try {
      const r = await fetch("/api/clientes/aura", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ telefono: c.telefono }) });
      const j = (await r.json().catch(() => null)) as { mensaje?: string; error?: string } | null;
      setAviso(r.ok ? (j?.mensaje ?? "Listo.") : (j?.error ?? "No se pudo. Intenta de nuevo."));
      if (r.ok) router.refresh();
    } catch {
      setAviso("Se cortó tu conexión y no sé si alcanzó a llegar. Cuando vuelva, revisa esta ficha.");
    }
    setRegresando(false);
  }
  return (
    <article className="pc-ficha" aria-label={`Ficha de ${c.nombre ?? c.legible}`}>
      <button type="button" className="pc-ficha__volver" onClick={alVolver}>
        <Icono nombre="chevron-izquierda" tam={18} />
        Clientes
      </button>
      <header className="pc-ficha__cabeza">
        <h2 className="pc-ficha__nombre">{c.nombre ?? c.legible}</h2>
        <p className="pc-ficha__sub">
          {c.nombre ? `${c.legible} · ` : ""}
          {c.desde ? `Cliente desde ${MES_ANIO.format(fechaDe(c.desde))}` : "Cliente"}
        </p>
      </header>

      {c.conElDueno ? (
        <section className="pc-ficha__bloque">
          <h3 className="pc-ficha__titulo">Lo atiendes tú</h3>
          <p className="pc-ficha__texto">
            {c.conElDueno.resumen ?? "Aura te lo pasó para que lo decidas tú."} Mientras, Aura no le contesta: contéstale desde tu Bandeja o regrésaselo.
          </p>
        </section>
      ) : null}

      {c.queTrae ? (
        <section className="pc-ficha__bloque">
          <h3 className="pc-ficha__titulo">Qué trae</h3>
          <p className="pc-ficha__texto">{c.queTrae}</p>
        </section>
      ) : null}

      {c.proxima ? (
        <section className="pc-ficha__bloque pc-ficha__proxima">
          <Icono nombre="calendario" tam={18} />
          <span>
            <b>
              Próxima cita: {SEMANA.format(fechaDe(c.proxima.dia)).replace(/\./g, "")}, {c.proxima.hora}
            </b>
            {c.proxima.servicio ? <small>{c.proxima.servicio}</small> : null}
          </span>
        </section>
      ) : null}

      {c.cadaDias || c.estado === "traer_de_vuelta" ? (
        <section className="pc-ficha__bloque">
          <h3 className="pc-ficha__titulo">Cada cuánto viene</h3>
          <p className="pc-ficha__texto">
            {c.cadaDias ? `Viene ${cada(c.cadaDias)}` : "Vino una vez"}
            {c.diasSinVenir !== null && !c.proxima ? `; lleva ${lapso(c.diasSinVenir)} sin venir.` : "."}
            {c.extranamosEn ? ` Le escribimos «te extrañamos» el ${fecha(c.extranamosEn.slice(0, 10), hoy)}.` : ""}
          </p>
        </section>
      ) : null}

      {c.casos.length ? (
        <section className="pc-ficha__bloque">
          <h3 className="pc-ficha__titulo">Lo que ha pedido</h3>
          <ul className="pc-ficha__visitas">
            {c.casos.map((k) => (
              <Caso key={k.fecha} k={k} hoy={hoy} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="pc-ficha__bloque">
        <h3 className="pc-ficha__titulo">Sus visitas</h3>
        {c.visitas.length ? (
          <>
            <ul className="pc-ficha__visitas">
              {c.visitas.map((v) => (
                <Visita key={`${v.dia}-${v.hora}`} v={v} hoy={hoy} />
              ))}
            </ul>
            <p className="pc-ficha__total">
              {c.totalVisitas} {c.totalVisitas === 1 ? "visita" : "visitas"}
              {c.totalVisitas > c.visitas.length ? ` (aquí, las ${c.visitas.length} más nuevas)` : ""}
            </p>
          </>
        ) : (
          <p className="pc-ficha__texto">Todavía no ha venido.</p>
        )}
      </section>

      <div className="pc-ficha__acciones">
        <a href={`https://wa.me/${c.telefono}`} target="_blank" rel="noopener noreferrer" className={`${claseBoton("borde")} pc-ficha__wa`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo chico y fijo */}
          <img src={LOGO_APP.whatsapp_business} alt="" width={18} height={18} />
          Abrir en WhatsApp
        </a>
        <Enlace href={`/panel?vista=chat&pide=${encodeURIComponent(pregunta)}`} className={claseBoton("principal")}>
          Preguntarle a Atendel
        </Enlace>
        {c.conElDueno ? (
          <button type="button" className={claseBoton("borde")} disabled={regresando} onClick={regresarAAura}>
            {regresando ? "Regresándoselo…" : "Que Aura lo vuelva a atender"}
          </button>
        ) : null}
      </div>
      {aviso ? (
        <p className="pc-ficha__texto" role="status">
          {aviso}
        </p>
      ) : null}
    </article>
  );
}
