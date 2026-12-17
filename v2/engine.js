const $ = (id) => document.getElementById(id);
const L = DgtLearning;
const TOPIC_LEN = 30; // preguntas por sesión de entrenamiento por tema
const SIGN_LEN = 20; // preguntas por sesión del test de señales
const hasSigns = typeof DgtSigns !== "undefined";
const hasCloud = typeof DgtCloud !== "undefined";
// Imagen de una pregunta: señal del catálogo ("sign:R-1") o escena ilustrada.
function pic(q) {
  if (hasSigns && q.illustration && q.illustration.startsWith("sign:")) {
    const box = document.createElement("span");
    box.className = "signpic";
    box.innerHTML = DgtSigns.svg(q.illustration.slice(5));
    return box;
  }
  return DgtVisual.questionImage(q.illustration);
}
let state;
try {
  state = L.migrate(JSON.parse(localStorage.getItem("dgt-v2")));
} catch {
  state = L.migrate(null);
}
let list = [],
  perms = [], // orden de las opciones mostradas para cada pregunta (índices originales)
  results = [], // resultado y reacción de cada respuesta (solo prácticas, no simulacro)
  retries = {},
  index = 0,
  answers = [],
  mode = "",
  hard = false,
  run = 0,
  failRun = 0, // fallos seguidos en la sesión
  hinted = [], // opción descartada por la pista en cada pregunta
  hintMsg = [],
  shownKey = "",
  shownAt = 0,
  sessionXp = 0,
  timer,
  deadline,
  finished = true;
const now = () => L.now();
// Explicaciones del porqué de cada opción incorrecta (v2/explanations.js), indexadas por id de pregunta.
if (typeof explanations !== "undefined") for (const q of bank) q.whyNot = explanations[q.id];

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined && text !== null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function setMascot(prefix, m) {
  const face = $(prefix + "Face");
  face.className = "mascot-face";
  void face.offsetWidth; // reinicia la animación
  face.innerHTML = DgtMascot.svg(m.char, m.mood); // marcado estático propio, sin datos de usuario
  face.className = "mascot-face " + (m.mood === "sad" ? "shake" : m.mood === "cheer" ? "hop" : "");
  $(prefix + "Say").textContent = DgtMascot.NAMES[m.char] + ": " + m.text;
}

function save() {
  try {
    localStorage.setItem("dgt-v2", JSON.stringify(state));
  } catch {}
  if (hasCloud) DgtCloud.scheduleSync(state, L); // ranking: se sincroniza en segundo plano si hay cuenta
  $("stats").textContent =
    state.correct +
    " aciertos de " +
    state.total +
    " respuestas · " +
    state.missed.length +
    " preguntas pendientes de repaso";
  document.body.classList.toggle("dark", state.dark);
  if (document.body.setAttribute) document.body.setAttribute("data-accent", state.accent || "");
  const topics = $("topicStats");
  topics.replaceChildren();
  for (const [name, stat] of Object.entries(state.topics).sort((a, b) =>
    a[0].localeCompare(b[0], "es"),
  )) {
    if (!stat.total) continue;
    topics.append(
      el(
        "li",
        name +
          ": " +
          stat.correct +
          "/" +
          stat.total +
          " aciertos (" +
          Math.round((100 * stat.correct) / stat.total) +
          " %)",
      ),
    );
  }
  renderProfile();
  renderInsights();
}

