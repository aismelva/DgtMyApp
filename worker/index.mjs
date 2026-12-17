// API del ranking de DgtMyApp para Cloudflare Workers + D1. Sin dependencias.
// Registro sin correo: la persona elige un apodo y el servidor le entrega un código secreto largo.
// El servidor solo guarda el hash del código. Con ese código se recupera la cuenta en otro dispositivo.
//
// Rutas (mismo origen que la app, no hay CORS):
//   POST   /api/register     { nick }                 -> { nick, code }
//   POST   /api/login        { code }                 -> perfil
//   POST   /api/sync         { xp, streak, ... }      -> { accepted, capped, ... }   (Authorization: Bearer <código>)
//   GET    /api/leaderboard?scope=week|all|streak     -> { entries, me }             (Authorization opcional)
//   DELETE /api/account                               -> { ok }                      (Authorization)

export const DAILY_XP_CAP = 1200; // XP máxima que el servidor acepta por persona y día
export const BASE_XP_CAP = 20000; // tope de la XP previa que se admite solo para mostrar el nivel
const BOARD_SIZE = 50;
const MAX_BODY = 2048;
const MAX_INT = 10_000_000;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0, O, 1, I, L
const CODE_LEN = 20;
const LIMITS = { register: [5, 3600], login: [30, 3600], sync: [240, 3600], board: [240, 3600], account: [20, 3600] };

const BLOCKED = ["mierda", "cabron", "gilipollas", "hitler", "nazi", "violad", "maricon", "zorra", "capullo", "subnormal", "retrasad", "joder"];
const RESERVED = ["admin", "administrador", "moderador", "dgt", "soporte", "oficial", "dgtmyapp", "root", "sistema", "staff"];
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s" };

// ---------- utilidades ----------
const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (t) => {
  const d = new Date(t);
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
};
export const weekStart = (t) => dayKey(t - ((new Date(t).getUTCDay() + 6) % 7) * 86400000); // lunes (UTC)
const prevDay = (t) => dayKey(t - 86400000);
export const levelFromXp = (xp) => {
  let level = 1;
  while (xp >= 25 * (level + 1) * level) level++;
  return level;
};
const int = (v, max = MAX_INT) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);

const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const fail = (status, error, message) => reply(status, { error, message });

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- apodos ----------
export function nickKey(nick) {
  return nick
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[_-]/g, "")
    .replace(/[013457@$]/g, (c) => LEET[c]);
}
export function checkNick(nick) {
  if (typeof nick !== "string") return "El apodo es obligatorio.";
  const len = [...nick].length;
  if (len < 3 || len > 16) return "El apodo debe tener entre 3 y 16 caracteres.";
  if (!/^[\p{L}\p{N}_-]+$/u.test(nick)) return "Solo letras, números, guion y guion bajo (sin espacios).";
  const key = nickKey(nick);
  if (key.length < 3) return "Elige un apodo con más letras o números.";
  if (RESERVED.includes(key)) return "Ese apodo está reservado.";
  if (BLOCKED.some((w) => key.includes(w))) return "Ese apodo no está permitido. Elige otro.";
  return null;
}

// ---------- código secreto ----------
export function newCode() {
  let out = "";
  const buf = new Uint8Array(64);
  while (out.length < CODE_LEN) {
    crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < 248 && out.length < CODE_LEN) out += ALPHABET[b % 31]; // 248 = 31 × 8: sin sesgo
    }
  }
  return out;
}
export const formatCode = (c) => c.match(/.{5}/g).join("-");
export function normCode(text) {
  const c = String(text || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === CODE_LEN && [...c].every((ch) => ALPHABET.includes(ch)) ? c : null;
}
const hashCode = (code) => sha256("dgt1:" + code);

// ---------- límite de peticiones (en D1, por IP con hash que caduca cada día) ----------
async function limited(env, key, [max, secs], now) {
  const win = Math.floor(now / 1000 / secs);
  const exp = (win + 1) * secs * 1000;
  await env.DB.prepare("INSERT INTO rl (k, win, n, exp) VALUES (?, ?, 1, ?) ON CONFLICT (k, win) DO UPDATE SET n = n + 1").bind(key, win, exp).run();
  const row = await env.DB.prepare("SELECT n FROM rl WHERE k = ? AND win = ?").bind(key, win).first();
  return row.n > max;
}
async function ipKey(request, now) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  return (await sha256(ip + "|" + dayKey(now))).slice(0, 20);
}

