// Pantallas nuevas (2x) para la versión «el asistente de tu negocio»:
// tu equipo, el correo resumido, el reporte del mes, una rutina nueva y «trabaja aunque no estés».
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = 'http://localhost:3107';
const OUT = new URL('./public/tex/', import.meta.url).pathname;
const LAYOUT = new URL('./src/layout.json', import.meta.url);
const L = JSON.parse(fs.readFileSync(LAYOUT));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const R = (b) => (b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null);

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-MX' });
const p = await ctx.newPage();
const ir = async (u) => {
  await p.goto(BASE + u, { waitUntil: 'networkidle' });
  await espera(1200);
  // la novedad «Tu equipo ya trabaja para ti» tapa parte de la página: se cierra
  const cerrar = p.locator('.pc-novedad__cerrar');
  if (await cerrar.count()) { await cerrar.first().click().catch(() => {}); await espera(300); }
};
const foto = async (n) => { const x = p.locator('.pc-novedad__cerrar'); if (await x.count()) { await x.first().click().catch(() => {}); await espera(500); } await p.mouse.move(-10, -10); await espera(400); await p.screenshot({ path: OUT + n + '.png' }); };
// caja del primer ancestro «grande» de un texto dentro de main
const tarjeta = (texto, minW = 300, minH = 60) =>
  p.evaluate(([texto, minW, minH]) => {
    const main = document.querySelector('main') || document.body;
    const it = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = it.nextNode())) {
      if (n.textContent.trim().startsWith(texto)) {
        let el = n.parentElement;
        while (el && el !== main) {
          const r = el.getBoundingClientRect();
          if (r.width >= minW && r.height >= minH) return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
          el = el.parentElement;
        }
      }
    }
    return null;
  }, [texto, minW, minH]);
const texto = (t) => p.evaluate((t) => {
  const main = document.querySelector('main') || document.body;
  const it = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = it.nextNode())) if (n.textContent.includes(t)) { const r = n.parentElement.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }
  return null;
}, t);

// Tu equipo
await ir('/pruebalo?vista=agentes');
L.equipo = { aura: await tarjeta('Aura', 300, 140), altair: await tarjeta('Altair', 300, 140), rigel: await tarjeta('Rigel', 300, 140), mira: await tarjeta('Mira', 300, 140), titulo: await texto('Agentes') };
await foto('equipo');

// Chat: correo y reporte
const chat = async (pide, nombre, marcas) => {
  await ir('/pruebalo');
  await p.locator('textarea').first().click();
  await p.keyboard.type(pide, { delay: 5 });
  await p.keyboard.press('Enter');
  await espera(9500);
  const m = {};
  for (const [k, t] of Object.entries(marcas)) m[k] = await texto(t);
  L[nombre] = m;
  await foto(nombre);
};
await chat('Resume mi correo de hoy.', 'correo1', { tu: 'Resume mi correo de hoy.', a1: 'Hoy llegaron 23 correos', a2: 'La cita de Andrea ya la pas', cuerpo: 'Lo importante', urgente: 'Proveedora del Baj', fin: 'le avis' });
await chat('Arma el reporte del mes de citas y clientes, listo para Excel.', 'reporte1', { tu: 'Arma el reporte del mes', a1: 'Septiembre contra agosto', a2: 'De pagos', cuerpo: 'Citas:', archivo: 'Reporte de septiembre', excel: 'Excel y PDF', fin: 'De pagos:' });

// Rutinas: una rutina nueva «cada lunes a las 8»
await ir('/pruebalo?vista=tareas');
await p.getByRole('button', { name: /créala aquí/ }).click();
await espera(600);
const forma = p.locator('form.pc-tareas__forma');
await forma.scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, 160));
await espera(500);
const area = forma.locator('textarea');
const hora = forma.locator('select');
L.tar0 = { forma: R(await forma.boundingBox()), area: R(await area.boundingBox()), hora: R(await hora.boundingBox()), guardar: R(await forma.getByRole('button', { name: 'Guardar tarea' }).boundingBox()), lun: R(await forma.getByRole('button', { name: 'lunes' }).boundingBox()), semana: R(await forma.getByRole('button', { name: 'Cada semana' }).boundingBox()) };
await foto('tar0');
const RUTINA = 'Recuérdales su cita a los clientes de esta semana.';
await area.click();
await p.keyboard.type(RUTINA, { delay: 5 });
L.tar0.tipeo = await area.evaluate((el, t) => {
  const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
  const c = document.createElement('canvas').getContext('2d'); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const ws = []; for (let i = 0; i <= t.length; i++) ws.push(+c.measureText(t.slice(0, i)).width.toFixed(1));
  return { x0: r.x + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), top: r.y + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth), lh: parseFloat(cs.lineHeight), ws, ancho: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) };
}, RUTINA);
await foto('tar0b');
await hora.selectOption('08:00');
await espera(400);
L.tar0c = { resumen: await texto('Cada lunes a las') };
await foto('tar0c');
await forma.getByRole('button', { name: 'Guardar tarea' }).click();
await espera(900);
const nueva = p.getByText(/^Recuérdales su cita/).first();
await nueva.scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, 120));
await espera(500);
L.tar1 = { nueva: await tarjeta('Recuérdales su cita', 500, 80) };
await foto('tar1');

// Trabaja aunque no estés: apagado y luego prendido
await ir('/pruebalo?vista=ajustes&seccion=autonomia');
const sw = p.getByRole('switch').first();
await sw.click();
await espera(500);
L.noesta0 = { sw: R(await sw.boundingBox()) };
await foto('noesta0');
await sw.click();
await espera(600);
L.noesta1 = { sw: R(await sw.boundingBox()), hora: await texto('A qué hora revisa todo'), fila: await tarjeta('Que Atendel trabaje aunque no est', 600, 60) };
await foto('noesta1');

fs.writeFileSync(LAYOUT, JSON.stringify(L, null, 1));
console.log(JSON.stringify({ equipo: L.equipo, correo1: L.correo1, reporte1: L.reporte1, tar0: { ...L.tar0, tipeo: L.tar0.tipeo && { ...L.tar0.tipeo, ws: L.tar0.tipeo.ws.length } }, tar0c: L.tar0c, tar1: L.tar1, noesta0: L.noesta0, noesta1: L.noesta1 }));
await b.close();
