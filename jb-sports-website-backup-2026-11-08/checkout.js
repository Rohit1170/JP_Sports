/* Product page + checkout flow (address → payment → confirmation).
   Uses the store helpers from script.js: $, $$, inr, cart, byId, sizesFor, cartLines, cartSubtotal,
   addToCart, renderCart, productPic, toast, closeDrawers, store.
   Demo only: no payment gateway is called and card details are never stored. */

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const fmtDay = (d) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const lockScroll = (on) => { document.body.style.overflow = on ? "hidden" : ""; };

/* ---------- Product image gallery ----------
   Uses the product's extra photos from the admin panel when it has them; otherwise builds a set of
   views from the one photo (full shot + two close-up details) plus the sport's lifestyle photo. */
const gal = { shots: [], i: 0 };
function galleryFor(p) {
  const main = productImg(p);
  const extra = (p.images || []).filter(Boolean);
  if (extra.length) return [main, ...extra].map((src, i) => ({ src, label: i ? `View ${i + 1}` : "Product" }));
  const shots = [
    { src: main, label: "Product" },
    { src: main, label: "Close-up", origin: "24% 62%", scale: 1.9 },
    { src: main, label: "Detail", origin: "78% 42%", scale: 2.1 },
  ];
  const cat = catBySlug(p.sport);
  if (cat?.img && cat.img !== main) shots.push({ src: cat.img, label: "In action" });
  return shots;
}
const shotImg = (s, eager) => `<img src="${esc(s.src)}" alt="${esc(s.label)}" ${eager ? "" : 'loading="lazy"'} draggable="false"
  style="${s.scale ? `transform-origin:${s.origin};transform:scale(${s.scale})` : ""}" onerror="this.closest('[data-shot]')?.classList.add('is-broken')">`;
function renderGallery(p) {
  gal.shots = galleryFor(p); gal.i = 0;
  // the first view keeps the drawing fallback for products without a photo yet
  $("#galStage").innerHTML = gal.shots.map((s, i) => `<div class="gal__slide${i ? "" : " is-on"}" data-shot="${i}"><div class="gal__zoom">${i ? shotImg(s) : productPic(p)}</div></div>`).join("");
  $("#galThumbs").innerHTML = gal.shots.map((s, i) => `<button type="button" class="gal__thumb${i ? "" : " is-on"}" data-shot="${i}" aria-label="Show image ${i + 1}: ${esc(s.label)}">${shotImg(s, true)}</button>`).join("");
  $("#galCount").textContent = `1 / ${gal.shots.length}`;
  $("#gal").classList.toggle("is-single", gal.shots.length < 2);
  $("#gal").classList.remove("was-zoomed");
}
function showShot(i) {
  const n = gal.shots.length; if (n < 2) return;
  const next = (i + n) % n, dir = i > gal.i ? 1 : -1;
  gal.i = next;
  $$("#galStage .gal__slide").forEach((s, j) => { s.style.setProperty("--dir", dir); s.classList.toggle("is-on", j === next); });
  $$("#galThumbs .gal__thumb").forEach((t, j) => t.classList.toggle("is-on", j === next));
  $("#galThumbs .gal__thumb.is-on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  $("#galCount").textContent = `${next + 1} / ${n}`;
}
$("#galPrev").onclick = () => showShot(gal.i - 1);
$("#galNext").onclick = () => showShot(gal.i + 1);
$("#galThumbs").addEventListener("click", (e) => { const t = e.target.closest(".gal__thumb"); if (t) showShot(+t.dataset.shot); });
// hover zoom follows the cursor (mouse only); swipe left/right on touch screens
{
  const box = $("#gal");
  box.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = box.getBoundingClientRect();
    box.style.setProperty("--zx", `${((e.clientX - r.left) / r.width) * 100}%`);
    box.style.setProperty("--zy", `${((e.clientY - r.top) / r.height) * 100}%`);
    if (!e.target.closest(".gal__nav")) box.classList.add("is-zooming", "was-zoomed"); else box.classList.remove("is-zooming");
  });
  box.addEventListener("pointerleave", () => box.classList.remove("is-zooming"));
  let x0 = null;
  box.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") x0 = e.clientX; });
  box.addEventListener("pointerup", (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) showShot(gal.i + (dx < 0 ? 1 : -1)); });
}

