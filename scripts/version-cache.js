// Calcula un hash del contenido servido y lo escribe como versión de cache en v2/sw.js.
// Uso: node scripts/version-cache.js [--check]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const files = ['motion.js', 'v2/index.html', 'v2/engine.js', 'v2/learning.js', 'v2/explanations.js', 'v2/mascot.js', 'v2/signs.js', 'v2/cloud.js', 'v2/questions.js', 'v2/visual.js', 'v2/manifest.json', 'v2/icon.svg'];
const signs = fs.readdirSync(path.join(root, 'v2/signs')).filter((f) => f.endsWith('.svg')).sort().map((f) => 'v2/signs/' + f);
files.push(...signs);
const hash = crypto.createHash('sha256');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'));
const version = 'dgt-v2-' + hash.digest('hex').slice(0, 10);
const swPath = path.join(root, 'v2/sw.js');
const sw = fs.readFileSync(swPath, 'utf8');
const re = /const CACHE\s*=\s*(['"])dgt-v2-[^'"]*\1/;
if (!re.test(sw)) { console.error('No se encontró la constante CACHE en sw.js'); process.exit(2); }
const current = sw.match(re)[0].match(/dgt-v2-[^'"]*/)[0];
if (process.argv.includes('--check')) {
  if (current !== version) { console.error(`Cache desactualizada: ${current} != ${version}. Ejecuta npm run version-cache`); process.exit(1); }
  console.log('Cache al día:', version); process.exit(0);
}
fs.writeFileSync(swPath, sw.replace(re, `const CACHE = '${version}'`));
console.log('Cache:', current, '->', version);
