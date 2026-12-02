"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Giro, Icono } from "@/components/base/Iconos";
import { useGoogleDisponible } from "@/components/useGoogleDisponible";
import { AvatarAgente } from "@/components/panel/Mensajes";
import { Enlace, Pildoras, Subtitulo, Tarjeta, TituloSeccion, Vacio, claseBoton } from "@/components/panel/Piezas";
import { ListaCorreos, Seccion } from "@/components/panel/Secciones";
import { partirRemitente } from "@/components/panel/remitente";
import { createClient } from "@/lib/supabase/client";
import { EVENTO_CONECTAR } from "@/components/panel/ConectarApps";

type Resultado = { asunto: string; remitente: string; resumen: string; accion: string };

type Guardado = {
  id: string;
  remitente: string | null;
  asunto: string | null;
  resumen: string;
  accion_sugerida: string | null;
  creado_en: string;
};

// Correos de ejemplo para probar sin tener que escribir uno
const EJEMPLOS = [
  {
    etiqueta: "Cliente quiere cita",
    remitente: "Laura Méndez <laura.mendez@gmail.com>",
    asunto: "Quiero agendar una cita",
    contenido:
      "Hola, buenas tardes. Quisiera agendar una cita para la próxima semana, de preferencia el martes o jueves por la tarde después de las 5. ¿Tienen disponibilidad? También quería saber qué formas de pago aceptan. Gracias.",
  },
  {
    etiqueta: "Pregunta de precios",
    remitente: "Andrea Ruiz <andrea.ruiz@hotmail.com>",
    asunto: "Precio del paquete",
    contenido:
      "Hola! Vi su publicación en Instagram. ¿Cuánto cuesta el paquete de sesiones? ¿Tienen promoción este mes? Y cuántas sesiones se necesitan normalmente.",
  },
  {
    etiqueta: "Cancelación",
    remitente: "Roberto Salinas <rsalinas@empresa.com.mx>",
    asunto: "No podré ir mañana",
    contenido:
      "Buenos días, les escribo para avisar que no podré asistir a mi cita de mañana a las 10:00 am por un tema de trabajo. ¿Me podrían reprogramar para el viernes? Una disculpa por el aviso tan tarde.",
  },
];

const formatoFecha = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const conSugerencia = (accion: string | null) => Boolean(accion && accion.trim().toLowerCase() !== "ninguna");

/**
 * Correo con Altair, dentro del panel: lo primero es tu bandeja (lo que
 * Altair ya leyó de tu Gmail) con "Revisar Gmail ahora" o "Conectar Gmail"
 * (abre «Conectar una app»: el mismo camino que todas las apps); la prueba con un correo de ejemplo queda escondida en
 * "Probar con un ejemplo". La lógica es la de siempre; solo cambió la forma (la sección del
 * panel nuevo: columna de 768px, título en serif y tarjetas de borde fino).
 */