async function body(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return { error: fail(413, "demasiado_grande", "Petición demasiado grande.") };
  try {
    const data = JSON.parse(text || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? { data } : { error: fail(400, "json", "Cuerpo no válido.") };
  } catch {
    return { error: fail(400, "json", "Cuerpo no válido.") };
  }
}

async function authUser(request, env) {
  const m = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") || "");
  const code = m && normCode(m[1]);
  if (!code) return null;
  return env.DB.prepare("SELECT * FROM users WHERE code_hash = ?").bind(await hashCode(code)).first();
}

async function weekXp(env, id, now) {
  const r = await env.DB.prepare("SELECT COALESCE(SUM(xp), 0) AS v FROM xp_log WHERE user_id = ? AND day >= ?").bind(id, weekStart(now)).first();
  return r.v;
}
const effStreak = (u, now) => (u.last_active >= prevDay(now) ? u.streak : 0);
async function profile(env, u, now) {
  return {
    nick: u.nick,
    level: levelFromXp(u.xp_base + u.xp_total),
    xpTotal: u.xp_total,
    weekXp: await weekXp(env, u.id, now),
    streak: effStreak(u, now),
    bestStreak: u.best_streak,
  };
}

// ---------- rutas ----------
async function register(request, env, now) {
  if (await limited(env, "reg:" + (await ipKey(request, now)), LIMITS.register, now)) return fail(429, "limite", "Demasiados intentos. Prueba más tarde.");
  const { data, error } = await body(request);
  if (error) return error;
  const nick = typeof data.nick === "string" ? data.nick.trim() : data.nick;
  const bad = checkNick(nick);
  if (bad) return fail(400, "apodo", bad);
  const code = newCode();
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    await env.DB.prepare("INSERT INTO users (id, nick, nick_key, code_hash, created, last_seen) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, nick, nickKey(nick), await hashCode(code), now, now)
      .run();
  } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message))) return fail(409, "apodo_ocupado", "Ese apodo ya está en uso (o es demasiado parecido a otro).");
    throw e;
  }
  await env.DB.prepare("DELETE FROM rl WHERE exp < ?").bind(now).run();
  return reply(201, { nick, code: formatCode(code) });
}

async function login(request, env, now) {
  if (await limited(env, "log:" + (await ipKey(request, now)), LIMITS.login, now)) return fail(429, "limite", "Demasiados intentos. Prueba más tarde.");
  const { data, error } = await body(request);
  if (error) return error;
  const code = normCode(data.code);
  const u = code && (await env.DB.prepare("SELECT * FROM users WHERE code_hash = ?").bind(await hashCode(code)).first());
  if (!u) return fail(401, "codigo", "Código no válido.");
  await env.DB.prepare("UPDATE users SET last_seen = ? WHERE id = ?").bind(now, u.id).run();
  return reply(200, await profile(env, u, now));
}

async function sync(request, env, now) {
  const u = await authUser(request, env);
  if (!u) return fail(401, "codigo", "Sesión no válida.");
  if (await limited(env, "syn:" + u.id, LIMITS.sync, now)) return fail(429, "limite", "Demasiadas sincronizaciones.");
  const { data, error } = await body(request);
  if (error) return error;
  const reported = int(data.xp);
  const today = dayKey(now);
  let accepted = 0;
  let capped = false;
  let base = u.xp_base;
  if (u.last_reported === null || u.last_reported === undefined) {
    base = Math.min(reported, BASE_XP_CAP); // la XP previa no puntúa en el ranking: solo sirve para mostrar el nivel
  } else if (reported > u.last_reported) {
    const row = await env.DB.prepare("SELECT xp FROM xp_log WHERE user_id = ? AND day = ?").bind(u.id, today).first();
    const room = Math.max(0, DAILY_XP_CAP - (row ? row.xp : 0));
    const delta = reported - u.last_reported;
    accepted = Math.min(delta, room);
    capped = accepted < delta;
  }
  let { streak, best_streak: best } = u;
  if (accepted > 0 && u.last_active !== today) {
    streak = u.last_active === prevDay(now) ? u.streak + 1 : 1;
    best = Math.max(best, streak);
  }
  const stmts = [
    env.DB.prepare(
      "UPDATE users SET last_seen = ?, xp_base = ?, xp_total = xp_total + ?, last_reported = ?, streak = ?, best_streak = ?, last_active = ?, learned = ?, goal_days = ? WHERE id = ?",
    ).bind(now, base, accepted, reported, streak, best, accepted > 0 ? today : u.last_active, int(data.learned, 5000), int(data.goalDays, 100000), u.id),
  ];
  if (accepted > 0) {
    stmts.push(env.DB.prepare("INSERT INTO xp_log (user_id, day, xp) VALUES (?, ?, ?) ON CONFLICT (user_id, day) DO UPDATE SET xp = xp + excluded.xp").bind(u.id, today, accepted));
  }
  await env.DB.batch(stmts);
  const fresh = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(u.id).first();
  return reply(200, { accepted, capped, ...(await profile(env, fresh, now)) });
}

