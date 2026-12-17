// Prepara la carpeta dist/ que se publica en Cloudflare: solo lo que la app necesita
// (v2/ y motion.js), con cabeceras de seguridad y la redirección de la raíz a /v2/.
// Uso: node scripts/build-site.js [carpeta-salida]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');

const HEADERS = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
/v2/sw.js
  Cache-Control: no-cache
/v2/index.html
  Cache-Control: no-cache
`;
const REDIRECTS = '/ /v2/ 302\n';

function build(out = path.join(root, 'dist')) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.cpSync(path.join(root, 'v2'), path.join(out, 'v2'), { recursive: true });
  fs.copyFileSync(path.join(root, 'motion.js'), path.join(out, 'motion.js'));
  fs.writeFileSync(path.join(out, '_headers'), HEADERS);
  fs.writeFileSync(path.join(out, '_redirects'), REDIRECTS);
  return out;
}
module.exports = { build, HEADERS };
if (require.main === module) console.log('Listo:', build(process.argv[2] ? path.resolve(process.argv[2]) : undefined));