/* ---------- Product page ---------- */
const pdp = $("#pdp");
let pdpProduct = null, pdpSize = "", pdpQty = 1;

function openProduct(id) {
  const p = byId(id);
  if (!p) return;
  pdpProduct = p; pdpSize = ""; pdpQty = 1;
  const off = p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
  renderGallery(p);
  $("#pdpCrumb").textContent = `Home / ${catBySlug(p.sport)?.name || "Sports"} / ${p.name}`;
  $("#pdpDesc").textContent = p.description || "";
  $("#pdpDesc").hidden = !p.description;
  $("#pdpTitle").textContent = p.name;
  // stable pseudo-rating per product so it doesn't change between opens
  const seed = [...p.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  $("#pdpRating").textContent = `${(4.1 + (seed % 8) / 10).toFixed(1)} · ${40 + (seed * 7) % 260} reviews`;
  $("#pdpPrice").innerHTML = `<span class="price__now">${inr(p.price)}</span>` +
    (off ? `<span class="price__mrp">MRP ${inr(p.mrp)}</span><span class="price__off">${off}% Off</span>` : "");
  $("#pdpTax").textContent = `Inclusive of all taxes · or ${inr(Math.round(p.price / 3))}/month on No-Cost EMI`;
  const sizes = sizesFor(p);
  $("#pdpSizeWrap").hidden = !sizes.length;
  $("#pdpSizes").innerHTML = sizes.map((s) => `<button type="button" class="size" role="radio" aria-checked="false" data-size="${s}">${s}</button>`).join("");
  $("#pdpSizeErr").textContent = "";
  $("#pdpQty").textContent = pdpQty;
  $("#pdpPinMsg").textContent = "";
  const left = stockOf(p.id);
  $("#pdpAdd").disabled = $("#pdpBuy").disabled = left <= 0;
  $("#pdpBuy").textContent = left <= 0 ? "Sold out" : "Buy now";
  $("#pdpTax").textContent += left <= 0 ? " · Currently sold out" : left <= 5 ? ` · Hurry, only ${left} left` : "";
  closeDrawers();
  pdp.hidden = false; lockScroll(true);
  track("pdp", p.id);
}
function closeProduct() { pdp.hidden = true; lockScroll(false); }

$("#pdpSizes").addEventListener("click", (e) => {
  const b = e.target.closest(".size");
  if (!b) return;
  pdpSize = b.dataset.size;
  $$(".size", e.currentTarget).forEach((x) => x.setAttribute("aria-checked", x === b));
  $("#pdpSizeErr").textContent = "";
});
$("#pdpMinus").onclick = () => { pdpQty = Math.max(1, pdpQty - 1); $("#pdpQty").textContent = pdpQty; };
$("#pdpPlus").onclick = () => { pdpQty = Math.min(10, Math.max(1, stockOf(pdpProduct.id)), pdpQty + 1); $("#pdpQty").textContent = pdpQty; };

function pdpReady() {
  if (sizesFor(pdpProduct).length && !pdpSize) {
    $("#pdpSizeErr").textContent = "Please select a size";
    $("#pdpSizes").classList.remove("shake"); void $("#pdpSizes").offsetWidth; $("#pdpSizes").classList.add("shake");
    return false;
  }
  return true;
}
$("#pdpAdd").onclick = (e) => {
  if (!pdpReady()) return;
  const btn = e.currentTarget;
  btn.classList.add("is-busy");
  setTimeout(() => {
    btn.classList.remove("is-busy");
    addToCart(pdpProduct.id, pdpSize, pdpQty);
    toast(`Added “${pdpProduct.name}”${pdpSize ? ` (${pdpSize})` : ""} to cart`);
    closeProduct();
  }, 600);
};
$("#pdpBuy").onclick = () => {
  if (!pdpReady()) return;
  addToCart(pdpProduct.id, pdpSize, pdpQty);
  closeProduct();
  openCheckout();
};
$("#pdpPinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const pin = $("#pdpPin").value.trim();
  $("#pdpPinMsg").innerHTML = /^[1-9]\d{5}$/.test(pin)
    ? `✅ Delivery to <b>${pin}</b> by <b>${fmtDay(addDays(5))}</b> · Cash on delivery available`
    : `<span class="err">Enter a valid 6-digit pincode</span>`;
});
pdp.addEventListener("click", (e) => { if (e.target.closest("[data-pdp-close]")) closeProduct(); });

