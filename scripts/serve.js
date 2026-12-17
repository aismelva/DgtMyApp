// Servidor estático mínimo para probar la PWA en http://localhost:8000/v2/
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  fs.readFile(p, (err, data) => err ? res.writeHead(404).end('No encontrado')
    : res.writeHead(200, {'Content-Type': types[path.extname(p)] || 'application/octet-stream'}).end(data));
}).listen(process.env.PORT || 8000, function () { console.log('http://localhost:' + this.address().port + '/v2/'); });
