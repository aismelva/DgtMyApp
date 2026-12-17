const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createD1 } = require('../scripts/d1-sqlite.js');

let W;
const load = async () => (W ||= await import('../worker/index.mjs'));
const T0 = Date.UTC(2026, 5, 10, 10); // miércoles 10-jun-2026
const DAY = 86400000;

async function setup() {
  await load();
  const DB = createD1();
  const env = { DB };
  let n = 0;
  const call = async (method, path, { body, code, now = T0, ip } = {}) => {
    const headers = { 'content-type': 'application/json', 'cf-connecting-ip': ip || 'ip-' + ++n };
    if (code) headers.authorization = 'Bearer ' + code;
    const r = await W.handle(new Request('http://x' + path, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, now);
    return { status: r.status, json: await r.json() };
  };
  const join = async (nick, ip) => {
    const r = await call('POST', '/api/register', { body: { nick }, ip });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    return r.json.code;
  };
  return { DB, env, call, join };
}

test('apodos: reglas, reservados, palabrotas y parecidos', async () => {
  await load();
  assert.equal(W.checkNick('Ana_92'), null);
  assert.equal(W.checkNick('Ñandú-7'), null);
  assert.equal(W.checkNick('computadora'), null, 'no bloquea palabras normales que contienen "puta"');
  assert.match(W.checkNick('ab'), /entre 3 y 16/);
  assert.match(W.checkNick('a'.repeat(17)), /entre 3 y 16/);
  assert.match(W.checkNick('con espacio'), /Solo letras/);
  assert.match(W.checkNick('<b>x</b>'), /Solo letras/);
  assert.match(W.checkNick('4dm1n'), /reservado/);
  assert.match(W.checkNick('DGT'), /reservado/);
  assert.match(W.checkNick('H1tl3r'), /no está permitido/);
  assert.match(W.checkNick('___'), /más letras/);
  assert.match(W.checkNick(42), /obligatorio/);
  assert.equal(W.nickKey('PÉdro_'), W.nickKey('p3dro'));
});

test('código secreto: 20 caracteres sin ambiguos, se normaliza y no se guarda en claro', async () => {
  const { DB, call } = await setup();
  const r = await call('POST', '/api/register', { body: { nick: 'Lucia' } });
  assert.equal(r.status, 201);
  assert.match(r.json.code, /^[A-HJKMNP-Z2-9]{5}(-[A-HJKMNP-Z2-9]{5}){3}$/);
  assert.equal(new Set(Array.from({ length: 50 }, () => W.newCode())).size, 50);
  const plain = r.json.code.replace(/-/g, '');
  const rows = DB.raw.prepare('SELECT * FROM users').all();
  assert.equal(rows.length, 1);
  assert.ok(!JSON.stringify(rows).includes(plain), 'el código no está en la base de datos');
  assert.match(rows[0].code_hash, /^[0-9a-f]{64}$/);
  // acepta minúsculas, sin guiones y con espacios
  const ok = await call('POST', '/api/login', { body: { code: r.json.code.toLowerCase().replace(/-/g, ' ') } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.nick, 'Lucia');
  assert.equal((await call('POST', '/api/login', { body: { code: 'AAAAA-AAAAA-AAAAA-AAAAA' } })).status, 401);
  assert.equal((await call('POST', '/api/login', { body: { code: 'corto' } })).status, 401);
});

test('registro: apodo repetido (sin tildes, mayúsculas ni sustituciones) es 409', async () => {
  const { call, join } = await setup();
  await join('Pedro');
  for (const nick of ['pedro', 'PÉDRO', 'P3dro', 'pe_dro', 'Pedr0']) {
    const r = await call('POST', '/api/register', { body: { nick } });
    assert.equal(r.status, 409, nick);
    assert.equal(r.json.error, 'apodo_ocupado');
  }
  assert.equal((await call('POST', '/api/register', { body: { nick: 'x' } })).status, 400);
  assert.equal((await call('POST', '/api/register', { body: {} })).status, 400);
});

test('sync: la XP previa no puntúa, la nueva sí, con tope diario y sin bajar', async () => {
  const { call, join } = await setup();
  const code = await join('Marta');
  // primera sincronización: línea base (3000 XP que ya tenía): no suma al ranking
  let r = await call('POST', '/api/sync', { code, body: { xp: 3000 } });
  assert.equal(r.status, 200);
  assert.deepEqual([r.json.accepted, r.json.xpTotal, r.json.level], [0, 0, 11]);
  r = await call('POST', '/api/sync', { code, body: { xp: 3300 } });
  assert.deepEqual([r.json.accepted, r.json.xpTotal, r.json.capped], [300, 300, false]);
  assert.equal(r.json.streak, 1);
  // intento de inflar: sube 100000 de golpe → solo cabe lo que queda del tope diario
  r = await call('POST', '/api/sync', { code, body: { xp: 103300 } });
  assert.deepEqual([r.json.accepted, r.json.capped, r.json.xpTotal], [900, true, 1200]);
  r = await call('POST', '/api/sync', { code, body: { xp: 203300 } });
  assert.deepEqual([r.json.accepted, r.json.capped], [0, true], 'el tope diario ya está lleno');
  // reiniciar datos en el dispositivo (xp baja): se reajusta la base sin dar ni quitar nada
  r = await call('POST', '/api/sync', { code, body: { xp: 10 } });
  assert.equal(r.json.accepted, 0);
  r = await call('POST', '/api/sync', { code, body: { xp: 60 } });
  assert.deepEqual([r.json.accepted, r.json.xpTotal], [0, 1200], 'hoy ya está al tope');
  // al día siguiente vuelve a sumar
  r = await call('POST', '/api/sync', { code, body: { xp: 110 }, now: T0 + DAY });
  assert.deepEqual([r.json.accepted, r.json.xpTotal, r.json.streak], [50, 1250, 2]);
  // valores basura no rompen nada
  r = await call('POST', '/api/sync', { code, body: { xp: 'mucho', learned: -5, goalDays: null }, now: T0 + DAY });
  assert.equal(r.status, 200);
});

test('racha del servidor: continúa si juegas cada día y se rompe si faltas', async () => {
  const { call, join } = await setup();
  const code = await join('Rafa');
  let xp = 0;
  const play = async (days, add = 20) => (await call('POST', '/api/sync', { code, body: { xp: (xp += add) }, now: T0 + days * DAY })).json;
  await play(0, 0); // línea base
  assert.equal((await play(0)).streak, 1);
  assert.equal((await play(1)).streak, 2);
  assert.equal((await play(2)).streak, 3);
  const after = await play(5);
  assert.deepEqual([after.streak, after.bestStreak], [1, 3]);
});

test('rankings: semana, global y racha, con empates y tu posición', async () => {
  const { call, join } = await setup();
  const users = {};
  for (const [nick, gain] of [['Ana', 500], ['Beto', 300], ['Carla', 300], ['Dani', 100], ['Eva', 0]]) {
    const code = (users[nick] = await join(nick));
    await call('POST', '/api/sync', { code, body: { xp: 0 } });
    if (gain) await call('POST', '/api/sync', { code, body: { xp: gain } });
  }
  let r = await call('GET', '/api/leaderboard?scope=week');
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.entries.map((e) => [e.rank, e.nick, e.value]), [[1, 'Ana', 500], [2, 'Beto', 300], [2, 'Carla', 300], [4, 'Dani', 100]]);
  assert.equal(r.json.me, null);
  assert.ok(r.json.entries.every((e) => Object.keys(e).sort().join() === 'level,nick,rank,value'), 'solo datos públicos');
  r = await call('GET', '/api/leaderboard?scope=week', { code: users.Carla });
  assert.deepEqual(r.json.me, { nick: 'Carla', value: 300, rank: 2 });
  r = await call('GET', '/api/leaderboard?scope=week', { code: users.Eva });
  assert.deepEqual(r.json.me, { nick: 'Eva', value: 0, rank: null });
  r = await call('GET', '/api/leaderboard?scope=all', { code: users.Dani });
  assert.equal(r.json.entries[0].nick, 'Ana');
  assert.deepEqual(r.json.me, { nick: 'Dani', value: 100, rank: 4 });
  r = await call('GET', '/api/leaderboard?scope=streak');
  assert.ok(r.json.entries.length === 4 && r.json.entries.every((e) => e.value === 1));
  assert.equal((await call('GET', '/api/leaderboard?scope=nope')).status, 400);
});

test('ranking semanal: lo de la semana pasada ya no cuenta y la racha caduca', async () => {
  const { call, join } = await setup();
  const code = await join('Gus');
  await call('POST', '/api/sync', { code, body: { xp: 0 } });
  await call('POST', '/api/sync', { code, body: { xp: 400 } }); // miércoles 10
  const nextWeek = T0 + 6 * DAY; // martes 16 (otra semana)
  let r = await call('GET', '/api/leaderboard?scope=week', { now: nextWeek });
  assert.equal(r.json.entries.length, 0);
  r = await call('GET', '/api/leaderboard?scope=all', { now: nextWeek });
  assert.equal(r.json.entries[0].value, 400);
  r = await call('GET', '/api/leaderboard?scope=streak', { now: nextWeek });
  assert.equal(r.json.entries.length, 0, 'racha rota: no aparece');
});

test('borrar cuenta elimina todos los datos y el código deja de valer', async () => {
  const { DB, call, join } = await setup();
  const code = await join('Hugo');
  await call('POST', '/api/sync', { code, body: { xp: 0 } });
  await call('POST', '/api/sync', { code, body: { xp: 50 } });
  assert.equal((await call('DELETE', '/api/account')).status, 401);
  assert.equal((await call('DELETE', '/api/account', { code })).status, 200);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) c FROM users').get().c, 0);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) c FROM xp_log').get().c, 0);
  assert.equal((await call('POST', '/api/login', { body: { code } })).status, 401);
  assert.equal((await call('POST', '/api/register', { body: { nick: 'Hugo' } })).status, 201, 'el apodo vuelve a estar libre');
});

