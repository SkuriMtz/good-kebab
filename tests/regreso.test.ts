import { describe, expect, it } from "vitest";
import { dejoDeVenir, repartir, ritmoDe, ritmoEnPalabras } from "@/lib/movimientos/regreso";
import { leerArgs, PLANTILLAS_CLIENTES } from "@/lib/whatsapp/escribir-primero";
import { limpiarAjustes } from "@/lib/ajustes";

const DIA = 86_400_000;
const hoy = Date.UTC(2026, 11, 16, 12);
const haceDias = (...d: number[]) => d.map((x) => hoy - x * DIA);

describe("traer de vuelta (capa 2): el detector por el ritmo de cada cliente", () => {
  it("el de cada semana que lleva 3 sin venir dejó de venir", () => {
    const r = ritmoDe(haceDias(49, 42, 35, 28, 21), hoy)!;
    expect(r).toEqual({ cada: 7, diasSinVenir: 21, visitas: 5 });
    expect(dejoDeVenir(r)).toBe(true);
    expect(ritmoEnPalabras(r)).toBe("venía cada semana; lleva 3 semanas sin venir");
  });

  it("el del gym diario: a los 7 días sin venir ya cuenta (como en el diagrama)", () => {
    const r = ritmoDe(haceDias(12, 11, 10, 9, 8, 7), hoy)!;
    expect(r.cada).toBe(1);
    expect(dejoDeVenir(r)).toBe(true);
    expect(dejoDeVenir({ ...r, diasSinVenir: 6 })).toBe(false);
  });

  it("no molesta a quien sigue a su ritmo, ni a quien viene cada mucho, ni a quien se fue hace más de 6 meses", () => {
    expect(dejoDeVenir(ritmoDe(haceDias(30, 15, 1), hoy)!)).toBe(false); // viene cada 2 semanas; vino ayer
    expect(dejoDeVenir(ritmoDe(haceDias(200, 100), hoy)!)).toBe(false); // cada 100 días: lleva 100
    expect(dejoDeVenir(ritmoDe(haceDias(260, 250, 240), hoy)!)).toBe(false); // hace más de 6 meses
    expect(ritmoDe(haceDias(20), hoy)).toBeNull(); // una sola visita: todavía no hay ritmo
    expect(ritmoDe(haceDias(3, 3), hoy)).toBeNull(); // dos citas el mismo día cuentan como una
  });

  it("los horarios que se le ofrecen salen repartidos en el día (también los de la tarde)", () => {
    expect(repartir(["09:00", "10:00", "11:00", "12:00", "16:00", "17:00", "18:00"])).toEqual(["09:00", "11:00", "12:00", "17:00", "18:00"]);
    expect(repartir(["18:00", "19:00"])).toEqual(["18:00", "19:00"]);
  });

  it("el «te extrañamos» es una plantilla más (con baja) y solo lleva nombre y negocio", () => {
    expect(PLANTILLAS_CLIENTES.extranamos.nombre).toBe("atendel_te_extranamos");
    expect(PLANTILLAS_CLIENTES.extranamos.baja).toBe(true);
    expect(PLANTILLAS_CLIENTES.extranamos.cuerpo).toMatch(/^Hola \{\{1\}\}, en \{\{2\}\} te extrañamos/);
    expect(leerArgs({ tipo: "extranamos", telefonos: ["5213312345678"] })).toMatchObject({ tipo: "extranamos", telefonos: ["5213312345678"], mensaje: "" });
  });

  it("«que salga solo» viene prendido (lo eligió el dueño) y se puede apagar", () => {
    expect(limpiarAjustes({}).avisos).toMatchObject({ regreso: true, regresoSolo: true });
    expect(limpiarAjustes({ avisos: { regresoSolo: false } }).avisos.regresoSolo).toBe(false);
  });
});
