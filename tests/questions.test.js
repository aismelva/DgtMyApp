const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const bank = vm.runInNewContext(fs.readFileSync(require.resolve('../v2/questions.js'), 'utf8') + '; bank');
test('question bank has 300 unique and complete questions', () => {
  assert.equal(bank.length, 300);
  assert.equal(new Set(bank.map(q => q.id)).size, bank.length);
  assert.equal(new Set(bank.map(q => q.question.trim().toLocaleLowerCase('es'))).size, bank.length);
  for (const q of bank) {
    assert.ok(q.topic && q.question && q.why && q.reference);
    assert.equal(q.options.length, 3);
    assert.equal(new Set(q.options).size, 3);
    assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length);
  }
});
const PEND = 'Referencia pendiente de revisión';
const NONE = 'Sin referencia normativa directa (consejo de conducción)';
test('every reference is a norm citation, an explicit "no direct norm" label or pending', () => {
  for (const q of bank) {
    assert.ok(q.reference === PEND || q.reference === NONE || /^(RGC|LTSV) (arts?\.|anexo)/.test(q.reference),
      'referencia inesperada en id ' + q.id + ': ' + q.reference);
  }
});
test('references checked against the BOE are recorded in docs/revision-referencias.json', () => {
  const rev = JSON.parse(fs.readFileSync(require.resolve('../docs/revision-referencias.json'), 'utf8'));
  assert.equal(rev.preguntas.length, bank.length);
  for (const r of rev.preguntas) assert.equal(bank[r.id - 1].reference, r.applied);
});

const explanations = vm.runInNewContext(fs.readFileSync(require.resolve('../v2/explanations.js'), 'utf8') + '; explanations');
test('every wrong option has a short, specific explanation; none for the correct one', () => {
  for (const q of bank) {
    const e = explanations[q.id];
    assert.ok(Array.isArray(e) && e.length === q.options.length, 'faltan explicaciones en id ' + q.id);
    e.forEach((text, i) => {
      if (i === q.correct) return assert.equal(text, null, 'la correcta no lleva explicación, id ' + q.id);
      assert.equal(typeof text, 'string');
      assert.ok(text.length >= 25 && text.length <= 200, 'longitud fuera de rango en id ' + q.id);
    });
  }
});
test('explanations only cite norms for questions whose reference is a verified citation', () => {
  const cites = /\b(art(ículo|\.)\s*\d|RGC|LTSV|real decreto)/i;
  for (const q of bank) {
    const isNorm = /^(RGC|LTSV) /.test(q.reference);
    if (!isNorm) for (const t of explanations[q.id]) assert.ok(!t || !cites.test(t), 'cita sin respaldo en id ' + q.id);
  }
});
