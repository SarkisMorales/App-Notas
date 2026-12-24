// Abre la primera persona en el Safari de un iPhone virtual y mide cuánto tarda cada parte
const { execSync } = require('child_process'), fs = require('fs'), http = require('http'), path = require('path');
const sh = (c, t = 300000) => execSync(c, { encoding: 'utf8', timeout: t }).trim(), esp = (s) => new Promise((r) => setTimeout(r, s * 1000));
const mapa = process.argv[2] || 'arena', donde = process.argv[3] || 'iphone'; fs.mkdirSync('capturas', { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let partes = [];
http.createServer((q, r) => {
  if (q.url.startsWith('/dice')) { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => { partes.push(JSON.parse(b)); r.end(); }); return; }
  let f = path.join('.', new URL(q.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  let b = fs.readFileSync(f); if (f.endsWith('index.html')) b = b.toString().replace('<head>', '<head><script src="/pruebas/espia.js"></script>');
  if (f.endsWith('perfil.js') && mapa === 'villa') b = b.toString().replace('export function paletaElegida() {', "export function paletaElegida() { return 'villa';");
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b);
}).listen(8080);
const VISITAS = [['v310', '/v310/juego/?primera&g=auto&solo=base,sinHud,solo3d'], ['nueva', '/juego/?primera&g=auto&solo=base,sinHud,solo3d'], ['v39', '/v39/juego/?primera&g=auto&solo=base,solo3d'], ['nueva-otra', '/juego/?primera&g=auto&solo=base,sinHud,sinDom'], ['v310-otra', '/v310/juego/?primera&g=auto&solo=base,sinHud,sinDom']];
const listo = async (seg) => { for (let i = 0; i < seg && !partes.some((p) => p[0] === 'fin'); i++) await esp(1); };
const contar = (n) => { console.log('primera', mapa, donde, n); for (const p of partes) console.log('  ', JSON.stringify(p)); };
async function enIphone() {
  const l = JSON.parse(sh('xcrun simctl list devices available -j')).devices;
  const todos = Object.entries(l).filter(([k]) => /iOS/.test(k)).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).flatMap(([k, v]) => v.map((x) => ({ ...x, so: k.split('.').pop() })));
  const d = todos.reverse().find((x) => /^iPhone \d+ Pro$/.test(x.name)) || todos.find((x) => /iPhone/.test(x.name));
  console.log(d.name, d.so); sh(`xcrun simctl boot ${d.udid}`); sh(`xcrun simctl bootstatus ${d.udid} -b`, 600000); await esp(60);
  for (const [n, q] of VISITAS) {
    partes = []; try { sh(`xcrun simctl terminate ${d.udid} com.apple.mobilesafari`, 60000); } catch (e) { /* no estaba */ } await esp(3);
    for (let i = 0; i < 3; i++) try { sh(`xcrun simctl openurl ${d.udid} "http://localhost:8080${q}"`, 120000); break; } catch (e) { console.log('no abrió, otra vez'); await esp(15); }
    await listo(280); try { sh(`xcrun simctl io ${d.udid} screenshot capturas/${mapa}-${n}.png`, 60000); } catch (e) { /* sin foto */ } contar(n);
  }
}
async function enMac() {
  const { webkit } = require('playwright');
  const nav = await webkit.launch({ headless: false });
  for (const [n, q] of VISITAS) {
    partes = []; const c = await nav.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto('http://localhost:8080' + q); await listo(200); await p.screenshot({ path: `capturas/${mapa}-${n}.png` }).catch(() => {}); contar(n); await c.close();
  }
  await nav.close();
}
(donde === 'mac' ? enMac() : enIphone()).then(() => process.exit(0), (e) => { console.log('FALLÓ', e.message); contar('hasta acá'); process.exit(1); });
