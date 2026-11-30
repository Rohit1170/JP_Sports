/* Settings from .env plus small helpers shared by every part of the server. */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "..", "data"));
fs.mkdirSync(DATA_DIR, { recursive: true });

// one random secret per installation, used to sign cookies and hash sign-in codes
const SECRET = (() => {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const f = path.join(DATA_DIR, ".secret");
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString("hex"));
  return fs.readFileSync(f, "utf8").trim();
})();

const config = {
  DATA_DIR, SECRET,
  PORT: +process.env.PORT || 3000,
  PRODUCTION: process.env.NODE_ENV === "production",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
  COOKIE_SECURE: process.env.COOKIE_SECURE === "1",
  SITE_NAME: "JB Sports",
};

/* ---------- Helpers ---------- */
const clean = (v, max = 120) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const hmac = (s) => crypto.createHmac("sha256", SECRET).update(String(s)).digest("hex");
const cookies = (req) => Object.fromEntries((req.headers.cookie || "").split(";").map((c) => c.trim().split("=")).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
function setCookie(req, res, name, value, { maxAge, sameSite = "Lax" }) {
  const secure = req.secure || config.COOKIE_SECURE ? "; Secure" : "";
  const prev = res.getHeader("Set-Cookie") || [];
  res.setHeader("Set-Cookie", [...[].concat(prev), `${name}=${value}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${maxAge}${secure}`]);
}
class UserError extends Error { constructor(msg, status = 400, extra = {}) { super(msg); this.status = status; this.extra = extra; } }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// tiny in-memory rate limiter: true when the caller has gone over max requests in the window
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now();
  let h = hits.get(key);
  if (!h || h.reset < now) hits.set(key, (h = { n: 0, reset: now + windowMs }));
  return ++h.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (h.reset < now) hits.delete(k); }, 60000).unref();

module.exports = { config, clean, same, sha256, hmac, cookies, setCookie, UserError, limited, hits, EMAIL_RE };
