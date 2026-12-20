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
  $("#pdpTax").textContent = "Inclusive of all taxes";
  // jersey style (sleeve · neck) under the title
  let styleEl = $("#pdpStyle");
  if (!styleEl) { styleEl = document.createElement("p"); styleEl.id = "pdpStyle"; styleEl.className = "pdp__style"; $("#pdpTitle").after(styleEl); }
  styleEl.textContent = styleOf(p); styleEl.hidden = !styleOf(p);
  const sizes = sizesFor(p);
  $("#pdpSizeWrap").hidden = !sizes.length;
  // a size the shop doesn't have (no quantity entered) is shown but can't be picked
  $("#pdpSizes").innerHTML = sizes.map((s) => { const out = sizeStock(p.id, s) <= 0; return `<button type="button" class="size${out ? " is-out" : ""}" role="radio" aria-checked="false" data-size="${s}"${out ? ` disabled aria-disabled="true" title="Not available in ${s}"` : ""}>${s}</button>`; }).join("");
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
  if (!b || b.disabled) return;
  pdpSize = b.dataset.size;
  $$(".size", e.currentTarget).forEach((x) => x.setAttribute("aria-checked", x === b));
  const left = sizeStock(pdpProduct.id, pdpSize);
  pdpQty = Math.min(pdpQty, Math.max(1, left)); $("#pdpQty").textContent = pdpQty;
  $("#pdpSizeErr").textContent = countsSizes(pdpProduct.id) && left <= 5 ? `Only ${left} left in size ${pdpSize}` : "";
});
$("#pdpMinus").onclick = () => { pdpQty = Math.max(1, pdpQty - 1); $("#pdpQty").textContent = pdpQty; };
$("#pdpPlus").onclick = () => { pdpQty = Math.min(10, Math.max(1, sizeStock(pdpProduct.id, pdpSize)), pdpQty + 1); $("#pdpQty").textContent = pdpQty; };

