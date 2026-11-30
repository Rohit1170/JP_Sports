/* My account (#/account/<tab>) — profile, orders with live status, saved addresses, wishlist,
   themes & skins and preferences. Also fills checkout from the profile and saves new addresses.
   Demo: the profile lives in this browser (localStorage "jb-profile"); a real store needs server accounts. */
(() => {
  const KEY = "jb-profile";
  const getProfile = () => store.get(KEY, null);
  const saveProfile = (p) => { store.set(KEY, p); paintHeaderAvatar(); };
  const initials = (n = "") => n.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const STATES = () => $$('#addressForm select[name="state"] option').map((o) => o.value).filter(Boolean);
  const STEPS = ["placed", "packed", "shipped", "delivered"];
  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const page = $("#acctPage");
  const uid = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const myOrders = (p) => (p ? JBData.load().orders.filter((o) => (o.customer.email || "").toLowerCase() === p.email.toLowerCase()) : []);
  const addrLine = (a) => [a.line1, a.line2, a.city, `${a.state} – ${a.pin}`].filter(Boolean).map(esc).join(", ");
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    overview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    orders: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    addresses: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    wishlist: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    appearance: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor"/>',
    preferences: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', truck: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5"/>', bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
    moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/>', device: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    gift: '<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M12 8S10 3 7.5 4 9 8 12 8Zm0 0s2-5 4.5-4S15 8 12 8Z"/>',
  };
  const TABS = [["overview", "Overview"], ["orders", "My orders"], ["addresses", "Addresses"], ["wishlist", "Wishlist"], ["profile", "Profile details"], ["appearance", "Appearance"], ["preferences", "Preferences"]];
  // visitors pick light or dark; the store's skin is set in the admin panel
  const MODES = [["light", "Light", "sun"], ["dark", "Dark", "moon"]];
  const curMode = () => (document.documentElement.dataset.mode === "dark" ? "dark" : "light");

  /* ---------- Header avatar ---------- */
  function paintHeaderAvatar() {
    const btn = $("#acctBtn"), p = getProfile();
    if (!btn) return;
    btn.classList.toggle("is-signed", !!p);
    btn.innerHTML = p ? `<span class="acct-btn__avatar">${esc(initials(p.name))}</span>` : icon(I.profile);
    btn.setAttribute("aria-label", p ? `My account — ${p.name}` : "My account");
  }

  /* ---------- Page ---------- */
  let tab = "overview";
  function render(t = "overview") {
    tab = TABS.some(([k]) => k === t) ? t : "overview";
    const p = getProfile();
    document.title = "My account – JB Sports";
    // the wishlist works for guests too
    if (!p && tab === "wishlist") { page.innerHTML = `<div class="container acct__guestWish"><section class="acct__panel">${PANELS.wishlist()}<p class="acct__guestNote"><a href="#/account" class="arrow-link">Create an account to track orders and save addresses <svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></a></p></section></div>`; document.title = "Wishlist – JB Sports"; return; }
    if (!p) { page.innerHTML = signUpHTML(); mountSignUp(); return; }
    const orders = myOrders(p);
    const saved = orders.reduce((s, o) => s + (o.discount || 0) + o.items.reduce((a, l) => { const pr = byId(l.id); return a + (pr && pr.mrp > l.price ? (pr.mrp - l.price) * l.qty : 0); }, 0), 0);
    const since = new Date(p.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    page.innerHTML = `
      <header class="acct__hero">
        <div class="acct__heroBg" aria-hidden="true"><i></i><i></i></div>
        <div class="container acct__heroInner">
          <div class="acct__id">
            <span class="acct__avatar">${esc(initials(p.name))}</span>
            <div><span class="eyebrow">My account</span><h1>${esc(p.name)}</h1><p>${esc(p.email)} · Member since ${since}</p></div>
          </div>
          <div class="acct__stats">
            <a href="#/account/orders"><b>${orders.length}</b><span>Orders</span></a>
            <a href="#/account/wishlist"><b>${wish.size}</b><span>Wishlist</span></a>
            <a href="#/account/addresses"><b>${p.addresses.length}</b><span>Addresses</span></a>
            <div><b>${inr(saved)}</b><span>You've saved</span></div>
          </div>
        </div>
      </header>
      <div class="container acct__body">
        <nav class="acct__nav" aria-label="Account sections">
          ${TABS.map(([k, l]) => `<a href="#/account/${k}" class="${k === tab ? "is-on" : ""}" ${k === tab ? 'aria-current="page"' : ""}>${icon(I[k])}<span>${l}</span>${k === "orders" && orders.some((o) => o.status !== "delivered" && o.status !== "cancelled") ? `<i class="acct__dot"></i>` : ""}</a>`).join("")}
          <button type="button" id="signOut">${icon(I.logout)}<span>Sign out</span></button>
        </nav>
        <section class="acct__panel" id="acctPanel">${PANELS[tab](p, orders)}</section>
      </div>`;
    MOUNT[tab]?.(p, orders);
    const so = $("#signOut");
    so.onclick = () => {
      if (!so.classList.contains("is-confirm")) { so.classList.add("is-confirm"); so.querySelector("span").textContent = "Tap again to sign out"; setTimeout(() => { so.classList.remove("is-confirm"); so.querySelector("span").textContent = "Sign out"; }, 3000); return; }
      store.set(KEY, null); try { localStorage.removeItem(KEY); } catch {}
      paintHeaderAvatar(); toast("Signed out"); render();
    };
  }

  /* ---------- Not signed in ---------- */
  const signUpHTML = () => `
    <div class="acct__auth container">
      <div class="acct__authCard">
        <span class="eyebrow">My account</span>
        <h1>Join the JB squad</h1>
        <p>Track your orders live, save delivery addresses, keep a wishlist and pick your own look for the store.</p>
        <form id="signUpForm" class="acct__form" novalidate>
          <label class="field"><span>Full name</span><input name="name" autocomplete="name" required></label>
          <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
          <label class="field"><span>Mobile number <em>(optional)</em></span><input name="phone" inputmode="numeric" maxlength="10" autocomplete="tel-national"></label>
          <button class="btn btn--accent btn--block btn--lg">Create my account</button>
          <small class="muted">Demo store — your details stay in this browser. Already ordered? Use the same email to see those orders.</small>
        </form>
      </div>
      <ul class="acct__perks">
        ${[[I.truck, "Live order tracking", "See every order move from packed to delivered."], [I.addresses, "Saved addresses", "One-tap checkout with your Home and Work addresses."], [I.wishlist, "Wishlist", "Keep the gear you love in one place."], [I.appearance, "Light & dark", "Pick the look that suits your eyes."]]
          .map(([ic, t, d], i) => `<li style="--d:${i * 90}ms">${icon(ic)}<div><b>${t}</b><span>${d}</span></div></li>`).join("")}
      </ul>
    </div>`;
  function mountSignUp() {
    const form = $("#signUpForm");
    form.elements.phone.addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = form.elements, name = f.name.value.trim(), email = f.email.value.trim(), phone = f.phone.value.trim();
      const errs = { name: name.length < 2 ? "Enter your name" : "", email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Enter a valid email", phone: !phone || /^[6-9]\d{9}$/.test(phone) ? "" : "Enter a valid 10-digit number" };
      if (!showErrors(form, errs)) return;
      saveProfile({ name, email, phone, dob: "", gender: "", createdAt: new Date().toISOString(), addresses: [], prefs: { sms: true, email: true, offers: true } });
      toast(`Welcome to JB Sports, ${name.split(" ")[0]}! 🎉`);
      render("overview");
    });
  }

  /* ---------- Panels ---------- */
  const tracker = (o) => o.status === "cancelled" ? `<p class="acct__cancel">This order was cancelled.</p>`
    : `<ol class="acct-track">${STEPS.map((s, i) => `<li class="${i <= STEPS.indexOf(o.status) ? "is-done" : ""}${i === STEPS.indexOf(o.status) ? " is-now" : ""}"><span>${icon(i === 0 ? I.bag : i === 1 ? I.box : i === 2 ? I.truck : I.check)}</span>${s[0].toUpperCase() + s.slice(1)}</li>`).join("")}</ol>`;
  const statusPill = (s) => `<span class="acct-status acct-status--${s}">${s}</span>`;
  const orderThumbs = (o) => o.items.slice(0, 4).map((l) => { const pr = byId(l.id); return `<span class="acct-thumb">${pr ? `<img src="${esc(productImg(pr))}" alt="" onerror="this.remove()">` : ""}</span>`; }).join("");

  const PANELS = {
    overview(p, orders) {
      const last = orders[0];
      const def = p.addresses.find((a) => a.isDefault) || p.addresses[0];
      const wishItems = [...wish].map(byId).filter(Boolean).slice(0, 3);
      return `<div class="acct-grid">
        <div class="acct-card acct-card--wide" style="--d:0ms"><div class="acct-card__head"><h3>Latest order</h3>${last ? `<a href="#/account/orders" class="arrow-link">All orders <svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></a>` : ""}</div>
          ${last ? `<div class="acct-order__top"><div class="acct-thumbs">${orderThumbs(last)}</div><div><b>#${last.id}</b><small>${fmtDate(last.date)} · ${inr(last.total)}</small></div>${statusPill(last.status)}</div>${tracker(last)}`
            : `<div class="acct-empty">${icon(I.bag)}<b>No orders yet</b><span>Your orders will show up here with live tracking.</span><a href="#new" class="btn btn--accent">Start shopping</a></div>`}
        </div>
        <div class="acct-card" style="--d:80ms"><div class="acct-card__head"><h3>Default address</h3><a href="#/account/addresses" class="arrow-link">Manage <svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></a></div>
          ${def ? `<p class="acct-addr"><span class="acct-tag">${esc(def.label)}</span><b>${esc(def.name)}</b>${addrLine(def)}<br>📞 ${esc(def.phone)}</p>` : `<div class="acct-empty acct-empty--sm">${icon(I.addresses)}<span>Save an address for faster checkout.</span><a href="#/account/addresses" class="btn btn--outline">Add address</a></div>`}
        </div>
        <div class="acct-card" style="--d:160ms"><div class="acct-card__head"><h3>Your look</h3><a href="#/account/appearance" class="arrow-link">Appearance <svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></a></div>
          <div class="acct-quicklook">${MODES.map(([k, l, ic]) => `<button type="button" data-mode="${k}" class="${curMode() === k ? "is-on" : ""}">${icon(I[ic])}${l}</button>`).join("")}</div>
        </div>
        <div class="acct-card acct-card--wide" style="--d:240ms"><div class="acct-card__head"><h3>Wishlist</h3><a href="#/account/wishlist" class="arrow-link">View all <svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></a></div>
          ${wishItems.length ? `<div class="grid grid--3">${wishItems.map(cardHTML).join("")}</div>` : `<div class="acct-empty acct-empty--sm">${icon(I.wishlist)}<span>Tap the ♡ on any product to save it here.</span></div>`}
        </div>
      </div>`;
    },
    orders(p, orders) {
      return `<div class="acct-head"><h2>My orders</h2><p>${orders.length} order${orders.length === 1 ? "" : "s"} · status updates live from the store</p></div>
      ${orders.length ? orders.map((o, i) => `<article class="acct-order" style="--d:${Math.min(i, 6) * 70}ms">
          <div class="acct-order__top"><div class="acct-thumbs">${orderThumbs(o)}</div>
            <div><b>Order #${o.id}</b><small>${fmtDate(o.date)} · ${o.items.reduce((a, l) => a + l.qty, 0)} item(s) · ${esc(o.method)}</small></div>
            <div class="acct-order__right"><b>${inr(o.total)}</b>${statusPill(o.status)}</div></div>
          ${tracker(o)}
          <details class="acct-order__more"><summary>Order details</summary>
            <ul>${o.items.map((l) => `<li><span>${esc(l.name)}${l.size ? ` · Size ${esc(l.size)}` : ""} × ${l.qty}</span><b>${inr(l.price * l.qty)}</b></li>`).join("")}</ul>
            <p class="muted">Delivered to ${esc(o.customer.name)}, ${[o.customer.line1, o.customer.city, o.customer.state, o.customer.pin].filter(Boolean).map(esc).join(", ")}</p>
          </details>
          <div class="acct-order__actions"><button type="button" class="btn btn--outline" data-again="${o.id}">Buy again</button><button type="button" class="btn btn--ghost-acct" data-invoice="${o.id}">Invoice</button></div>
        </article>`).join("") : `<div class="acct-empty">${icon(I.bag)}<b>No orders yet</b><span>Orders placed with ${esc(p.email)} appear here.</span><a href="#new" class="btn btn--accent">Start shopping</a></div>`}`;
    },
    addresses(p) {
      return `<div class="acct-head"><h2>Saved addresses</h2><p>Used for one-tap checkout</p></div>
      <div class="acct-addrs">
        ${p.addresses.map((a, i) => `<div class="acct-addrCard${a.isDefault ? " is-default" : ""}" style="--d:${i * 70}ms">
          <div class="acct-addrCard__top"><span class="acct-tag">${esc(a.label)}</span>${a.isDefault ? `<span class="acct-tag acct-tag--def">Default</span>` : ""}</div>
          <p class="acct-addr"><b>${esc(a.name)}</b>${addrLine(a)}<br>📞 ${esc(a.phone)}</p>
          <div class="acct-addrCard__actions">${a.isDefault ? "" : `<button type="button" data-def="${a.id}">Set as default</button>`}<button type="button" data-edit="${a.id}">${icon(I.edit)}Edit</button><button type="button" data-del="${a.id}">${icon(I.trash)}Delete</button></div>
        </div>`).join("")}
        <button type="button" class="acct-addrAdd" id="addAddr">${icon(I.plus)}<b>Add a new address</b><span>Home, work or anywhere else</span></button>
      </div>
      <div id="addrFormWrap"></div>`;
    },
    wishlist() {
      const items = [...wish].map(byId).filter(Boolean);
      return `<div class="acct-head"><h2>Wishlist</h2><p>${items.length} saved item${items.length === 1 ? "" : "s"}</p></div>
      ${items.length ? `<div class="grid grid--3 acct-wish">${items.map(cardHTML).join("")}</div>` : `<div class="acct-empty">${icon(I.wishlist)}<b>Your wishlist is empty</b><span>Tap the ♡ on any product to save it.</span><a href="#new" class="btn btn--accent">Explore products</a></div>`}`;
    },
    profile(p) {
      return `<div class="acct-head"><h2>Profile details</h2><p>Used for your orders and receipts</p></div>
      <form class="acct-card acct__form acct-profileForm" id="profileForm" novalidate>
        <div class="form-grid">
          <label class="field"><span>Full name</span><input name="name" value="${esc(p.name)}" autocomplete="name"></label>
          <label class="field"><span>Email</span><input name="email" type="email" value="${esc(p.email)}" autocomplete="email"></label>
          <label class="field"><span>Mobile number</span><input name="phone" inputmode="numeric" maxlength="10" value="${esc(p.phone || "")}" autocomplete="tel-national"></label>
          <label class="field"><span>Date of birth <em>(for a birthday treat)</em></span><input name="dob" type="date" value="${esc(p.dob || "")}" max="${new Date().toISOString().slice(0, 10)}"></label>
          <label class="field"><span>Gender <em>(optional)</em></span><select name="gender">${["", "Female", "Male", "Non-binary", "Prefer not to say"].map((g) => `<option value="${g}" ${p.gender === g ? "selected" : ""}>${g || "Select"}</option>`).join("")}</select></label>
          <label class="field"><span>Favourite sport</span><select name="sport"><option value="">Select</option>${CATEGORIES.map((c) => `<option value="${c.slug}" ${p.sport === c.slug ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
        </div>
        <button class="btn btn--accent">Save changes</button>
      </form>`;
    },
    appearance() {
      const mode = curMode();
      return `<div class="acct-head"><h2>Appearance</h2><p>Light or dark, saved on this device</p></div>
      <div class="acct-card"><div class="acct-card__head"><h3>Mode</h3></div>
        <div class="mode-cards mode-cards--2">${MODES.map(([k, l, ic]) => `<button type="button" class="mode-card${mode === k ? " is-on" : ""}" data-mode="${k}">
          <span class="mode-card__art mode-card__art--${k}"><i></i><i></i><i></i></span><span class="mode-card__label">${icon(I[ic])}${l}</span></button>`).join("")}</div>
      </div>`;
    },
    preferences(p) {
      const P = p.prefs || {};
      return `<div class="acct-head"><h2>Preferences</h2><p>Choose what we tell you about</p></div>
      <div class="acct-card" id="prefs">
        ${[["sms", "Order updates by SMS", "Packed, shipped and out-for-delivery alerts"], ["email", "Order updates by email", "Receipts and delivery confirmations"], ["offers", "Offers & new drops", "Early access to sales and new stock"]]
          .map(([k, t, d]) => `<label class="acct-toggle"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" data-pref="${k}" ${P[k] !== false ? "checked" : ""}><i class="tog"></i></label>`).join("")}
      </div>
      <div class="acct-card acct-danger"><div><b>Delete my account data</b><small class="muted">Removes your profile and saved addresses from this device. Orders stay with the store.</small></div><button type="button" class="btn btn--outline" id="delAcct">Delete</button></div>`;
    },
  };

  /* ---------- Clicks: one listener for the whole page (panels re-render, the page element stays) ---------- */
  page.addEventListener("click", (e) => {
    const m = e.target.closest("[data-mode]");
    if (m) { JBMode.set(m.dataset.mode, m); $$("[data-mode]", page).forEach((b) => b.classList.toggle("is-on", b.dataset.mode === m.dataset.mode)); return; }
    const prof = getProfile(); if (!prof) return;
    const again = e.target.closest("[data-again]"), inv = e.target.closest("[data-invoice]");
    if (again) {
      const o = myOrders(prof).find((x) => x.id === again.dataset.again); let n = 0;
      o.items.forEach((l) => { if (byId(l.id) && stockOf(l.id) > 0) { addToCart(l.id, l.size || "", l.qty); n++; } });
      n ? (toast(`Added ${n} item${n === 1 ? "" : "s"} to your cart`), openDrawer($("#cart"))) : toast("Those items are sold out right now");
    }
    if (inv) printInvoice(myOrders(prof).find((x) => x.id === inv.dataset.invoice));
    if (e.target.closest("#addAddr")) openAddrForm(null);
    const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]"), def = e.target.closest("[data-def]");
    if (ed) openAddrForm(prof.addresses.find((x) => x.id === ed.dataset.edit));
    if (del) {
      const was = prof.addresses.find((x) => x.id === del.dataset.del);
      prof.addresses = prof.addresses.filter((x) => x !== was);
      if (was.isDefault && prof.addresses[0]) prof.addresses[0].isDefault = true;
      saveProfile(prof); toast("Address deleted"); render("addresses");
    }
    if (def) { prof.addresses.forEach((x) => (x.isDefault = x.id === def.dataset.def)); saveProfile(prof); toast("Default address updated"); render("addresses"); }
  });
  function openAddrForm(a) {
    const wrap = $("#addrFormWrap");
    wrap.innerHTML = addrFormHTML(a);
    wrap.scrollIntoView({ behavior: "smooth", block: "center" });
    const form = $("#addrForm");
    ["phone", "pin"].forEach((n) => form.elements[n].addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, ""))));
    $("#addrCancel").onclick = () => (wrap.innerHTML = "");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = readAddr(form);
      if (!v) return;
      const prof = getProfile();
      if (v.isDefault || !prof.addresses.length) prof.addresses.forEach((x) => (x.isDefault = false));
      if (a) Object.assign(prof.addresses.find((x) => x.id === a.id), v);
      else prof.addresses.push({ id: uid(), ...v, isDefault: v.isDefault || !prof.addresses.length });
      saveProfile(prof); toast(a ? "Address updated" : "Address saved"); render("addresses");
    });
  }

  /* ---------- Per-panel form wiring (these elements are re-created on each render) ---------- */
  const MOUNT = {
    profile() {
      const form = $("#profileForm");
      form.elements.phone.addEventListener("input", (e) => (e.target.value = e.target.value.replace(/\D/g, "")));
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const f = form.elements;
        const errs = { name: f.name.value.trim().length < 2 ? "Enter your name" : "", email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim()) ? "" : "Enter a valid email", phone: !f.phone.value || /^[6-9]\d{9}$/.test(f.phone.value) ? "" : "Enter a valid 10-digit number" };
        if (!showErrors(form, errs)) return;
        const prof = getProfile();
        Object.assign(prof, { name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), dob: f.dob.value, gender: f.gender.value, sport: f.sport.value });
        saveProfile(prof); toast("Profile saved"); render("profile");
      });
    },
    preferences() {
      $("#prefs").addEventListener("change", (e) => {
        const k = e.target.dataset.pref; if (!k) return;
        const prof = getProfile(); prof.prefs = { ...(prof.prefs || {}), [k]: e.target.checked }; saveProfile(prof);
        toast("Preferences saved");
      });
      const del = $("#delAcct");
      del.onclick = () => {
        if (!del.classList.contains("is-confirm")) { del.classList.add("is-confirm"); del.textContent = "Tap again to delete"; return; }
        try { localStorage.removeItem(KEY); } catch {}
        paintHeaderAvatar(); toast("Your account data was deleted"); location.hash = "#/account";
      };
    },
  };

  /* ---------- Address form (account page) ---------- */
  const addrFormHTML = (a) => `<form class="acct-card acct__form acct-addrForm" id="addrForm" novalidate>
    <div class="acct-card__head"><h3>${a ? "Edit address" : "New address"}</h3></div>
    <div class="chip-group">${["Home", "Work", "Other"].map((l) => `<label class="chip"><input type="radio" name="label" value="${l}" ${(a?.label || "Home") === l ? "checked" : ""}><span>${l === "Home" ? "🏠" : l === "Work" ? "🏢" : "📍"} ${l}</span></label>`).join("")}</div>
    <div class="form-grid">
      <label class="field"><span>Full name</span><input name="name" value="${esc(a?.name || getProfile().name)}"></label>
      <label class="field"><span>Mobile number</span><input name="phone" inputmode="numeric" maxlength="10" value="${esc(a?.phone || getProfile().phone || "")}"></label>
      <label class="field"><span>Pincode</span><input name="pin" inputmode="numeric" maxlength="6" value="${esc(a?.pin || "")}"></label>
      <label class="field"><span>City</span><input name="city" value="${esc(a?.city || "")}"></label>
      <label class="field field--wide"><span>House no., building, street</span><input name="line1" value="${esc(a?.line1 || "")}"></label>
      <label class="field field--wide"><span>Area, landmark <em>(optional)</em></span><input name="line2" value="${esc(a?.line2 || "")}"></label>
      <label class="field"><span>State</span><select name="state"><option value="">Select state</option>${STATES().map((s) => `<option ${a?.state === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>
      <label class="check-row"><input type="checkbox" name="isDefault" ${a?.isDefault ? "checked" : ""}> Make this my default address</label>
    </div>
    <div class="acct-addrForm__btns"><button type="button" class="btn btn--ghost-acct" id="addrCancel">Cancel</button><button class="btn btn--accent">${a ? "Save address" : "Add address"}</button></div>
  </form>`;
  function readAddr(form) {
    const f = form.elements, v = (n) => f[n].value.trim();
    const ok = showErrors(form, {
      name: v("name").length < 2 ? "Enter the name" : "", phone: /^[6-9]\d{9}$/.test(v("phone")) ? "" : "Enter a valid 10-digit number",
      pin: /^[1-9]\d{5}$/.test(v("pin")) ? "" : "Enter a valid 6-digit pincode", city: v("city") ? "" : "Enter the city",
      line1: v("line1").length < 4 ? "Enter house no. and street" : "", state: v("state") ? "" : "Select the state",
    });
    return ok ? { label: f.label.value, name: v("name"), phone: v("phone"), pin: v("pin"), city: v("city"), line1: v("line1"), line2: v("line2"), state: v("state"), isDefault: f.isDefault.checked } : null;
  }

  /* ---------- Customer invoice ---------- */
  function printInvoice(o) {
    if (!o) return;
    const w = open("", "_blank");
    if (!w) return toast("Allow pop-ups to view the invoice");
    const logo = new URL("images/emblem.png", location.href).href, word = new URL("images/wordmark.png", location.href).href;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice #${o.id}</title><style>body{font:14px/1.5 Poppins,system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 24px;color:#0f172a}header{display:flex;gap:12px;align-items:center;border-bottom:3px solid #175893;padding-bottom:16px}header img{height:46px}h1{margin:24px 0 4px;color:#175893}table{width:100%;border-collapse:collapse;margin:18px 0}td,th{padding:9px 0;border-bottom:1px solid #e2e8f0;text-align:left}td:last-child,th:last-child{text-align:right}.t{font-size:18px;font-weight:700}</style></head><body>
      <header><img src="${logo}"><img src="${word}"></header><h1>Invoice #${o.id}</h1><p>${fmtDate(o.date)} · ${esc(o.method)}<br>${esc(o.customer.name)}, ${[o.customer.line1, o.customer.city, o.customer.state, o.customer.pin].filter(Boolean).map(esc).join(", ")}</p>
      <table><tr><th>Item</th><th>Qty</th><th>Amount</th></tr>${o.items.map((l) => `<tr><td>${esc(l.name)}${l.size ? ` · ${esc(l.size)}` : ""}</td><td>${l.qty}</td><td>${inr(l.price * l.qty)}</td></tr>`).join("")}
      ${o.discount ? `<tr><td>Coupon ${esc(o.coupon)}</td><td></td><td>−${inr(o.discount)}</td></tr>` : ""}<tr><td>Delivery</td><td></td><td>${o.shipping ? inr(o.shipping) : "Free"}</td></tr><tr><td class="t">Total</td><td></td><td class="t">${inr(o.total)}</td></tr></table>
      <p>Thank you for shopping at JB Sports!</p><script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  }

  /* ---------- Checkout: fill from the profile, pick a saved address, save new ones ---------- */
  const FIELDS = ["name", "phone", "email", "pin", "city", "line1", "line2", "state"];
  function fillAddress(a) {
    const f = $("#addressForm").elements, p = getProfile();
    const vals = a ? { ...a, email: p.email } : { name: p.name, phone: p.phone || "", email: p.email, pin: "", city: "", line1: "", line2: "", state: "" };
    FIELDS.forEach((k) => (f[k].value = vals[k] || ""));
    if (a) f.type.value = a.label === "Work" ? "Work" : "Home";
    $("#saveAddrRow").hidden = !!a;
  }
  addEventListener("jb:checkout-open", () => {
    const p = getProfile(), box = $("#savedAddr");
    if (!p) { box.hidden = true; $("#saveAddrRow").hidden = true; return; }
    const f = $("#addressForm").elements;
    if (!f.email.value) { f.name.value = p.name; f.email.value = p.email; f.phone.value = p.phone || ""; }
    if (!p.addresses.length) { box.hidden = true; $("#saveAddrRow").hidden = false; return; }
    const def = p.addresses.find((a) => a.isDefault) || p.addresses[0];
    box.hidden = false;
    box.innerHTML = `<h3>Deliver to a saved address</h3><div class="saved-addr__list">
      ${p.addresses.map((a) => `<label class="saved-addr__item"><input type="radio" name="savedAddr" value="${a.id}" ${a.id === def.id ? "checked" : ""}><span><b>${esc(a.label)} · ${esc(a.name)}</b><small>${addrLine(a)}</small></span></label>`).join("")}
      <label class="saved-addr__item"><input type="radio" name="savedAddr" value="new"><span><b>＋ Use a new address</b><small>It can be saved to your account</small></span></label></div>`;
    fillAddress(def);
    box.onchange = (e) => { if (e.target.name === "savedAddr") fillAddress(e.target.value === "new" ? null : p.addresses.find((a) => a.id === e.target.value)); };
  });
  addEventListener("jb:order", (e) => {
    const { record } = e.detail, p = getProfile(), join = $("#joinCard");
    const c = record.customer;
    const addr = { label: $("#addressForm").elements.type.value || "Home", name: c.name, phone: c.phone, pin: c.pin, city: c.city, line1: c.line1, line2: c.line2 || "", state: c.state };
    if (p) {
      join.hidden = true;
      const known = p.addresses.some((a) => a.pin === addr.pin && a.line1.toLowerCase() === addr.line1.toLowerCase());
      if (!known && $("#saveAddr").checked) { p.addresses.push({ id: uid(), ...addr, isDefault: !p.addresses.length }); saveProfile(p); toast("Address saved to your account"); }
      return;
    }
    // guest: offer to keep these details as an account
    join.hidden = false;
    join.innerHTML = `<div><b>Save your details for next time?</b><small>Track this order live, reuse this address and keep a wishlist.</small></div><button type="button" class="btn btn--accent" id="joinBtn">Create my account</button>`;
    $("#joinBtn").onclick = () => {
      saveProfile({ name: c.name, email: c.email, phone: c.phone, dob: "", gender: "", createdAt: new Date().toISOString(), addresses: [{ id: uid(), ...addr, isDefault: true }], prefs: { sms: true, email: true, offers: true } });
      join.innerHTML = `<div><b>You're in, ${esc(c.name.split(" ")[0])}! 🎉</b><small>This order is now in My account with live tracking.</small></div><a class="btn btn--outline" href="#/account/orders" id="joinGo">View my orders</a>`;
      $("#joinGo").onclick = () => { closeCheckout(); };
    };
  });

  /* Order status changes made in the admin panel (another tab) show up live */
  addEventListener("storage", (e) => {
    if (e.key === JBData.KEY && document.body.classList.contains("on-acct") && (tab === "orders" || tab === "overview")) render(tab);
  });
  addEventListener("jb:mode", () => { if (document.body.classList.contains("on-acct")) $$("[data-mode]", page).forEach((b) => b.classList.toggle("is-on", b.dataset.mode === JBMode.get())); });

  window.JBAccount = { render, profile: getProfile };
  paintHeaderAvatar();
  // fx.js (theme controls) loads after this file, so open a deep-linked account page once everything is ready
  addEventListener("DOMContentLoaded", () => { if (/^#\/account/.test(location.hash)) route(); });
})();
