"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent, type RefObject } from "react";
import { Boton } from "@/components/base/Boton";
import { Campo } from "@/components/base/Campo";
import { Icono } from "@/components/base/Iconos";
import { useIdioma } from "@/i18n/Idioma";
import { createClient } from "@/lib/supabase/client";
import type { DatosFaltantes } from "@/lib/datos-faltantes";
import { TIPOS_NEGOCIO } from "@/lib/tipos-negocio";
import { MarcoAcceso } from "./MarcoAcceso";

type Campos = "tipo" | "telefono" | "acepta";

/**
 * «Un último paso»: lo obligatorio que le falta a la cuenta (tipo de negocio, teléfono y la casilla
 * de los Términos), con los mismos campos y textos que Crear cuenta. Solo se ve lo que falta.
 */
export function FormularioCompletar({ falta }: { falta: DatosFaltantes }) {
  const { d } = useIdioma();
  const A = d.acceso;
  const E = A.errores;
  const supabase = useMemo(() => createClient(), []);
  const [tipo, setTipo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [errores, setErrores] = useState<Partial<Record<Campos, string>>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const tipoRef = useRef<HTMLSelectElement>(null);
  const telRef = useRef<HTMLInputElement>(null);
  const aceptaRef = useRef<HTMLInputElement>(null);
  const refDe: Record<Campos, RefObject<HTMLElement | null>> = { tipo: tipoRef, telefono: telRef, acepta: aceptaRef };

  const limpiar = (c: Campos) => setErrores((e) => ({ ...e, [c]: undefined }));
  const marcar = (e: Partial<Record<Campos, string>>) => {
    setErrores(e);
    const primero = (["tipo", "telefono", "acepta"] as const).find((c) => e[c]);
    if (primero) window.setTimeout(() => refDe[primero].current?.focus(), 0);
  };

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    setAviso(null);
    const e: Partial<Record<Campos, string>> = {};
    if (falta.tipo && !tipo) e.tipo = E.falta;
    if (falta.telefono && !telefono.trim()) e.telefono = E.falta;
    else if (falta.telefono && telefono.replace(/\D/g, "").length < 8) e.telefono = E.telefono;
    if (falta.acepta && !acepta) e.acepta = E.aceptar;
    if (Object.keys(e).length) return marcar(e);
    setErrores({});
    setEnviando(true);
    try {
      const r = await fetch("/api/acceso/completar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ tipo, telefono: telefono.trim(), acepta }),
      });
      const j = (await r.json().catch(() => ({}))) as { campo?: string; error?: string };
      if (r.ok) {
        window.location.assign("/panel");
        return;
      }
      if (r.status === 401) {
        window.location.assign("/entrar");
        return;
      }
      if (j.campo === "tipo" || j.campo === "telefono" || j.campo === "acepta") return marcar({ [j.campo]: j.campo === "telefono" ? E.telefono : j.campo === "acepta" ? E.aceptar : E.falta });
      setAviso(j.error || E.servicio);
    } catch {
      setAviso(E.sinConexion);
    } finally {
      setEnviando(false);
    }
  }

  async function salir() {
    await supabase.auth.signOut().catch(() => undefined);
    window.location.assign("/entrar");
  }

  return (
    <MarcoAcceso
      titulo={A.completarTitulo}
      texto={A.completarTexto}
      celular="entrar"
      intro={false}
      pie={
        <p>
          <button type="button" className="acc__enlace-boton" onClick={() => void salir()}>
            {A.completarSalir}
          </button>
        </p>
      }
    >
      {aviso ? (
        <div role="alert" className="acc__aviso">
          <Icono nombre="alerta" tam={16} className="acc__aviso-icono" />
          <p>{aviso}</p>
        </div>
      ) : null}
      <form noValidate onSubmit={enviar} className="acc__formulario" aria-label={A.completarTitulo}>
        <div className="acc__campos-alta">
          {falta.tipo ? (
            <div className="entrada entrada--flota" data-error={errores.tipo ? "true" : undefined}>
              <div className="entrada__caja">
                <select
                  ref={tipoRef}
                  id="completar-tipo"
                  name="tipo"
                  className="entrada__control acc__select"
                  value={tipo}
                  required
                  aria-invalid={errores.tipo ? true : undefined}
                  aria-describedby={errores.tipo ? "completar-tipo-error" : undefined}
                  onChange={(e) => {
                    setTipo(e.target.value);
                    limpiar("tipo");
                  }}
                >
                  <option value="">{A.tipoVacio}</option>
                  {TIPOS_NEGOCIO.map((g) => (
                    <optgroup key={g.grupo} label={g.grupo}>
                      {g.tipos.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nombre}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <label htmlFor="completar-tipo" className="entrada__etiqueta">
                  {A.tipo}
                </label>
                <Icono nombre="chevron" tam={16} className="acc__select-flecha" />
              </div>
              {errores.tipo ? (
                <div id="completar-tipo-error" className="entrada__nota entrada__nota--error">
                  {errores.tipo}
                </div>
              ) : null}
            </div>
          ) : null}
          {falta.telefono ? (
            <Campo
              ref={telRef}
              etiqueta={A.telefono}
              name="telefono"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={telefono}
              alCambiar={(v) => {
                setTelefono(v);
                limpiar("telefono");
              }}
              maxLength={30}
              required
              error={errores.telefono}
            />
          ) : null}
        </div>
        {falta.acepta ? (
          <div className="acc__casilla-grupo">
            <label className="acc__casilla">
              <input
                ref={aceptaRef}
                type="checkbox"
                name="acepta"
                checked={acepta}
                required
                aria-invalid={errores.acepta ? true : undefined}
                aria-describedby={errores.acepta ? "completar-acepta-error" : undefined}
                onChange={(e) => {
                  setAcepta(e.target.checked);
                  limpiar("acepta");
                }}
              />
              <span className="acc__casilla-caja" aria-hidden="true">
                <Icono nombre="check" tam={14} />
              </span>
              <span>
                {A.aceptoAntes}
                <Link href="/terminos" className="acc__enlace" target="_blank">
                  {A.terminos}
                </Link>
                {A.aceptoY}
                <Link href="/privacidad" className="acc__enlace" target="_blank">
                  {A.privacidad}
                </Link>
              </span>
            </label>
            {errores.acepta ? (
              <p id="completar-acepta-error" className="acc__error-campo">
                <Icono nombre="alerta" tam={16} />
                <span role="alert">{errores.acepta}</span>
              </p>
            ) : null}
          </div>
        ) : null}
        <Boton type="submit" variante="principal" tam="grande" bloque cargando={enviando}>
          {enviando ? A.enviando : A.completarBoton}
        </Boton>
      </form>
    </MarcoAcceso>
  );
}
