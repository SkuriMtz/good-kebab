import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'es-MX' })).newPage();
const R = (r) => r && { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// posiciones x de cada prefijo del texto dentro de un campo
const prefijos = (sel, texto) => p.evaluate(([sel, texto]) => {
  const el = document.querySelector(sel); const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
  const c = document.createElement('canvas').getContext('2d'); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const x0 = r.x + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
  const ws = []; for (let i = 0; i <= texto.length; i++) ws.push(+(c.measureText(texto.slice(0, i)).width).toFixed(1));
  return { x0, fontSize: cs.fontSize, lineH: cs.lineHeight, top: r.y, h: r.height, ws };
}, [sel, texto]);
const L = JSON.parse(fs.readFileSync('src/layout.json'));
await p.goto('http://localhost:3107/pruebalo', { waitUntil: 'networkidle' }); await espera(1200);
const caja = p.locator('textarea').first();
const marco = caja.locator('xpath=ancestor::*[contains(@class,"caja") or self::form][1]');
L.chat0.saludo = R(await p.getByText(/Buenas|Buenos/).first().boundingBox());
L.chat0.marco = R(await marco.boundingBox());
L.chat0.menu = R(await p.locator('aside, nav').first().boundingBox());
L.chat0.crear = R(await p.getByText('Crear mi cuenta').first().boundingBox());
L.chat0.tipeo = await prefijos('textarea', 'Confirma por WhatsApp las citas de mañana.');
await caja.click(); await p.keyboard.type('Confirma por WhatsApp las citas de mañana.'); await p.keyboard.press('Enter'); await espera(9000);
const t = async (s) => R(await p.getByText(s).first().boundingBox());
L.chat1.partes = { tu: await t('Confirma por WhatsApp las citas de mañana.'), aura: await t(/Mandé recordatorio a las 12 citas/), rigel: await t(/A quien cancele/), resumen: await t(/ya confirmaron/), cierre: await t(/para no perderlo/) };
await p.goto('http://localhost:3107/pruebalo?vista=negocio&tab=reglas', { waitUntil: 'networkidle' }); await espera(1200);
L.reg0.tipeo = await prefijos('input[placeholder^="Ej"]', 'Nunca dar diagnósticos por mensaje.');
L.reg0.filas = await p.locator('main li').evaluateAll((els) => els.slice(0, 20).map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), t: e.textContent.slice(0, 30) }; }));
// 2 · el texto que se agrega al editar en la Bandeja
await p.goto('http://localhost:3107/pruebalo?vista=pendientes', { waitUntil: 'networkidle' }); await espera(1200);
const rosa = p.locator('article.pc-bfila', { hasText: 'Rosa Peña' });
await rosa.getByRole('button', { name: 'Editar' }).click(); await espera(400);
await p.keyboard.press('Control+End'); await p.keyboard.type(' ¡Te esperamos!'); await espera(300);
const m = await rosa.locator('textarea').evaluate((el) => {
  const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
  const c = document.createElement('canvas').getContext('2d'); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const t = 'semana. ¡Te esperamos!'; const ws = []; for (let i = 8; i <= t.length; i++) ws.push(+c.measureText(t.slice(0, i)).width.toFixed(1));
  return { x0: r.x + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), top: r.y + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth), lh: parseFloat(cs.lineHeight), fs: cs.fontSize, ws, caja: { x: r.x, y: r.y, w: r.width, h: r.height } };
});
L.band1.tipeo = m;


fs.writeFileSync('src/layout.json', JSON.stringify(L, null, 1));
console.log(JSON.stringify({ c0: L.chat0, c1: L.chat1.partes, rt: { ...L.reg0.tipeo, ws: L.reg0.tipeo.ws.length }, filas: L.reg0.filas }));
await b.close();
