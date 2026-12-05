// Versión simplificada del video: personajes grandes (fondo transparente), el directorio
// de Apps (rediseño) y la respuesta que arma una presentación en PowerPoint.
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

// 1 · Personajes: el avatar de cada tarjeta, grande y sin fondo
await ir('/pruebalo?vista=agentes');
const nombres = ['Aura', 'Altair', 'Rigel', 'Mira'];
const personajes = p.locator('main .pc-agente__personaje');
for (let i = 0; i < nombres.length; i++) {
  const caja = personajes.nth(i);
  await caja.evaluate((el) => {
    el.style.width = '240px';
    el.style.height = '252px';
    el.style.flex = 'none';
    el.style.background = 'transparent';
    el.style.border = '0';
    el.style.boxShadow = 'none';
  });
  await caja.scrollIntoViewIfNeeded();
  await espera(700);
  await caja.locator('svg').first().screenshot({ path: `${OUT}personaje-${nombres[i].toLowerCase()}.png`, omitBackground: true });
}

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

// 3 · Una presentación en PowerPoint, desde el chat
await ir('/pruebalo');
await p.locator('textarea').first().click();
await p.keyboard.type('Haz la presentación de Estudio Luna para mis clientes.', { delay: 5 });
await p.keyboard.press('Enter');
await espera(9500);
await p.mouse.move(-10, -10);
L.presenta = await p.evaluate(() => {
  const main = document.querySelector('main');
  const r = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
  };
  const hallar = (t) => {
    const it = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = it.nextNode())) if (n.textContent.includes(t)) return n.parentElement;
    return null;
  };
  const subir = (el, minW, minH) => {
    while (el && el !== main) {
      const b = el.getBoundingClientRect();
      if (b.width >= minW && b.height >= minH) return el;
      el = el.parentElement;
    }
    return null;
  };
  return {
    tu: r(subir(hallar('Haz la presentación de Estudio Luna para mis clientes.'), 150, 30)),
    listo: r(hallar('Listo: armé')?.closest('p')),
    tarjeta: r(subir(hallar('Diapositivas'), 300, 100)),
    descargar: r(hallar('Descargar')?.closest('button,a')),
  };
});
await p.screenshot({ path: `${OUT}presenta.png` });

fs.writeFileSync(LAYOUT, JSON.stringify(L, null, 1));
console.log(JSON.stringify({ apps: L.apps, presenta: L.presenta }));
await b.close();
