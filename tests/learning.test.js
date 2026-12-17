const {test} = require('node:test');
const assert = require('node:assert/strict');
const L = require('../v2/learning.js');
const M = require('../v2/mascot.js');

const DAY = L.DAY;
const T0 = new Date(2026, 0, 5, 10).getTime(); // lunes
const mk = n => Array.from({length: n}, (_, i) => ({id: i + 1, topic: i % 2 ? 'A' : 'B', question: 'q' + i,
  options: ['x', 'y', 'z'], correct: 0, why: 'w', reference: 'r'}));
const fresh = () => L.migrate(null, T0);
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('niveles: umbrales 0/50/150/300', () => {
  assert.equal(L.levelInfo(0).level, 1);
  assert.equal(L.levelInfo(49).level, 1);
  assert.equal(L.levelInfo(50).level, 2);
  assert.equal(L.levelInfo(149).level, 2);
  assert.equal(L.levelInfo(150).level, 3);
  assert.deepEqual(L.levelInfo(60), {level: 2, into: 10, need: 100});
});

test('cajas: acierto sube, repetir el mismo día no promociona, fallo vuelve a la caja 0', () => {
  const s = fresh(), q = mk(1)[0];
  L.recordAnswer(s, q, 0, {now: T0});
  assert.equal(s.questionStats[1].box, 1);
  assert.equal(s.questionStats[1].due, T0 + DAY);
  L.recordAnswer(s, q, 0, {now: T0 + 1000});
  assert.equal(s.questionStats[1].box, 1, 'no vencida: no promociona');
  L.recordAnswer(s, q, 0, {now: T0 + DAY});
  assert.equal(s.questionStats[1].box, 2);
  assert.equal(s.questionStats[1].due, T0 + DAY + 3 * DAY);
  L.recordAnswer(s, q, 1, {now: T0 + 5 * DAY});
  const st = s.questionStats[1];
  assert.equal(st.box, 0);
  assert.equal(st.streak, 0);
  assert.equal(st.wrong['1'], 1);
  assert.ok(s.missed.includes(1));
});

test('una fallada sale de "pendientes" al llegar a la caja 2, no antes', () => {
  const s = fresh(), q = mk(1)[0];
  L.recordAnswer(s, q, 1, {now: T0});
  assert.ok(s.missed.includes(1));
  L.recordAnswer(s, q, 0, {now: T0 + 1});
  assert.equal(s.questionStats[1].box, 1);
  assert.ok(s.missed.includes(1));
  L.recordAnswer(s, q, 0, {now: T0 + DAY + 2});
  assert.equal(s.questionStats[1].box, 2);
  assert.ok(!s.missed.includes(1));
});

test('aprendida = 3 aciertos seguidos en al menos 2 días distintos', () => {
  const s = fresh(), q = mk(1)[0];
  for (let i = 0; i < 3; i++) L.recordAnswer(s, q, 0, {now: T0 + i * 1000});
  assert.equal(s.questionStats[1].streak, 3);
  assert.equal(L.learned(s.questionStats[1]), false, 'mismo día no basta');
  L.recordAnswer(s, q, 0, {now: T0 + DAY});
  assert.equal(L.learned(s.questionStats[1]), true);
  L.recordAnswer(s, q, 1, {now: T0 + 2 * DAY});
  assert.equal(L.learned(s.questionStats[1]), false);
});

test('XP: una vez al día por pregunta y bonus al recuperar una fallada', () => {
  const s = fresh(), q = mk(1)[0];
  assert.equal(L.recordAnswer(s, q, 0, {now: T0}).xp, 10);
  assert.equal(L.recordAnswer(s, q, 0, {now: T0 + 5}).xp, 0, 'repetir el mismo día no da XP');
  L.recordAnswer(s, q, 1, {now: T0 + 10});
  const r = L.recordAnswer(s, q, 0, {now: T0 + 20});
  assert.equal(r.recovered, true);
  assert.equal(r.xp, 5, 'ya cobró el XP base hoy: solo el bonus de recuperación');
  assert.equal(s.xp, 15);
});

