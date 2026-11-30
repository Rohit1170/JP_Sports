/* Customer sign-in with a one-time code sent by email (no passwords to remember, leak or reset).

   1. POST /api/auth/request-code { email }  -> emails a 6-digit code (valid 10 min, only the newest code works)
   2. POST /api/auth/verify { email, code }   -> creates the account on first sign-in and a session cookie
   Then  GET /api/auth/me, POST /api/auth/logout, PATCH /api/account, DELETE /api/account.

   Safety:
   - codes and session tokens are stored only as hashes
   - 5 wrong tries kill a code; resend needs 45 s; at most 5 codes per email per 30 min; per-IP limits too
   - the reply to request-code is the same whether or not an account exists, so emails can't be probed
   - sessions last 30 days and are renewed while in use; the cookie can't be read by page scripts */
"use strict";
const crypto = require("crypto");
const express = require("express");
const { q, transaction } = require("./db");
const { clean, same, sha256, hmac, cookies, setCookie, UserError, limited, EMAIL_RE } = require("./config");
const mailer = require("./mailer");

const CODE_MINUTES = 10, CODE_TRIES = 5, RESEND_SECONDS = 45, CODES_PER_WINDOW = 5, WINDOW_MINUTES = 30;
const SESSION_DAYS = 30, MAX_SESSIONS = 20, DAY = 864e5, COOKIE = "jb_session";
const GENDERS = ["", "Female", "Male", "Non-binary", "Prefer not to say"];
const DEFAULT_PREFS = { sms: true, email: true, offers: true };

const normEmail = (e) => clean(e, 254).toLowerCase();
const codeHash = (email, code) => hmac(`${email}:${code}`);
const wrap = (fn) => (req, res, next) => Promise.resolve().then(() => fn(req, res)).catch(next);

function publicUser(u) {
  if (!u) return null;
  let prefs = DEFAULT_PREFS;
  try { prefs = { ...DEFAULT_PREFS, ...JSON.parse(u.prefs) }; } catch {}
  return { id: u.public_id, email: u.email, name: u.name, phone: u.phone, dob: u.dob, gender: u.gender, sport: u.sport, prefs, createdAt: new Date(u.created_at).toISOString() };
}

// the signed-in customer for this request (or null); looked up once per request, renewed at most once a day
function currentUser(req, res) {
  if (req._user !== undefined) return req._user;
  const token = cookies(req)[COOKIE];
  let user = null;
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    const now = Date.now();
    const row = q(`SELECT s.token_hash, s.expires_at, s.last_seen_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).get(sha256(token));
    if (row && row.expires_at > now) {
      user = row;
      if (now - row.last_seen_at > DAY) {
        q(`UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token_hash = ?`).run(now, now + SESSION_DAYS * DAY, row.token_hash);
        if (res) setCookie(req, res, COOKIE, token, { maxAge: SESSION_DAYS * 86400 });
      }
    }
  }
  return (req._user = user);
}
const clearCookie = (req, res) => setCookie(req, res, COOKIE, "", { maxAge: 0 });

/* ---------- /api/auth ---------- */
const auth = express.Router();

auth.post("/request-code", wrap(async (req, res) => {
  const email = normEmail(req.body?.email);
  if (!EMAIL_RE.test(email)) throw new UserError("Enter a valid email address.");
  if (limited("rc" + req.ip, 10, 15 * 60e3)) throw new UserError("Too many requests. Try again in a few minutes.", 429);
  const now = Date.now();
  const last = q(`SELECT created_at FROM login_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1`).get(email);
  if (last && now - last.created_at < RESEND_SECONDS * 1000) {
    const wait = Math.ceil((RESEND_SECONDS * 1000 - (now - last.created_at)) / 1000);
    throw new UserError(`Please wait ${wait} seconds before asking for another code.`, 429, { resendIn: wait });
  }
  const recent = q(`SELECT COUNT(*) AS n FROM login_codes WHERE email = ? AND created_at > ?`).get(email, now - WINDOW_MINUTES * 60e3).n;
  if (recent >= CODES_PER_WINDOW) throw new UserError(`Too many codes for this email. Try again in ${WINDOW_MINUTES} minutes.`, 429);

  const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  transaction(() => {
    q(`UPDATE login_codes SET used_at = ? WHERE email = ? AND used_at IS NULL`).run(now, email); // older codes stop working
    q(`INSERT INTO login_codes (email, code_hash, created_at, expires_at, ip) VALUES (?, ?, ?, ?, ?)`).run(email, codeHash(email, code), now, now + CODE_MINUTES * 60e3, req.ip || "");
  });
  try { await mailer.sendLoginCode(email, code, CODE_MINUTES); }
  catch (err) { console.error("Email failed:", err.message); throw new UserError("We couldn't send the email right now. Please try again shortly.", 502); }
  res.json({ ok: true, resendIn: RESEND_SECONDS, expiresInMinutes: CODE_MINUTES });
}));

auth.post("/verify", wrap(async (req, res) => {
  const email = normEmail(req.body?.email), code = clean(req.body?.code, 12).replace(/\D/g, "");
  if (!EMAIL_RE.test(email) || code.length !== 6) throw new UserError("Enter the 6-digit code from the email.");
  if (limited("vf" + req.ip, 30, 15 * 60e3)) throw new UserError("Too many tries. Wait a few minutes.", 429);
  const now = Date.now();
  const row = q(`SELECT * FROM login_codes WHERE email = ? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1`).get(email, now);
  if (!row) throw new UserError("That code has expired. Send a new one.", 400, { expired: true });
  if (row.attempts >= CODE_TRIES) throw new UserError("Too many wrong tries. Send a new code.", 400, { expired: true });
  if (!same(row.code_hash, codeHash(email, code))) {
    q(`UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?`).run(row.id);
    const left = CODE_TRIES - row.attempts - 1;
    throw new UserError(left ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong tries. Send a new code.", 400, { expired: !left });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const { user, isNew } = transaction(() => {
    q(`UPDATE login_codes SET used_at = ? WHERE id = ?`).run(now, row.id);
    let u = q(`SELECT * FROM users WHERE email = ?`).get(email), isNew = false;
    if (!u) {
      isNew = true;
      q(`INSERT INTO users (public_id, email, email_verified_at, created_at, updated_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?)`)
        .run("u_" + crypto.randomBytes(9).toString("base64url"), email, now, now, now, now);
      u = q(`SELECT * FROM users WHERE email = ?`).get(email);
    } else {
      q(`UPDATE users SET last_login_at = ?, email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?`).run(now, now, u.id);
    }
    q(`INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(sha256(token), u.id, now, now + SESSION_DAYS * DAY, now, req.ip || "", clean(req.get("user-agent"), 200));
    // keep the newest sessions only (a phone, a laptop… not hundreds)
    q(`DELETE FROM sessions WHERE user_id = ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?)`).run(u.id, u.id, MAX_SESSIONS);
    return { user: u, isNew };
  });
  setCookie(req, res, COOKIE, token, { maxAge: SESSION_DAYS * 86400 });
  res.json({ user: publicUser(user), isNew });
}));

