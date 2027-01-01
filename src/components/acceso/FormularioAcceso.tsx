"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Boton } from "@/components/base/Boton";
import { Campo, CampoCorreo } from "@/components/base/Campo";
import { Icono } from "@/components/base/Iconos";
import { useGoogleDisponible } from "@/components/useGoogleDisponible";
import { CodigoCasillas } from "./CodigoCasillas";

/** La «G» de Google, la que pide su guía para los botones de «Continuar con Google». */
function LogoGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
import { correoValido } from "@/lib/lista";
import { createClient } from "@/lib/supabase/client";
import {
  destinoSeguro,
  edadDe,
  leerFecha,
  soloDigitos,
} from "@/lib/acceso-formulario";
import { TIPOS_NEGOCIO } from "@/lib/tipos-negocio";
import { useIdioma } from "@/i18n/Idioma";
import { MarcoAcceso } from "./MarcoAcceso";
import { TURNSTILE_CLAVE, Turnstile, precargarTurnstile } from "./Turnstile";

type Modo = "entrar" | "crear";
const ESPERA = 60;

type Respuesta = { estado: number; datos: Record<string, unknown> };
/** POST de JSON a nuestras rutas; si no hay red, estado 0. */
async function enviarJson(ruta: string, cuerpo: unknown): Promise<Respuesta> {
  try {
    const r = await fetch(ruta, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      credentials: "same-origin",
    });
    const datos = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return { estado: r.status, datos };
  } catch {
    return { estado: 0, datos: {} };
  }
}

/**
 * Entrar y crear cuenta: el mismo diseño y la misma mecánica.
 * Paso 1: correo (y, al crear, los datos del negocio —obligatorios menos el resumen— y la casilla de los
 * Términos). Paso 2: el código de 6 dígitos que llegó al correo.
 * Con Google, directo. Los errores salen junto al campo o arriba, siempre
 * en español sencillo (nunca el texto técnico del servidor).
 */
/** Crear cuenta, un dato por pantalla: en qué pantalla va cada campo. */
const ETAPA_DE = {
  correo: 0,
  nombre: 1,
  nacimiento: 2,
  negocio: 3,
  tipo: 4,
  telefono: 5,
  resumen: 6,
  acepta: 6,
} as const;
/** La última pantalla de datos (resumen, casilla y enviar). */
const ULTIMA = 6;

