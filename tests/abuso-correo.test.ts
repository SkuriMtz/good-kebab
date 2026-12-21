import { describe, expect, it } from "vitest";
import { pasaTopeConexion, pasaTopeCorreo, TOPES_CODIGO, type Pasar } from "@/lib/acceso";
import { pasaTopeCorreos, TOPE_CORREOS_DIA } from "@/lib/tope-correos";

/** Un contador en memoria con la misma forma que pasarLimite. */
function contador(): Pasar & { cuentas: Map<string, number> } {
  const cuentas = new Map<string, number>();
  const f: Pasar = async (clave, max) => {
    const n = (cuentas.get(clave) ?? 0) + 1;
    cuentas.set(clave, n);
    return n <= max;
  };
  return Object.assign(f, { cuentas });
}

describe("topes para pedir códigos (100 restablecimientos / correo de otra persona)", () => {
  it("al mismo correo: 5 por hora", async () => {
    const pasar = contador();
    const r: boolean[] = [];
    for (let i = 0; i < 6; i++) r.push(await pasaTopeCorreo(pasar, "h1"));
    expect(r.filter(Boolean)).toHaveLength(TOPES_CODIGO.correoHora);
  });

  it("al mismo correo: como mucho 10 al día aunque se espere entre horas", async () => {
    const pasar = contador();
    let ok = 0;
    for (let hora = 0; hora < 24; hora++) {
      pasar.cuentas.delete("acceso:correo:h1"); // pasa la hora, el contador del día sigue
      for (let i = 0; i < 5; i++) if (await pasaTopeCorreo(pasar, "h1")) ok++;
    }
    expect(ok).toBe(TOPES_CODIGO.correoDia);
  });

  it("por conexión: como mucho 30 al día", async () => {
    const pasar = contador();
    let ok = 0;
    for (let hora = 0; hora < 24; hora++) {
      pasar.cuentas.delete("acceso:ip:x");
      for (let i = 0; i < 10; i++) if (await pasaTopeConexion(pasar, "x")) ok++;
    }
    expect(ok).toBe(TOPES_CODIGO.ipDia);
  });

  it("un correo no gasta el tope de otro", async () => {
    const pasar = contador();
    for (let i = 0; i < 10; i++) await pasaTopeCorreo(pasar, "victima");
    expect(await pasaTopeCorreo(pasar, "otro")).toBe(true);
  });
});

describe("tope de correos que Atendel manda desde tu cuenta (5,000 invitaciones / factura de correo)", () => {
  it("cuenta uno por destinatario y frena al pasar de 100 al día", async () => {
    const pasar = contador();
    let mandados = 0;
    for (let i = 0; i < 30; i++) if (await pasaTopeCorreos(pasar, "dueno-1", 10)) mandados += 10;
    expect(mandados).toBeLessThanOrEqual(TOPE_CORREOS_DIA);
    expect(mandados).toBe(100);
  });

  it("cada cuenta tiene su propio tope", async () => {
    const pasar = contador();
    for (let i = 0; i < 10; i++) await pasaTopeCorreos(pasar, "a", 10);
    expect(await pasaTopeCorreos(pasar, "a", 1)).toBe(false);
    expect(await pasaTopeCorreos(pasar, "b", 1)).toBe(true);
  });

  it("sin dueño conocido no cuenta (no rompe herramientas de prueba)", async () => {
    const pasar = contador();
    expect(await pasaTopeCorreos(pasar, undefined, 10)).toBe(true);
    expect(pasar.cuentas.size).toBe(0);
  });
});
