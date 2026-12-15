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
test('new questions disclose that references need review', () => {
  assert.ok(bank.slice(30).every(q => q.reference === 'Referencia pendiente de revisión'));
});
