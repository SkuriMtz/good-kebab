import { describe, expect, it } from "vitest";

process.env.GOOGLE_CLIENT_ID = "cliente.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "secreto";
const { google } = await import("../src/lib/conexiones/proveedores/google");

describe("conectar Google en una sola pantalla", () => {
  it("pide leer y hacer en todas las apps a la vez (sin el paso extra de «Dar permiso»)", () => {
    const apps = ["gmail", "google_calendar", "google_tasks", "google_sheets", "google_contacts"] as const;
    const url = new URL(google.urlAutorizacion!({ state: "s", redirectUri: "https://atendel.example/api/conexiones/google/callback", apps: [...apps], query: { escribir: apps.join(",") } }));
    const scopes = url.searchParams.get("scope")!.split(" ");
    for (const s of ["gmail.readonly", "gmail.send", "calendar.events", "tasks", "spreadsheets", "contacts"]) expect(scopes, s).toContain(`https://www.googleapis.com/auth/${s}`);
    expect(url.searchParams.get("include_granted_scopes")).toBe("true");
  });
});
