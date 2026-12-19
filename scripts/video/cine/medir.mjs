// Medidas de lo que la cámara señala en las capturas del video «cine» (mismas vistas y tamaño que capturar.mjs).
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:3123';
const LAYOUT = new URL('../src/cine/layout.json', import.meta.url).pathname;
const layout = JSON.parse(fs.readFileSync(LAYOUT, 'utf8'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'es-MX' });
await ctx.addInitScript(() => { try { localStorage.setItem('atendel-novedad-equipo', '1'); } catch {} });
const p = await ctx.newPage();
const ir = async (url) => { await p.goto(BASE + url, { waitUntil: 'networkidle', timeout: 120000 }); await p.evaluate(() => document.fonts.ready); await espera(900); };
const caja = async (loc) => { if (!(await loc.count())) return null; const r = await loc.first().boundingBox(); return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null; };
// la caja más chica que contiene el texto (tarjeta, renglón o sección)
const de = async (sel, texto) => {
  const loc = p.locator(sel, { hasText: texto });
  const n = await loc.count();
  let mejor = null;
  for (let i = 0; i < n; i++) { const r = await loc.nth(i).boundingBox(); if (r && r.width > 40 && (!mejor || r.width * r.height < mejor.width * mejor.height)) mejor = r; }
  return mejor ? { x: Math.round(mejor.x), y: Math.round(mejor.y), w: Math.round(mejor.width), h: Math.round(mejor.height) } : null;
};
const M = {};
await ir('/pruebalo');
M.menu = {
  engrane: await caja(p.locator('aside button[aria-label*="juste"], nav button[aria-label*="juste"], button[aria-label*="Tu negocio"]').last()),
  cuenta: await de('aside button, aside div', 'Ana'),
};
await ir('/pruebalo?vista=pendientes');
M.bandeja = {
  porAprobar: await de('main a, main button', 'Por aprobar'),
  revisar: await de('main a, main button', 'Para revisar'),
  programadas: await de('main a, main button', 'Programadas'),
  hecho: await de('main a, main button', 'Hecho'),
};
await ir('/pruebalo?vista=ajustes');
M.ajustes = { perfil: await de('[role="dialog"] a, [role="dialog"] button, a, button', 'Perfil del negocio'), dialogo: await caja(p.locator('.pc-ventana, [role="dialog"]').first()) };
await ir('/pruebalo?vista=negocio&tab=perfil');
M.perfil = { servicios: await de('main section, main div', 'Servicios'), main: await caja(p.locator('main')) };
await ir('/pruebalo?vista=equipo');
M.equipo = { aura: await de('main article, main section, main li', 'Altair') && await de('main article', 'Aura'), altair: await de('main article', 'Altair'), rigel: await de('main article', 'Rigel'), mira: await de('main article', 'Mira') };
await ir('/pruebalo?vista=correo');
M.correo = { stats: await de('main div', 'Correos leídos hoy'), primero: await de('main article, main li', 'Insumos del Bajío'), segundo: await de('main article, main li', 'Andrea Solís'), escribir: await caja(p.getByRole('button', { name: /Escríbele a Atendel/ })) };
await ir('/pruebalo?vista=pendientes');
M.aprobar = { primero: await de('main article', 'Mensaje para 31 clientes'), aprobar1: await caja(p.locator('main article', { hasText: 'Mensaje para 31 clientes' }).getByRole('button', { name: /^Aprobar$/ })), segundo: await de('main article', 'Rosa Peña'), aprobar2: await caja(p.locator('main article', { hasText: 'Rosa Peña' }).getByRole('button', { name: /^Aprobar$/ })) };
await ir('/pruebalo?vista=citas');
M.citas = { semana: await de('main div', 'Dom'), manana: await de('main section, main div', 'Renata Cruz'), renata: await de('main li, main a, main button', 'Renata Cruz') };
await ir('/pruebalo?vista=negocio&tab=apps');
M.apps = { tus: await de('main section, main div', 'Tus apps'), gmail: await de('main li, main article, main div', 'Gmail') };
await ir('/pruebalo?vista=ajustes&seccion=autonomia');
M.autonomia = { dialogo: await caja(p.locator('[role="dialog"]')), noEstas: await de('[role="dialog"] section, [role="dialog"] div', 'Cuando no estás'), clientes: await de('[role="dialog"] section, [role="dialog"] div', 'Con tus clientes'), contestar: await de('[role="dialog"] div, [role="dialog"] li', 'Contestar preguntas') };
await ir('/pruebalo?vista=clientes');
M.clientes2 = { sofia: await de('.pc-cli', 'Sofía') };
await ir('/pruebalo?con=recepcion');
M.recepcion = { espera: await de('main div, main article', 'Espera tu visto bueno'), aprobar: await caja(p.locator('main').getByRole('button', { name: /^Aprobar$/ }).last()), rigel: await de('main div, main li', 'Va, este le mandaría'), cita: await de('main div, main article', 'Primera cita') };
for (const [k, v] of Object.entries(M)) { layout[k] = { ...(layout[k] || {}), ...Object.fromEntries(Object.entries(v).filter(([, x]) => x)) }; console.log(k, JSON.stringify(v)); }
fs.writeFileSync(LAYOUT, JSON.stringify(layout, null, 1));
await b.close();