function pdpReady() {
  if (sizesFor(pdpProduct).length && !pdpSize) {
    $("#pdpSizeErr").textContent = "Please select a size";
    $("#pdpSizes").classList.remove("shake"); void $("#pdpSizes").offsetWidth; $("#pdpSizes").classList.add("shake");
    return false;
  }
  // not more than the shop has (counting what's already in the cart)
  const left = sizeStock(pdpProduct.id, pdpSize), inCart = cart[cartKey(pdpProduct.id, pdpSize)] || 0;
  if (inCart + pdpQty > left) {
    $("#pdpSizeErr").textContent = left - inCart > 0 ? `Only ${left - inCart} more available${pdpSize ? ` in size ${pdpSize}` : ""}` : `You already have all we have${pdpSize ? ` in size ${pdpSize}` : ""} in your cart`;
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
// coupons are managed in the admin panel; the server checks each code, so the list is never sent to visitors
const couponRule = (c) => ({
  label: c.type === "percent" ? `${c.value}% off` : `₹${c.value} off${c.min ? ` on ${inr(c.min)}+` : ""}`,
  calc: (sub) => (sub < (c.min || 0) ? 0 : c.type === "percent" ? Math.round(sub * c.value / 100) : Math.min(sub, c.value)),
  min: c.min || 0,
});
const COUPONS = {}; // codes this visitor has applied
const order = { address: null, speed: "standard", coupon: "", step: "address", geo: null };
// quick home delivery near the store (set up in the admin); null when it's off
const QUICK = window.JB_BOOT?.delivery || null;
const quickFee = (sub) => (QUICK.freeAbove > 0 && sub >= QUICK.freeAbove ? 0 : QUICK.fee);

function totals() {
  const sub = cartSubtotal();
  const discount = order.coupon ? COUPONS[order.coupon].calc(sub) : 0;
  const shipping = order.speed === "local" && QUICK ? quickFee(sub) : (sub >= FREE_SHIP ? 0 : 79) + (order.speed === "express" ? 149 : 0);
  return { sub, discount, shipping, total: Math.max(0, sub - discount + shipping) };
}

function renderSummary() {
  // after a UPI order the cart is emptied, but the summary keeps showing what was ordered
  const lines = (order.step === "upi" || order.step === "done") && order.placed?.lines ? order.placed.lines : cartLines(), t = totals();
  const done = order.step === "done" || order.step === "upi"; // order already placed: no coupon box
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
      <p class="coupon__hint" id="couponMsg">${order.coupon ? `✅ ${order.coupon} applied: ${COUPONS[order.coupon].label}` : "Try <b>JB10</b> for 10% off"}</p>`}
      <dl class="sum-rows">
        <div><dt>Subtotal</dt><dd>${inr(t.sub)}</dd></div>
        ${t.discount ? `<div class="sum-rows__save"><dt>Coupon (${order.coupon})</dt><dd>−${inr(t.discount)}</dd></div>` : ""}
        <div><dt>Delivery${order.speed === "express" ? " (express)" : order.speed === "local" ? " (quick)" : ""}</dt><dd>${t.shipping ? inr(t.shipping) : "<span class='free'>FREE</span>"}</dd></div>
        <div class="sum-rows__total"><dt>Total</dt><dd>${inr(t.total)}</dd></div>
      </dl>
      <p class="sum-secure">🔒 Safe &amp; secure checkout</p>
    </div>`;
  if (!done) $("#payBtn").textContent = payLabel();
}

$("#orderSummary").addEventListener("submit", async (e) => {
  if (e.target.id !== "couponForm") return;
  e.preventDefault();
  const code = $("#couponInput").value.trim().toUpperCase();
  const msg = $("#couponMsg");
  if (!code) { msg.innerHTML = `<span class="err">Enter a coupon code</span>`; return; }
  msg.textContent = "Checking…";
  try { COUPONS[code] = couponRule(await JBData.checkCoupon(code)); }
  catch (err) { msg.innerHTML = `<span class="err">${esc(err.message)}</span>`; return; }
  const c = COUPONS[code];
  if (c.min && cartSubtotal() < c.min) { msg.innerHTML = `<span class="err">${esc(code)} needs a cart of ${inr(c.min)} or more</span>`; return; }
  order.coupon = code; renderSummary(); toast(`🎉 ${code} applied`);
});
$("#orderSummary").addEventListener("click", (e) => {
  if (e.target.id === "couponRemove") { order.coupon = ""; renderSummary(); }
});

function goStep(step) {
  order.step = step;
  $$(".co-step").forEach((s) => (s.hidden = s.dataset.step !== step));
  const idx = { address: 0, payment: 1, upi: 1, done: 2 }[step];
  $$("#steps li").forEach((li, i) => { li.classList.toggle("is-active", i === idx); li.classList.toggle("is-done", i < idx); });
  checkout.classList.toggle("is-complete", step === "done");
  checkout.classList.toggle("is-paying", step === "upi"); // phones: the pay box comes before the summary
  renderSummary();
  checkout.scrollTo({ top: 0 });
}

/* Only signed-in customers can order: checkout first sends guests to sign in (or join), then reopens
   with the same cart. The server enforces this too. Orders in the admin preview aren't recorded, so it skips this. */
let resumeCheckout = false;
function askSignIn(msg = "Sign in or create an account to place your order") {
  resumeCheckout = true;
  closeDrawers();
  checkout.hidden = true; lockScroll(false);
  toast(msg);
  location.hash = "#/account";
}
// account.js calls this once the customer is fully signed in (new accounts after giving their name)
function resumeAfterSignIn() {
  if (!resumeCheckout) return false;
  resumeCheckout = false;
  location.hash = "";
  openCheckout();
  return true;
}
addEventListener("hashchange", () => { if (!/^#\/account/.test(location.hash)) resumeCheckout = false; }); // they went elsewhere

function openCheckout() {
  if (!cartLines().length) { toast("Your cart is empty"); return; }
  if (!PREVIEW_PARAM && !JBData.user()?.name) { askSignIn(); return; }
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
  // leaving the UPI screen: the order stays reserved and can be paid later from My account
  if (order.step === "upi" && !confirm(`Your order #${order.placed?.id} is reserved while you pay.\n\nAlready paid? Stay and enter the UPI reference number.\nLeave now? You can pay later from My account → My orders, until the reservation ends.`)) return;
  checkout.hidden = true; lockScroll(false);
  if (order.step === "done" || order.step === "upi") resetOrder();
}
$("#checkoutBtn").onclick = openCheckout;
$("#checkoutClose").onclick = closeCheckout;
$("#steps").addEventListener("click", (e) => {
  const li = e.target.closest("li.is-done");
  if (li && order.step !== "done" && order.step !== "upi") goStep(li.dataset.step);
});
checkout.addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) goStep(g.dataset.goto); });

function updateStdFee() {
  $("#stdFee").innerHTML = cartSubtotal() >= FREE_SHIP ? "<span class='free'>FREE</span>" : "₹79";
  if (QUICK) {
    $("#quickOpt").hidden = false;
    $("#quickKm").textContent = `within ${QUICK.radiusKm} km`;
    $("#quickEta").textContent = `From our store to your door, ${QUICK.eta}`;
    $("#quickFee").innerHTML = quickFee(cartSubtotal()) ? inr(quickFee(cartSubtotal())) : "<span class='free'>FREE</span>";
  }
}

/* ---------- Quick home delivery: pin on the map, must be inside the delivery area ---------- */
let quickMap = null;
const STORE = QUICK && { lat: QUICK.lat, lng: QUICK.lng };
function quickState(pt) {
  const d = JBMap.km(STORE, pt), ok = d <= QUICK.radiusKm;
  order.geo = ok ? { lat: +pt.lat.toFixed(6), lng: +pt.lng.toFixed(6), km: d } : null;
  const s = $("#quickStatus");
  s.className = "quick__status " + (ok ? "is-ok" : "is-far");
  s.innerHTML = ok ? `✅ <b>${d.toFixed(1)} km</b> from our store. We deliver here ${esc(QUICK.eta)}.`
    : `🚫 This spot is <b>${d.toFixed(1)} km</b> away. Quick delivery is only within ${QUICK.radiusKm} km. Move the pin or choose standard / express delivery.`;
  $(".field-error", $("#quickBox"))?.remove();
  return ok;
}
// fill empty address fields from what's at the pin (the customer can still change them)
async function fillFromPin(pt) {
  const r = await JBMap.reverse(pt);
  if (!r) return;
  const f = addressForm.elements, p = JBMap.formParts(r.address);
  order.geo && (order.geo.label = r.label.slice(0, 200));
  if (!f.pin.value && /^[1-9]\d{5}$/.test(p.pin)) f.pin.value = p.pin;
  if (!f.city.value && p.city) f.city.value = p.city;
  if (!f.line2.value && p.area) f.line2.value = p.area;
  if (!f.state.value && p.state) { const o = [...f.state.options].find((x) => x.text.toLowerCase() === p.state.toLowerCase()); if (o) f.state.value = o.value; }
}
let quickLoading = null; // the map being built: a second call while it loads waits for it instead of building another
async function openQuick() {
  $("#quickBox").hidden = false;
  if (quickMap) { quickMap.resize(); return; }
  if (quickLoading) return quickLoading;
  $("#quickStatus").textContent = "Loading the map…";
  quickLoading = (async () => {
    try {
      quickMap = await JBMap.pinMap($("#quickMap"), {
        center: STORE, store: STORE, radiusKm: QUICK.radiusKm,
        onMove: (pt) => { if (quickState(pt)) fillFromPin(pt); },
      });
      quickMap.fit();
      $("#quickStatus").className = "quick__status";
      $("#quickStatus").textContent = "Tap the map or drag the pin to your exact door, or use your current location.";
    } catch (err) { $("#quickStatus").textContent = err.message; }
    finally { quickLoading = null; }
  })();
  return quickLoading;
}
if (QUICK) {
  $("#quickLocate").onclick = async () => {
    const b = $("#quickLocate"); b.classList.add("is-busy");
    try { const pt = await JBMap.myLocation(); if (!quickMap) await openQuick(); if (!quickMap) throw new Error("The map couldn't load. Check your connection and try again."); quickMap.set(pt, 17); }
    catch (err) { $("#quickStatus").className = "quick__status is-far"; $("#quickStatus").textContent = err.message; }
    b.classList.remove("is-busy");
  };
  let qt = 0;
  $("#quickSearch").addEventListener("input", (e) => {
    clearTimeout(qt);
    const q = e.target.value.trim(), box = $("#quickResults");
    if (q.length < 3) { box.hidden = true; return; }
    qt = setTimeout(async () => { // waits for a pause in typing (the free address service allows about one search a second)
      try {
        const found = await JBMap.search(q, STORE);
        box.innerHTML = found.length ? found.map((x, i) => { const d = JBMap.km(STORE, x); return `<button type="button" data-i="${i}"><span>${esc(x.label)}</span><small class="${d <= QUICK.radiusKm ? "ok" : "far"}">${d.toFixed(1)} km</small></button>`; }).join("") : `<p>No places found. Try a nearby landmark, or move the pin.</p>`;
        box.hidden = false;
        box.onclick = (ev) => { const b = ev.target.closest("button"); if (!b) return; const x = found[+b.dataset.i]; box.hidden = true; e.target.value = x.label.split(",").slice(0, 3).join(","); quickMap?.set(x, 17); };
      } catch (err) { box.innerHTML = `<p>${esc(err.message)}</p>`; box.hidden = false; }
    }, 700);
  });
}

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
  if (e.target.name === "speed") {
    order.speed = e.target.value; renderSummary();
    if (order.speed === "local") openQuick(); else $("#quickBox").hidden = true;
  }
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
  if (order.speed === "local" && !order.geo) {
    const box = $("#quickBox");
    $(".field-error", box)?.remove();
    box.insertAdjacentHTML("beforeend", `<small class="field-error">Put the pin on your door inside the ${QUICK.radiusKm} km delivery area, or choose another delivery option.</small>`);
    box.scrollIntoView({ block: "center", behavior: "smooth" });
    return;
  }
  order.address = { name: v("name"), phone: v("phone"), email: v("email"), pin: v("pin"), city: v("city"), line1: v("line1"), line2: v("line2"), state: v("state"), type: f.type.value };
  const a = order.address;
  $("#deliverTo").innerHTML = `<b>${a.name}</b> <span class="tag">${a.type}</span><br>${a.line1}${a.line2 ? ", " + a.line2 : ""}, ${a.city}, ${a.state} – ${a.pin}<br>📞 ${a.phone}`;
  goStep("payment");
});

