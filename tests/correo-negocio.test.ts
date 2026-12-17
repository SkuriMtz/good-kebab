import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { claveParaGuardar, clavesDe, dicePersonal, direccionDe, dominioPropio, herramientaMarcarCorreo, loNombroElDueno, personalesEntre } from "@/lib/correo-negocio";
import { Gasto } from "@/lib/uso";

/** Una base de mentiras: guarda las filas de correo_clasificado en memoria. */
function baseFalsa(filas: { owner_id: string; clave: string; tipo: string }[] = []) {
  const guardadas = [...filas];
  const consulta = (tabla: string) => {
    const filtros: [string, unknown][] = [];
    let lista: unknown[] | null = null;
    let cuenta = false;
    const q = {
      select: (_c: string, o?: { count?: string }) => ((cuenta = !!o?.count), q),
      eq: (c: string, v: unknown) => (filtros.push([c, v]), q),
      in: (_c: string, v: unknown[]) => ((lista = v), q),
      maybeSingle: async () => ({ data: tabla === "perfil_negocio" ? { a_que_se_dedica: "Clínica dental" } : (filtrar()[0] ?? null) }),
      upsert: async (f: { owner_id: string; clave: string; tipo: string }) => {
        const i = guardadas.findIndex((g) => g.owner_id === f.owner_id && g.clave === f.clave);
        if (i >= 0) guardadas[i] = f;
        else guardadas.push(f);
        return { error: null };
      },
      then: (r: (x: unknown) => unknown) => Promise.resolve(cuenta ? { count: filtrar().length } : { data: filtrar(), error: null }).then(r),
    };
    const filtrar = () => guardadas.filter((g) => filtros.every(([c, v]) => (g as Record<string, unknown>)[c] === v) && (!lista || lista.includes(g.clave)));
    return q;
  };
  return { admin: { from: consulta } as unknown as SupabaseClient, guardadas };
}

/** Una IA de mentiras: dice «personal» si el asunto habla de la escuela. */
function iaFalsa() {
  const vistos: string[] = [];
  return {
    vistos,
    client: {
      messages: {
        create: async (p: { messages: { content: string }[] }) => {
          vistos.push(p.messages[0].content);
          const personal = /colegiatura|prepa|inscripci/i.test(p.messages[0].content);
          return { model: "x", usage: null, content: [{ type: "text", text: JSON.stringify({ personal }) }] };
        },
      },
    } as never,
  };
}

