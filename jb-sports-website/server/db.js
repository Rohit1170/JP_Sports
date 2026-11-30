/* SQLite database (data/jb.sqlite), using the SQLite built into Node.
   - WAL mode: the website can read while a write is happening
   - migrations: every .sql file in server/migrations runs once, in name order, inside a transaction
   - all queries elsewhere use prepared statements (fast, and safe from SQL injection)
   To move to PostgreSQL later, only this file and the queries in the modules that use it change. */
"use strict";
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { config } = require("./config");

const FILE = path.join(config.DATA_DIR, "jb.sqlite");
const db = new DatabaseSync(FILE);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL);
`);

function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (err) { db.exec("ROLLBACK"); throw err; }
}

(function migrate() {
  const dir = path.join(__dirname, "migrations");
  const done = new Set(db.prepare("SELECT name FROM schema_migrations").all().map((r) => r.name));
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    transaction(() => {
      db.exec(fs.readFileSync(path.join(dir, name), "utf8"));
      db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)").run(name, Date.now());
    });
    console.log(`Database: applied ${name}`);
  }
})();

// cache prepared statements by SQL text, so each query is compiled once
const cache = new Map();
const q = (sql) => { let s = cache.get(sql); if (!s) cache.set(sql, (s = db.prepare(sql))); return s; };

module.exports = { db, q, transaction, FILE };
