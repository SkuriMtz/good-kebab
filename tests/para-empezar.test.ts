import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ParaEmpezar } from "@/components/panel/ParaEmpezar";
import { pasosPanel } from "@/lib/pasos";

const pintar = (d: Parameters<typeof pasosPanel>[0]) => renderToStaticMarkup(createElement(ParaEmpezar, { pasos: pasosPanel(d) }));
const todo = { activos: ["lola"] as const, conGmail: true, conConversaciones: true, conGrupo: true, conGrupos: false, camposPerfil: 5, conApp: true, conReglas: true };

describe("Para empezar (la línea de pasos debajo de la caja)", () => {
  it("no pinta nada cuando ya no falta ningún paso", () => {
    expect(pintar(todo)).toBe("");
  });

  it("muestra el siguiente paso que falta, cuántos van y la línea con uno «ahora»", () => {
    const html = pintar({ ...todo, conGmail: false, conConversaciones: false });
    expect(html).toContain("Conecta tu Gmail");
    expect(html).toContain("4 de 6");
    expect(html.match(/data-estado="ahora"/g)).toHaveLength(1);
    expect(html.match(/data-estado="falta"/g)).toHaveLength(1);
    expect(html.match(/data-estado="listo"/g)).toHaveLength(4);
    expect(html).toContain('href="/panel?vista=correo#gmail"');
  });

  it("la propuesta del calendario no se pinta en el servidor (espera a leer «Ahora no» en el aparato)", () => {
    const html = pintar({ ...todo, conApp: false });
    expect(html).toContain("Conecta una app");
    expect(html).not.toContain("Ten claro lo que viene en tu agenda");
  });
});
