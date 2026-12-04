// Solo el directorio de Apps (versión compacta): página completa y un renglón con el mouse encima.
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
const cerrarNovedad = async () => {
  const x = p.locator('.pc-novedad__cerrar');
  if (await x.count()) {
    await x.first().click().catch(() => {});
    await espera(400);
  }
};
const ir = async (u) => {
  await p.goto(BASE + u, { waitUntil: 'networkidle' });
  await espera(1500);
  await cerrarNovedad();
};

// 2 · El directorio de Apps (rediseño), página completa, y un renglón con el mouse encima («+»)
await ir('/pruebalo?vista=negocio&tab=apps');
await p.mouse.move(-10, -10);
const fila = (nombre) => p.locator('.pc-appf', { has: p.getByRole('heading', { name: nombre, exact: true }) }).first();
const filas = {};
for (const n of ['Gmail', 'Google Calendar', 'Stripe', 'Google Sheets', 'Excel', 'Google Drive', 'OneDrive', 'WhatsApp Business', 'Outlook']) {
  filas[n] = await fila(n).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  });
}
const titulos = await p.locator('.pc-apps__grupo .pc-subtitulo').evaluateAll((els) =>
  els.map((el) => {
    const r = el.getBoundingClientRect();
    return { t: el.textContent.trim().slice(0, 30), y: Math.round(r.y + window.scrollY) };
  }),
);
const barra = await p.locator('.pc-apps__barra').evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) };
});
const alto = await p.evaluate(() => document.documentElement.scrollHeight);
await p.screenshot({ path: `${OUT}apps.png`, fullPage: true });
// con el mouse sobre Google Sheets (sale el «+»)
await fila('Google Sheets').scrollIntoViewIfNeeded();
await espera(300);
const caja = await fila('Google Sheets').boundingBox();
await p.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
await espera(500);
const scroll = await p.evaluate(() => window.scrollY);
await p.screenshot({ path: `${OUT}apps-sheets.png` });
L.apps = { pageH: alto, filas, titulos, barra, hover: { fila: R(caja), scrollY: scroll } };
await p.mouse.move(-10, -10);

fs.writeFileSync(LAYOUT, JSON.stringify(L, null, 1));
console.log(JSON.stringify(L.apps));
await b.close();
