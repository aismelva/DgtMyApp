const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const S = require('../v2/signs.js');

// Códigos y nombres según el Catálogo oficial de señales verticales (contrastados con el índice oficial).
const OFICIAL = {
  'R-1': 'Ceda el paso', 'R-2': 'Detención obligatoria o stop', 'R-3': 'Calzada con prioridad', 'R-4': 'Fin de prioridad',
  'R-5': 'Prioridad del sentido contrario', 'R-6': 'Prioridad respecto al sentido contrario',
  'P-1': 'Intersección con prioridad', 'P-2': 'Intersección con prioridad de la derecha', 'P-3': 'Semáforos', 'P-4': 'Glorieta',
  'P-7': 'Paso a nivel con barreras', 'P-13a': 'Curva peligrosa hacia la derecha', 'P-13b': 'Curva peligrosa hacia la izquierda',
  'P-14a': 'Curvas peligrosas hacia la derecha', 'P-15a': 'Resalte', 'P-15b': 'Badén', 'P-16a': 'Bajada con fuerte pendiente',
  'P-16b': 'Subida con fuerte pendiente', 'P-17': 'Estrechamiento de calzada', 'P-18': 'Obras', 'P-19': 'Pavimento deslizante',
  'P-20b': 'Peatones', 'P-21a': 'Niños', 'P-22b': 'Ciclistas', 'P-23': 'Paso de animales domésticos o ganado',
  'P-24': 'Paso de animales en libertad', 'P-25': 'Circulación en los dos sentidos', 'P-26': 'Desprendimiento',
  'P-29': 'Viento transversal', 'P-34': 'Presencia de hielo o nieve', 'P-50': 'Otros peligros',
  'R-100': 'Circulación prohibida', 'R-101': 'Entrada prohibida', 'R-301': 'Velocidad máxima',
  'R-302': 'Giro a la derecha prohibido', 'R-303': 'Giro a la izquierda prohibido', 'R-304': 'Cambio de sentido prohibido',
  'R-305': 'Adelantamiento prohibido', 'R-306': 'Adelantamiento prohibido para camiones',
  'R-307': 'Parada y estacionamiento prohibido', 'R-308': 'Estacionamiento prohibido', 'R-400a': 'Sentido obligatorio: a la derecha', 'R-400b': 'Sentido obligatorio: a la izquierda', 'R-400c': 'Sentido obligatorio: de frente', 'R-402': 'Sentido obligatorio en glorieta', 'R-500': 'Fin de prohibiciones',
  'R-501': 'Fin de la limitación de velocidad',
  'S-1': 'Autopista', 'S-3': 'Vía reservada para automóviles', 'S-5': 'Túnel',
  'S-13': 'Situación de un paso para peatones', 'S-17': 'Estacionamiento', 'S-23': 'Hospital',
};

test('catálogo: códigos y nombres coinciden con el catálogo oficial y no hay duplicados', () => {
  const codes = S.list.map(s => s.code);
  assert.equal(new Set(codes).size, codes.length, 'códigos únicos');
  assert.deepEqual(Object.fromEntries(S.list.map(s => [s.code, s.name])), OFICIAL);
});