// Clicking a product's photo or name opens its page
document.addEventListener("click", (e) => {
  if (e.target.closest("button")) return;
  const hit = e.target.closest(".card__media, .card__title");
  if (!hit) return;
  const card = hit.closest(".card");
  $("#search").hidden = true;
  openProduct(card.dataset.id);
});

/* ---------- Checkout ---------- */
const checkout = $("#checkout");
// coupons are managed in the admin panel (Coupons page)
const COUPONS = Object.fromEntries(CONTENT.coupons.filter((c) => c.active).map((c) => [c.code.toUpperCase(), {
  label: c.type === "percent" ? `${c.value}% off` : `₹${c.value} off${c.min ? ` on ${inr(c.min)}+` : ""}`,
  calc: (sub) => (sub < (c.min || 0) ? 0 : c.type === "percent" ? Math.round(sub * c.value / 100) : Math.min(sub, c.value)),
  min: c.min || 0,
}]));
const order = { address: null, speed: "standard", coupon: "", step: "address" };

function totals() {
  const sub = cartSubtotal();
  const discount = order.coupon ? COUPONS[order.coupon].calc(sub) : 0;
  const shipping = (sub >= FREE_SHIP ? 0 : 79) + (order.speed === "express" ? 149 : 0);
  return { sub, discount, shipping, total: Math.max(0, sub - discount + shipping) };
}

function renderSummary() {
  const lines = cartLines(), t = totals();
  const done = order.step === "done";
  $("#orderSummary").innerHTML = `
    <div class="co-card">
      <h3>Order summary <small>(${lines.reduce((a, l) => a + l.qty, 0)} items)</small></h3>
      <ul class="sum-items">${lines.map((l) => `
        <li><span class="sum-items__img">${productPic(l.p)}<b>${l.qty}</b></span>
          <span class="sum-items__name">${l.p.name}${l.size ? `<small>Size ${l.size}</small>` : ""}</span>
          <span>${inr(l.p.price * l.qty)}</span></li>`).join("")}</ul>
      ${done ? "" : `<form class="coupon" id="couponForm" novalidate>
        <input id="couponInput" placeholder="Coupon code" value="${order.coupon}" aria-label="Coupon code" ${order.coupon ? "disabled" : ""}>
        ${order.coupon ? `<button type="button" class="link-arrow" id="couponRemove">Remove</button>` : `<button class="link-arrow" type="submit">Apply</button>`}
      </form>
      <p class="coupon__hint" id="couponMsg">${order.coupon ? `✅ ${order.coupon} applied — ${COUPONS[order.coupon].label}` : "Try <b>JB10</b> for 10% off"}</p>`}
      <dl class="sum-rows">
        <div><dt>Subtotal</dt><dd>${inr(t.sub)}</dd></div>
        ${t.discount ? `<div class="sum-rows__save"><dt>Coupon (${order.coupon})</dt><dd>−${inr(t.discount)}</dd></div>` : ""}
        <div><dt>Delivery${order.speed === "express" ? " (express)" : ""}</dt><dd>${t.shipping ? inr(t.shipping) : "<span class='free'>FREE</span>"}</dd></div>
        <div class="sum-rows__total"><dt>Total</dt><dd>${inr(t.total)}</dd></div>
      </dl>
      <p class="sum-secure">🔒 Safe &amp; secure checkout</p>
    </div>`;
  if (!done) $("#payBtn").textContent = payLabel();
}