test('los repasos dentro de la sesión no tocan estadísticas ni XP', () => {
  const s = fresh(), q = mk(1)[0];
  L.recordAnswer(s, q, 1, {now: T0});
  const before = JSON.stringify([s.total, s.correct, s.xp, s.questionStats[1]]);
  const r = L.recordAnswer(s, q, 0, {now: T0 + 1, retry: true});
  assert.equal(r.xp, 0);
  assert.equal(JSON.stringify([s.total, s.correct, s.xp, s.questionStats[1]]), before);
  assert.equal(s.log.at(-1).r, 1);
});

test('racha: días consecutivos suman, un hueco consume escudo, más de uno reinicia', () => {
  const s = fresh(), [q] = mk(1);
  L.recordAnswer(s, q, 0, {now: T0});
  L.recordAnswer(s, q, 0, {now: T0 + DAY});
  assert.equal(s.streak.days, 2);
  s.streak.freezes = 1;
  L.recordAnswer(s, q, 0, {now: T0 + 3 * DAY}); // se saltó un día
  assert.equal(s.streak.days, 3);
  assert.equal(s.streak.freezes, 0);
  L.recordAnswer(s, q, 0, {now: T0 + 6 * DAY}); // se saltó dos y sin escudo
  assert.equal(s.streak.days, 1);
  assert.equal(s.streak.best, 3);
  assert.equal(L.streakStatus(s, T0 + 6 * DAY).days, 1);
  assert.equal(L.streakStatus(s, T0 + 9 * DAY).days, 0, 'racha caducada');
});

test('subir de nivel da un escudo, con máximo 2', () => {
  const s = fresh();
  s.xp = 49;
  const res = L.recordAnswer(s, mk(1)[0], 0, {now: T0});
  assert.equal(res.levelUp, 2);
  assert.equal(s.streak.freezes, 1);
  s.xp = 4000;
  s.streak.freezes = 2;
  L.completeSession(s, {mode: 'exam', passed: true}, {now: T0});
  assert.equal(s.streak.freezes, 2);
});

test('liga semanal: tramos, reinicio el lunes y mejor semana', () => {
  const s = fresh();
  L.completeSession(s, {mode: 'exam', passed: true}, {now: T0});
  const lg = L.league(s, T0);
  assert.equal(lg.xp, 50);
  assert.equal(lg.tier, 'Bronce');
  assert.deepEqual(lg.next, {name: 'Plata', at: 100});
  s.weekly.xp = 260;
  assert.equal(L.league(s, T0).tier, 'Oro');
  const next = T0 + 7 * DAY;
  assert.equal(L.league(s, next).xp, 0);
  L.completeSession(s, {mode: 'lesson', completed: true}, {now: next});
  assert.equal(s.bestWeek, 260);
  assert.equal(L.league(s, next).best, 260);
});

test('simulacro aprobado cuenta, y el difícil da más XP', () => {
  const a = fresh(), b = fresh();
  const ra = L.completeSession(a, {mode: 'exam', passed: true}, {now: T0});
  const rb = L.completeSession(b, {mode: 'exam', passed: true, hard: true}, {now: T0});
  assert.equal(a.examsPassed, 1);
  assert.equal(ra.xp, 50);
  assert.equal(rb.xp, 65);
  assert.ok(a.badges.includes('simulacro-apto'));
});

test('lección: tamaño 10, sin repetidas, prioriza vencidas y mezcla nuevas', () => {
  const bank = mk(40), s = fresh();
  for (const q of bank.slice(0, 5)) {
    const st = L.stat(s, q.id, T0);
    Object.assign(st, {total: 2, correct: 1, box: 1, due: T0 - DAY});
  }
  for (const q of bank.slice(5, 15)) Object.assign(L.stat(s, q.id, T0), {total: 3, correct: 3, box: 2, due: T0 + 3 * DAY});
  const lesson = L.buildLesson(bank, s, T0, 10, seeded(7));
  const ids = lesson.map(q => q.id);
  assert.equal(lesson.length, 10);
  assert.equal(new Set(ids).size, 10);
  for (const id of [1, 2, 3, 4, 5]) assert.ok(ids.includes(id), 'vencida ' + id);
  assert.ok(ids.filter(id => id > 15).length >= 1, 'incluye nuevas');
  assert.deepEqual(L.lessonPreview(bank, s, T0), {due: 5, fresh: 25});
});