/* ---------- Payment: UPI (to the store's own UPI ID) or cash on delivery ---------- */
const payForm = $("#payForm");
const PAY = window.JB_BOOT?.payments || { upi: false };
const method = () => payForm.elements.method.value;
// no UPI ID set in the admin yet: only cash on delivery is offered
if (!PAY.upi) {
  $("#upiMethod").hidden = true; $('[data-panel="upi"]').hidden = true;
  payForm.elements.method.value = "cod"; $('[data-panel="cod"]').hidden = false;
}
function payLabel() {
  const t = totals().total;
  return method() === "cod" ? `Place order · ${inr(t)}` : `Continue to pay ${inr(t)} by UPI`;
}
payForm.addEventListener("change", (e) => {
  if (e.target.name !== "method") return;
  $$(".paymethod__panel", payForm).forEach((p) => (p.hidden = p.dataset.panel !== method()));
  $("#payBtn").textContent = payLabel();
});

payForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const m = method(), btn = $("#payBtn");
  if (btn.classList.contains("is-busy")) return;
  btn.classList.add("is-busy");
  let r = null;
  try { r = await submitOrder(m); }
  catch (err) {
    btn.classList.remove("is-busy");
    if (err.status === 401) { await JBData.auth.logout(); askSignIn("Please sign in again to place your order"); return; } // session ended
    toast(err.message || "We couldn't place your order. Please try again.");
    renderCart(); renderSummary(); // shows any stock the server just reported
    return;
  }
  btn.classList.remove("is-busy");
  order.placed = { id: r.order.id, total: r.order.total, token: r.token, lines: cartLines() };
  dispatchEvent(new CustomEvent("jb:order", { detail: { record: r.order } })); // account.js: save address / offer an account
  if (m === "upi") showUpiPay(r.pay);
  else placeOrder(r.order);
});

