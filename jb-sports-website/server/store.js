/* The store database: one JSON file (data/db.json), kept in memory and written to disk safely
   (write to a temp file, then swap it in). A dated copy is kept each day the server starts.
   Fine for a single small shop on one server; move to PostgreSQL before running several servers. */
const fs = require("fs");
const path = require("path");
const Seed = require("../public/seed.js");
const { config } = require("./config");

const DIR = config.DATA_DIR;
const FILE = path.join(DIR, "db.json");
let db = null, timer = null;

function load() {
  fs.mkdirSync(path.join(DIR, "backups"), { recursive: true });
  if (fs.existsSync(FILE)) {
    db = Seed.normalize(JSON.parse(fs.readFileSync(FILE, "utf8")));
    const backup = path.join(DIR, "backups", `db-${new Date().toISOString().slice(0, 10)}.json`);
    if (!fs.existsSync(backup)) fs.copyFileSync(FILE, backup);
  } else {
    db = Seed.seedDB({ demo: process.env.SEED_DEMO !== "false" });
    writeNow();
  }
  return db;
}
function writeNow() {
  clearTimeout(timer); timer = null;
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}
// orders and admin edits save straight away; page-view counters are batched
function save({ now = true } = {}) {
  if (now) return writeNow();
  if (!timer) timer = setTimeout(writeNow, 2000);
}
function reset() {
  db = Seed.seedDB({ demo: process.env.SEED_DEMO !== "false" });
  writeNow();
  return db;
}
const flush = () => { if (timer) writeNow(); };

module.exports = { load, save, reset, flush, get db() { return db; }, set db(v) { db = v; }, FILE };
