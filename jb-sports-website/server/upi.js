/* UPI payments straight to the store's UPI ID (no gateway, no fees).

   1. Customer chooses UPI → the order is created as "pending" (awaiting payment) and its stock is held.
   2. The site shows a QR / "open UPI app" link with the exact amount and order number.
   3. After paying, the customer enters the 12-digit UPI reference (UTR) → payment "submitted".
   4. The admin finds that amount + UTR in the bank/UPI app → Confirm (order becomes "placed")
      or Not received (order cancelled, stock returned).
   5. Orders still awaiting payment when the hold time runs out are cancelled automatically.

   Plain UPI can't tell the server that money arrived; that needs a gateway (Razorpay etc.) or a bank API.
   That's why step 4 is a person checking the bank app. Never ship on a screenshot. */
"use strict";
const QRCode = require("qrcode");
const { clean, same, UserError, limited } = require("./config");
const Stock = require("./stock");

const VPA_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;
const UTR_RE = /^\d{12}$/;
const DEFAULT_HOLD_MINUTES = 120;

/* Admin → Payments (the design's page) sets the UPI ID, the name shown and, optionally, an uploaded scanner (the
   shop's own QR image). Like the homepage, they're edited in the draft and reach customers when published, so the
   server reads the PUBLISHED copy (content.live.payments). The hold time stays in Admin → Settings. */
const IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
function settings(d) {
  const p = d.content?.live?.payments || {}, u = d.settings?.upi || {};
  const id = clean(p.upiId, 100), qrImg = typeof p.qrImg === "string" && p.qrImg.length < 4e6 && IMG_RE.test(p.qrImg) ? p.qrImg : "";
  return {
    enabled: VPA_RE.test(id) || !!qrImg,
    id: VPA_RE.test(id) ? id : "",
    name: clean(p.payee, 50) || "JB Sports",
    qrImg,
    holdMinutes: Math.min(1440, Math.max(1, Math.round(+u.holdMinutes || DEFAULT_HOLD_MINUTES))),
  };
}
// UPI details saved before the Payments page existed (Admin → Settings) carry over to it once
function migrate(d) {
  if (d.content.live.payments) return false;
  const u = d.settings?.upi || {}, p = { upiId: VPA_RE.test(clean(u.id, 100)) ? clean(u.id, 100) : "", payee: clean(u.name, 50) || "JB Sports", qrImg: "" };
  d.content.live.payments = { ...p };
  d.content.draft.payments = d.content.draft.payments || { ...p };
  return true;
}

// standard UPI deep link; apps lock the amount when "am" is given. No "tr"/"mc": those mark a merchant
// account and make payments to a regular UPI ID fail in some apps.
const payLink = (o) => `upi://pay?pa=${o.upi.id}&pn=${encodeURIComponent(o.upi.name)}&am=${o.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`JB Sports order ${o.id}`)}`;

let currentDb = () => null;
async function payInfo(o) {
  const link = o.upi.id ? payLink(o) : "";
  // the uploaded scanner when there is one (customer types the amount), otherwise a QR with the amount filled in
  const s = o.upi.scanner && currentDb() ? settings(currentDb()) : null, qrImg = s?.qrImg || "";
  return {
    orderId: o.id, amount: o.total, payee: o.upi.name, upiId: o.upi.id, link, qrImg,
    qr: !qrImg && link ? await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0a2540", light: "#ffffff" } }) : "",
    holdUntil: o.holdUntil, status: o.status, paymentStatus: o.paymentStatus, utr: o.utr || "",
  };
}

