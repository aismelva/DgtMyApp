// Personajes que reaccionan al progreso: Turbo (coche) celebra y sugiere; Cono (cono de obra) consuela
// tras los fallos. Sin DOM aquí salvo en svg(); pick() es lógica pura y se prueba en Node.
const DgtMascot = (() => {
  "use strict";
  const NAMES = { turbo: "Turbo", cono: "Cono" };
  const MOUTHS = {
    happy: (y) => `<path d="M26 ${y} Q32 ${y + 6} 38 ${y}" fill="none" stroke="#17283d" stroke-width="2.4" stroke-linecap="round"/>`,
    cheer: (y) => `<path d="M25 ${y - 1} Q32 ${y + 11} 39 ${y - 1}Z" fill="#17283d"/>`,
    sad: (y) => `<path d="M26 ${y + 4} Q32 ${y - 2} 38 ${y + 4}" fill="none" stroke="#17283d" stroke-width="2.4" stroke-linecap="round"/>`,
    shy: (y) => `<path d="M28 ${y + 2} Q30 ${y} 32 ${y + 2} T36 ${y + 2}" fill="none" stroke="#17283d" stroke-width="2.2" stroke-linecap="round"/>`,
    wink: (y) => `<path d="M26 ${y} Q32 ${y + 7} 38 ${y}" fill="none" stroke="#17283d" stroke-width="2.4" stroke-linecap="round"/>`,
    think: (y) => `<path d="M27 ${y + 1} H37" fill="none" stroke="#17283d" stroke-width="2.4" stroke-linecap="round"/>`,
  };
  const PUPIL = { happy: [0, 0], cheer: [0, -0.5], sad: [0, 1.5], think: [1.5, -1.5], wink: [0, 0] };
  const EXTRA = {
    cheer: '<path d="M9 8l1.6 3.4 3.6.4-2.7 2.4.8 3.6L9 16l-3.3 1.8.8-3.6L3.8 11.8l3.6-.4z" fill="#f5b83d"/><path d="M55 6l1.2 2.5 2.7.3-2 1.8.6 2.7L55 12l-2.5 1.3.6-2.7-2-1.8 2.7-.3z" fill="#f5b83d"/>',
    sad: '<path d="M22 27c-2 3-2 5 0 5s2-2 0-5z" fill="#7cc4ff"/>',
    shy: '<circle cx="20" cy="30" r="4" fill="#f4a5b0" opacity=".85"/><circle cx="44" cy="30" r="4" fill="#f4a5b0" opacity=".85"/><path d="M50 10c1-3 4-3 5 0" stroke="#7a8da6" stroke-width="1.6" fill="none"/>',
    wink: '<path d="M52 8l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#f5b83d"/>',
    think: '<text x="50" y="12" font-size="14" font-weight="700" fill="#7a8da6" font-family="system-ui">?</text>',
  };
  function eyes(cx1, cx2, cy, r, mood) {
    const [dx, dy] = PUPIL[mood] || PUPIL.happy;
    const closed = (cx) =>
      `<path d="M${cx - r} ${cy} Q${cx} ${cy + r} ${cx + r} ${cy}" fill="none" stroke="#17283d" stroke-width="2.4" stroke-linecap="round"/>`;
    const open = (cx) =>
      `<g class="m-eye"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/><circle class="m-pupil" cx="${cx + dx}" cy="${cy + dy}" r="${r / 2}" fill="#17283d"/></g>`;
    if (mood === "shy") return closed(cx1) + closed(cx2);
    if (mood === "wink") return open(cx1) + closed(cx2);
    return open(cx1) + open(cx2);
  }
  const BODIES = {
    turbo: (mood) =>
      `<rect x="8" y="28" width="48" height="21" rx="8" fill="#2f6fe4"/>` +
      `<path d="M15 28 L21 11 H43 L49 28Z" fill="#5b93f0"/>` +
      eyes(27, 37, 20, 5, mood) +
      `<g class="m-mouth">` + MOUTHS[mood](38) + `</g>` +
      `<circle cx="13" cy="39" r="2.6" fill="#f5d36b"/><circle cx="51" cy="39" r="2.6" fill="#f5d36b"/>` +
      [19, 45]
        .map(
          (x) =>
            `<g class="m-wheel"><circle cx="${x}" cy="50" r="6" fill="#17283d"/><circle cx="${x}" cy="50" r="2.4" fill="#9fb0c6"/><path d="M${x} 45.6V54.4" stroke="#9fb0c6" stroke-width="1.3"/></g>`,
        )
        .join(""),
    cono: (mood) =>
      `<rect x="10" y="53" width="44" height="6" rx="2" fill="#17283d"/>` +
      `<path d="M32 6 L51 54 H13Z" fill="#f08a24"/>` +
      `<path d="M25 24 H39 L41 32 H23Z" fill="#fff"/><path d="M19 42 H45 L47 49 H17Z" fill="#fff" opacity=".0"/>` +
      eyes(27, 37, 24, 4.2, mood) +
      `<g class="m-mouth">` + MOUTHS[mood](34) + `</g>` +
      `<path d="M17 46 H47 L49 54 H15Z" fill="#fff"/>`,
  };
  function svg(char, mood) {
    const body = BODIES[char] || BODIES.turbo;
    const m = MOUTHS[mood] ? mood : "happy";
    const delay = (Math.random() * 4).toFixed(2); // desfasa parpadeos y respiración entre personajes
    return (
      `<svg viewBox="0 0 64 64" class="mood-${m} char-${BODIES[char] ? char : "turbo"}" data-char="${BODIES[char] ? char : "turbo"}" data-mood="${m}" style="--d:-${delay}s" aria-hidden="true" focusable="false">` +
      `<g class="m-body">` + body(m) + `</g>` +
      (EXTRA[m] ? `<g class="m-extra">` + EXTRA[m] + `</g>` : "") +
      `</svg>`
    );
  }

  const L = {
    correct: [
      "¡Bien hecho!",
      "¡Eso es! Vas fino.",
      "Correcto. Sigue así.",
      "¡Exacto!",
    ],
    run3: ["¡3 seguidas! Estás en racha.", "¡Tres de tres! Qué ritmo."],
    run5: ["¡5 seguidas! Imparable.", "¡Cinco aciertos de corrido!"],
    recovered: [
      "¡Esta ya la tienes! La habías fallado antes.",
      "Fallar y corregir: así se aprende de verdad.",
    ],
    wrong: [
      "No pasa nada, así se aprende. Lee la explicación.",
      "Casi. Fíjate en la explicación y volverá a salir enseguida.",
      "Un fallo útil: ahora sabes qué mirar.",
    ],
    wrongRepeat: [
      "Es la segunda vez que eliges esa opción. Fíjate en por qué no es la correcta.",
      "Esta opción te confunde con frecuencia. Lee con calma la explicación.",
    ],
    retryWrong: ["Sigue costando. Tranquilo, volverá a salir otro día para afianzarla."],
    retryRight: ["¡Ahora sí! Repasarla a los pocos minutos ayuda a que se quede."],
    levelUp: ["¡Subes al nivel {level}! Has ganado un escudo de racha."],
    badge: ["Nueva insignia: {badge}."],
    goalDone: ["¡Meta de hoy cumplida! Mañana, a repetir: la constancia es lo que funciona.", "¡Meta diaria conseguida! Ya puedes parar tranquilo o seguir un rato."],
    lessonDone: [
      "¡Lección completada! Volver mañana es lo que más ayuda a recordarlo.",
      "Lección terminada. Las que has fallado volverán a salir pronto.",
    ],
    examPass: ["¡Apto! {correct} aciertos de {total}. Así se hace."],
    examFail: ["No apto esta vez ({correct}/{total}). Repasa los fallos: ya están en tu lista."],
    sessionEnd: ["Buen trabajo. Cada sesión cuenta."],
    welcome: ["¡Hola! Soy Turbo. Empieza por una lección corta: son 10 preguntas."],
    due: ["Tienes {dueTxt} para repasar hoy. ¿Hacemos la lección?"],
    weak: ["Te vendría bien reforzar «{topic}». La lección de hoy lo tendrá en cuenta."],
    streakRisk: ["Hoy aún no has practicado: ¡salva tu racha de {streakTxt}!"],
    streakOk: ["Racha de {streakTxt}. ¡No la sueltes!"],
    idle: ["Diez preguntas al día valen más que cien un solo día."],
    failStreak: [
      "*se tapa la cara* ¡{run} fallos seguidos! Me sonrojo por los dos. Respira, lee despacio y vamos otra vez.",
      "Uf, esto me da vergüenza hasta a mí... ¡pero a todos nos pasa! Una pausa corta y seguimos.",
      "{run} fallos seguidos. Me escondo detrás de mi cono, pero tú ánimo: la siguiente la clavamos.",
    ],
    sameQ: [
      "Esta pregunta ya nos ha ganado {fails} veces. Me escondo un poco... pero hoy la vencemos.",
      "{fails} fallos con esta. Me da hasta apuro mirarla. ¡Lee la explicación y que no se repita!",
    ],
    rapid: [
      "¿Has leído la pregunta? Has respondido en {secs} s. Prueba a leer las tres opciones con calma.",
      "¡Qué prisa! Con {secs} s casi no da tiempo a leer. Respira y mira todas las opciones.",
    ],
    hint: [
      "Psst... he descartado una opción. La respuesta anda por ahí abajo ↓",
      "Te echo una mano: he quitado una opción. La buena sigue ahí abajo, mira bien 😉",
    ],
    hintNone: ["Sin XP no hay pista... ¡gana unos puntos y vuelve!"],
    hintedRight: ["Bien, pero con pista: la repasaremos otro día para que la sepas sin ayuda."],
    examToday: [
      "¡Hoy es el gran día! Respira, lee cada pregunta con calma y confía en lo que has practicado.",
      "Examen hoy: sin nervios. Lee bien, descarta lo imposible y no dejes preguntas sin contestar.",
    ],
    examSoon: [
      "Quedan {examDays} para tu examen. Hoy toca {perDay} preguntas nuevas o repasos para ir sobrados.",
      "Cuenta atrás: {examDays} para el examen. Con {perDay} preguntas al día llegas bien preparado.",
    ],
    comeback: [
      "¡Cuánto tiempo! Llevas {away} días sin practicar y te echaba de menos. Empezamos con una lección corta.",
      "¡Has vuelto! Llevas {away} días sin practicar: lo que no se repasa se olvida, ¡vamos a ello!",
    ],
  };
  const WHO = {
    correct: ["turbo", "happy"], run3: ["turbo", "cheer"], run5: ["turbo", "cheer"], recovered: ["turbo", "cheer"],
    wrong: ["cono", "sad"], wrongRepeat: ["cono", "think"], retryWrong: ["cono", "think"], retryRight: ["turbo", "happy"],
    levelUp: ["turbo", "cheer"], badge: ["turbo", "cheer"], goalDone: ["turbo", "cheer"], lessonDone: ["turbo", "cheer"],
    examPass: ["turbo", "cheer"], examFail: ["cono", "think"], sessionEnd: ["turbo", "happy"],
    welcome: ["turbo", "happy"], due: ["cono", "think"], weak: ["cono", "think"],
    streakRisk: ["cono", "think"], streakOk: ["turbo", "happy"], idle: ["turbo", "happy"],
    failStreak: ["cono", "shy"], sameQ: ["turbo", "shy"], rapid: ["cono", "think"],
    hint: ["turbo", "wink"], hintNone: ["cono", "think"], hintedRight: ["turbo", "happy"], comeback: ["turbo", "happy"], examToday: ["turbo", "cheer"], examSoon: ["cono", "think"],
  };
  const fill = (t, d) => t.replace(/\{(\w+)\}/g, (m, k) => (d[k] !== undefined ? d[k] : m));
  function pick(event, data = {}, r = Math.random) {
    const lines = L[event] || L.idle;
    const [char, mood] = WHO[event] || WHO.idle;
    return { event, char, mood, text: fill(lines[Math.floor(r() * lines.length)], data) };
  }
  // Reacción tras una respuesta. d: {ok, retry, run, recovered, repeated, levelUp, badge}
  function reaction(d, r) {
    if (d.levelUp) return pick("levelUp", { level: d.levelUp }, r);
    if (d.ok) {
      if (d.hinted) return pick("hintedRight", d, r);
      if (d.retry) return pick("retryRight", d, r);
      if (d.recovered) return pick("recovered", d, r);
      if (d.run >= 5 && d.run % 5 === 0) return pick("run5", d, r);
      if (d.run === 3) return pick("run3", d, r);
      return pick("correct", d, r);
    }
    if (d.retry) return pick("retryWrong", d, r);
    if (d.questionFails >= 3) return pick("sameQ", { fails: d.questionFails }, r);
    if (d.failRun >= 3) return pick("failStreak", { run: d.failRun }, r);
    if (d.fast) return pick("rapid", { secs: Math.max(1, Math.round((d.elapsed || 0) / 1000)) }, r);
    return pick(d.repeated ? "wrongRepeat" : "wrong", d, r);
  }
  // Sugerencia en la pantalla de inicio. d: {answered, due, weak, streak, doneToday}
  function suggestion(d, r) {
    d = { ...d, dueTxt: d.due === 1 ? "1 pregunta" : d.due + " preguntas", streakTxt: d.streak === 1 ? "1 día" : d.streak + " días" };
    if (!d.answered) return pick("welcome", d, r);
    if (d.examDays === 0) return pick("examToday", d, r);
    if (d.examDays > 0 && d.examDays <= 14 && d.perDay > 0)
      return pick("examSoon", { ...d, examDays: d.examDays === 1 ? "1 día" : d.examDays + " días" }, r);
    if (d.daysAway >= 3) return pick("comeback", { away: d.daysAway }, r);
    if (d.streak > 0 && !d.doneToday) return pick("streakRisk", d, r);
    if (d.due > 0) return pick("due", d, r);
    if (d.weak) return pick("weak", d, r);
    if (d.streak > 1) return pick("streakOk", d, r);
    return pick("idle", d, r);
  }
  // ---------- gestos aleatorios ----------
  const GESTURES = {
    turbo: ["g-hop", "g-wiggle", "g-flip", "g-look"],
    cono: ["g-hop", "g-wiggle", "g-peek", "g-look"],
  };
  const CALM = ["g-wiggle", "g-look"]; // si está triste o avergonzado no da saltos
  function pickGesture(char, mood, r = Math.random) {
    const pool = mood === "sad" || mood === "shy" ? CALM : GESTURES[char] || GESTURES.turbo;
    return pool[Math.floor(r() * pool.length)];
  }
  function gesture(svg) {
    const g = pickGesture(svg.getAttribute("data-char"), svg.getAttribute("data-mood"));
    svg.classList.add(g);
    setTimeout(() => svg.classList.remove(g), 1300);
  }
  // Cada 2,5-7 s un personaje visible hace un gesto al azar. Respeta "reducir movimiento".
  function start(root) {
    if (typeof document === "undefined") return;
    root = root || document;
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const tick = () => {
      if (!document.hidden) {
        const faces = [...root.querySelectorAll(".mascot-face svg")].filter((s) => s.getClientRects().length);
        if (faces.length) gesture(faces[Math.floor(Math.random() * faces.length)]);
      }
      setTimeout(tick, 2500 + Math.random() * 4500);
    };
    setTimeout(tick, 1800);
  }
  return { NAMES, svg, pick, reaction, suggestion, pickGesture, start };
})();
if (typeof module !== "undefined") module.exports = DgtMascot;