$("#orderSummary").addEventListener("submit", (e) => {
  if (e.target.id !== "couponForm") return;
  e.preventDefault();
  const code = $("#couponInput").value.trim().toUpperCase();
  const c = COUPONS[code];
  if (!c) { $("#couponMsg").innerHTML = `<span class="err">“${code || "…"}” isn’t a valid code</span>`; return; }
  if (c.min && cartSubtotal() < c.min) { $("#couponMsg").innerHTML = `<span class="err">${code} needs a cart of ${inr(c.min)} or more</span>`; return; }
  order.coupon = code; renderSummary(); toast(`🎉 ${code} applied`);
});
$("#orderSummary").addEventListener("click", (e) => {
  if (e.target.id === "couponRemove") { order.coupon = ""; renderSummary(); }
});

function goStep(step) {
  order.step = step;
  $$(".co-step").forEach((s) => (s.hidden = s.dataset.step !== step));
  const idx = ["address", "payment", "done"].indexOf(step);
  $$("#steps li").forEach((li, i) => { li.classList.toggle("is-active", i === idx); li.classList.toggle("is-done", i < idx); });
  checkout.classList.toggle("is-complete", step === "done");
  renderSummary();
  checkout.scrollTo({ top: 0 });
}

function openCheckout() {
  if (!cartLines().length) { toast("Your cart is empty"); return; }
  closeDrawers();
  $("#stdEta").textContent = `Arrives ${fmtDay(addDays(4))} – ${fmtDay(addDays(6))}`;
  $("#expEta").textContent = `Arrives by ${fmtDay(addDays(2))}`;
  checkout.hidden = false; lockScroll(true);
  track("checkout");
  goStep(order.address ? "payment" : "address");
  updateStdFee();
  dispatchEvent(new CustomEvent("jb:checkout-open")); // account.js fills in saved details
}
function closeCheckout() {
  if (!$("#processing").hidden) return;
  checkout.hidden = true; lockScroll(false);
  if (order.step === "done") resetOrder();
}
$("#checkoutBtn").onclick = openCheckout;
$("#checkoutClose").onclick = closeCheckout;
$("#steps").addEventListener("click", (e) => {
  const li = e.target.closest("li.is-done");
  if (li && order.step !== "done") goStep(li.dataset.step);
});
checkout.addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) goStep(g.dataset.goto); });

function updateStdFee() { $("#stdFee").innerHTML = cartSubtotal() >= FREE_SHIP ? "<span class='free'>FREE</span>" : "₹79"; }

/* Inline validation: each rule returns an error message or "" */
function showErrors(form, errors) {
  $$(".field", form).forEach((f) => { f.classList.remove("has-error"); $(".field-error", f)?.remove(); });
  let first = null;
  for (const [name, msg] of Object.entries(errors)) {
    if (!msg) continue;
    const input = form.elements[name];
    const field = input.closest(".field");
    field.classList.add("has-error");
    field.insertAdjacentHTML("beforeend", `<small class="field-error">${msg}</small>`);
    first = first || input;
  }
  if (first) first.focus();
  return !first;
}

const addressForm = $("#addressForm");
addressForm.elements.phone.addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")));
addressForm.elements.pin.addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")));
addressForm.addEventListener("change", (e) => {
  if (e.target.name === "speed") { order.speed = e.target.value; renderSummary(); }
});
addressForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = addressForm.elements;
  const v = (n) => f[n].value.trim();
  const ok = showErrors(addressForm, {
    name: v("name").length < 2 ? "Enter your full name" : "",
    phone: /^[6-9]\d{9}$/.test(v("phone")) ? "" : "Enter a valid 10-digit mobile number",
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email")) ? "" : "Enter a valid email",
    pin: /^[1-9]\d{5}$/.test(v("pin")) ? "" : "Enter a valid 6-digit pincode",
    city: v("city") ? "" : "Enter your city",
    line1: v("line1").length < 4 ? "Enter your house no. and street" : "",
    state: v("state") ? "" : "Select your state",
  });
  if (!ok) return;
  order.address = { name: v("name"), phone: v("phone"), email: v("email"), pin: v("pin"), city: v("city"), line1: v("line1"), line2: v("line2"), state: v("state"), type: f.type.value };
  const a = order.address;
  $("#deliverTo").innerHTML = `<b>${a.name}</b> <span class="tag">${a.type}</span><br>${a.line1}${a.line2 ? ", " + a.line2 : ""}, ${a.city}, ${a.state} – ${a.pin}<br>📞 ${a.phone}`;
  goStep("payment");
});

