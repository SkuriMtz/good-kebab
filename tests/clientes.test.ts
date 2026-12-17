import { describe, expect, it } from "vitest";
import { cargarClientes, llaveTelefono } from "@/lib/clientes";

const DIA = 86_400_000;
const AHORA = Date.parse("2026-12-17T18:00:00Z");
const hace = (d: number) => new Date(AHORA - d * DIA).toISOString();
const dia = (iso: string) => iso.slice(0, 10);

/** Un cliente de Supabase de mentira: cada tabla regresa sus filas, y anota con qué dueño se pidió. */
function falso(tablas: Record<string, unknown[]>, pedidos: string[] = []) {
  return {
    from(tabla: string) {
      const b = {
        select: () => b,
        eq: (col: string, v: string) => {
          if (col === "owner_id") pedidos.push(`${tabla}:${v}`);
          return b;
        },
        gte: () => b,
        in: () => b,
        order: () => b,
        limit: () => b,
        then: (ok: (r: { data: unknown[]; error: null }) => unknown) => ok({ data: tablas[tabla] ?? [], error: null }),
      };
      return b;
    },
  } as never;
}

const cita = (telefono: string, nombre: string, iso: string, servicio = "Limpieza") => ({ telefono, nombre, servicio, dia: dia(iso), hora: "10:00", inicio: iso });

describe("Clientes", () => {
  it("el mismo celular de México con o sin el «1» es un solo cliente", () => {
    expect(llaveTelefono("5215512345678")).toBe("525512345678");
    expect(llaveTelefono("525512345678")).toBe("525512345678");
  });

  it("junta las citas por cliente y dice quién va al día, quién es nuevo y a quién traer de vuelta", async () => {
    const pedidos: string[] = [];
    const admin = falso(
      {
        citas_whatsapp: [
          // Ana: cada 4 semanas, vino hace 10 días y tiene la próxima
          cita("5215511111111", "Ana López", hace(10)),
          cita("525511111111", "Ana López", hace(38)),
          cita("525511111111", "Ana López", hace(66)),
          cita("525511111111", "Ana López", new Date(AHORA + 18 * DIA).toISOString()),
          // Pedro: venía cada semana y lleva 6 semanas sin venir, sin próxima
          cita("525522222222", "Pedro Ruiz", hace(42)),
          cita("525522222222", "Pedro Ruiz", hace(49)),
          cita("525522222222", "Pedro Ruiz", hace(56)),
        ],
        clientes_whatsapp: [
          { telefono: "525533333333", guardado_en: hace(2) },
          { telefono: "525511111111", guardado_en: hace(70) },
        ],
        whatsapp_mensajes: [{ telefono: "525522222222", creado_en: hace(5) }],
      },
      pedidos,
    );
    const c = await cargarClientes(admin, "dueno-1", AHORA);
    expect(c).not.toBeNull();
    const por = Object.fromEntries((c ?? []).map((f) => [f.telefono, f]));

    expect(por["525511111111"].estado).toBe("al_dia");
    expect(por["525511111111"].totalVisitas).toBe(3);
    expect(por["525511111111"].cadaDias).toBe(28);
    expect(por["525511111111"].proxima?.dia).toBe(dia(new Date(AHORA + 18 * DIA).toISOString()));
    expect(por["525511111111"].desde).toBe(dia(hace(70)));

    expect(por["525522222222"].estado).toBe("traer_de_vuelta");
    expect(por["525522222222"].extranamosEn).toBe(hace(5));

    expect(por["525533333333"].estado).toBe("nuevo");
    expect(por["525533333333"].nombre).toBeNull();

    // Todo se pidió con el dueño que entró
    expect(pedidos.every((p) => p.endsWith(":dueno-1"))).toBe(true);
    // Citas, quién escribió, los «te extrañamos» y los casos (CRM): todo con el dueño de la sesión
    expect(pedidos.length).toBe(4);
  });

  it("cada plática guardada (CRM) aparece en su ficha, aunque nunca haya agendado", async () => {
    const admin = falso({
      clientes_casos: [
        { telefono: "5215522223333", nombre: "Beto", que_trae: "Nissan Versa 2019", pidio: "Revisión por testigo de gasolina", quedo: "Se le cotizó la revisión", estado: "cotizado", monto: "450.00", abierto_en: hace(2), actualizado_en: hace(2), con_el_dueno_desde: null, resumen_dueno: null },
        { telefono: "525522223333", nombre: "Beto", que_trae: null, pidio: "Afinación", quedo: "Se hizo", estado: "cerrado", monto: null, abierto_en: hace(60), actualizado_en: hace(59), con_el_dueno_desde: null, resumen_dueno: null },
        { telefono: "525544445555", nombre: "Transportes Lima", que_trae: null, pidio: "Mantenimiento de 20 camionetas", quedo: null, estado: "con_el_dueno", monto: null, abierto_en: hace(1), actualizado_en: hace(1), con_el_dueno_desde: hace(1), resumen_dueno: "Empresa con 20 camionetas" },
      ],
    });
    const fichas = (await cargarClientes(admin, "dueno-1", AHORA))!;
    const beto = fichas.find((f) => f.telefono === "525522223333")!;
    expect(beto.casos.map((c) => c.estado)).toEqual(["cotizado", "cerrado"]);
    expect(beto.casos[0].monto).toBe(450);
    expect(beto.queTrae).toBe("Nissan Versa 2019");
    expect(beto.conElDueno).toBeNull();
    const lima = fichas.find((f) => f.telefono === "525544445555")!;
    expect(lima.conElDueno?.resumen).toBe("Empresa con 20 camionetas");
  });
});
