/* JB Sports server: serves the website and admin panel, and owns all store data.
   The website gets published content and stock only. Orders are priced, stock-checked and
   coupon-checked here, never trusted from the browser. The admin panel needs a password;
   customers sign in with a code sent to their email (server/auth.js, stored in SQLite).
   Start with:  npm start   (settings in .env, see .env.example) */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const { config, clean, same, cookies, setCookie, UserError, limited, hits, EMAIL_RE } = require("./config");
require("./db"); // opens the database and applies migrations before anything else runs
const store = require("./store");
const { auth, account, currentUser, publicUser } = require("./auth");
const mailer = require("./mailer");
const adminAuth = require("./adminauth");
const upi = require("./upi");
const Seed = require("../public/seed.js");

const PUBLIC = path.join(__dirname, "..", "public");
const PORT = config.PORT;
const ADMIN_PASSWORD = config.ADMIN_PASSWORD;
const SESSION_HOURS = 12;
const STATUSES = ["placed", "packed", "shipped", "delivered", "cancelled"];
// cards and net banking need a payment gateway (Razorpay etc.); until then: UPI to our own ID, or cash on delivery
const METHODS = ["upi", "cod"];
const FREE_SHIP = 999, SHIP_FEE = 79, EXPRESS_FEE = 149;

store.load();
const db = () => store.db;

/* ---------- Helpers ---------- */
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const dayKey = Seed.dayKey;
const log = (msg, type = "info") => {
  const d = db();
  d.activity.unshift({ t: new Date().toISOString(), type, msg });
  d.activity = d.activity.slice(0, 60);
};

/* ---------- Admin session (signed cookie; a new admin password signs everyone out) ---------- */
const sign = (v) => crypto.createHmac("sha256", config.SECRET + adminAuth.sessionKey()).update(v).digest("base64url");
function isAdmin(req) {
  if (!adminAuth.isSetUp()) return false;
  const [exp, mac] = (cookies(req).jb_admin || "").split(".");
  return !!exp && !!mac && same(sign(exp), mac) && +exp > Date.now();
}
function setSession(req, res, on) {
  const exp = String(Date.now() + SESSION_HOURS * 3600e3);
  setCookie(req, res, "jb_admin", on ? `${exp}.${sign(exp)}` : "", { maxAge: on ? SESSION_HOURS * 3600 : 0, sameSite: "Strict" });
}
/* ---------- App ---------- */
const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1); // behind nginx / a hosting proxy
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN"); // the admin preview frames the site; nobody else can
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
// writes must come from our own pages
app.use("/api", (req, res, next) => {
  if (req.method === "GET") return next();
  const origin = req.headers.origin;
  let host = null;
  try { host = origin ? new URL(origin).host : req.headers.host; } catch {}
  if (host !== req.headers.host) return res.status(403).json({ error: "Not allowed" });
  next();
});
app.use(express.json({ limit: "25mb" }));

