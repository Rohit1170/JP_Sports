/* My account (#/account/<tab>) — sign-in by email code, profile, orders with live status, saved addresses,
   wishlist and preferences. Also fills checkout from the profile and saves new addresses.
   The account (name, email, phone, birthday, preferences) lives on the server (JBData.auth).
   Saved addresses are still kept in this browser, per account, until we decide how to store them. */
(() => {
  const EXTRA = (id) => `jb-profile-extra:${id}`;
  const PROFILE_FIELDS = ["name", "phone", "dob", "gender", "sport", "prefs"];
  // the same profile shape as before: server account + this browser's saved addresses
  const getProfile = () => {
    const u = JBData.user();
    return u ? { ...u, addresses: store.get(EXTRA(u.id), {}).addresses || [] } : null;
  };
  function saveProfile(p) {
    const u = JBData.user();
    if (!u) return;
    store.set(EXTRA(u.id), { addresses: p.addresses || [] });
    const changes = Object.fromEntries(PROFILE_FIELDS.filter((k) => p[k] !== undefined && JSON.stringify(p[k]) !== JSON.stringify(u[k])).map((k) => [k, p[k]]));
    if (Object.keys(changes).length) JBData.auth.updateProfile(changes).catch((err) => { toast(err.message); paintHeaderAvatar(); });
    paintHeaderAvatar();
  }
  // first sign-in on a browser that used the old browser-only profile: keep its saved addresses
  function adoptOldProfile() {
    const u = JBData.user(), old = store.get("jb-profile", null);
    if (!u || !old?.addresses?.length || store.get(EXTRA(u.id), null)) return;
    store.set(EXTRA(u.id), { addresses: old.addresses });
    try { localStorage.removeItem("jb-profile"); } catch {}
  }
  const initials = (n = "") => n.split(/[\s@._-]+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const STATES = () => $$('#addressForm select[name="state"] option').map((o) => o.value).filter(Boolean);
  const STEPS = ["placed", "packed", "shipped", "delivered"];
  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const page = $("#acctPage");
  const uid = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  // signed in: the server returns every order on this account or its verified email, from any device
  const myOrders = (p) => (p ? JBData.myOrders() : []);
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
    btn.innerHTML = p ? `<span class="acct-btn__avatar">${esc(initials(p.name || p.email))}</span>` : icon(I.profile);
    btn.setAttribute("aria-label", p ? `My account, ${p.name || p.email}` : "My account");
    const head = $("#pmenuHead");
    if (head) head.innerHTML = p
      ? `<span class="acct-btn__avatar">${esc(initials(p.name || p.email))}</span><span><b>${esc(p.name || "My account")}</b><small>${esc(p.email || p.phone || "")}</small></span>`
      : `<span><b>Welcome to JB Sports</b><small>Sign in to see orders and saved addresses</small></span><a href="#/account" class="btn btn--primary pmenu__cta">Sign in / Create account</a>`;
  }

  /* ---------- Profile menu (opens from the header avatar) ---------- */
  (() => {
    const btn = $("#acctBtn"), menu = $("#pmenu");
    if (!btn || !menu) return;
    const open = (on) => { menu.hidden = !on; btn.setAttribute("aria-expanded", on); };
    btn.addEventListener("click", (e) => { e.stopPropagation(); open(menu.hidden); });
    // links close it; the dark-mode switch keeps it open so you see it flip
    menu.addEventListener("click", (e) => { if (e.target.closest("a")) open(false); });
    document.addEventListener("click", (e) => { if (!menu.hidden && !e.target.closest(".pmenu-wrap")) open(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
    const mode = $("#modeToggle");
    const sync = () => mode.setAttribute("aria-checked", document.documentElement.dataset.mode === "dark");
    sync(); addEventListener("jb:mode", sync);
  })();

  /* ---------- Page ---------- */
  let tab = "overview";
  function render(t = "overview") {
    tab = TABS.some(([k]) => k === t) ? t : "overview";
    const p = getProfile();
    document.title = "My account – JB Sports";
    // the wishlist works for guests too
    if (!p && tab === "wishlist") { page.innerHTML = `<div class="container acct__guestWish"><section class="acct__panel">${PANELS.wishlist()}<p class="acct__guestNote"><a href="#/account" class="arrow-link">Sign in to track orders and save addresses <svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></a></p></section></div>`; document.title = "Wishlist – JB Sports"; return; }
    if (!p) { page.innerHTML = signInHTML(); mountSignIn("email"); return; }
    if (!p.name) { page.innerHTML = signInHTML(); mountSignIn("name"); return; } // new account: ask their name once
    if (resumeAfterSignIn()) return; // came here from checkout: go straight back to it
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
            <button type="button" class="acct__signout" data-signout>${icon(I.logout)}<span>Sign out</span></button>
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
    // two Sign out buttons: in the side menu, and at the top of the page on phones (where the menu scrolls sideways)
    document.querySelectorAll("#signOut, [data-signout]").forEach((so) => (so.onclick = async () => {
      if (!so.classList.contains("is-confirm")) { so.classList.add("is-confirm"); so.querySelector("span").textContent = "Tap again to sign out"; setTimeout(() => { so.classList.remove("is-confirm"); so.querySelector("span").textContent = "Sign out"; }, 3000); return; }
      await JBData.auth.logout();
      paintHeaderAvatar(); toast("Signed out"); render();
    }));
  }

  /* ---------- Sign in / join: email → 6-digit code → (first time) name ---------- */
  const signInHTML = () => `
    <div class="acct__auth container">
      <div class="acct__authCard"><span class="eyebrow">My account</span><div id="authStep"></div></div>
      <ul class="acct__perks">
        ${[[I.truck, "Live order tracking", "See every order move from packed to delivered, on any device."], [I.addresses, "Saved addresses", "One-tap checkout with your Home and Work addresses."], [I.wishlist, "Wishlist", "Keep the gear you love in one place."], [I.check, "No password to remember", "We email you a code each time you sign in."]]
          .map(([ic, t, d], i) => `<li style="--d:${i * 90}ms">${icon(ic)}<div><b>${t}</b><span>${d}</span></div></li>`).join("")}
      </ul>
    </div>`;
  const auth = { email: "", resendAt: 0, timer: 0 }; // survives re-renders so a half-finished sign-in isn't lost
  const busy = (form, on) => form.querySelector("button:not([type=button])").classList.toggle("is-busy", on);
  const digitsOnly = (input) => input.addEventListener("input", () => (input.value = input.value.replace(/\D/g, "")));
  // after any successful sign-in: keep an old browser-only profile's addresses, refresh the header
  function signedIn(user, isNew) {
    adoptOldProfile();
    paintHeaderAvatar();
    if (!isNew && user.name) toast(`Welcome back, ${user.name.split(" ")[0]}!`);
  }
  function mountSignIn(step) {
    const box = $("#authStep");
    clearInterval(auth.timer);
    if (step === "email") {
      // the design's "Join the JB squad" form; returning customers switch to email only. Either way a code confirms the email.
      const join = auth.mode !== "signin";
      box.innerHTML = join ? `<h1>Join the JB squad</h1>
        <p>Track your orders live, save delivery addresses, keep a wishlist and pick your own look for the store.</p>
        <form id="authEmail" class="acct__form" novalidate>
          <label class="field"><span>Full name</span><input name="name" autocomplete="name" value="${esc(auth.name || "")}" required></label>
          <label class="field"><span>Email</span><input name="email" type="email" inputmode="email" autocomplete="email" value="${esc(auth.email)}" required></label>
          <label class="field"><span>Mobile number <em>(optional)</em></span><input name="phone" inputmode="numeric" maxlength="10" autocomplete="tel-national" value="${esc(auth.phone || "")}"></label>
          <button class="btn btn--accent btn--block btn--lg">Create my account</button>
          <small class="muted">We'll email you a 6-digit code to confirm it's you. No password needed. Already ordered? Use the same email to see those orders.</small>
          <div class="otp-links"><button type="button" class="link-arrow" id="authMode">Already have an account? Sign in</button></div>
        </form>` : `<h1>Welcome back</h1>
        <p>Enter your email and we'll send you a 6-digit code. No password needed.</p>
        <form id="authEmail" class="acct__form" novalidate>
          <label class="field"><span>Email</span><input name="email" type="email" inputmode="email" autocomplete="email" value="${esc(auth.email)}" required></label>
          <button class="btn btn--accent btn--block btn--lg">Send code</button>
          <div class="otp-links"><button type="button" class="link-arrow" id="authMode">New here? Create an account</button></div>
        </form>`;
      const form = $("#authEmail");
      $("#authMode").onclick = () => { auth.mode = join ? "signin" : "join"; mountSignIn("email"); };
      if (join) { digitsOnly(form.elements.phone); form.elements.name.focus(); } else form.elements.email.focus();
      form.onsubmit = async (e) => {
        e.preventDefault();
        const email = form.elements.email.value.trim().toLowerCase();
        const name = join ? form.elements.name.value.trim() : "", phone = join ? form.elements.phone.value.trim() : "";
        if (!showErrors(form, { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? "" : "Enter a valid email address",
          ...(join ? { name: name.length < 2 ? "Enter your name" : "", phone: !phone || /^[6-9]\d{9}$/.test(phone) ? "" : "Enter a valid 10-digit number" } : {}) })) return;
        Object.assign(auth, { name, phone });
        busy(form, true);
        try {
          const r = await JBData.auth.requestCode(email);
          auth.email = email; auth.resendAt = Date.now() + r.resendIn * 1000;
          mountSignIn("code");
        } catch (err) {
          busy(form, false);
          if (err.data?.resendIn && email === auth.email) { auth.resendAt = Date.now() + err.data.resendIn * 1000; return mountSignIn("code"); } // a code is already on its way
          showErrors(form, { email: err.message });
        }
      };
    }
    if (step === "code") {
      box.innerHTML = `<h1>Check your email</h1>
        <p>We sent a 6-digit code to <b>${esc(auth.email)}</b>. It expires in 10 minutes.</p>
        <p class="spam-note" role="note"><b>Can't find the email?</b> Check your <b>Spam</b> or <b>Promotions</b> folder. If it's there, tap <b>Not spam</b> so the next one lands in your inbox.</p>
        <form id="authCode" class="acct__form" novalidate>
          <label class="field"><span>Code</span><input name="code" class="otp-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" required></label>
          <button class="btn btn--accent btn--block btn--lg">Verify and sign in</button>
          <div class="otp-links"><button type="button" class="link-arrow" id="authResend" disabled></button><button type="button" class="link-arrow" id="authBack">Use a different email</button></div>
        </form>`;
      const form = $("#authCode"), input = form.elements.code, resend = $("#authResend");
      digitsOnly(input); input.focus();
      const tick = () => {
        const s = Math.ceil((auth.resendAt - Date.now()) / 1000);
        resend.disabled = s > 0;
        resend.textContent = s > 0 ? `Resend code in ${s}s` : "Resend code";
      };
      tick(); auth.timer = setInterval(tick, 1000);
      $("#authBack").onclick = () => mountSignIn("email");
      resend.onclick = async () => {
        resend.disabled = true;
        try { const r = await JBData.auth.requestCode(auth.email); auth.resendAt = Date.now() + r.resendIn * 1000; toast("New code sent"); input.value = ""; input.focus(); }
        catch (err) { if (err.data?.resendIn) auth.resendAt = Date.now() + err.data.resendIn * 1000; toast(err.message); }
        tick();
      };
      const submit = async () => {
        if (!showErrors(form, { code: /^\d{6}$/.test(input.value) ? "" : "Enter the 6-digit code" })) return;
        busy(form, true);
        try {
          const { user, isNew } = await JBData.auth.verify(auth.email, input.value);
          clearInterval(auth.timer);
          // joined with the design's form: save the name and mobile they already typed, so there's no extra step
          if (!user.name && auth.name) {
            try { await JBData.auth.updateProfile({ name: auth.name, ...(auth.phone ? { phone: auth.phone } : {}) }); toast(`Welcome to JB Sports, ${auth.name.split(" ")[0]}! 🎉`); } catch {}
          }
          auth.name = auth.phone = "";
          signedIn(JBData.user() || user, isNew);
          render(location.hash.match(/^#\/account\/([\w-]+)/)?.[1] || "overview"); // a new account goes on to the name step
        } catch (err) {
          busy(form, false);
          showErrors(form, { code: err.message });
          input.select();
          if (err.data?.expired) { auth.resendAt = 0; tick(); }
        }
      };
      form.onsubmit = (e) => { e.preventDefault(); submit(); };
      input.addEventListener("input", () => { if (input.value.length === 6) submit(); }); // paste or type the last digit
    }
    if (step === "name") {
      const u = JBData.user();
      box.innerHTML = `<h1>Welcome to the squad!</h1>
        <p>You're signed in as <b>${esc(u.email)}</b>. What should we call you?</p>
        <form id="authName" class="acct__form" novalidate>
          <label class="field"><span>Full name</span><input name="name" autocomplete="name" required></label>
          <label class="field"><span>Mobile number <em>(optional, for delivery updates)</em></span><input name="phone" inputmode="numeric" maxlength="10" autocomplete="tel-national"></label>
          <button class="btn btn--accent btn--block btn--lg">Continue</button>
        </form>`;
      const form = $("#authName");
      digitsOnly(form.elements.phone); form.elements.name.focus();
      form.onsubmit = async (e) => {
        e.preventDefault();
        const name = form.elements.name.value.trim(), phone = form.elements.phone.value.trim();
        if (!showErrors(form, { name: name.length < 2 ? "Enter your name" : "", phone: !phone || /^[6-9]\d{9}$/.test(phone) ? "" : "Enter a valid 10-digit number" })) return;
        busy(form, true);
        try { await JBData.auth.updateProfile({ name, phone }); }
        catch (err) { busy(form, false); return showErrors(form, { name: err.message }); }
        paintHeaderAvatar();
        toast(`Welcome to JB Sports, ${name.split(" ")[0]}! 🎉`);
        render(tab);
      };
    }
  }

  /* ---------- Panels ---------- */
  const holdTime = (o) => new Date(o.holdUntil).toLocaleString("en-IN", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" });
  const tracker = (o) => o.status === "cancelled" ? `<p class="acct__cancel">${o.paymentStatus === "expired" ? "Cancelled: the UPI payment wasn't made in time, so the items were released." : o.paymentStatus === "not received" ? "Cancelled: we couldn't find this UPI payment in our account. If you paid, contact us with your UPI reference number." : "This order was cancelled."}</p>`
    : o.status === "pending" ? (o.paymentStatus === "submitted"
      ? `<p class="acct-pay acct-pay--check">⏳ <span>We're checking your UPI payment (ref <b>${esc(o.utr || "")}</b>). Your order starts once it's confirmed.</span></p>`
      : `<div class="acct-pay"><span>📱 Waiting for your UPI payment of <b>${inr(o.total)}</b>${o.holdUntil ? `. Items reserved until ${holdTime(o)}` : ""}.</span><button type="button" class="btn btn--accent" data-pay="${esc(o.id)}">Pay now</button></div>`)
    : `<ol class="acct-track">${STEPS.map((s, i) => `<li class="${i <= STEPS.indexOf(o.status) ? "is-done" : ""}${i === STEPS.indexOf(o.status) ? " is-now" : ""}"><span>${icon(i === 0 ? I.bag : i === 1 ? I.box : i === 2 ? I.truck : I.check)}</span>${s[0].toUpperCase() + s.slice(1)}</li>`).join("")}</ol>`;
  /* Cancel an order before it ships: a small dialog with an optional reason. Shared with the Track order page. */
  const CANCELLABLE = ["pending", "placed", "packed"];
  const canCancel = (o) => CANCELLABLE.includes(o.status);
  function askCancel(o, done) {
    const paid = o.paymentStatus === "paid", said = o.paymentStatus === "submitted";
    const note = paid ? `You paid ${inr(o.total)} by UPI. We'll refund it to the same account within 5–7 working days.`
      : said ? "If your UPI payment went through, we'll refund it to the same account within 5–7 working days."
      : o.status === "pending" ? "Please don't pay for this order after cancelling it." : "You won't be charged anything.";
    const dlg = document.createElement("dialog");
    dlg.className = "cancel-dlg";
    dlg.innerHTML = `<form>
      <h3>Cancel order #${esc(o.id)}?</h3>
      <p>${o.items.reduce((a, l) => a + l.qty, 0)} item(s) · ${inr(o.total)}. ${note}</p>
      <label class="field"><span>Why are you cancelling? <em>(optional)</em></span><select name="reason"><option value="">Choose a reason</option>
        ${["Ordered by mistake", "Want a different size or item", "Found a better price", "Delivery takes too long", "Changed my mind", "Other"].map((r) => `<option>${r}</option>`).join("")}</select></label>
      <p class="cancel-dlg__err" role="alert"></p>
      <div class="cancel-dlg__btns"><button type="button" class="btn btn--outline" data-keep>Keep my order</button><button type="submit" class="btn btn--accent">Yes, cancel order</button></div>
    </form>`;
    document.body.append(dlg);
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector("[data-keep]").onclick = close;
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    dlg.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const btn = dlg.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = "Cancelling…";
      try {
        const fresh = await JBData.cancelOrder(o.id, e.target.reason.value);
        close();
        toast(paid || said ? `Order #${o.id} cancelled. Your refund is on its way` : `Order #${o.id} cancelled`);
        done?.(fresh);
      } catch (err) { dlg.querySelector(".cancel-dlg__err").textContent = err.message; btn.disabled = false; btn.textContent = "Yes, cancel order"; }
    };
    dlg.showModal();
  }
  window.JBCancel = { canCancel, ask: askCancel };

  const statusPill = (s) => `<span class="acct-status acct-status--${s}">${s === "pending" ? "awaiting payment" : s}</span>`;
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
          <div class="acct-order__actions">${o.status !== "cancelled" ? `<a class="btn btn--accent" href="#/track/${esc(o.id)}">Track order</a>` : ""}<button type="button" class="btn btn--outline" data-again="${o.id}">Buy again</button><button type="button" class="btn btn--ghost-acct" data-invoice="${o.id}">Invoice</button>${canCancel(o) ? `<button type="button" class="btn btn--ghost-acct acct-cancel" data-cancel="${o.id}">Cancel order</button>` : ""}</div>
          ${o.status === "cancelled" && o.cancelledBy === "customer" ? `<p class="acct-order__note">You cancelled this order${o.paymentStatus === "refund due" || o.paymentStatus === "refund check" ? ". Your refund is being processed" : ""}.</p>` : ""}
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
          <label class="field"><span>Email <em>(you sign in with this)</em></span><input name="email" type="email" value="${esc(p.email)}" readonly aria-readonly="true" style="opacity:.7"></label>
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
      <div class="acct-card acct-danger"><div><b>Delete my account</b><small class="muted">Deletes your account and signs you out on every device. Past orders stay with the store for its records.</small></div><button type="button" class="btn btn--outline" id="delAcct">Delete</button></div>`;
    },
  };

  /* ---------- Clicks: one listener for the whole page (panels re-render, the page element stays) ---------- */
  page.addEventListener("click", (e) => {
    // only the Light/Dark buttons (the <html> element also carries data-mode in dark mode)
    const m = e.target.closest("button[data-mode]");
    if (m && page.contains(m)) { JBMode.set(m.dataset.mode, m); $$("[data-mode]", page).forEach((b) => b.classList.toggle("is-on", b.dataset.mode === m.dataset.mode)); return; }
    const prof = getProfile(); if (!prof) return;
    const payBtn = e.target.closest("[data-pay]");
    if (payBtn) { const o = myOrders(prof).find((x) => x.id === payBtn.dataset.pay); if (o) resumeUpiPayment(o); return; }
    const again = e.target.closest("[data-again]"), inv = e.target.closest("[data-invoice]");
    if (again) {
      const o = myOrders(prof).find((x) => x.id === again.dataset.again); let n = 0;
      o.items.forEach((l) => { if (byId(l.id) && stockOf(l.id) > 0) { addToCart(l.id, l.size || "", l.qty); n++; } });
      n ? (toast(`Added ${n} item${n === 1 ? "" : "s"} to your cart`), openDrawer($("#cart"))) : toast("Those items are sold out right now");
    }
    if (inv) printInvoice(myOrders(prof).find((x) => x.id === inv.dataset.invoice));
    const cx = e.target.closest("[data-cancel]");
    if (cx) { const o = myOrders(prof).find((x) => x.id === cx.dataset.cancel); if (o) askCancel(o, () => render("orders")); }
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
      del.onclick = async () => {
        if (!del.classList.contains("is-confirm")) { del.classList.add("is-confirm"); del.textContent = "Tap again to delete"; return; }
        const id = JBData.user()?.id;
        try { await JBData.auth.deleteAccount(); } catch (err) { toast(err.message); return; }
        try { localStorage.removeItem(EXTRA(id)); } catch {}
        paintHeaderAvatar(); toast("Your account was deleted"); location.hash = "#/account"; render();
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
    if (!f.name.value) { f.name.value = p.name; f.phone.value = p.phone || ""; }
    f.email.value = p.email; f.email.readOnly = true; // orders go to the signed-in account's email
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
    // one tap emails a code to the address on the order; entering it proves the email is theirs
    $("#joinBtn").onclick = async (e) => {
      const btn = e.currentTarget;
      btn.classList.add("is-busy");
      try { await JBData.auth.requestCode(c.email); }
      catch (err) { btn.classList.remove("is-busy"); if (!err.data?.resendIn) return toast(err.message); }
      join.innerHTML = `<form class="join__otp" id="joinOtp" novalidate>
          <div><b>Enter the code we emailed you</b><small>Sent to ${esc(c.email)}. It confirms the email is yours. Not in your inbox? Check <b>Spam</b> or <b>Promotions</b>.</small></div>
          <label class="field"><input name="code" class="otp-input otp-input--sm" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" aria-label="6-digit code"></label>
          <button class="btn btn--accent">Verify</button></form>`;
      const form = $("#joinOtp"), input = form.elements.code;
      input.addEventListener("input", () => (input.value = input.value.replace(/\D/g, "")));
      input.focus();
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        if (!showErrors(form, { code: /^\d{6}$/.test(input.value) ? "" : "Enter the 6-digit code" })) return;
        form.querySelector("button").classList.add("is-busy");
        try {
          const { user, isNew } = await JBData.auth.verify(c.email, input.value);
          if (!user.name) await JBData.auth.updateProfile({ name: c.name, phone: c.phone });
          signedIn(JBData.user(), isNew);
          const prof = getProfile();
          if (!prof.addresses.some((a) => a.pin === addr.pin && a.line1.toLowerCase() === addr.line1.toLowerCase())) { prof.addresses.push({ id: uid(), ...addr, isDefault: !prof.addresses.length }); saveProfile(prof); }
        } catch (err) { form.querySelector("button").classList.remove("is-busy"); showErrors(form, { code: err.message }); return; }
        join.innerHTML = `<div><b>You're in, ${esc(c.name.split(" ")[0])}! 🎉</b><small>This order is now in My account with live tracking.</small></div><a class="btn btn--outline" href="#/account/orders" id="joinGo">View my orders</a>`;
        $("#joinGo").onclick = () => { closeCheckout(); };
      };
    };
  });

  /* Order status changes made in the admin panel (another tab) show up live */
  addEventListener("storage", (e) => {
    if (e.key === JBData.KEY && document.body.classList.contains("on-acct") && getProfile()?.name && (tab === "orders" || tab === "overview")) render(tab);
  });
  addEventListener("jb:mode", () => { if (document.body.classList.contains("on-acct")) $$("[data-mode]", page).forEach((b) => b.classList.toggle("is-on", b.dataset.mode === JBMode.get())); });

  window.JBAccount = { render, profile: getProfile };
  addEventListener("jb:user", paintHeaderAvatar);
  paintHeaderAvatar();
  // fx.js (theme controls) loads after this file, so open a deep-linked account page once everything is ready
  addEventListener("DOMContentLoaded", () => { if (/^#\/account/.test(location.hash)) route(); });
})();
