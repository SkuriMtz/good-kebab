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
