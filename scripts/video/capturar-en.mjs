// Las pantallas del panel en inglés, solo para la versión en inglés del video (el panel es solo en
// español). Se recorren los mismos pasos que en capturar.mjs, capturar2.mjs, capturar5.mjs,
// capturar4.mjs y equipo-auto.mjs, y antes de cada foto se cambian los textos de la página con
// traducciones-en.json (frases enteras, como texto; o párrafos con negritas, como «html»).
//   node capturar-en.mjs textos   → lista los textos en español que aún no tienen traducción
//   node capturar-en.mjs          → deja public/tex-en/*.png y las medidas en src/layout.json (clave «en»)
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const SOLO_TEXTOS = process.argv[2] === 'textos';
const BASE = 'http://localhost:3107';
const OUT = new URL('./public/tex-en/', import.meta.url).pathname;
const LAYOUT = new URL('./src/layout.json', import.meta.url);
const T = JSON.parse(fs.readFileSync(new URL('./traducciones-en.json', import.meta.url)));
const L = JSON.parse(fs.readFileSync(LAYOUT));
const EN = {};
const FALTAN = {};
fs.mkdirSync(OUT, { recursive: true });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const R = (b) => (b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null);

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-MX' });
// el traductor vive en la página: traduce lo que hay y lo que vaya apareciendo
await ctx.addInitScript((T) => {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const html = new Map(Object.entries(T.html || {}));
  const texto = new Map(Object.entries(T.texto || {}));
  const atributos = ['placeholder', 'aria-label', 'title'];
  const patrones = (T.re || []).map(([re, r]) => [new RegExp(re), r]);
  const traducir = (raiz) => {
    if (!raiz || !raiz.querySelectorAll) return;
    if (html.size) {
      for (const el of [raiz, ...raiz.querySelectorAll('p, li, span, div, h1, h2, h3, h4, button, a, label, strong')]) {
        if (!el.children || !el.children.length) continue;
        const v = html.get(norm(el.textContent || ''));
        if (v !== undefined && el.innerHTML !== v) el.innerHTML = v;
      }
    }
    const it = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = it.nextNode())) {
      const k = norm(n.textContent);
      if (!k) continue;
      let v = texto.get(k);
      if (v === undefined) for (const [re, r] of patrones) if (re.test(k)) v = k.replace(re, r);
      if (v !== undefined) {
        const m = n.textContent.match(/^(\s*)[\s\S]*?(\s*)$/);
        const nuevo = (m ? m[1] : '') + v + (m ? m[2] : '');
        if (n.textContent !== nuevo) n.textContent = nuevo;
      }
    }
    for (const el of raiz.querySelectorAll('[placeholder], [aria-label], [title]')) {
      for (const a of atributos) {
        const v = el.getAttribute(a) && texto.get(norm(el.getAttribute(a)));
        if (v) el.setAttribute(a, v);
      }
    }
  };
  window.__traducir = () => traducir(document.body);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'characterData') traducir(m.target.parentElement);
      else traducir(m.target.nodeType === 1 ? m.target : m.target.parentElement);
    }
  }).observe(document, { childList: true, subtree: true, characterData: true });
  document.addEventListener('DOMContentLoaded', () => traducir(document.body));
}, T);
const p = await ctx.newPage();
const cerrarNovedad = async () => {
  const x = p.locator('.pc-novedad__cerrar');
  if (await x.count()) {
    await x.first().click().catch(() => {});
    await espera(400);
  }
};
const ir = async (u, cerrar = true) => {
  await p.goto(BASE + u, { waitUntil: 'networkidle' });
  await espera(1500);
  if (cerrar) await cerrarNovedad();
};
// lo que se ve y sigue en español (para completar traducciones-en.json)
const pendientes = async (nombre) =>
  p.evaluate(() => {
    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
    };
    const out = new Set();
    const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = it.nextNode())) {
      const k = norm(n.textContent);
      if (!k || !/[áéíóúñ¿¡]|\b(de|la|el|los|las|que|tu|tus|con|para|por|una?|y|en)\b/i.test(k) || !n.parentElement || !visible(n.parentElement)) continue;
      if (n.parentElement.closest('script, style, noscript')) continue;
      out.add(k);
      // el párrafo entero cuando el texto va partido en negritas
      const pa = n.parentElement.closest('p, li');
      if (pa && pa.children.length) out.add('§ ' + norm(pa.textContent));
    }
    for (const el of document.querySelectorAll('[placeholder]')) if (visible(el)) out.add(norm(el.getAttribute('placeholder')));
    return [...out];
  });
const foto = async (nombre, full = false) => {
  await p.evaluate(() => window.__traducir());
  await p.mouse.move(-10, -10);
  await espera(400);
  if (SOLO_TEXTOS) {
    FALTAN[nombre] = await pendientes(nombre);
    return;
  }
  await p.screenshot({ path: OUT + nombre + '.png', fullPage: full });
};