export function FormularioAcceso({
  modo,
  errorInicial = false,
  errorAlta,
  cuadro,
}: {
  modo: Modo;
  errorInicial?: boolean;
  /** Solo para revisar la entrada en celular: la congela en este segundo. */
  cuadro?: number;
  /** No se pudo crear la cuenta: ya había una con el mismo correo (alias) o muchas desde esta conexión. */
  errorAlta?: "alias" | "limite";
}) {
  const { d } = useIdioma();
  const A = d.acceso;
  const M = A[modo];
  const E = A.errores;
  const crear = modo === "crear";
  const supabase = useMemo(() => createClient(), []);
  const google = useGoogleDisponible();

  const [paso, setPaso] = useState<1 | 2>(1);
  const [correo, setCorreo] = useState("");
  const [nombre, setNombre] = useState("");
  const [nacimiento, setNacimiento] = useState("");
  const [negocio, setNegocio] = useState("");
  const [tipo, setTipo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [resumen, setResumen] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [trampa, setTrampa] = useState("");
  // Mientras se comprueba que es una persona, la verificación toma el lugar del campo (correo o código)
  const [comprobando, setComprobando] = useState(false);
  // Crear cuenta va paso por paso: un dato por pantalla (ETAPAS); con Google no se pide el correo
  const [etapa, setEtapa] = useState(0);
  const [conG, setConG] = useState(false);

  const [enviando, setEnviando] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [verificando, setVerificando] = useState(false);
  const [espera, setEspera] = useState(0);
  const [errores, setErrores] = useState<
    Partial<
      Record<
        | "correo"
        | "nombre"
        | "nacimiento"
        | "negocio"
        | "tipo"
        | "telefono"
        | "resumen"
        | "acepta"
        | "codigo",
        string
      >
    >
  >({});
  const [aviso, setAviso] = useState<string | null>(
    errorAlta === "alias"
      ? A.cuentaAlias
      : errorAlta === "limite"
        ? A.muchasAltas
        : errorInicial
          ? A.noInicio
          : null,
  );
  const [info, setInfo] = useState<string | null>(null);

  const correoRef = useRef<HTMLInputElement>(null);
  const nombreRef = useRef<HTMLInputElement>(null);
  const nacRef = useRef<HTMLInputElement>(null);
  const negocioRef = useRef<HTMLInputElement>(null);
  const tipoRef = useRef<HTMLSelectElement>(null);
  const telRef = useRef<HTMLInputElement>(null);
  const aceptaRef = useRef<HTMLInputElement>(null);
  const codigoRef = useRef<HTMLInputElement>(null);
  const vieneDelPaso2 = useRef(false);

  // Al cambiar de dato (crear cuenta), el foco va a su campo
  const etapaMontada = useRef(false);
  useEffect(() => {
    if (!etapaMontada.current) {
      etapaMontada.current = true;
      return;
    }
    const campo = [
      correoRef,
      nombreRef,
      nacRef,
      negocioRef,
      tipoRef,
      telRef,
      aceptaRef,
    ][etapa]?.current;
    window.setTimeout(() => campo?.focus(), 0);
  }, [etapa]);

  // Al cambiar de paso, el foco va al campo que toca
  useEffect(() => {
    if (paso === 2) {
      vieneDelPaso2.current = true;
      codigoRef.current?.focus();
    } else if (vieneDelPaso2.current) {
      vieneDelPaso2.current = false;
      correoRef.current?.focus();
    }
  }, [paso]);

  useEffect(precargarTurnstile, []);

  // Si la verificación se va y el campo regresa (falló o fue un reenvío), el foco regresa con él
  const comprobaba = useRef(false);
  useEffect(() => {
    if (comprobaba.current && !comprobando)
      (paso === 2 ? codigoRef : crear ? aceptaRef : correoRef).current?.focus();
    comprobaba.current = comprobando;
  }, [comprobando, paso, crear]);

  // Cuenta regresiva del reenvío
  useEffect(() => {
    if (espera <= 0) return;
    const id = window.setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [espera]);

  function limpiar(campo: keyof typeof errores) {
    setErrores((e) => (e[campo] ? { ...e, [campo]: undefined } : e));
  }

  function mensajeDeEstado(r: Respuesta) {
    if (r.estado === 0) return E.sinConexion;
    // Se acabaron los correos de todo Atendel (no es por esta persona): que entre con Google
    if (r.estado === 429)
      return r.datos.motivo === "correo" ? E.sinCorreo : E.muchos;
    if (r.estado === 503) return E.servicio;
    return E.noSeEnvio;
  }

  /** Los datos del alta: todos obligatorios menos el resumen. También los revisa el servidor. */
  function revisarAlta(
    marcar: (
      campo: keyof typeof errores,
      texto: string,
      el: HTMLElement | null,
    ) => void,
  ) {
    if (!nombre.trim()) marcar("nombre", E.falta, nombreRef.current);
    if (!nacimiento) marcar("nacimiento", E.falta, nacRef.current);
    else {
      const edad = edadDe(nacimiento);
      if (!leerFecha(nacimiento) || edad === null)
        marcar("nacimiento", E.fechaInvalida, nacRef.current);
      else if (edad < 18) marcar("nacimiento", E.menor, nacRef.current);
    }
    if (!negocio.trim()) marcar("negocio", E.falta, negocioRef.current);
    if (!tipo) marcar("tipo", E.falta, tipoRef.current);
    if (!telefono.trim()) marcar("telefono", E.falta, telRef.current);
    else if (telefono.replace(/\D/g, "").length < 8)
      marcar("telefono", E.telefono, telRef.current);
    if (!acepta) marcar("acepta", E.aceptar, aceptaRef.current);
  }

  /** Todos los errores del alta (y del correo si no es con Google), con el primer campo que falla. */
  function erroresAlta() {
    const e: typeof errores = {};
    let primero: HTMLElement | null = null;
    const marcar = (
      campo: keyof typeof errores,
      texto: string,
      el: HTMLElement | null,
    ) => {
      e[campo] = texto;
      primero ??= el;
    };
    if (!conG) {
      if (!correo.trim()) marcar("correo", E.escribeCorreo, correoRef.current);
      else if (!correoValido(correo))
        marcar("correo", E.revisaCorreo, correoRef.current);
    }
    revisarAlta(marcar);
    return { e, primero: primero as HTMLElement | null };
  }

  /** Revisa solo el dato de esta pantalla; si está bien, pasa a la siguiente. */
  function avanzar() {
    setAviso(null);
    const { e } = erroresAlta();
    const aqui = Object.fromEntries(
      Object.entries(e).filter(
        ([campo]) => ETAPA_DE[campo as keyof typeof ETAPA_DE] === etapa,
      ),
    );
    if (Object.keys(aqui).length) {
      setErrores(aqui);
      window.setTimeout(
        () =>
          [
            correoRef,
            nombreRef,
            nacRef,
            negocioRef,
            tipoRef,
            telRef,
            aceptaRef,
          ][etapa]?.current?.focus(),
        0,
      );
      return;
    }
    setErrores({});
    setEtapa(etapa + 1);
  }

  /** Si algo falla al final, regresa a la pantalla de ese dato. */
  function irAlError(e: typeof errores) {
    const primera = Math.min(
      ...Object.keys(e).map(
        (c) => ETAPA_DE[c as keyof typeof ETAPA_DE] ?? ULTIMA,
      ),
    );
    setErrores(e);
    setEtapa(primera);
  }

  /** Los datos del alta tal como van al servidor (sin los vacíos). */
  const datosAlta = () =>
    Object.fromEntries(
      Object.entries({
        nombre: nombre.trim(),
        nacimiento,
        negocio: negocio.trim(),
        tipo,
        telefono: telefono.trim(),
        resumen: resumen.trim(),
      }).filter(([, v]) => v),
    );

  /**
   * Pide el código. `reenvio` no revisa de nuevo el formulario (ya se revisó).
   * Sin `token`, primero se comprueba que es una persona; al pasar, se vuelve a llamar con él.
   */
  async function pedirCodigo(reenvio: boolean, token?: string) {
    if (enviando) return;
    setAviso(null);
    setInfo(null);
    if (!reenvio) {
      const e: typeof errores = {};
      let primero: HTMLElement | null = null;
      const marcar = (
        campo: keyof typeof errores,
        texto: string,
        el: HTMLElement | null,
      ) => {
        e[campo] = texto;
        primero ??= el;
      };
      if (crear) {
        const todo = erroresAlta();
        if (Object.keys(todo.e).length) {
          irAlError(todo.e);
          return;
        }
      } else if (!correo.trim())
        marcar("correo", E.escribeCorreo, correoRef.current);
      else if (!correoValido(correo))
        marcar("correo", E.revisaCorreo, correoRef.current);
      if (Object.keys(e).length) {
        setErrores(e);
        window.setTimeout(() => (primero as HTMLElement | null)?.focus(), 0);
        return;
      }
      setErrores({});
    }
    if (TURNSTILE_CLAVE && !token) {
      setComprobando(true);
      return;
    }
    setEnviando(true);
    const datos = crear ? datosAlta() : undefined;
    const r = await enviarJson("/api/acceso/codigo", {
      correo: correo.trim(),
      modo,
      ...(datos && Object.keys(datos).length ? { datos } : {}),
      ...(crear ? { acepta } : {}),
      sitio_web: trampa,
      ...(token ? { turnstile: token } : {}),
    });
    setEnviando(false);
    setComprobando(false);
    if (r.estado === 200 && r.datos.ok === true) {
      setCodigo("");
      setErrores({});
      setEspera(ESPERA);
      if (reenvio) setInfo(A.paso2.reenviado);
      setPaso(2);
      return;
    }
    if (r.estado === 400) {
      const campo = r.datos.campo;
      if (campo === "correo") {
        setPaso(1);
        if (crear) irAlError({ correo: E.revisaCorreo });
        else setErrores({ correo: E.revisaCorreo });
        return;
      }
      if (
        campo === "nombre" ||
        campo === "nacimiento" ||
        campo === "negocio" ||
        campo === "tipo" ||
        campo === "telefono" ||
        campo === "resumen"
      ) {
        setPaso(1);
        irAlError({
          [campo]:
            campo === "nacimiento"
              ? E.fechaInvalida
              : campo === "telefono"
                ? E.telefono
                : E.falta,
        });
        return;
      }
      if (campo === "acepta") {
        setPaso(1);
        irAlError({ acepta: E.aceptar });
        return;
      }
      setAviso(E.noSeEnvio);
      return;
    }
    setAviso(mensajeDeEstado(r));
  }

  async function verificar(valor: string) {
    if (verificando) return;
    if (valor.length < 6) {
      setErrores({ codigo: E.codigoIncompleto });
      return;
    }
    setVerificando(true);
    setAviso(null);
    setErrores({});
    const r = await enviarJson("/api/acceso/verificar", {
      correo: correo.trim(),
      codigo: valor,
    });
    if (r.estado === 200 && r.datos.ok === true) {
      // Navegación completa: así el servidor lee las cookies nuevas
      window.location.assign(destinoSeguro(r.datos.destino));
      return;
    }
    setVerificando(false);
    setCodigo("");
    if (r.estado === 400) setErrores({ codigo: E.codigoMal });
    else
      setAviso(
        r.estado === 429
          ? E.muchos
          : r.estado === 0
            ? E.sinConexion
            : E.servicio,
      );
    codigoRef.current?.focus();
  }

  async function conGoogle() {
    setAviso(null);
    setComprobando(false);
    if (crear) {
      // Con Google también se piden los datos, paso por paso (van cifrados en una cookie hasta volver)
      if (etapa < ULTIMA) {
        setConG(true);
        setErrores({});
        setEtapa(1);
        return;
      }
      const { e } = erroresAlta();
      if (Object.keys(e).length) {
        irAlError(e);
        return;
      }
      const r = await enviarJson("/api/acceso/acepto", {
        acepta: true,
        datos: datosAlta(),
      });
      if (r.estado !== 200) {
        setAviso(r.estado === 400 ? E.noSeEnvio : mensajeDeEstado(r));
        return;
      }
    }
    // Al entrar solo se pide lo básico (correo y nombre); Gmail se pide aparte al conectarlo.
    const { error } = await supabase.auth
      .signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      })
      .catch(() => ({ error: new Error("red") }));
    if (error) setAviso(E.google);
  }

  function alEnviar(ev: FormEvent) {
    ev.preventDefault();
    if (comprobando) return;
    if (paso === 1 && crear && etapa < ULTIMA) avanzar();
    else if (paso === 1 && crear && conG) void conGoogle();
    else if (paso === 1) void pedirCodigo(false);
    else void verificar(codigo);
  }

  const idAviso = "acceso-aviso";
  // Con correo: 7 datos + el código; con Google: 6 datos (sin correo ni código)
  const total = conG ? ULTIMA : ULTIMA + 2;
  const numero = paso === 2 ? total : conG ? etapa : etapa + 1;
  const ve = (k: number) => !crear || etapa === k;
  const verificacion = comprobando ? (
    <Turnstile
      alToken={(t) => void pedirCodigo(paso === 2, t)}
      alFallar={(motivo) => {
        setComprobando(false);
        setAviso(motivo ? `${E.verificacion} (${motivo})` : E.verificacion);
      }}
      etiqueta={A.seguridad}
    />
  ) : null;
  return (
    <MarcoAcceso
      titulo={paso === 1 ? M.titulo : A.paso2.titulo}
      texto={paso === 1 ? M.texto : undefined}
      notaPrivada
      celular={modo}
      intro={!errorInicial && !errorAlta}
      cuadro={cuadro}
      pie={
        paso === 1 ? (
          <p>
            {M.pregunta}{" "}
            <Link href={M.href} className="acc__enlace">
              {M.enlace}
            </Link>
          </p>
        ) : null
      }
    >
      {aviso ? (
        <div role="alert" id={idAviso} className="acc__aviso">
          <Icono nombre="alerta" tam={16} className="acc__aviso-icono" />
          <p>{aviso}</p>
        </div>
      ) : null}

      {crear ? (
        <div className="acc__progreso">
          <p aria-live="polite">{A.pasoDe(numero, total)}</p>
          <div className="acc__barra" aria-hidden="true">
            <span style={{ width: `${(numero / total) * 100}%` }} />
          </div>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={alEnviar}
        className="acc__formulario"
        aria-label={paso === 1 ? M.formulario : A.paso2.titulo}
      >
        {paso === 1 ? (
          <>
            <div
              className="acc__cambio"
              data-comprobando={comprobando || undefined}
            >
              <div className="acc__cambio-campos" inert={comprobando}>
                {ve(0) ? (
                  <CampoCorreo
                    ref={correoRef}
                    etiqueta={A.correo}
                    name="email"
                    value={correo}
                    alCambiar={(v) => {
                      setCorreo(v);
                      limpiar("correo");
                    }}
                    error={errores.correo}
                    readOnly={enviando}
                    required
                    autoFocus={false}
                    enterKeyHint="next"
                  />
                ) : null}

                {crear ? (
                  <div className="acc__campos-alta">
                    {etapa === 1 ? (
                      <Campo
                        ref={nombreRef}
                        etiqueta={A.nombre}
                        name="nombre"
                        value={nombre}
                        alCambiar={(v) => {
                          setNombre(v);
                          limpiar("nombre");
                        }}
                        autoComplete="name"
                        maxLength={120}
                        required
                        error={errores.nombre}
                      />
                    ) : null}
                    {etapa === 2 ? (
                      <Campo
                        ref={nacRef}
                        etiqueta={A.nacimiento}
                        name="nacimiento"
                        type="date"
                        placeholder=" "
                        value={nacimiento}
                        alCambiar={(v) => {
                          setNacimiento(v);
                          limpiar("nacimiento");
                        }}
                        max={new Date().toISOString().slice(0, 10)}
                        autoComplete="bday"
                        required
                        error={errores.nacimiento}
                      />
                    ) : null}
                    {etapa === 3 ? (
                      <Campo
                        ref={negocioRef}
                        etiqueta={A.negocio}
                        name="negocio"
                        value={negocio}
                        alCambiar={(v) => {
                          setNegocio(v);
                          limpiar("negocio");
                        }}
                        autoComplete="organization"
                        maxLength={120}
                        required
                        error={errores.negocio}
                      />
                    ) : null}
                    {etapa === 4 ? (
                      <div
                        className="entrada entrada--flota"
                        data-error={errores.tipo ? "true" : undefined}
                      >
                        <div className="entrada__caja">
                          <select
                            ref={tipoRef}
                            id="acceso-tipo"
                            name="tipo"
                            className="entrada__control acc__select"
                            value={tipo}
                            required
                            aria-invalid={errores.tipo ? true : undefined}
                            aria-describedby={
                              errores.tipo ? "acceso-tipo-error" : undefined
                            }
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
                          <label
                            htmlFor="acceso-tipo"
                            className="entrada__etiqueta"
                          >
                            {A.tipo}
                          </label>
                          <Icono
                            nombre="chevron"
                            tam={16}
                            className="acc__select-flecha"
                          />
                        </div>
                        {errores.tipo ? (
                          <div
                            id="acceso-tipo-error"
                            className="entrada__nota entrada__nota--error"
                          >
                            {errores.tipo}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    {etapa === 5 ? (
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
                    {etapa === 6 ? (
                      <Campo
                        multilinea
                        etiqueta={A.resumen}
                        name="resumen"
                        value={resumen}
                        alCambiar={(v) => {
                          setResumen(v);
                          limpiar("resumen");
                        }}
                        rows={3}
                        maxLength={500}
                        error={errores.resumen}
                      />
                    ) : null}
                  </div>
                ) : null}

                {crear && etapa === ULTIMA ? (
                  <div className="acc__casilla-grupo">
                    <label className="acc__casilla">
                      <input
                        ref={aceptaRef}
                        type="checkbox"
                        name="acepta"
                        checked={acepta}
                        required
                        aria-invalid={errores.acepta ? true : undefined}
                        aria-describedby={
                          errores.acepta ? "acceso-acepta-error" : undefined
                        }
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
                        <Link
                          href="/terminos"
                          className="acc__enlace"
                          target="_blank"
                        >
                          {A.terminos}
                        </Link>
                        {A.aceptoY}
                        <Link
                          href="/privacidad"
                          className="acc__enlace"
                          target="_blank"
                        >
                          {A.privacidad}
                        </Link>
                      </span>
                    </label>
                    {errores.acepta ? (
                      <p id="acceso-acepta-error" className="acc__error-campo">
                        <Icono nombre="alerta" tam={16} />
                        <span role="alert">{errores.acepta}</span>
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {verificacion}
            </div>

            {/* Campo trampa: las personas y los lectores de pantalla no lo ven; un robot lo llena */}
            <div className="acc__trampa" aria-hidden="true">
              <input
                type="text"
                name="sitio_web"
                tabIndex={-1}
                autoComplete="off"
                value={trampa}
                onChange={(e) => setTrampa(e.target.value)}
              />
            </div>

            <Boton
              type="submit"
              variante="principal"
              tam="grande"
              bloque
              cargando={enviando || comprobando}
            >
              {enviando
                ? A.enviando
                : crear && conG && etapa === ULTIMA
                  ? A.google
                  : A.siguiente}
            </Boton>
            {crear && etapa > 0 ? (
              <Boton
                variante="fantasma"
                tam="grande"
                bloque
                onClick={() => {
                  setErrores({});
                  setAviso(null);
                  setComprobando(false);
                  if (conG && etapa === 1) setConG(false);
                  setEtapa(conG && etapa === 1 ? 0 : etapa - 1);
                }}
              >
                {A.atras}
              </Boton>
            ) : null}
            {google && ve(0) ? (
              <>
                <p className="acc__o">
                  <span>{A.o}</span>
                </p>
                <Boton
                  variante="fantasma"
                  tam="grande"
                  bloque
                  icono={<LogoGoogle />}
                  onClick={conGoogle}
                >
                  {A.google}
                </Boton>
              </>
            ) : null}
          </>
        ) : (
          <>
            <p className="acc__texto acc__texto--paso">
              {A.paso2.mandamos}
              <strong className="acc__correo">{correo.trim()}</strong>
            </p>
            <div
              className="acc__cambio acc__cambio--codigo"
              data-comprobando={comprobando || undefined}
            >
              <div className="acc__cambio-campos" inert={comprobando}>
                <CodigoCasillas
                  ref={codigoRef}
                  etiqueta={A.paso2.codigo}
                  valor={codigo}
                  alCambiar={(limpio) => {
                    setCodigo(limpio);
                    limpiar("codigo");
                    if (limpio.length === 6) void verificar(limpio);
                  }}
                  deshabilitado={verificando}
                  error={errores.codigo}
                />
              </div>
              {verificacion}
            </div>
            {info && !errores.codigo ? (
              <p role="status" className="acc__info">
                {info}
              </p>
            ) : null}
            <Boton
              type="submit"
              variante="principal"
              tam="grande"
              bloque
              cargando={verificando || comprobando}
            >
              {verificando ? A.paso2.verificando : A.siguiente}
            </Boton>
            <div className="acc__acciones">
              <button
                type="button"
                className="acc__enlace-boton"
                disabled={espera > 0 || enviando || verificando || comprobando}
                onClick={() => void pedirCodigo(true)}
              >
                {espera > 0 ? A.paso2.reenviarEn(espera) : A.paso2.reenviar}
              </button>
              <button
                type="button"
                className="acc__enlace-boton"
                onClick={() => {
                  setComprobando(false);
                  setPaso(1);
                  setEtapa(0);
                  setCodigo("");
                  setErrores({});
                  setAviso(null);
                  setInfo(null);
                }}
              >
                {A.paso2.otroCorreo}
              </button>
            </div>
            <p className="acc__pista">{A.paso2.enlace}</p>
          </>
        )}
      </form>
    </MarcoAcceso>
  );
}