function renderProfile() {
  const t = now();
  const lv = L.levelInfo(state.xp);
  $("pLevel").textContent = "Nivel " + lv.level + " · " + L.rankName(lv.level);
  $("xpBar").style.width = Math.round((100 * lv.into) / lv.need) + "%";
  $("pXp").textContent = lv.into + " / " + lv.need + " XP para el nivel " + (lv.level + 1) + " · " + L.available(state) + " XP gastables en pistas";
  const sk = L.streakStatus(state, t);
  const hour = new Date(t).getHours();
  $("greet").textContent = (hour < 6 || hour >= 20 ? "¡Buenas noches!" : hour < 13 ? "¡Buenos días!" : "¡Buenas tardes!") + (state.total ? " Sigamos" : " Empecemos");
  $("pStreak").textContent =
    "🔥 " + sk.days + (sk.days === 1 ? " día" : " días") + (sk.freezes ? " · 🛡️ " + sk.freezes : "");
  const lg = L.league(state, t);
  $("pLeague").textContent =
    "Liga " +
    lg.tier +
    " · " +
    lg.xp +
    " XP esta semana" +
    (lg.next ? " · faltan " + (lg.next.at - lg.xp) + " para " + lg.next.name : " · ¡liga máxima!") +
    " · mejor semana: " +
    lg.best +
    " XP";
  renderDaily();
  const pv = L.lessonPreview(bank, state, t);
  $("lessonInfo").textContent = pv.due + " para repasar · " + pv.fresh + " nuevas · 10 preguntas";
  const plan = L.examPlan(bank, state, t);
  $("examDate").value = state.examDate;
  $("examCount").textContent = !plan
    ? "Pon la fecha de tu examen y te marcaré el ritmo."
    : plan.days < 0
      ? "Esa fecha ya pasó. Elige otra o bórrala."
      : plan.days === 0
        ? "¡Es hoy! Mucha suerte."
        : "Faltan " +
          plan.days +
          (plan.days === 1 ? " día" : " días") +
          (plan.left ? " · " + plan.left + " preguntas por dominar: unas " + plan.perDay + " al día" : " · ¡has dominado todo el banco!");
  renderTopics();
  const unlocked = L.isUnlocked(state, "hard");
  $("examHard").disabled = !unlocked;
  $("examHard").textContent = unlocked ? "Simulacro difícil" : "🔒 Simulacro difícil (nivel 2)";
  setMascot(
    "home",
    DgtMascot.suggestion({
      answered: state.total,
      due: pv.due,
      weak: L.weakTopic(bank, state),
      streak: sk.days,
      daysAway: L.daysSince(state, t),
      examDays: plan ? plan.days : null,
      perDay: plan ? plan.perDay : 0,
      doneToday: sk.doneToday,
    }),
  );
}

