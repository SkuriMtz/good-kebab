"use client";

import { useId, useRef, useState } from "react";
import { Giro, Icono } from "@/components/base/Iconos";
import { MAX_CHATS, leerChat, participantes, prepararChats, quienEsElNegocio, textoDeArchivo, type Chat, type Participante } from "@/lib/chat-whatsapp";
import type { CampoPerfil } from "@/lib/nucleo-tipos";
import { Modal, claseBoton } from "../Piezas";
import { mensajeDe, type FuenteNegocio } from "./fuente";

const formatoMx = new Intl.NumberFormat("es-MX");

/**
 * «Llena tu perfil con tus chats» (Listo en 5 minutos): el dueño sube chats
 * que exportó de WhatsApp (.txt, o .zip en iPhone), dice quién es él en esos
 * chats y Atendel le propone los temas vacíos del perfil. El chat se prepara
 * aquí (src/lib/chat-whatsapp.ts: «Negocio»/«Cliente» en lugar de nombres,
 * sin teléfonos, correos ni enlaces), no se guarda, y lo propuesto queda en
 * el formulario SIN guardar: él lo revisa y toca Guardar.
 */
export function LlenarConChats({
  abierto,
  alCerrar,
  fuente,
  alProponer,
}: {
  abierto: boolean;
  alCerrar: () => void;
  fuente: FuenteNegocio;
  /** Llena los temas vacíos con lo propuesto; regresa cuántos llenó. */
  alProponer: (campos: Partial<Record<CampoPerfil, string>>) => number;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [gente, setGente] = useState<Participante[]>([]);
  const [negocio, setNegocio] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reiniciar = () => {
    setChats([]);
    setGente([]);
    setNegocio("");
    setError(null);
  };
  const cerrar = () => {
    if (enviando) return;
    reiniciar();
    alCerrar();
  };

  const elegir = async (archivos: File[]) => {
    if (!archivos.length) return;
    setLeyendo(true);
    setError(null);
    const leidos: Chat[] = [];
    const fallos: string[] = [];
    for (const archivo of archivos.slice(0, MAX_CHATS)) {
      try {
        const chat = leerChat(await textoDeArchivo(archivo));
        if (chat.mensajes.length) leidos.push(chat);
        else fallos.push(`«${archivo.name}» no parece un chat de WhatsApp: sube el .txt o el .zip que te da «Exportar chat».`);
      } catch (e) {
        fallos.push(mensajeDe(e, `No pude abrir «${archivo.name}».`));
      }
    }
    setChats(leidos);
    setGente(participantes(leidos));
    setNegocio(quienEsElNegocio(leidos) ?? "");
    setError(
      fallos.length
        ? `${fallos[0]}${fallos.length > 1 ? ` (y ${fallos.length - 1} más)` : ""}`
        : archivos.length > MAX_CHATS
          ? `Solo leí los primeros ${MAX_CHATS} chats.`
          : null,
    );
    setLeyendo(false);
  };

  const proponer = async () => {
    if (!chats.length || !negocio || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      const campos = await fuente.aprenderDeChats(prepararChats(chats, negocio));
      if (!alProponer(campos)) {
        setError(
          Object.keys(campos).length
            ? "Lo que encontré en esos chats ya lo tienes en tu perfil."
            : "No encontré precios, horarios ni datos claros en esos chats. Prueba con chats donde hayas dado esos datos.",
        );
        return;
      }
      reiniciar();
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e, "No pude leer tus chats. Intenta de nuevo."));
    } finally {
      setEnviando(false);
    }
  };

  const mensajes = chats.reduce((s, c) => s + c.mensajes.length, 0);
  return (
    <Modal
      abierto={abierto}
      alCerrar={cerrar}
      titulo="Llena tu perfil con tus chats"
      descripcion="Atendel lee cómo contestas en WhatsApp y te propone tus servicios, precios, horarios y tu forma de hablar. Tú revisas y guardas."
      pie={
        <>
          <button type="button" className={claseBoton("fantasma")} onClick={cerrar} disabled={enviando}>
            Cancelar
          </button>
          <button type="button" className={claseBoton("principal")} onClick={() => void proponer()} disabled={!chats.length || !negocio || leyendo || enviando} aria-busy={enviando || undefined}>
            {enviando ? <Giro /> : null}
            {enviando ? "Leyendo tus chats…" : "Proponer mi perfil"}
          </button>
        </>
      }
    >
      <div className="pc-guia">
        <ol className="pc-guia__pasos">
          <li>En WhatsApp, abre el chat con un cliente.</li>
          <li>Toca ⋮ (o su nombre arriba) → Más → «Exportar chat» → «Sin archivos».</li>
          <li>Guárdalo y súbelo aquí. Mejor de 3 a 5 chats, de los que tienen precios u horarios.</li>
        </ol>
        <div>
          <button type="button" className={claseBoton("borde")} onClick={() => entrada.current?.click()} disabled={leyendo || enviando} aria-busy={leyendo || undefined}>
            {leyendo ? <Giro /> : <Icono nombre="subir" tam={16} />}
            {leyendo ? "Abriendo…" : chats.length ? "Elegir otros chats" : "Elegir chats"}
          </button>
          <input
            ref={entrada}
            type="file"
            className="pc-oculto"
            accept=".txt,.zip,text/plain,application/zip"
            multiple
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const archivos = [...(e.target.files ?? [])];
              e.target.value = "";
              void elegir(archivos);
            }}
          />
        </div>
        {chats.length ? (
          <div className="pc-campo">
            <label htmlFor={`${id}-quien`} className="pc-campo__etiqueta">
              {chats.length === 1 ? "1 chat" : `${chats.length} chats`} · {formatoMx.format(mensajes)} mensajes. ¿Quién eres tú?
            </label>
            <select id={`${id}-quien`} className="pc-campo__entrada" value={negocio} onChange={(e) => setNegocio(e.target.value)} disabled={enviando}>
              {gente.slice(0, 12).map((p) => (
                <option key={p.nombre} value={p.nombre}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {error ? (
          <p className="pc-error pc-link__error" role="alert">
            <Icono nombre="alerta" tam={14} />
            {error}
          </p>
        ) : null}
        <p className="pc-modal__nota">Quitamos teléfonos, correos y enlaces antes de leerlos, y Atendel no guarda tus chats.</p>
      </div>
    </Modal>
  );
}
