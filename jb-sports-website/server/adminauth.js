/* Admin sign-in, as in the design: email + password, a one-time recovery code, and "Forgot password" that resets
   with that code (and issues a new one). Only salted scrypt hashes are stored, in DATA_DIR/admin-auth.json.
   First-time setup needs ADMIN_PASSWORD from .env, so only the person who set up the server can create the sign-in.
   To start over (password and recovery code both lost): delete admin-auth.json on the server and set up again. */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { config, same } = require("./config");

const FILE = path.join(config.DATA_DIR, "admin-auth.json");
const kdf = (secret, salt) => crypto.scryptSync(String(secret), salt, 32, { N: 16384, r: 8, p: 1 }).toString("hex");
const salt = () => crypto.randomBytes(16).toString("hex");
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.randomBytes(12); return [0, 4, 8].map((i) => [...r.subarray(i, i + 4)].map((n) => A[n % A.length]).join("")).join("-"); };
const strength = (p) => [p.length >= 8, /[A-Z]/.test(p) && /[a-z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p) || p.length >= 14].filter(Boolean).length;
const pwRule = (p) => (p.length < 8 ? "Use at least 8 characters." : p.length > 200 ? "That password is too long." : strength(p) < 3 ? "Mix upper and lower case, a number, and ideally a symbol." : "");

let cache;
function read() {
  if (cache === undefined) { try { cache = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { cache = null; } }
  return cache;
}
function write(a) {
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(a), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
  cache = a;
}
// a new password and a new recovery code; returns the code (shown once, never stored in plain text)
function save(email, pw) {
  const s = salt(), rs = salt(), code = newCode();
  write({ email: email.toLowerCase(), salt: s, hash: kdf(pw, s), rsalt: rs, rhash: kdf(normCode(code), rs), fails: 0, lockUntil: 0, at: new Date().toISOString() });
  return code;
}
// five wrong tries in a row lock sign-in and reset for 30 seconds, for everyone (on top of the per-address limit)
function locked() { const a = read(); return a && a.lockUntil > Date.now() ? Math.ceil((a.lockUntil - Date.now()) / 1000) : 0; }
function failed() { const a = read(); a.fails = (a.fails || 0) + 1; if (a.fails >= 5) { a.fails = 0; a.lockUntil = Date.now() + 30000; } write(a); return a.lockUntil > Date.now(); }
function passed() { const a = read(); if (a.fails || a.lockUntil) { a.fails = 0; a.lockUntil = 0; write(a); } }

module.exports = {
  isSetUp: () => !!read(),
  // changes whenever the password changes, so a reset signs out every other session
  sessionKey: () => read()?.hash || config.ADMIN_PASSWORD,
  pwRule,
  setup(email, pw, setupKey) {
    if (read()) return { error: "The admin sign-in is already set up. Sign in instead.", status: 409 };
    if (!config.ADMIN_PASSWORD) return { error: "Set ADMIN_PASSWORD in the server's .env file, then restart the server.", status: 503 };
    if (!same(crypto.createHash("sha256").update(String(setupKey)).digest("hex"), crypto.createHash("sha256").update(config.ADMIN_PASSWORD).digest("hex")))
      return { error: "That setup password isn't right.", status: 401 };
    return { code: save(email, pw) };
  },
  login(email, pw) {
    const a = read(), wait = locked();
    if (!a) return { error: "The admin sign-in isn't set up yet.", status: 409 };
    if (wait) return { error: `Too many tries. Try again in ${wait}s.`, status: 429 };
    const ok = same(String(email).trim().toLowerCase(), a.email) & same(kdf(pw, a.salt), a.hash);
    if (ok) { passed(); return { ok: true }; }
    return { error: failed() ? "Too many tries. Locked for 30 seconds." : "That email and password don't match.", status: 401 };
  },
  reset(code, pw) {
    const a = read(), wait = locked();
    if (!a) return { error: "The admin sign-in isn't set up yet.", status: 409 };
    if (wait) return { error: `Too many tries. Try again in ${wait}s.`, status: 429 };
    if (!same(kdf(normCode(code), a.rsalt), a.rhash)) { failed(); return { error: "That recovery code isn't right.", status: 401 }; }
    return { code: save(a.email, pw) }; // a fresh code replaces the used one
  },
};
