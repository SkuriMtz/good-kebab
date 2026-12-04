const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
// Cuánto dura la voz de cada escena (segundos): la escena dura al menos eso
const VOZ = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const BASE = 'http://localhost:3107';
const W = 1280, H = 720;

// Lo que se pinta encima de la página: velo (fundidos), cursor, texto del paso, portada y cámara
const capa = () => {
  const css = `
  #v-velo{position:fixed;inset:0;background:#000;opacity:0;transition:opacity 700ms ease;z-index:2147483640;pointer-events:none}
  #v-cursor{position:fixed;left:-100px;top:-100px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,255,255,.95);border:2px solid rgba(20,20,20,.55);box-shadow:0 2px 10px rgba(0,0,0,.45);z-index:2147483645;pointer-events:none;transition:transform 120ms ease,opacity 300ms ease;opacity:0}
  #v-cursor.v-abajo{transform:scale(.78)}
  .v-onda{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:2px solid rgba(80,150,255,.9);z-index:2147483644;pointer-events:none;animation:v-onda 520ms ease-out forwards}
  @keyframes v-onda{from{transform:scale(.3);opacity:1}to{transform:scale(1.5);opacity:0}}
  #v-texto{position:fixed;left:50%;bottom:34px;z-index:2147483643;width:min(780px,calc(100vw - 64px));padding:18px 24px 20px;border-radius:18px;background:rgba(12,12,12,.9);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 50px rgba(0,0,0,.45);color:#fff;font-family:var(--font-geist-sans),"Geist",system-ui,sans-serif;transform:translate(-50%,24px);opacity:0;transition:transform 560ms cubic-bezier(.16,1,.3,1),opacity 400ms ease;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
  #v-texto.v-ver{transform:translate(-50%,0);opacity:1}
  #v-texto .v-paso{display:flex;align-items:center;gap:10px;margin-bottom:8px;color:#9a9a9a;font:500 12px/1 var(--font-geist-mono),ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}
  #v-texto .v-puntos{display:flex;gap:5px}
  #v-texto .v-puntos i{width:18px;height:3px;border-radius:2px;background:rgba(255,255,255,.18)}
  #v-texto .v-puntos i.v-hecho{background:#3d8bff}
  #v-texto .v-titulo{font-size:26px;font-weight:500;letter-spacing:-.01em;line-height:1.2}
  #v-texto .v-linea{margin-top:6px;color:#cfcfcf;font-size:17px;line-height:1.45}
  #v-portada{position:fixed;inset:0;z-index:2147483642;display:grid;place-items:center;background:rgba(0,0,0,.86);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);opacity:0;transition:opacity 600ms ease;pointer-events:none}
  #v-portada.v-ver{opacity:1}
  html:has(#v-portada.v-ver) #v-cursor{opacity:0!important}
  #v-portada .v-caja{text-align:center;color:#fff;font-family:var(--font-geist-sans),"Geist",system-ui,sans-serif;transform:translateY(18px) scale(.98);transition:transform 900ms cubic-bezier(.16,1,.3,1)}
  #v-portada.v-ver .v-caja{transform:none}
  #v-portada .v-chico{color:#9a9a9a;font:500 13px/1 var(--font-geist-mono),ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;margin-bottom:18px}
  #v-portada .v-grande{font-size:64px;font-weight:450;letter-spacing:-.035em;line-height:1.05}
  #v-portada .v-sub{margin-top:16px;color:#cfcfcf;font-size:20px}
  #v-portada .v-boton{display:inline-block;margin-top:28px;padding:14px 26px;border-radius:999px;background:#0a72ef;color:#fff;font-size:16px;font-weight:600;letter-spacing:.02em}
  body,dialog[open]{transition:transform 1000ms cubic-bezier(.65,0,.35,1),filter 1000ms cubic-bezier(.65,0,.35,1)}
  html.v-entrada body,html.v-entrada dialog[open]{transform:scale(1.32);filter:blur(10px)}
  html.v-salida body,html.v-salida dialog[open]{transform:scale(1.32);filter:blur(10px);transition:transform 950ms cubic-bezier(.55,0,.75,.2),filter 950ms ease-in}
  html.v-saliendo body,html.v-saliendo dialog[open]{transition:transform 1200ms cubic-bezier(.16,1,.3,1),filter 1100ms cubic-bezier(.16,1,.3,1)}`;
  const zoomInicial = () => { if (document.documentElement && !window.__entro) document.documentElement.classList.add('v-entrada'); };
  zoomInicial();
  document.addEventListener('readystatechange', zoomInicial, { once: true });
  const poner = () => {
    if (document.getElementById('v-velo')) return;
    const st = document.createElement('style'); st.textContent = css; document.documentElement.appendChild(st);
    const mk = (id) => { const d = document.createElement('div'); d.id = id; document.documentElement.appendChild(d); return d; };
    mk('v-velo'); const cur = mk('v-cursor'); mk('v-texto'); const por = mk('v-portada'); por.innerHTML = '<div class="v-caja"></div>';
    window.addEventListener('mousemove', (e) => { if (e.clientX <= 1 && e.clientY <= 1) return; cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; cur.style.opacity = '1'; }, true);
    window.addEventListener('mousedown', (e) => { cur.classList.add('v-abajo'); const o = document.createElement('div'); o.className = 'v-onda'; o.style.left = e.clientX + 'px'; o.style.top = e.clientY + 'px'; (document.querySelector('dialog[open]') || document.documentElement).appendChild(o); setTimeout(() => o.remove(), 600); }, true);
    window.addEventListener('mouseup', () => cur.classList.remove('v-abajo'), true);
  };
  if (document.documentElement) poner(); else document.addEventListener('DOMContentLoaded', poner);
  // Una ventana abierta con showModal() queda encima de todo: lo del video se muda adentro mientras esté abierta
  setInterval(() => {
    const destino = document.querySelector('dialog[open]') || document.documentElement;
    for (const id of ['v-velo', 'v-texto', 'v-portada', 'v-cursor']) {
      const el = document.getElementById(id);
      if (el && el.parentNode !== destino) destino.appendChild(el);
    }
  }, 120);
  document.addEventListener('DOMContentLoaded', poner);
  window.__velo = (v) => { const e = document.getElementById('v-velo'); if (e) e.style.opacity = v ? '1' : '0'; };
  window.__texto = (n, total, titulo, linea) => {
    const e = document.getElementById('v-texto'); if (!e) return;
    if (!titulo) { e.classList.remove('v-ver'); return; }
    const puntos = Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'v-hecho' : ''}"></i>`).join('');
    e.innerHTML = `<div class="v-paso"><span>Paso ${n} de ${total}</span><span class="v-puntos">${puntos}</span></div><div class="v-titulo">${titulo}</div><div class="v-linea">${linea}</div>`;
    requestAnimationFrame(() => e.classList.add('v-ver'));
  };
  window.__portada = (chico, grande, sub, boton) => {
    const e = document.getElementById('v-portada'); if (!e) return;
    if (!grande) { e.classList.remove('v-ver'); return; }
    e.querySelector('.v-caja').innerHTML = `<div class="v-chico">${chico}</div><div class="v-grande">${grande}</div><div class="v-sub">${sub}</div>${boton ? `<div class="v-boton">${boton}</div>` : ''}`;
    requestAnimationFrame(() => e.classList.add('v-ver'));
  };
  // Transición: la pantalla se acerca y se desenfoca (salida); la nueva llega así y regresa a su tamaño (entrada)
  const origen = () => { const o = `${innerWidth / 2}px ${scrollY + innerHeight / 2}px`; document.body.style.transformOrigin = o; document.body.style.transform = ''; const d = document.querySelector('dialog[open]'); if (d) d.style.transformOrigin = '50% 50%'; };
  window.__salir = () => { origen(); document.documentElement.classList.remove('v-saliendo'); document.documentElement.classList.add('v-salida'); };
  window.__entrar = () => { window.__entro = true; origen(); const h = document.documentElement; h.classList.add('v-saliendo'); h.classList.remove('v-entrada'); setTimeout(() => h.classList.remove('v-saliendo'), 1300); };
  window.__camara = (x, y, s) => { document.body.style.transformOrigin = `${x}px ${y}px`; document.body.style.transform = s === 1 ? '' : `scale(${s})`; };
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5, colorScheme: 'dark' });
  await ctx.addCookies([{ name: 'atendel-idioma', value: 'es', url: BASE }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('atendel-tema-v5', 'oscuro'); localStorage.setItem('atendel-tema', 'oscuro'); } catch {} });
  await ctx.addInitScript(capa);
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  const marcos = [];
  let n = 0;
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const f = `${OUT}/m${String(n++).padStart(5, '0')}.jpg`;
    fs.writeFileSync(f, Buffer.from(data, 'base64'));
    marcos.push({ f, t: metadata.timestamp });
    try { await cdp.send('Page.screencastFrameAck', { sessionId }); } catch {}
  });
  const espera = (ms) => p.waitForTimeout(ms);
  let cx = W - 120, cy = H - 80;
  const facil = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const ir = async (x, y, ms = 750) => {
    const pasos = Math.max(8, Math.round(ms / 16)); const x0 = cx, y0 = cy;
    for (let i = 1; i <= pasos; i++) { const k = facil(i / pasos); await p.mouse.move(x0 + (x - x0) * k, y0 + (y - y0) * k); await espera(14); }
    cx = x; cy = y;
  };
  const centro = async (loc) => { const r = await loc.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const picar = async (loc, ms) => { const [x, y] = await centro(loc); await ir(x, y, ms); await espera(160); await p.mouse.down(); await espera(110); await p.mouse.up(); await espera(250); };
  const escribir = async (t) => { for (const c of t) { await p.keyboard.type(c); await espera(38 + Math.random() * 40); } };
  const marcas = [];
  let inicioEscena = Date.now();
  // Espera a que la voz de la escena termine (empieza medio segundo después de que entra la escena)
  const completar = async (i, extra = 0.4) => { const falta = inicioEscena + (0.5 + VOZ[i] + extra) * 1000 - Date.now(); if (falta > 0) await espera(falta); };
  const escena = async (url) => {
    await p.evaluate(() => window.__texto()).catch(() => {});
    await espera(350);
    await p.evaluate(() => window.__salir());
    await espera(1000);
    await espera(500);
    marcas.push({ tipo: 'fin', t: Date.now() / 1000 });
    await p.goto(BASE + url, { waitUntil: 'networkidle' });
    await espera(900);
    await p.mouse.move(cx, cy);
    await espera(100);
    marcas.push({ tipo: 'inicio', t: Date.now() / 1000 });
    inicioEscena = Date.now();
    await espera(500);
    await p.evaluate(() => window.__entrar());
    await espera(1250);
  };
  const texto = (k, titulo, linea) => p.evaluate(([k, a, b2]) => window.__texto(k, 5, a, b2), [k, titulo, linea]);
  const camara = (x, y, s) => p.evaluate(([x, y, s]) => window.__camara(x, y, s), [x, y, s]);
  const rueda = async (total, pasos = 18) => { for (let i = 0; i < pasos; i++) { await p.mouse.wheel(0, total / pasos); await espera(28); } };

  // Empieza a grabar ya en la portada «Así se usa Atendel» (sin la entrada de antes)
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.mouse.move(W + 40, H + 40);
  await p.evaluate(() => { window.__entrar(); window.__portada('Guía rápida', 'Así se usa Atendel', 'Cinco pasos para que tu equipo de IA trabaje por ti'); });
  await espera(2200);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  inicioEscena = Date.now();
  await espera(300);
  await completar(0, 0.5);
  await p.evaluate(() => window.__portada());
  await espera(300);

  // 1. Pídele algo
  await escena('/pruebalo');
  await texto(1, 'Pídele algo, como a un socio', 'Escribe lo que necesitas. Atendel reparte el trabajo a su equipo.');
  await espera(900);
  const caja = p.locator('textarea').first();
  await picar(caja, 900);
  await escribir('Confirma por WhatsApp las citas de mañana.');
  await espera(350);
  await p.keyboard.press('Enter');
  await espera(1200);
  await texto(1, 'Pídele algo, como a un socio', 'Aura y Rigel se encargan; tú ves en qué va cada uno.');
  await espera(5200);
  await camara(780, 420, 1.14);
  await texto(1, 'Pídele algo, como a un socio', 'Te contesta con lo que hizo y lo que falta.');
  await espera(3400);
  await camara(780, 420, 1);
  await espera(900);
  await completar(1);

  // 2. Bandeja
  await escena('/pruebalo?vista=pendientes');
  await texto(2, 'Apruébalo en tu Bandeja', 'Lo que sale a tus clientes espera tu aprobación.');
  await espera(900);
  const rosa = p.locator('article.pc-bfila', { hasText: 'Rosa Peña' });
  const [rx, ry] = await centro(rosa);
  await camara(rx, ry, 1.22);
  await espera(1100);
  await texto(2, 'Apruébalo en tu Bandeja', 'Puedes cambiar el mensaje antes de que salga.');
  await picar(rosa.getByRole('button', { name: 'Editar' }), 900);
  await espera(400);
  await p.keyboard.press('End');
  await escribir(' ¡Te esperamos!');
  await espera(300);
  await picar(rosa.getByRole('button', { name: 'Guardar' }), 700);
  await espera(500);
  await texto(2, 'Apruébalo en tu Bandeja', 'Toca «Aprobar». Tienes unos segundos para deshacer.');
  await picar(rosa.getByRole('button', { name: 'Aprobar' }), 700);
  await espera(500);
  await camara(rx, ry, 1);
  await espera(2600);
  await completar(2);

  // 3. Cómo va
  await escena('/pruebalo?vista=negocio&tab=como-va');
  await texto(3, 'Mira cómo va tu negocio', 'Clientes, citas, correos y lo que hizo tu equipo, en una pantalla.');
  await espera(1400);
  await picar(p.locator('.pc-desplegable > button').first(), 800);
  await espera(500);
  await picar(p.getByRole('link', { name: 'Este mes' }), 600);
  await espera(1200);
  await ir(760, 470, 500);
  await rueda(420);
  await espera(2600);
  await completar(3);

  // 4. Reglas
  await escena('/pruebalo?vista=negocio&tab=reglas');
  await texto(4, 'Enséñale tus Reglas', 'Lo que siempre o nunca debe hacer en tu negocio.');
  await espera(1100);
  await picar(p.getByRole('button', { name: 'Nunca', exact: true }).first(), 800);
  const campo = p.getByPlaceholder(/^Ej/).first();
  await picar(campo, 600);
  await escribir('Nunca dar diagnósticos por mensaje.');
  await espera(300);
  await picar(p.getByRole('button', { name: 'Agregar', exact: true }).first(), 600);
  await espera(700);
  const nueva = p.getByText('Nunca dar diagnósticos por mensaje.').first();
  await ir(760, 420, 500);
  const caja2 = await nueva.boundingBox();
  if (caja2) await rueda(Math.max(0, caja2.y - 300), 24);
  await espera(600);
  const [nx, ny] = await centro(nueva);
  await camara(nx, ny, 1.18);
  await texto(4, 'Enséñale tus Reglas', 'Antes de dejarte un mensaje, Atendel lo revisa contra ellas.');
  await espera(3000);
  await camara(nx, ny, 1);
  await espera(800);
  await completar(4);

  // 5. Qué hace solo
  await escena('/pruebalo?vista=ajustes&seccion=autonomia');
  await texto(5, 'Tú decides qué hace solo', 'Para cada cosa: automático o con tu aprobación.');
  await espera(1400);
  await ir(760, 430, 600);
  await rueda(360);
  await espera(1200);
  await texto(5, 'Tú decides qué hace solo', 'Lo de dinero siempre espera tu aprobación.');
  await espera(3200);
  await completar(5);

  // Cierre
  await p.evaluate(() => window.__texto());
  await escena('/');
  await espera(1000);
  await p.evaluate(() => window.__portada('Atendel', 'Tu equipo de IA, listo', 'Atiende tu WhatsApp, tu correo y tus clientes aunque no estés', 'Empieza gratis'));
  await espera(3800);
  await completar(6, 1.2);
  await p.evaluate(() => window.__velo(1));
  await espera(900);
  await cdp.send('Page.stopScreencast');
  await espera(300);
  fs.writeFileSync(`${OUT}/marcos.json`, JSON.stringify(marcos));
  fs.writeFileSync(`${OUT}/marcas.json`, JSON.stringify(marcas));
  console.log('marcos:', marcos.length, 'segundos:', (marcos[marcos.length - 1].t - marcos[0].t).toFixed(1));
  await b.close();
})();