/* ---------- Payment ---------- */
const payForm = $("#payForm");
let upiApp = "";
const method = () => payForm.elements.method.value;
function payLabel() {
  const t = totals().total;
  return method() === "cod" ? `Place order · ${inr(t)}` : `Pay ${inr(t)}`;
}
payForm.addEventListener("change", (e) => {
  if (e.target.name !== "method") return;
  $$(".paymethod__panel", payForm).forEach((p) => (p.hidden = p.dataset.panel !== method()));
  $("#payBtn").textContent = payLabel();
});
$("#upiApps").addEventListener("click", (e) => {
  const b = e.target.closest(".upi-app");
  if (!b) return;
  upiApp = upiApp === b.dataset.app ? "" : b.dataset.app;
  $$(".upi-app").forEach((x) => x.classList.toggle("is-on", x.dataset.app === upiApp));
  showErrors(payForm, {});
});

// Card input helpers: group digits, show the network, format expiry
const cardBrand = (n) => /^4/.test(n) ? "VISA" : /^(5[1-5]|2[2-7])/.test(n) ? "MASTERCARD" : /^3[47]/.test(n) ? "AMEX" : /^(60|65|81|82|508)/.test(n) ? "RUPAY" : "";
payForm.elements.cardNo.addEventListener("input", (e) => {
  const d = e.target.value.replace(/\D/g, "").slice(0, 19);
  e.target.value = d.replace(/(.{4})/g, "$1 ").trim();
  $("#cardBrand").textContent = cardBrand(d);
});
payForm.elements.cardExp.addEventListener("input", (e) => {
  const d = e.target.value.replace(/\D/g, "").slice(0, 4);
  e.target.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
});
payForm.elements.cardCvv.addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")));
const luhn = (num) => [...num].reverse().reduce((s, ch, i) => { let n = +ch; if (i % 2) { n *= 2; if (n > 9) n -= 9; } return s + n; }, 0) % 10 === 0;
function expiryOk(v) {
  const m = /^(\d{2})\/(\d{2})$/.exec(v); if (!m) return false;
  const mm = +m[1], yy = 2000 + +m[2]; if (mm < 1 || mm > 12) return false;
  return new Date(yy, mm, 1) > new Date();
}

payForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = payForm.elements, m = method();
  let errors = {};
  if (m === "upi" && !upiApp) errors.upi = /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(f.upi.value.trim()) ? "" : "Pick a UPI app or enter a valid UPI ID (e.g. name@okbank)";
  if (m === "card") {
    const n = f.cardNo.value.replace(/\s/g, "");
    errors = {
      cardNo: n.length >= 13 && luhn(n) ? "" : "Enter a valid card number",
      cardName: f.cardName.value.trim().length >= 2 ? "" : "Enter the name on the card",
      cardExp: expiryOk(f.cardExp.value) ? "" : "Enter a valid future expiry (MM/YY)",
      cardCvv: /^\d{3,4}$/.test(f.cardCvv.value) ? "" : "Enter the 3 or 4-digit CVV",
    };
  }
  if (m === "netbanking") errors.bank = f.bank.value ? "" : "Select your bank";
  if (!showErrors(payForm, errors)) return;

  const label = m === "upi" ? `UPI${upiApp ? ` · ${upiApp}` : ` · ${f.upi.value.trim()}`}`
    : m === "card" ? `${cardBrand(f.cardNo.value.replace(/\s/g, "")) || "Card"} •••• ${f.cardNo.value.replace(/\s/g, "").slice(-4)}`
    : m === "netbanking" ? `Net banking · ${f.bank.value}` : "Cash on delivery";
  // card data is not kept anywhere: clear the fields before moving on
  ["cardNo", "cardName", "cardExp", "cardCvv"].forEach((n) => (f[n].value = ""));
  processPayment(m, label);
});