/* ---------- Pages: the server puts the starting data into the HTML ---------- */
const UNSAFE = new RegExp("[<" + String.fromCharCode(0x2028, 0x2029) + "]", "g"); // characters that could end a <script> early
const safeJSON = (v) => JSON.stringify(v).replace(UNSAFE, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
// coupon codes are checked by the server, never listed; payment details reach a customer only with their own order
const publicContent = (c) => ({ ...c, coupons: [], payments: undefined });
function page(file, bootData) {
  return (req, res) => {
    const html = fs.readFileSync(path.join(PUBLIC, file), "utf8")
      .replace("<!--JB_BOOT-->", `<script>window.JB_BOOT=${safeJSON(bootData(req))}</script>`);
    res.setHeader("Cache-Control", "no-store");
    res.type("html").send(html);
  };
}
const storeBoot = (req) => {
  const d = db(), live = publicContent(d.content.live);
  const draft = req.query.preview === "draft" && isAdmin(req) ? d.content.draft : live;
  const u = upi.settings(d);
  return { admin: false, user: publicUser(currentUser(req)), payments: { upi: u.enabled, holdMinutes: u.holdMinutes }, db: { content: { live, draft }, stock: d.stock } };
};
const adminBoot = (req) => (isAdmin(req) ? { admin: true, db: db(), incomingRev: db().incomingRev } : { admin: false, setup: !adminAuth.isSetUp(), needsPassword: !adminAuth.isSetUp() && !ADMIN_PASSWORD });
app.get(["/", "/index.html"], page("index.html", storeBoot));
app.get("/admin.html", page("admin.html", adminBoot));
app.get("/admin", (req, res) => res.redirect("/admin.html"));
// photos can be cached for a day; scripts and styles are re-checked on every load (cheap: unchanged files
// answer "304 Not Modified"), so an update reaches visitors straight away instead of after a cache expires
app.use(express.static(PUBLIC, {
  index: false,
  setHeaders: (res, file) => res.setHeader("Cache-Control", /\.(js|css|html)$/.test(file) ? "no-cache" : "public, max-age=86400"),
}));

/* ---------- Customer accounts (server/auth.js) ---------- */
app.use("/api/auth", auth);
app.use("/api/account", account);

/* ---------- Website API ---------- */
app.post("/api/track", (req, res) => {
  const { type, productId } = req.body || {};
  if (!["views", "pdp", "cart", "checkout"].includes(type) || limited("t" + req.ip, 300, 60e3)) return res.status(204).end();
  const a = db().analytics, k = dayKey();
  const day = (a.days[k] = a.days[k] || { views: 0, pdp: 0, cart: 0, checkout: 0 });
  day[type]++;
  const pid = clean(productId, 40);
  if (type === "pdp" && db().content.live.products.some((p) => p.id === pid)) a.products[pid] = (a.products[pid] || 0) + 1;
  store.save({ now: false });
  res.status(204).end();
});

const activeCoupon = (code) => db().content.live.coupons.find((c) => c.active && c.code.toUpperCase() === clean(code, 20).toUpperCase());
const couponDiscount = (c, sub) => (!c || sub < (c.min || 0) ? 0 : c.type === "percent" ? Math.round((sub * c.value) / 100) : Math.min(sub, c.value));
app.post("/api/coupons/check", (req, res) => {
  if (limited("c" + req.ip, 20, 60e3)) return res.status(429).json({ error: "Too many tries. Wait a minute and try again." });
  const c = activeCoupon(req.body?.code);
  if (!c) return res.status(404).json({ error: `“${clean(req.body?.code, 20).toUpperCase() || "…"}” isn’t a valid code` });
  res.json({ code: c.code.toUpperCase(), type: c.type, value: c.value, min: c.min || 0 });
});

function createOrder(body, user) {
  const d = db(), live = d.content.live;
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length || items.length > 30) throw new UserError("Your cart is empty.");
  const lines = [], want = {};
  for (const it of items) {
    const p = live.products.find((x) => x.id === clean(it.id, 40) && x.status !== "hidden");
    if (!p) throw new UserError("Something in your cart is no longer sold. Remove it and try again.");
    const qty = Math.floor(+it.qty);
    if (!(qty >= 1 && qty <= 10)) throw new UserError(`Choose between 1 and 10 of “${p.name}”.`);
    const sizes = Seed.SIZES[p.art] || [];
    const size = sizes.length ? clean(it.size, 10) : "";
    if (sizes.length && !sizes.includes(size)) throw new UserError(`Choose a size for “${p.name}”.`);
    want[p.id] = (want[p.id] || 0) + qty;
    lines.push({ id: p.id, name: p.name, sport: p.sport, size, qty, price: p.price });
  }
  const stockNow = () => Object.fromEntries(Object.keys(want).map((id) => [id, d.stock[id] ?? null]));
  for (const [id, n] of Object.entries(want)) {
    if (id in d.stock && d.stock[id] < n) {
      const name = live.products.find((p) => p.id === id).name;
      throw new UserError(d.stock[id] > 0 ? `Only ${d.stock[id]} of “${name}” left. Lower the quantity and try again.` : `Sorry, “${name}” just sold out.`, 409, { stock: stockNow() });
    }
  }

  const c = body.customer || {};
  const customer = { name: clean(c.name, 80), email: clean(c.email, 120), phone: clean(c.phone, 10), city: clean(c.city, 60), state: clean(c.state, 40), pin: clean(c.pin, 6), line1: clean(c.line1, 120), line2: clean(c.line2, 120) };
  if (customer.name.length < 2 || !/^[6-9]\d{9}$/.test(customer.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)
    || !/^[1-9]\d{5}$/.test(customer.pin) || !customer.city || customer.line1.length < 4 || !customer.state) throw new UserError("Please check your delivery details.");

  const method = METHODS.includes(body.method) ? body.method : null;
  if (!method) throw new UserError("Choose UPI or cash on delivery.");
  const upiSet = upi.settings(d);
  if (method === "upi" && !upiSet.enabled) throw new UserError("UPI payments aren't available right now. Please choose cash on delivery.");
  const speed = body.speed === "express" ? "express" : "standard";
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const coupon = body.coupon ? activeCoupon(body.coupon) : null;
  if (body.coupon && !coupon) throw new UserError(`The code ${clean(body.coupon, 20).toUpperCase()} has ended. Remove it and try again.`);
  if (coupon && subtotal < (coupon.min || 0)) throw new UserError(`${coupon.code} needs a cart of ${inr(coupon.min)} or more.`);
  const discount = couponDiscount(coupon, subtotal);
  const shipping = (subtotal >= FREE_SHIP ? 0 : SHIP_FEE) + (speed === "express" ? EXPRESS_FEE : 0);
  const total = Math.max(0, subtotal - discount + shipping);
  // the customer saw a total on screen; if prices changed since, show them the new one instead of charging it
  if (body.expectedTotal != null && Math.round(+body.expectedTotal) !== total) throw new UserError(`Prices have changed since you opened the store. Your new total is ${inr(total)}. Please refresh and check your cart.`, 409);

  let id;
  do { id = "JB" + Date.now().toString(36).slice(-5).toUpperCase() + crypto.randomBytes(2).toString("hex").toUpperCase(); } while (d.orders.some((o) => o.id === id));
  const now = Date.now();
  const order = {
    id, date: new Date(now).toISOString(), customer, items: lines, subtotal, discount, shipping, total,
    coupon: coupon ? coupon.code : "", speed, token: crypto.randomBytes(16).toString("hex"),
    // for the Track order page: expected delivery, and when each status was reached
    eta: new Date(now + (speed === "express" ? 2 : 5) * 864e5).toISOString(), history: { placed: new Date(now).toISOString() },
    userId: user ? user.public_id : null, // signed-in customer, if any
    payment: method,
    ...(method === "upi"
      // not an order to pack until the payment is confirmed; its stock is held until holdUntil
      ? { status: "pending", method: "UPI", paymentStatus: "awaiting", upi: { id: upiSet.id, name: upiSet.name, scanner: !!upiSet.qrImg }, holdUntil: new Date(now + upiSet.holdMinutes * 60e3).toISOString() }
      : { status: "placed", method: "Cash on delivery", paymentStatus: "due on delivery" }),
  };
  d.orders.unshift(order);
  for (const [pid, n] of Object.entries(want)) if (pid in d.stock) d.stock[pid] = Math.max(0, d.stock[pid] - n);
  d.incomingRev++;
  log(`New order #${id} from ${customer.name} — ${inr(total)}${method === "upi" ? " (awaiting UPI payment)" : ""}`, "order");
  store.save();
  return { order, stock: stockNow() };
}
const forCustomer = ({ token, ...o }) => o;
app.post("/api/orders", async (req, res) => {
  if (limited("o" + req.ip, 10, 10 * 60e3)) return res.status(429).json({ error: "Too many orders from this connection. Please try again later." });
  // only signed-in customers can order; the order goes to their verified email, whatever the form said
  const user = currentUser(req, res);
  if (!user) return res.status(401).json({ error: "Please sign in to place your order.", signIn: true });
  try {
    const body = req.body || {};
    const { order, stock } = createOrder({ ...body, customer: { ...(body.customer || {}), email: user.email } }, user);
    const pay = order.payment === "upi" ? await upi.payInfo(order) : null; // QR + link for the next screen
    res.status(201).json({ order: forCustomer(order), token: order.token, stock, pay });
  } catch (err) {
    if (!(err instanceof UserError)) { console.error(err); return res.status(500).json({ error: "We couldn't place your order. Please try again." }); }
    res.status(err.status).json({ error: err.message, ...err.extra });
  }
});
// "My orders": a signed-in customer sees every order on their verified email or account, on any device;
// a guest browser only sees the orders it placed (each comes with a private token)
app.post("/api/orders/mine", (req, res) => {
  const user = currentUser(req, res);
  if (user) {
    const email = user.email.toLowerCase();
    return res.json({ orders: db().orders.filter((o) => o.userId === user.public_id || (o.customer.email || "").toLowerCase() === email).map(forCustomer) });
  }
  const tokens = (Array.isArray(req.body?.tokens) ? req.body.tokens : []).slice(0, 50);
  const orders = tokens.map((t) => db().orders.find((o) => o.id === t?.id && o.token && same(o.token, t?.token))).filter(Boolean).map(forCustomer);
  res.json({ orders });
});
// Track order: anyone with the order number and the phone number or email used at checkout
app.post("/api/orders/track", (req, res) => {
  if (limited("k" + req.ip, 15, 10 * 60e3)) return res.status(429).json({ error: "Too many tries. Please wait a few minutes." });
  const id = clean(req.body?.id, 30).replace(/^#/, "").toUpperCase(), who = clean(req.body?.who, 120).toLowerCase();
  const last10 = (s) => String(s || "").replace(/\D/g, "").slice(-10);
  const o = id && who && db().orders.find((x) => x.id.toUpperCase() === id);
  const ok = o && (who.includes("@") ? (o.customer.email || "").toLowerCase() === who : last10(who).length === 10 && last10(o.customer.phone) === last10(who));
  // the same answer whether the order number or the contact detail was wrong, so order numbers can't be probed
  if (!ok) return res.status(404).json({ error: "We couldn't find an order with those details. Check the order number in your confirmation." });
  res.json({ order: forCustomer(o) });
});

/* ---------- Admin API ---------- */
// sign-in as in the design: first-time setup (needs ADMIN_PASSWORD from .env), email + password, reset with the recovery code
const authReply = (req, res, r, okStatus = 200) => {
  if (r.error) return res.status(r.status || 400).json({ error: r.error });
  hits.delete("l" + req.ip);
  setSession(req, res, true);
  res.status(okStatus).json(r.code ? { ok: true, code: r.code } : { ok: true });
};
const authLimited = (req, res) => {
  if (!limited("l" + req.ip, 10, 15 * 60e3)) return false;
  res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
  return true;
};
app.post("/api/admin/setup", (req, res) => {
  if (authLimited(req, res)) return;
  const email = clean(req.body?.email, 120), pw = String(req.body?.password || "");
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  const rule = adminAuth.pwRule(pw); if (rule) return res.status(400).json({ error: rule });
  authReply(req, res, adminAuth.setup(email, pw, req.body?.setupKey || ""), 201);
});
app.post("/api/admin/login", (req, res) => {
  if (authLimited(req, res)) return;
  authReply(req, res, adminAuth.login(clean(req.body?.email, 120), String(req.body?.password || "").slice(0, 200)));
});
app.post("/api/admin/reset", (req, res) => {
  if (authLimited(req, res)) return;
  const pw = String(req.body?.password || ""), rule = adminAuth.pwRule(pw);
  if (rule) return res.status(400).json({ error: rule });
  authReply(req, res, adminAuth.reset(clean(req.body?.code, 40), pw));
});
app.post("/api/admin/logout", (req, res) => { setSession(req, res, false); res.json({ ok: true }); });
app.use("/api/admin", (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: "Please sign in again" })));
app.get("/api/admin/ping", (req, res) => res.json({ incomingRev: db().incomingRev }));
app.get("/api/admin/db", (req, res) => res.json({ db: db(), incomingRev: db().incomingRev }));

