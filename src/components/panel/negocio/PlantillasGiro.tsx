"use client";

import { useState } from "react";
import { Icono } from "@/components/base/Iconos";
import { limpiarAjustes } from "@/lib/ajustes";
import { GIROS, plantillaDe, tieneHueco, HUECO, type IdGiro, type ReglaPlantilla, type RutinaPlantilla } from "@/lib/plantillas-giro";
import { createClient } from "@/lib/supabase/client";
import { frecuenciaEnPalabras, siguienteVez, type Frecuencia } from "@/lib/tareas-tiempo";
import { claseBoton } from "../Piezas";

/**
 * Primeros pasos guiados: eliges tu tipo de negocio y Atendel te propone
 * Reglas y Rutinas comunes en tu giro. Tú marcas cuáles se quedan y llenas
 * los huecos «___»; nada se guarda solo. Las Reglas se guardan como las que
 * escribes a mano (agregarRegla) y las Rutinas en la tabla tareas (RLS: solo
 * las tuyas). En /pruebalo no se guarda nada.
 */

const NOMBRE_TIPO: Record<ReglaPlantilla["tipo"], string> = { precio: "Precio", politica: "Política", dato: "Dato", nunca: "Nunca" };

type Marcable<T> = T & { marcada: boolean };
type Estado = "listo" | "guardando" | { ok: string } | { error: string };

const frecuenciaDe = (r: RutinaPlantilla, zona: string): Frecuencia => ({ tipo: r.tipo, dias: r.dias, dia_mes: r.dia_mes, fecha: null, hora: r.hora, zona });

