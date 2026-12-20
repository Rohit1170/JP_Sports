/* Track order (#/track or #/track/<orderId>): anyone can follow an order with its order number + the phone number
   (or email) used at checkout; signed-in shoppers see their own orders straight away. Shows a dated timeline
   (placed → packed → shipped → out for delivery → delivered), the expected delivery date, courier + tracking number
   set in the admin, the items and the delivery address. Orders come from the server: a signed-in shopper's own orders, or one order looked up with its
   number + phone/email (POST /api/orders/track). */
(() => {
  const page = document.getElementById("trackPage"); if (!page) return;
  const STEPS = [["placed", "Order placed", "We've got your order"], ["packed", "Packed", "Your gear is packed and labelled"], ["shipped", "Shipped", "On its way with the courier"],
    ["out", "Out for delivery", "Arriving today"], ["delivered", "Delivered", "Enjoy your game!"]];
  const RANK = { placed: 0, packed: 1, shipped: 2, delivered: 4, cancelled: -1 };
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    placed: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/>', packed: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    shipped: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>', out: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    delivered: '<path d="M20 6 9 17l-5-5"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  };
  const day = 86400000;
  const fmt = (iso, withTime) => new Date(iso).toLocaleString("en-IN", withTime ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } : { weekday: "short", day: "numeric", month: "short" });
  const digits = (s) => String(s || "").replace(/\D/g, "").slice(-10);
  const orders = () => JBData.myOrders() || [];   // signed-in shopper's orders (and ones placed in this browser), from the server
  const etaOf = (o) => o.eta || new Date(new Date(o.date).getTime() + (o.speed === "local" ? 0 : o.speed === "express" ? 2 : 5) * day).toISOString();
  let shown = null;   // the order on screen

  // when each step happened (admin timestamps), or a sensible estimate for older orders / steps still to come
  function timeline(o) {
    const h = o.history || {}, start = new Date(o.date).getTime(), eta = new Date(etaOf(o)).getTime(), r = RANK[o.status] ?? 0;
    const est = { placed: start, packed: start + (eta - start) * .2, shipped: start + (eta - start) * .4, out: eta - day * .4, delivered: eta };
    return STEPS.map(([k, label, note], i) => {
      const stepRank = k === "out" ? 3 : RANK[k];
      const done = o.status === "delivered" ? true : r >= stepRank && k !== "out";
      const at = h[k] || (done ? new Date(Math.min(est[k], Date.now())).toISOString() : new Date(est[k]).toISOString());
      return { k, label, note, done, at, now: !done && (i === 0 || (r >= 0 && (k === "out" ? r === 2 : stepRank === r + 1))) };
    });
  }
  function view(o) {
    const cancelled = o.status === "cancelled", delivered = o.status === "delivered", T = timeline(o), c = o.customer;
    const head = o.status === "pending" ? ["Waiting for payment confirmation", o.paymentStatus === "submitted" ? "We're matching your UPI reference with our bank account. This usually takes a few hours." : "Pay by UPI from My orders to confirm this order."]
      : cancelled ? [o.cancelledBy === "customer" ? "You cancelled this order" : "This order was cancelled", o.paymentStatus === "refund due" || o.paymentStatus === "refund check" ? "Your refund goes back to the same account in 5–7 working days." : o.payment === "upi" ? "If you paid online, the refund goes back to the same account in 5–7 working days." : "Nothing was charged."]
      : delivered ? ["Delivered", `Delivered on ${fmt(o.history?.delivered || etaOf(o))}. Enjoy your game!`]
      : o.status === "shipped" ? ["On the way", `Expected by ${fmt(etaOf(o))}`] : o.status === "packed" ? ["Packed and ready", `Expected by ${fmt(etaOf(o))}`] : ["Order confirmed", `Expected by ${fmt(etaOf(o))}`];
    const pct = cancelled ? 0 : delivered ? 100 : Math.max(6, (T.filter((s) => s.done).length - 1) / (T.length - 1) * 100 + 8);
    const wa = CONTENT.whatsapp || {}, num = String(wa.number || "").replace(/\D/g, "");
    return `<article class="trk-card" style="--p:${pct}%">
      <div class="trk-top">
        <div><span class="eyebrow">Order #${esc(o.id)}</span><h2>${head[0]}</h2><p>${head[1]}</p></div>
        ${cancelled ? "" : `<div class="trk-eta"><small>${delivered ? "Delivered" : "Arriving by"}</small><b>${new Date(delivered ? (o.history?.delivered || etaOf(o)) : etaOf(o)).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</b><small>${o.speed === "local" ? `Quick home delivery${o.quickEta ? ", " + esc(o.quickEta) : ""}` : o.speed === "express" ? "Express delivery" : "Standard delivery"}</small></div>`}
      </div>
      ${cancelled ? "" : `<div class="trk-bar" aria-hidden="true"><i></i></div>
      <ol class="trk-steps">${T.map((s, i) => `<li class="${s.done ? "is-done" : ""}${s.now ? " is-now" : ""}" style="--i:${i}"><span class="trk-dot">${ic(ICON[s.k])}</span><div><b>${s.label}</b><small>${s.done ? fmt(s.at, true) : s.now ? "Next" : `Expected ${fmt(s.at)}`}</small><em>${s.note}</em></div></li>`).join("")}</ol>`}
      ${o.awb || o.courier ? `<div class="trk-courier"><div><small>Courier</small><b>${esc(o.courier || "Courier")}</b></div><div><small>Tracking number</small><b class="mono">${esc(o.awb || "—")}</b>${o.awb ? `<button type="button" class="trk-copy" data-copy="${esc(o.awb)}" aria-label="Copy tracking number">${ic(ICON.copy)}</button>` : ""}</div>${o.trackUrl ? `<a class="btn btn--accent" href="${esc(o.trackUrl)}" target="_blank" rel="noopener">Track on ${esc(o.courier || "courier")} site</a>` : ""}</div>`
        : cancelled || delivered ? "" : `<p class="trk-wait">The courier and tracking number appear here as soon as your order ships.</p>`}
      <div class="trk-grid">
        <div><h4>Items</h4><ul class="trk-items">${o.items.map((l) => { const p = byId(l.id); return `<li>${p ? `<img src="${esc(productImg(p))}" alt="" onerror="this.remove()">` : `<span></span>`}<div><b>${esc(l.name)}</b><small>${l.size ? `Size ${esc(l.size)} · ` : ""}Qty ${l.qty}</small></div><b>${inr(l.price * l.qty)}</b></li>`; }).join("")}</ul></div>
        <div><h4>Delivering to</h4><p class="trk-addr"><b>${esc(c.name)}</b>${[c.line1, c.line2, c.city, `${c.state} – ${c.pin}`].filter(Boolean).map(esc).join(", ")}</p>
          <h4>Payment</h4><p class="trk-addr">${esc(o.method)}<br><b>${inr(o.total)}</b>${o.payment === "cod" || /cash on delivery/i.test(o.method) ? " · pay at delivery" : o.paymentStatus === "paid" ? " · paid" : " · payment being checked"}</p>
          ${window.JBCancel?.canCancel(o) && orders().some((x) => x.id === o.id) ? `<button type="button" class="btn btn--outline trk-help trk-cancel" data-cancel="${esc(o.id)}">Cancel order</button>` : ""}
          ${num.length >= 8 ? `<a class="btn btn--outline trk-help" href="https://wa.me/${num}?text=${encodeURIComponent(`Hi JB Sports! About my order #${o.id}…`)}" target="_blank" rel="noopener">Need help? Chat on WhatsApp</a>` : ""}</div>
      </div>
    </article>`;
  }
  function render(id) {
    document.title = "Track your order – JB Sports";
    const mine = orders();
    const pre = id ? orders().find((o) => o.id.toUpperCase() === id.toUpperCase()) : null;
    // your own orders open straight away; anyone else confirms the phone or email on the order
    shown = pre ? pre : shown && id && shown.id === id ? shown : null;
    page.innerHTML = `<div class="container trk">
      <div class="trk-head"><span class="eyebrow">Track order</span><h1>Where's my order?</h1><p>Enter your order number and the phone number or email you used at checkout.</p></div>
      <form class="trk-form" id="trkForm" novalidate>
        <label class="field"><span>Order number</span><input name="id" placeholder="e.g. JB4K2ZQ9" value="${esc(id || "")}" autocomplete="off" spellcheck="false" style="text-transform:uppercase"></label>
        <label class="field"><span>Phone or email</span><input name="who" placeholder="10-digit mobile or email" autocomplete="tel"></label>
        <button class="btn btn--accent" type="submit">${ic(ICON.search)}Track</button>
        <p class="trk-err" role="alert"></p>
      </form>
      <div id="trkOut">${shown ? view(shown) : ""}</div>
      ${mine.length ? `<div class="trk-mine"><h3>Your recent orders</h3><div>${mine.slice(0, 6).map((o) => `<a href="#/track/${esc(o.id)}" class="trk-chip${shown?.id === o.id ? " is-on" : ""}"><b>#${esc(o.id)}</b><small>${new Date(o.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${esc(o.status)}</small></a>`).join("")}</div></div>` : ""}
    </div>`;
    const form = page.querySelector("#trkForm");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const oid = form.id.value.trim().replace(/^#/, "").toUpperCase(), who = form.who.value.trim(), err = form.querySelector(".trk-err");
      if (!oid || !who) { err.textContent = "Enter the order number and your phone number or email."; return; }
      if (!who.includes("@") && digits(who).length !== 10) { err.textContent = "Enter the 10-digit mobile number or the email used at checkout."; return; }
      const btn = form.querySelector("button"); btn.disabled = true;
      let o = null;
      try { o = await JBData.trackOrder(oid, who); } catch (ex) { err.textContent = ex.message; return; } finally { btn.disabled = false; }
      err.textContent = ""; shown = o;
      if (location.hash !== `#/track/${o.id}`) history.replaceState(null, "", `#/track/${o.id}`);
      page.querySelector("#trkOut").innerHTML = view(o);
      page.querySelector("#trkOut").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    if (!shown) setTimeout(() => form[id ? "who" : "id"].focus(), 60);
  }
  page.addEventListener("click", (e) => {
    const cx = e.target.closest("[data-cancel]");
    if (cx && shown) { window.JBCancel?.ask(shown, (fresh) => { shown = fresh; const out = page.querySelector("#trkOut"); if (out) out.innerHTML = view(fresh); }); return; }
    const b = e.target.closest("[data-copy]"); if (!b) return;
    navigator.clipboard?.writeText(b.dataset.copy); toast?.("Tracking number copied");
  });
  // status / courier changes made in the admin (another tab) update the page live
  addEventListener("storage", (e) => {
    if (e.key !== JBData.KEY || !document.body.classList.contains("on-track")) return;
    if (!shown) { const id = location.hash.match(/^#\/track\/([\w-]+)/)?.[1]; if (id && orders().some((o) => o.id === id)) render(id); return; }   // their orders just arrived
    const fresh = orders().find((o) => o.id === shown.id);   // data.js refreshes "My orders" from the server and signals it like this
    if (fresh) { shown = fresh; const out = page.querySelector("#trkOut"); if (out) out.innerHTML = view(fresh); }
  });
  window.JBTrack = { render };
  // opened straight on #/track (a shared link or the footer): show the page once everything has loaded
  addEventListener("DOMContentLoaded", () => { if (/^#\/track/.test(location.hash)) route(); });
})();
