import { afterEach, describe, expect, it } from "vitest";
import { bajarAudio, leerAviso } from "../src/lib/whatsapp/cloud";

const aviso = (mensaje: Record<string, unknown>) => ({
  object: "whatsapp_business_account",
  entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "1556961980824801" }, contacts: [{ wa_id: "5215512345678", profile: { name: "Ana" } }], messages: [mensaje] } }] }],
});
const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

describe("notas de voz de WhatsApp", () => {
  it("guarda el id del audio para pasarlo a texto antes de contestar", () => {
    const [a] = leerAviso(aviso({ from: "5215512345678", id: "wamid.1", timestamp: "1797000000", type: "audio", audio: { id: "123456789012", mime_type: "audio/ogg; codecs=opus", voice: true } }));
    expect(a.mensajes[0]).toMatchObject({ texto: "[Mandó un audio]", audioId: "123456789012" });
  });
  it("un id raro no se guarda", () => {
    const [a] = leerAviso(aviso({ from: "5215512345678", id: "wamid.2", timestamp: "1797000000", type: "audio", audio: { id: "../../x" } }));
    expect(a.mensajes[0].audioId).toBeUndefined();
  });
  it("solo baja el audio de los servidores de Meta y nunca algo enorme", async () => {
    const pedidos: string[] = [];
    let dir = "https://malo.example.com/audio.ogg";
    let tam = 1000;
    globalThis.fetch = (async (u: string | URL) => {
      pedidos.push(String(u));
      if (String(u).startsWith("https://graph.facebook.com/")) return new Response(JSON.stringify({ url: dir, mime_type: "audio/ogg", file_size: tam }), { status: 200 });
      return new Response(new Uint8Array(500), { status: 200 });
    }) as typeof fetch;
    expect(await bajarAudio({ token: "t", audioId: "123456789012" })).toBeNull();
    expect(pedidos).toHaveLength(1);
    dir = "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1";
    const r = await bajarAudio({ token: "t", audioId: "123456789012" });
    expect(r?.tipo).toBe("audio/ogg");
    tam = 50 * 1024 * 1024;
    expect(await bajarAudio({ token: "t", audioId: "123456789012" })).toBeNull();
    expect(await bajarAudio({ token: "t", audioId: "no-es-id" })).toBeNull();
  });
});

describe("recordatorios de un toque", async () => {
  const { tocaRecordarHoy, botonesDe } = await import("../src/lib/movimientos/recordar");
  it("los botones llevan el id de la cita y solo con un id válido", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    expect(botonesDe(id)).toEqual([
      { id: `cita_confirmar:${id}`, titulo: "Confirmo" },
      { id: `cita_cambiar:${id}`, titulo: "Cambiar cita" },
    ]);
    expect(botonesDe("x; borra")).toBeUndefined();
  });
  it("lee el botón que tocó (del mensaje con botones o de la plantilla), nunca de texto libre", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    const [a] = leerAviso(aviso({ from: "5215512345678", id: "wamid.3", timestamp: "1797000000", type: "interactive", interactive: { type: "button_reply", button_reply: { id: `cita_confirmar:${id}`, title: "Confirmo" } } }));
    expect(a.mensajes[0]).toMatchObject({ texto: "Confirmo", boton: `cita_confirmar:${id}` });
    const [b] = leerAviso(aviso({ from: "5215512345678", id: "wamid.4", timestamp: "1797000000", type: "button", button: { text: "Cambiar cita", payload: "Cambiar cita" } }));
    expect(b.mensajes[0].boton).toBe("cita_cambiar");
    const [c] = leerAviso(aviso({ from: "5215512345678", id: "wamid.5", timestamp: "1797000000", type: "text", text: { body: "Confirmo" } }));
    expect(c.mensajes[0].boton).toBeUndefined();
    const [d] = leerAviso(aviso({ from: "5215512345678", id: "wamid.6", timestamp: "1797000000", type: "interactive", interactive: { type: "button_reply", button_reply: { id: "cita_confirmar:'; drop", title: "Confirmo" } } }));
    expect(d.mensajes[0].boton).toBeUndefined();
  });
  it("el del mismo día: entre 1 y 4 horas antes, y solo de 8 a 21 en tu zona", () => {
    const zona = "America/Mexico_City";
    const ahora = new Date("2026-12-15T16:00:00Z"); // 10:00 en CDMX
    expect(tocaRecordarHoy(new Date("2026-12-15T18:00:00Z"), zona, ahora)).toBe(true);
    expect(tocaRecordarHoy(new Date("2026-12-15T16:30:00Z"), zona, ahora)).toBe(false);
    expect(tocaRecordarHoy(new Date("2026-12-15T21:00:00Z"), zona, ahora)).toBe(false);
    expect(tocaRecordarHoy(new Date("2026-12-15T13:00:00Z"), zona, new Date("2026-12-15T11:00:00Z"))).toBe(false);
  });
});