// 1 · Chat (como capturar.mjs: se escribe en español para que el chat de ejemplo conteste lo mismo)
await ir('/pruebalo', false);
const area = p.locator('textarea').first();
await area.click();
await p.keyboard.type('Confirma por WhatsApp las citas de mañana.', { delay: 5 });
await p.keyboard.press('Enter');
await espera(9000);
await foto('chat1');

// 2 · Bandeja
await ir('/pruebalo?vista=pendientes', false);
const rosa = p.locator('article.pc-bfila').filter({ hasText: 'Rosa Peña' });
await foto('band0');
await rosa.locator('button').filter({ hasText: /Aprobar|Approve/ }).first().click();
await espera(700);
await foto('band3');

// 3 · Apps (como capturar5.mjs)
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
const alto = await p.evaluate(() => document.documentElement.scrollHeight);
await foto('apps', true);
await fila('Google Sheets').scrollIntoViewIfNeeded();
await espera(300);
const caja = await fila('Google Sheets').boundingBox();
await p.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
await espera(500);
if (!SOLO_TEXTOS) await p.screenshot({ path: `${OUT}apps-sheets.png` });
EN.apps = { pageH: alto, filas, hover: { fila: R(caja), scrollY: await p.evaluate(() => window.scrollY) } };

// 4 · La presentación en PowerPoint (como capturar4.mjs)
await ir('/pruebalo');
await p.locator('textarea').first().click();
await p.keyboard.type('Haz la presentación de Estudio Luna para mis clientes.', { delay: 5 });
await p.keyboard.press('Enter');
await espera(9500);
await foto('presenta');

// 5 · «Mensajes a tu equipo» en Automático (como equipo-auto.mjs)
await ir('/pruebalo?vista=ajustes&seccion=autonomia', false);
const gEquipo = p.getByRole('radiogroup', { name: /Mensajes a tu equipo|Messages to your team/ });
await gEquipo.evaluate((el) => el.scrollIntoView({ block: 'center' }));
await espera(600);
await p.mouse.move(-5, -5);
const auto = gEquipo.getByRole('radio', { name: /Automático|Automatic/ });
EN.aute = {
  grupo: R(await gEquipo.boundingBox()),
  auto: R(await auto.boundingBox()),
  titulo: R(await p.locator('dialog[open]').getByText(/^(Mensajes a tu equipo|Messages to your team)$/).first().boundingBox()),
  texto: R(await p.locator('dialog[open]').getByText(/Por WhatsApp a las personas de tu negocio|On WhatsApp to the people/).first().boundingBox()),
};
await foto('aute0');
await auto.click();
await espera(500);
await foto('aute1');

// 6 · Una rutina nueva «cada lunes a las 8» (como capturar2.mjs; se escribe en inglés)
await ir('/pruebalo?vista=tareas');
await p.locator('button').filter({ hasText: /créala aquí|create it here/ }).first().click();
await espera(600);
const forma = p.locator('form.pc-tareas__forma');
await forma.scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, 160));
await espera(500);
await foto('tar0');
const RUTINA = "Remind this week's clients about their appointments.";
const ta = forma.locator('textarea');
await ta.click();
await p.keyboard.type(RUTINA, { delay: 5 });
EN.tar0 = {
  tipeo: await ta.evaluate((el, t) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const c = document.createElement('canvas').getContext('2d');
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const ws = [];
    for (let i = 0; i <= t.length; i++) ws.push(+c.measureText(t.slice(0, i)).width.toFixed(1));
    return { x0: r.x + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), top: r.y + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth), lh: parseFloat(cs.lineHeight), ws, ancho: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) };
  }, RUTINA),
};
await foto('tar0b');
await forma.locator('select').selectOption('08:00');
await espera(400);
await foto('tar0c');
await forma.locator('button[type="submit"]').first().click();
await espera(900);
await p.getByText(/^Remind this week/).first().scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, 120));
await espera(500);
await foto('tar1');

if (SOLO_TEXTOS) {
  const ya = new Set([...Object.keys(T.texto || {}), ...Object.keys(T.html || {}).map((k) => '§ ' + k)]);
  const todo = new Set();
  for (const lista of Object.values(FALTAN)) for (const t of lista) if (!ya.has(t)) todo.add(t);
  fs.writeFileSync(new URL('./faltan-en.json', import.meta.url), JSON.stringify([...todo], null, 1));
  console.log('faltan', todo.size);
} else {
  L.en = EN;
  fs.writeFileSync(LAYOUT, JSON.stringify(L, null, 1));
  console.log(JSON.stringify({ ...EN, tar0: { ws: EN.tar0.tipeo.ws.length } }));
}
await b.close();
