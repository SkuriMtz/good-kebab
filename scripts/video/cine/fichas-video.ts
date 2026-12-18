import type { FichaCliente } from "@/lib/clientes";

/*
 * SOLO PARA CAPTURAS DEL VIDEO «cine» (scripts/video/cine): clientes de ejemplo de un
 * taller inventado. preparar-demo.sh copia este archivo al panel mientras se captura
 * y lo quita después; no se sube al sitio. Los teléfonos llevan 0000 para que no
 * sean de nadie.
 */
export const FICHAS_VIDEO: FichaCliente[] = [
  {
    telefono: "523300001842",
    legible: "33 0000 1842",
    nombre: "Luis Méndez",
    desde: "2025-03-11",
    visitas: [
      { dia: "2026-09-12", hora: "10:00", servicio: "Afinación mayor" },
      { dia: "2026-03-20", hora: "12:30", servicio: "Cambio de aceite" },
      { dia: "2025-09-02", hora: "9:00", servicio: "Frenos" },
    ],
    totalVisitas: 3,
    proxima: { dia: "2026-12-19", hora: "10:00", servicio: "Revisión del tablero" },
    cadaDias: 180,
    diasSinVenir: 97,
    estado: "al_dia",
    extranamosEn: null,
    queTrae: "Nissan Versa 2019. Se le prendió el testigo de gasolina (mandó foto del tablero).",
    casos: [
      { fecha: "2026-12-16", queTrae: "Nissan Versa 2019", pidio: "Revisar el testigo del tablero", quedo: "Le dimos seguimiento a los 2 días y agendó para el viernes a las 10:00.", estado: "agendado", monto: 450 },
      { fecha: "2026-09-10", queTrae: "Nissan Versa 2019", pidio: "Afinación mayor", quedo: "Vino y quedó listo el mismo día.", estado: "cerrado", monto: 1850 },
    ],
    conElDueno: null,
  },
  {
    telefono: "523300007315",
    legible: "33 0000 7315",
    nombre: "Transportes del Bajío",
    desde: "2026-12-18",
    visitas: [],
    totalVisitas: 0,
    proxima: null,
    cadaDias: null,
    diasSinVenir: null,
    estado: "nuevo",
    extranamosEn: null,
    queTrae: "20 camionetas de reparto.",
    casos: [
      { fecha: "2026-12-18", queTrae: "20 camionetas de reparto", pidio: "Mantenimiento cada mes y precio por volumen", quedo: "Aura te lo pasó: lo decides tú.", estado: "con_el_dueno", monto: null },
    ],
    conElDueno: { desde: "2026-12-18T17:40:00Z", resumen: "Empresa con 20 camionetas: quiere mantenimiento cada mes y precio por volumen." },
  },
  {
    telefono: "523300004410",
    legible: "33 0000 4410",
    nombre: "Sofía Ramos",
    desde: "2024-11-05",
    visitas: [
      { dia: "2026-05-14", hora: "11:00", servicio: "Servicio de 30,000 km" },
      { dia: "2025-11-20", hora: "10:30", servicio: "Cambio de aceite" },
    ],
    totalVisitas: 4,
    proxima: null,
    cadaDias: 180,
    diasSinVenir: 218,
    estado: "traer_de_vuelta",
    extranamosEn: null,
    queTrae: "Mazda 3 2021.",
    casos: [],
    conElDueno: null,
  },
  {
    telefono: "523300009021",
    legible: "33 0000 9021",
    nombre: "Jorge Castillo",
    desde: "2025-06-02",
    visitas: [{ dia: "2026-11-28", hora: "16:00", servicio: "Llantas" }],
    totalVisitas: 2,
    proxima: null,
    cadaDias: 150,
    diasSinVenir: 20,
    estado: "al_dia",
    extranamosEn: null,
    queTrae: "Chevrolet Aveo 2018.",
    casos: [],
    conElDueno: null,
  },
];
