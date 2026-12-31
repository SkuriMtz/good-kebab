import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { VistaNegocio } from "@/components/dashboard/estadisticas-negocio/VistaNegocio";
import { ActividadReal, type ConvActividad, type ResumenActividad } from "@/components/panel/Actividad";
import { esAppActividad, filasActividadReal } from "@/components/panel/actividad-filas";
import { Hecho } from "@/components/panel/Hecho";
import { Hoy } from "@/components/panel/Hoy";
import { OficinaReal, type ItemOficina, type Revision, type TipoArchivo } from "@/components/panel/Oficina";
import { partesDe } from "@/components/panel/revision";
import { TareasVista } from "@/components/panel/Tareas";
import { EncabezadoBandeja } from "@/components/panel/Bandeja";
import { limpiarAjustes } from "@/lib/ajustes";
import { TEMA_AVISOS } from "@/lib/avisos";
import { armarHecho } from "@/lib/hecho";
import { CitasReal, PendientesReal } from "@/components/panel/SeccionesReal";
import { ClientesVista } from "@/components/panel/Clientes";
import { cargarClientes } from "@/lib/clientes";
import { TuNegocio } from "@/components/panel/negocio/TuNegocio";
import { TuEquipo, escritoriosDe } from "@/components/panel/TuEquipo";
import { cargarEquipo } from "@/lib/tu-equipo";
import { pestanaDe } from "@/components/panel/negocio/pestanas";
import { saludoDeHora } from "@/components/panel/pedidos";
import { esIdAgente } from "@/lib/agentes";
import { cargarCuenta } from "@/lib/cuenta";
import { vozDisponible } from "@/lib/elevenlabs";
import { cargarHoy } from "@/lib/hoy";
import { leerUso } from "@/lib/uso";
import { bloqueoConHora } from "@/lib/uso-estado";
import { inicioDia, periodoDe, sumarDias } from "@/lib/estadisticas";
import { cargarNegocio } from "@/lib/estadisticas-negocio";
import { cargarPendientes, correosFiltrados, negociosDe, opcionesPendientes } from "@/lib/pendientes";
import { createClient } from "@/lib/supabase/server";
import { clienteServicio } from "@/lib/supabase/servicio";
import { cargarAgenda, hoyEn } from "@/lib/agenda";
import { whatsappListo } from "@/lib/envios/whatsapp";
import { Chat, type Conversacion } from "./chat/Chat";
import { Panel } from "./Panel";
import { gmailConectado } from "@/lib/conexiones/tokens";

export const metadata: Metadata = { title: "Panel" };

type Parametros = { vista?: string; tipo?: string; de?: string; accion?: string; periodo?: string; c?: string; agente?: string; pide?: string; fuera?: string; area?: string; hora?: string; dia?: string; tab?: string; conectada?: string; error?: string; app?: string; avisos?: string; estado?: string };

/**
 * /panel: el panel nuevo con los datos reales de la cuenta. Solo lee (RLS
 * deja ver a cada quien solo lo suyo); no cambia datos ni la API.
 * - /panel: el chat con Atendel (lo primero al entrar; el Tablero se quitó para que sea simple).
 * - /panel?vista=chat (&pide=texto, &area=citas): la Oficina: el saludo y la caja (un chat nuevo).
 * - /panel?c=ID: esa conversación, en el mismo lugar.
 * - ?vista=pendientes: la Bandeja, con tres pestañas:
 *   - Para aprobar (&tipo=correos|pasos, &de=remitente, &accion=…): lo que requiere tu aprobación.
 *   - &tab=revisar: la revisión del día, archivos e informes (antes, la Oficina).
 *   - &tab=hecho (o ?vista=hecho): lo que el equipo ya terminó.
 * - ?vista=citas (&de=cliente, &dia=AAAA-MM-DD, &estado=por_confirmar|confirmada|cancelada): la agenda de Aura (las citas que agendó por WhatsApp).
 * - ?vista=negocio (&tab=como-va|perfil|reglas|memoria|apps; al regresar del permiso &conectada=app o &error=código&app=app): Tu negocio.
 *   En Cómo va, &periodo=hoy|semana|mes (también 7d y 30d de las direcciones viejas).
 * - ?vista=actividad (&hora=10 o &dia=AAAA-MM-DD, &agente=lola…, &app=whatsapp|correo|chat): lo que pasó (se llega desde Cómo va).
 * - ?vista=correo (&de=remitente): Correo con Altair (modo de prueba, Gmail e historial).
 * - ?vista=oficina: lleva a Bandeja > Para revisar (los enlaces viejos y los avisos siguen sirviendo).
 * - ?vista=tareas: Tareas: arriba Te necesita, Lo que viene y Lo que ya hizo; abajo lo que Atendel hace solo, a su hora.
 * - ?vista=equipo: Tu equipo: los cuatro empleados, en qué está cada uno y qué hizo hoy.
 * - ?vista=ajustes: el Inicio con la ventana de Ajustes abierta (la abre el armazón).
 */
