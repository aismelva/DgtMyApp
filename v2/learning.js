// Lógica de aprendizaje: repetición espaciada (cajas), registro de fallos, XP, niveles,
// rachas y liga semanal. No toca el DOM: se prueba en Node y se usa desde engine.js.
const DgtLearning = (() => {
  "use strict";
  const DAY = 86400000;
  const INTERVALS = [0, 1, 3, 7, 21]; // días hasta el próximo repaso según la caja (0-4)
  const MAX_LOG = 500;
  const VERSION = 3;
  const FREEZE_MAX = 2;
  const HINT_COST = 5; // XP gastable por pista
  const XP = { correct: 10, recovered: 5, lesson: 15, exam: 20, examPass: 30, hardPass: 15, visual: 8, goal: 20 };
  const GOAL_SIZES = [5, 10, 20]; // actividades al día: suave, normal, intenso
  const DEFAULT_GOAL = 10;
  const RANKS = [
    [1, "Aspirante"],
    [3, "Alumno"],
    [5, "Conductor en prácticas"],
    [8, "Conductor"],
    [12, "Conductor experto"],
    [16, "Maestro de la vía"],
  ];
  const TIERS = [
    ["Bronce", 0],
    ["Plata", 100],
    ["Oro", 250],
    ["Platino", 500],
    ["Diamante", 900],
  ];
  const UNLOCKS = [
    { id: "hard", level: 2, label: "Simulacro difícil" },
    { id: "green", level: 3, label: "Color verde" },
    { id: "orange", level: 5, label: "Color naranja" },
    { id: "violet", level: 7, label: "Color violeta" },
  ];
  const BADGES = [
    { id: "primer-paso", label: "Primer paso", test: (s) => s.total >= 1 },
    { id: "racha-3", label: "Racha de 3 días", test: (s) => s.streak.best >= 3 },
    { id: "racha-7", label: "Racha de 7 días", test: (s) => s.streak.best >= 7 },
    { id: "aprendidas-25", label: "25 preguntas aprendidas", test: (s) => learnedCount(s) >= 25 },
    { id: "aprendidas-100", label: "100 preguntas aprendidas", test: (s) => learnedCount(s) >= 100 },
    { id: "simulacro-apto", label: "Simulacro aprobado", test: (s) => s.examsPassed >= 1 },
    { id: "nivel-5", label: "Nivel 5", test: (s) => levelInfo(s.xp).level >= 5 },
    { id: "ojo-aguila", label: "10 escenas visuales acertadas", test: (s) => visualCount(s) >= 10 },
    { id: "meta-3", label: "Meta diaria 3 días", test: (s) => s.goalDays >= 3 },
  ];
  const api = { now: () => Date.now() };
  const visualCount = (s) => Object.values(s.visual || {}).filter((v) => v.ok).length;

  const pad = (n) => String(n).padStart(2, "0");
  const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
  const dayKey = (t) => {
    const d = new Date(t);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };
  const dayNum = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    return Math.round(Date.UTC(y, m - 1, d) / DAY);
  };
  const weekKey = (t) => {
    const d = new Date(t);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lunes
    return dayKey(d.getTime());
  };
  const rnd = () => Math.random();
  function shuffle(a, r = rnd) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- estado ----------
  function fixStat(st, now) {
    st.total = num(st.total);
    st.correct = Math.min(num(st.correct), st.total);
    st.box = Math.max(0, Math.min(4, Math.trunc(num(st.box, st.total && st.correct === st.total ? 1 : 0))));
    st.due = num(st.due, now);
    st.streak = num(st.streak);
    st.days = Array.isArray(st.days) ? st.days.filter((d) => typeof d === "string").slice(-5) : [];
    st.wrong = st.wrong && typeof st.wrong === "object" ? st.wrong : {};
    st.lastSeen = num(st.lastSeen);
    st.lastWrong = num(st.lastWrong);
    st.pendingFix = !!st.pendingFix;
    st.xpDay = typeof st.xpDay === "string" ? st.xpDay : "";
    return st;
  }
  const MATCH_SIZES = [4, 6, 8];
  function migrate(raw, now = api.now()) {
    const s = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    s.total = num(s.total);
    s.correct = num(s.correct);
    s.missed = Array.isArray(s.missed) ? s.missed : [];
    s.dark = !!s.dark;
    s.topics = s.topics && typeof s.topics === "object" ? s.topics : {};
    s.questionStats = s.questionStats && typeof s.questionStats === "object" ? s.questionStats : {};
    for (const id of Object.keys(s.questionStats)) {
      s.questionStats[id] = fixStat(s.questionStats[id] || {}, now);
    }
    s.xp = num(s.xp);
    const st = s.streak && typeof s.streak === "object" ? s.streak : {};
    s.streak = {
      days: num(st.days),
      last: typeof st.last === "string" ? st.last : "",
      freezes: Math.max(0, Math.min(FREEZE_MAX, num(st.freezes))),
      best: num(st.best),
    };
    const w = s.weekly && typeof s.weekly === "object" ? s.weekly : {};
    s.weekly = { key: typeof w.key === "string" ? w.key : "", xp: num(w.xp) };
    s.bestWeek = num(s.bestWeek);
    s.log = Array.isArray(s.log) ? s.log.slice(-MAX_LOG) : [];
    s.badges = Array.isArray(s.badges) ? s.badges : [];
    s.accent = typeof s.accent === "string" ? s.accent : "";
    s.examsPassed = num(s.examsPassed);
    s.spent = num(s.spent); // XP gastada en pistas (el nivel usa la XP ganada total)
    s.hints = num(s.hints);
    s.examDate = typeof s.examDate === "string" && validDay(s.examDate) ? s.examDate : "";
    const mt = s.match && typeof s.match === "object" ? s.match : {};
    s.match = { level: Math.max(1, Math.min(MATCH_SIZES.length, num(mt.level) || 1)), stats: {} };
    for (const [code, v] of Object.entries(mt.stats && typeof mt.stats === "object" ? mt.stats : {})) {
      if (v && typeof v === "object") s.match.stats[code] = { ok: num(v.ok), bad: num(v.bad) };
    }
    s.dailyGoal = GOAL_SIZES.includes(s.dailyGoal) ? s.dailyGoal : DEFAULT_GOAL;
    const dl = s.daily && typeof s.daily === "object" ? s.daily : {};
    s.daily = { day: typeof dl.day === "string" ? dl.day : "", count: num(dl.count), claimed: !!dl.claimed };
    s.goalDays = num(s.goalDays); // días en los que se ha cumplido la meta
    const vz = s.visual && typeof s.visual === "object" && !Array.isArray(s.visual) ? s.visual : {};
    s.visual = {};
    for (const [k, v] of Object.entries(vz)) if (v && typeof v === "object") s.visual[k] = { ok: v.ok ? 1 : 0, day: typeof v.day === "string" ? v.day : "", xpDay: typeof v.xpDay === "string" ? v.xpDay : "" };
    s.version = VERSION;
    return s;
  }
  function stat(s, id, now = api.now()) {
    return s.questionStats[id] || (s.questionStats[id] = fixStat({}, now));
  }
  const learned = (st) => !!st && st.streak >= 3 && st.days.length >= 2;
  const learnedCount = (s) => Object.values(s.questionStats).filter(learned).length;

  // ---------- niveles, liga y racha ----------
  const threshold = (n) => 25 * n * (n - 1);
  function levelInfo(xp) {
    let level = 1;
    while (xp >= threshold(level + 1)) level++;
    return { level, into: xp - threshold(level), need: threshold(level + 1) - threshold(level) };
  }
  function rankName(level) {
    let name = RANKS[0][1];
    for (const [min, n] of RANKS) if (level >= min) name = n;
    return name;
  }
  function addXp(s, amount, now, res) {
    if (!amount) return;
    const wk = weekKey(now);
    if (s.weekly.key !== wk) {
      s.bestWeek = Math.max(s.bestWeek, s.weekly.xp);
      s.weekly = { key: wk, xp: 0 };
    }
    const before = levelInfo(s.xp).level;
    s.xp += amount;
    s.weekly.xp += amount;
    res.xp += amount;
    const after = levelInfo(s.xp).level;
    if (after > before) {
      s.streak.freezes = Math.min(FREEZE_MAX, s.streak.freezes + (after - before));
      res.levelUp = after;
    }
  }
  function touchStreak(s, today) {
    const st = s.streak;
    if (st.last === today) return;
    if (!st.last) st.days = 1;
    else {
      const gap = dayNum(today) - dayNum(st.last);
      if (gap < 0) return; // reloj atrasado: no tocar
      if (gap === 1) st.days++;
      else if (gap === 2 && st.freezes > 0) {
        st.freezes--;
        st.days++;
      } else st.days = 1;
    }
    st.last = today;
    st.best = Math.max(st.best, st.days);
  }
  function streakStatus(s, now = api.now()) {
    const st = s.streak;
    const today = dayKey(now);
    if (!st.last) return { days: 0, doneToday: false, freezes: st.freezes };
    const gap = dayNum(today) - dayNum(st.last);
    const alive = gap <= 1 || (gap === 2 && st.freezes > 0);
    return { days: alive ? st.days : 0, doneToday: gap === 0, freezes: st.freezes };
  }
  function league(s, now = api.now()) {
    const current = s.weekly.key === weekKey(now) ? s.weekly.xp : 0;
    let index = 0;
    TIERS.forEach(([, at], i) => {
      if (current >= at) index = i;
    });
    const next = TIERS[index + 1];
    return {
      tier: TIERS[index][0],
      index,
      xp: current,
      next: next ? { name: next[0], at: next[1] } : null,
      best: Math.max(s.bestWeek, current),
    };
  }
  const isUnlocked = (s, id) => {
    const u = UNLOCKS.find((x) => x.id === id);
    return !!u && levelInfo(s.xp).level >= u.level;
  };
  function checkBadges(s) {
    const fresh = [];
    for (const b of BADGES)
      if (!s.badges.includes(b.id) && b.test(s)) {
        s.badges.push(b.id);
        fresh.push(b.label);
      }
    return fresh;
  }

  // ---------- registro de respuestas ----------
  // chosen: índice de la opción original (no el orden mostrado); undefined = sin responder.
  // Fecha del examen: "AAAA-MM-DD" o "" para borrarla.
  function validDay(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
    const [y, m, d] = key.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d));
    return y >= 2000 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  }
  function setExamDate(s, key) {
    if (key === "" || key == null) { s.examDate = ""; return true; }
    if (!validDay(key)) return false;
    s.examDate = key;
    return true;
  }
  // Días hasta el examen (0 = hoy, negativo = ya pasó, null = sin fecha).
  const daysToExam = (s, now = api.now()) => (s.examDate ? dayNum(s.examDate) - dayNum(dayKey(now)) : null);
  // Ritmo necesario: preguntas aún sin dominar entre los días que quedan (hoy incluido).
  function examPlan(bank, s, now = api.now()) {
    const days = daysToExam(s, now);
    if (days === null) return null;
    const left = bank.filter((q) => !learned(s.questionStats[q.id])).length; // solo el banco, no el test de señales
    return { days, left, perDay: days >= 0 && left > 0 ? Math.ceil(left / (days + 1)) : 0 };
  }
  // ---- meta diaria: actividades de hoy (preguntas, escenas visuales) ----
  function dailyState(s, now = api.now()) {
    const today = dayKey(now);
    if (s.daily.day !== today) s.daily = { day: today, count: 0, claimed: false };
    return s.daily;
  }
  function dailyProgress(s, now = api.now()) {
    const d = s.daily.day === dayKey(now) ? s.daily : { count: 0, claimed: false };
    const goal = s.dailyGoal;
    return { count: Math.min(d.count, goal), raw: d.count, goal, done: d.count >= goal, pct: Math.min(100, Math.round((100 * d.count) / goal)), claimed: d.claimed };
  }
  function setDailyGoal(s, n) {
    if (!GOAL_SIZES.includes(n)) return false;
    s.dailyGoal = n;
    return true;
  }
  // suma una actividad; al llegar a la meta (una vez al día) da XP y cuenta un día de meta
  function bumpGoal(s, now, res) {
    const d = dailyState(s, now);
    d.count++;
    if (d.count >= s.dailyGoal && !d.claimed) {
      d.claimed = true;
      s.goalDays++;
      addXp(s, XP.goal, now, res);
      res.goal = true;
    }
  }
  // ---- aprendizaje visual: cada escena da XP y cuenta para la meta una vez al día ----
  function recordVisual(s, id, ok, ctx = {}) {
    const now = ctx.now ?? api.now();
    const today = dayKey(now);
    const res = { ok: !!ok, xp: 0, levelUp: null, badges: [], goal: false, repeat: false };
    touchStreak(s, today);
    const v = s.visual[id] || (s.visual[id] = { ok: 0, day: "", xpDay: "" });
    if (v.day === today) {
      res.repeat = true; // ya respondida hoy: sin más XP ni meta (evita repetir una escena para sumar)
      return res;
    }
    v.day = today;
    if (ok) {
      v.ok = 1;
      if (v.xpDay !== today) {
        v.xpDay = today;
        addXp(s, XP.visual, now, res);
      }
    }
    bumpGoal(s, now, res);
    res.badges = checkBadges(s);
    return res;
  }

  // ---- emparejar señales: nivel adaptativo (tamaño de ronda) y prioridad a las señales falladas ----
  // nivel 1: señales de grupos distintos; desde el 2: del mismo grupo (más confundibles)
  const matchSize = (s) => MATCH_SIZES[s.match.level - 1];
  const matchMixed = (s) => s.match.level === 1;
  function matchWeight(s, code) {
    const v = s.match.stats[code];
    if (!v) return 3; // aún no vista
    return Math.min(8, 1 + 2 * v.bad - Math.min(v.ok, 2) * 0.4 + (v.bad ? 1 : 0));
  }
  // round: { codes: [...], errors: { code: n } } → actualiza estadísticas y nivel
  function matchRecord(s, round) {
    const n = round.codes.length;
    let total = 0;
    for (const code of round.codes) {
      const bad = (round.errors && round.errors[code]) || 0;
      total += bad;
      const v = s.match.stats[code] || (s.match.stats[code] = { ok: 0, bad: 0 });
      if (bad) v.bad += bad;
      else v.ok++;
    }
    const before = s.match.level;
    if (total === 0 && before < MATCH_SIZES.length) s.match.level++;
    else if (total >= Math.ceil(n / 2) && before > 1) s.match.level--;
    return { errors: total, level: s.match.level, change: s.match.level - before };
  }
  const available = (s) => Math.max(0, s.xp - s.spent);
  function spendHint(s) {
    if (available(s) < HINT_COST) return false;
    s.spent += HINT_COST;
    s.hints++;
    return true;
  }
  function daysSince(s, now = api.now()) {
    return s.streak.last ? Math.max(0, dayNum(dayKey(now)) - dayNum(s.streak.last)) : 0;
  }
  // ctx.hinted: acierto con pista = cuenta como acierto, pero sin subir caja ni racha y con medio XP.
  function recordAnswer(s, q, chosen, ctx = {}) {
    const now = ctx.now ?? api.now();
    const today = dayKey(now);
    const ok = chosen === q.correct;
    const res = { ok, xp: 0, levelUp: null, badges: [], recovered: false, goal: false };
    s.log.push({ id: q.id, t: now, m: ctx.mode || "", c: chosen === undefined ? -1 : chosen, ok: ok ? 1 : 0, ...(ctx.retry ? { r: 1 } : {}) });
    if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
    touchStreak(s, today);
    if (ctx.retry) return res; // los repasos dentro de la sesión no cambian cajas ni XP

    s.total++;
    bumpGoal(s, now, res);
    const topic = s.topics[q.topic] || (s.topics[q.topic] = { total: 0, correct: 0 });
    topic.total++;
    const st = stat(s, q.id, now);
    const wasDue = st.total === 0 || st.due <= now;
    st.total++;
    st.lastSeen = now;
    if (ok && ctx.hinted) {
      s.correct++;
      topic.correct++;
      st.correct++;
      res.hinted = true;
      let xp = 0;
      if (st.xpDay !== today) {
        xp = Math.floor(XP.correct / 2);
        st.xpDay = today;
      }
      addXp(s, xp, now, res);
    } else if (ok) {
      s.correct++;
      topic.correct++;
      st.correct++;
      st.streak++;
      if (!st.days.includes(today)) st.days = [...st.days, today].slice(-5);
      if (wasDue) {
        st.box = Math.min(4, st.box + 1);
        st.due = now + INTERVALS[st.box] * DAY;
      }
      let xp = 0;
      if (st.xpDay !== today) {
        xp = XP.correct;
        st.xpDay = today;
      }
      if (st.pendingFix) {
        st.pendingFix = false;
        res.recovered = true;
        xp += XP.recovered;
      }
      addXp(s, xp, now, res);
      if (st.box >= 2) s.missed = s.missed.filter((id) => id !== q.id);
    } else {
      st.box = 0;
      st.streak = 0;
      st.days = [];
      st.due = now;
      st.lastWrong = now;
      st.pendingFix = true;
      const key = chosen === undefined ? "x" : String(chosen);
      st.wrong[key] = (st.wrong[key] || 0) + 1;
      if (!s.missed.includes(q.id)) s.missed.push(q.id);
    }
    res.badges = checkBadges(s);
    return res;
  }
  // info: { mode, hard, completed, passed }
  function completeSession(s, info, ctx = {}) {
    const now = ctx.now ?? api.now();
    const res = { xp: 0, levelUp: null, badges: [] };
    if (info.mode === "lesson" && info.completed) addXp(s, XP.lesson, now, res);
    if (info.mode === "exam") {
      addXp(s, XP.exam, now, res);
      if (info.passed) {
        s.examsPassed++;
        addXp(s, XP.examPass + (info.hard ? XP.hardPass : 0), now, res);
      }
    }
    res.badges = checkBadges(s);
    return res;
  }

  // ---------- selección de preguntas ----------
  function accuracy(st) {
    return st && st.total ? st.correct / st.total : null;
  }
  function weakTopic(bank, s) {
    const acc = {};
    for (const q of bank) {
      const t = s.topics[q.topic];
      if (t && t.total >= 5) acc[q.topic] = t.correct / t.total;
    }
    const names = Object.keys(acc).sort((a, b) => acc[a] - acc[b]);
    return names[0] || null;
  }
  function lessonPreview(bank, s, now = api.now()) {
    let due = 0;
    let fresh = 0;
    for (const q of bank) {
      const st = s.questionStats[q.id];
      if (!st || !st.total) fresh++;
      else if (st.due <= now) due++;
    }
    return { due, fresh };
  }
  function buildLesson(bank, s, now = api.now(), size = 10, r = rnd) {
    const due = [];
    const fresh = [];
    const rest = [];
    for (const q of bank) {
      const st = s.questionStats[q.id];
      if (!st || !st.total) fresh.push(q);
      else if (st.due <= now) due.push(q);
      else rest.push(q);
    }
    due.sort((a, b) => {
      const x = s.questionStats[a.id];
      const y = s.questionStats[b.id];
      return x.box - y.box || x.due - y.due;
    });
    const picked = new Map();
    const take = (arr, n) => {
      for (const q of arr) {
        if (picked.size >= size || n <= 0) break;
        if (!picked.has(q.id)) {
          picked.set(q.id, q);
          n--;
        }
      }
    };
    take(due, Math.ceil(size * 0.6));
    const weak = weakTopic(bank, s);
    const freshOrdered = shuffle(fresh, r).sort((a, b) => (b.topic === weak) - (a.topic === weak));
    take(freshOrdered, size - picked.size);
    take(due, size - picked.size);
    const restOrdered = rest
      .filter((q) => !learned(s.questionStats[q.id]))
      .sort((a, b) => accuracy(s.questionStats[a.id]) - accuracy(s.questionStats[b.id]));
    take(restOrdered, size - picked.size);
    take(shuffle(rest, r), size - picked.size);
    return shuffle([...picked.values()], r);
  }
  function hardOrder(bank, s, r = rnd) {
    const score = (q) => {
      const st = s.questionStats[q.id];
      if (!st || !st.total) return 0.5;
      if (learned(st)) return 1;
      return (st.box / 4) * 0.5 + accuracy(st) * 0.5;
    };
    return shuffle(bank, r)
      .map((q) => ({ q, k: score(q) + r() * 0.05 }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.q);
  }

  // ---------- valoración ----------
  function mastery(bank, s) {
    const out = {};
    for (const q of bank) {
      const m = out[q.topic] || (out[q.topic] = { topic: q.topic, total: 0, seen: 0, learned: 0 });
      const st = s.questionStats[q.id];
      m.total++;
      if (st && st.total) m.seen++;
      if (learned(st)) m.learned++;
    }
    return Object.values(out).sort((a, b) => a.topic.localeCompare(b.topic, "es"));
  }
  function topFailed(bank, s, n = 5) {
    return bank
      .map((q) => ({ q, st: s.questionStats[q.id] }))
      .filter((x) => x.st && x.st.total - x.st.correct > 0)
      .map((x) => ({ q: x.q, fails: x.st.total - x.st.correct, total: x.st.total }))
      .sort((a, b) => b.fails - a.fails || b.fails / b.total - a.fails / a.total)
      .slice(0, n);
  }
  function topConfusions(bank, s, n = 5) {
    const out = [];
    for (const q of bank) {
      const st = s.questionStats[q.id];
      if (!st) continue;
      let best = null;
      for (const [k, c] of Object.entries(st.wrong)) if (k !== "x" && (!best || c > best[1])) best = [Number(k), c];
      if (best && best[1] >= 2 && q.options[best[0]] !== undefined)
        out.push({ q, option: q.options[best[0]], count: best[1] });
    }
    return out.sort((a, b) => b.count - a.count).slice(0, n);
  }
  function recentDays(s, now = api.now(), n = 7) {
    const days = [];
    const map = {};
    for (let i = n - 1; i >= 0; i--) {
      const key = dayKey(now - i * DAY);
      map[key] = { day: key, total: 0, ok: 0 };
      days.push(map[key]);
    }
    for (const e of s.log) {
      const d = map[dayKey(e.t)];
      if (d && !e.r) {
        d.total++;
        d.ok += e.ok;
      }
    }
    return days;
  }
  // Probabilidad orientativa de aprobar (≤3 fallos de 30). Solo con datos suficientes.
  function readiness(bank, s) {
    const seen = bank.filter((q) => s.questionStats[q.id] && s.questionStats[q.id].total).length;
    if (s.total < 100 || seen < bank.length * 0.5) return { enough: false, answered: s.total, seen };
    let sum = 0;
    for (const q of bank) {
      const st = s.questionStats[q.id];
      sum += st && st.total ? (st.correct + 1) / (st.total + 2) : 0.5;
    }
    const p = sum / bank.length;
    let prob = 0;
    for (let k = 0; k <= 3; k++) {
      let c = 1;
      for (let i = 0; i < k; i++) c = (c * (30 - i)) / (i + 1);
      prob += c * Math.pow(1 - p, k) * Math.pow(p, 30 - k);
    }
    return { enough: true, p, prob, label: prob >= 0.8 ? "Probable" : prob >= 0.5 ? "Dudoso" : "Aún no" };
  }

  Object.assign(api, {
    DAY, INTERVALS, XP, UNLOCKS, BADGES, TIERS, HINT_COST,
    dailyProgress, setDailyGoal, recordVisual, GOAL_SIZES, matchSize, matchMixed, matchWeight, matchRecord, available, spendHint, daysSince, validDay, setExamDate, daysToExam, examPlan,
    dayKey, weekKey, migrate, stat, learned, learnedCount,
    levelInfo, rankName, league, streakStatus, isUnlocked,
    recordAnswer, completeSession,
    buildLesson, lessonPreview, hardOrder,
    mastery, topFailed, topConfusions, recentDays, readiness, weakTopic,
  });
  return api;
})();
if (typeof module !== "undefined") module.exports = DgtLearning;