function mount(app, { db, store, log, currentUser }) {
  currentDb = db;
  if (migrate(db())) store.save();
  // items go back into stock, to their size where the shop counts sizes (a negative sign takes them out again)
  const restock = (o, sign = 1) => Stock.restock(db().stock, o.items.map((l) => ({ ...l, qty: sign * l.qty })));
  const findOwned = (req, res, id, token) => {
    const o = db().orders.find((x) => x.id === clean(id, 30));
    const user = currentUser(req, res);
    const mine = o && ((token && o.token && same(o.token, String(token))) || (user && (o.userId === user.public_id || (o.customer.email || "").toLowerCase() === user.email.toLowerCase())));
    if (!mine) throw new UserError("Order not found.", 404);
    return o;
  };
  const route = (fn) => (req, res) => Promise.resolve().then(() => fn(req, res)).catch((err) => {
    if (!(err instanceof UserError)) { console.error(err); return res.status(500).json({ error: "Something went wrong. Please try again." }); }
    res.status(err.status).json({ error: err.message, ...err.extra });
  });

  // QR and details again (customer reopened the page or comes from "My orders")
  app.post("/api/orders/pay-info", route(async (req, res) => {
    const o = findOwned(req, res, req.body?.id, req.body?.token);
    if (o.payment !== "upi") throw new UserError("This order isn't paid by UPI.");
    res.json(await payInfo(o));
  }));

  // customer says they've paid and gives the UPI reference number
  app.post("/api/orders/utr", route(async (req, res) => {
    if (limited("u" + req.ip, 20, 15 * 60e3)) throw new UserError("Too many tries. Wait a few minutes.", 429);
    const o = findOwned(req, res, req.body?.id, req.body?.token);
    const utr = clean(req.body?.utr, 30).replace(/\s/g, "");
    if (o.payment !== "upi") throw new UserError("This order isn't paid by UPI.");
    if (o.status === "cancelled") throw new UserError("This order was cancelled because payment wasn't received in time. Please place a new order. If you did pay, contact us with your UPI reference.");
    if (o.paymentStatus === "paid") throw new UserError("This payment is already confirmed.");
    if (!UTR_RE.test(utr)) throw new UserError("Enter the 12-digit UPI reference number (UTR) from your payment app.");
    if (db().orders.some((x) => x.id !== o.id && x.utr === utr)) throw new UserError("That reference number is already used on another order. Please check it.");
    Object.assign(o, { utr, paymentStatus: "submitted", submittedAt: new Date().toISOString() });
    db().incomingRev++; // tells the admin panel there's something new to look at
    log(`UPI payment to check: #${o.id}, ₹${o.total.toLocaleString("en-IN")}, ref ${utr}`, "order");
    store.save();
    res.json(await payInfo(o));
  }));

  // admin: payment found in the bank app (confirm), or not (reject: cancel and return the stock)
  app.post("/api/admin/orders/:id/payment", route((req, res) => {
    const o = db().orders.find((x) => x.id === req.params.id);
    if (!o || o.payment !== "upi") throw new UserError("Order not found.", 404);
    // a payment that arrived after the hold ran out can still be confirmed: its items are taken out of stock again
    const late = o.status === "cancelled" && o.paymentStatus === "expired" && req.body?.action === "confirm";
    if (o.status !== "pending" && !late) throw new UserError(`This order is already ${o.status}.`);
    const now = new Date().toISOString();
    if (req.body?.action === "confirm") {
      if (late) restock(o, -1);
      Object.assign(o, { status: "placed", paymentStatus: "paid", paidAt: now });
      log(`Payment confirmed for #${o.id} (₹${o.total.toLocaleString("en-IN")})`);
    } else if (req.body?.action === "reject") {
      Object.assign(o, { status: "cancelled", paymentStatus: "not received", cancelledAt: now });
      restock(o);
      log(`Payment not received for #${o.id}: order cancelled, stock returned`);
    } else throw new UserError("Unknown action.");
    store.save();
    res.json({ ok: true });
  }));

  // cancel orders nobody paid for in time (ones with a reference number wait for the admin instead)
  setInterval(() => {
    const now = Date.now();
    let n = 0;
    db().orders.forEach((o) => {
      if (o.status === "pending" && o.paymentStatus === "awaiting" && Date.parse(o.holdUntil) < now) {
        Object.assign(o, { status: "cancelled", paymentStatus: "expired", cancelledAt: new Date().toISOString() });
        restock(o); n++;
        log(`Order #${o.id} cancelled: UPI payment not made in time, stock returned`);
      }
    });
    if (n) { db().incomingRev++; store.save(); } // the admin panel reloads and sees the cancellations
  }, 30e3).unref();
}

module.exports = { settings, payInfo, mount, VPA_RE };
