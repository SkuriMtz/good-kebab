// Captura de pantallas reales (2x) + layout.json para el video «Así se usa Atendel».
// Adaptado de capture-template.mjs (video-shotcraft) a Playwright.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs';

const BASE = 'http://localhost:3107';
const OUT = new URL('./public/tex/', import.meta.url).pathname;
const layout = {};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const caja = async (loc) => {
  const b = await loc.boundingBox();
  return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null;
};
const cajas = async (loc, max = 20) => {
  const n = Math.min(await loc.count(), max);
  const out = [];
  for (let i = 0; i < n; i++) out.push(await caja(loc.nth(i)));
  return out;
};

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-MX' });
const p = await ctx.newPage();
const ir = async (url) => { await p.goto(BASE + url, { waitUntil: 'networkidle' }); await espera(1200); };
const foto = async (name, full = false) => {
  await p.mouse.move(-10, -10);
  await espera(400);
  await p.screenshot({ path: OUT + name + '.png', fullPage: full });
  const h = full ? await p.evaluate(() => document.documentElement.scrollHeight) : 1080;
  layout[name] = { ...(layout[name] || {}), pageH: h };
};

// 1 · Chat
await ir('/pruebalo');
const area = p.locator('textarea').first();
layout.chat0 = { area: await caja(area), saludo: await caja(p.locator('h1, h2').first()) };
await foto('chat0');
await area.click();
await p.keyboard.type('Confirma por WhatsApp las citas de mañana.', { delay: 5 });
await espera(300);
await foto('chat0b');
await p.keyboard.press('Enter');
await espera(9000);
layout.chat1 = {
  area: await caja(area),
  articulos: await cajas(p.locator('main article, main [class*="mensaje"], main [class*="burbuja"]'), 12),
};
await foto('chat1');

// 2 · Bandeja
await ir('/pruebalo?vista=pendientes');
const rosa = p.locator('article.pc-bfila', { hasText: 'Rosa Peña' });
layout.band0 = {
  filas: await cajas(p.locator('article.pc-bfila'), 10),
  rosa: await caja(rosa),
  editar: await caja(rosa.getByRole('button', { name: 'Editar' })),
  aprobar: await caja(rosa.getByRole('button', { name: 'Aprobar' })),
};
await foto('band0');
await rosa.getByRole('button', { name: 'Editar' }).click();
await espera(400);
await p.keyboard.press('Control+End');
await p.keyboard.type(' ¡Te esperamos!', { delay: 5 });
await espera(300);
layout.band1 = { rosa: await caja(rosa), guardar: await caja(rosa.getByRole('button', { name: 'Guardar' })) };
await foto('band1');
await rosa.getByRole('button', { name: 'Guardar' }).click();
await espera(600);
layout.band2 = { rosa: await caja(rosa), aprobar: await caja(rosa.getByRole('button', { name: 'Aprobar' })) };
await foto('band2');
await rosa.getByRole('button', { name: 'Aprobar' }).click();
await espera(700);
layout.band3 = { rosa: await caja(p.locator('article.pc-bfila').first()), deshacer: await caja(p.getByRole('button', { name: /Deshacer/ }).first()) };
await foto('band3');

// 3 · Cómo va (página completa para la subida tipo grúa)
await ir('/pruebalo?vista=negocio&tab=como-va');
layout.neg0 = {
  cifras: await cajas(p.locator('.neg3-cifra'), 4),
  bloques: await cajas(p.locator('.neg3-bloque'), 4),
  barra: await caja(p.locator('.neg3-barra')),
};
await foto('neg0', true);

// 4 · Reglas
await ir('/pruebalo?vista=negocio&tab=reglas');
const nunca = p.getByRole('button', { name: 'Nunca', exact: true }).first();
const campo = p.getByPlaceholder(/^Ej/).first();
const agregar = p.getByRole('button', { name: 'Agregar', exact: true }).first();
layout.reg0 = { nunca: await caja(nunca), campo: await caja(campo), agregar: await caja(agregar) };
await foto('reg0');
await nunca.click();
await campo.click();
await p.keyboard.type('Nunca dar diagnósticos por mensaje.', { delay: 5 });
await espera(300);
layout.reg0b = { campo: await caja(campo), agregar: await caja(agregar) };
await foto('reg0b');
await agregar.click();
await espera(900);
const nueva = p.getByText('Nunca dar diagnósticos por mensaje.').first();
await nueva.scrollIntoViewIfNeeded();
await espera(500);
// la fila completa de la regla nueva (el contenedor más cercano tipo li)
const filaNueva = nueva.locator('xpath=ancestor::li[1]');
layout.reg1 = {
  nueva: await caja(nueva),
  fila: (await filaNueva.count()) ? await caja(filaNueva) : await caja(nueva),
  scrollY: await p.evaluate(() => window.scrollY),
};
await foto('reg1');

// 5 · Qué hace solo (diálogo de Ajustes)
await ir('/pruebalo?vista=ajustes&seccion=autonomia');
const dlg = p.locator('dialog[open]');
layout.aut0 = {
  dialogo: await caja(dlg),
  segs: await cajas(dlg.locator('.pc-aj-seg'), 12),
  fijos: await cajas(dlg.locator('.pc-aj-fijo'), 6),
  titSiempre: await caja(dlg.getByText('Siempre requiere aprobación').first()),
};
await foto('aut0');
// baja hasta «Siempre requiere aprobación»
await dlg.locator('.pc-aj-fijo').last().scrollIntoViewIfNeeded();
await espera(600);
layout.aut1 = {
  fijos: await cajas(dlg.locator('.pc-aj-fijo'), 6),
  titSiempre: await caja(dlg.getByText('Siempre requiere aprobación').first()),
  segs: await cajas(dlg.locator('.pc-aj-seg'), 12),
};
await foto('aut1');

// Cierre: portada del sitio
await ir('/');
layout.home = { cta: await caja(p.getByRole('link', { name: /Empieza gratis|Únete|Pruébalo/ }).first()) };
await foto('home');

fs.writeFileSync(new URL('./src/layout.json', import.meta.url), JSON.stringify(layout, null, 1));
console.log(JSON.stringify(layout));
await b.close();