function processPayment(m, label) {
  const steps = m === "cod" ? ["Placing your order…", "Confirming with the store…"]
    : m === "upi" ? [`Sending request to ${upiApp || "your UPI app"}…`, "Waiting for approval…", "Payment received ✓"]
    : m === "card" ? ["Contacting your bank…", "Verifying with 3-D Secure…", "Payment approved ✓"]
    : ["Redirecting to your bank…", "Confirming payment…", "Payment received ✓"];
  const box = $("#processing"), text = $("#processingText");
  box.hidden = false;
  steps.forEach((s, i) => setTimeout(() => (text.textContent = s), i * 900));
  setTimeout(() => { box.hidden = true; placeOrder(m, label); }, steps.length * 900 + 300);
}

function placeOrder(m, label) {
  const t = totals(), a = order.address;
  const id = "JB" + Date.now().toString(36).toUpperCase().slice(-6);
  const eta = order.speed === "express" ? 2 : 5;
  order.placed = { id, total: t.total, method: label, lines: cartLines() };
  // save the order so it shows up in the admin panel, and take the items out of stock
  const record = {
    id, date: new Date().toISOString(), status: "placed",
    customer: { name: a.name, email: a.email, phone: a.phone, city: a.city, state: a.state, pin: a.pin, line1: a.line1, line2: a.line2 },
    items: cartLines().map((l) => ({ id: l.p.id, name: l.p.name, sport: l.p.sport, size: l.size, qty: l.qty, price: l.p.price })),
    subtotal: t.sub, discount: t.discount, shipping: t.shipping, total: t.total,
    method: label, coupon: order.coupon, speed: order.speed,
  };
  if (!PREVIEW_PARAM) { // orders placed inside the admin preview are not recorded
    JBData.placeOrder(record);
    Object.assign(DB.stock, JBData.load().stock);
  }
  dispatchEvent(new CustomEvent("jb:order", { detail: { record } })); // account.js: save address / offer an account
  $("#successTitle").textContent = m === "cod" ? "Order placed!" : "Payment successful!";
  $("#successSub").textContent = `Thank you, ${a.name.split(" ")[0]}! A confirmation has been sent to ${a.email}.`;
  $("#successMeta").innerHTML = `
    <div><small>Order ID</small><b>#${id}</b></div>
    <div><small>${m === "cod" ? "Pay on delivery" : "Amount paid"}</small><b>${inr(t.total)}</b></div>
    <div><small>Payment</small><b>${label}</b></div>
    <div><small>Arriving by</small><b>${fmtDay(addDays(eta))}</b></div>`;
  const track = [["Order placed", "Just now", true], ["Packed", fmtDay(addDays(1))], ["Shipped", fmtDay(addDays(order.speed === "express" ? 1 : 2))],
    ["Out for delivery", fmtDay(addDays(eta))], ["Delivered", `by ${fmtDay(addDays(eta))}`]];
  $("#track").innerHTML = track.map(([s, d, done]) => `<li class="${done ? "is-done" : ""}"><b>${s}</b><small>${d}</small></li>`).join("");
  goStep("done"); // renders the summary while the cart still holds the purchased items
  cart = {}; renderCart();
  $(".sum-rows").innerHTML = `<div class="sum-rows__total"><dt>${m === "cod" ? "To pay on delivery" : "Paid"}</dt><dd>${inr(t.total)}</dd></div>`;
}

function resetOrder() {
  order.coupon = ""; order.speed = "standard"; order.step = "address"; order.placed = null;
  payForm.reset(); upiApp = ""; $$(".upi-app").forEach((x) => x.classList.remove("is-on"));
  $$(".paymethod__panel", payForm).forEach((p) => (p.hidden = p.dataset.panel !== "upi"));
  addressForm.elements.speed.value = "standard";
}
$("#continueShopping").onclick = () => { closeCheckout(); scrollTo({ top: 0, behavior: "smooth" }); };

document.addEventListener("keydown", (e) => {
  if (!pdp.hidden && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.target.closest("input, textarea")) { showShot(gal.i + (e.key === "ArrowRight" ? 1 : -1)); return; }
  if (e.key !== "Escape") return;
  if (!pdp.hidden) closeProduct();
  else if (!checkout.hidden) closeCheckout();
});
