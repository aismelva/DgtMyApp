// Cliente del ranking en la nube. Registro sin correo: apodo + código secreto que guarda este dispositivo.
// Todo es opcional: si no hay cuenta o no hay conexión, la app funciona igual (solo no hay ranking).
// make(env) permite inyectar fetch/almacenamiento/temporizadores para probarlo en Node.
const DgtCloud = (() => {
  "use strict";
  const KEY = "dgt-cloud";
  const SYNC_DELAY = 20000; // espera tras guardar, para agrupar cambios y no llamar al servidor a cada respuesta
  const MIN_GAP = 15000; // separación mínima entre sincronizaciones

  // Código secreto: se muestra en grupos de 5 (XXXXX-XXXXX-XXXXX-XXXXX) y se acepta con o sin guiones.
  const cleanCode = (text) => String(text || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const formatCode = (text) => (cleanCode(text).match(/.{1,5}/g) || []).join("-");

  function make(env = {}) {
    const doFetch = env.fetch || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    const store = env.storage || (typeof localStorage !== "undefined" ? localStorage : null);
    // Ojo: setTimeout/clearTimeout deben llamarse sueltos; como método de otro objeto el navegador lanza "Illegal invocation".
    const timers = {
      set: (fn, ms) => (env.setTimeout || setTimeout)(fn, ms),
      clear: (id) => (env.clearTimeout || clearTimeout)(id),
    };
    const clock = env.now || Date.now;
    const base = env.base || "";
    let timer = null;
    let pendingState = null;
    let lastSync = 0;
    let busy = false;
    let queued = null; // una sincronización pedida mientras otra estaba en curso

    function account() {
      try {
        const a = JSON.parse(store.getItem(KEY));
        return a && typeof a.nick === "string" && typeof a.code === "string" ? a : null;
      } catch {
        return null;
      }
    }
    function save(a) {
      try {
        if (a) store.setItem(KEY, JSON.stringify(a));
        else store.removeItem(KEY);
      } catch {}
    }

    // ok: respuesta correcta · offline: no hay red · unavailable: este alojamiento no tiene API (p. ej. servidor estático)
    async function call(method, path, body, code, extra = {}) {
      if (!doFetch) return { ok: false, offline: true };
      const headers = { accept: "application/json" };
      if (body !== undefined) headers["content-type"] = "application/json";
      if (code) headers.authorization = "Bearer " + code;
      let res;
      try {
        res = await doFetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), ...extra });
      } catch {
        return { ok: false, offline: true };
      }
      let data = null;
      try {
        data = await res.json();
      } catch {
        return { ok: false, unavailable: true, status: res.status };
      }
      return res.ok ? { ok: true, status: res.status, data } : { ok: false, status: res.status, error: data && data.error, message: (data && data.message) || "Error inesperado." };
    }

    async function register(nick) {
      const r = await call("POST", "/api/register", { nick: String(nick || "").trim() });
      if (!r.ok) return r;
      save({ nick: r.data.nick, code: r.data.code }); // la cuenta se guarda enseguida: no se pierde aunque se cierre la app
      return { ok: true, nick: r.data.nick, code: r.data.code };
    }
    async function login(code) {
      const formatted = formatCode(code);
      const r = await call("POST", "/api/login", { code: formatted });
      if (!r.ok) return r;
      save({ nick: r.data.nick, code: formatted });
      return { ok: true, profile: r.data };
    }
    // Resumen que se envía. El servidor no se fía de él: solo acepta subidas razonables de XP por día.
    const snapshot = (state, L) => ({
      xp: Math.max(0, Math.floor(state.xp || 0)),
      learned: L && L.learnedCount ? L.learnedCount(state) : 0,
      goalDays: Math.max(0, Math.floor(state.goalDays || 0)),
    });
    async function sync(state, L, extra = {}) {
      const a = account();
      if (!a) return { ok: false, noAccount: true };
      if (busy) {
        queued = [state, L, extra];
        return { ok: false, busy: true };
      }
      busy = true;
      try {
        const r = await call("POST", "/api/sync", snapshot(state, L), a.code, extra);
        if (r.ok) lastSync = clock();
        if (r.status === 401) r.invalid = true; // la cuenta ya no existe en el servidor
        return r.ok ? { ok: true, ...r.data } : r;
      } finally {
        busy = false;
        if (queued) {
          const args = queued;
          queued = null;
          sync(...args);
        }
      }
    }
    // Se llama tras cada guardado: agrupa los cambios y sincroniza como mucho cada MIN_GAP.
    function scheduleSync(state, L) {
      if (!account()) return;
      pendingState = { state, L };
      if (timer) return;
      const wait = Math.max(SYNC_DELAY, lastSync + MIN_GAP - clock());
      timer = timers.set(() => {
        timer = null;
        const p = pendingState;
        pendingState = null;
        if (p) sync(p.state, p.L);
      }, wait);
    }
    // Al salir de la app: envía lo pendiente ya, sin esperar.
    function flush() {
      if (timer) {
        timers.clear(timer);
        timer = null;
      }
      const p = pendingState;
      pendingState = null;
      return p && account() ? sync(p.state, p.L, { keepalive: true }) : Promise.resolve(null);
    }
    async function leaderboard(scope) {
      const a = account();
      const r = await call("GET", "/api/leaderboard?scope=" + encodeURIComponent(scope), undefined, a && a.code);
      return r.ok ? { ok: true, ...r.data } : r;
    }
    function logout() {
      save(null);
      pendingState = null;
      if (timer) timers.clear(timer);
      timer = null;
    }
    async function remove() {
      const a = account();
      if (!a) return { ok: true };
      const r = await call("DELETE", "/api/account", undefined, a.code);
      if (r.ok || r.status === 401) logout(); // 401: ya no existía
      return r.ok || r.status === 401 ? { ok: true } : r;
    }
    return { account, register, login, sync, scheduleSync, flush, leaderboard, logout, remove, snapshot };
  }

  const api = { make, cleanCode, formatCode, SYNC_DELAY, MIN_GAP, ...make() };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  return api;
})();