// ---- Ranking en la nube (opcional): cuenta sin correo, ranking semanal, global y de racha ----
let rankScope = "week";
const SCOPES = [
  ["week", "Esta semana", "XP ganada esta semana. Se reinicia cada lunes."],
  ["all", "Global", "XP ganada desde que te uniste (la que ya tenías antes no cuenta)."],
  ["streak", "Racha", "Días seguidos con actividad."],
];
const rankMsg = (text) => {
  $("rankMsg").textContent = text || "";
};
function rankProblem(r) {
  if (r.offline) return "Sin conexión. El ranking necesita internet; lo demás funciona igual.";
  if (r.unavailable) return "El ranking no está disponible en esta instalación.";
  return r.message || "No se ha podido completar la operación.";
}
function showRankPanel(which) {
  $("rankGuest").hidden = which !== "guest";
  $("rankCodeBox").hidden = which !== "code";
  $("rankMain").hidden = which !== "main";
}
async function refreshRanking() {
  if (!hasCloud) return;
  rankMsg("");
  const acc = DgtCloud.account();
  if (!acc) {
    showRankPanel("guest");
    return;
  }
  showRankPanel("main");
  $("rankHello").textContent = "Hola, " + acc.nick + ".";
  const s = await DgtCloud.sync(state, L);
  if (s.invalid) {
    rankMsg("Tu cuenta ya no existe en el servidor. Cierra la sesión y crea otra si quieres.");
  } else if (!s.ok && !s.busy && !s.noAccount) {
    rankMsg(rankProblem(s));
  } else if (s.capped) {
    rankMsg("Hoy has llegado al máximo de XP que cuenta para el ranking. ¡Mañana más!");
  }
  await renderBoard();
}
async function renderBoard() {
  const chips = $("rankScopes");
  chips.replaceChildren();
  for (const [key, label] of SCOPES) {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = label;
    b.setAttribute("aria-pressed", String(rankScope === key));
    b.onclick = () => {
      rankScope = key;
      renderBoard();
    };
    chips.append(b);
  }
  $("rankInfo").textContent = SCOPES.find((x) => x[0] === rankScope)[2];
  const r = await DgtCloud.leaderboard(rankScope);
  const list = $("rankList");
  list.replaceChildren();
  if (!r.ok) {
    $("rankMe").textContent = "";
    if (!$("rankMsg").textContent) rankMsg(rankProblem(r));
    return;
  }
  const unitOf = (v) => (rankScope === "streak" ? (v === 1 ? " día" : " días") : " XP");
  const mine = DgtCloud.account();
  for (const e of r.entries) {
    const li = document.createElement("li");
    if (mine && e.nick === mine.nick) li.className = "me";
    const pos = document.createElement("span");
    pos.className = "pos";
    pos.textContent = ["🥇", "🥈", "🥉"][e.rank - 1] || String(e.rank);
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.textContent = e.nick;
    const lv = document.createElement("small");
    lv.textContent = "Nivel " + e.level;
    nm.append(lv);
    const val = document.createElement("strong");
    val.textContent = e.value + unitOf(e.value);
    li.append(pos, nm, val);
    list.append(li);
  }
  if (!r.entries.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Todavía no hay nadie en este ranking. ¡Sé el primero!";
    list.append(li);
  }
  $("rankMe").textContent = r.me
    ? r.me.rank
      ? "Tu posición: " + r.me.rank + "º · " + r.me.value + unitOf(r.me.value)
      : rankScope === "streak"
        ? "Aún no tienes racha: practica hoy para entrar."
        : "Aún no puntúas aquí: gana XP para entrar en el ranking."
    : "";
}
async function createRankAccount() {
  const btn = $("rankCreate");
  btn.disabled = true;
  rankMsg("Creando tu perfil…");
  const r = await DgtCloud.register($("rankNick").value);
  btn.disabled = false;
  if (!r.ok) return rankMsg(rankProblem(r));
  rankMsg("");
  $("rankCodeText").textContent = r.code;
  showRankPanel("code");
  DgtCloud.sync(state, L); // fija tu punto de partida: lo que ya tenías no puntúa, lo nuevo sí
}
async function loginRank() {
  rankMsg("Entrando…");
  const r = await DgtCloud.login($("rankCodeIn").value);
  if (!r.ok) return rankMsg(rankProblem(r));
  $("rankCodeIn").value = "";
  refreshRanking();
}
async function copyRankCode() {
  const code = $("rankCodeText").textContent;
  try {
    await navigator.clipboard.writeText(code);
    rankMsg("Código copiado. Guárdalo en un lugar seguro.");
  } catch {
    rankMsg("No se pudo copiar. Selecciona el código y cópialo a mano.");
  }
}
// Meta diaria: anillo de progreso y tamaño de la meta (suave / normal / intenso).
function renderDaily() {
  const p = L.dailyProgress(state, now());
  $("dailyRing").style.setProperty("--p", p.pct);
  $("dailyRing").setAttribute("aria-label", p.count + " de " + p.goal + " actividades hoy");
  $("dailyNum").textContent = p.count + "/" + p.goal;
  $("dailyText").textContent = p.done
    ? "¡Meta cumplida! +" + L.XP.goal + " XP. Todo lo que hagas ahora es extra."
    : "Faltan " + (p.goal - p.count) + " actividades: preguntas o escenas visuales. Al terminar, +" + L.XP.goal + " XP.";
  const box = $("dailyGoals");
  box.replaceChildren();
  const names = { 5: "Suave", 10: "Normal", 20: "Intenso" };
  for (const n of L.GOAL_SIZES) {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = names[n] + " · " + n;
    b.setAttribute("aria-pressed", String(state.dailyGoal === n));
    b.onclick = () => {
      L.setDailyGoal(state, n);
      save();
      renderProfile();
    };
    box.append(b);
  }
}
// Entrenamiento por temas: una tarjeta por tema con tu progreso; el más flojo aparece marcado.
function renderTopics() {
  const box = $("topicGrid");
  box.replaceChildren();
  const weak = L.weakTopic(bank, state);
  for (const m of L.mastery(bank, state)) {
    const b = document.createElement("button");
    b.className = "topicbtn";
    const isWeak = m.topic === weak;
    b.innerHTML =
      "<strong>" + m.topic + (isWeak ? " ⭐" : "") + "</strong><small>" + m.learned + "/" + m.total + " aprendidas</small>" +
      '<span class="bar"><i style="width:' + Math.round((100 * m.learned) / m.total) + '%"></i></span>';
    b.setAttribute(
      "aria-label",
      "Entrenar " + m.topic + ": " + m.learned + " de " + m.total + " aprendidas" + (isWeak ? ", tu tema más flojo" : ""),
    );
    b.onclick = () => start("practice", { topic: m.topic });
    box.append(b);
  }
}
// Catálogo de señales: filtros por grupo, búsqueda y ficha con el significado.
let signGroup = "";
function renderSigns() {
  if (!hasSigns) return;
  const chips = $("signGroups");
  chips.replaceChildren();
  for (const [key, label] of [["", "Todas"], ...DgtSigns.groups.map((g) => [g[0], g[1]])]) {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = label;
    b.setAttribute("aria-pressed", String(signGroup === key));
    b.onclick = () => {
      signGroup = key;
      renderSigns();
    };
    chips.append(b);
  }
  const q = ($("signSearch").value || "").trim().toLowerCase();
  const grid = $("signGrid");
  grid.replaceChildren();
  for (const s of DgtSigns.list) {
    if (signGroup && s.group !== signGroup) continue;
    if (q && !(s.code + " " + s.name).toLowerCase().includes(q)) continue;
    const b = document.createElement("button");
    b.className = "signbtn";
    b.innerHTML = DgtSigns.svg(s.code) + "<small>" + s.code + "</small>";
    b.setAttribute("aria-label", s.code + ": " + s.name);
    b.onclick = () => showSign(s.code);
    grid.append(b);
  }
  $("signCount").textContent = grid.children.length + " señales";
}
// ---- juego: emparejar señales con su nombre ----
let match = null;
function startMatch() {
  if (!hasSigns) return;
  const r = DgtSigns.matchRound(Math.random, {
    n: L.matchSize(state),
    group: signGroup,
    mixed: L.matchMixed(state),
    weight: (code) => L.matchWeight(state, code),
  });
  if (r.signs.length < 3) {
    $("status").textContent = "Elige un grupo con al menos 3 señales distintas.";
    return;
  }
  match = { round: r, sel: null, done: new Set(), errors: 0, perCode: {}, recorded: false };
  $("matchBox").hidden = false;
  $("matchAgain").hidden = true;
  renderMatch();
  if ($("matchBox").scrollIntoView) $("matchBox").scrollIntoView({ block: "nearest" });
}
function renderMatch() {
  const m = match;
  if (!m) return;
  const left = $("matchSigns");
  const right = $("matchNames");
  left.replaceChildren();
  right.replaceChildren();
  for (const s of m.round.signs) {
    const b = document.createElement("button");
    b.innerHTML = DgtSigns.svg(s.code, "Señal " + s.code);
    b.setAttribute("aria-label", "Señal " + s.code);
    b.className = m.done.has(s.name) ? "done" : m.sel === s.name ? "sel" : "";
    b.disabled = m.done.has(s.name);
    b.onclick = () => {
      m.sel = s.name;
      renderMatch();
    };
    left.append(b);
  }
  for (const name of m.round.names) {
    const b = document.createElement("button");
    b.textContent = name;
    b.className = m.done.has(name) ? "done" : "";
    b.disabled = m.done.has(name);
    b.onclick = () => pickMatchName(name, b);
    right.append(b);
  }
  const total = m.round.signs.length;
  if (m.done.size === total && !m.recorded) {
    m.recorded = true;
    m.result = L.matchRecord(state, { codes: m.round.signs.map((s) => s.code), errors: m.perCode });
    save();
  }
  const lv = m.result && m.result.change ? (m.result.change > 0 ? " ¡Subes a nivel " : " Bajas a nivel ") + m.result.level + " de 3." : "";
  $("matchInfo").textContent = m.done.size === total
    ? (m.errors === 0 ? "¡Perfecto! Todas a la primera." : "Completado con " + m.errors + (m.errors === 1 ? " fallo." : " fallos.")) + lv
    : "Nivel " + state.match.level + "/3 · " + (m.sel ? "ahora toca su nombre. " : "toca una señal y luego su nombre. ") + m.done.size + "/" + total;
  $("matchAgain").hidden = m.done.size !== total;
}
function pickMatchName(name, btn) {
  const m = match;
  if (!m || m.done.size === m.round.signs.length) return;
  if (!m.sel) {
    $("matchInfo").textContent = "Primero toca una señal.";
    return;
  }
  if (m.sel === name) {
    m.done.add(name);
    m.sel = null;
    renderMatch();
  } else {
    m.errors++;
    const wrongSign = m.round.signs.find((s) => s.name === m.sel);
    m.perCode[wrongSign.code] = (m.perCode[wrongSign.code] || 0) + 1;
    btn.className = "bad";
    $("matchInfo").textContent = "Esa no es. Fallos: " + m.errors;
    setTimeout(() => renderMatch(), 700);
  }
}
function showSign(code) {
  const s = DgtSigns.byCode(code);
  const box = $("signDetail");
  box.hidden = !s;
  if (!s) return;
  box.innerHTML =
    '<div class="signbig">' + DgtSigns.svg(s.code) + "</div><div><strong>" + s.code + " · " + s.name + "</strong>" +
    "<small>" + DgtSigns.groupName(s.group) + " · " + DgtSigns.refOf(s) + "</small><p>" + s.meaning + "</p>" +
    (s.credit ? '<small class="credit">' + DgtSigns.creditText(s) + "</small>" : "") + "</div>";
  if (box.scrollIntoView) box.scrollIntoView({ block: "nearest" });
}
function renderInsights() {
  const t = now();
  const box = $("insights");
  box.replaceChildren();
  const section = (title, ...nodes) => {
    const s = el("section");
    s.append(el("h3", title), ...nodes);
    box.append(s);
  };
  const barRow = (label, pct) => {
    const row = el("div", null, "mrow");
    const bar = el("div", null, "bar");
    const fill = el("i");
    fill.style.width = pct + "%";
    bar.append(fill);
    row.append(el("small", label), bar);
    return row;
  };
  section(
    "Dominio por tema",
    ...L.mastery(bank, state).map((m) =>
      barRow(
        m.topic + ": " + m.learned + " aprendidas · " + m.seen + " vistas de " + m.total,
        Math.round((100 * m.learned) / m.total),
      ),
    ),
    el("small", "Una pregunta cuenta como aprendida con 3 aciertos seguidos en al menos 2 días distintos."),
  );
  const rd = L.readiness(bank, state);
  section(
    "¿Estás listo para el examen?",
    el(
      "p",
      rd.enough
        ? rd.label +
            " (orientativo: ~" +
            Math.round(rd.prob * 100) +
            " % de aprobar un simulacro con tu nivel actual)."
        : "Aún no hay datos suficientes: responde al menos 100 preguntas y ve la mitad del banco (" +
            state.total +
            " respondidas, " +
            rd.seen +
            " preguntas vistas).",
    ),
  );
  const days = L.recentDays(state, t);
  const chart = el("div", null, "days");
  for (const d of days) {
    const col = el("div", null, "daycol");
    const b = el("i");
    b.style.height = Math.min(100, d.total * 10) + "%";
    b.setAttribute("title", d.day + ": " + d.ok + "/" + d.total);
    col.append(b, el("small", d.day.slice(8)));
    chart.append(col);
  }
  section("Últimos 7 días", chart);
  const failed = L.topFailed(bank, state);
  section(
    "Tus preguntas más falladas",
    failed.length
      ? (() => {
          const ol = el("ol");
          for (const f of failed) ol.append(el("li", f.q.question + " — " + f.fails + " de " + f.total + " fallos"));
          return ol;
        })()
      : el("p", "Todavía no hay fallos registrados."),
  );
  const conf = L.topConfusions(bank, state);
  section(
    "Confusiones frecuentes",
    conf.length
      ? (() => {
          const ul = el("ul");
          for (const c of conf)
            ul.append(el("li", "«" + c.q.question + "» — sueles elegir «" + c.option + "» (" + c.count + " veces)"));
          return ul;
        })()
      : el("p", "Aquí aparecerán las opciones incorrectas que eliges repetidamente."),
  );
  const chips = el("div", null, "chips");
  for (const b of L.BADGES) chips.append(el("span", b.label, "chip" + (state.badges.includes(b.id) ? "" : " off")));
  section("Insignias", chips);
  const perks = el("div", null, "chips");
  const lvl = L.levelInfo(state.xp).level;
  const pick = (id, label) => {
    const b = el("button", label, state.accent === id ? "chip on" : "chip");
    b.onclick = () => {
      state.accent = id;
      save();
    };
    perks.append(b);
  };
  pick("", "Azul (predeterminado)");
  for (const u of L.UNLOCKS) {
    if (u.id === "hard") continue;
    if (lvl >= u.level) pick(u.id, u.label);
    else perks.append(el("span", "🔒 " + u.label + " · nivel " + u.level, "chip off"));
  }
  section(
    "Ventajas",
    el("p", "Nivel 2: simulacro difícil. Cada nivel que subes te da un escudo de racha (máximo 2)."),
    perks,
  );
}
save();
$("theme").onclick = () => {
  state.dark = !state.dark;
  save();
};
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Orden de práctica libre: prioriza preguntas falladas y poco vistas.
function adaptiveOrder(pool) {
  return shuffle(pool)
    .map((q) => {
      const stat = state.questionStats[q.id] || { total: 0, correct: 0 };
      return {
        q,
        score:
          (stat.total - stat.correct + 1) / (stat.total + 2) +
          1 / Math.sqrt(stat.total + 1) +
          Math.random() * 0.15,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.q);
}
const newPerm = (q) => shuffle(q.options.map((_, i) => i));
function start(m, opts = {}) {
  if (!finished && !confirm("¿Abandonar la sesión actual?")) return;
  const t = now();
  const isHard = m === "exam" && !!opts.hard;
  if (isHard && !L.isUnlocked(state, "hard")) {
    $("status").textContent = "El simulacro difícil se desbloquea en el nivel 2.";
    return;
  }
  let pool = opts.signs
    ? DgtSigns.questions(opts.group)
    : m === "review"
      ? bank.filter((q) => state.missed.includes(q.id))
      : m === "exam" || m === "lesson"
        ? bank
        : bank.filter((q) => !opts.topic || q.topic === opts.topic);
  if (m === "exam" && pool.length < 30) {
    $("status").textContent =
      "Simulacro pendiente: hacen falta 30 preguntas distintas. Actualmente hay " + pool.length + ".";
    return;
  }
  if (!pool.length) {
    $("status").textContent = "No hay preguntas disponibles.";
    return;
  }
  clearInterval(timer);
  $("examReview").hidden = true;
  mode = m;
  hard = isHard;
  if (m === "lesson") list = L.buildLesson(bank, state, t, 10);
  else if (isHard) list = L.hardOrder(bank, state).slice(0, 30);
  else
    list = (m === "practice" ? adaptiveOrder(pool) : shuffle(pool)).slice(
      0,
      m === "exam" ? 30 : opts.topic ? TOPIC_LEN : opts.signs ? SIGN_LEN : pool.length,
    );
  perms = list.map(newPerm);
  results = [];
  retries = {};
  run = 0;
  failRun = 0;
  hinted = [];
  hintMsg = [];
  shownKey = "";
  sessionXp = 0;
  index = 0;
  answers = [];
  finished = false;
  $("status").textContent = "";
  $("quiz").hidden = false;
  $("study").hidden = true; // en móvil el cuestionario ocupa la pantalla
  if (typeof window !== "undefined") window.scrollTo(0, 0);
  deadline = Date.now() + 1800000;
  if (m === "exam")
    timer = setInterval(() => {
      if (Date.now() >= deadline) finish();
      else progress();
    }, 250);
  render();
}
// El panel de estudio solo se muestra si la pestaña activa es "Estudiar".
function syncStudy() {
  const active = document.querySelector && document.querySelector("nav button.active");
  if (active) $("study").hidden = active.dataset.tab !== "study";
}
function progress() {
  let s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  $("progress").textContent =
    index +
    1 +
    " / " +
    list.length +
    (list[index] && list[index]._retry ? " · repaso" : "") +
    (mode === "exam" ? " · " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : "");
}
// Una pregunta fallada vuelve a salir unas posiciones después (máximo 2 veces por sesión).
function scheduleRetry(q) {
  const n = retries[q.id] || 0;
  if (n >= 2) return false;
  retries[q.id] = n + 1;
  const at = Math.min(list.length, index + 5);
  list.splice(at, 0, { ...q, _retry: true });
  perms.splice(at, 0, newPerm(q));
  return true;
}
function answer(j) {
  const q = list[index];
  if (finished || (mode !== "exam" && answers[index] !== undefined)) return;
  answers[index] = j;
  if (mode !== "exam") {
    const stat = () => state.questionStats[q.id];
    const elapsed = now() - shownAt;
    const res = L.recordAnswer(state, q, j, {
      mode,
      retry: !!q._retry,
      hinted: hinted[index] !== undefined,
      now: now(),
    });
    const repeated = !res.ok && !q._retry && stat() && (stat().wrong[j] || 0) >= 2;
    if (!q._retry) {
      run = res.ok ? run + 1 : 0;
      failRun = res.ok ? 0 : failRun + 1;
    }
    const again = !res.ok && scheduleRetry(q);
    sessionXp += res.xp;
    results[index] = {
      res,
      again,
      m: res.goal ? DgtMascot.pick("goalDone") : DgtMascot.reaction({
        ok: res.ok,
        retry: !!q._retry,
        run,
        recovered: res.recovered,
        repeated,
        levelUp: res.levelUp,
        hinted: !!res.hinted,
        failRun,
        questionFails: stat() ? stat().total - stat().correct : 0,
        fast: !res.ok && !q._retry && elapsed < 2000,
        elapsed,
      }),
    };
    save();
  }
  render(true);
}
// Pista: descarta una opción incorrecta a cambio de XP. El acierto con pista vale la mitad y no sube de caja.
function useHint() {
  const q = list[index];
  if (finished || mode === "exam" || q._retry || answers[index] !== undefined) return;
  if (hinted[index] !== undefined) return;
  if (!L.spendHint(state)) {
    hintMsg[index] = DgtMascot.pick("hintNone");
    render();
    return;
  }
  const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correct);
  hinted[index] = wrong[Math.floor(Math.random() * wrong.length)];
  hintMsg[index] = DgtMascot.pick("hint");
  save();
  render();
  // Turbo vive debajo de las opciones: la pista "está ahí abajo".
  if ($("quizMascot").scrollIntoView) $("quizMascot").scrollIntoView({ block: "nearest" });
}
function render(revealing = false) {
  progress();
  const q = list[index];
  $("question").textContent = q.question;
  const image = pic(q);
  const imageSlot = $("questionImage");
  imageSlot.replaceChildren(...(image ? [image] : []));
  imageSlot.hidden = !image;
  $("options").replaceChildren();
  $("feedback").textContent = "";
  $("prev").disabled = index === 0;
  $("next").disabled = mode !== "exam" && answers[index] === undefined;
  const key = index + ":" + q.id + ":" + (q._retry ? 1 : 0);
  if (answers[index] === undefined && key !== shownKey) {
    shownKey = key;
    shownAt = now(); // para detectar respuestas apresuradas
  }
  perms[index].forEach((j) => {
    let b = document.createElement("button");
    b.textContent = q.options[j];
    let chosen = answers[index] === j;
    b.setAttribute("aria-pressed", String(chosen));
    if (chosen) {
      b.classList.add("chosen");
      if (mode !== "exam") b.classList.add(j === q.correct ? "correct" : "incorrect");
    }
    b.disabled = mode !== "exam" && answers[index] !== undefined;
    if (hinted[index] === j) {
      b.disabled = true;
      b.classList.add("discarded");
      b.setAttribute("aria-label", q.options[j] + " (descartada por la pista)");
    }
    b.onclick = () => answer(j);
    $("options").append(b);
  });
  const done = mode !== "exam" && answers[index] !== undefined;
  const hintBtn = $("hint");
  const canHint = mode !== "exam" && !q._retry && !done;
  hintBtn.hidden = !canHint;
  hintBtn.disabled = hinted[index] !== undefined || L.available(state) < L.HINT_COST;
  hintBtn.textContent =
    hinted[index] !== undefined
      ? "Pista usada"
      : L.available(state) < L.HINT_COST
        ? "Pista (necesitas " + L.HINT_COST + " XP)"
        : "Pista (−" + L.HINT_COST + " XP)";
  const showHintMascot = !done && hintMsg[index];
  $("quizMascot").hidden = !((done && results[index]) || showHintMascot);
  if (showHintMascot) setMascot("quiz", hintMsg[index]);
  if (done) {
    const r = results[index];
    const ok = answers[index] === q.correct;
    $("feedback").textContent =
      (ok ? "Correcto. " : "Incorrecto. ") +
      (!ok && q.whyNot && q.whyNot[answers[index]] ? q.whyNot[answers[index]] + " " : "") +
      q.why +
      " · " +
      q.reference +
      (r && r.res.xp ? " · +" + r.res.xp + " XP" : "") +
      (r && r.res.levelUp ? " · ¡Nivel " + r.res.levelUp + "!" : "") +
      (r && r.res.goal ? " · ¡Meta diaria cumplida! +" + L.XP.goal + " XP" : "") +
      (r && r.again ? " · Volverá a salir en unos minutos." : "");
    if (r) setMascot("quiz", r.m);
    if (revealing && $("next").scrollIntoView) $("next").scrollIntoView({ block: "nearest" });
  }
}
function finish() {
  if (finished) return;
  finished = true;
  clearInterval(timer);
  const t = now();
  let correct = 0;
  let answered = 0;
  let examXp = 0;
  let levelUp = null;
  let goalHit = false;
  if (mode === "exam") {
    list.forEach((q, i) => {
      const r = L.recordAnswer(state, q, answers[i], { mode: "exam", now: t });
      if (r.ok) correct++;
      examXp += r.xp;
      levelUp = r.levelUp || levelUp;
      goalHit = goalHit || r.goal;
    });
    answered = list.length;
  } else {
    list.forEach((q, i) => {
      if (q._retry || answers[i] === undefined) return;
      answered++;
      if (answers[i] === q.correct) correct++;
    });
  }
  const passed = mode === "exam" && list.length - correct <= 3;
  const bonus = L.completeSession(
    state,
    { mode, hard, passed, completed: mode === "exam" || list.every((q, i) => answers[i] !== undefined) },
    { now: t },
  );
  levelUp = bonus.levelUp || levelUp;
  const gained = sessionXp + examXp + bonus.xp;
  const extra = mode === "lesson" ? "lessonDone" : "sessionEnd";
  let m;
  if (mode === "exam") m = DgtMascot.pick(passed ? "examPass" : "examFail", { correct, total: list.length });
  else if (goalHit) m = DgtMascot.pick("goalDone");
  else if (levelUp) m = DgtMascot.pick("levelUp", { level: levelUp });
  else m = DgtMascot.pick(extra);
  save();
  $("quiz").hidden = true;
  syncStudy();
  const review = $("examReview");
  review.replaceChildren();
  if (mode === "exam") {
    const title = document.createElement("h2");
    title.textContent = "Corrección del examen";
    review.append(title);
    list.forEach((q, i) => {
      const item = document.createElement("p");
      item.textContent =
        (answers[i] === q.correct ? "✓ " : "✕ ") +
        (i + 1) +
        ". " +
        q.question +
        " — Tu respuesta: " +
        (q.options[answers[i]] || "Sin responder") +
        " — Correcta: " +
        q.options[q.correct] +
        ". " +
        q.why +
        " · " +
        q.reference +
        (answers[i] !== undefined && answers[i] !== q.correct && q.whyNot && q.whyNot[answers[i]]
          ? " Por qué no: " + q.whyNot[answers[i]]
          : "");
      review.append(item);
      const image = pic(q);
      if (image) review.append(image);
    });
    review.hidden = false;
  }
  $("status").textContent =
    (mode === "exam"
      ? (list.length - correct <= 3 ? "Apto" : "No apto") + " · " + correct + "/" + list.length + " aciertos"
      : correct + "/" + answered + " aciertos") +
    (gained ? " · +" + gained + " XP" : "") +
    (levelUp ? " · ¡Nivel " + levelUp + "!" : "") +
    (goalHit ? " · ¡Meta diaria cumplida!" : "") +
    (bonus.badges.length ? " · Insignia: " + bonus.badges.join(", ") : "");
  setMascot("home", m);
}
$("practice").onclick = () => start("practice");
$("review").onclick = () => start("review");
$("exam").onclick = () => start("exam");
$("examHard").onclick = () => start("exam", { hard: true });
$("lesson").onclick = () => start("lesson");
$("hint").onclick = useHint;
if (hasCloud) {
  $("rankCreate").onclick = createRankAccount;
  // Con llaves: un "&&" devolvería false y el navegador cancelaría cada tecla que no sea Enter (no se podría escribir).
  $("rankNick").onkeydown = (e) => {
    if (e.key === "Enter") createRankAccount();
  };
  // El límite de 16 se aplica aquí y no con maxlength: en teclados Android con texto en composición maxlength dejaba el campo "pegado" al borrar.
  $("rankNick").onchange = () => { const n = $("rankNick"); if (n.value.length > 16) n.value = n.value.slice(0, 16); };
  $("rankLogin").onclick = loginRank;
  $("rankCodeIn").onkeydown = (e) => {
    if (e.key === "Enter") loginRank();
  };
  $("rankCopy").onclick = copyRankCode;
  $("rankCodeOk").onclick = () => {
    $("rankCodeText").textContent = "";
    refreshRanking();
  };
  $("rankRefresh").onclick = refreshRanking;
  $("rankShowCode").onclick = () => {
    const acc = DgtCloud.account();
    if (!acc) return;
    $("rankCodeText").textContent = acc.code;
    showRankPanel("code");
  };
  $("rankLogout").onclick = () => {
    if (!confirm("¿Cerrar sesión? Tu progreso se queda en este dispositivo. Necesitarás tu código para volver a entrar.")) return;
    DgtCloud.logout();
    rankMsg("Sesión cerrada.");
    showRankPanel("guest");
  };
  $("rankDelete").onclick = async () => {
    if (!confirm("¿Borrar tu cuenta del ranking? Se eliminan tu apodo y tus puntos del servidor. Tu progreso en este dispositivo no se borra.")) return;
    const r = await DgtCloud.remove();
    if (!r.ok) return rankMsg(rankProblem(r));
    showRankPanel("guest");
    rankMsg("Cuenta borrada del servidor.");
  };
  if (typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") DgtCloud.flush();
    });
  }
}
if (typeof DgtVisual !== "undefined" && DgtVisual.onAnswer) {
  // Aprendizaje visual: XP por escena (una vez al día) y cuenta para la meta diaria.
  DgtVisual.onAnswer((id, ok) => {
    const r = L.recordVisual(state, id, ok, { now: now() });
    save();
    const text = r.repeat
      ? " · Ya la respondiste hoy: vuelve mañana para sumar de nuevo."
      : (r.xp ? " · +" + r.xp + " XP" : "") +
        (r.goal ? " · ¡Meta diaria cumplida! +" + L.XP.goal + " XP" : "") +
        (r.levelUp ? " · ¡Nivel " + r.levelUp + "!" : "") +
        (r.badges.length ? " · Insignia: " + r.badges.join(", ") : "");
    renderProfile();
    if (r.goal) setMascot("home", DgtMascot.pick("goalDone"));
    else if (r.levelUp) setMascot("home", DgtMascot.pick("levelUp", { level: r.levelUp }));
    return text;
  });
}
if (hasSigns) {
  $("signQuiz").onclick = () => start("practice", { signs: true, group: signGroup });
  $("signSearch").oninput = renderSigns;
  $("matchStart").onclick = startMatch;
  $("matchAgain").onclick = startMatch;
  renderSigns();
} else $("signsBox").hidden = true;
$("examDate").onchange = () => {
  if (L.setExamDate(state, $("examDate").value)) {
    save();
    renderProfile();
  } else $("examDate").value = state.examDate;
};
$("finish").onclick = finish;
$("next").onclick = () => {
  if (mode !== "exam" && answers[index] === undefined) return;
  if (index === list.length - 1) finish();
  else {
    index++;
    render();
  }
};
$("prev").onclick = () => {
  if (index > 0) {
    index--;
    render();
  }
};
if (typeof window !== "undefined") DgtMascot.start(); // gestos aleatorios de los personajes
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
