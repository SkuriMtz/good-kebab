// Capturas reales (2x) + medidas para el video «cine». Antes: bash cine/preparar-demo.sh
// y VER_PRUEBALO=1 npx next dev -p 3123 en la raíz del sitio. Al terminar: bash cine/preparar-demo.sh quitar.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs';

const BASE = process.env.BASE || 'http://localhost:3123';
const OUT = new URL('../public/cine/', import.meta.url).pathname;
const LAYOUT = new URL('../src/cine/layout.json', import.meta.url).pathname;
const solo = process.argv.slice(2);
const layout = fs.existsSync(LAYOUT) ? JSON.parse(fs.readFileSync(LAYOUT, 'utf8')) : {};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const caja = async (loc) => {
  if (!(await loc.count())) return null;
  const b = await loc.first().boundingBox();
  return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null;
};
const CSS = 'nextjs-portal{display:none!important} *{caret-color:transparent!important}';

const b = await chromium.launch();
async function pagina(movil) {
  const ctx = await b.newContext(
    movil
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'dark', locale: 'es-MX' }
      : { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-MX' },
  );
  // sin el aviso de «lo nuevo» (Novedad) encima
  await ctx.addInitScript(() => { try { localStorage.setItem('atendel-novedad-equipo', '1'); } catch {} });
  const p = await ctx.newPage();
  return p;
}
const ir = async (p, url) => {
  await p.goto(BASE + url, { waitUntil: 'networkidle', timeout: 120000 });
  await p.addStyleTag({ content: CSS });
  await p.evaluate(() => document.fonts.ready);
  await espera(900);
  await limpiar(p);
};
// sin los letreros de la demo («Datos de ejemplo», «WhatsApp: muy pronto», «Crear mi cuenta»): se ocultan sin mover nada
const limpiar = (p) =>
  p.evaluate(() => {
    const re = /^(Datos de ejemplo|WhatsApp: muy pronto|Crear mi cuenta)/;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodos = [];
    while (w.nextNode()) if (re.test((w.currentNode.textContent || '').trim())) nodos.push(w.currentNode);
    for (const n of nodos) {
      let el = n.parentElement;
      while (el && el.parentElement && el.parentElement.textContent.trim() === el.textContent.trim()) el = el.parentElement;
      if (el) el.style.visibility = 'hidden';
    }
  });
const foto = async (p, nombre, medidas) => {
  await p.mouse.move(-10, -10);
  await espera(300);
  await p.screenshot({ path: OUT + nombre + '.png' });
  layout[nombre] = { ...(layout[nombre] || {}), ...medidas };
  console.log(nombre, JSON.stringify(medidas));
};
const quiero = (n) => !solo.length || solo.includes(n);

