import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { createClient } from "@/lib/supabase/server";
import { resumirCorreo } from "@/lib/resumir";
import { appsDeFila, leerFila, obtenerToken } from "@/lib/conexiones/tokens";
import { ACCION_PERSONAL, personalesEntre } from "@/lib/correo-negocio";
import { cargarCuenta } from "@/lib/cuenta";
import { clienteServicio } from "@/lib/supabase/servicio";
import { Gasto } from "@/lib/uso";

/**
 * AGENTE DE CORREO — MVP
 *
 * Flujo:
 * 1. Verifica que quien llama esté autenticado (Supabase) — SEGURIDAD:
 *    nadie puede usar este endpoint sin haber iniciado sesión.
 * 2. Busca el negocio del usuario autenticado (nunca confía en un
 *    negocio_id que venga del cliente — eso sería una falla de seguridad).
 * 3. Lee los correos recientes de Gmail con el token de la conexión de Google
 *    (Tu negocio → Apps, guardado cifrado). Ya no se usa el token de la sesión:
 *    Gmail se conecta por un solo camino.
 * 4. Le pasa cada correo a Claude para generar un resumen + acción sugerida.
 * 5. Guarda el resultado en la base de datos (protegido por RLS).
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();

  // 1. Verificar sesión — sin esto, cualquiera podría llamar al endpoint
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  // El token de Gmail: el de la conexión guardada (Tu negocio → Apps). Entrar con Google no da permiso de Gmail.
  let providerToken: string | undefined;
  const fila = await leerFila(supabase, user.id, "google").catch(() => null);
  if (fila && fila.estado === "activa" && appsDeFila(fila).includes("gmail")) {
    providerToken = (await obtenerToken(supabase, user.id, "google").catch(() => null))?.access_token;
  }

  if (!providerToken) {
    return NextResponse.json(
      {
        error: "Todavía no conectas Gmail. Toca «Conectar Gmail» para darle permiso de leer tus correos.",
        codigo: "conectar_gmail",
      },
      { status: 400 },
    );
  }

  // 2. Buscar el negocio del usuario (nunca se recibe negocio_id del cliente)
  const { data: negocio, error: negocioError } = await supabase
    .from("negocios")
    .select("id")
    .eq("owner_id", user.id)
    .single();

  if (negocioError || !negocio) {
    return NextResponse.json(
      { error: "No se encontró un negocio para este usuario" },
      { status: 404 },
    );
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      {
        error:
          "La IA todavía no está configurada: falta agregar la llave de Anthropic (ANTHROPIC_API_KEY) en Vercel.",
      },
      { status: 503 },
    );
  }

  // 3. Leer correos recientes de Gmail
  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: providerToken });
  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  let mensajes;
  try {
    const listResponse = await gmail.users.messages.list({
      userId: "me",
      maxResults: 10,
      q: "is:unread",
    });
    mensajes = listResponse.data.messages ?? [];
  } catch {
    // El permiso de Google dura alrededor de una hora
    return NextResponse.json(
      {
        error:
          "Tu conexión con Gmail venció. Toca «Conectar Gmail» para volver a darle permiso.",
        codigo: "conectar_gmail",
      },
      { status: 401 },
    );
  }

  const resultados = [];
  let fallidos = 0;
  // Capa 2 (17 dic): lo de la vida personal del dueño no cuenta en Por aprobar (src/lib/correo-negocio.ts)
  const admin = clienteServicio();
  const nombreNegocio = admin ? (await cargarCuenta(supabase, user.id).catch(() => null))?.negocio ?? "" : "";
  const esPersonal = async (de: string, asunto: string, texto: string): Promise<boolean> => {
    if (!admin) return false;
    try {
      const r = await personalesEntre(admin, user.id, [{ de, correo: null, asunto, texto }], { negocio: nombreNegocio, gasto: new Gasto(), senal: AbortSignal.timeout(12_000) });
      return r.has(0);
    } catch {
      return false;
    }
  };

  for (const mensajeRef of mensajes) {
    if (!mensajeRef.id) continue;

    try {
      const mensaje = await gmail.users.messages.get({
        userId: "me",
        id: mensajeRef.id,
        format: "metadata",
        metadataHeaders: ["Subject", "From"],
      });

      const headers = mensaje.data.payload?.headers ?? [];
      const asunto =
        headers.find((h) => h.name === "Subject")?.value ?? "(sin asunto)";
      const remitente =
        headers.find((h) => h.name === "From")?.value ?? "(desconocido)";
      const fragmento = mensaje.data.snippet ?? "";

      // 4. Generar resumen + acción sugerida con IA
      const resumido = await resumirCorreo({
        asunto,
        remitente,
        contenido: fragmento,
      });
      const { resumen } = resumido;
      const accion =
        resumido.accion && !/^\s*ningun/i.test(resumido.accion) && (await esPersonal(remitente, asunto, fragmento))
          ? ACCION_PERSONAL
          : resumido.accion;

      // 5. Guardar (RLS garantiza que solo se guarda bajo el negocio del usuario)
      const { error: insertError } = await supabase
        .from("resumenes_correo")
        .upsert(
          {
            negocio_id: negocio.id,
            remitente,
            asunto,
            resumen,
            accion_sugerida: accion,
            correo_original_id: mensajeRef.id,
          },
          { onConflict: "negocio_id,correo_original_id" },
        );

      if (!insertError) {
        resultados.push({ asunto, remitente, resumen, accion });
      }
    } catch {
      fallidos++;
    }
  }

  if (fallidos > 0 && resultados.length === 0) {
    return NextResponse.json(
      {
        error:
          "No se pudieron resumir tus correos. Intenta de nuevo en un momento.",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ procesados: resultados.length, resultados });
}