// The server prices the order itself, checks stock and the coupon, and records it for the admin.
function submitOrder(m) {
  const a = order.address, t = totals();
  const payload = {
    items: cartLines().map((l) => ({ id: l.p.id, size: l.size, qty: l.qty })),
    customer: { name: a.name, email: a.email, phone: a.phone, city: a.city, state: a.state, pin: a.pin, line1: a.line1, line2: a.line2 },
    coupon: order.coupon, speed: order.speed, method: m, expectedTotal: t.total,
  };
  if (order.speed === "local") payload.geo = order.geo;
  if (!PREVIEW_PARAM) return JBData.placeOrder(payload);
  // orders placed inside the admin preview are not recorded
  const record = {
    id: "PREVIEW", date: new Date().toISOString(), status: m === "upi" ? "pending" : "placed", customer: payload.customer,
    items: cartLines().map((l) => ({ id: l.p.id, name: l.p.name, sport: l.p.sport, size: l.size, qty: l.qty, price: l.p.price })),
    subtotal: t.sub, discount: t.discount, shipping: t.shipping, total: t.total, method: m === "upi" ? "UPI" : "Cash on delivery", coupon: order.coupon, speed: order.speed,
  };
  const pay = { orderId: "PREVIEW", amount: t.total, payee: "JB Sports (preview)", upiId: "preview@upi", link: "#", qr: "<svg viewBox='0 0 10 10'><text x='1' y='6' font-size='2'>Preview</text></svg>", holdUntil: new Date(Date.now() + 36e5).toISOString() };
  return Promise.resolve({ order: record, token: "", pay });
}