export function PlantillasGiro({
  demo,
  abierta: abiertaAlInicio,
  agregarRegla,
}: {
  demo: boolean;
  abierta: boolean;
  /** Guarda una Regla (la misma de «Agregar»). Regresa si se guardó. */
  agregarRegla: (fila: { tipo: ReglaPlantilla["tipo"]; texto: string }) => Promise<boolean>;
}) {
  const [abierta, setAbierta] = useState(abiertaAlInicio);
  const [giro, setGiro] = useState<IdGiro | null>(null);
  const [reglas, setReglas] = useState<Marcable<ReglaPlantilla>[]>([]);
  const [rutinas, setRutinas] = useState<Marcable<RutinaPlantilla>[]>([]);
  const [estado, setEstado] = useState<Estado>("listo");

  const elegir = (g: IdGiro) => {
    const p = plantillaDe(g);
    setGiro(g);
    setReglas(p.reglas.map((r) => ({ ...r, marcada: true })));
    setRutinas(p.rutinas.map((r) => ({ ...r, marcada: true })));
    setEstado("listo");
  };

  const marcadasReglas = reglas.filter((r) => r.marcada);
  const marcadasRutinas = rutinas.filter((r) => r.marcada);
  const conHueco = marcadasReglas.some((r) => tieneHueco(r.texto) || !r.texto.trim());
  const total = marcadasReglas.length + marcadasRutinas.length;
  const guardando = estado === "guardando";

  async function guardar() {
    if (!total || conHueco || guardando) return;
    setEstado("guardando");
    let nReglas = 0;
    for (const r of marcadasReglas) if (await agregarRegla({ tipo: r.tipo, texto: r.texto.trim().slice(0, 500) })) nReglas++;
    let nRutinas = 0;
    if (marcadasRutinas.length) {
      if (demo) nRutinas = marcadasRutinas.length;
      else {
        const supabase = createClient();
        const { data: fila } = await supabase.from("ajustes_cuenta").select("datos").maybeSingle();
        const zona = limpiarAjustes(fila?.datos).zonaHoraria;
        const ahora = Date.now();
        const filas = marcadasRutinas.flatMap((r) => {
          const f = frecuenciaDe(r, zona);
          const proxima = siguienteVez(f, ahora);
          return proxima ? [{ titulo: r.titulo, instruccion: r.instruccion, tipo: f.tipo, dias: f.dias, dia_mes: f.dia_mes, fecha: null, hora: f.hora, zona, proxima, internet: false }] : [];
        });
        const { error } = await supabase.from("tareas").insert(filas);
        if (error) console.error("plantillas: no se guardaron las rutinas", { code: error.code, message: error.message });
        else nRutinas = filas.length;
      }
    }
    const falla = nReglas < marcadasReglas.length || nRutinas < marcadasRutinas.length;
    const hecho = `${nReglas === 1 ? "1 Regla" : `${nReglas} Reglas`} y ${nRutinas === 1 ? "1 Rutina" : `${nRutinas} Rutinas`}`;
    if (falla) return setEstado({ error: `Guardé ${hecho}; lo demás no se pudo guardar. Intenta de nuevo con lo que falta.` });
    setEstado({ ok: demo ? `Listo: en tu cuenta se guardarían ${hecho}. Aquí es un ejemplo y no se guarda.` : `Listo: guardé ${hecho}. Las Rutinas las ves y las pausas en Rutinas.` });
    setGiro(null);
    setReglas([]);
    setRutinas([]);
  }

  return (
    <section className="pc-plantillas" aria-labelledby="pc-plantillas-titulo">
      <div className="pc-plantillas__cabeza">
        <div>
          <h3 id="pc-plantillas-titulo" className="pc-plantillas__titulo">
            Plantillas para tu tipo de negocio
          </h3>
          <p className="pc-plantillas__texto">Reglas y rutinas recomendadas para tu tipo de negocio. Tú eliges cuáles se guardan.</p>
        </div>
        <button type="button" className={claseBoton("borde", true)} aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}>
          {abierta ? "Cerrar" : "Usar una plantilla"}
        </button>
      </div>

      {typeof estado === "object" ? (
        <p className={"ok" in estado ? "pc-plantillas__ok" : "pc-citas-aviso pc-citas-aviso--error"} role={"ok" in estado ? "status" : "alert"}>
          <Icono nombre={"ok" in estado ? "check" : "alerta"} tam={16} />
          {"ok" in estado ? estado.ok : estado.error}
        </p>
      ) : null}

      {abierta ? (
        <div className="pc-plantillas__cuerpo">
          <div className="pc-plantillas__paso">
            <p className="pc-plantillas__pregunta">¿Qué tipo de negocio tienes?</p>
            <div className="pc-cerebro__tipos" role="group" aria-label="Tipo de negocio">
              {GIROS.map((g) => (
                <button key={g.id} type="button" className="pc-pildora" aria-pressed={giro === g.id} onClick={() => elegir(g.id)}>
                  {g.nombre}
                </button>
              ))}
            </div>
          </div>

          {giro ? (
            <>
              <fieldset className="pc-plantillas__paso">
                <legend className="pc-cerebro__titulo">Reglas que te propongo</legend>
                <p className="pc-plantillas__ayuda">Cámbialas a tu manera. Donde dice {HUECO}, escribe tu dato; si no aplica, desmárcala.</p>
                <ul className="pc-plantillas__lista">
                  {reglas.map((r, i) => (
                    <li key={i} className="pc-plantillas__fila" data-apagada={r.marcada ? undefined : ""}>
                      <input
                        type="checkbox"
                        className="pc-casilla"
                        checked={r.marcada}
                        aria-label={`Usar la regla: ${r.texto}`}
                        onChange={() => setReglas((l) => l.map((x, k) => (k === i ? { ...x, marcada: !x.marcada } : x)))}
                      />
                      <span className="pc-plantillas__tipo">{NOMBRE_TIPO[r.tipo]}</span>
                      <input
                        className="pc-campo__entrada"
                        value={r.texto}
                        maxLength={500}
                        disabled={!r.marcada}
                        aria-label="Texto de la regla"
                        aria-invalid={r.marcada && tieneHueco(r.texto) ? true : undefined}
                        onChange={(e) => setReglas((l) => l.map((x, k) => (k === i ? { ...x, texto: e.target.value } : x)))}
                      />
                    </li>
                  ))}
                </ul>
              </fieldset>

              <fieldset className="pc-plantillas__paso">
                <legend className="pc-cerebro__titulo">Rutinas que te propongo</legend>
                <p className="pc-plantillas__ayuda">Atendel las ejecuta a su hora. Lo que prepara se envía de forma automática o espera tu aprobación, según lo que elegiste en Ajustes › Automatización.</p>
                <ul className="pc-plantillas__lista">
                  {rutinas.map((r, i) => (
                    <li key={r.id} className="pc-plantillas__fila" data-apagada={r.marcada ? undefined : ""}>
                      <input
                        type="checkbox"
                        id={`pc-rutina-${r.id}`}
                        className="pc-casilla"
                        checked={r.marcada}
                        onChange={() => setRutinas((l) => l.map((x, k) => (k === i ? { ...x, marcada: !x.marcada } : x)))}
                      />
                      <label htmlFor={`pc-rutina-${r.id}`} className="pc-plantillas__rutina">
                        <span className="pc-plantillas__que">{r.titulo}</span>
                        <span className="pc-plantillas__cuando">{frecuenciaEnPalabras(frecuenciaDe(r, "America/Mexico_City"))}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>

              <div className="pc-plantillas__pie">
                {conHueco ? <p className="pc-plantillas__ayuda">Llena los {HUECO} de las Reglas marcadas, o desmárcalas.</p> : null}
                <button type="button" className={claseBoton("principal")} disabled={!total || conHueco || guardando} onClick={() => void guardar()}>
                  {guardando ? "Guardando…" : `Guardar las que marqué (${total})`}
                </button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