const pc = await pagina(false);
if (quiero('inicio')) {
  await ir(pc, '/pruebalo');
  await foto(pc, 'inicio', {
    caja: await caja(pc.locator('textarea')),
    saludo: await caja(pc.locator('main h1, main h2')),
    chat: await caja(pc.locator('nav a, nav button', { hasText: /^Nuevo chat$|^Chat$/ })),
    agenda: await caja(pc.locator('nav a', { hasText: /^Agenda$/ })),
    clientes: await caja(pc.locator('nav a', { hasText: /^Clientes$/ })),
    bandeja: await caja(pc.locator('nav a', { hasText: /^Bandeja/ })),
    menu: await caja(pc.locator('aside, nav').first()),
  });
}
if (quiero('chat')) {
  await ir(pc, '/pruebalo');
  const area = pc.locator('textarea').first();
  await area.click();
  await pc.keyboard.type('Confirma por WhatsApp las citas de mañana', { delay: 4 });
  await espera(300);
  await limpiar(pc);
  await foto(pc, 'chat-escrito', { caja: await caja(area) });
  await pc.keyboard.press('Enter');
  await espera(12000);
  await foto(pc, 'chat-resp', { caja: await caja(pc.locator('textarea').first()), main: await caja(pc.locator('main')) });
}
const vistas = { ajustes: '/pruebalo?vista=ajustes', negocioPerfil: '/pruebalo?vista=negocio&tab=perfil', negocioReglas: '/pruebalo?vista=negocio&tab=reglas', revisar2: '/pruebalo?vista=pendientes&tab=revisar', equipo: '/pruebalo?vista=equipo', citas: '/pruebalo?vista=citas', correo: '/pruebalo?vista=correo', aprobar: '/pruebalo?vista=pendientes', tareas: '/pruebalo?vista=tareas', apps: '/pruebalo?vista=negocio&tab=apps', perfil: '/pruebalo?vista=negocio', autonomia: '/pruebalo?vista=ajustes&seccion=autonomia', recepcion: '/pruebalo?con=recepcion' };
for (const [n, url] of Object.entries(vistas)) {
  if (!quiero(n) && !quiero('vistas')) continue;
  await ir(pc, url);
  await espera(800);
  await foto(pc, n, { main: await caja(pc.locator('main')) });
}
if (quiero('revisar')) {
  await ir(pc, '/pruebalo?vista=pendientes&tab=revisar');
  await foto(pc, 'revisar', {
    aprobar: await caja(pc.getByRole('button', { name: /Aprobar el plan/ })),
    cambios: await caja(pc.getByRole('button', { name: /Pedir cambios/ })),
    plan: await caja(pc.locator('section, article', { has: pc.getByRole('button', { name: /Aprobar el plan/ }) }).last()),
    pestanas: await caja(pc.locator('main [role="tablist"], main nav').first()),
  });
}
if (quiero('hecho')) {
  await ir(pc, '/pruebalo?vista=pendientes&tab=hecho');
  await foto(pc, 'hecho', {
    verEn: await caja(pc.locator('main a', { hasText: /^Ver en/ })),
    fila: await caja(pc.locator('main li, main article', { has: pc.locator('a', { hasText: /^Ver en/ }) })),
  });
}
if (quiero('clientes')) {
  await ir(pc, '/pruebalo?vista=clientes');
  await foto(pc, 'clientes', {
    lista: await caja(pc.locator('.pc-clientes__izq')),
    ficha: await caja(pc.locator('.pc-ficha')),
    trae: await caja(pc.locator('.pc-ficha__bloque', { hasText: 'Qué trae' })),
    pidio: await caja(pc.locator('.pc-ficha__bloque', { hasText: 'Lo que ha pedido' })),
    proxima: await caja(pc.locator('.pc-ficha__proxima')),
    luis: await caja(pc.locator('.pc-cli', { hasText: 'Luis' })),
    empresa: await caja(pc.locator('.pc-cli', { hasText: 'Transportes' })),
  });
  await pc.locator('.pc-cli', { hasText: 'Transportes' }).click();
  await espera(600);
  await limpiar(pc);
  await foto(pc, 'clientes-dueno', {
    ficha: await caja(pc.locator('.pc-ficha')),
    tuyo: await caja(pc.locator('.pc-ficha__bloque', { hasText: 'Lo atiendes tú' })),
  });
}
if (quiero('plan')) {
  await ir(pc, '/pruebalo?vista=pendientes&tab=revisar');
  const tarjeta = pc.locator('main article, main li', { hasText: 'Plan del día' }).first();
  await tarjeta.getByRole('button', { name: /^Abrir$/ }).click();
  await espera(1200);
  await foto(pc, 'plan', {
    aprobar: await caja(pc.getByRole('button', { name: /Aprobar el plan/ })),
    cambios: await caja(pc.getByRole('button', { name: /Pedir cambios/ }).last()),
    dialogo: await caja(pc.locator('[role="dialog"]')),
  });
}
if (quiero('menu4x')) {
  // el menú de la compu a 4x, para la apertura (la cámara se acerca mucho)
  const ctx4 = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 4, colorScheme: 'dark', locale: 'es-MX' });
  await ctx4.addInitScript(() => { try { localStorage.setItem('atendel-novedad-equipo', '1'); } catch {} });
  const p4 = await ctx4.newPage();
  await ir(p4, '/pruebalo');
  await p4.mouse.move(-10, -10);
  await espera(300);
  await p4.screenshot({ path: OUT + 'menu4x.png', clip: { x: 0, y: 0, width: 760, height: 440 } });
  layout.menu4x = { clip: { x: 0, y: 0, w: 760, h: 440 } };
  console.log('menu4x');
}
const cel = await pagina(true);
const sinGlobo = async (p) => { const x = p.getByRole('button', { name: /Cerrar|Entendido/ }); if (await x.count()) { await x.first().click().catch(() => {}); await espera(400); } };
if (quiero('movilcli')) {
  await ir(cel, '/pruebalo?vista=clientes');
  await sinGlobo(cel);
  await cel.locator('.pc-cli', { hasText: 'Luis' }).click();
  await espera(700);
  await limpiar(cel);
  await foto(cel, 'movil-cliente', { ficha: await caja(cel.locator('.pc-ficha')) });
}
if (quiero('movil')) {
  await ir(cel, '/pruebalo');
  await foto(cel, 'movil', { caja: await caja(cel.locator('textarea')), saludo: await caja(cel.locator('main h1, main h2')) });
  await ir(cel, '/pruebalo?vista=pendientes&tab=revisar');
  await foto(cel, 'movil-bandeja', { aprobar: await caja(cel.getByRole('button', { name: /Aprobar el plan/ })) });
}
fs.mkdirSync(new URL('../src/cine/', import.meta.url).pathname, { recursive: true });
fs.writeFileSync(LAYOUT, JSON.stringify(layout, null, 1));
await b.close();