test('catálogo: cada señal usa su imagen oficial sin modificar, segura y con origen registrado', () => {
  const grupos = S.groups.map(g => g[0]);
  const origen = JSON.parse(fs.readFileSync(require.resolve('../docs/senales-origen.json'), 'utf8')).senales;
  const sw = fs.readFileSync(require.resolve('../v2/sw.js'), 'utf8');
  for (const s of S.list) {
    assert.ok(grupos.includes(s.group), s.code + ' grupo');
    assert.ok(s.meaning.length >= 30, s.code + ' significado');
    assert.equal(S.svg(s.code), '<img class="sign-svg" src="signs/' + s.code + '.svg" alt="' + s.code + ': ' + s.name + '" width="100" height="100" decoding="async">');
    const file = require('node:path').join(__dirname, '../v2/signs', s.code + '.svg');
    assert.ok(fs.existsSync(file), 'falta el archivo de ' + s.code);
    const x = fs.readFileSync(file, 'utf8');
    assert.match(x, /<svg[\s>]/, s.code + ' es un SVG');
    assert.ok(x.length < 60000, s.code + ' pesa demasiado');
    assert.doesNotMatch(x, /<script|<foreignObject|\son[a-z]+\s*=|javascript:|\bhref\s*=\s*["']https?:/i, s.code + ' contenido activo o enlaces externos');
    const o = origen.find(r => r.codigo === s.code);
    assert.ok(o, s.code + ' sin origen registrado');
    assert.equal(o.archivo, 'signs/' + s.code + '.svg');
    assert.match(o.origen, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    if (s.credit) { assert.match(o.licencia, /^CC BY-SA (3\.0|4\.0)$/); assert.equal(o.licencia, s.credit.licencia); assert.equal(o.autor, s.credit.autor); assert.match(S.creditText(s), /Imagen: .+ \(Wikimedia Commons\), CC BY-SA/); }
    else { assert.match(o.licencia, /^Dominio público/); assert.equal(S.creditText(s), ''); }
    assert.ok(sw.includes('"./signs/' + s.code + '.svg"'), s.code + ' no está en la caché sin conexión');
    assert.match(S.refOf(s), /^RGC art\. 14[456].* anexo I/);
  }
  assert.equal(origen.length, S.list.length);
  const enDisco = fs.readdirSync(require('node:path').join(__dirname, '../v2/signs')).filter(f => f.endsWith('.svg')).map(f => f.replace('.svg', '')).sort();
  assert.deepEqual(enDisco, S.list.map(s => s.code).sort(), 'ni archivos sobrantes ni faltantes');
  assert.equal(S.svg('X-999'), '');
  assert.equal(S.byCode('X-999'), null);
});

test('test de señales: opciones distintas, índice correcto y explicaciones coherentes', () => {
  const qs = S.questions();
  assert.equal(qs.length, S.list.length);
  assert.equal(new Set(qs.map(q => q.id)).size, qs.length, 'ids únicos');
  assert.ok(qs.every(q => q.id > S.BASE_ID), 'no chocan con el banco');
  for (const q of qs) {
    const s = S.byCode(q.illustration.slice(5));
    assert.equal(q.options.length, 3);
    assert.equal(new Set(q.options).size, 3, q.id + ' opciones distintas');
    assert.equal(q.options[q.correct], s.name);
    assert.equal(q.whyNot.length, 3);
    q.whyNot.forEach((w, i) => (i === q.correct ? assert.equal(w, null) : assert.match(w, /^Ese nombre corresponde a otra señal \([PRSV]-\d+[a-z]?\)/)));
    assert.match(q.why, new RegExp('^' + s.code));
  }
  const posiciones = new Set(qs.map(q => q.correct));
  assert.equal(posiciones.size, 3, 'la correcta no siempre está en el mismo sitio');
  const grupo = S.questions('peligro');
  assert.ok(grupo.length > 10 && grupo.every(q => S.byCode(q.illustration.slice(5)).group === 'peligro'));
});

test('las preguntas del banco que usan una señal apuntan a una señal que existe', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require.resolve('../v2/questions.js'), 'utf8') + ';this.bank=bank', ctx);
  const con = ctx.bank.filter(q => q.illustration && q.illustration.startsWith('sign:'));
  assert.ok(con.length >= 7);
  for (const q of con) assert.ok(S.byCode(q.illustration.slice(5)), 'pregunta ' + q.id);
});

test('matchRound: nombres distintos, mezclados, por grupo y con prioridad a las falladas', () => {
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 60; k++) {
    for (const opts of [{ n: 4, mixed: true }, { n: 6 }, { n: 8 }]) {
      const r = S.matchRound(rng, opts);
      assert.equal(r.signs.length, opts.n);
      assert.equal(new Set(r.signs.map(s => s.name)).size, opts.n, 'nombres distintos');
      assert.deepEqual(r.names.slice().sort(), r.signs.map(s => s.name).sort());
      const porGrupo = {};
      r.signs.forEach(s => { porGrupo[s.group] = (porGrupo[s.group] || 0) + 1; });
      if (opts.mixed) assert.ok(Math.max(...Object.values(porGrupo)) <= Math.ceil(opts.n / 3), 'mezcla de grupos');
      else assert.equal(Object.keys(porGrupo).length, 1, 'mismo grupo');
    }
  }
  assert.ok(S.matchRound(rng, { n: 5, group: 'prioridad' }).signs.every(s => s.group === 'prioridad'));
  let sale = 0;
  for (let k = 0; k < 100; k++) if (S.matchRound(rng, { n: 4, mixed: true, weight: c => (c === 'P-1' ? 50 : 1) }).signs.some(s => s.code === 'P-1')) sale++;
  assert.ok(sale >= 85, 'P-1 prioritaria: ' + sale);
});