/* ---------- UPI pay screen ---------- */
let upiTimer = 0;
const isPhone = matchMedia("(pointer: coarse)").matches;
// "Pay now" from My orders: reopen the pay screen for an order that's still waiting (the cart is left alone)
async function resumeUpiPayment(o) {
  let pay;
  try { pay = await JBData.payInfo(o.id); } catch (err) { toast(err.message); return; }
  if (pay.status !== "pending" || pay.paymentStatus !== "awaiting") { toast("This order doesn't need a payment any more"); return; }
  order.address = { ...o.customer }; order.speed = o.speed || "standard";
  order.placed = { id: o.id, total: o.total, token: "", lines: o.items.map((l) => ({ p: byId(l.id) || { id: l.id, name: l.name, price: l.price, art: "ball" }, size: l.size, qty: l.qty })) };
  closeDrawers();
  checkout.hidden = false; lockScroll(true);
  showUpiPay(pay, { keepCart: true });
}
function showUpiPay(pay, { keepCart = false } = {}) {
  order.pay = pay; order.resumed = keepCart;
  $("#upiPayee").textContent = pay.payee;
  $("#upiId").textContent = pay.upiId;
  $(".upi-pay__id").hidden = !pay.upiId; // scanner only, no UPI ID to copy
  $("#upiAmount").textContent = inr(pay.amount);
  // the shop's uploaded scanner (Admin → Payments), or the server's QR with the amount filled in
  const qr = $("#upiQr");
  qr.replaceChildren();
  if (pay.qrImg) { const img = new Image(); img.src = pay.qrImg; img.alt = "JB Sports UPI scanner"; qr.append(img); }
  else qr.innerHTML = pay.qr; // SVG made by our server
  $("#upiScanStep").innerHTML = pay.qrImg
    ? `Scan this code, enter <b>${inr(pay.amount)}</b> as the amount, and add <b>${esc(pay.orderId)}</b> in the note if your app allows`
    : "Scan this code. The amount and order number are already filled in";
  const open = $("#upiOpen");
  open.href = pay.link || "#";
  open.hidden = !isPhone || !pay.link; // on a computer, scanning the QR with a phone is the way
  // the design's app buttons: the same payment, opened straight in that app (BHIM takes the standard UPI link)
  const q = (pay.link || "").split("?")[1] || "", APPS = { gpay: "tez://upi/pay?", phonepe: "phonepe://pay?", paytm: "paytmmp://pay?", bhim: "upi://pay?" };
  $("#upiApps").hidden = open.hidden;
  $$("#upiApps [data-app]").forEach((a) => (a.href = APPS[a.dataset.app] + q));
  $(".upi-pay__qr").classList.toggle("is-secondary", isPhone && !!pay.link);
  $("#utrForm").reset(); showErrors($("#utrForm"), {});
  clearInterval(upiTimer);
  const tick = () => {
    const ms = Date.parse(pay.holdUntil) - Date.now();
    if (ms <= 0) { $("#upiHold").innerHTML = `<span class="err">Time's up. If you haven't paid, place the order again.</span>`; clearInterval(upiTimer); return; }
    const m = Math.floor(ms / 60e3), s = Math.floor((ms % 60e3) / 1000);
    $("#upiHold").textContent = `Your items are reserved for ${m ? `${m} min ` : ""}${String(s).padStart(2, "0")} s. Pay within this time.`;
  };
  tick(); upiTimer = setInterval(tick, 1000);
  goStep("upi"); // summary still lists the items
  if (!keepCart) { cart = {}; renderCart(); } // the order exists and its stock is held, so the cart is done
  $(".sum-rows").innerHTML = `<div class="sum-rows__total"><dt>To pay by UPI</dt><dd>${inr(pay.amount)}</dd></div>`;
}
$("#upiCopy").onclick = async () => {
  try { await navigator.clipboard.writeText($("#upiId").textContent); toast("UPI ID copied"); } catch { toast("Copy didn't work. Select the UPI ID and copy it."); }
};
const utrInput = $("#utrForm").elements.utr;
utrInput.addEventListener("input", () => (utrInput.value = utrInput.value.replace(/\D/g, "")));
$("#utrForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget, utr = utrInput.value.trim(), btn = form.querySelector("button");
  if (!showErrors(form, { utr: /^\d{12}$/.test(utr) ? "" : "Enter the 12-digit UPI reference number" })) return;
  if (PREVIEW_PARAM) { clearInterval(upiTimer); placeOrder({ ...order.pay, id: "PREVIEW", total: order.pay.amount, status: "pending", paymentStatus: "submitted", utr }); return; }
  btn.classList.add("is-busy");
  try {
    const info = await JBData.submitUtr(order.placed.id, order.placed.token, utr);
    clearInterval(upiTimer);
    placeOrder({ id: info.orderId, total: info.amount, status: info.status, paymentStatus: info.paymentStatus, utr });
  } catch (err) { showErrors(form, { utr: esc(err.message) }); }
  btn.classList.remove("is-busy");
});