test('límites y validación: demasiados registros, cuerpo grande, JSON roto, rutas', async () => {
  const { call } = await setup();
  const ip = 'misma-ip';
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/api/register', { body: { nick: 'Usuario' + i }, ip })).status, 201);
  assert.equal((await call('POST', '/api/register', { body: { nick: 'Usuario9' }, ip })).status, 429);
  assert.equal((await call('POST', '/api/register', { body: { nick: 'Usuario9' }, ip: 'otra', now: T0 })).status, 201, 'otra IP no se ve afectada');
  assert.equal((await call('POST', '/api/register', { body: { nick: 'Usuario8' }, ip, now: T0 + 2 * 3600000 })).status, 201, 'se libera al pasar la hora');
  assert.equal((await call('POST', '/api/login', { body: 'x'.repeat(5000) })).status, 413);
  assert.equal((await call('POST', '/api/login', { body: '{roto' })).status, 400);
  assert.equal((await call('POST', '/api/login', { body: '[1]' })).status, 400);
  assert.equal((await call('POST', '/api/sync', { body: { xp: 5 } })).status, 401);
  assert.equal((await call('POST', '/api/sync', { body: { xp: 5 }, code: 'AAAAA-AAAAA-AAAAA-AAAAA' })).status, 401);
  assert.equal((await call('GET', '/api/nada')).status, 404);
  assert.equal((await call('GET', '/api/register')).status, 405);
});

