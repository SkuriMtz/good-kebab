import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 })).newPage();
await p.goto('http://localhost:3107/pruebalo?vista=agentes', { waitUntil: 'networkidle' });
await new Promise((r) => setTimeout(r, 1500));
// Copia cada personaje (SVG) a una página vacía con fondo transparente
await p.evaluate(() => {
  const svgs = [...document.querySelectorAll('main .pc-agente__personaje svg')].slice(0, 4).map((s) => s.outerHTML);
  document.body.innerHTML = svgs.map((s, i) => `<div id="p${i}" style="width:480px;height:504px;display:inline-block;margin:20px">${s}</div>`).join('');
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  for (const d of document.querySelectorAll('body > div svg')) { d.style.width = '100%'; d.style.height = '100%'; }
});
await new Promise((r) => setTimeout(r, 400));
const nombres = ['aura', 'altair', 'rigel', 'mira'];
for (let i = 0; i < 4; i++) await p.locator(`#p${i}`).screenshot({ path: `public/tex/personaje-${nombres[i]}.png`, omitBackground: true });
await b.close();