export function Panel({ conGmail, de }: { conGmail: boolean; /** ?de=: el historial solo con lo de ese remitente (como en Pendientes y Estadísticas). */ de?: string }) {
  const supabase = useMemo(() => createClient(), []);
  const googleDisponible = useGoogleDisponible();

  const [remitente, setRemitente] = useState("");
  const [asunto, setAsunto] = useState("");
  const [contenido, setContenido] = useState("");
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historial, setHistorial] = useState<Guardado[] | null>(null);
  const [nuevos, setNuevos] = useState<Set<string>>(() => new Set());
  const [gmailCargando, setGmailCargando] = useState(false);
  const [gmailMensaje, setGmailMensaje] = useState<string | null>(null);
  // El servidor dijo que falta el permiso de Gmail: en vez de fallar, se muestra el botón de conectar
  const [faltaGmail, setFaltaGmail] = useState(false);
  /** "Probar con un ejemplo" está cerrado: lo primero es tu bandeja. */
  const [probarAbierto, setProbarAbierto] = useState(false);
  const resultadoRef = useRef<HTMLDivElement>(null);
  const idsPrevios = useRef<Set<string>>(new Set());

  // RLS se encarga de que solo regresen los resúmenes del negocio de quien inició sesión
  const cargarHistorial = useCallback(
    async (marcarNuevos = false) => {
      let q = supabase.from("resumenes_correo").select("id, remitente, asunto, resumen, accion_sugerida, creado_en");
      // Con ?de= se busca a ese remitente en la base (no solo en los 30 más recientes); el filtro exacto va abajo
      if (de) q = q.ilike("remitente", `%${de.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      const { data } = await q.order("creado_en", { ascending: false }).limit(30);
      const lista: Guardado[] = data ?? [];
      if (marcarNuevos) {
        setNuevos(new Set(lista.filter((g) => !idsPrevios.current.has(g.id)).map((g) => g.id)));
      }
      idsPrevios.current = new Set(lista.map((g) => g.id));
      setHistorial(lista);
    },
    [supabase, de],
  );

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  function usarEjemplo(ejemplo: (typeof EJEMPLOS)[number]) {
    setProbarAbierto(true);
    setRemitente(ejemplo.remitente);
    setAsunto(ejemplo.asunto);
    setContenido(ejemplo.contenido);
    setError(null);
  }

  function limpiar() {
    setRemitente("");
    setAsunto("");
    setContenido("");
    setError(null);
  }

  async function resumir(e: FormEvent) {
    e.preventDefault();
    if (cargando) return;
    if (!contenido.trim()) {
      setError("Escribe el contenido del correo de ejemplo.");
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/agente-correo/prueba", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remitente, asunto, contenido }),
      });
      const datos = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(datos.error ?? "Algo salió mal. Intenta de nuevo.");
      setResultado(datos as Resultado);
      cargarHistorial(true);
      requestAnimationFrame(() => {
        const el = resultadoRef.current;
        if (el && el.getBoundingClientRect().top > window.innerHeight * 0.7) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Intenta de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  async function revisarGmail() {
    setGmailCargando(true);
    setGmailMensaje(null);
    try {
      const res = await fetch("/api/agente-correo", { method: "POST" });
      const datos = await res.json().catch(() => ({}));
      if (!res.ok && datos.codigo === "conectar_gmail") setFaltaGmail(true);
      if (!res.ok) throw new Error(datos.error ?? "No se pudo revisar tu correo.");
      const n: number = datos.procesados ?? 0;
      setGmailMensaje(
        n === 0 ? "No tienes correos nuevos sin leer." : `Listo: resumí ${n} correo${n === 1 ? "" : "s"}. Están en tu historial.`,
      );
      cargarHistorial(true);
    } catch (err) {
      setGmailMensaje(err instanceof Error ? err.message : "No se pudo revisar tu correo.");
    } finally {
      setGmailCargando(false);
    }
  }

  // Un solo camino para conectar Gmail: la ventana «Conectar una app» (permiso de solo leer;
  // el de mandar correos se pide aparte, la primera vez que Atendel lo necesita)
  function conectarGmail() {
    window.dispatchEvent(new CustomEvent(EVENTO_CONECTAR, { detail: { app: "gmail" } }));
  }

  const hayTexto = Boolean(remitente || asunto || contenido);
  // Solo se filtra lo que se muestra; la lectura del historial no cambia
  const visibles = historial && de ? historial.filter((h) => partirRemitente(h.remitente)?.nombre === de) : historial;

  /** El botón de Gmail: revisar lo nuevo (conectado), conectar, o "Pronto" si no hay acceso con Google. */
  const botonGmail = (chico = false) =>
    conGmail && !faltaGmail ? (
      <button type="button" className={claseBoton("principal", chico)} disabled={gmailCargando} onClick={revisarGmail}>
        {gmailCargando ? <Giro /> : <Icono nombre="repetir" tam={16} />}
        {gmailCargando ? "Revisando tu Gmail" : "Revisar Gmail ahora"}
      </button>
    ) : googleDisponible ? (
      <button type="button" className={claseBoton("principal", chico)} onClick={conectarGmail}>
        Conectar Gmail
        <Icono nombre="flecha" tam={16} />
      </button>
    ) : (
      <span className="pc-estado pc-estado--neutro">Gmail: muy pronto</span>
    );

  return (
    <Seccion>
      <TituloSeccion
        titulo="Correo"
        texto="Altair lee tu Gmail y te dice de qué trata cada correo, qué tan urgente es y qué conviene contestar. Para contestar por ti te pide permiso aparte, y lo que manda requiere tu aprobación."
        acciones={
          <span id="gmail" className="pc-correo__acciones">
            {conGmail && !faltaGmail ? <span className="pc-estado pc-estado--exito">Gmail conectado</span> : null}
            {botonGmail()}
          </span>
        }
      />
      {gmailMensaje ? (
        <p className="pc-nota pc-correo__mensaje" role="status">
          {gmailMensaje}
        </p>
      ) : null}

      {/* ---------- Historial ---------- */}
      <section id="historial" aria-labelledby="historial-titulo">
        <Subtitulo
          id="historial-titulo"
          extra={
            <>
              {visibles && visibles.length > 0 ? <span className="cifras">{visibles.length}</span> : null}
              {de ? (
                <Enlace href="/panel?vista=correo#historial" className="pc-pildora pc-pildora--quitar" aria-label={`Quitar el filtro: ${de}`}>
                  De: {de}
                  <Icono nombre="cerrar" tam={14} />
                </Enlace>
              ) : null}
            </>
          }
        >
          Tu bandeja
        </Subtitulo>
        {historial === null ? (
          <p className="pc-cargando" role="status" aria-label="Cargando el historial">
            <Giro /> Cargando el historial…
          </p>
        ) : de && historial.length > 0 && visibles?.length === 0 ? (
          <Vacio
            icono="correo"
            titulo={`Nada de ${de} en lo último que leyó Altair`}
            texto="Aquí se ven los 30 resúmenes más recientes."
            accion={
              <Enlace href="/panel?vista=correo#historial" className="pc-enlace">
                Ver todo el historial
              </Enlace>
            }
          />
        ) : historial.length === 0 ? (
          <Vacio
            titulo="Todavía no hay correos leídos"
            agente="clara"
            texto={
              conGmail
                ? "Toca «Revisar Gmail ahora» y Altair resume tus correos sin leer: de qué tratan, qué tan urgentes son y qué conviene contestar."
                : "Conecta tu Gmail y Altair resume tus correos sin leer: de qué tratan, qué tan urgentes son y qué conviene contestar."
            }
            accion={botonGmail(true)}
          />
        ) : (
          <ListaCorreos
            correos={(visibles ?? historial).map((item) => ({
              id: item.id,
              remitente: partirRemitente(item.remitente)?.nombre ?? "Sin remitente",
              asunto: item.asunto || "(sin asunto)",
              resumen: item.resumen,
              fecha: formatoFecha.format(new Date(item.creado_en)),
              nuevo: nuevos.has(item.id),
              // La acción lleva a sus pendientes (los correos que piden lo mismo)
              accion: conSugerencia(item.accion_sugerida) ? (item.accion_sugerida ?? undefined) : undefined,
              hrefAccion: conSugerencia(item.accion_sugerida) ? `/panel?vista=pendientes&tipo=correos&accion=${encodeURIComponent(item.accion_sugerida ?? "")}` : undefined,
            }))}
          />
        )}
      </section>

      {/* ---------- Probar con un ejemplo (escondido: Altair ya lee tu bandeja) ---------- */}
      <details className="pc-probar" open={probarAbierto} onToggle={(e) => setProbarAbierto(e.currentTarget.open)}>
        <summary className="pc-probar__resumen">
          <Icono nombre="rayo" tam={16} />
          Probar con un ejemplo
        </summary>
        <section id="probar" aria-labelledby="probar-titulo" className="pc-correo-prueba">
          <Tarjeta como="div" className="pc-formulario">
            <h2 id="probar-titulo" className="pc-formulario__titulo">
              Un correo de ejemplo
            </h2>
            <Pildoras
              etiqueta="Correos de ejemplo"
              activa=""
              alElegir={(id) => {
                const ejemplo = EJEMPLOS.find((e) => e.etiqueta === id);
                if (ejemplo) usarEjemplo(ejemplo);
              }}
              opciones={EJEMPLOS.map((e) => ({ id: e.etiqueta, etiqueta: e.etiqueta }))}
            />
            <form onSubmit={resumir} className="pc-formulario__campos" noValidate>
              <label className="pc-campo">
                <span className="pc-campo__etiqueta">De</span>
                <input className="pc-campo__entrada" name="remitente" value={remitente} onChange={(e) => setRemitente(e.target.value)} placeholder="Juan Pérez <juan@correo.com>" maxLength={300} />
              </label>
              <label className="pc-campo">
                <span className="pc-campo__etiqueta">Asunto</span>
                <input className="pc-campo__entrada" name="asunto" value={asunto} onChange={(e) => setAsunto(e.target.value)} placeholder="¿De qué trata?" maxLength={300} />
              </label>
              <label className="pc-campo">
                <span className="pc-campo__etiqueta">Contenido</span>
                <textarea className="pc-campo__entrada pc-campo__entrada--largo" name="contenido" value={contenido} onChange={(e) => setContenido(e.target.value)} placeholder="El texto del correo de ejemplo" maxLength={5000} rows={6} />
              </label>
              <div className="pc-formulario__botones">
                <button type="submit" className={claseBoton("principal")} disabled={cargando} aria-busy={cargando || undefined}>
                  {cargando ? <Giro /> : <Icono nombre="rayo" tam={16} />}
                  {cargando ? "Leyendo el correo" : "Resumir con IA"}
                </button>
                {hayTexto && !cargando ? (
                  <button type="button" className={claseBoton("fantasma")} onClick={limpiar}>
                    Limpiar
                  </button>
                ) : null}
              </div>
              {error ? (
                <p role="alert" className="pc-error">
                  {error}
                </p>
              ) : null}
            </form>
          </Tarjeta>

          <div ref={resultadoRef} aria-live="polite" className="pc-resultado">
            {resultado ? (
              <Tarjeta como="div" className="pc-resultado__tarjeta pc-entra">
                <p className="pc-resultado__quien">
                  <AvatarAgente agente="clara" tam={24} />
                  Resumen de Altair
                </p>
                <p className="pc-resultado__origen">
                  {resultado.remitente} · {resultado.asunto}
                </p>
                <p className="pc-resultado__texto">{resultado.resumen}</p>
                {conSugerencia(resultado.accion) ? (
                  <p className="pc-correo__accion">
                    <Icono nombre="flecha" tam={16} />
                    {resultado.accion}
                  </p>
                ) : null}
              </Tarjeta>
            ) : cargando ? (
              <p className="pc-cargando" role="status">
                <Giro /> Altair está leyendo el correo…
              </p>
            ) : (
              <p className="pc-nota">El resumen aparece aquí: de qué trata el correo, qué tan urgente es y qué conviene contestar.</p>
            )}
          </div>
        </section>

      </details>
    </Seccion>
  );
}
