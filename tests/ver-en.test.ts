import { describe, expect, it } from "vitest";
import { direccionPermitida, enlaceEnTexto, verEn } from "@/lib/ver-en";

describe("«Ver en…» lleva a la app de verdad, y solo a ella", () => {
  it("usa el enlace exacto que regresó la app", () => {
    expect(verEn("google_sheets", {}, "Listo: creé la hoja «Citas» con 32 filas. Link: https://docs.google.com/spreadsheets/d/abc123XYZ_-abc123XYZ_-/edit")).toEqual({
      href: "https://docs.google.com/spreadsheets/d/abc123XYZ_-abc123XYZ_-/edit",
      app: "google_sheets",
    });
    expect(enlaceEnTexto("Listo. Link: https://buy.stripe.com/test_123.")).toBe("https://buy.stripe.com/test_123");
  });

  it("nunca deja pasar dominios de fuera, http, usuario en la dirección o Google que no sea Calendar", () => {
    expect(enlaceEnTexto("Mira https://phishing.example.com/google.com")).toBeNull();
    expect(direccionPermitida("http://docs.google.com/x")).toBeNull();
    expect(direccionPermitida("https://usuario:clave@docs.google.com/x")).toBeNull();
    expect(direccionPermitida("https://docs.google.com.evil.com/x")).toBeNull();
    expect(direccionPermitida("https://www.google.com/url?q=https://malo.com")).toBeNull();
    expect(direccionPermitida("https://www.google.com/calendar/event?eid=abc")).toBe("https://www.google.com/calendar/event?eid=abc");
    expect(direccionPermitida("javascript:alert(1)")).toBeNull();
    // Si el enlace del resultado no es de la lista, se usa el lugar fijo de la app (no el de fuera)
    expect(verEn("stripe", {}, "Link: https://stripe.com.malo.mx/pago")).toEqual({ href: "https://dashboard.stripe.com/payments", app: "stripe" });
  });

  it("sin enlace exacto: la plática en WhatsApp, ese día en el calendario o el inicio de la app", () => {
    expect(verEn("whatsapp_business", { telefono: "5215512345678" }, "Listo: le escribí")).toEqual({ href: "https://wa.me/5215512345678", app: "whatsapp_business" });
    expect(verEn("whatsapp_business", { telefono: "55-ABC" }, null)).toEqual({ href: "https://web.whatsapp.com/", app: "whatsapp_business" });
    expect(verEn("google_calendar", { inicio: "2026-12-23T17:00:00-06:00" }, "Listo: agendé")).toEqual({ href: "https://calendar.google.com/calendar/r/day/2026/12/23", app: "google_calendar" });
    expect(verEn("gmail", {}, "Listo: mandé el correo")?.href).toBe("https://mail.google.com/mail/u/0/#sent");
    expect(verEn("app_que_no_existe", {}, null)).toBeNull();
  });
});

import { armarHecho } from "@/lib/hecho";

describe("Hecho con «Ver en…»", () => {
  const accion = (o: Partial<{ id: string; app: string; args: unknown; resumen: string; resultado: string | null; origen: string; conversacion_id: string | null; creado_en: string; resuelto_en: string | null }>) => ({
    id: "a1",
    app: "google_sheets",
    args: {},
    resumen: "Crear la hoja «Citas de noviembre»",
    resultado: "Listo: creé la hoja «Citas de noviembre» con 32 filas. Link: https://docs.google.com/spreadsheets/d/abc123XYZ_-abc123XYZ_-",
    origen: "tarea",
    conversacion_id: null,
    creado_en: "2026-12-16T18:05:00Z",
    resuelto_en: "2026-12-16T18:05:00Z",
    ...o,
  });

  it("lo que hizo en una app sale con su botón a la app y sin el enlace pegado en el texto", () => {
    const [it] = armarHecho([], [], [], [], [], [], [accion({})]);
    expect(it.externo).toEqual({ href: "https://docs.google.com/spreadsheets/d/abc123XYZ_-abc123XYZ_-", app: "google_sheets" });
    expect(it.apps).toEqual(["google_sheets"]);
    expect(it.detalle).not.toContain("https://");
    expect(it.agente).toBe("iris");
  });

  it("si se hizo dentro de un pedido del chat, el botón va en ese pedido (no se repite)", () => {
    const msjs = [
      { conversacion_id: "c1", rol: "user", contenido: "Hazme la hoja de citas de noviembre", agente: null, creado_en: "2026-12-16T18:00:00Z" },
      { conversacion_id: "c1", rol: "assistant", contenido: "Listo, ya está tu hoja.", agente: "iris", creado_en: "2026-12-16T18:06:00Z" },
    ];
    const items = armarHecho(msjs, [{ id: "c1", agente: "iris" }], [], [], [], [], [accion({ conversacion_id: "c1" })]);
    expect(items).toHaveLength(1);
    expect(items[0].titulo).toContain("Hazme la hoja");
    expect(items[0].externo?.app).toBe("google_sheets");
  });
});