auth.get("/me", (req, res) => res.json({ user: publicUser(currentUser(req, res)) }));

auth.post("/logout", (req, res) => {
  const token = cookies(req)[COOKIE];
  if (token) q(`DELETE FROM sessions WHERE token_hash = ?`).run(sha256(token));
  clearCookie(req, res);
  res.json({ ok: true });
});

/* ---------- /api/account (signed in) ---------- */
const account = express.Router();
account.use((req, res, next) => (currentUser(req, res) ? next() : res.status(401).json({ error: "Please sign in again." })));

account.patch("/", (req, res) => {
  const u = currentUser(req), b = req.body || {};
  const next = {
    name: b.name !== undefined ? clean(b.name, 80) : u.name,
    phone: b.phone !== undefined ? clean(b.phone, 10) : u.phone,
    dob: b.dob !== undefined ? clean(b.dob, 10) : u.dob,
    gender: b.gender !== undefined ? clean(b.gender, 30) : u.gender,
    sport: b.sport !== undefined ? clean(b.sport, 40) : u.sport,
    prefs: b.prefs !== undefined ? JSON.stringify(Object.fromEntries(Object.keys(DEFAULT_PREFS).map((k) => [k, b.prefs?.[k] !== false]))) : u.prefs,
  };
  if (b.name !== undefined && next.name.length < 2) throw new UserError("Enter your name.");
  if (next.phone && !/^[6-9]\d{9}$/.test(next.phone)) throw new UserError("Enter a valid 10-digit mobile number.");
  if (next.dob && (!/^\d{4}-\d{2}-\d{2}$/.test(next.dob) || next.dob > new Date().toISOString().slice(0, 10))) throw new UserError("Enter a valid date of birth.");
  if (!GENDERS.includes(next.gender)) next.gender = "";
  q(`UPDATE users SET name = ?, phone = ?, dob = ?, gender = ?, sport = ?, prefs = ?, updated_at = ? WHERE id = ?`)
    .run(next.name, next.phone, next.dob, next.gender, next.sport, next.prefs, Date.now(), u.id);
  res.json({ user: publicUser(q(`SELECT * FROM users WHERE id = ?`).get(u.id)) });
});

// removes the account and every signed-in session; past orders stay with the store (needed for tax records)
account.delete("/", (req, res) => {
  q(`DELETE FROM users WHERE id = ?`).run(currentUser(req).id);
  clearCookie(req, res);
  res.json({ ok: true });
});

// errors from both routers become { error } replies
const errors = (err, req, res, next) => {
  if (!(err instanceof UserError)) return next(err);
  res.status(err.status).json({ error: err.message, ...err.extra });
};
auth.use(errors);
account.use(errors);

// clear out used/expired codes and sessions every hour
setInterval(() => {
  const now = Date.now();
  q(`DELETE FROM login_codes WHERE expires_at < ?`).run(now - DAY);
  q(`DELETE FROM sessions WHERE expires_at < ?`).run(now);
}, 3600e3).unref();

module.exports = { auth, account, currentUser, publicUser };