test('lección: banco pequeño devuelve lo que hay', () => {
  assert.equal(L.buildLesson(mk(4), fresh(), T0, 10, seeded(1)).length, 4);
});

test('simulacro difícil empieza por las menos dominadas y deja las aprendidas al final', () => {
  const bank = mk(3), s = fresh();
  Object.assign(L.stat(s, 1, T0), {total: 5, correct: 5, box: 4, streak: 5, days: ['a', 'b']});
  Object.assign(L.stat(s, 2, T0), {total: 5, correct: 1, box: 0});
  const order = L.hardOrder(bank, s, seeded(3)).map(q => q.id);
  assert.deepEqual(order, [2, 3, 1]);
});

test('valoración: más falladas, confusiones y dominio por tema', () => {
  const bank = mk(4), s = fresh();
  for (let i = 0; i < 3; i++) L.recordAnswer(s, bank[0], 2, {now: T0 + i});
  L.recordAnswer(s, bank[1], 1, {now: T0 + 5});
  assert.equal(L.topFailed(bank, s)[0].q.id, 1);
  const c = L.topConfusions(bank, s);
  assert.equal(c.length, 1);
  assert.equal(c[0].option, 'z');
  assert.equal(c[0].count, 3);
  const m = L.mastery(bank, s);
  assert.deepEqual(m.map(x => [x.topic, x.total, x.seen]), [['A', 2, 1], ['B', 2, 1]]);
});

test('últimos 7 días agrupa el registro y excluye repasos', () => {
  const s = fresh(), [q] = mk(1);
  L.recordAnswer(s, q, 0, {now: T0});
  L.recordAnswer(s, q, 1, {now: T0 + 1});
  L.recordAnswer(s, q, 0, {now: T0 + 2, retry: true});
  const days = L.recentDays(s, T0, 7);
  assert.equal(days.length, 7);
  assert.deepEqual([days[6].total, days[6].ok], [2, 1]);
  assert.equal(days[0].total, 0);
});

test('estimación de aprobado: exige datos suficientes', () => {
  const bank = mk(100), s = fresh();
  assert.equal(L.readiness(bank, s).enough, false);
  s.total = 150;
  for (const q of bank) Object.assign(L.stat(s, q.id, T0), {total: 20, correct: 20});
  const r = L.readiness(bank, s);
  assert.equal(r.enough, true);
  assert.equal(r.label, 'Probable');
  for (const q of bank) Object.assign(s.questionStats[q.id], {correct: 12});
  assert.equal(L.readiness(bank, s).label, 'Aún no');
});

test('migración: estado antiguo y datos corruptos', () => {
  const old = {total: 10, correct: 7, missed: [3], dark: true,
    questionStats: {1: {total: 2, correct: 2}, 2: {total: 3, correct: 1}, 3: null}};
  const s = L.migrate(old, T0);
  assert.equal(s.version, 3);
  assert.equal(s.questionStats[1].box, 1);
  assert.equal(s.questionStats[2].box, 0);
  assert.equal(s.questionStats[2].due, T0);
  assert.equal(s.questionStats[3].total, 0);
  assert.equal(s.dark, true);
  for (const bad of [null, 'x', 5, [], {xp: 'mucho', streak: 7, log: 'no', questionStats: 3}]) {
    const m = L.migrate(bad, T0);
    assert.equal(m.xp, 0);
    assert.ok(Array.isArray(m.log) && Array.isArray(m.badges));
    assert.equal(typeof m.streak.days, 'number');
  }
});

test('el registro de intentos se acota a 500', () => {
  const s = fresh(), [q] = mk(1);
  for (let i = 0; i < 520; i++) L.recordAnswer(s, q, 0, {now: T0 + i});
  assert.equal(s.log.length, 500);
  assert.equal(s.log.at(-1).t, T0 + 519);
});