test('las respuestas de la API no se cachean y usan nosniff', async () => {
  await load();
  const { env } = await setup();
  const r = await W.handle(new Request('http://x/api/leaderboard?scope=all'), env, T0);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('content-type'), /application\/json/);
});

test('fuera de /api se sirven los archivos estáticos', async () => {
  const { env } = await setup();
  env.ASSETS = { fetch: async () => new Response('estático') };
  const r = await W.handle(new Request('http://x/v2/'), env, T0);
  assert.equal(await r.text(), 'estático');
});

test('build del sitio: solo lo necesario, con cabeceras y redirección, sin material de terceros', () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const { build } = require('../scripts/build-site.js');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'dgt-dist-'));
  build(out);
  const names = fs.readdirSync(out).sort();
  assert.deepEqual(names, ['_headers', '_redirects', 'motion.js', 'v2']);
  assert.equal(fs.readFileSync(path.join(out, '_redirects'), 'utf8').trim(), '/ /v2/ 302');
  assert.match(fs.readFileSync(path.join(out, '_headers'), 'utf8'), /connect-src 'self'/);
  for (const f of ['v2/index.html', 'v2/cloud.js', 'v2/sw.js', 'v2/signs/R-1.svg', 'v2/questions.js']) assert.ok(fs.existsSync(path.join(out, f)), f);
  fs.rmSync(out, { recursive: true });
  // el Worker y el esquema no se publican como archivos estáticos (están fuera de dist)
  assert.ok(!names.includes('worker'));
  const toml = fs.readFileSync(path.join(__dirname, '../wrangler.toml'), 'utf8');
  assert.match(toml, /main = "worker\/index\.mjs"/);
  assert.match(toml, /run_worker_first = \["\/api\/\*"\]/);
});