/* ---------- UPI payments (server/upi.js): pay-info, reference number, admin confirm/reject, expiry ---------- */
upi.mount(app, { db, store, log, currentUser });

/* The admin sends its whole copy of the store plus "base" (the stock and order IDs that copy started from).
   Content, schemes and settings are the admin's to replace. Stock and orders are merged, so an order placed
   on the website while the admin was editing is never lost or "un-sold". */
app.put("/api/admin/db", (req, res) => {
  const inc = req.body?.db, base = req.body?.base || { stock: {}, orderIds: [] };
  const ok = inc && inc.content?.live && inc.content?.draft && Array.isArray(inc.orders) && inc.stock && typeof inc.stock === "object";
  if (!ok) return res.status(400).json({ error: "That data doesn't look like a JB Sports store" });
  const d = db();
  d.content = inc.content;
  d.campaigns = Array.isArray(inc.campaigns) ? inc.campaigns : d.campaigns;
  d.settings = { ...d.settings, ...(inc.settings || {}) };
  // stock: apply only what the admin changed since its base
  const ids = new Set([...Object.keys(inc.stock), ...Object.keys(base.stock || {})]);
  ids.forEach((id) => {
    const delta = (+inc.stock[id] || 0) - (+base.stock?.[id] || 0);
    if (!(id in inc.stock)) return;
    if (delta || !(id in d.stock)) d.stock[id] = Math.max(0, Math.round((+d.stock[id] || 0) + delta));
  });
  // orders: status changes and shipping details from the admin; removed only if the admin had seen them; new website orders kept
  const incOrders = new Map(inc.orders.map((o) => [o.id, o])), seen = new Set(base.orderIds || []);
  const stamp = (o, s) => ({ ...o, history: { placed: o.date, ...(o.history || {}), [s]: new Date().toISOString() } });
  d.orders = d.orders.filter((o) => incOrders.has(o.id) || !seen.has(o.id)).map((o) => {
    const x = incOrders.get(o.id);
    if (!x) return o;
    // courier, tracking number and tracking link, shown on the customer's Track order page
    const ship = { courier: clean(x.courier, 40), awb: clean(x.awb, 40), trackUrl: /^https?:\/\//i.test(clean(x.trackUrl, 300)) ? clean(x.trackUrl, 300) : "" };
    if (ship.courier !== (o.courier || "") || ship.awb !== (o.awb || "") || ship.trackUrl !== (o.trackUrl || "")) o = { ...o, ...ship };
    if (!STATUSES.includes(x.status) || x.status === o.status) return o;
    // unpaid UPI orders only move through the payment endpoints (confirm / reject); the admin may still cancel them
    if (o.status === "pending") return x.status === "cancelled" ? stamp({ ...o, status: "cancelled", paymentStatus: "cancelled" }, "cancelled") : o;
    return stamp({ ...o, status: x.status }, x.status);
  });
  const have = new Set(d.orders.map((o) => o.id));
  inc.orders.filter((o) => o?.id && !have.has(o.id)).forEach((o) => d.orders.push(o)); // restored from a backup
  d.orders.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (inc.analytics?.demo) d.analytics.demo = inc.analytics.demo;
  const act = new Map([...(inc.activity || []), ...d.activity].map((a) => [a.t + a.msg, a]));
  d.activity = [...act.values()].sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 60);
  store.save();
  res.json({ ok: true, incomingRev: d.incomingRev });
});
app.post("/api/admin/reset", (req, res) => { store.reset(); res.json({ ok: true }); });

app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") return res.status(413).json({ error: "That's too much data at once. Use smaller images." });
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

const server = app.listen(PORT, () => {
  console.log(`JB Sports is running: http://localhost:${PORT}  (admin: http://localhost:${PORT}/admin.html)`);
  if (!adminAuth.isSetUp() && !ADMIN_PASSWORD) console.warn("! ADMIN_PASSWORD is not set, so the admin sign-in can't be set up. Add it to .env.");
  if (!mailer.enabled) console.warn("! Email isn't set up (SMTP_HOST in .env), so sign-in codes are printed here instead of emailed.");
});
const stop = () => { store.flush(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 2000).unref(); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
