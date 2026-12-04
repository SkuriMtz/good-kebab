import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const R = (b) => (b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null);
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-MX' })).newPage();
await p.goto('http://localhost:3107/pruebalo?vista=ajustes&seccion=autonomia', { waitUntil: 'networkidle' });
await espera(1200);
const grupo = p.getByRole('radiogroup', { name: 'Mensajes a tu equipo' });
await grupo.evaluate((el) => el.scrollIntoView({ block: 'center' }));
await espera(600);
await p.mouse.move(-5, -5);
const fila = grupo.locator('xpath=ancestor::*[contains(@class,"pc-aj-fila") or contains(@class,"fila")][1]');
const L = JSON.parse(fs.readFileSync('src/layout.json'));
L.aute = {
  grupo: R(await grupo.boundingBox()),
  auto: R(await grupo.getByRole('radio', { name: 'Automático' }).boundingBox()),
  fila: (await fila.count()) ? R(await fila.boundingBox()) : null,
  titulo: R(await p.locator('dialog[open]').getByText('Mensajes a tu equipo', { exact: true }).first().boundingBox()),
  texto: R(await p.locator('dialog[open]').getByText(/Por WhatsApp a las personas de tu negocio/).first().boundingBox()),
};
await p.screenshot({ path: 'public/tex/aute0.png' });
await grupo.getByRole('radio', { name: 'Automático' }).click();
await espera(500);
await p.mouse.move(-5, -5);
await espera(300);
await p.screenshot({ path: 'public/tex/aute1.png' });
fs.writeFileSync('src/layout.json', JSON.stringify(L, null, 1));
console.log(JSON.stringify(L.aute));
await b.close();