test('insignias y ventajas se desbloquean por nivel', () => {
  const s = fresh();
  assert.equal(L.isUnlocked(s, 'hard'), false);
  s.xp = 50;
  assert.equal(L.isUnlocked(s, 'hard'), true);
  assert.equal(L.isUnlocked(s, 'green'), false);
  const r = L.recordAnswer(s, mk(1)[0], 0, {now: T0});
  assert.ok(r.badges.includes('Primer paso'));
  assert.ok(s.badges.includes('primer-paso'));
});

test('mascotas: reacciones coherentes y sin plantillas sin rellenar', () => {
  const r0 = () => 0;
  assert.equal(M.reaction({ok: true, run: 1}, r0).char, 'turbo');
  assert.equal(M.reaction({ok: false}, r0).char, 'cono');
  assert.equal(M.reaction({ok: false, repeated: true}, r0).event, 'wrongRepeat');
  assert.equal(M.reaction({ok: true, run: 3}, r0).event, 'run3');
  assert.equal(M.reaction({ok: true, run: 10}, r0).event, 'run5');
  assert.equal(M.reaction({ok: true, recovered: true, run: 1}, r0).event, 'recovered');
  assert.equal(M.reaction({ok: true, retry: true}, r0).event, 'retryRight');
  assert.match(M.reaction({ok: true, levelUp: 4}, r0).text, /nivel 4/);
  assert.equal(M.suggestion({answered: 0}, r0).event, 'welcome');
  assert.equal(M.suggestion({answered: 9, streak: 4, doneToday: false}, r0).event, 'streakRisk');
  assert.equal(M.suggestion({answered: 9, streak: 4, doneToday: true, due: 6}, r0).event, 'due');
  assert.equal(M.suggestion({answered: 9, streak: 0, due: 0, weak: 'Señales'}, r0).event, 'weak');
  for (const ev of ['correct', 'wrong', 'lessonDone', 'examPass', 'examFail', 'idle', 'sessionEnd'])
    for (let i = 0; i < 4; i++)
      assert.doesNotMatch(M.pick(ev, {correct: 20, total: 30}, () => i / 4).text, /\{/);
  for (const c of ['turbo', 'cono']) for (const mood of ['happy', 'cheer', 'sad', 'think'])
    assert.match(M.svg(c, mood), /^<svg[\s\S]*<\/svg>$/);
});

test('pista: cuesta XP gastable sin bajar el nivel y no se puede sin saldo', () => {
  const s = fresh();
  assert.equal(L.spendHint(s), false);
  s.xp = 52;
  assert.equal(L.available(s), 52);
  assert.equal(L.spendHint(s), true);
  assert.equal(L.available(s), 47);
  assert.equal(s.xp, 52, 'la XP ganada no baja');
  assert.equal(L.levelInfo(s.xp).level, 2, 'el nivel sigue igual');
  assert.equal(s.hints, 1);
  s.xp = 5;
  s.spent = 3;
  assert.equal(L.spendHint(s), false, 'saldo 2 < 5');
});

test('acierto con pista: cuenta como acierto, sin subir caja ni racha y con medio XP', () => {
  const s = fresh(), [q] = mk(1);
  const r = L.recordAnswer(s, q, 0, {now: T0, hinted: true});
  const st = s.questionStats[1];
  assert.equal(r.ok, true);
  assert.equal(r.hinted, true);
  assert.equal(r.xp, 5);
  assert.deepEqual([s.total, s.correct, st.total, st.correct], [1, 1, 1, 1]);
  assert.equal(st.box, 0);
  assert.equal(st.streak, 0);
  assert.equal(L.recordAnswer(s, q, 0, {now: T0 + 1, hinted: true}).xp, 0, 'ya cobrada hoy');
  const f = L.recordAnswer(s, mk(2)[1], 1, {now: T0, hinted: true});
  assert.equal(f.ok, false, 'fallar con pista sigue siendo fallo');
});

test('días sin practicar', () => {
  const s = fresh(), [q] = mk(1);
  assert.equal(L.daysSince(s, T0), 0);
  L.recordAnswer(s, q, 0, {now: T0});
  assert.equal(L.daysSince(s, T0 + 4 * DAY), 4);
});

test('mascotas: vergüenza por fallos seguidos, pregunta rebelde, prisa, pista y regreso', () => {
  const r0 = () => 0;
  const a = M.reaction({ok: false, failRun: 3}, r0);
  assert.deepEqual([a.event, a.char, a.mood], ['failStreak', 'cono', 'shy']);
  assert.match(a.text, /3 fallos seguidos/);
  const b = M.reaction({ok: false, questionFails: 3, failRun: 5}, r0);
  assert.deepEqual([b.event, b.char, b.mood], ['sameQ', 'turbo', 'shy']);
  assert.match(b.text, /3 veces/);
  const c = M.reaction({ok: false, fast: true, elapsed: 1200, failRun: 1}, r0);
  assert.equal(c.event, 'rapid');
  assert.match(c.text, /1 s/);
  assert.equal(M.reaction({ok: false, failRun: 2}, r0).event, 'wrong');
  assert.equal(M.reaction({ok: true, hinted: true}, r0).event, 'hintedRight');
  const h = M.pick('hint', {}, r0);
  assert.deepEqual([h.char, h.mood], ['turbo', 'wink']);
  assert.match(h.text, /abajo/);
  assert.equal(M.suggestion({answered: 5, daysAway: 4, streak: 0}, r0).event, 'comeback');
  assert.match(M.suggestion({answered: 5, daysAway: 4}, r0).text, /4 días/);
  assert.equal(M.suggestion({answered: 5, daysAway: 1, streak: 2, doneToday: false}, r0).event, 'streakRisk');
  for (const ev of ['failStreak', 'sameQ', 'rapid', 'hint', 'hintNone', 'hintedRight', 'comeback'])
    for (let i = 0; i < 3; i++)
      assert.doesNotMatch(M.pick(ev, {run: 3, fails: 3, secs: 1, away: 5}, () => i / 3).text, /\{/);
  for (const c of ['turbo', 'cono']) for (const mood of ['shy', 'wink'])
    assert.match(M.svg(c, mood), /^<svg[\s\S]*<\/svg>$/);
  assert.match(M.svg('turbo', 'shy'), /f4a5b0/, 'rubor');
});

test('mascotas animables: partes con clase, estado en el svg y gestos acordes al ánimo', () => {
  const s = M.svg('turbo', 'happy');
  for (const part of ['m-body', 'm-eye', 'm-pupil', 'm-mouth', 'm-wheel'])
    assert.match(s, new RegExp('class="' + part), part);
  assert.match(s, /data-char="turbo"/);
  assert.match(s, /data-mood="happy"/);
  assert.match(s, /style="--d:-\d/);
  assert.match(M.svg('cono', 'cheer'), /m-extra/, 'estrellitas animadas');
  assert.doesNotMatch(M.svg('cono', 'shy'), /m-eye/, 'ojos cerrados no parpadean');
  const turbo = new Set(), cono = new Set();
  for (let i = 0; i < 40; i++) {
    turbo.add(M.pickGesture('turbo', 'happy', () => i / 40));
    cono.add(M.pickGesture('cono', 'cheer', () => i / 40));
  }
  assert.deepEqual([...turbo].sort(), ['g-flip', 'g-hop', 'g-look', 'g-wiggle']);
  assert.deepEqual([...cono].sort(), ['g-hop', 'g-look', 'g-peek', 'g-wiggle']);
  for (let i = 0; i < 20; i++) {
    assert.ok(['g-wiggle', 'g-look'].includes(M.pickGesture('turbo', 'sad', () => i / 20)));
    assert.ok(['g-wiggle', 'g-look'].includes(M.pickGesture('cono', 'shy', () => i / 20)));
  }
  assert.doesNotThrow(() => M.start(), 'sin DOM no hace nada');
});

test('fecha de examen: valida, borra y cuenta los días que faltan', () => {
  const s = fresh();
  assert.equal(L.daysToExam(s, T0), null);
  assert.equal(L.examPlan(mk(10), s, T0), null);
  assert.equal(L.setExamDate(s, '2026-02-30'), false, 'día inexistente');
  assert.equal(L.setExamDate(s, 'mañana'), false);
  assert.equal(s.examDate, '');
  const hoy = L.dayKey(T0);
  assert.equal(L.setExamDate(s, hoy), true);
  assert.equal(L.daysToExam(s, T0), 0);
  const en10 = L.dayKey(T0 + 10 * DAY);
  L.setExamDate(s, en10);
  assert.equal(L.daysToExam(s, T0), 10);
  assert.equal(L.daysToExam(s, T0 + 12 * DAY), -2, 'ya pasó');
  assert.equal(L.setExamDate(s, ''), true);
  assert.equal(s.examDate, '');
});

test('plan de examen: preguntas por dominar entre los días que quedan', () => {
  const s = fresh(), bank = mk(30);
  L.setExamDate(s, L.dayKey(T0 + 9 * DAY));
  const p = L.examPlan(bank, s, T0);
  assert.deepEqual([p.days, p.left, p.perDay], [9, 30, 3], '30 entre 10 días (hoy incluido)');
  L.setExamDate(s, L.dayKey(T0));
  assert.equal(L.examPlan(bank, s, T0).perDay, 30, 'si es hoy, todo hoy');
  L.setExamDate(s, L.dayKey(T0 - DAY));
  assert.equal(L.examPlan(bank, s, T0).perDay, 0, 'fecha pasada: sin ritmo');
});

test('migrate descarta una fecha de examen corrupta y conserva la válida', () => {
  assert.equal(L.migrate({examDate: 'basura'}).examDate, '');
  assert.equal(L.migrate({examDate: '2027-06-15'}).examDate, '2027-06-15');
  assert.equal(L.migrate({examDate: 5}).examDate, '');
});

test('mascota de examen: hoy, cuenta atrás cercana y sin prioridad si falta mucho', () => {
  const r0 = () => 0;
  assert.equal(M.suggestion({answered: 5, examDays: 0}, r0).event, 'examToday');
  const s = M.suggestion({answered: 5, examDays: 5, perDay: 12}, r0);
  assert.equal(s.event, 'examSoon');
  assert.match(s.text, /5 días/);
  assert.match(s.text, /12/);
  assert.equal(M.suggestion({answered: 5, examDays: 1, perDay: 3}, r0).text.includes('1 día'), true);
  assert.notEqual(M.suggestion({answered: 5, examDays: 40, perDay: 4, due: 3}, r0).event, 'examSoon');
  assert.notEqual(M.suggestion({answered: 5, examDays: 5, perDay: 0}, r0).event, 'examSoon', 'nada que repasar');
  for (const ev of ['examToday', 'examSoon'])
    for (let i = 0; i < 2; i++)
      assert.doesNotMatch(M.pick(ev, {examDays: '3 días', perDay: 4}, () => i / 2).text, /\{/);
});

test('el ritmo de examen solo cuenta el banco, no las preguntas del test de señales', () => {
  const s = fresh(), bank = mk(10);
  L.setExamDate(s, L.dayKey(T0 + 4 * DAY));
  for (let d = 0; d < 3; d++)
    for (const id of [1001, 1002, 1003]) L.recordAnswer(s, {id, topic: 'Señales (catálogo)', correct: 0, options: ['a', 'b', 'c']}, 0, {now: T0 + d * DAY});
  assert.equal(L.examPlan(bank, s, T0 + 2 * DAY).left, 10, 'ninguna del banco dominada');
});

test('emparejar: nivel sube con ronda limpia, baja con muchos fallos y pesa lo fallado', () => {
  const s = L.migrate({});
  assert.equal(L.matchSize(s), 4);
  assert.equal(L.matchMixed(s), true);
  assert.equal(L.matchWeight(s, 'R-1'), 3, 'no vista');
  let r = L.matchRecord(s, { codes: ['R-1', 'R-2', 'R-3', 'R-4'], errors: {} });
  assert.deepEqual([r.level, r.change, r.errors], [2, 1, 0]);
  assert.equal(L.matchSize(s), 6);
  assert.equal(L.matchMixed(s), false);
  L.matchRecord(s, { codes: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6'], errors: {} });
  assert.equal(s.match.level, 3);
  L.matchRecord(s, { codes: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6', 'P-1', 'P-2'], errors: {} });
  assert.equal(s.match.level, 3, 'tope');
  r = L.matchRecord(s, { codes: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6', 'P-1', 'P-2'], errors: { 'R-5': 3, 'R-6': 1 } });
  assert.deepEqual([r.level, r.change, r.errors], [2, -1, 4], 'la mitad o más de fallos baja un nivel');
  assert.ok(L.matchWeight(s, 'R-5') > L.matchWeight(s, 'R-1'), 'lo fallado pesa más');
  assert.ok(L.matchWeight(s, 'R-1') < 3, 'lo acertado pesa menos que lo no visto');
  const m = L.migrate({ match: { level: 99, stats: { x: { ok: 'a', bad: 2 }, y: 5 } } });
  assert.deepEqual([m.match.level, m.match.stats.x.ok, m.match.stats.x.bad, 'y' in m.match.stats], [3, 0, 2, false]);
});

test('meta diaria: cuenta preguntas y escenas, bonus una sola vez, reinicia cada día y se valida', () => {
  const s = L.migrate({});
  const d1 = new Date(2026, 5, 10, 10).getTime();
  const d2 = d1 + 86400000;
  assert.deepEqual([L.dailyProgress(s, d1).count, L.dailyProgress(s, d1).goal], [0, 10]);
  let goals = 0, xpTotal = 0;
  for (let i = 0; i < 12; i++) {
    const r = L.recordAnswer(s, { id: i + 1, topic: 'T', correct: 0 }, 0, { now: d1 });
    if (r.goal) goals++;
    xpTotal += r.xp;
  }
  assert.equal(goals, 1, 'bonus solo al cruzar la meta');
  assert.equal(xpTotal, 12 * 10 + 20);
  assert.equal(s.goalDays, 1);
  const p = L.dailyProgress(s, d1);
  assert.deepEqual([p.count, p.raw, p.done, p.pct], [10, 12, true, 100]);
  assert.equal(L.dailyProgress(s, d2).count, 0, 'al día siguiente empieza de cero');
  // reintentos dentro de la sesión no cuentan
  L.recordAnswer(s, { id: 99, topic: 'T', correct: 0 }, 1, { now: d2, retry: true });
  assert.equal(L.dailyProgress(s, d2).count, 0);
  // meta suave
  assert.equal(L.setDailyGoal(s, 5), true);
  assert.equal(L.setDailyGoal(s, 7), false);
  const r5 = [1, 2, 3, 4, 5].map(i => L.recordVisual(s, 'v' + i, false, { now: d2 }));
  assert.equal(r5.filter(r => r.goal).length, 1);
  assert.equal(s.goalDays, 2);
  // estado corrupto
  const m = L.migrate({ dailyGoal: 3, daily: 'x', visual: [1], goalDays: 'a' });
  assert.deepEqual([m.dailyGoal, m.daily.count, Object.keys(m.visual).length, m.goalDays], [10, 0, 0, 0]);
});

test('aprendizaje visual: XP una vez por escena y día, rejugar mañana vuelve a dar, insignia a las 10 acertadas', () => {
  const s = L.migrate({});
  const d1 = new Date(2026, 5, 10, 10).getTime();
  const d2 = d1 + 86400000;
  let r = L.recordVisual(s, 3, true, { now: d1 });
  assert.deepEqual([r.xp, r.repeat], [8, false]);
  r = L.recordVisual(s, 3, true, { now: d1 });
  assert.deepEqual([r.xp, r.repeat], [0, true]);
  r = L.recordVisual(s, 4, false, { now: d1 });
  assert.deepEqual([r.xp, r.ok], [0, false]);
  r = L.recordVisual(s, 3, true, { now: d2 });
  assert.equal(r.xp, 8, 'otro día vuelve a dar XP');
  assert.equal(s.streak.days, 2, 'cuenta para la racha');
  let last;
  for (let i = 10; i < 20; i++) last = L.recordVisual(s, i, true, { now: d2 });
  assert.ok(s.badges.includes('ojo-aguila'));
  assert.ok(s.xp >= 8 * 12);
});
