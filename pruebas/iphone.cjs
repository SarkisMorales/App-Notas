// Abre la primera persona en el Safari de un iPhone virtual y mide cuánto tarda cada parte
const { execSync } = require('child_process'), fs = require('fs'), http = require('http'), path = require('path');
const sh = (c, t = 300000) => execSync(c, { encoding: 'utf8', timeout: t }).trim(), esp = (s) => new Promise((r) => setTimeout(r, s * 1000));
const mapa = process.argv[2] || 'arena'; fs.mkdirSync('capturas', { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let partes = [];
http.createServer((q, r) => {
  if (q.url === '/dice') { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => { partes.push(JSON.parse(b)); r.end(); }); return; }
  let f = path.join('.', new URL(q.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  let b = fs.readFileSync(f); if (f.endsWith('index.html')) b = b.toString().replace('<head>', '<head><script src="/pruebas/espia.js"></script>');
  if (f.endsWith('perfil.js') && mapa === 'villa') b = b.toString().replace('export function paletaElegida() {', "export function paletaElegida() { return 'villa';");
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b);
}).listen(8080);
(async () => {
  const l = JSON.parse(sh('xcrun simctl list devices available -j')).devices;
  const todos = Object.entries(l).filter(([k]) => /iOS/.test(k)).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).flatMap(([k, v]) => v.map((x) => ({ ...x, so: k.split('.').pop() })));
  const d = todos.reverse().find((x) => /^iPhone \d+ Pro$/.test(x.name)) || todos.find((x) => /iPhone/.test(x.name));
  console.log(d.name, d.so); sh(`xcrun simctl boot ${d.udid}`); sh(`xcrun simctl bootstatus ${d.udid} -b`); await esp(20);
  for (const [n, q] of [['auto', '?primera&g=auto'], ['ligera', '?primera&g=ligera']]) {
    partes = []; try { sh(`xcrun simctl terminate ${d.udid} com.apple.mobilesafari`); } catch (e) { /* no estaba */ } await esp(2);
    sh(`xcrun simctl openurl ${d.udid} "http://localhost:8080/juego/${q}"`);
    for (let i = 0; i < 200 && !partes.some((p) => p[0] === 'fin'); i++) { await esp(1); if (i === 45) sh(`xcrun simctl io ${d.udid} screenshot capturas/${mapa}-${n}.png`); }
    console.log('primera', mapa, n, JSON.stringify(partes, null, 1));
  }
  process.exit(0);
})().catch((e) => { console.log('FALLÓ', e.message); process.exit(1); });
