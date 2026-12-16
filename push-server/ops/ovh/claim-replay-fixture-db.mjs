import { DatabaseSync } from 'node:sqlite';

export function openLocalDatabase(path) {
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true });
  db.exec('PRAGMA busy_timeout=3000;');
  class Prepared {
    constructor(sql, args = []) {
      this.sql = sql;
      this.args = args;
    }
    bind(...args) {
      return new Prepared(this.sql, args);
    }
    invoke(mode) {
      const statement = db.prepare(this.sql);
      const begin = performance.now();
      const hasRows = statement.columns().length > 0;
      const before = db.prepare('SELECT total_changes() n').get().n;
      const results = hasRows ? statement.all(...this.args).map(row => ({ ...row })) : [];
      if (!hasRows) statement.run(...this.args);
      const delta = db.prepare('SELECT total_changes() n').get().n - before;
      const changes = delta ? db.prepare('SELECT changes() n').get().n : 0;
      return { success: true, results: mode === 'run' ? [] : results, meta: {
        duration: performance.now() - begin, changes,
        last_row_id: db.prepare('SELECT last_insert_rowid() n').get().n,
      } };
    }
    async first(column) {
      const row = db.prepare(this.sql).get(...this.args);
      if (!row) return null;
      if (column === undefined) return { ...row };
      if (!Object.hasOwn(row, column)) throw new Error('D1 column missing');
      return row[column];
    }
    async all() { return this.invoke('all'); }
    async run() { return this.invoke('run'); }
  }
  const binding = {
    prepare(sql) { return new Prepared(sql); },
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(s => {
          if (!(s instanceof Prepared)) throw new TypeError('Statement belongs to different database');
          return s.invoke('all');
        });
        db.exec('COMMIT');
        return results;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    }
  };
  return { db, binding };
}
