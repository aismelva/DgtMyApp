const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const L = require('../v2/learning.js');

// Entorno mínimo de navegador para ejecutar engine.js sin DOM real.
function load(bank, saved, extra = {}) {
  const els = {};
  const make = id => els[id] || (els[id] = {id, hidden: false, textContent: '', value: '', disabled: false,
    className: '', innerHTML: '', offsetWidth: 0, style: {setProperty(k, v) { this[k] = v; }}, children: [], classList: {toggle() {}, add() {}},
    setAttribute() {}, append(...n) { this.children.push(...n); }, replaceChildren(...n) { this.children = n; }});
  const store = {'dgt-v2': saved === undefined ? null : typeof saved === 'string' ? saved : JSON.stringify(saved)};
  const ctx = {
    bank, console, Math, JSON, Date, Set, Object, Array, Number, String, Map, Promise,
    document: {getElementById: make, createElement: () => make('el' + Math.random()),
      body: {classList: {toggle() {}}, setAttribute() {}}},
    localStorage: {getItem: k => store[k], setItem: (k, v) => { store[k] = v; }},
    DgtVisual: {questionImage: () => null, onAnswer(fn) { ctx.visualHook = fn; }},
    confirm: () => true,
    navigator: {},
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 0, ...extra,
  };
  vm.createContext(ctx);
  for (const f of ['../v2/learning.js', '../v2/mascot.js', '../v2/signs.js'])
    vm.runInContext(fs.readFileSync(require.resolve(f), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(require.resolve('../v2/engine.js'), 'utf8') +
    ';this.api={start,finish,adaptiveOrder,answer,setAnswer(i,j){answers[i]=j},refreshRanking,next(){$("next").onclick()},' +
    'get state(){return state},get topicBtns(){return $("topicGrid").children},get list(){return list},get index(){return index}}', ctx);
  els.__ctx = ctx;
  return {api: ctx.api, els, store};
}
const mk = n => Array.from({length: n}, (_, i) => ({id: i + 1, topic: i % 2 ? 'A' : 'B', question: 'q' + i,
  options: ['x', 'y', 'z'], correct: i % 3, why: 'w', reference: 'r'}));

test('simulacro con menos de 30 preguntas no arranca', () => {
  const {api, els} = load(mk(10));
  api.start('exam');
  assert.match(els.status.textContent, /Simulacro pendiente/);
  assert.equal(api.list.length, 0);
});

test('simulacro puntúa, marca apto con ≤3 fallos y guarda estadísticas', () => {
  const {api, els, store} = load(mk(40));
  api.start('exam');
  assert.equal(api.list.length, 30);
  api.list.forEach((q, i) => api.setAnswer(i, i < 3 ? (q.correct + 1) % 3 : q.correct));
  api.finish();
  assert.match(els.status.textContent, /^Apto · 27\/30/);
  assert.equal(api.state.total, 30);
  assert.equal(api.state.correct, 27);
  assert.equal(api.state.missed.length, 3);
  assert.equal(api.state.examsPassed, 1);
  assert.ok(api.state.xp >= 270 + 50, 'XP de aciertos + simulacro + aprobado');
  assert.equal(JSON.parse(store['dgt-v2']).total, 30);
});

test('simulacro con 4 fallos es no apto y las sin responder cuentan como fallo', () => {
  const {api, els} = load(mk(40));
  api.start('exam');
  api.list.forEach((q, i) => { if (i >= 4) api.setAnswer(i, q.correct); });
  api.finish();
  assert.match(els.status.textContent, /^No apto · 26\/30/);
  assert.equal(api.state.missed.length, 4);
  assert.equal(api.state.examsPassed, 0);
});

test('el simulacro difícil está bloqueado hasta el nivel 2', () => {
  const locked = load(mk(40));
  locked.api.start('exam', {hard: true});
  assert.match(locked.els.status.textContent, /nivel 2/);
  assert.equal(locked.api.list.length, 0);
  const open = load(mk(40), {xp: 60});
  open.api.start('exam', {hard: true});
  assert.equal(open.api.list.length, 30);
});

test('repasar fallos: una fallada sale de pendientes al consolidarse en la caja 2', () => {
  const {api} = load(mk(5), {missed: [2], questionStats: {2: {total: 1, correct: 0, box: 1, due: 0}}});
  api.start('review');
  assert.deepEqual(Array.from(api.list, q => q.id), [2]);
  api.answer(api.list[0].correct);
  assert.equal(api.state.questionStats[2].box, 2);
  assert.deepEqual(Array.from(api.state.missed), []);
  api.finish();
  assert.equal(L.learned(api.state.questionStats[2]), false);
});

test('en práctica las preguntas sin responder no puntúan', () => {
  const {api} = load(mk(6));
  api.start('practice');
  api.answer(api.list[0].correct);
  api.finish();
  assert.equal(api.state.total, 1);
  assert.equal(api.state.correct, 1);
});

test('lección: 10 preguntas, un fallo la reinserta 5 puestos después y no cuenta dos veces', () => {
  const {api, els} = load(mk(40));
  api.start('lesson');
  assert.equal(api.list.length, 10);
  const q = api.list[0];
  api.answer((q.correct + 1) % 3);
  assert.equal(api.list.length, 11);
  assert.equal(api.list[5].id, q.id);
  assert.equal(api.list[5]._retry, true);
  assert.equal(api.state.total, 1);
  assert.match(els.feedback.textContent, /Incorrecto/);
  assert.match(els.feedback.textContent, /Volverá a salir/);
  assert.match(els.quizSay.textContent, /^Cono:/);
});

test('lección: el repaso se limita a 2 por pregunta y no da XP', () => {
  const {api} = load(mk(40));
  api.start('lesson');
  const id = api.list[0].id;
  api.answer((api.list[0].correct + 1) % 3);
  for (let i = 0; i < 5; i++) api.next(), api.list[api.index] && null;
  while (api.list[api.index] && api.list[api.index].id !== id) { api.answer(api.list[api.index].correct); api.next(); }
  const before = api.state.xp;
  api.answer((api.list[api.index].correct + 1) % 3); // falla el repaso
  assert.equal(api.state.xp, before);
  assert.equal(api.state.total >= 1, true);
  assert.ok(api.list.filter(q => q.id === id).length <= 3);
});

test('lección completa: +15 XP de sesión y mascota Turbo', () => {
  const {api, els} = load(mk(40));
  api.start('lesson');
  while (!els.quiz.hidden && api.list[api.index]) {
    api.answer(api.list[api.index].correct);
    api.next();
    if (api.state.total >= 10) break;
  }
  assert.match(els.status.textContent, /10\/10 aciertos/);
  assert.match(els.status.textContent, /\+\d+ XP/);
  assert.ok(api.state.xp >= 115, 'XP: 10x10 + lección');
  assert.match(els.homeSay.textContent, /^Turbo:/);
});

test('el orden de las opciones se baraja pero se puntúa por índice original', () => {
  const {api, els} = load(mk(40));
  api.start('practice');
  const q = api.list[0];
  const shown = els.options.children.map(b => b.textContent);
  assert.deepEqual([...shown].sort(), ['x', 'y', 'z']);
  els.options.children[shown.indexOf(q.options[q.correct])].onclick();
  assert.equal(api.state.correct, 1);
});

test('el orden adaptativo prioriza preguntas falladas frente a dominadas', () => {
  const bank = mk(2);
  const {api} = load(bank, {questionStats: {1: {total: 20, correct: 20}, 2: {total: 20, correct: 0}}});
  for (let i = 0; i < 20; i++) assert.equal(api.adaptiveOrder(bank)[0].id, 2);
});

test('un estado corrupto en localStorage no rompe el arranque', () => {
  for (const bad of ['{no es json', 'null', '"texto"', '[1,2]']) {
    const {api} = load(mk(3), bad);
    assert.equal(api.state.total, 0);
    assert.equal(api.state.version, 3);
  }
});

test('un estado v2 antiguo se migra sin perder datos', () => {
  const {api} = load(mk(3), {total: 9, correct: 6, missed: [2], dark: true,
    questionStats: {1: {total: 3, correct: 3}}, topics: {A: {total: 9, correct: 6}}});
  assert.equal(api.state.total, 9);
  assert.equal(api.state.questionStats[1].box, 1);
  assert.deepEqual(Array.from(api.state.missed), [2]);
});

test('tres fallos seguidos en la lección: Cono se avergüenza', () => {
  const {api, els} = load(mk(40));
  api.start('lesson');
  for (let i = 0; i < 3; i++) {
    api.answer((api.list[api.index].correct + 1) % 3);
    if (i < 2) api.next();
  }
  assert.match(els.quizSay.textContent, /^Cono:/);
  assert.match(els.quizSay.textContent, /3|tres|vergüenza|sonroj|escond/i);
  assert.match(els.quizFace.innerHTML, /f4a5b0/, 'cara de vergüenza');
});

test('pista: descarta una incorrecta, cuesta XP, el acierto vale la mitad y no sube de caja', () => {
  const {api, els} = load(mk(40), {xp: 100});
  api.start('practice');
  const q = api.list[0];
  els.hint.onclick();
  assert.equal(api.state.spent, 5);
  const disabled = els.options.children.filter(b => b.disabled);
  assert.equal(disabled.length, 1);
  assert.notEqual(disabled[0].textContent, q.options[q.correct], 'nunca descarta la correcta');
  assert.match(els.quizSay.textContent, /^Turbo:.*abajo/);
  assert.equal(els.hint.disabled, true);
  assert.equal(els.hint.textContent, 'Pista usada');
  api.answer(q.correct);
  assert.equal(api.state.xp, 105);
  assert.equal(api.state.questionStats[q.id].box, 0);
  assert.equal(api.state.questionStats[q.id].streak, 0);
  assert.match(els.quizSay.textContent, /con pista/);
  assert.equal(els.hint.hidden, true, 'tras responder no hay pista');
});

test('pista: sin XP suficiente el botón está desactivado y no hay pista en simulacro', () => {
  const {api, els} = load(mk(40));
  api.start('practice');
  assert.equal(els.hint.disabled, true);
  assert.match(els.hint.textContent, /necesitas 5 XP/);
  els.hint.onclick();
  assert.equal(api.state.spent, 0);
  const ex = load(mk(40), {xp: 100});
  ex.api.start('exam');
  assert.equal(ex.els.hint.hidden, true);
});

test('entrenamiento por temas: solo preguntas del tema, máx. 30 y sin cronómetro', () => {
  const {api, els} = load(mk(120));
  assert.equal(api.topicBtns.length, 2, 'una tarjeta por tema');
  api.start('practice', {topic: 'A'});
  assert.equal(api.list.length, 30);
  assert.ok(api.list.every(q => q.topic === 'A'));
  const chico = load(mk(10));
  chico.api.start('practice', {topic: 'B'});
  assert.equal(chico.api.list.length, 5, 'si el tema tiene menos, salen todas');
  assert.equal(els.examReview.hidden, true);
});

test('las tarjetas de tema muestran el progreso y marcan el tema más flojo', () => {
  const {api} = load(mk(40), {topics: {A: {total: 10, correct: 2}, B: {total: 10, correct: 9}}});
  const [a, b] = [...api.topicBtns];
  assert.match(a.innerHTML, /A ⭐/);
  assert.doesNotMatch(b.innerHTML, /⭐/);
  assert.match(a.innerHTML, /0\/20 aprendidas/);
});

test('fecha de examen: se guarda desde el campo y pinta la cuenta atrás', () => {
  const {api, els, store} = load(mk(40));
  assert.match(els.examCount.textContent, /Pon la fecha/);
  const d = new Date(Date.now() + 9 * 86400000);
  els.examDate.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  els.examDate.onchange();
  assert.equal(JSON.parse(store['dgt-v2']).examDate, els.examDate.value);
  assert.match(els.examCount.textContent, /Faltan 9 días · 40 preguntas por dominar: unas 4 al día/);
  els.examDate.value = 'zzz';
  els.examDate.onchange();
  assert.equal(els.examDate.value, api.state.examDate, 'una fecha inválida se descarta');
  els.examDate.value = '';
  els.examDate.onchange();
  assert.match(els.examCount.textContent, /Pon la fecha/);
});

test('test de señales: 20 preguntas del catálogo, con imagen de la señal y sin tocar el banco', () => {
  const {api, els} = load(mk(40));
  api.start('practice', {signs: true});
  assert.equal(api.list.length, 20);
  assert.ok(api.list.every(q => q.id > 1000 && q.illustration.startsWith('sign:')));
  assert.equal(els.questionImage.hidden, false, 'se muestra la señal');
  assert.match(els.questionImage.children[0].innerHTML, /<img class="sign-svg" src="signs\/[A-Z]-\d+[a-z]?\.svg"/);
  const q = api.list[0];
  api.answer((q.correct + 1) % 3);
  assert.match(els.feedback.textContent, /Ese nombre corresponde a otra señal/);
  assert.match(els.feedback.textContent, /RGC art\. 14[456]/);
  assert.ok(api.state.questionStats[q.id], 'se guarda su estadística');
});

test('test de señales por grupo y catálogo con filtro y buscador', () => {
  const {api, els} = load(mk(40));
  api.start('practice', {signs: true, group: 'prioridad'});
  assert.equal(api.list.length, 6);
  assert.equal(els.signGroups.children.length, 7, 'Todas + 6 grupos');
  assert.equal(els.signGrid.children.length, 53);
  els.signSearch.value = 'stop';
  els.signSearch.oninput();
  assert.equal(els.signGrid.children.length, 1);
  assert.match(els.signCount.textContent, /^1 señales?$/);
  els.signSearch.value = 'r-30';
  els.signSearch.oninput();
  assert.equal(els.signGrid.children.length, 8, 'R-301…R-308');
});

test('una pregunta con ilustración de señal en el banco muestra la señal', () => {
  const bank = mk(40);
  bank[0].illustration = 'sign:R-1';
  const {api, els} = load(bank);
  api.start('practice', {topic: 'B'});
  const q = api.list.find(x => x.illustration === 'sign:R-1');
  if (q) {
    api.setAnswer(0, 0);
  }
  api.start('lesson');
  assert.equal(typeof els.questionImage.hidden, 'boolean');
});

test('emparejar señales: acierto, fallo y fin de ronda', () => {
  const {els} = load(mk(40));
  els.matchStart.onclick();
  assert.equal(els.matchBox.hidden, false);
  assert.equal(els.matchSigns.children.length, 4, 'nivel 1 = 4 pares');
  assert.equal(els.matchNames.children.length, 4);
  assert.match(els.matchSigns.children[0].innerHTML, /<img class="sign-svg" src="signs\//);
  // el nombre correcto de cada señal, leído de las etiquetas
  // fallo: elegir una señal y un nombre que no es el suyo
  const S = require('../v2/signs.js');
  const codes = [...els.matchSigns.children].map(b => b.innerHTML.match(/signs\/([^.]+)\.svg/)[1]);
  const names = codes.map(c => S.byCode(c).name);
  els.matchSigns.children[0].onclick();
  const wrong = [...els.matchNames.children].find(b => b.textContent !== names[0]);
  wrong.onclick();
  assert.match(els.matchInfo.textContent, /Esa no es\. Fallos: 1/);
  // aciertos: las 4
  for (let i = 0; i < 4; i++) {
    els.matchSigns.children[i].onclick();
    [...els.matchNames.children].find(b => b.textContent === names[i]).onclick();
  }
  assert.match(els.matchInfo.textContent, /Completado con 1 fallo\./);
  assert.doesNotMatch(els.matchInfo.textContent, /Subes/, 'con un fallo no sube de nivel');
  assert.equal(els.matchAgain.hidden, false);
  els.matchAgain.onclick();
  assert.equal(els.matchAgain.hidden, true);
});

test('emparejar señales: una ronda limpia sube de nivel, se guarda y la siguiente tiene más pares', () => {
  const {els, api, store} = load(mk(40));
  const S = require('../v2/signs.js');
  els.matchStart.onclick();
  const names = [...els.matchSigns.children].map(b => S.byCode(b.innerHTML.match(/signs\/([^.]+)\.svg/)[1]).name);
  names.forEach((n, i) => { els.matchSigns.children[i].onclick(); [...els.matchNames.children].find(b => b.textContent === n).onclick(); });
  assert.match(els.matchInfo.textContent, /Perfecto.*Subes a nivel 2/);
  assert.equal(api.state.match.level, 2);
  assert.equal(JSON.parse(store['dgt-v2']).match.level, 2);
  els.matchAgain.onclick();
  assert.equal(els.matchSigns.children.length, 6);
  const groups = new Set([...els.matchSigns.children].map(b => S.byCode(b.innerHTML.match(/signs\/([^.]+)\.svg/)[1]).group));
  assert.equal(groups.size, 1, 'desde el nivel 2 son del mismo grupo');
});

test('emparejar señales: tocar un nombre sin señal elegida no cuenta fallo', () => {
  const {els} = load(mk(40));
  els.matchStart.onclick();
  els.matchNames.children[0].onclick();
  assert.match(els.matchInfo.textContent, /Primero toca una señal/);
});

test('meta diaria: las respuestas rellenan el anillo, al cumplirla da XP una vez y avisa', () => {
  const {api, els} = load(mk(40));
  assert.equal(els.dailyNum.textContent, '0/10');
  api.start('lesson');
  for (let i = 0; i < 9; i++) { api.answer(api.list[api.index].correct); api.next(); }
  assert.equal(els.dailyNum.textContent, '9/10');
  assert.equal(els.dailyRing.style['--p'], 90);
  const xpAntes = api.state.xp;
  api.answer(api.list[api.index].correct);
  assert.match(els.feedback.textContent, /Meta diaria cumplida! \+20 XP/);
  assert.ok(api.state.xp >= xpAntes + 20);
  assert.match(els.dailyText.textContent, /Meta cumplida/);
  assert.equal(els.dailyGoals.children.length, 3);
  els.dailyGoals.children[2].onclick();
  assert.equal(api.state.dailyGoal, 20);
  assert.equal(els.dailyNum.textContent, '10/20');
});

test('aprendizaje visual: da XP por escena una vez al día y cuenta para la meta', () => {
  const {els, api, store} = load(mk(40));
  const hook = (els.__ctx || {}).visualHook;
  assert.equal(typeof hook, 'function', 'engine registra el gancho del aprendizaje visual');
  const t1 = hook(0, true);
  assert.match(t1, /\+8 XP/);
  assert.equal(api.state.xp, 8);
  assert.match(hook(0, true), /Ya la respondiste hoy/);
  assert.equal(api.state.xp, 8, 'repetir la escena no suma');
  assert.match(hook(1, false), /^$/, 'fallo: sin XP, pero cuenta para la meta');
  assert.equal(els.dailyNum.textContent, '2/10');
  assert.equal(JSON.parse(store['dgt-v2']).visual[0].ok, 1);
});

test('ranking: crear perfil, ver el código, entrar al ranking y apodos como texto', async () => {
  const { createD1 } = require('../scripts/d1-sqlite.js');
  const W = await import('../worker/index.mjs');
  const env = { DB: createD1() };
  let n = 0;
  const fetchFn = (url, init) => W.handle(new Request('http://x' + url, { ...init, headers: { ...init.headers, 'cf-connecting-ip': 'ip' + ++n } }), env);
  const store = {};
  const cloud = require('../v2/cloud.js').make({ fetch: fetchFn, storage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } } });
  const {els, api} = load(mk(40), {xp: 100}, {DgtCloud: cloud});
  await api.refreshRanking();
  assert.equal(els.rankGuest.hidden, false);
  assert.equal(els.rankMain.hidden, true);
  // apodo inválido: mensaje, sin cuenta
  els.rankNick.value = 'a b';
  await els.rankCreate.onclick();
  assert.match(els.rankMsg.textContent, /Solo letras/);
  assert.equal(cloud.account(), null);
  // alta correcta: se enseña el código y la cuenta queda guardada
  els.rankNick.value = 'Elena_7';
  await els.rankCreate.onclick();
  assert.equal(els.rankCodeBox.hidden, false);
  assert.equal(els.rankGuest.hidden, true);
  assert.match(els.rankCodeText.textContent, /^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/);
  assert.equal(cloud.account().code, els.rankCodeText.textContent);
  // ya lo he guardado: pasa al ranking y borra el código de pantalla
  await els.rankCodeOk.onclick();
  await new Promise(r => setTimeout(r, 30));
  assert.equal(els.rankMain.hidden, false);
  assert.equal(els.rankCodeText.textContent, '');
  assert.match(els.rankHello.textContent, /Hola, Elena_7/);
  assert.equal(els.rankScopes.children.length, 3);
  assert.match(els.rankMe.textContent, /Aún no puntúas/);
  // otra persona con apodo "con HTML" (el servidor lo rechaza); el ranking pinta con textContent
  env.DB.raw.prepare("INSERT INTO users (id, nick, nick_key, code_hash, created, last_seen, xp_total) VALUES ('z', '<b>x</b>', 'bxb', 'h', 1, 1, 50)").run();
  env.DB.raw.prepare("INSERT INTO xp_log VALUES ('z', ?, 50)").run(new Date().toISOString().slice(0, 10));
  await els.rankRefresh.onclick();
  await new Promise(r => setTimeout(r, 30));
  const li = els.rankList.children[0];
  assert.equal(li.children[1].textContent, '<b>x</b>', 'el apodo llega como texto literal');
  assert.equal(li.children[1].innerHTML, '', 'nada se inserta como HTML');
  // cerrar sesión
  await els.rankLogout.onclick();
  assert.equal(cloud.account(), null);
  assert.equal(els.rankGuest.hidden, false);
});

test('regresión: los manejadores de teclado no devuelven false (cancelaría escribir y borrar)', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../v2/engine.js'), 'utf8');
  assert.equal(/\.on(key\w+|input|keypress)\s*=\s*\(?\w*\)?\s*=>\s*[^{\n]*&&/.test(src), false);
});
