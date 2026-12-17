// Servidor local con el MISMO Worker que se despliega en Cloudflare, pero con SQLite local (node:sqlite).
// Sirve la app y la API juntas: http://localhost:8138/v2/   (datos en .wrangler/dev-cloud.sqlite, no se sube a git)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { createD1 } = require('./d1-sqlite.js');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const dir = path.join(root, '.wrangler');
fs.mkdirSync(dir, { recursive: true });
const DB = createD1(process.env.DB_FILE || path.join(dir, 'dev-cloud.sqlite'));

async function main() {
  const { handle } = await import('../worker/index.mjs');
  const assets = {
    fetch: async (request) => {
      const url = new URL(request.url);
      let p = path.join(root, decodeURIComponent(url.pathname));
      if (!p.startsWith(root) || /[\\/](\.|DGT Exam|Autoescuela_local|worker|scripts|tests|docs|node_modules)/.test(p.slice(root.length))) return new Response('No encontrado', { status: 404 });
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
      if (!fs.existsSync(p)) return new Response('No encontrado', { status: 404 });
      return new Response(fs.readFileSync(p), { headers: { 'content-type': types[path.extname(p)] || 'application/octet-stream' } });
    },
  };
  http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const init = { method: req.method, headers: req.headers };
    if (!['GET', 'HEAD'].includes(req.method)) init.body = Buffer.concat(chunks);
    const r = await handle(new Request('http://localhost' + req.url, init), { DB, ASSETS: assets });
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  }).listen(process.env.PORT || 8138, function () { console.log('http://localhost:' + this.address().port + '/v2/'); });
}
main();
