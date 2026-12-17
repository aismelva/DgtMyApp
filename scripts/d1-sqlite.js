// Adaptador que imita la parte de la API de Cloudflare D1 que usa el Worker (prepare/bind/first/all/run/batch)
// sobre node:sqlite. Sirve para los tests y para probar en local (scripts/dev-cloud.js). No se despliega.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

function createD1(file = ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(fs.readFileSync(path.join(__dirname, '../worker/schema.sql'), 'utf8'));
  const wrap = (sql, args = []) => ({
    bind: (...a) => wrap(sql, a),
    async first() { const r = db.prepare(sql).get(...args); return r ? { ...r } : null; },
    async all() { return { results: db.prepare(sql).all(...args).map((r) => ({ ...r })) }; },
    async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
  });
  return {
    prepare: (sql) => wrap(sql),
    async batch(stmts) {
      db.exec('BEGIN');
      try { const out = []; for (const s of stmts) out.push(await s.run()); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    raw: db,
    close() { db.close(); },
  };
}
module.exports = { createD1 };
