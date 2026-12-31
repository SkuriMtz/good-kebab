import { beforeEach, describe, expect, it, vi } from "vitest";

const avisos: { tipo: string; chat: string; enlace?: string }[] = [];
vi.mock("../src/lib/notificar", () => ({
  nombreSeguro: (n: string | null, otro: string) => n || otro,
  notificar: async (_a: unknown, _d: string, x: { tipo: string; chat: string; enlace?: string }) => void avisos.push(x),
}));

import { armarHecho } from "../src/lib/hecho";
import { explicaFallo } from "../src/lib/whatsapp/cloud";
import { noSeEntrego, notaNoLlego } from "../src/lib/whatsapp/entrega";

type Fila = Record<string, unknown>;
/** Una base de mentira: filtra y cambia filas como PostgREST (lo que se usa aquí). */
function base(filas: Fila[]) {
  const cambios: { con: string[]; datos: Fila }[] = [];
  const from = () => {
    const filtros: ((f: Fila) => boolean)[] = [];
    const con: string[] = [];
    let datos: Fila | null = null;
    const q = {
      select: () => q,
      update: (d: Fila) => ((datos = d), q),
      eq: (k: string, v: unknown) => (con.push(k), filtros.push((f) => f[k] === v), q),
      neq: (k: string, v: unknown) => (filtros.push((f) => f[k] !== v), q),
      gt: (k: string, v: string) => (filtros.push((f) => String(f[k]) > v), q),
      order: () => (filas.sort((a, b) => String(b.creado_en).localeCompare(String(a.creado_en))), q),
      limit: () => q,
      maybeSingle: async () => {
        const f = filas.find((x) => filtros.every((p) => p(x)));
        if (f && datos) (cambios.push({ con, datos }), Object.assign(f, datos));
        return { data: f ? { ...f } : null, error: null };
      },
    };
    return q;
  };
  return { admin: { from } as never, filas, cambios };
}
const AHORA = Date.parse("2026-12-31T05:35:17Z");
const saliente = (): Fila => ({ id: "s", owner_id: "d", telefono: "5215511112222", nombre: "Ana", direccion: "saliente", wa_id: "wamid.1", estado: "enviado", texto: "Abrimos a las 9.", creado_en: "2026-12-31T05:35:15Z" });
const entrante = (x: Fila = {}): Fila => ({ id: "e", owner_id: "d", telefono: "5215511112222", nombre: "Ana", direccion: "entrante", estado: "respondido", texto: "¿A qué hora abren?", motivo: "Contestado.", borrador: null, creado_en: "2026-12-31T05:35:04Z", ...x });
const fallo = { waId: "wamid.1", error: "Display name not approved", codigo: 131037 };

describe("Meta dice que no entregó un mensaje", () => {
  beforeEach(() => {
    avisos.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  it("lo que Aura contestó vuelve a tu Bandeja con el motivo en español y el mensaje listo para mandarlo de nuevo", async () => {
    const b = base([saliente(), entrante()]);
    await noSeEntrego(b.admin, "d", fallo, AHORA);
    expect(b.filas.find((f) => f.id === "s")).toMatchObject({ estado: "error" });
    expect(b.filas.find((f) => f.id === "e")).toMatchObject({ estado: "error", borrador: "Abrimos a las 9.", motivo: expect.stringMatching(/^No le llegó mi respuesta.*apruebe el nombre.*131037/) });
    expect(avisos).toEqual([expect.objectContaining({ tipo: "mensaje_no_llego", enlace: "/panel?vista=pendientes" })]);
    // Todo lo que se escribe lleva el dueño (si no, no se cifra)
    expect(b.cambios.every((c) => c.con.includes("owner_id"))).toBe(true);
  });
  it("si Meta lo repite, no se avisa ni se mueve dos veces", async () => {
    const b = base([saliente(), entrante()]);
    await noSeEntrego(b.admin, "d", fallo, AHORA);
    await noSeEntrego(b.admin, "d", fallo, AHORA);
    expect(avisos).toHaveLength(1);
  });
  it("lo que ya esperaba tu decisión conserva su borrador y su advertencia al principio", async () => {
    const b = base([saliente(), entrante({ estado: "esperando_ok", borrador: "Son $50.", motivo: "Ojo: lo que preparé no cuadra con tus datos (dice $50)." })]);
    await noSeEntrego(b.admin, "d", fallo, AHORA);
    expect(b.filas.find((f) => f.id === "e")).toMatchObject({ estado: "error", borrador: "Son $50.", motivo: expect.stringMatching(/^Ojo.*No le llegó/) });
  });
  it("no toca a otra cuenta, ni lo de hace más de 24 horas, ni lo que tú descartaste", async () => {
    for (const x of [{ owner_id: "otro" }, { creado_en: "2026-12-29T05:00:00Z" }, { estado: "descartado" }]) {
      const b = base([saliente(), entrante(x)]);
      await noSeEntrego(b.admin, "d", fallo, AHORA);
      expect(b.filas.find((f) => f.id === "e")).toMatchObject({ borrador: null, ...x });
    }
    const b = base([saliente()]);
    await noSeEntrego(b.admin, "otro", fallo, AHORA);
    expect(b.filas[0].estado).toBe("enviado");
  });
  it("el motivo cabe siempre en 300 letras y trae el código", () => {
    expect(notaNoLlego("x".repeat(400), `Ojo: ${"y".repeat(400)}`).length).toBeLessThanOrEqual(300);
    expect(explicaFallo(999999, "Something new")).toBe("Meta dice: Something new (Error 999999 de Meta.)");
    expect(explicaFallo(null, null)).toBe("WhatsApp no lo pudo entregar.");
  });
});

describe("Hecho: lo que Aura contestó por WhatsApp", () => {
  it("un renglón por cliente y día, con lo último que le dijo", () => {
    const w = (id: string, creado_en: string, texto: string, telefono = "5215511112222") => ({ id, telefono, nombre: "Ana", texto, creado_en });
    const items = armarHecho([], [], [], [], [], [], [], [w("1", "2026-12-30T16:00:00Z", "Hola"), w("2", "2026-12-30T17:00:00Z", "Abrimos a las 9"), w("3", "2026-12-29T17:00:00Z", "Con gusto")]);
    expect(items.map((i) => [i.titulo, i.detalle])).toEqual([["Le contestó a Ana", "Abrimos a las 9"], ["Le contestó a Ana", "Con gusto"]]);
  });
});