const SCOPES = {
  week: (now) => ({
    sql: "SELECT u.nick AS nick, u.xp_base + u.xp_total AS xp, SUM(l.xp) AS v, u.created AS created FROM xp_log l JOIN users u ON u.id = l.user_id WHERE l.day >= ? GROUP BY u.id HAVING v > 0 ORDER BY v DESC, u.created ASC, u.nick ASC LIMIT ?",
    args: [weekStart(now), BOARD_SIZE],
  }),
  all: () => ({
    sql: "SELECT nick, xp_base + xp_total AS xp, xp_total AS v, created FROM users WHERE xp_total > 0 ORDER BY xp_total DESC, created ASC, nick ASC LIMIT ?",
    args: [BOARD_SIZE],
  }),
  streak: (now) => ({
    sql: "SELECT nick, xp_base + xp_total AS xp, CASE WHEN last_active >= ? THEN streak ELSE 0 END AS v, created FROM users WHERE last_active >= ? AND streak > 0 ORDER BY v DESC, created ASC, nick ASC LIMIT ?",
    args: [prevDay(now), prevDay(now), BOARD_SIZE],
  }),
};

async function myPlace(env, u, scope, now) {
  let value;
  let ahead;
  if (scope === "week") {
    value = await weekXp(env, u.id, now);
    ahead = await env.DB.prepare("SELECT COUNT(*) AS c FROM (SELECT user_id, SUM(xp) AS v FROM xp_log WHERE day >= ? GROUP BY user_id HAVING v > ?)").bind(weekStart(now), value).first();
  } else if (scope === "all") {
    value = u.xp_total;
    ahead = await env.DB.prepare("SELECT COUNT(*) AS c FROM users WHERE xp_total > ?").bind(value).first();
  } else {
    value = effStreak(u, now);
    ahead = await env.DB.prepare("SELECT COUNT(*) AS c FROM users WHERE last_active >= ? AND streak > ?").bind(prevDay(now), value).first();
  }
  return { value, rank: value > 0 ? ahead.c + 1 : null };
}

async function leaderboard(request, env, now) {
  if (await limited(env, "brd:" + (await ipKey(request, now)), LIMITS.board, now)) return fail(429, "limite", "Demasiadas consultas.");
  const scope = new URL(request.url).searchParams.get("scope") || "week";
  if (!SCOPES[scope]) return fail(400, "ambito", "Ámbito no válido.");
  const q = SCOPES[scope](now);
  const rows = (await env.DB.prepare(q.sql).bind(...q.args).all()).results;
  let rank = 0;
  let prev = null;
  const entries = rows.map((r, i) => {
    if (r.v !== prev) rank = i + 1;
    prev = r.v;
    return { rank, nick: r.nick, value: r.v, level: levelFromXp(r.xp) };
  });
  const u = await authUser(request, env);
  const me = u ? { nick: u.nick, ...(await myPlace(env, u, scope, now)) } : null;
  return reply(200, { scope, entries, me });
}

async function removeAccount(request, env, now) {
  const u = await authUser(request, env);
  if (!u) return fail(401, "codigo", "Sesión no válida.");
  if (await limited(env, "acc:" + u.id, LIMITS.account, now)) return fail(429, "limite", "Demasiadas peticiones.");
  await env.DB.batch([env.DB.prepare("DELETE FROM xp_log WHERE user_id = ?").bind(u.id), env.DB.prepare("DELETE FROM users WHERE id = ?").bind(u.id)]);
  return reply(200, { ok: true });
}

export async function handle(request, env, now = Date.now()) {
  const url = new URL(request.url);
  const { pathname } = url;
  const m = request.method;
  try {
    if (pathname === "/api/register" && m === "POST") return await register(request, env, now);
    if (pathname === "/api/login" && m === "POST") return await login(request, env, now);
    if (pathname === "/api/sync" && m === "POST") return await sync(request, env, now);
    if (pathname === "/api/leaderboard" && m === "GET") return await leaderboard(request, env, now);
    if (pathname === "/api/account" && m === "DELETE") return await removeAccount(request, env, now);
    if (pathname.startsWith("/api/")) return fail(pathname.match(/^\/api\/(register|login|sync|leaderboard|account)$/) ? 405 : 404, "ruta", "Ruta no encontrada.");
  } catch (e) {
    console.error("api", e && e.message);
    return fail(500, "interno", "Error del servidor. Inténtalo de nuevo.");
  }
  return env.ASSETS ? env.ASSETS.fetch(request) : new Response("No encontrado", { status: 404 });
}

export default { fetch: (request, env) => handle(request, env) };
