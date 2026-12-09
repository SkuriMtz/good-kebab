import { describe, expect, it } from "vitest";
import { esAdminAtendel, estadoApps } from "../src/lib/conexiones/estado";

describe("lo que falta configurar solo lo ve quien administra Atendel", () => {
  const env = { ATENDEL_ADMINS: " Dueno@Ejemplo.com , otra@ejemplo.com" };
  it("reconoce a los administradores por su correo (sin importar mayúsculas)", () => {
    expect(esAdminAtendel("dueno@ejemplo.com", env)).toBe(true);
    expect(esAdminAtendel("cliente@ejemplo.com", env)).toBe(false);
    expect(esAdminAtendel("dueno@ejemplo.com", {})).toBe(false);
    expect(esAdminAtendel(null, env)).toBe(false);
  });
  it("sin las llaves en Vercel: «Falta configurar» para el administrador, «Muy pronto» para los demás", () => {
    const admin = estadoApps([], [], {}, true).find((a) => a.id === "outlook");
    const cliente = estadoApps([], [], {}, false).find((a) => a.id === "outlook");
    expect(admin?.estado).toBe("sin_configurar");
    expect(cliente).toEqual({ id: "outlook", estado: "en_camino", avisame: false });
    expect(JSON.stringify(estadoApps([], [], {}, false))).not.toMatch(/CLIENT_SECRET|falta/);
  });
});