/* ---------- Confirmation ---------- */
function placeOrder(record) {
  const a = order.address, id = record.id, total = record.total;
  const upiPaid = record.paymentStatus === "submitted";
  const eta = order.speed === "express" ? 2 : 5, quick = order.speed === "local" && QUICK;
  $("#successTitle").textContent = upiPaid ? "Payment submitted!" : "Order placed!";
  $("#successSub").textContent = upiPaid
    ? `Thank you, ${a.name.split(" ")[0]}! We're checking your UPI payment against our bank account. You can follow the order in My account.`
    : `Thank you, ${a.name.split(" ")[0]}! Keep ${inr(total)} ready for the delivery partner.`;
  $("#successMeta").innerHTML = `
    <div><small>Order ID</small><b>#${esc(id)}</b></div>
    <div><small>${upiPaid ? "Amount" : "Pay on delivery"}</small><b>${inr(total)}</b></div>
    <div><small>Payment</small><b>${upiPaid ? `UPI · ref ${esc(record.utr)}` : "Cash on delivery"}</b></div>
    <div><small>Arriving</small><b>${quick ? `Quick delivery, ${esc(QUICK.eta)}` : `by ${fmtDay(addDays(eta + (upiPaid ? 1 : 0)))}`}</b></div>`;
  const track = quick
    ? [[upiPaid ? "Payment submitted" : "Order placed", "Just now", true], ...(upiPaid ? [["Payment confirmed", "Usually within minutes"]] : []), ["Packed at our store", "Shortly"], ["Out for delivery", `${record.geo ? record.geo.km.toFixed(1) + " km to you" : "From our store"}`], ["Delivered", esc(QUICK.eta)]]
    : [[upiPaid ? "Payment submitted" : "Order placed", "Just now", true], ...(upiPaid ? [["Payment confirmed", "Usually within a few hours"]] : []),
    ["Packed", fmtDay(addDays(1))], ["Shipped", fmtDay(addDays(order.speed === "express" ? 1 : 2))], ["Delivered", `by ${fmtDay(addDays(eta))}`]];
  $("#track").innerHTML = track.map(([s, d, done]) => `<li class="${done ? "is-done" : ""}"><b>${s}</b><small>${d}</small></li>`).join("");
  goStep("done"); // renders the summary while the cart still holds the purchased items
  const tl = $("#trackThis"); if (tl) tl.href = `#/track/${encodeURIComponent(id)}`; // the Track order page (track.js)
  if (!order.resumed) { cart = {}; renderCart(); }
  $(".sum-rows").innerHTML = `<div class="sum-rows__total"><dt>${upiPaid ? "Paid by UPI (being checked)" : "To pay on delivery"}</dt><dd>${inr(total)}</dd></div>`;
}

function resetOrder() {
  clearInterval(upiTimer);
  order.coupon = ""; order.speed = "standard"; order.step = "address"; order.placed = null; order.pay = null; order.resumed = false;
  if (order.address && !order.address.type) order.address = null; // came from "Pay now": don't reuse as the checkout address
  payForm.reset();
  if (!PAY.upi) payForm.elements.method.value = "cod";
  $$(".paymethod__panel", payForm).forEach((p) => (p.hidden = p.dataset.panel !== method()));
  addressForm.elements.speed.value = "standard"; order.geo = null;
  $("#quickBox").hidden = true;
}
$("#continueShopping").onclick = () => { closeCheckout(); scrollTo({ top: 0, behavior: "smooth" }); };
$("#trackThis")?.addEventListener("click", () => closeCheckout());

document.addEventListener("keydown", (e) => {
  if (!pdp.hidden && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.target.closest("input, textarea")) { showShot(gal.i + (e.key === "ArrowRight" ? 1 : -1)); return; }
  if (e.key !== "Escape") return;
  if (!pdp.hidden) closeProduct();
  else if (!checkout.hidden) closeCheckout();
});