describe("Filtro «solo lo del negocio» en el correo (capa 2)", () => {
  it("saca la dirección y el dominio que sí dice quién manda", () => {
    expect(direccionDe("Pagos UDEM <Pagos@Udem.edu.MX>")).toBe("pagos@udem.edu.mx");
    expect(direccionDe("sin correo")).toBeNull();
    expect(dominioPropio("pagos.udem.edu.mx")).toBe("udem.edu.mx");
    expect(dominioPropio("gmail.com")).toBeNull();
    expect(dominioPropio("com.mx")).toBeNull();
    expect(clavesDe("pagos@mail.udem.edu.mx")).toEqual(["pagos@mail.udem.edu.mx", "@mail.udem.edu.mx", "@udem.edu.mx"]);
    expect(clavesDe("juan@gmail.com")).toEqual(["juan@gmail.com"]);
    expect(claveParaGuardar("udem.edu.mx")).toBe("@udem.edu.mx");
    expect(claveParaGuardar("@pagos.udem.edu.mx")).toBe("@udem.edu.mx");
    expect(claveParaGuardar("hotmail.com")).toBeNull();
    expect(claveParaGuardar("la escuela")).toBeNull();
  });

  it("solo cuenta como nombrado lo que el dueño escribió (no partes comunes)", () => {
    expect(loNombroElDueno("@udem.edu.mx", ["Lo de la UDEM es personal"])).toBe(true);
    expect(loNombroElDueno("juan.perez@gmail.com", ["lo de Juan es personal"])).toBe(true);
    expect(loNombroElDueno("@proveedor.com", ["eso es personal"])).toBe(false);
    expect(loNombroElDueno("pagos@proveedor.com", ["lo de pagos de la escuela es personal"])).toBe(false);
    expect(loNombroElDueno("@udem.edu.mx", ["lo de udemy es personal"])).toBe(false);
    expect(loNombroElDueno("@udem.edu.mx", [])).toBe(false);
  });

  it("reconoce cuando el dueño dice que algo es personal", () => {
    expect(dicePersonal(["Eso es PERSONAL"])).toBe(true);
    expect(dicePersonal(["lo de la escuela no es del negocio"])).toBe(true);
    expect(dicePersonal(["¿qué dice ese correo?"])).toBe(false);
  });

  it("usa primero lo que el dueño corrigió y, si no, la IA; ante duda, del negocio", async () => {
    const { admin } = baseFalsa([
      { owner_id: "d1", clave: "@udem.edu.mx", tipo: "personal" },
      { owner_id: "d1", clave: "ana@gmail.com", tipo: "negocio" },
      { owner_id: "otro", clave: "@proveedor.com", tipo: "personal" },
    ]);
    const ia = iaFalsa();
    const correos = [
      { de: "UDEM <pagos@mail.udem.edu.mx>", correo: "pagos@mail.udem.edu.mx", asunto: "Anticipo", texto: "Paga el anticipo" },
      { de: "Ana <ana@gmail.com>", correo: "ana@gmail.com", asunto: "Colegiatura", texto: "x" },
      { de: "Proveedor <ventas@proveedor.com>", correo: "ventas@proveedor.com", asunto: "Factura de material", texto: "x" },
      { de: "Prepa <avisos@prepa.mx>", correo: "avisos@prepa.mx", asunto: "Inscripción de tu hijo", texto: "x" },
    ];
    const r = await personalesEntre(admin, "d1", correos, { negocio: "Clínica Sonrisa", gasto: new Gasto(), senal: AbortSignal.timeout(5000), client: ia.client });
    expect([...r].sort()).toEqual([0, 3]);
    // Lo que ya corrigió (UDEM y Ana) no gasta IA; lo de otra cuenta no cuenta
    expect(ia.vistos).toHaveLength(2);
    expect(ia.vistos.join("\n")).not.toContain("udem");
  });

  it("si la IA falla, se avisa como siempre", async () => {
    const { admin } = baseFalsa();
    const client = { messages: { create: async () => Promise.reject(new Error("se cayó")) } } as never;
    const r = await personalesEntre(admin, "d1", [{ de: "x <a@prepa.mx>", correo: null, asunto: "Colegiatura", texto: "" }], { negocio: "N", gasto: new Gasto(), senal: AbortSignal.timeout(5000), client });
    expect(r.size).toBe(0);
  });

  it("en el chat: con datos de fuera, solo marca personal a quien el dueño nombró", async () => {
    const { admin, guardadas } = baseFalsa();
    const conFuera = { externo: true, contexto: true };
    const h1 = herramientaMarcarCorreo("d1", conFuera, ["eso es personal"], admin);
    expect(await h1.ejecutar({ remitente: "ventas@proveedor.com", tipo: "personal" }, AbortSignal.timeout(1000))).toContain("No lo marqué");
    expect(guardadas).toHaveLength(0);

    // Nombrarlo no basta: tiene que decir él que es personal
    const h1b = herramientaMarcarCorreo("d1", conFuera, ["¿qué dice lo de proveedor?"], admin);
    expect(await h1b.ejecutar({ remitente: "ventas@proveedor.com", tipo: "personal" }, AbortSignal.timeout(1000))).toContain("No lo marqué");
    expect(guardadas).toHaveLength(0);

    const h2 = herramientaMarcarCorreo("d1", conFuera, ["lo de la udem es personal"], admin);
    expect(await h2.ejecutar({ remitente: "udem.edu.mx", tipo: "personal" }, AbortSignal.timeout(1000))).toContain("Listo");
    expect(guardadas).toEqual([expect.objectContaining({ owner_id: "d1", clave: "@udem.edu.mx", tipo: "personal" })]);

    // «Sí es del negocio» no esconde nada: se puede siempre
    const h3 = herramientaMarcarCorreo("d1", conFuera, ["no"], admin);
    expect(await h3.ejecutar({ remitente: "udem.edu.mx", tipo: "negocio" }, AbortSignal.timeout(1000))).toContain("sí se lo aviso");
    expect(guardadas[0].tipo).toBe("negocio");

    // Sin nada de fuera en la plática, lo que pide se hace
    const h4 = herramientaMarcarCorreo("d1", { externo: false, contexto: false }, ["el de mi hermano es personal"], admin);
    expect(await h4.ejecutar({ remitente: "beto.lopez@gmail.com", tipo: "personal" }, AbortSignal.timeout(1000))).toContain("Listo");
    // Todo Gmail no se puede marcar
    expect(await h4.ejecutar({ remitente: "gmail.com", tipo: "personal" }, AbortSignal.timeout(1000))).toContain("No se marcó");
  });
});