export default async function PanelPage(props: { searchParams: Promise<Parametros> }) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // El middleware ya redirige a /entrar sin sesión; esto es una segunda barrera
  if (!user) redirect("/entrar");

  // Gmail conectado de verdad (Tu negocio → Apps): entrar con Google no da permiso de Gmail
  const conGmail = await gmailConectado(supabase, user.id);
  const texto = (v: unknown, max = 200) => (typeof v === "string" && v ? v.slice(0, max) : undefined);

  if (searchParams.vista === "correo") return <Panel conGmail={conGmail} de={texto(searchParams.de)} />;

  if (searchParams.vista === "tareas") {
    // Tareas › Programadas (tus Rutinas). Sin el resumen de antes: Por aprobar y Hecho ya tienen su pestaña
    const ahora = Date.now();
    const { data: filaAjustes } = await supabase.from("ajustes_cuenta").select("datos").eq("owner_id", user.id).maybeSingle();
    return <TareasVista zona={limpiarAjustes(filaAjustes?.datos).zonaHoraria} ahora={ahora} base="/panel" />;
  }

  // La Oficina ahora es Bandeja > Para revisar: los enlaces viejos (y los avisos ya mandados) llevan ahí
  if (searchParams.vista === "oficina") redirect("/panel?vista=pendientes&tab=revisar");

  if (searchParams.vista === "pendientes" && searchParams.tab === "revisar") {
    const [{ data }, { data: rev }, { data: filaAjustes }, { data: hechos }, cuentaRevisar] = await Promise.all([
      supabase.from("archivos").select("id, nombre, tipo, agente, conversacion_id, creado_en, revision").eq("owner_id", user.id).order("creado_en", { ascending: false }).limit(100),
      // La revisión diaria más reciente (la arma la base de datos sola, migración 0015)
      supabase.from("revisiones").select("id, fecha, creado_en, partes, faltan, leido_en").eq("owner_id", user.id).order("fecha", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("ajustes_cuenta").select("datos").eq("owner_id", user.id).maybeSingle(),
      // Lo que hicieron por su cuenta (migración 0016)
      supabase.from("trabajos").select("id, agente, titulo, detalle, partes, revision, creado_en").eq("owner_id", user.id).order("creado_en", { ascending: false }).limit(50),
      cargarCuenta(supabase, user.id),
    ]);
    const aj = limpiarAjustes(filaAjustes?.datos);
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: aj.zonaHoraria }).format(new Date());
    const TIPOS: TipoArchivo[] = ["pptx", "xlsx", "docx", "pdf"];
    const REVISIONES: Revision[] = ["revisar", "aprobado", "cambios"];
    const items: ItemOficina[] = (data ?? []).map((a) => ({
      id: String(a.id),
      nombre: String(a.nombre),
      tipo: TIPOS.find((t) => t === a.tipo) ?? "pptx",
      agente: esIdAgente(a.agente) ? a.agente : null,
      en: String(a.creado_en),
      revision: REVISIONES.find((r) => r === a.revision) ?? "revisar",
      abrir: `/api/archivos/${a.id}`,
      conversacion: a.conversacion_id ? String(a.conversacion_id) : undefined,
      tabla: "archivos" as const,
    }));
    for (const t of hechos ?? []) {
      const partes = (Array.isArray(t.partes) ? t.partes : []).flatMap((p) => {
        const x = p as { titulo?: unknown; texto?: unknown };
        return typeof x.titulo === "string" && typeof x.texto === "string" ? [{ titulo: x.titulo, texto: x.texto }] : [];
      });
      if (!partes.length) continue;
      items.push({
        id: String(t.id),
        nombre: String(t.titulo),
        tipo: "informe",
        agente: esIdAgente(t.agente) ? t.agente : null,
        en: String(t.creado_en),
        revision: REVISIONES.find((r) => r === t.revision) ?? "revisar",
        detalle: t.detalle ? String(t.detalle) : undefined,
        vista: { tipo: "texto", partes },
        tabla: "trabajos",
      });
    }
    items.sort((a, b) => b.en.localeCompare(a.en));
    return (
      <OficinaReal
        items={items}
        ahora={Date.now()}
        hoy={hoy}
        hora={aj.horaRevision}
        zona={aj.zonaHoraria}
        encabezado={<EncabezadoBandeja base="/panel?vista=pendientes" activa="revisar" />}
        plan={cuentaRevisar.plan.id}
        activa={aj.revisionDiaria === "activa"}
        revision={
          rev
            ? { id: String(rev.id), fecha: String(rev.fecha), creado: String(rev.creado_en), partes: partesDe(rev.partes), faltan: Number(rev.faltan) || 0, leida: rev.leido_en !== null }
            : null
        }
      />
    );
  }

  // Estadísticas ahora es Tu negocio > Cómo va (los enlaces viejos siguen sirviendo)
  if (searchParams.vista === "estadisticas") redirect(`/panel?vista=negocio&tab=como-va&periodo=${periodoDe(searchParams.periodo)}`);

  if (searchParams.vista === "hecho" || (searchParams.vista === "pendientes" && searchParams.tab === "hecho")) {
    // Lo que el equipo ya terminó: cada pedido con respuesta y los correos que Altair resumió
    const ids = await negociosDe(supabase, user.id);
    const [{ data: msjs }, { data: convs }, { data: res }, { data: archivos }, { data: envios }, { data: trabajos }, { data: acciones }, { data: contestados }] = await Promise.all([
      supabase.from("mensajes").select("conversacion_id, rol, contenido, agente, creado_en").eq("owner_id", user.id).order("creado_en", { ascending: false }).limit(400),
      supabase.from("conversaciones").select("id, agente").eq("owner_id", user.id).order("actualizado_en", { ascending: false }).limit(200),
      supabase.from("resumenes_correo").select("id, remitente, asunto, creado_en").in("negocio_id", ids).order("creado_en", { ascending: false }).limit(30),
      // Lo que armó tu equipo y lo que aprobaste mandar (migración 0009; sin ella, nada)
      supabase.from("archivos").select("id, nombre, agente, conversacion_id, creado_en, revision").eq("owner_id", user.id).order("creado_en", { ascending: false }).limit(60),
      supabase.from("envios").select("id, agente, destinatarios, estado, creado_en, resuelto_en, archivos(nombre)").eq("owner_id", user.id).in("estado", ["aprobado", "enviado"]).order("creado_en", { ascending: false }).limit(40),
      // Lo que hicieron por su cuenta y ya revisaste (Para revisar › Abrir)
      supabase.from("trabajos").select("id, agente, titulo, revisado_en, creado_en").eq("owner_id", user.id).eq("revision", "aprobado").order("creado_en", { ascending: false }).limit(30),
      // Lo que hizo en tus apps (con «Ver en…» la app de verdad)
      supabase.from("acciones").select("id, app, args, resumen, resultado, origen, conversacion_id, creado_en, resuelto_en").eq("owner_id", user.id).eq("estado", "hecha").order("creado_en", { ascending: false }).limit(60),
      // Lo que Aura les contestó a tus clientes por WhatsApp (lo que no llegó está en Para aprobar)
      supabase.from("whatsapp_mensajes").select("id, telefono, nombre, texto, creado_en").eq("owner_id", user.id).eq("direccion", "saliente").eq("autor", "lola").eq("estado", "enviado").order("creado_en", { ascending: false }).limit(60),
    ]);
    return <Hecho items={armarHecho(msjs ?? [], convs ?? [], res ?? [], archivos ?? [], envios ?? [], trabajos ?? [], acciones ?? [], contestados ?? [])} ahora={Date.now()} base="/panel?vista=pendientes" />;
  }

  if (searchParams.vista === "actividad") {
    // Lo de un día (&dia=) o de una hora del día (&hora=, se mira más atrás para encontrarla)
    const dia = searchParams.dia && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.dia) ? searchParams.dia : undefined;
    const h = Number(searchParams.hora);
    const hora = searchParams.hora !== undefined && Number.isInteger(h) && h >= 0 && h <= 23 ? h : undefined;
    const tope = dia || hora !== undefined ? 200 : 30;
    let qConv = supabase.from("conversaciones").select("id, agente, titulo, actualizado_en").eq("owner_id", user.id);
    // resumenes_correo se filtra también por los negocios de la persona (RLS ya protege; defensa en profundidad)
    const ids = await negociosDe(supabase, user.id);
    let qRes = supabase.from("resumenes_correo").select("id, remitente, asunto, accion_sugerida, creado_en").in("negocio_id", ids);
    if (dia) {
      const desde = inicioDia(dia).toISOString();
      const hasta = inicioDia(sumarDias(dia, 1)).toISOString();
      qConv = qConv.gte("actualizado_en", desde).lt("actualizado_en", hasta);
      qRes = qRes.gte("creado_en", desde).lt("creado_en", hasta);
    }
    const [convs, resumenes] = await Promise.all([qConv.order("actualizado_en", { ascending: false }).limit(tope), qRes.order("creado_en", { ascending: false }).limit(tope)]);
    return (
      <ActividadReal
        conversaciones={((convs.data ?? []) as ConvActividad[]).filter((c) => esIdAgente(c.agente))}
        resumenes={(resumenes.data ?? []) as ResumenActividad[]}
        hora={hora}
        dia={dia}
        agente={esIdAgente(searchParams.agente) ? searchParams.agente : undefined}
        app={esAppActividad(searchParams.app) ? searchParams.app : undefined}
      />
    );
  }

  const cuenta = await cargarCuenta(supabase, user.id);
  const bloqueo = bloqueoConHora(await leerUso(supabase, user.id, cuenta.plan));

  if (searchParams.vista === "negocio") {
    // En Cómo va: las cifras del periodo y lo último que pasó (conversaciones y correos)
    const tab = pestanaDe(searchParams.tab);
    const periodo = periodoDe(searchParams.periodo);
    let comoVa: ReactNode;
    if (tab === "como-va") {
      const ids = await negociosDe(supabase, user.id);
      const [datosNegocio, convs, resumenes] = await Promise.all([
        cargarNegocio(supabase, user.id, periodo, Promise.resolve(cuenta), new Date(), clienteServicio()),
        supabase.from("conversaciones").select("id, agente, titulo, actualizado_en").eq("owner_id", user.id).order("actualizado_en", { ascending: false }).limit(6),
        supabase.from("resumenes_correo").select("id, remitente, asunto, accion_sugerida, creado_en").in("negocio_id", ids).order("creado_en", { ascending: false }).limit(6),
      ]);
      const actividad = filasActividadReal({
        conversaciones: ((convs.data ?? []) as ConvActividad[]).filter((c) => esIdAgente(c.agente)),
        resumenes: (resumenes.data ?? []) as ResumenActividad[],
        tope: 6,
      });
      comoVa = <VistaNegocio datos={datosNegocio} periodo={periodo} base="/panel" actividad={actividad} />;
    }
    return (
      <TuNegocio
        tab={tab}
        comoVa={comoVa}
        plan={cuenta.plan.id}
        conectada={texto(searchParams.conectada, 40)}
        error={texto(searchParams.error, 40)}
        app={texto(searchParams.app, 40)}
      />
    );
  }

  if (searchParams.vista === "equipo") {
    const ahora = Date.now();
    const fichas = await cargarEquipo(supabase, user.id, cuenta.activos, ahora);
    return <TuEquipo fichas={fichas} ahora={ahora} escritorios={escritoriosDe("/panel")} hrefPedir={(t) => `/panel?vista=chat&pide=${encodeURIComponent(t)}`} />;
  }

  if (searchParams.vista === "citas") {
    // Las citas que agendó Aura por WhatsApp (tabla del servidor: se lee por tu owner_id) en la zona de tu negocio
    const admin = clienteServicio();
    const de = texto(searchParams.de);
    const [{ data: filaAjustes }, { count: numeros }] = await Promise.all([
      supabase.from("ajustes_cuenta").select("datos").eq("owner_id", user.id).maybeSingle(),
      supabase.from("whatsapp_numeros").select("phone_number_id", { count: "exact", head: true }).eq("owner_id", user.id),
    ]);
    const datos = admin ? await cargarAgenda(admin, user.id, { zona: limpiarAjustes(filaAjustes?.datos).zonaHoraria, dia: texto(searchParams.dia, 10), de }) : null;
    return <CitasReal conLola={cuenta.activos.includes("lola")} conWhatsapp={(numeros ?? 0) > 0} datos={datos} de={de} estado={texto(searchParams.estado, 20)} />;
  }

  if (searchParams.vista === "clientes") {
    // La ficha de cada cliente (tablas del servidor: se leen por tu owner_id). Su plática, en tu WhatsApp
    const admin = clienteServicio();
    const { data: filaAjustes } = await supabase.from("ajustes_cuenta").select("datos").eq("owner_id", user.id).maybeSingle();
    const clientes = admin ? await cargarClientes(admin, user.id) : null;
    return <ClientesVista clientes={clientes} hoy={hoyEn(limpiarAjustes(filaAjustes?.datos).zonaHoraria)} />;
  }

  if (searchParams.vista === "pendientes") {
    // Los pendientes se cuentan igual que en el menú (src/lib/pendientes.ts); en su vista se listan más
    const pendientes = await cargarPendientes(user.id, opcionesPendientes(cuenta.plan.id, conGmail, cuenta.activos), 100);
    // Con ?de= o ?accion= (desde Estadísticas o Correo) se busca en la base, no solo en los 100 más recientes
    const de = texto(searchParams.de);
    const accion = texto(searchParams.accion);
    const filtrados = de || accion ? await correosFiltrados(user.id, { de, accion }) : null;
    return (
      <PendientesReal
        correos={filtrados ?? pendientes.lista}
        envios={pendientes.envios}
        whatsapp={pendientes.whatsapp}
        acciones={pendientes.acciones}
        totalCorreos={pendientes.correos}
        whatsappListo={whatsappListo()}
        de={texto(searchParams.de)}
        accion={texto(searchParams.accion)}
      />
    );
  }

  // Las conversaciones: el chat (sin nada debajo de la caja: el dueño quitó «Hoy» y después «Para empezar»)
  const { data: convs } = await supabase
    .from("conversaciones")
    .select("id, agente, titulo, actualizado_en, participantes, tema")
    .eq("owner_id", user.id)
    .order("actualizado_en", { ascending: false })
    .limit(60);
  const conversaciones = ((convs ?? []) as Conversacion[]).filter((c) => esIdAgente(c.agente));
  const meta = user.user_metadata ?? {};
  const completo = (meta.full_name as string | undefined) || (meta.name as string | undefined);
  const nombre = completo ? completo.split(" ")[0] : undefined;
  const agente = esIdAgente(searchParams.agente) ? searchParams.agente : null;
  // ?avisos=1 (el atajo «Avisos» de la app instalada): abre el chat de Avisos de Atendel
  const conversacionInicial = texto(searchParams.c, 100) ?? (searchParams.avisos === "1" ? (conversaciones.find((c) => c.tema === TEMA_AVISOS)?.id ?? null) : null);

  return (
    <Chat
      planId={cuenta.plan.id}
      activos={cuenta.activos}
      bloqueoInicial={bloqueo}
      conversacionesIniciales={conversaciones}
      agenteInicial={agente}
      conversacionInicial={conversacionInicial}
      textoInicial={texto(searchParams.pide, 2000)}
      textoDeFuera={searchParams.fuera === "1"}
      saludo={nombre ? `${saludoDeHora()}, ${nombre}` : saludoDeHora()}
      conGmail={conGmail}
      vozDisponible={vozDisponible()}
    />
  );
}
