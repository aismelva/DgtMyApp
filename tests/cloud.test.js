const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createD1 } = require('../scripts/d1-sqlite.js');
const L = require('../v2/learning.js');
const C = require('../v2/cloud.js');

// "Internet" falso: las peticiones del cliente llegan al Worker real con una D1 local
async function net() {
  const W = await import('../worker/index.mjs');
  const env = { DB: createD1() };
  let n = 0, t = Date.UTC(2026, 5, 10, 10);
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, ...init });
    const req = new Request('http://x' + url, { ...init, headers: { ...init.headers, 'cf-connecting-ip': 'ip' + ++n } });
    return W.handle(req, env, t);
  };
  return { env, fetchFn, calls, tick: (ms) => { t += ms; } };
}
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m }; };
const timers = () => { const q = []; return { q, setTimeout: (f, ms) => (q.push({ f, ms }), q.length), clearTimeout: (id) => { q[id - 1] = null; }, run: () => { const x = q.filter(Boolean); q.length = 0; x.forEach((i) => i.f()); } }; };

test('formato del código: con o sin guiones, minúsculas y espacios', () => {
  assert.equal(C.formatCode('abcde fghjk-mnpqr stuvw'), 'ABCDE-FGHJK-MNPQR-STUVW');
  assert.equal(C.cleanCode('ab-cd'), 'ABCD');
  assert.equal(C.formatCode(null), '');
});

test('registro → sincronizar → ranking → entrar desde otro dispositivo → borrar', async () => {
  const { fetchFn } = await net();
  const a = C.make({ fetch: fetchFn, storage: mem() });
  assert.equal(a.account(), null);
  const bad = await a.register('x');
  assert.equal(bad.ok, false);
  assert.match(bad.message, /entre 3 y 16/);
  assert.equal(a.account(), null, 'un registro fallido no deja cuenta');

  const r = await a.register('  Laura  ');
  assert.equal(r.ok, true);
  assert.equal(r.nick, 'Laura');
  assert.match(r.code, /^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/);
  assert.equal(a.account().code, r.code, 'la cuenta queda guardada en el dispositivo');
  assert.equal((await a.register('laura')).error, 'apodo_ocupado');

  const state = L.migrate({ xp: 120 });
  let s = await a.sync(state, L);
  assert.equal(s.ok, true);
  assert.equal(s.accepted, 0, 'la XP previa no puntúa');
  state.xp = 220;
  s = await a.sync(state, L);
  assert.deepEqual([s.accepted, s.weekXp, s.streak], [100, 100, 1]);

  const b = await a.leaderboard('week');
  assert.equal(b.ok, true);
  assert.deepEqual(b.entries.map((e) => [e.nick, e.value]), [['Laura', 100]]);
  assert.deepEqual(b.me, { nick: 'Laura', value: 100, rank: 1 });

  // otro dispositivo: entra con el código tal como se lo apuntaron
  const other = C.make({ fetch: fetchFn, storage: mem() });
  assert.equal((await other.login('codigo-malo')).ok, false);
  const li = await other.login(r.code.toLowerCase().replace(/-/g, ' '));
  assert.equal(li.ok, true);
  assert.equal(li.profile.nick, 'Laura');
  assert.equal(other.account().code, r.code);

  other.logout();
  assert.equal(other.account(), null);
  assert.equal((await a.remove()).ok, true);
  assert.equal(a.account(), null);
  assert.equal((await other.login(r.code)).ok, false, 'la cuenta ya no existe');
});

test('sin red o sin API en el alojamiento: no rompe y lo indica', async () => {
  const offline = C.make({ fetch: async () => { throw new TypeError('network'); }, storage: mem() });
  assert.deepEqual(await offline.register('Pablo'), { ok: false, offline: true });
  assert.equal((await offline.leaderboard('week')).offline, true);
  const stat = C.make({ fetch: async () => new Response('<html>404</html>', { status: 404 }), storage: mem() });
  assert.equal((await stat.register('Pablo')).unavailable, true);
  assert.equal((await stat.sync(L.migrate({}), L)).noAccount, true);
});

test('cuenta borrada en el servidor: la sincronización avisa de sesión no válida', async () => {
  const { fetchFn } = await net();
  const st = mem();
  const a = C.make({ fetch: fetchFn, storage: st });
  await a.register('Olga');
  const other = C.make({ fetch: fetchFn, storage: mem() });
  await other.login(a.account().code);
  await other.remove();
  const r = await a.sync(L.migrate({ xp: 10 }), L);
  assert.equal(r.ok, false);
  assert.equal(r.invalid, true);
  assert.ok(a.account(), 'no se borra sola: decide la persona');
});

test('scheduleSync agrupa cambios y flush envía lo pendiente al salir', async () => {
  const { fetchFn, calls } = await net();
  const tm = timers();
  const c = C.make({ fetch: fetchFn, storage: mem(), setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout });
  const state = L.migrate({ xp: 0 });
  c.scheduleSync(state, L); // sin cuenta: nada
  assert.equal(tm.q.length, 0);
  await c.register('Quique');
  const before = calls.length;
  state.xp = 10; c.scheduleSync(state, L);
  state.xp = 30; c.scheduleSync(state, L);
  state.xp = 50; c.scheduleSync(state, L);
  assert.equal(tm.q.length, 1, 'un solo temporizador para varios guardados');
  assert.ok(tm.q[0].ms >= C.SYNC_DELAY);
  tm.run();
  await new Promise((r) => setTimeout(r, 30));
  const syncs = calls.slice(before).filter((x) => x.url === '/api/sync');
  assert.equal(syncs.length, 1);
  assert.equal(JSON.parse(syncs[0].body).xp, 50, 'envía el último estado');
  // flush
  state.xp = 80; c.scheduleSync(state, L);
  const r = await c.flush();
  assert.equal(r.ok, true);
  assert.equal(calls.at(-1).keepalive, true);
  assert.equal(await c.flush(), null, 'nada pendiente');
});

test('si se pide sincronizar con otra en curso, se encola y se envía el estado más reciente', async () => {
  const { fetchFn, calls } = await net();
  const c = C.make({ fetch: fetchFn, storage: mem() });
  await c.register('Sara');
  const state = L.migrate({ xp: 5 });
  const first = c.sync(state, L);
  state.xp = 25;
  const second = await c.sync(state, L);
  assert.equal(second.busy, true);
  await first;
  await new Promise((r) => setTimeout(r, 30));
  const xps = calls.filter((x) => x.url === '/api/sync').map((x) => JSON.parse(x.body).xp);
  assert.deepEqual(xps, [5, 25]);
});

test('regresión: setTimeout se llama suelto (como exige el navegador) al programar y cancelar', async () => {
  const { fetchFn } = await net();
  const strictTimers = {
    q: [],
    // simula el navegador: lanza si se invoca como método de otro objeto
    setTimeout: function (fn) { 'use strict'; if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation'); strictTimers.q.push(fn); return strictTimers.q.length; },
    clearTimeout: function () { 'use strict'; if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation'); },
  };
  const c = C.make({ fetch: fetchFn, storage: mem(), setTimeout: strictTimers.setTimeout, clearTimeout: strictTimers.clearTimeout });
  await c.register('Nuria');
  const state = L.migrate({ xp: 10 });
  assert.doesNotThrow(() => c.scheduleSync(state, L));
  assert.doesNotThrow(() => c.scheduleSync(state, L));
  await assert.doesNotReject(() => c.flush());
  assert.doesNotThrow(() => c.logout());
});
