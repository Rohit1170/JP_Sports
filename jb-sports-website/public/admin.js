/* JB Sports Admin.
   Reads/writes the shared store in data.js. Content edits (products, categories, sections, coupons, site text)
   go to the DRAFT and reach the website only when the admin presses Publish; Preview shows the draft site.
   Stock and order status are operational and apply immediately. New orders placed on the website in
   another tab arrive here live (storage event). */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
  const DAY = 86400000;
  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const fmtShort = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const timeAgo = (iso) => {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return "just now"; if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`; if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
    return fmtDate(iso);
  };
  const initials = (name = "") => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const slugify = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* ---------- Admin sign-in (the design's screens; the server checks everything) ----------
     First visit: set an email + password; a one-time recovery code is shown to save. After that: sign in.
     Forgot: the recovery code resets the password (and issues a new code). The server keeps only salted hashes,
     locks sign-in for 30 seconds after five wrong tries, and the store data only arrives after sign-in. */
  const strength = (p) => [p.length >= 8, /[A-Z]/.test(p) && /[a-z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p) || p.length >= 14].filter(Boolean).length;
  const pwRule = (p, p2) => p.length < 8 ? "Use at least 8 characters." : strength(p) < 3 ? "Mix upper and lower case, a number, and ideally a symbol." : p !== p2 ? "The two passwords don't match." : "";
  function openGate() {
    const gate = $("#gate"), forms = ["#authSetup", "#authLogin", "#authForgot", "#authCode"].map((s) => $(s));
    const showForm = (f) => { forms.forEach((x) => (x.hidden = x !== f)); f.querySelector(".auth__err") && (f.querySelector(".auth__err").textContent = ""); setTimeout(() => f.querySelector("input")?.focus(), 50); };
    const err = (f, m) => (f.querySelector(".auth__err").textContent = m);
    const busy = (f, on) => { const b = f.querySelector('button[type="submit"]'); if (b) { b.disabled = on; b.style.opacity = on ? ".6" : ""; } };
    const go = () => { gate.classList.add("is-leaving"); setTimeout(() => location.reload(), reduce ? 0 : 600); };
    const post = async (url, body) => {
      const r = await fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Something went wrong. Try again.");
      return data;
    };
    gate.hidden = false;
    // show / hide password, live strength meter
    $$(".auth__eye", gate).forEach((b) => (b.onclick = () => { const i = b.previousElementSibling, on = i.type === "password"; i.type = on ? "text" : "password"; b.classList.toggle("is-on", on); b.setAttribute("aria-label", on ? "Hide password" : "Show password"); }));
    $$(".auth__meter", gate).forEach((m) => { const i = m.previousElementSibling.querySelector("input"); i.addEventListener("input", () => { const s = strength(i.value); m.style.setProperty("--s", i.value ? s : 0); m.style.setProperty("--c", ["#ef4444", "#ef4444", "#f59e0b", "#84cc16", "#22c55e"][s]); }); });
    let issued = "";
    const showCode = (code) => { issued = code; $("#codeOut").textContent = code; showForm($("#authCode")); };
    $("#copyCode").onclick = () => { navigator.clipboard?.writeText(issued); $("#copyCode").textContent = "Copied ✓"; };
    $("#codeDone").onclick = go;
    $("#toForgot").onclick = () => showForm($("#authForgot"));
    $("#toLogin").onclick = () => showForm($("#authLogin"));
    const run = async (f, fn) => { busy(f, true); try { await fn(); } catch (e) { err(f, e.message); } finally { busy(f, false); } };

    $("#authSetup").onsubmit = (e) => {
      e.preventDefault(); const f = e.target, email = f.email.value.trim(), m = pwRule(f.pw.value, f.pw2.value);
      if (!f.key.value) return err(f, "Enter the setup password (ADMIN_PASSWORD in the server's .env file).");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err(f, "Enter a valid email address.");
      if (m) return err(f, m);
      run(f, async () => { const { code } = await post("/api/admin/setup", { setupKey: f.key.value, email, password: f.pw.value }); f.reset(); showCode(code); });
    };
    $("#authLogin").onsubmit = (e) => {
      e.preventDefault(); const f = e.target;
      if (!f.email.value.trim() || !f.pw.value) return err(f, "Enter your email and password.");
      run(f, async () => {
        try { await post("/api/admin/login", { email: f.email.value.trim(), password: f.pw.value }); }
        catch (ex) { f.pw.value = ""; f.pw.classList.add("is-bad"); setTimeout(() => f.pw.classList.remove("is-bad"), 1200); throw ex; }
        try { localStorage.setItem("jb-admin-email", f.email.value.trim()); } catch {}
        f.reset(); go();
      });
    };
    $("#authForgot").onsubmit = (e) => {
      e.preventDefault(); const f = e.target, m = pwRule(f.pw.value, f.pw2.value);
      if (!f.code.value.trim()) return err(f, "Enter your recovery code.");
      if (m) return err(f, m);
      run(f, async () => { const { code } = await post("/api/admin/reset", { code: f.code.value, password: f.pw.value }); f.reset(); showCode(code); });   // a fresh code replaces the used one
    };
    if (window.JB_BOOT?.needsPassword) { forms.forEach((x) => (x.hidden = true)); $("#authNote").textContent = "Admin sign-in can't be set up yet. Add ADMIN_PASSWORD to the server's .env file and restart it."; return; }
    if (window.JB_BOOT?.setup) return showForm($("#authSetup"));
    showForm($("#authLogin"));
    let last = ""; try { last = localStorage.getItem("jb-admin-email") || ""; } catch {}
    if (last) { $("#authLogin").email.value = last; setTimeout(() => $("#authLogin").pw.focus(), 60); }
  }

  // not signed in: show only the sign-in screens; the server sends store data after sign-in
  if (!JBData.isAdmin) {
    setTimeout(() => { $("#boot").classList.add("is-gone"); openGate(); }, reduce ? 0 : 600);
    return;
  }

  let db = JBData.load();
  const draft = () => db.content.draft;
  const live = () => db.content.live;
  const stockOf = (id) => (id in db.stock ? db.stock[id] : 0);
  const productImg = (p) => p.img || `images/products/${p.id}.jpg`;
  // a real sale: not cancelled, and not a UPI order still waiting for its payment
  const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/; // same rule as the server
  const isSale = (o) => o.status !== "cancelled" && o.status !== "pending";
  const toCheck = () => db.orders.filter((o) => o.status === "pending" && o.paymentStatus === "submitted");
  const productById = (id) => draft().products.find((p) => p.id === id) || live().products.find((p) => p.id === id);
  const catName = (slug) => (draft().categories.find((c) => c.slug === slug) || {}).name || slug;
  const thumb = (src, label = "", cls = "thumb") => `<span class="${cls}">${esc(initials(label) || "•")}${src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;

  /* ---------- Icons ---------- */
  const ICONS = {
    payments: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3M14 21h3M21 14v1"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    orders: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    products: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    categories: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><circle cx="17.5" cy="17.5" r="3.5"/>',
    sections: '<rect x="3" y="3" width="18" height="6" rx="1.5"/><rect x="3" y="12" width="8" height="9" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/>',
    coupons: '<path d="M3 9a3 3 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a3 3 0 0 0 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1Z"/><path d="M14 5v2M14 11v2M14 17v2"/>',
    customers: '<circle cx="9" cy="8" r="4"/><path d="M2 21c1-4 4-6 7-6s6 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M22 21c-.5-2.5-2-4.3-4-5.2"/>',
    content: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
    rupee: '<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10"/>', box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    banner: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h6M7 14h10"/>',
    row: '<rect x="3" y="6" width="5" height="12" rx="1"/><rect x="10" y="6" width="5" height="12" rx="1"/><rect x="17" y="6" width="4" height="12" rx="1"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    publish: '<path d="M12 19V5M5 12l7-7 7 7"/>', moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/>',
    truck: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    spark: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>', cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    schemes: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    wa: '<path d="M12 2.6a9.4 9.4 0 0 0-8.1 14.1L2.6 21.4l4.8-1.3A9.4 9.4 0 1 0 12 2.6Z"/><path d="M8.7 7.4c.2-.4.5-.4.8-.4h.6c.2 0 .4.1.5.4l.8 1.9c.1.2 0 .5-.1.7l-.6.7c-.1.1-.1.3 0 .5a6.7 6.7 0 0 0 3.2 2.8c.2.1.4.1.5-.1l.8-1c.2-.2.4-.2.6-.1l1.8.9c.3.1.4.3.4.5 0 .5-.2 1.5-.9 2-.6.5-1.6.6-2.4.4a10 10 0 0 1-6.1-5.4c-.5-1.2-.5-2.6.1-3.3Z" fill="currentColor" stroke="none"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  };
  const icon = (n, cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24">${ICONS[n] || ""}</svg>`;

  const LIST_LABELS = { new: "New arrivals", drop: "Weekly price drop", trending: "Trending gallery", kids: "Kids range", skating: "Skating collection" };
  const TYPES = [["shoe", "Shoes · UK 6–11"], ["jersey", "Apparel · S–XXL"], ["skate", "Skates · UK 5–10"], ["one", "One size"]];
  const ARTS = ["ball", "basketball", "volleyball", "shuttle", "bat", "paddle", "dumbbell", "shoe", "skate", "jersey"];
  // sizes per product type (same lists as the website and the server); stock can be kept per size under "id::size"
  const SIZE_LISTS = JBSeed.SIZES;
  const sizesOf = (p) => SIZE_LISTS[p?.art] || [];
  const sizeKey = (id, s) => `${id}::${s}`;
  const tracksSizes = (id) => Object.keys(db.stock).some((k) => k.startsWith(`${id}::`));
  const sizeLeft = (id, s) => db.stock[sizeKey(id, s)] || 0;
  const syncTotal = (id) => { if (tracksSizes(id)) db.stock[id] = Object.keys(db.stock).filter((k) => k.startsWith(`${id}::`)).reduce((a, k) => a + Math.max(0, db.stock[k] || 0), 0); };
  // jersey styles: every jersey has a sleeve type and a neck type (e.g. short sleeve + round neck)
  const SLEEVES = [["sleeveless", "Sleeveless"], ["short", "Short sleeve"], ["off-shoulder", "Off-shoulder"]];
  const NECKS = [["round", "Round neck"], ["v", "V neck"], ["collar", "Collar"]];
  const STATUSES = ["placed", "packed", "shipped", "delivered"];
  const PALETTE = ["#38bdf8", "#22e08f", "#ef7f2b", "#a78bfa", "#f472b6", "#facc15", "#60a5fa", "#34d399", "#fb923c", "#94a3b8"];
  const LIB = [
    ...["n1", "n2", "n3", "n4", "n5", "n6", "n7", "n8", "d1", "d3", "d4", "t1", "t2", "t3", "t4", "k1", "k2", "k3", "k4", "s1", "s2", "s3", "s4"].map((id) => `images/products/${id}.jpg`),
    ...[1, 2, 3, 4, 5].map((i) => `images/best/best-${i}.jpg`), ...[1, 2, 3].map((i) => `images/collections/collection-${i}.jpg`),
    ...["football", "basketball", "badminton", "cricket", "track-field", "volleyball", "pickleball"].map((s) => `images/sports/${s}.jpg`),
  ];
  const DASH_WIDGETS = [["hero", "Welcome & monthly target"], ["kpis", "Key numbers"], ["trend", "Performance chart"], ["funnel", "Conversion funnel"], ["sport", "Sales by sport"], ["pipeline", "Order pipeline"], ["inventory", "Inventory health"], ["heatmap", "When customers buy"], ["cities", "Top cities"], ["top", "Top products"], ["recent", "Recent orders"], ["activity", "Activity"]];
  const BUILTINS = [
    ["marquee", "Speed marquee", "Giant scrolling sport names"], ["newArrivals", "New arrivals", "Product grid with sport tabs"],
    ["statement", "Brand statement", "Words light up as you scroll"], ["passion", "Pick your game", "Stacking full-screen sport panels"],
    ["trending", "Trending gallery", "Pinned sideways-scrolling products"], ["sports", "Explore all sports", "Sport category tiles"],
    ["drop", "Weekly price drop", "Deals with countdown"], ["collections", "Collections", "Kids and skating ranges"], ["stats", "Stats", "Count-up numbers"],
    ["trust", "Trust strip", "Shipping, returns, EMI and advice"], ["newsletter", "Newsletter", "Email sign-up band"], ["bigcta", "Closing call to action", "Giant “Let's play” link above the footer"],
    ["custom", "Your sections", "The product rows and banners you created"],
  ];
  const SKINS = [
    ["normal", "Classic JB", "Brand blue with sporty orange", ["#175893", "#ef7f2b", "#0a2540"]],
    ["xmas", "Christmas", "Festive red & green, optional snowfall", ["#c8102e", "#146b3a", "#0b2a1a"]],
    ["neon", "Stadium Neon", "Floodlit teal and lime", ["#0d9488", "#84cc16", "#031a17"]],
    ["sunset", "Sunset Rush", "Golden-hour pink and orange", ["#be185d", "#fb923c", "#2a0a1f"]],
  ];
  const homeD = () => (draft().home = { ...JBData.clone(JBData.HOME), ...(draft().home || {}) });
  // "home.panels.0.title" → draft().home.panels[0].title
  const getPath = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), draft());
  const setPath = (path, v) => { const ks = path.split("."), last = ks.pop(); ks.reduce((o, k) => (o[k] = o[k] ?? {}), draft())[last] = v; };

  /* ---------- Saving ---------- */
  function commit(msg, action) {
    if (!JBData.save(db)) {
      db = JBData.load();
      toast("Couldn't save. The browser's storage is full. Remove some uploaded images and try again.", "error");
      return false;
    }
    refreshChrome();
    schedulePreview();
    if (msg) toast(msg, "ok", action);
    return true;
  }
  const previewAction = { label: "Preview", fn: () => openPreview() };

  /* ---------- Toasts / confirm ---------- */
  function toast(msg, type = "ok", action) {
    const box = $("#toasts");
    while (box.children.length > 3) box.firstElementChild.remove();
    const ic = { ok: "check", error: "alert", order: "cart", info: "info" }[type] || "check";
    const el = document.createElement("div");
    el.className = `toast toast--${type}`;
    el.innerHTML = `<span class="toast__icon">${icon(ic)}</span><span class="toast__msg">${msg}</span>${action ? `<button class="toast__btn">${esc(action.label)}</button>` : ""}`;
    if (action) el.querySelector(".toast__btn").onclick = () => { action.fn(); dismiss(); };
    box.appendChild(el);
    const dismiss = () => { el.classList.add("is-out"); setTimeout(() => el.remove(), 350); };
    setTimeout(dismiss, type === "order" ? 7000 : 4200);
  }
  function confirmBox(title, text, okLabel = "Confirm", danger = false) {
    return new Promise((resolve) => {
      const m = $("#modal");
      m.innerHTML = `<div class="modal__box" role="alertdialog" aria-modal="true"><h3>${esc(title)}</h3><p>${text}</p>
        <div class="modal__btns"><button class="btn btn--ghost" data-r="0">Cancel</button><button class="btn ${danger ? "btn--danger" : "btn--primary"}" data-r="1">${esc(okLabel)}</button></div></div>`;
      m.hidden = false;
      m.querySelector('[data-r="1"]').focus();
      const done = (v) => { m.hidden = true; m.innerHTML = ""; resolve(v); };
      m.onclick = (e) => { const b = e.target.closest("[data-r]"); if (b) done(b.dataset.r === "1"); else if (e.target === m) done(false); };
    });
  }

  function promptBox(title, label, value) {
    return new Promise((resolve) => {
      const m = $("#modal");
      m.innerHTML = `<form class="modal__box" role="dialog" aria-modal="true"><h3>${esc(title)}</h3>
        <label class="field" style="margin:14px 0 20px"><span>${esc(label)}</span><input type="number" min="1" name="v" value="${esc(value)}"></label>
        <div class="modal__btns"><button type="button" class="btn btn--ghost" data-r="0">Cancel</button><button class="btn btn--primary">Save</button></div></form>`;
      m.hidden = false;
      const form = m.querySelector("form"), input = form.elements.v;
      setTimeout(() => input.select(), 30);
      const done = (v) => { m.hidden = true; m.innerHTML = ""; resolve(v); };
      form.onsubmit = (e) => { e.preventDefault(); done(+input.value); };
      m.onclick = (e) => { if (e.target.closest('[data-r="0"]') || e.target === m) done(null); };
    });
  }

  /* Printable invoice in a new window */
  function printInvoice(id) {
    const o = db.orders.find((x) => x.id === id);
    if (!o) return;
    const logo = new URL("images/emblem.png", location.href).href, word = new URL("images/wordmark.png", location.href).href;
    const w = open("", "_blank");
    if (!w) return toast("Allow pop-ups to print invoices", "error");
    const c = o.customer;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice #${o.id}</title>
      <style>body{font:14px/1.5 Poppins,system-ui,sans-serif;color:#0f172a;max-width:760px;margin:40px auto;padding:0 24px}
      header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #175893;padding-bottom:18px}
      header div{display:flex;gap:12px;align-items:center}header img.e{width:54px}header img.w{height:40px}
      h1{font-size:26px;margin:0;color:#175893}.meta{display:flex;justify-content:space-between;gap:20px;margin:24px 0}
      .meta b{display:block;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.08em}
      table{width:100%;border-collapse:collapse;margin-top:10px}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#64748b;border-bottom:1px solid #e2e8f0;padding:8px 0}
      td{padding:10px 0;border-bottom:1px solid #f1f5f9}td:last-child,th:last-child{text-align:right}
      .tot{margin-left:auto;width:280px;margin-top:16px}.tot div{display:flex;justify-content:space-between;padding:4px 0}
      .tot .g{font-size:18px;font-weight:700;border-top:2px solid #0f172a;margin-top:6px;padding-top:8px}
      footer{margin-top:40px;color:#64748b;font-size:12px;text-align:center}@media print{button{display:none}}</style></head><body>
      <header><div><img class="e" src="${logo}"><img class="w" src="${word}"></div><div><h1>Invoice</h1></div></header>
      <div class="meta"><div><b>Billed to</b>${esc(c.name)}<br>${[c.line1, c.line2, c.city, c.state, c.pin].filter(Boolean).map(esc).join(", ")}<br>${[c.phone, c.email].filter(Boolean).map(esc).join(" · ")}</div>
        <div><b>Invoice</b>#${o.id}<br>${fmtDate(o.date)}<br>${esc(o.method)}</div></div>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>
      ${o.items.map((l) => `<tr><td>${esc(l.name)}${l.size ? ` · Size ${esc(l.size)}` : ""}</td><td>${l.qty}</td><td>${inr(l.price)}</td><td>${inr(l.price * l.qty)}</td></tr>`).join("")}</tbody></table>
      <div class="tot"><div><span>Subtotal</span><span>${inr(o.subtotal)}</span></div>${o.discount ? `<div><span>${o.coupon ? `Coupon ${esc(o.coupon)}` : "Discount"}</span><span>−${inr(o.discount)}</span></div>` : ""}${o.channel === "store" ? "" : `<div><span>Delivery</span><span>${o.shipping ? inr(o.shipping) : "Free"}</span></div>`}<div class="g"><span>Total</span><span>${inr(o.total)}</span></div></div>
      <footer>JB Sports · The Fitness &amp; Sports Store · Thank you for shopping with us!</footer>
      <script>window.onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  }

  /* ---------- Bill on WhatsApp ----------
     Opens WhatsApp (app or web) with the bill already typed to the customer's number; you press Send. */
  function billText(o) {
    const lines = o.items.map((l) => `• ${l.qty} × ${l.name}${l.size ? ` (Size ${l.size})` : ""} = ${inr(l.price * l.qty)}`);
    return [`*JB Sports – The Fitness & Sports Store*`, `Bill #${o.id} · ${fmtDate(o.date)}`, "", `Hi ${o.customer.name.split(" ")[0]}, thank you for shopping with us! 🏆`, "",
      ...lines, "", `Subtotal: ${inr(o.subtotal)}`, ...(o.discount ? [`Discount: −${inr(o.discount)}`] : []), ...(o.shipping ? [`Delivery: ${inr(o.shipping)}`] : []),
      `*Total: ${inr(o.total)}*`, `Paid by: ${o.method}`, "", "Shop online anytime: " + location.origin].join("\n");
  }
  const billLink = (o) => `https://wa.me/91${String(o.customer.phone || "").replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(billText(o))}`;
  function sendBill(o, win) {
    const url = billLink(o);
    if (win && !win.closed) win.location.href = url;
    else if (!open(url, "_blank", "noopener")) { toast("Allow pop-ups to open WhatsApp", "error", { label: "Open WhatsApp", fn: () => open(url, "_blank", "noopener") }); return; }
    JBData.log(db, `Sent bill #${o.id} to ${o.customer.name} on WhatsApp`); commit();
  }

  /* ---------- In-store sale ----------
     A customer buys in the shop: their details, what they bought (size and quantity), how they paid.
     Saving records it as a completed order, takes the items out of the website's stock, and can open
     WhatsApp with the bill for their number. */
  function openStoreSale() {
    const prods = [...new Map([...live().products, ...draft().products].map((p) => [p.id, p])).values()].sort((a, b) => a.name.localeCompare(b.name));
    const pById = (id) => prods.find((p) => p.id === id);
    const lines = [{ id: "", size: "", qty: 1 }];
    // what's left of a product (or one size of it) after the lines already on this bill
    const leftFor = (id, size, skip) => {
      const tracked = tracksSizes(id);
      const have = tracked && size ? sizeLeft(id, size) : tracked ? 0 : stockOf(id);
      const used = lines.reduce((a, l, i) => a + (i !== skip && l.id === id && (!tracked || l.size === size) ? l.qty : 0), 0);
      return have - used;
    };
    openDrawer({
      title: "Counter bill · customer in the shop", wide: true,
      body: `<form id="sForm" novalidate>
        <div class="form-section"><h3>Customer</h3>
          <div class="form-grid">
            <label class="field"><span>Mobile number</span><input name="phone" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit number" autocomplete="off"></label>
            <label class="field"><span>Name</span><input name="name" maxlength="80" placeholder="Customer's name" autocomplete="off"></label>
            <label class="field wide"><span>Email <em>(optional)</em></span><input name="email" type="email" maxlength="120" autocomplete="off"></label>
          </div>
          <small class="muted" id="sKnown"></small>
        </div>
        <div class="form-section"><h3>What they bought</h3>
          <div class="sale-lines" id="sLines"></div>
          <button type="button" class="btn btn--ghost btn--sm" id="sAdd">${icon("plus")}Add another item</button>
        </div>
        <div class="form-section"><h3>Payment</h3>
          <div class="form-grid">
            <div class="field"><span>Paid by</span><div class="seg" id="sPay" role="radiogroup">${[["cash", "Cash"], ["upi", "UPI"], ["card", "Card"]].map(([v, l], i) => `<button type="button" data-pay="${v}" class="${i ? "" : "is-on"}" role="radio" aria-checked="${!i}">${l}</button>`).join("")}</div></div>
            <label class="field"><span>Discount (₹) <em>(optional)</em></span><input name="discount" type="number" min="0" placeholder="0"></label>
            <label class="field wide"><span>Note <em>(optional)</em></span><input name="note" maxlength="200" placeholder="e.g. exchange, gift wrap"></label>
          </div>
        </div>
        <div class="sale-total" id="sTotal"></div>
        <p class="sale-err" id="sErr" role="alert"></p>
      </form>`,
      foot: `<button class="btn btn--ghost" data-act="close-drawer" style="margin-right:auto">Cancel</button><button class="btn btn--ghost" id="sSave">${icon("check")}Save sale</button><button class="btn btn--wa" id="sSaveWa">${icon("wa")}Save &amp; send bill</button>`,
    });
    const form = $("#sForm");
    let pay = "cash";
    const totals = () => {
      const sub = lines.reduce((a, l) => a + (pById(l.id)?.price || 0) * l.qty, 0);
      const disc = Math.min(sub, Math.max(0, Math.round(+form.elements.discount.value || 0)));
      return { sub, disc, total: sub - disc };
    };
    const paintTotal = () => { const t = totals(); $("#sTotal").innerHTML = `<span>Subtotal <b class="mono">${inr(t.sub)}</b></span>${t.disc ? `<span>Discount <b class="mono">−${inr(t.disc)}</b></span>` : ""}<span class="sale-total__g">Total <b class="mono">${inr(t.total)}</b></span>`; };
    const paintLines = () => {
      $("#sLines").innerHTML = lines.map((l, i) => {
        const p = pById(l.id), sizes = p ? sizesOf(p) : [], tracked = p && tracksSizes(p.id);
        const max = p ? Math.max(0, leftFor(l.id, l.size, i)) : 0;
        return `<div class="sale-line" data-i="${i}">
          <div class="field sale-pick"><span>Product</span>${p
            ? `<button type="button" class="sale-pick__chosen" data-l="change" title="Change product">${thumb(p.img, p.name)}<span><b>${esc(p.name)}</b><small>${inr(p.price)} · ${stockOf(p.id)} in stock</small></span><em>Change</em></button>`
            : `<input type="search" data-l="q" placeholder="Search by name, sport or code…" autocomplete="off" aria-label="Search products"><div class="sale-pick__list" role="listbox" hidden></div>`}</div>
          ${sizes.length ? `<label class="field"><span>Size</span><select data-l="size"><option value="">Size…</option>${sizes.map((s) => { const n = tracked ? sizeLeft(p.id, s) : null, off = tracked && n <= 0; return `<option value="${esc(s)}" ${s === l.size ? "selected" : ""} ${off ? "disabled" : ""}>${esc(s)}${tracked ? (off ? " · not available" : ` · ${n} left`) : ""}</option>`; }).join("")}</select></label>` : `<span class="field"></span>`}
          <label class="field"><span>Qty</span><input data-l="qty" type="number" min="1" max="${max || 1}" value="${l.qty}"></label>
          <b class="sale-line__amt mono">${p ? inr(p.price * l.qty) : "—"}</b>
          ${lines.length > 1 ? `<button type="button" class="icon-btn icon-btn--sm icon-btn--danger" data-l="del" aria-label="Remove item">${icon("trash")}</button>` : "<span></span>"}
        </div>`;
      }).join("");
      paintTotal();
    };
    paintLines();
    $("#sLines").addEventListener("change", (e) => {
      const row = e.target.closest(".sale-line"); if (!row) return;
      const l = lines[+row.dataset.i], k = e.target.dataset.l;
      if (k === "size") l.size = e.target.value;
      else if (k === "qty") l.qty = Math.max(1, Math.round(+e.target.value || 1));
      else return;
      paintLines();
    });
    // product search: type a few letters, pick from the list (arrow keys + Enter work too)
    const norm = (s) => String(s || "").toLowerCase();
    const matches = (q) => {
      const words = norm(q).split(/\s+/).filter(Boolean);
      return prods.filter((x) => { const hay = norm(`${x.name} ${x.sport} ${x.id} ${x.tag || ""}`); return words.every((w) => hay.includes(w)); })
        .sort((a, b) => (stockOf(b.id) > 0) - (stockOf(a.id) > 0)).slice(0, 8);
    };
    const showList = (input) => {
      const list = input.nextElementSibling, found = matches(input.value);
      list.hidden = false;
      list.innerHTML = found.length ? found.map((x, j) => { const n = stockOf(x.id); return `<button type="button" role="option" class="sale-pick__opt${j === 0 ? " is-hl" : ""}" data-pick="${x.id}" ${n <= 0 ? "disabled" : ""}>${thumb(x.img, x.name)}<span><b>${esc(x.name)}</b><small>${esc(draft().categories.find((c) => c.slug === x.sport)?.name || x.sport)} · ${inr(x.price)}</small></span><em class="${n <= 0 ? "is-out" : n <= 5 ? "is-low" : ""}">${n <= 0 ? "Sold out" : `${n} left`}</em></button>`; }).join("")
        : `<p class="sale-pick__none">No product matches “${esc(input.value)}”</p>`;
    };
    const pick = (row, id) => { const l = lines[+row.dataset.i]; l.id = id; l.size = ""; l.qty = 1; paintLines(); const next = $(`.sale-line[data-i="${row.dataset.i}"] [data-l="size"]`); next?.focus(); };
    $("#sLines").addEventListener("input", (e) => { if (e.target.dataset.l === "q") showList(e.target); });
    $("#sLines").addEventListener("focusin", (e) => { if (e.target.dataset.l === "q") showList(e.target); });
    $("#sLines").addEventListener("focusout", (e) => { if (e.target.dataset.l === "q") setTimeout(() => { if (!e.target.parentNode?.contains(document.activeElement)) e.target.nextElementSibling && (e.target.nextElementSibling.hidden = true); }, 150); });
    $("#sLines").addEventListener("keydown", (e) => {
      if (e.target.dataset.l !== "q") return;
      const opts = $$(".sale-pick__opt:not([disabled])", e.target.parentNode), at = opts.findIndex((o) => o.classList.contains("is-hl"));
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = opts[(at + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length]; opts.forEach((o) => o.classList.toggle("is-hl", o === n)); n?.scrollIntoView({ block: "nearest" }); }
      if (e.key === "Enter") { e.preventDefault(); const o = opts[Math.max(0, at)]; if (o) pick(e.target.closest(".sale-line"), o.dataset.pick); }
    });
    $("#sLines").addEventListener("click", (e) => {
      const opt = e.target.closest("[data-pick]");
      if (opt) return pick(opt.closest(".sale-line"), opt.dataset.pick);
      const ch = e.target.closest('[data-l="change"]');
      if (ch) { const i = +ch.closest(".sale-line").dataset.i; lines[i].id = ""; lines[i].size = ""; paintLines(); $(`.sale-line[data-i="${i}"] [data-l="q"]`)?.focus(); return; }
      const b = e.target.closest('[data-l="del"]'); if (!b) return; lines.splice(+b.closest(".sale-line").dataset.i, 1); paintLines();
    });
    $("#sAdd").onclick = () => { lines.push({ id: "", size: "", qty: 1 }); paintLines(); $(`.sale-line[data-i="${lines.length - 1}"] [data-l="q"]`)?.focus(); };
    setTimeout(() => form.elements.phone.focus(), 300);
    form.elements.discount.addEventListener("input", paintTotal);
    $("#sPay").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; pay = b.dataset.pay; $$("#sPay button").forEach((x) => { x.classList.toggle("is-on", x === b); x.setAttribute("aria-checked", x === b); }); };
    // a returning customer: fill in their name and email from their last order
    form.elements.phone.addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10);
      const prev = e.target.value.length === 10 && db.orders.find((o) => (o.customer.phone || "").slice(-10) === e.target.value);
      $("#sKnown").textContent = prev ? `Returning customer: ${prev.customer.name}, ${customers().find((c) => c.key === (prev.customer.email || prev.customer.phone || prev.customer.name))?.orders.length || 1} order(s) before` : "";
      if (prev) { if (!form.elements.name.value) form.elements.name.value = prev.customer.name; if (!form.elements.email.value && prev.customer.email) form.elements.email.value = prev.customer.email; }
    });

    const save = async (withBill) => {
      clearErrs(form); $("#sErr").textContent = "";
      const f = form.elements;
      let bad = false;
      if (!/^[6-9]\d{9}$/.test(f.phone.value)) { fieldErr(form, "phone", "Enter a 10-digit mobile number"); bad = true; }
      if (f.name.value.trim().length < 2) { fieldErr(form, "name", "Enter the customer's name"); bad = true; }
      const chosen = lines.filter((l) => l.id);
      if (!chosen.length) { $("#sErr").textContent = "Add at least one product."; bad = true; }
      const noSize = chosen.find((l) => sizesOf(pById(l.id)).length && !l.size);
      if (noSize) { $("#sErr").textContent = `Choose a size for ${pById(noSize.id).name}.`; bad = true; }
      if (bad) return;
      const win = withBill ? open("about:blank", "_blank") : null; // opened now, while the click still counts, so pop-up blockers allow it
      const btns = [$("#sSave"), $("#sSaveWa")]; btns.forEach((b) => b.classList.add("is-busy"));
      try {
        const o = await JBData.adminStoreSale({ customer: { name: f.name.value.trim(), phone: f.phone.value, email: f.email.value.trim() }, items: chosen.map((l) => ({ id: l.id, size: l.size, qty: l.qty })), discount: totals().disc, payment: pay, note: f.note.value.trim() });
        db = JBData.load();
        if (withBill) sendBill(o, win);
        refreshChrome(); closeDrawer();
        ui.orders.status = "all"; if (current === "orders") rerender(); else location.hash = "#/orders";
        toast(`Bill #${o.id} saved: ${inr(o.total)}. Stock updated on the website`, "ok", withBill ? null : { label: "Send bill", fn: () => sendBill(o) });
      } catch (err) {
        if (win) win.close();
        btns.forEach((b) => b.classList.remove("is-busy"));
        $("#sErr").textContent = err.message;
        if (err.message && /stock/i.test(err.message)) { db = JBData.load(); paintLines(); }
      }
    };
    $("#sSave").onclick = () => save(false);
    $("#sSaveWa").onclick = () => save(true);
  }

  /* ---------- Drawer ---------- */
  const drawer = $("#drawer");
  let drawerOnClose = null;
  function openDrawer({ title, body, foot = "", wide = false, onClose }) {
    $("#drawerTitle").textContent = title;
    $("#drawerBody").innerHTML = body;
    $("#drawerFoot").innerHTML = foot;
    drawer.classList.toggle("is-wide", wide);
    $("#drawerScrim").hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => drawer.classList.add("is-open"));
    $("#drawerBody").scrollTop = 0;
    drawerOnClose = onClose || null;
    setTimeout(() => $("#drawerBody input, #drawerBody select, #drawerBody textarea")?.focus({ preventScroll: true }), 350);
  }
  function closeDrawer() {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    $("#drawerScrim").hidden = true;
    drawerOnClose?.(); drawerOnClose = null;
  }
  $("#drawerScrim").onclick = closeDrawer;

  /* ---------- Dashboard numbers ----------
     range = 7 or 30 days; every total is compared with the period just before it. */
  const dashPrefs = (() => { try { return { range: 30, metric: "rev", hidden: [], ...JSON.parse(localStorage.getItem("jb-admin-dash") || "{}") }; } catch { return { range: 30, metric: "rev", hidden: [] }; } })();
  const saveDashPrefs = () => { try { localStorage.setItem("jb-admin-dash", JSON.stringify(dashPrefs)); } catch {} };
  const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : a ? 100 : 0);
  function traffic(key) {
    const a = db.analytics || {}, r = (a.days || {})[key] || {}, d = ((a.demo || {}).days || {})[key] || {};
    return ["views", "pdp", "cart", "checkout"].reduce((o, k) => ((o[k] = (r[k] || 0) + (d[k] || 0)), o), {});
  }
  function stats(range = dashPrefs.range) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const mk = (offset) => Array.from({ length: range }, (_, i) => {
      const d = new Date(+today - (offset + range - 1 - i) * DAY);
      return { d, rev: 0, n: 0, units: 0, ...traffic(JBData.dayKey(d)) };
    });
    const cur = mk(0), prev = mk(range);
    const where = new Map([...cur.map((x, i) => [x.d.toDateString(), [cur, i]]), ...prev.map((x, i) => [x.d.toDateString(), [prev, i]])]);
    const bySport = {}, byProduct = {}, byCity = {}, heat = Array.from({ length: 7 }, () => Array(8).fill(0));
    db.orders.filter((o) => isSale(o)).forEach((o) => {
      const dt = new Date(o.date), hit = where.get(dt.toDateString());
      if (!hit) return;
      const [arr, i] = hit, day = arr[i];
      day.rev += o.total; day.n++;
      o.items.forEach((l) => (day.units += l.qty));
      if (arr !== cur) return;
      heat[(dt.getDay() + 6) % 7][Math.floor(dt.getHours() / 3)]++;
      byCity[o.customer.city] = (byCity[o.customer.city] || 0) + o.total;
      o.items.forEach((l) => {
        bySport[l.sport || "other"] = (bySport[l.sport || "other"] || 0) + l.price * l.qty;
        const p = (byProduct[l.id] = byProduct[l.id] || { id: l.id, name: l.name, units: 0, rev: 0 });
        p.units += l.qty; p.rev += l.price * l.qty;
      });
    });
    const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
    const T = (a) => ({ rev: sum(a, "rev"), n: sum(a, "n"), units: sum(a, "units"), views: sum(a, "views"), pdp: sum(a, "pdp"), cart: sum(a, "cart"), checkout: sum(a, "checkout") });
    const c = T(cur), p = T(prev);
    const conv = (t) => (t.views ? (t.n / t.views) * 100 : 0), aov = (t) => (t.n ? t.rev / t.n : 0);
    const pViews = { ...(db.analytics?.products || {}) };
    Object.entries(db.analytics?.demo?.products || {}).forEach(([k, v]) => (pViews[k] = (pViews[k] || 0) + v));
    // today vs yesterday and this calendar month, for the hero banner
    const yest = new Date(+today - DAY), monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    let todayRev = 0, todayN = 0, yRev = 0, monthRev = 0;
    db.orders.filter((o) => isSale(o)).forEach((o) => {
      const dt = new Date(o.date);
      if (dt >= today) { todayRev += o.total; todayN++; } else if (dt >= yest) yRev += o.total;
      if (dt >= monthStart) monthRev += o.total;
    });
    return {
      range, cur, prev, c, p, conv: conv(c), convPrev: conv(p), aov: aov(c), aovPrev: aov(p),
      bySport: Object.entries(bySport).sort((a, b) => b[1] - a[1]),
      cities: Object.entries(byCity).sort((a, b) => b[1] - a[1]).slice(0, 5),
      top: Object.values(byProduct).sort((a, b) => b.units - a.units).slice(0, 5).map((t) => ({ ...t, views: pViews[t.id] || 0 })),
      heat, todayRev, todayN, yRev, monthRev,
    };
  }
  const spark = (vals) => {
    const max = Math.max(...vals, 1), w = 92, h = 34;
    const pts = vals.map((v, i) => `${((i / Math.max(1, vals.length - 1)) * w).toFixed(1)},${(h - 3 - (v / max) * (h - 6)).toFixed(1)}`);
    return `<svg class="kpi__spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="M${pts.join("L")}" stroke="url(#sparkGrad)" vector-effect="non-scaling-stroke"/></svg>`;
  };
  const delta = (v, label) => `<span class="kpi__delta ${v >= 0 ? "up" : "down"}">${v >= 0 ? "▲" : "▼"} ${Math.abs(v)}% <span class="muted">${label}</span></span>`;
  const statusPill = (s, o) => `<span class="status status--${s}"><i class="dot"></i>${s === "pending" ? "awaiting payment" : o?.channel === "store" && s === "delivered" ? "completed · in store" : s}</span>`;

  /* ---------- Views ---------- */
  // how an order was paid: from the checkout's own record (payType), or read from the method label on older orders
  const payType = (o) => o.payType || (/cash on delivery|\bcod\b/i.test(o.method || "") ? "cod" : /upi/i.test(o.method || "") ? "upi" : /net ?banking/i.test(o.method || "") ? "netbanking" : /visa|master|rupay|amex|card|••••/i.test(o.method || "") ? "card" : "other");
  // the store takes UPI (checked by hand) and cash on delivery; cards and net banking arrive with a payment gateway
  const PAY_TYPES = [["all", "All payments"], ["cod", "Cash on delivery"], ["upi", "UPI"], ["store", "In store"], ["quick", "⚡ Quick delivery"]];
  const payMatch = (o, f) => f === "all" || (f === "quick" ? o.speed === "local" : f === "store" ? o.channel === "store" :f === "paid" ? ["upi", "card", "netbanking"].includes(payType(o)) : payType(o) === f && o.channel !== "store");
  const ui = { orders: { status: "all", pay: "all", q: "", sel: new Set() }, products: { q: "", sport: "all", status: "all", view: "table" }, customers: { q: "" } };

  const VIEWS = {
    dashboard: {
      title: "Dashboard", crumb: "Overview",
      render() {
        const s = stats(), R = s.range, vs = `vs previous ${R} days`;
        const hide = new Set(dashPrefs.hidden);
        const W = (key, span, inner) => (hide.has(key) ? "" : `<div class="w w-${span}" data-w="${key}">${inner}</div>`);
        const placed = db.orders.filter((o) => o.status === "placed").length;
        const hr = new Date().getHours();
        const greeting = hr < 5 ? "Working late" : hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
        const goal = db.settings?.monthlyGoal || 250000, goalPct = Math.min(100, (s.monthRev / goal) * 100);
        const dToday = pct(s.todayRev, s.yRev);
        const low = draft().products.filter((p) => stockOf(p.id) > 0 && stockOf(p.id) <= 5).length;
        const out = draft().products.filter((p) => stockOf(p.id) <= 0).length;
        const ok = draft().products.length - low - out;
        const pipe = STATUSES.map((st) => [st, db.orders.filter((o) => o.status === st).length]);
        const heatMax = Math.max(1, ...s.heat.flat());
        let peak = [0, 0]; s.heat.forEach((r, i) => r.forEach((v, j) => { if (v > s.heat[peak[0]][peak[1]]) peak = [i, j]; }));
        const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], SLOTS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];
        const slotName = (j) => ["late night", "early morning", "morning", "late morning", "lunchtime", "afternoon", "evening", "night"][j];
        const funnel = [["Visits", s.c.views], ["Viewed a product", s.c.pdp], ["Added to cart", s.c.cart], ["Started checkout", s.c.checkout], ["Ordered", s.c.n]];
        const demo = db.orders.some((o) => o.demo) || Object.keys(db.analytics?.demo?.days || {}).length;
        return `
        <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
          <linearGradient id="sparkGrad" x1="0" x2="1"><stop offset="0" stop-color="#22e08f"/><stop offset="1" stop-color="#38bdf8"/></linearGradient>
          <linearGradient id="ringGrad" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#22e08f"/><stop offset=".55" stop-color="#38bdf8"/><stop offset="1" stop-color="#ef7f2b"/></linearGradient>
        </defs></svg>
        <div class="page-head">
          <div><h2>Dashboard</h2><p>${R === 7 ? "Last 7 days" : "Last 30 days"} at JB Sports${demo ? ` · <span class="chip chip--violet">Includes demo data</span>` : ""}</p></div>
          <div class="page-head__actions">
            <div class="seg" id="rangeSeg"><button data-r="7" class="${R === 7 ? "is-on" : ""}">7 days</button><button data-r="30" class="${R === 30 ? "is-on" : ""}">30 days</button></div>
            <div class="pop-wrap"><button class="btn btn--ghost" id="customizeBtn">${icon("settings")}Customise</button>
              <div class="pop" id="customizePop" hidden><b>Show on dashboard</b>${DASH_WIDGETS.map(([k, l]) => `<label class="check"><input type="checkbox" data-widget="${k}" ${hide.has(k) ? "" : "checked"}>${l}</label>`).join("")}</div></div>
          </div>
        </div>
        <div class="dash">
        ${W("hero", 12, `<section class="hero-card card spot">
          <div class="hero-card__bg" aria-hidden="true"><i></i><i></i><i></i><span class="hero-card__grid"></span></div>
          <div class="hero-card__main">
            <span class="live-pill"><i></i>Store is live · <span data-clock>${new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span></span>
            <h2>${greeting}, team JB</h2>
            <p>Today you've made <b class="mono">${inr(s.todayRev)}</b> from <b>${s.todayN} order${s.todayN === 1 ? "" : "s"}</b>${s.yRev || s.todayRev ? ` <span class="${dToday >= 0 ? "up" : "down"}">${dToday >= 0 ? "▲" : "▼"} ${Math.abs(dToday)}% vs yesterday</span>` : ""}.${placed ? ` <b>${placed}</b> order${placed === 1 ? " is" : "s are"} waiting to be packed.` : " Every order is on its way."}</p>
            <div class="hero-card__actions">
              ${placed ? `<button class="btn btn--accent" data-act="orders-filter" data-s="placed">${icon("orders")}Pack ${placed} order${placed === 1 ? "" : "s"}</button>` : ""}
              <button class="btn btn--glass" data-act="new-product">${icon("plus")}Add product</button>
              <button class="btn btn--glass" data-act="new-section">${icon("sections")}New section</button>
              <button class="btn btn--glass" data-act="open-preview">${icon("eye")}Preview site</button>
            </div>
          </div>
          <div class="goal">
            <svg viewBox="0 0 140 140" class="goal__ring"><circle cx="70" cy="70" r="58" class="goal__track"/><circle cx="70" cy="70" r="58" class="goal__bar" data-pct="${goalPct.toFixed(1)}"/></svg>
            <div class="goal__center"><b class="mono" data-count="${Math.round(goalPct)}" data-fmt="pct">0</b><small>of monthly target</small></div>
            <p class="goal__text"><b class="mono">${inr(s.monthRev)}</b> of ${inr(goal)} <button class="link" data-act="edit-goal">Edit</button></p>
          </div>
        </section>`)}
        ${W("kpis", 12, `<div class="kpis">
          ${[["Revenue", "rupee", s.c.rev, pct(s.c.rev, s.p.rev), s.cur.map((d) => d.rev), "inr"],
            ["Orders", "orders", s.c.n, pct(s.c.n, s.p.n), s.cur.map((d) => d.n), ""],
            ["Conversion rate", "spark", s.conv * 10, pct(s.conv, s.convPrev), s.cur.map((d) => (d.views ? d.n / d.views : 0)), "pct10"],
            ["Avg. order value", "tag", s.aov, pct(s.aov, s.aovPrev), s.cur.map((d) => (d.n ? d.rev / d.n : 0)), "inr"]]
            .map(([label, ic, val, d, series, fmt]) => `<div class="card kpi spot"><div class="kpi__label">${icon(ic)}${label}</div><div class="kpi__value mono" data-count="${Math.round(val)}" data-fmt="${fmt}">0</div>${delta(d, vs)}${spark(series)}</div>`).join("")}
        </div>`)}
        ${W("trend", 8, `<div class="card spot"><div class="card__head"><div><h3>Performance</h3><small>Daily · dashed line is the previous ${R} days</small></div>
            <div class="seg seg--sm" id="metricSeg">${[["rev", "Revenue"], ["n", "Orders"], ["views", "Visitors"]].map(([k, l]) => `<button data-m="${k}" class="${dashPrefs.metric === k ? "is-on" : ""}">${l}</button>`).join("")}</div></div>
          <div class="chart" id="revChart"><svg><defs>
            <linearGradient id="lineGrad" x1="0" x2="1"><stop offset="0" stop-color="#22e08f"/><stop offset=".6" stop-color="#38bdf8"/><stop offset="1" stop-color="#ef7f2b"/></linearGradient>
            <linearGradient id="areaGrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#38bdf8" stop-opacity=".28"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></linearGradient>
          </defs><g class="chart__grid"></g><path class="chart__area"/><path class="chart__prev"/><path class="chart__line"/></svg>
          <div class="chart__hover"></div><div class="chart__dot"></div><div class="chart__tip"></div></div>
          <div class="chart__axis">${[0, Math.floor(R / 4), Math.floor(R / 2), Math.floor((R * 3) / 4), R - 1].map((i) => `<span>${fmtShort(s.cur[i].d)}</span>`).join("")}</div>
        </div>`)}
        ${W("funnel", 4, `<div class="card spot"><div class="card__head"><div><h3>Conversion funnel</h3><small>From visit to order</small></div><span class="chip chip--green mono">${s.conv.toFixed(1)}%</span></div>
          <div class="funnel">${funnel.map(([l, v], i) => `<div class="funnel__row" style="--d:${i * 90}ms"><div class="funnel__top"><span>${l}</span><b class="mono">${v.toLocaleString("en-IN")}</b></div>
            <div class="funnel__track"><div class="funnel__bar" data-w="${funnel[0][1] ? Math.max(2, (v / funnel[0][1]) * 100).toFixed(1) : 0}"></div></div>
            ${i ? `<small>${funnel[i - 1][1] ? Math.round((v / funnel[i - 1][1]) * 100) : 0}% of previous step</small>` : ""}</div>`).join("")}</div>
        </div>`)}
        ${W("sport", 4, `<div class="card spot"><div class="card__head"><div><h3>Sales by sport</h3><small>Share of revenue</small></div></div>${s.bySport.length ? donut(s.bySport, `${R} days`) : `<div class="empty"><b>No sales yet</b></div>`}</div>`)}
        ${W("pipeline", 4, `<div class="card spot"><div class="card__head"><div><h3>Order pipeline</h3><small>Click a stage to see its orders</small></div></div>
          <div class="pipe">${pipe.map(([st, n], i) => `<button class="pipe__node" data-act="orders-filter" data-s="${st}" style="--d:${i * 120}ms"><span class="pipe__dot status--${st}">${icon(st === "placed" ? "orders" : st === "packed" ? "box" : st === "shipped" ? "truck" : "check")}</span><b class="mono" data-count="${n}">0</b><small>${st}</small></button>${i < 3 ? `<span class="pipe__link"><i></i><i></i><i></i></span>` : ""}`).join("")}</div>
          <p class="muted small">${pipe[0][1] + pipe[1][1] + pipe[2][1]} orders in progress · ${pipe[3][1]} delivered</p>
        </div>`)}
        ${W("inventory", 4, `<div class="card spot"><div class="card__head"><div><h3>Inventory health</h3><small>${draft().products.length} products</small></div>${low + out ? `<button class="btn btn--sm btn--ghost" data-act="restock-low">${icon("plus")}Restock</button>` : ""}</div>
          <div class="inv"><span class="inv__seg inv__seg--ok" data-w="${((ok / Math.max(1, draft().products.length)) * 100).toFixed(1)}"></span><span class="inv__seg inv__seg--low" data-w="${((low / Math.max(1, draft().products.length)) * 100).toFixed(1)}"></span><span class="inv__seg inv__seg--out" data-w="${((out / Math.max(1, draft().products.length)) * 100).toFixed(1)}"></span></div>
          <div class="inv__legend"><div><i class="ok"></i>In stock<b class="mono">${ok}</b></div><div><i class="low"></i>Low (≤5)<b class="mono">${low}</b></div><div><i class="out"></i>Sold out<b class="mono">${out}</b></div></div>
          <div class="dlist" style="margin-top:14px">${draft().products.filter((p) => stockOf(p.id) <= 5).sort((a, b) => stockOf(a.id) - stockOf(b.id)).slice(0, 3).map((p) => `<div class="drow drow--tight">${thumb(productImg(p), p.name, "thumb drow__icon")}<div class="drow__main"><b>${esc(p.name)}</b><small>${stockOf(p.id) <= 0 ? "Sold out" : `${stockOf(p.id)} left`}</small></div>${stockStepper(p)}</div>`).join("")}</div>
        </div>`)}
        ${W("heatmap", 5, `<div class="card spot"><div class="card__head"><div><h3>When customers buy</h3><small>Orders by day and time</small></div>${s.c.n ? `<span class="chip chip--orange">Busiest: ${DAYS[peak[0]]} ${slotName(peak[1])}</span>` : ""}</div>
          <div class="heat"><span></span>${SLOTS.map((x) => `<small>${x}</small>`).join("")}
            ${s.heat.map((row, i) => `<small>${DAYS[i]}</small>${row.map((v, j) => `<i style="--a:${(v / heatMax).toFixed(2)};--d:${(i * 8 + j) * 12}ms" title="${DAYS[i]} ${SLOTS[j]}: ${v} order${v === 1 ? "" : "s"}"></i>`).join("")}`).join("")}</div>
        </div>`)}
        ${W("cities", 3, `<div class="card spot"><div class="card__head"><div><h3>Top cities</h3><small>By revenue</small></div></div>
          <div class="bars">${s.cities.map(([city, v]) => `<div><div class="funnel__top"><span>${esc(city)}</span><b class="mono">${inr(v)}</b></div><div class="bar__track"><div class="bar__fill" data-w="${((v / s.cities[0][1]) * 100).toFixed(1)}"></div></div></div>`).join("") || `<div class="empty"><b>No sales yet</b></div>`}</div>
        </div>`)}
        ${W("top", 4, `<div class="card spot"><div class="card__head"><div><h3>Top products</h3><small>Units sold · views · conversion</small></div></div>
          <div class="bars">${s.top.map((t) => { const p = productById(t.id); return `<div class="bar__row">${p ? `<img src="${esc(productImg(p))}" alt="" onerror="this.style.visibility='hidden'">` : "<span></span>"}<div style="min-width:0"><div class="bar__name">${esc(t.name)}</div><div class="bar__track"><div class="bar__fill" data-w="${Math.round((t.units / (s.top[0]?.units || 1)) * 100)}"></div></div><small class="muted">${t.views.toLocaleString("en-IN")} views · ${t.views ? ((t.units / t.views) * 100).toFixed(1) : "0"}% bought</small></div><b class="mono">${t.units}</b></div>`; }).join("") || `<div class="empty"><b>No sales yet</b></div>`}</div>
        </div>`)}
        ${W("recent", 7, `<div class="card spot"><div class="card__head"><div><h3>Recent orders</h3><small>Click to open</small></div><button class="btn btn--sm btn--ghost" data-go="orders">View all</button></div>
          <div class="table-wrap"><table><tbody>${db.orders.slice(0, 6).map((o, i) => `<tr class="is-click" style="--r-i:${i}" data-act="open-order" data-id="${o.id}"><td><div class="cell-prod" style="min-width:0"><span class="thumb avatar">${initials(o.customer.name)}</span><div><b>${esc(o.customer.name)}</b><small>#${o.id} · ${timeAgo(o.date)}</small></div></div></td><td>${statusPill(o.status)}</td><td style="text-align:right"><b class="mono">${inr(o.total)}</b></td></tr>`).join("") || `<tr><td><div class="empty"><b>No orders yet</b></div></td></tr>`}</tbody></table></div>
        </div>`)}
        ${W("activity", 5, `<div class="card spot"><div class="card__head"><div><h3>Activity</h3><small>Live across the store</small></div><span class="live-dot"></span></div>
          <div class="feed">${db.activity.slice(0, 7).map((a, i) => `<div class="feed__item" style="--d:${i * 70}ms"><span class="feed__icon feed__icon--${a.type}">${icon(a.type === "order" ? "cart" : a.type === "publish" ? "publish" : "info")}</span><div><b>${esc(a.msg)}</b><small>${timeAgo(a.t)}</small></div></div>`).join("")}</div>
        </div>`)}
        </div>`;
      },
      mount(v) {
        const s = stats();
        const series = (arr) => arr.map((d) => (dashPrefs.metric === "rev" ? d.rev : dashPrefs.metric === "n" ? d.n : d.views));
        const fmt = dashPrefs.metric === "rev" ? inr : (x) => Math.round(x).toLocaleString("en-IN");
        const unit = dashPrefs.metric === "rev" ? "" : dashPrefs.metric === "n" ? " orders" : " visitors";
        lineChart($("#revChart", v), series(s.cur), series(s.prev), s.cur.map((d) => fmtDate(d.d)), (x) => fmt(x) + unit);
        countUp(v);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          $$(".bar__fill, .funnel__bar, .inv__seg", v).forEach((b) => (b.style.width = b.dataset.w + "%"));
          $$(".donut circle[data-dash]", v).forEach((c) => (c.style.strokeDasharray = c.dataset.dash));
          $$(".goal__bar", v).forEach((c) => { const C = 2 * Math.PI * 58; c.style.strokeDasharray = `${(C * c.dataset.pct) / 100} ${C}`; });
        }));
        $("#rangeSeg", v)?.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; dashPrefs.range = +b.dataset.r; saveDashPrefs(); show("dashboard", true); });
        $("#metricSeg", v)?.addEventListener("click", (e) => {
          const b = e.target.closest("button"); if (!b) return;
          dashPrefs.metric = b.dataset.m; saveDashPrefs();
          $$("#metricSeg button", v).forEach((x) => x.classList.toggle("is-on", x === b));
          const el = $("#revChart", v); el.classList.remove("is-drawn");
          lineChart(el, series(s.cur), series(s.prev), s.cur.map((d) => fmtDate(d.d)), (x) => (dashPrefs.metric === "rev" ? inr(x) : Math.round(x).toLocaleString("en-IN")) + (dashPrefs.metric === "rev" ? "" : dashPrefs.metric === "n" ? " orders" : " visitors"));
        });
        const pop = $("#customizePop", v);
        $("#customizeBtn", v)?.addEventListener("click", (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; });
        pop?.addEventListener("click", (e) => e.stopPropagation());
        pop?.addEventListener("change", (e) => {
          const k = e.target.dataset.widget; if (!k) return;
          dashPrefs.hidden = e.target.checked ? dashPrefs.hidden.filter((x) => x !== k) : [...dashPrefs.hidden, k];
          saveDashPrefs();
          const w = $(`[data-w="${k}"]`, v);
          if (w && !e.target.checked) { w.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }], { duration: 250 }).onfinish = () => w.remove(); }
          else if (e.target.checked) { rerender(); $("#customizePop").hidden = false; }
        });
      },
    },

    orders: {
      title: "Orders", crumb: "Sales",
      render() {
        const counts = { all: db.orders.length };
        ["pending", ...STATUSES, "cancelled"].forEach((s) => (counts[s] = db.orders.filter((o) => o.status === s).length));
        const checks = toCheck().length;
        return `
        <div class="page-head"><div><h2>Orders</h2><p>${db.orders.length} orders · status changes apply instantly</p></div>
          <div class="page-head__actions"><button class="btn btn--ghost" data-act="export-csv">${icon("download")}Export CSV</button><button class="btn btn--wa" data-act="new-scheme">${icon("wa")}Send offer scheme</button><button class="btn btn--primary" data-act="store-sale" title="Bill a customer who's buying in the shop">${icon("plus")}Counter bill</button></div></div>
        ${checks ? `<button class="pay-strip" data-act="orders-filter" data-s="pending">${icon("rupee")}<span><b>${checks} UPI payment${checks === 1 ? "" : "s"} to check</b>Find the amount and reference number in your bank or UPI app, then confirm each order</span><span class="pay-strip__go">Check now ${icon("arrow")}</span></button>` : ""}
        ${schemeStrip()}
        <div class="tabs" id="orderTabs">${["all", "pending", ...STATUSES, "cancelled"].map((s) => `<button data-status="${s}" class="${ui.orders.status === s ? "is-on" : ""}">${s === "all" ? "All" : s === "pending" ? "Awaiting payment" : s === "delivered" ? "Completed" : s[0].toUpperCase() + s.slice(1)} <small>${counts[s]}</small></button>`).join("")}</div>
        <div class="toolbar"><label class="search">${icon("search")}<input id="orderSearch" placeholder="Search order ID, customer, city…" value="${esc(ui.orders.q)}"></label>
          <div class="seg seg--sm paytypes" id="payTabs" role="group" aria-label="Filter by payment type">${PAY_TYPES.map(([k, l]) => `<button data-pay="${k}" class="${ui.orders.pay === k ? "is-on" : ""}">${l} <small>${db.orders.filter((o) => payMatch(o, k)).length}</small></button>`).join("")}</div></div>
        <div class="bulk" id="bulkBar" hidden></div>
        <div class="card"><div class="table-wrap"><table>
          <thead><tr><th class="no-open" style="width:44px"><input type="checkbox" class="sel" id="selAll" aria-label="Select all"></th><th>Order</th><th>Customer</th><th>Items</th><th>Payment</th><th>Status</th><th style="text-align:right">Total</th></tr></thead>
          <tbody id="orderRows"></tbody></table></div></div>`;
      },
      mount(v) {
        const paint = () => {
          const q = ui.orders.q.toLowerCase();
          const rows = db.orders.filter((o) => (ui.orders.status === "all" || o.status === ui.orders.status) && payMatch(o, ui.orders.pay) &&
            (!q || [o.id, o.customer.name, o.customer.email, o.customer.phone, o.customer.city].join(" ").toLowerCase().includes(q))).slice(0, 200);
          $("#orderRows", v).innerHTML = rows.map((o, i) => `<tr class="is-click" style="--r-i:${Math.min(i, 20)}" data-act="open-order" data-id="${o.id}">
            <td class="no-open"><input type="checkbox" class="sel" data-sel="${o.id}" ${ui.orders.sel.has(o.id) ? "checked" : ""} aria-label="Select order ${o.id}"></td>
            <td><b class="mono">#${o.id}</b><small>${fmtDate(o.date)} · ${fmtTime(o.date)}${o.demo ? " · demo" : ""}</small></td>
            <td><b>${esc(o.customer.name)}</b><small>${o.channel === "store" ? `In store · ${esc(o.customer.phone || "")}` : o.speed === "local" ? `<span class="quick-tag">⚡ Quick · ${o.geo ? o.geo.km.toFixed(1) + " km" : "nearby"}</span>` : `${esc(o.customer.city)}, ${esc(o.customer.state)}`}</small></td>
            <td>${o.items.reduce((a, l) => a + l.qty, 0)} item${o.items.reduce((a, l) => a + l.qty, 0) === 1 ? "" : "s"}<small>${esc(o.items[0]?.name || "")}${o.items.length > 1 ? ` +${o.items.length - 1}` : ""}</small></td>
            <td>${payType(o) === "cod" ? `<span class="paybadge paybadge--cod"><i></i>Cash on delivery</span>`
              : o.status === "pending" ? `<small style="color:var(--ink-2)">${esc(o.method)}</small>${o.paymentStatus === "submitted" ? `<span class="chip chip--orange">Ref ${esc(o.utr)}: check</span>` : `<small>Not paid yet</small>`}`
              : o.paymentStatus === "paid" ? `<span class="paybadge paybadge--paid"><i></i>Paid</span><small style="color:var(--ink-2)">${esc(o.method)}</small>`
              : `<small style="color:var(--ink-2)">${esc(o.method)}</small>`}</td>
            <td>${statusPill(o.status, o)}</td><td style="text-align:right"><b class="mono">${inr(o.total)}</b></td></tr>`).join("")
            || `<tr><td colspan="7"><div class="empty"><div class="empty__icon">${icon("orders")}</div><b>No orders match</b><span>Try another status, payment type or search.</span></div></td></tr>`;
        };
        // select several orders and move them along together
        const bulk = () => {
          const n = ui.orders.sel.size, bar = $("#bulkBar", v);
          bar.hidden = !n;
          if (n) bar.innerHTML = `<b>${n} selected</b><span class="muted">Mark as</span>${STATUSES.slice(1).map((s) => `<button class="btn btn--sm btn--ghost" data-act="bulk-status" data-s="${s}">${s[0].toUpperCase() + s.slice(1)}</button>`).join("")}<button class="btn btn--sm btn--wa" data-act="new-scheme">${icon("wa")}Send scheme to ${n}</button><button class="btn btn--sm btn--ghost" id="bulkClear" style="margin-left:auto">${icon("x")}Clear</button>`;
          $("#bulkClear", v)?.addEventListener("click", () => { ui.orders.sel.clear(); paint(); bulk(); });
          const boxes = $$("[data-sel]", v);
          $("#selAll", v).checked = boxes.length && boxes.every((b) => b.checked);
        };
        paint(); bulk();
        $("#orderRows", v).addEventListener("change", (e) => {
          const id = e.target.dataset.sel; if (!id) return;
          e.target.checked ? ui.orders.sel.add(id) : ui.orders.sel.delete(id);
          e.target.closest("tr").classList.toggle("is-selected", e.target.checked);
          bulk();
        });
        $("#selAll", v).addEventListener("change", (e) => {
          $$("[data-sel]", v).forEach((b) => { b.checked = e.target.checked; e.target.checked ? ui.orders.sel.add(b.dataset.sel) : ui.orders.sel.delete(b.dataset.sel); b.closest("tr").classList.toggle("is-selected", b.checked); });
          bulk();
        });
        $("#orderSearch", v).addEventListener("input", debounce((e) => { ui.orders.q = e.target.value; paint(); }, 150));
        $("#orderTabs", v).addEventListener("click", (e) => {
          const b = e.target.closest("button"); if (!b) return;
          ui.orders.status = b.dataset.status;
          $$("button", e.currentTarget).forEach((x) => x.classList.toggle("is-on", x === b));
          paint();
        });
        $("#payTabs", v).addEventListener("click", (e) => {
          const b = e.target.closest("button"); if (!b) return;
          ui.orders.pay = b.dataset.pay;
          $$("button", e.currentTarget).forEach((x) => x.classList.toggle("is-on", x === b));
          paint();
        });
      },
    },

    schemes: {
      title: "Offer schemes", crumb: "Marketing",
      render() {
        const C = db.campaigns || [];
        const all = C.flatMap((c) => c.recipients), now = new Date();
        const due = all.filter((r) => !r.sentAt && new Date(r.dueAt) <= now).length, later = all.filter((r) => !r.sentAt && new Date(r.dueAt) > now).length, sent = all.filter((r) => r.sentAt).length;
        return `<div class="page-head"><div><h2>Offer schemes</h2><p>Send offer items to people who ordered, on WhatsApp, right away or a few days after their order</p></div>
          <div class="page-head__actions"><button class="btn btn--wa" data-act="new-scheme">${icon("wa")}New scheme</button></div></div>
        <div class="kpis kpis--3">${[["Due to send", due, "bell"], ["Scheduled for later", later, "clock"], ["Sent", sent, "check"]].map(([l, n, ic], i) => `<div class="card kpi spot" style="--r-i:${i}"><div class="kpi__label">${icon(ic)}${l}</div><div class="kpi__value mono" data-count="${n}">0</div></div>`).join("")}</div>
        ${C.length ? C.map((c, i) => schemeCard(c, i)).join("") : `<div class="card"><div class="empty"><div class="empty__icon">${icon("schemes")}</div><b>No offer schemes yet</b><span>Pick offer items and a coupon, choose who gets it and when. JB Sports reminds you when each message is due.</span><button class="btn btn--wa" data-act="new-scheme">${icon("wa")}Create your first scheme</button></div></div>`}`;
      },
      mount(v) { countUp(v); },
    },

    products: {
      title: "Products", crumb: "Catalogue",
      render() {
        const P = draft().products;
        return `
        <div class="page-head"><div><h2>Products</h2><p>${P.length} products · ${P.filter((p) => p.status === "hidden").length} hidden · stock updates go live instantly</p></div>
          <div class="page-head__actions"><button class="btn btn--ghost" data-act="export-products">${icon("download")}Export CSV</button><button class="btn btn--primary" data-act="new-product">${icon("plus")}Add product</button></div></div>
        <div class="toolbar">
          <label class="search">${icon("search")}<input id="prodSearch" placeholder="Search products…" value="${esc(ui.products.q)}"></label>
          <select id="prodSport"><option value="all">All sports</option>${draft().categories.map((c) => `<option value="${c.slug}" ${ui.products.sport === c.slug ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
          <select id="prodStatus"><option value="all">Any status</option><option value="active" ${ui.products.status === "active" ? "selected" : ""}>On the website</option><option value="hidden" ${ui.products.status === "hidden" ? "selected" : ""}>Hidden</option><option value="low" ${ui.products.status === "low" ? "selected" : ""}>Low stock (≤5)</option></select>
          <div class="seg" id="prodView" style="margin-left:auto"><button data-v="table" class="${ui.products.view === "table" ? "is-on" : ""}">List</button><button data-v="grid" class="${ui.products.view === "grid" ? "is-on" : ""}">Grid</button></div>
        </div>
        <div id="prodList"></div>`;
      },
      mount(v) {
        const paint = () => {
          const q = ui.products.q.toLowerCase();
          const list = draft().products.filter((p) => (!q || p.name.toLowerCase().includes(q)) &&
            (ui.products.sport === "all" || p.sport === ui.products.sport) &&
            (ui.products.status === "all" || (ui.products.status === "low" ? stockOf(p.id) <= 5 : (p.status || "active") === ui.products.status)));
          if (!list.length) { $("#prodList", v).innerHTML = `<div class="card"><div class="empty"><div class="empty__icon">${icon("products")}</div><b>No products match</b><span>Change the filters or add a new product.</span><button class="btn btn--primary" data-act="new-product">${icon("plus")}Add product</button></div></div>`; return; }
          if (ui.products.view === "grid") {
            $("#prodList", v).innerHTML = `<div class="pgrid">${list.map((p, i) => `<div class="pcard" style="--r-i:${Math.min(i, 24)}">
              <div class="pcard__img">${esc(initials(p.name))}<img src="${esc(productImg(p))}" alt="" loading="lazy" onerror="this.remove()">${p.status === "hidden" ? `<span class="chip">Hidden</span>` : stockOf(p.id) <= 0 ? `<span class="chip chip--red">Sold out</span>` : ""}</div>
              <div class="pcard__body"><div class="pcard__name">${esc(p.name)}</div>
                <div class="pcard__row"><b class="mono">${inr(p.price)}</b><span class="chip">${esc(catName(p.sport))}</span></div>
                <div class="pcard__row">${stockStepper(p)}<div class="row-actions"><button class="icon-btn icon-btn--sm" data-act="edit-product" data-id="${p.id}" aria-label="Edit">${icon("edit")}</button><button class="icon-btn icon-btn--sm icon-btn--danger" data-act="del-product" data-id="${p.id}" aria-label="Delete">${icon("trash")}</button></div></div></div></div>`).join("")}</div>`;
            return;
          }
          $("#prodList", v).innerHTML = `<div class="card"><div class="table-wrap"><table>
            <thead><tr><th>Product</th><th>Sport</th><th>Price</th><th>Stock</th><th>On website</th><th></th></tr></thead>
            <tbody>${list.map((p, i) => { const off = p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0; return `<tr style="--r-i:${Math.min(i, 20)}">
              <td><div class="cell-prod">${thumb(productImg(p), p.name)}<div><b>${esc(p.name)}</b><small>${(p.lists || []).map((l) => LIST_LABELS[l]).filter(Boolean).slice(0, 2).join(" · ") || "Category page only"}</small></div></div></td>
              <td><span class="chip">${esc(catName(p.sport))}</span></td>
              <td><b class="mono">${inr(p.price)}</b>${off ? `<small><s>${inr(p.mrp)}</s> · <span style="color:var(--ok)">${off}% off</span></small>` : ""}</td>
              <td>${stockStepper(p)}</td>
              <td><button class="switch-btn" role="switch" aria-checked="${p.status !== "hidden"}" data-act="toggle-product" data-id="${p.id}" aria-label="Show on website"><span class="switch"><i></i></span></button></td>
              <td><div class="row-actions"><button class="icon-btn icon-btn--sm" data-act="edit-product" data-id="${p.id}" aria-label="Edit">${icon("edit")}</button><button class="icon-btn icon-btn--sm" data-act="dup-product" data-id="${p.id}" aria-label="Duplicate">${icon("copy")}</button><button class="icon-btn icon-btn--sm icon-btn--danger" data-act="del-product" data-id="${p.id}" aria-label="Delete">${icon("trash")}</button></div></td></tr>`; }).join("")}</tbody></table></div></div>`;
        };
        VIEWS.products.paint = paint;
        paint();
        $("#prodSearch", v).addEventListener("input", debounce((e) => { ui.products.q = e.target.value; paint(); }, 150));
        $("#prodSport", v).onchange = (e) => { ui.products.sport = e.target.value; paint(); };
        $("#prodStatus", v).onchange = (e) => { ui.products.status = e.target.value; paint(); };
        $("#prodView", v).onclick = (e) => { const b = e.target.closest("button"); if (!b) return; ui.products.view = b.dataset.v; $$("button", e.currentTarget).forEach((x) => x.classList.toggle("is-on", x === b)); paint(); };
      },
    },

    categories: {
      title: "Categories", crumb: "Catalogue",
      render() {
        const C = draft().categories;
        return `
        <div class="page-head"><div><h2>Sport categories</h2><p>Each one gets its own page on the website, linked from the sports tiles and menus</p></div>
          <div class="page-head__actions"><button class="btn btn--primary" data-act="new-category">${icon("plus")}Add category</button></div></div>
        <div class="cgrid">${C.map((c, i) => { const n = draft().products.filter((p) => p.sport === c.slug).length; return `<div class="ccard${c.visible === false ? " is-off" : ""}" style="--r-i:${i}">
          <div class="ccard__img">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<h4>${esc(c.name)}</h4></div>
          <div class="ccard__body"><span class="muted">${n} product${n === 1 ? "" : "s"}</span>
            <div class="row-actions">
              <button class="icon-btn icon-btn--sm" data-act="move-category" data-slug="${c.slug}" data-d="-1" aria-label="Move earlier" ${i === 0 ? "disabled" : ""}>${icon("left")}</button>
              <button class="icon-btn icon-btn--sm" data-act="move-category" data-slug="${c.slug}" data-d="1" aria-label="Move later" ${i === C.length - 1 ? "disabled" : ""}>${icon("right")}</button>
              <button class="icon-btn icon-btn--sm" data-act="toggle-category" data-slug="${c.slug}" aria-label="${c.visible === false ? "Show" : "Hide"}">${icon(c.visible === false ? "eyeOff" : "eye")}</button>
              <button class="icon-btn icon-btn--sm" data-act="edit-category" data-slug="${c.slug}" aria-label="Edit">${icon("edit")}</button>
              <button class="icon-btn icon-btn--sm icon-btn--danger" data-act="del-category" data-slug="${c.slug}" aria-label="Delete">${icon("trash")}</button>
            </div></div></div>`; }).join("")}</div>`;
      },
    },

    sections: {
      title: "Homepage", crumb: "Storefront",
      render() {
        const S = draft().sections;
        return `
        <div class="page-head"><div><h2>Homepage sections</h2><p>Create product rows and promo banners, drag to reorder, and switch built-in sections on or off</p></div>
          <div class="page-head__actions"><button class="btn btn--ghost" data-act="open-preview">${icon("eye")}Preview</button><button class="btn btn--primary" data-act="new-section">${icon("plus")}Create section</button></div></div>
        <div class="card" style="margin-bottom:18px"><div class="card__head"><div><h3>Your homepage, top to bottom</h3><small>Each block shows what's on the website now. <b>Edit</b> changes its words and photos · the arrows move it · the switch hides or shows it. Nothing goes live until you press Publish.</small></div></div>
          <div class="dlist layout" id="layoutList">${layoutRows()}</div>
        </div>
        <div class="card"><div class="card__head"><div><h3>Your sections</h3><small>Product rows and promo banners you created. Drag the handle to reorder them</small></div></div>
          <div class="dlist" id="secList">${S.length ? S.map(sectionRow).join("") : `<div class="empty"><div class="empty__icon">${icon("sections")}</div><b>No custom sections yet</b><span>Add a product row (e.g. "Monsoon football deals") or a promo banner.</span><button class="btn btn--primary" data-act="new-section">${icon("plus")}Create section</button></div>`}</div>
        </div>`;
      },
      mount(v) { enableDrag($("#secList", v)); },
    },

    /* Payments: the UPI scanner customers scan at checkout. Upload a new one whenever the shop's QR changes, then Publish.
       The server reads the published copy when a customer pays by UPI; you still confirm each payment in Orders. */
    payments: {
      title: "Payments", crumb: "Storefront",
      render() {
        const P = (draft().payments = { upiId: "", payee: "JB Sports", qrImg: "", ...(draft().payments || {}) });
        const L = db.content.live?.payments || {}, same = (L.qrImg || "") === P.qrImg && (L.upiId || "") === P.upiId && (L.payee || "JB Sports") === P.payee;
        const box = (src, empty) => src ? `<img src="${esc(src)}" alt="">` : `<span>${empty}</span>`;
        const liveOn = !!(L.qrImg || UPI_RE.test(L.upiId || ""));
        return `
        <div class="page-head"><div><h2>Payments</h2><p>The scanner and UPI details customers see at checkout. Changes save to your draft. Press <b>Publish</b> (top right) to put them on the website.</p></div></div>
        <div class="pay-grid">
          <section class="card"><div class="card__head"><div><h3>Payment scanner</h3><small>Your shop's UPI QR. Got a new one from your bank or UPI app? Upload it here.</small></div></div>
            <div class="scanfield scanfield--big">
              <span class="scanfield__prev${P.qrImg ? "" : " is-empty"}">${box(P.qrImg, "No scanner uploaded yet")}</span>
              <div class="scanfield__act">
                <label class="btn btn--primary">${icon("upload")}${P.qrImg ? "Replace scanner" : "Upload scanner"}<input type="file" accept="image/*" id="payScan" hidden></label>
                ${P.qrImg ? `<button type="button" class="btn btn--ghost" id="payScanDel">${icon("trash")}Remove scanner</button>` : ""}
                <small class="muted">Use a clear photo or screenshot of the QR. Customers scan it and are told the exact amount to enter.</small>
              </div>
            </div>
            ${same ? `<p class="pay-status pay-status--ok">${icon("check")}${liveOn ? "Customers see this at checkout" : "QR payments are off on the website"}</p>`
              : (() => { const LP = { upiId: "", payee: "JB Sports", qrImg: "", ...L }, ch = [];
                  if (P.qrImg !== LP.qrImg) ch.push(P.qrImg ? (LP.qrImg ? "Replaced payment scanner" : "Added payment scanner") : "Removed payment scanner");
                  if (P.upiId !== LP.upiId || P.payee !== LP.payee) ch.push("Changed UPI details");
                  return `<div class="changes changes--inline"><span class="changes__icon">${icon("edit")}</span><div class="changes__text"><b>${esc(ch.join(" · "))}</b><small>Not published yet. Customers still see the old one. Preview to check, then publish.</small></div>
                    <button class="btn btn--sm btn--ghost" id="payDiscard">Discard</button><button class="btn btn--sm btn--ghost" data-act="open-preview">${icon("eye")}Preview</button><button class="btn btn--sm btn--accent" data-act="publish">${icon("publish")}Publish</button></div>`; })()}
          </section>
          <section class="card"><div class="card__head"><div><h3>UPI details</h3><small>Optional when a scanner is uploaded</small></div></div>
            <div class="form-grid">
              <label class="field"><span>Store UPI ID <em>(e.g. jbsports@okicici)</em></span><input data-pay="upiId" value="${esc(P.upiId)}" placeholder="name@bank" autocomplete="off" spellcheck="false"><small class="field__err" id="payIdErr"></small></label>
              <label class="field"><span>Shop name shown at checkout</span><input data-pay="payee" value="${esc(P.payee)}" maxlength="40"></label>
              <p class="muted small wide">With no scanner uploaded, the website makes a QR from this UPI ID with the amount already filled in. Leave both empty to turn QR payments off. Always check each order's 12-digit UTR in your bank or UPI app before you ship. How long unpaid orders are reserved is in <a href="#/settings">Settings</a>.</p>
            </div>
          </section>
        </div>`;
      },
      mount(v) {
        const P = draft().payments, save = debounce(() => commit("Saved to draft"), 500);

        v.addEventListener("input", (e) => {
          const k = e.target.dataset.pay; if (!k) return;
          P[k] = e.target.value.trim();
          if (k === "upiId") { const bad = P.upiId && !UPI_RE.test(P.upiId); $("#payIdErr", v).textContent = bad ? "Enter a UPI ID like name@bank" : ""; if (bad) return; }
          save();
        });
        $("#payScan", v).addEventListener("change", async (e) => {
          const f = e.target.files[0]; e.target.value = ""; if (!f) return;   // clear, so the same file can be picked again
          let src; try { src = await qrImage(f); } catch (err) { toast(err.message, "error"); return; }
          // nothing changes until the admin confirms the picture is the right QR
          const ok = await confirmBox(P.qrImg ? "Replace the payment scanner?" : "Use this as your payment scanner?",
            `<span class="scan-confirm"><img src="${src}" alt="The scanner you picked"></span>Customers will scan this at checkout. Make sure it's your shop's UPI QR and that it's sharp and complete.<br><small class="muted">${esc(f.name)}</small>`,
            P.qrImg ? "Replace scanner" : "Save scanner");
          if (!ok) { toast("Kept the current scanner. Nothing changed"); return; }
          P.qrImg = src; commit("New scanner saved to draft. Press Publish to show it on the website", { label: "Preview", fn: () => openPreview() }) && rerender();
        });
        // Discard here only undoes the payment changes (anything else being edited stays in the draft)
        $("#payDiscard", v)?.addEventListener("click", async () => {
          if (!(await confirmBox("Discard the payment changes?", "The scanner and UPI details go back to what customers see on the website now.", "Discard", true))) return;
          draft().payments = JSON.parse(JSON.stringify({ upiId: "", payee: "JB Sports", qrImg: "", ...(db.content.live?.payments || {}) }));
          commit("Payment changes discarded") && rerender();
        });
        $("#payScanDel", v)?.addEventListener("click", async () => {
          if (!(await confirmBox("Remove the payment scanner?", "Checkout will use a QR made from your UPI ID instead (or hide QR payments if that's empty).", "Remove", true))) return;
          P.qrImg = ""; commit("Scanner removed from draft") && rerender();
        });
      },
    },

    coupons: {
      title: "Coupons", crumb: "Storefront",
      render() {
        const C = draft().coupons;
        const used = (code) => db.orders.filter((o) => o.coupon === code).length;
        return `
        <div class="page-head"><div><h2>Coupons</h2><p>Codes customers can apply at checkout</p></div></div>
        <div class="card" style="margin-bottom:18px"><div class="card__head"><h3>New coupon</h3></div>
          <form id="couponForm" class="form-grid" style="grid-template-columns:repeat(4,1fr) auto;align-items:end" novalidate>
            <label class="field"><span>Code</span><input name="code" placeholder="e.g. MONSOON15" style="text-transform:uppercase" required></label>
            <label class="field"><span>Type</span><select name="type"><option value="percent">% off</option><option value="flat">₹ off</option></select></label>
            <label class="field"><span>Value</span><input name="value" type="number" min="1" placeholder="15" required></label>
            <label class="field"><span>Min. order <em>(optional)</em></span><input name="min" type="number" min="0" placeholder="0"></label>
            <button class="btn btn--primary" style="height:44px">${icon("plus")}Add</button>
          </form></div>
        <div class="card"><div class="table-wrap"><table>
          <thead><tr><th>Code</th><th>Discount</th><th>Min. order</th><th>Used</th><th>Active</th><th></th></tr></thead>
          <tbody>${C.map((c, i) => `<tr style="--r-i:${i}"><td><b class="mono" style="letter-spacing:.06em">${esc(c.code)}</b></td>
            <td>${c.type === "percent" ? `${c.value}% off` : `${inr(c.value)} off`}</td><td>${c.min ? inr(c.min) : "—"}</td><td>${used(c.code)}</td>
            <td><button class="switch-btn" role="switch" aria-checked="${!!c.active}" data-act="toggle-coupon" data-code="${esc(c.code)}" aria-label="Active"><span class="switch"><i></i></span></button></td>
            <td><div class="row-actions"><button class="icon-btn icon-btn--sm icon-btn--danger" data-act="del-coupon" data-code="${esc(c.code)}" aria-label="Delete">${icon("trash")}</button></div></td></tr>`).join("")
            || `<tr><td colspan="6"><div class="empty"><b>No coupons yet</b></div></td></tr>`}</tbody></table></div></div>`;
      },
      mount(v) {
        $("#couponForm", v).addEventListener("submit", (e) => {
          e.preventDefault();
          const f = e.target.elements;
          const code = f.code.value.trim().toUpperCase().replace(/\s+/g, "");
          const value = +f.value.value, min = +f.min.value || 0;
          if (!/^[A-Z0-9]{3,16}$/.test(code)) return toast("Use 3–16 letters or numbers for the code", "error");
          if (draft().coupons.some((c) => c.code === code)) return toast(`${code} already exists`, "error");
          if (!(value > 0) || (f.type.value === "percent" && value > 90)) return toast("Enter a sensible discount value", "error");
          draft().coupons.unshift({ code, type: f.type.value, value, min, active: true });
          JBData.log(db, `Created coupon ${code}`);
          commit(`Coupon ${code} added to draft`, previewAction) && rerender();
        });
      },
    },

    customers: {
      title: "Customers", crumb: "People",
      render() {
        return `<div class="page-head"><div><h2>Customers</h2><p>Everyone who has ordered, with lifetime spend</p></div></div>
        <div class="toolbar"><label class="search">${icon("search")}<input id="custSearch" placeholder="Search name, email, city…" value="${esc(ui.customers.q)}"></label></div>
        <div class="card"><div class="table-wrap"><table><thead><tr><th>Customer</th><th>Location</th><th>Orders</th><th>Spent</th><th>Last order</th></tr></thead><tbody id="custRows"></tbody></table></div></div>`;
      },
      mount(v) {
        const paint = () => {
          const q = ui.customers.q.toLowerCase();
          const rows = customers().filter((c) => !q || [c.name, c.email, c.city].join(" ").toLowerCase().includes(q));
          $("#custRows", v).innerHTML = rows.map((c, i) => `<tr class="is-click" style="--r-i:${Math.min(i, 20)}" data-act="open-customer" data-email="${esc(c.key)}">
            <td><div class="cell-prod"><span class="thumb" style="border-radius:50%;background:linear-gradient(135deg,#175893,#38bdf8);color:#fff">${initials(c.name)}</span><div><b>${esc(c.name)}</b><small>${esc(c.email)}</small></div></div></td>
            <td>${esc(c.city)}<small>${esc(c.state)}</small></td><td>${c.orders.length}</td><td><b class="mono">${inr(c.spent)}</b></td><td>${timeAgo(c.last)}</td></tr>`).join("")
            || `<tr><td colspan="5"><div class="empty"><b>No customers yet</b></div></td></tr>`;
        };
        paint();
        $("#custSearch", v).addEventListener("input", debounce((e) => { ui.customers.q = e.target.value; paint(); }, 150));
      },
    },

    content: {
      title: "Page content", crumb: "Storefront",
      render() {
        const d = draft(), H = homeD();
        d.whatsapp = d.whatsapp || { enabled: true, number: "", message: "" };
        d.payments = { upiId: "", payee: "JB Sports", qrImg: "", ...(d.payments || {}) };
        // fields write straight to the draft through their data-k path
        const F = (k, label, o = {}) => { const val = getPath(k) ?? ""; return `<label class="field${o.wide ? " wide" : ""}"><span>${label}</span>${o.area ? `<textarea data-k="${k}" rows="${o.rows || 2}"${o.max ? ` maxlength="${o.max}"` : ""}>${esc(val)}</textarea>` : `<input data-k="${k}" value="${esc(val)}"${o.max ? ` maxlength="${o.max}"` : ""}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}${o.list ? ` list="${o.list}"` : ""}${o.type ? ` type="${o.type}"` : ""}>`}</label>`; };
        const IMG = (k, label = "Photo") => { const val = getPath(k) || ""; return `<div class="field wide"><span>${label}</span><div class="imgfield">
          <span class="imgfield__prev"><img src="${esc(val)}" alt="" data-prev="${k}" onerror="this.style.opacity=0" onload="this.style.opacity=1"></span>
          <select data-k="${k}">${LIB.includes(val) || !val ? "" : `<option value="${esc(val)}" selected>Uploaded photo</option>`}${LIB.map((s) => `<option value="${s}" ${s === val ? "selected" : ""}>${s.replace("images/", "").replace(".jpg", "")}</option>`).join("")}</select>
          <label class="btn btn--sm btn--ghost">${icon("upload")}Upload<input type="file" accept="image/*" data-upload="${k}" hidden></label></div></div>`; };
        const CARD = (id, title, sub, body) => `<section class="card cblock" id="c-${id}"><div class="card__head"><div><h3>${title}</h3><small>${sub}</small></div></div>${body}</section>`;
        const JUMP = [["hero", "Hero"], ["statement", "Statement"], ["marquee", "Marquee"], ["headings", "Headings"], ["panels", "Pick your game"], ["stats", "Stats"], ["trust", "Trust strip"], ["news", "Newsletter"], ["cta", "Closing CTA"], ["footer", "Footer"], ["wa", "WhatsApp"]];
        return `<div class="page-head"><div><h2>Page content</h2><p>Every word and photo on the homepage. Changes save to your draft as you type; Publish to go live.</p></div>
          <div class="page-head__actions"><span class="saved" id="savedFlag">${icon("check")}Saved to draft</span><button class="btn btn--ghost" data-act="open-preview">${icon("eye")}Preview</button><a class="btn btn--ghost" href="#/sections">${icon("sections")}Page layout</a></div></div>
        <nav class="jump" aria-label="Jump to">${JUMP.map(([k, l]) => `<a href="#c-${k}" data-jump="c-${k}">${l}</a>`).join("")}</nav>
        <datalist id="linkList">${[["#new", "New arrivals"], ["#drop", "Price drop"], ["#trending", "Trending"], ["#passion", "Pick your game"], ...d.categories.map((c) => [`#/sport/${c.slug}`, c.name])].map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</datalist>
        <div class="content-grid">
          ${CARD("hero", "Hero", "The first screen visitors see", `<div class="grid-2 grid-2--tight"><div class="form-grid">
              ${F("hero.eyebrow", "Small label", { wide: true })}${F("hero.line1", "Headline line 1", { max: 24 })}${F("hero.line2", "Headline line 2 <em>(accent)</em>", { max: 24 })}
              ${F("hero.sub", "Supporting text", { wide: true, area: true })}${F("home.heroCta", "Main button", { max: 24 })}${F("home.heroLink", "Second link", { max: 28 })}
              ${F("home.heroCaptionLabel", "Photo label", { max: 20 })}${F("home.heroCaption", "Photo caption <em>(new line = line break)</em>", { area: true, max: 60 })}
              <p class="ed-split wide">${icon("image")}Photo</p>${IMG("home.heroImg", "Featured photo")}
            </div><div><div class="mini-hero" id="heroPreview"></div></div></div>`)}
          ${CARD("statement", "Brand statement", "Lights up word by word as visitors scroll", F("statement", "", { area: true, rows: 3, max: 220, wide: true }))}
          ${CARD("marquee", "Speed marquee", "Giant moving words, separated by commas", `<div class="form-grid">${F("home.marquee1", "Top row (solid)", { wide: true })}${F("home.marquee2", "Bottom row (outline)", { wide: true })}</div>`)}
          ${CARD("headings", "Section headings", "Titles above each homepage block", `<div class="form-grid">${F("home.newTitle", "New arrivals")}${F("home.dropTitle", "Weekly price drop")}${F("home.trendingEyebrow", "Trending label")}${F("home.trendingTitle", "Trending title")}${F("home.passionEyebrow", "Pick-your-game label")}${F("home.passionTitle", "Pick-your-game title", { wide: true })}</div>`)}
          ${CARD("panels", "Pick your game", "Full-screen sport panels that stack as you scroll", `<div class="panels-ed">${H.panels.map((p, i) => `<div class="panel-ed" style="--c1:${esc(p.c1)};--c2:${esc(p.c2)}">
              <div class="panel-ed__head"><b>${String(i + 1).padStart(2, "0")}</b><span class="panel-ed__swatch"></span>
                ${H.panels.length > 1 ? `<button type="button" class="icon-btn icon-btn--sm icon-btn--danger" data-panel-del="${i}" aria-label="Remove panel">${icon("trash")}</button>` : ""}</div>
              <div class="form-grid">${F(`home.panels.${i}.title`, "Title", { max: 20 })}${F(`home.panels.${i}.cta`, "Link text", { max: 28 })}${F(`home.panels.${i}.text`, "Text", { wide: true, area: true, max: 140 })}${F(`home.panels.${i}.link`, "Link goes to", { wide: true, list: "linkList" })}
                <p class="ed-split wide">${icon("image")}Photo &amp; colours</p>${IMG(`home.panels.${i}.img`)}
                <div class="field wide"><span>Panel colours</span><div class="ed-colors"><label class="color" title="Panel colour"><input type="color" data-k="home.panels.${i}.c1" value="${esc(p.c1)}"></label><small>Colour</small><label class="color" title="Panel shade"><input type="color" data-k="home.panels.${i}.c2" value="${esc(p.c2)}"></label><small>Shade</small></div></div></div></div>`).join("")}
            ${H.panels.length < 6 ? `<button type="button" class="addtile" id="panelAdd">${icon("plus")}<b>Add a panel</b><small>Up to 6</small></button>` : ""}</div>`)}
          ${CARD("stats", "Stats", "Numbers that count up", `<div class="rows-ed">${H.stats.map((s, i) => `<div class="form-grid form-grid--3">${F(`home.stats.${i}.value`, "Number", { max: 8 })}${F(`home.stats.${i}.suffix`, "After", { max: 3, ph: "+" })}${F(`home.stats.${i}.label`, "Label", { max: 30 })}</div>`).join("")}</div>`)}
          ${CARD("trust", "Trust strip", "Four reasons to buy from you", `<div class="rows-ed">${H.trust.map((s, i) => `<div class="form-grid">${F(`home.trust.${i}.title`, "Title", { max: 24 })}${F(`home.trust.${i}.text`, "Detail", { max: 40 })}</div>`).join("")}</div>`)}
          ${CARD("news", "Newsletter", "Email sign-up band", `<div class="form-grid">${F("home.newsTitle", "Title", { wide: true })}${F("home.newsText", "Text", { wide: true, area: true })}</div>`)}
          ${CARD("cta", "Closing call to action", "The giant link above the footer", `<div class="form-grid form-grid--3">${F("home.ctaEyebrow", "Small label")}${F("home.ctaLine1", "Word 1", { max: 10 })}${F("home.ctaLine2", "Word 2 <em>(accent)</em>", { max: 10 })}</div>`)}
          ${CARD("footer", "Footer", "About text under the logo", F("home.footerAbout", "", { area: true, wide: true, max: 200 }))}
          ${CARD("wa", "WhatsApp chat", "The green chat button on the website, the header icon and the menu link", `<div class="form-grid">
            <button type="button" class="builtin__item wide" role="switch" aria-checked="${d.whatsapp.enabled !== false}" id="waOn"><span><b>Show WhatsApp chat</b><small>Visitors tap it to message you directly</small></span><span class="switch"><i></i></span></button>
            ${F("whatsapp.number", "WhatsApp number <em>(with country code)</em>", { ph: "919876543210", type: "tel" })}
            <div class="field"><span>Test it</span><a class="btn btn--ghost" id="waTest" target="_blank" rel="noopener">${icon("arrow")}Open chat</a></div>
            ${F("whatsapp.message", "Greeting typed for the visitor", { wide: true, area: true, max: 200 })}</div>`)}
          
        </div>`;
      },
      mount(v) {
        // arriving from a homepage block's Edit button: scroll to that block's editor and flash it
        if (pendingJump) { const el = document.getElementById(pendingJump); pendingJump = ""; if (el) setTimeout(() => { el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); el.classList.add("is-flash"); setTimeout(() => el.classList.remove("is-flash"), 2200); }, 120); }
        const flag = $("#savedFlag", v);
        const saved = () => { flag.classList.add("is-on"); clearTimeout(flag._t); flag._t = setTimeout(() => flag.classList.remove("is-on"), 1400); };
        const save = debounce(() => { if (commit()) saved(); }, 450);
        const paintHero = () => { const h = draft().hero, H = homeD(); $("#heroPreview", v).innerHTML = `<small>${esc(h.eyebrow)}</small><h4>${esc(h.line1)}<span>${esc(h.line2)}</span></h4><p>${esc(h.sub)}</p><span class="mini-hero__btn">${esc(H.heroCta)} →</span>${H.heroImg ? `<img src="${esc(H.heroImg)}" alt="">` : ""}`; };
        const waLink = () => { const w = draft().whatsapp || {}; $("#waTest", v).href = `https://wa.me/${String(w.number || "").replace(/\D/g, "")}?text=${encodeURIComponent(w.message || "")}`; };
        paintHero(); waLink();
        const set = (k, val) => {
          setPath(k, val);
          $$(`[data-prev="${CSS.escape(k)}"]`, v).forEach((img) => (img.src = val));
          if (/panels\.\d+\.c[12]$/.test(k)) { const ed = v.querySelector(`[data-k="${k}"]`).closest(".panel-ed"); ed.style.setProperty(k.endsWith("c1") ? "--c1" : "--c2", val); }
          paintHero(); waLink(); save();
        };
        v.addEventListener("input", (e) => { const k = e.target.dataset.k; if (k) set(k, e.target.value); });
        v.addEventListener("change", async (e) => {
          if (e.target.hasAttribute("data-qr") && e.target.files[0]) {   // the payment scanner: kept sharp (PNG) so phones can read it
            try { set("payments.qrImg", await qrImage(e.target.files[0])); commit("Payment scanner saved to draft. Publish to show it on the website") && rerender(); } catch (err) { toast(err.message, "error"); }
            return;
          }
          const k = e.target.dataset.upload; if (!k || !e.target.files[0]) return;
          try {
            const src = await compressImage(e.target.files[0], 1200);
            const sel = v.querySelector(`select[data-k="${k}"]`);
            sel.insertAdjacentHTML("afterbegin", `<option value="${src}" selected>Uploaded photo</option>`); sel.value = src;
            set(k, src); toast("Photo added and compressed for the web");
          } catch (err) { toast(err.message, "error"); }
        });
        $("#waOn", v).onclick = (e) => { const w = draft().whatsapp; w.enabled = w.enabled === false; e.currentTarget.setAttribute("aria-checked", w.enabled); save(); };
        $("#panelAdd", v)?.addEventListener("click", () => { homeD().panels.push({ title: "NEW SPORT", text: "Describe this range in a line.", cta: "Shop now", link: "#sports", img: LIB[0], c1: "#0d2c52", c2: "#061528" }); commit("Panel added to draft", previewAction) && rerender(); });
        v.addEventListener("click", (e) => {
          if (e.target.closest("#scanDel")) { set("payments.qrImg", ""); commit("Payment scanner removed from draft") && rerender(); return; }
          const del = e.target.closest("[data-panel-del]"); if (del) { homeD().panels.splice(+del.dataset.panelDel, 1); commit("Panel removed from draft") && rerender(); return; }
          const j = e.target.closest("[data-jump]"); if (j) { e.preventDefault(); document.getElementById(j.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" }); }
        });
      },
    },

    settings: {
      title: "Settings", crumb: "System",
      render() {
        const bytes = JBData.dataBytes();
        const upiSet = db.settings?.upi || {}, LP = db.content.live?.payments || {}, upiOn = !!LP.qrImg || UPI_RE.test(LP.upiId || "");
        const dl = { enabled: false, radiusKm: 10, fee: 49, freeAbove: 999, eta: "within 2 hours", ...(db.settings?.delivery || {}) };
        const demo = db.orders.filter((o) => o.demo).length;
        return `<div class="page-head"><div><h2>Settings</h2><p>WhatsApp number, home delivery, payments, appearance, data and backups</p></div></div>
        <div class="grid-2">
          <div class="stack">
            <div class="card"><div class="card__head"><div><h3>Website theme</h3><small>The skin every visitor sees. On the website, visitors can only switch light and dark.</small></div>
                <button class="btn btn--sm btn--ghost" data-act="reset-skin">${icon("undo")}Reset</button></div>
              <div class="skin-pick">${SKINS.map(([k, l, dsc, c]) => `<button class="skin-opt${(draft().theme?.skin || "normal") === k ? " is-on" : ""}" data-act="set-skin" data-key="${k}" style="--c1:${c[0]};--c2:${c[1]};--c3:${c[2]}">
                <span class="skin-opt__art"><b>GEAR UP.</b><b>LEVEL UP.</b><i></i></span><span class="skin-opt__text"><b>${l}</b><small>${dsc}</small></span><span class="skin-opt__check">${icon("check")}</span></button>`).join("")}</div>
              <button class="builtin__item" id="snowRow" role="switch" aria-checked="${draft().theme?.snow !== false}" data-act="toggle-snow" ${draft().theme?.skin === "xmas" ? "" : "hidden"} style="margin-top:12px;width:100%"><span><b>Snowfall</b><small>Falling snow with the Christmas skin</small></span><span class="switch"><i></i></span></button>
              <p class="muted" style="margin-top:12px;font-size:13px">Saved to your draft. Preview it, then Publish to switch the live store.</p></div>
            <div class="card"><div class="card__head"><h3>Admin appearance</h3></div>
              <div class="seg" id="themeSeg"><button data-t="dark" class="${html.dataset.theme === "dark" ? "is-on" : ""}">Dark</button><button data-t="light" class="${html.dataset.theme === "light" ? "is-on" : ""}">Light</button></div></div>
            <div class="card wide-card"><div class="card__head"><div><h3>⚡ Quick home delivery</h3><small>Deliver from your shop to customers nearby, like a quick-commerce app. Customers drop a pin on a map at checkout; only pins inside the circle can order.</small></div>${dl.enabled && dl.lat ? `<span class="chip chip--green">On · ${dl.radiusKm} km</span>` : `<span class="chip">Off</span>`}</div>
              <form id="dlForm" class="form-grid" novalidate>
                <button type="button" class="builtin__item wide" role="switch" aria-checked="${!!dl.enabled}" id="dlOn"><span><b>Offer quick home delivery at checkout</b><small>Shows as a third delivery option next to standard and express</small></span><span class="switch"><i></i></span></button>
                <div class="field wide"><span>Store location <em>click the map or drag the pin to your shop's door</em></span>
                  <div class="dl-tools"><button type="button" class="btn btn--ghost btn--sm" id="dlHere">${icon("globe")}I'm at the shop: use this device's location</button>
                    <div class="sale-pick dl-search"><input type="search" id="dlSearch" placeholder="Search your shop's address or area…" autocomplete="off"><div class="sale-pick__list" id="dlResults" hidden></div></div></div>
                  <div class="dl-map" id="dlMap"></div>
                  <small class="muted" id="dlWhere">${dl.lat ? `Pin: ${(+dl.lat).toFixed(5)}, ${(+dl.lng).toFixed(5)}` : "No location set yet"}</small></div>
                <label class="field"><span>Delivery radius (km)</span><input name="radiusKm" type="number" min="1" max="50" step="0.5" value="${dl.radiusKm}"></label>
                <label class="field"><span>Delivery time shown to customers</span><input name="eta" maxlength="40" value="${esc(dl.eta)}" placeholder="within 2 hours"></label>
                <label class="field"><span>Delivery fee (₹)</span><input name="fee" type="number" min="0" value="${dl.fee}"></label>
                <label class="field"><span>Free delivery above (₹) <em>0 = never free</em></span><input name="freeAbove" type="number" min="0" value="${dl.freeAbove}"></label>
                <div class="wide"><button class="btn btn--primary">${icon("check")}Save delivery settings</button></div>
              </form></div>
            <div class="card"><div class="card__head"><div><h3>WhatsApp number</h3><small>Used by the website's WhatsApp chat button, the header icon and "Need help?" on order tracking</small></div>${live().whatsapp?.enabled === false ? `<span class="chip">Chat button hidden</span>` : `<span class="chip chip--green">On the website</span>`}</div>
              <form id="waForm" class="form-grid" novalidate>
                <label class="field"><span>WhatsApp number <em>(10 digits, or with 91)</em></span><input name="wa" type="tel" inputmode="numeric" maxlength="13" value="${esc(String(live().whatsapp?.number || "").replace(/^91(?=\d{10}$)/, ""))}" placeholder="9876543210"></label>
                <div class="field"><span>Check it</span><a class="btn btn--ghost" id="waCheck" target="_blank" rel="noopener">${icon("wa")}Open chat</a></div>
                <div class="wide" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--primary">${icon("check")}Save number</button></div>
              </form>
              <p class="muted" style="margin-top:12px;font-size:13px">Applies to the website straight away, without publishing. The greeting text is in Homepage → Page content → WhatsApp.</p></div>
            <div class="card"><div class="card__head"><div><h3>UPI payments</h3><small>The scanner and UPI ID are set on the <a href="#/payments">Payments</a> page. You confirm each payment in Orders.</small></div>${upiOn ? `<span class="chip chip--green">On</span>` : `<span class="chip">Off: cash on delivery only</span>`}</div>
              <form id="upiForm" class="form-grid" novalidate>
                <label class="field"><span>Reserve unpaid orders for</span><select name="hold">${[[30, "30 minutes"], [60, "1 hour"], [120, "2 hours"], [240, "4 hours"], [720, "12 hours"], [1440, "24 hours"]].map(([m, l]) => `<option value="${m}" ${(+upiSet.holdMinutes || 120) === m ? "selected" : ""}>${l}</option>`).join("")}</select></label>
                <div class="wide" style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn--ghost" href="#/payments">${icon("payments")}Open Payments</a></div>
              </form>
              <p class="muted" style="margin-top:12px;font-size:13px">The hold time applies to new orders straight away. Test UPI once by paying yourself a small amount.</p></div>
            <div class="card"><div class="card__head"><div><h3>Demo data</h3><small>${demo} sample orders help fill the dashboard</small></div></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--ghost" data-act="clear-demo" ${demo ? "" : "disabled"}>${icon("trash")}Clear demo orders</button><button class="btn btn--danger" data-act="reset-store">${icon("undo")}Reset store to starter data</button></div></div>
            <div class="card"><div class="card__head"><div><h3>Backup</h3><small>Download everything as a file, or restore one</small></div></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--ghost" data-act="export-json">${icon("download")}Download backup</button><label class="btn btn--ghost">${icon("upload")}Restore backup<input type="file" accept="application/json" id="importFile" hidden></label></div></div>
          </div>
          <div class="stack">
            <div class="card"><div class="card__head"><div><h3>Storage</h3><small>Size of the store database on the server</small></div><b class="mono">${(bytes / 1024 / 1024).toFixed(2)} MB</b></div>
              <div class="meter"><span data-w="${Math.min(100, (bytes / (20 * 1024 * 1024)) * 100).toFixed(1)}"></span></div>
              <p class="muted" style="margin-top:12px;font-size:13px">Saved on the server, so every device sees the same data. Uploaded photos are compressed and kept inside the database for now. Keep it under about 20 MB, because the website loads published photos with every page.</p></div>
            <div class="card"><div class="card__head"><h3>How publishing works</h3></div>
              <div class="dlist">${[["edit", "Edit", "Products, categories, sections, coupons and text save to a draft."], ["eye", "Preview", "See the draft website on desktop, tablet and mobile."], ["publish", "Publish", "One click makes the draft live for every visitor."]].map(([ic, t, d]) => `<div class="drow" style="padding:10px 12px"><span class="drow__icon">${icon(ic)}</span><div class="drow__main"><b>${t}</b><small style="white-space:normal">${d}</small></div></div>`).join("")}</div></div>
          </div>
        </div>`;
      },
      mount(v) {
        requestAnimationFrame(() => requestAnimationFrame(() => $$(".meter span", v).forEach((s) => (s.style.width = s.dataset.w + "%"))));
        $("#themeSeg", v).onclick = (e) => { const b = e.target.closest("button"); if (b) setTheme(b.dataset.t); };
        // Quick home delivery: store pin, radius, fee. Saved with the store settings; the website reads it on its next load.
        {
          const f = $("#dlForm", v), cur = { ...(db.settings?.delivery || {}) };
          let pt = cur.lat ? { lat: +cur.lat, lng: +cur.lng } : null, m = null;
          const radius = () => Math.max(1, Math.min(50, +f.radiusKm.value || 10));
          const setPt = (p) => { pt = { lat: +(+p.lat).toFixed(6), lng: +(+p.lng).toFixed(6) }; $("#dlWhere", v).textContent = `Pin: ${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)} · the green circle is your ${radius()} km delivery area`; m?.area(pt, radius()); };
          $("#dlOn", v).onclick = (e) => { const b = e.currentTarget; b.setAttribute("aria-checked", b.getAttribute("aria-checked") !== "true"); };
          JBMap.pinMap($("#dlMap", v), { center: pt || { lat: 20.5937, lng: 78.9629 }, pin: pt, store: pt, radiusKm: radius(), onMove: setPt })
            .then((x) => { m = x; if (!pt) x.map.setZoom(5); else x.fit(); })
            .catch((err) => ($("#dlMap", v).innerHTML = `<p class="muted" style="padding:20px">${esc(err.message)}</p>`));
          f.radiusKm.addEventListener("input", () => { if (pt) { m?.area(pt, radius()); setPt(pt); } });
          $("#dlHere", v).onclick = async (e) => {
            const b = e.currentTarget; b.classList.add("is-busy");
            try { const p = await JBMap.myLocation(); m?.set(p, 17); if (!m) setPt(p); if (p.accuracy > 150) toast(`Location is approximate (±${Math.round(p.accuracy)} m). Drag the pin onto the shop's door`, "info"); }
            catch (err) { toast(err.message, "error"); }
            b.classList.remove("is-busy");
          };
          let qt = 0;
          $("#dlSearch", v).addEventListener("input", (e) => {
            clearTimeout(qt);
            const q = e.target.value.trim(), box = $("#dlResults", v);
            if (q.length < 3) { box.hidden = true; return; }
            qt = setTimeout(async () => {
              try {
                const found = await JBMap.search(q, pt);
                box.innerHTML = found.length ? found.map((x, i) => `<button type="button" class="sale-pick__opt" data-i="${i}"><span><b>${esc(x.label.split(",").slice(0, 2).join(","))}</b><small>${esc(x.label)}</small></span></button>`).join("") : `<p class="sale-pick__none">Nothing found. Try the area or a landmark</p>`;
                box.hidden = false;
                box.onclick = (ev) => { const b = ev.target.closest("[data-i]"); if (!b) return; box.hidden = true; m?.set(found[+b.dataset.i], 17); };
              } catch (err) { box.innerHTML = `<p class="sale-pick__none">${esc(err.message)}</p>`; box.hidden = false; }
            }, 700);
          });
          f.onsubmit = (e) => {
            e.preventDefault(); clearErrs(f);
            const on = $("#dlOn", v).getAttribute("aria-checked") === "true";
            if (on && !pt) { toast("Set the store location on the map first", "error"); return; }
            const fee = Math.max(0, Math.round(+f.fee.value || 0)), freeAbove = Math.max(0, Math.round(+f.freeAbove.value || 0));
            db.settings = db.settings || {};
            db.settings.delivery = { enabled: on, ...(pt || {}), radiusKm: radius(), fee, freeAbove, eta: f.eta.value.trim() || "within 2 hours" };
            JBData.log(db, on ? `Quick home delivery on: ${radius()} km, ₹${fee}` : "Quick home delivery turned off");
            commit(on ? `Quick home delivery is on for ${radius()} km around the shop` : "Quick home delivery is off") && rerender();
          };
        }
        // WhatsApp number: saved to the live website and the draft together, so it changes at once
        const waForm = $("#waForm", v);
        const waNum = () => { const d = waForm.elements.wa.value.replace(/\D/g, ""); return d.length === 10 ? "91" + d : d; };
        const waPaint = () => ($("#waCheck", v).href = `https://wa.me/${waNum()}`);
        waPaint(); waForm.elements.wa.addEventListener("input", waPaint);
        waForm.onsubmit = async (e) => {
          e.preventDefault(); clearErrs(waForm);
          const n = waNum();
          if (!/^91[6-9]\d{9}$/.test(n)) return fieldErr(waForm, "wa", "Enter a 10-digit Indian mobile number");
          [live(), draft()].forEach((c) => (c.whatsapp = { enabled: true, message: "Hi JB Sports! I have a question about…", ...(c.whatsapp || {}), number: n }));
          JBData.log(db, `WhatsApp number changed to +${n}`);
          if (!commit()) return;
          rerender();
          // only say it's on the website once the server has it
          if (await JBData.synced()) toast(`WhatsApp number saved: +${n}. It's on the website now`, "ok", { label: "Check it", fn: () => open(`https://wa.me/${n}`, "_blank", "noopener") });
          else toast("The new WhatsApp number didn't save. Check your connection and press Save number again.", "error");
        };
        const upiForm = $("#upiForm", v);
        upiForm.onsubmit = (e) => e.preventDefault();
        upiForm.elements.hold.onchange = (e) => {
          db.settings = { ...(db.settings || {}), upi: { ...(db.settings?.upi || {}), holdMinutes: +e.target.value } };
          JBData.log(db, `Unpaid UPI orders now reserved for ${e.target.selectedOptions[0].textContent}`);
          commit("Hold time saved");
        };
        $("#importFile", v).onchange = async (e) => {
          const file = e.target.files[0]; if (!file) return;
          try {
            const data = JSON.parse(await file.text());
            if (!data.content || !data.content.live || !data.orders) throw new Error();
            if (!(await confirmBox("Restore this backup?", "Everything in the store will be replaced with the backup's data.", "Restore", true))) return;
            db = data; commit("Backup restored"); show("dashboard");
          } catch { toast("That file isn't a JB Sports backup", "error"); }
        };
      },
    },
  };

  const NAV = [
    ["Overview"], ["dashboard", "Dashboard"], ["orders", "Orders"],
    ["Catalogue"], ["products", "Products"], ["categories", "Categories"],
    ["Marketing"], ["schemes", "Offer schemes"],
    ["Storefront"], ["sections", "Homepage"], ["payments", "Payments"], ["coupons", "Coupons"],   // "Page content" opens from each homepage block's Edit button
    ["People"], ["customers", "Customers"], ["System"], ["settings", "Settings"],
  ];

  /* ---------- Shared bits used by views ---------- */
  function stockStepper(p) {
    const n = stockOf(p.id);
    // counted per size: the total is the sum, so it's changed size by size in the product form
    if (tracksSizes(p.id)) return `<button class="stepper stepper--sizes${n <= 0 ? " is-out" : n <= 5 ? " is-low" : ""}" data-act="edit-product" data-id="${p.id}" title="${esc(sizesOf(p).map((s) => `${s}: ${sizeLeft(p.id, s)}`).join(" · "))}"><span>${n}</span><small>by size</small></button>`;
    return `<span class="stepper${n <= 0 ? " is-out" : n <= 5 ? " is-low" : ""}" data-stock="${p.id}"><button data-act="stock" data-id="${p.id}" data-d="-1" aria-label="Less stock">−</button><span>${n}</span><button data-act="stock" data-id="${p.id}" data-d="1" aria-label="More stock">+</button></span>`;
  }
  function donut(entries, label = "30 days") {
    const total = entries.reduce((a, [, v]) => a + v, 0), r = 60, C = 2 * Math.PI * r;
    let acc = 0;
    const top = entries.slice(0, 6);
    const rest = entries.slice(6).reduce((a, [, v]) => a + v, 0);
    if (rest) top.push(["other", rest]);
    const segs = top.map(([k, v], i) => {
      const len = (v / total) * C;
      const s = `<circle cx="75" cy="75" r="${r}" stroke="${PALETTE[i % PALETTE.length]}" stroke-dasharray="0 ${C}" data-dash="${Math.max(0, len - 3).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}"/>`;
      acc += len; return s;
    }).join("");
    return `<div class="donut"><div class="donut__center"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="${r}" stroke="var(--panel-3)"/>${segs}</svg><b class="mono">${inr(total)}<small>${label}</small></b></div>
      <div class="legend">${top.map(([k, v], i) => `<div><i style="background:${PALETTE[i % PALETTE.length]}"></i><span>${esc(k === "other" ? "Other" : catName(k))}</span><b class="mono">${Math.round((v / total) * 100)}%</b></div>`).join("")}</div></div>`;
  }
  // smooth line chart sized to its box; the previous period draws as a faint dashed line underneath
  function lineChart(el, values, prevValues, labels, fmt) {
    if (!el) return;
    const svg = $("svg", el), W = el.clientWidth || 600, H = el.clientHeight || 260, pad = 16;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const max = Math.max(...values, ...(prevValues || []), 1) * 1.15;
    const toPts = (vals) => vals.map((v, i) => [(i / Math.max(1, vals.length - 1)) * W, H - pad - (v / max) * (H - pad * 2)]);
    const curve = (pts) => {
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[i], [x2, y2] = pts[i + 1], [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
        d += ` C${x1 + (x2 - x0) / 6},${y1 + (y2 - y0) / 6} ${x2 - (x3 - x1) / 6},${y2 - (y3 - y1) / 6} ${x2},${y2}`;
      }
      return d;
    };
    const pts = toPts(values), d = curve(pts);
    $(".chart__grid", el).innerHTML = [0.25, 0.5, 0.75, 1].map((f) => `<line x1="0" x2="${W}" y1="${(H - pad - f * (H - pad * 2)).toFixed(1)}" y2="${(H - pad - f * (H - pad * 2)).toFixed(1)}"/>`).join("");
    const line = $(".chart__line", el), prev = $(".chart__prev", el);
    line.setAttribute("d", d);
    $(".chart__area", el).setAttribute("d", `${d} L${W},${H} L0,${H} Z`);
    if (prev) prev.setAttribute("d", prevValues?.length ? curve(toPts(prevValues)) : "");
    line.style.transition = "none";
    if (!reduce) {
      const len = line.getTotalLength();
      line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
      requestAnimationFrame(() => requestAnimationFrame(() => { line.style.transition = "stroke-dashoffset 1.8s cubic-bezier(.22,1,.36,1)"; line.style.strokeDashoffset = 0; el.classList.add("is-drawn"); }));
    } else el.classList.add("is-drawn");
    const hov = $(".chart__hover", el), dot = $(".chart__dot", el), tip = $(".chart__tip", el);
    el.onpointermove = (e) => {
      const r = el.getBoundingClientRect();
      const i = Math.max(0, Math.min(values.length - 1, Math.round(((e.clientX - r.left) / r.width) * (values.length - 1))));
      const [x, y] = pts[i];
      hov.style.left = dot.style.left = tip.style.left = `${x}px`;
      dot.style.top = tip.style.top = `${y}px`;
      const p = prevValues?.[i];
      tip.innerHTML = `<b class="mono">${fmt(values[i])}</b>${labels[i]}${p != null ? `<span class="chart__tipPrev">Previous: ${fmt(p)}</span>` : ""}`;
      el.classList.add("is-hover");
    };
    el.onpointerleave = () => el.classList.remove("is-hover");
  }
  function countUp(root) {
    $$("[data-count]", root).forEach((el) => {
      const end = +el.dataset.count, fmt = el.dataset.fmt;
      const out = (v) => (fmt === "inr" ? inr(v) : fmt === "pct" ? `${Math.round(v)}%` : fmt === "pct10" ? `${(v / 10).toFixed(1)}%` : Math.round(v).toLocaleString("en-IN"));
      if (reduce) { el.textContent = out(end); return; }
      const t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 1400); el.textContent = out(end * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  function customers() {
    const m = new Map();
    db.orders.forEach((o) => {
      const k = o.customer.email || o.customer.phone || o.customer.name; // in-store customers may have only a phone number
      const c = m.get(k) || { ...o.customer, key: k, orders: [], spent: 0, last: o.date };
      c.orders.push(o);
      if (isSale(o)) c.spent += o.total;
      if (o.date > c.last) c.last = o.date;
      m.set(k, c);
    });
    return [...m.values()].sort((a, b) => b.spent - a.spent);
  }
  function sectionRow(s, i) {
    const meta = s.type === "banner" ? `Promo banner${s.cta ? ` · button “${esc(s.cta)}”` : ""}`
      : `Product row · ${s.source === "sport" ? esc(catName(s.sport)) : s.source === "pick" ? `${(s.productIds || []).length} hand-picked` : esc(LIST_LABELS[s.list] || "")} · up to ${s.limit || 8}`;
    return `<div class="drow${s.visible === false ? " is-off" : ""}" draggable="true" data-id="${s.id}" style="--r-i:${i}">
      <span class="drow__grip" aria-hidden="true">${icon("grip")}</span>
      <span class="drow__icon">${s.type === "banner" && s.img ? `<img src="${esc(s.img)}" alt="">` : icon(s.type === "banner" ? "banner" : "row")}</span>
      <div class="drow__main"><b>${esc(s.title || "Untitled section")}</b><small>${meta}</small></div>
      <div class="drow__actions">
        <button class="icon-btn icon-btn--sm" data-act="move-section" data-id="${s.id}" data-d="-1" aria-label="Move up">${icon("up")}</button>
        <button class="icon-btn icon-btn--sm" data-act="move-section" data-id="${s.id}" data-d="1" aria-label="Move down">${icon("down")}</button>
        <button class="icon-btn icon-btn--sm" data-act="toggle-section" data-id="${s.id}" aria-label="${s.visible === false ? "Show" : "Hide"}">${icon(s.visible === false ? "eyeOff" : "eye")}</button>
        <button class="icon-btn icon-btn--sm" data-act="edit-section" data-id="${s.id}" aria-label="Edit">${icon("edit")}</button>
        <button class="icon-btn icon-btn--sm icon-btn--danger" data-act="del-section" data-id="${s.id}" aria-label="Delete">${icon("trash")}</button>
      </div></div>`;
  }
  /* ---------- Offer schemes: offer items sent on WhatsApp to people who ordered ----------
     Each scheme keeps one row per customer with the time it's due (order date + delay). wa.me opens
     WhatsApp with the message typed; you press send. Fully automatic sending needs the WhatsApp Business API. */
  const waPhone = (p = "") => { const d = String(p).replace(/\D/g, ""); return d.length === 10 ? "91" + d : d; };
  const STORE_URL = () => new URL("index.html", location.href).href;
  function schemeText(c, r) {
    const items = c.productIds.map(productById).filter(Boolean).map((p) => `• ${p.name}: ${inr(p.price)}${p.mrp > p.price ? ` (was ${inr(p.mrp)})` : ""}`).join("\n");
    return c.message.replace(/\{name\}/g, (r?.name || "there").split(" ")[0]).replace(/\{products\}/g, items).replace(/\{coupon\}/g, c.coupon || "").replace(/\{link\}/g, STORE_URL());
  }
  const recipientState = (r) => (r.sentAt ? "sent" : new Date(r.dueAt) <= new Date() ? "due" : "later");
  function schemeStrip() {
    const now = new Date(), due = (db.campaigns || []).reduce((a, c) => a + c.recipients.filter((r) => !r.sentAt && new Date(r.dueAt) <= now).length, 0);
    return due ? `<a class="scheme-strip" href="#/schemes">${icon("wa")}<span><b>${due} offer message${due === 1 ? " is" : "s are"} due</b> from your schemes</span><span class="scheme-strip__go">Send now ${icon("arrow")}</span></a>` : "";
  }
  function schemeCard(c, i) {
    const n = c.recipients.length, sent = c.recipients.filter((r) => r.sentAt).length, due = c.recipients.filter((r) => recipientState(r) === "due").length;
    const items = c.productIds.map(productById).filter(Boolean);
    return `<section class="card scheme" style="--r-i:${i}">
      <div class="scheme__head">
        <div class="scheme__thumbs">${items.slice(0, 4).map((p) => thumb(productImg(p), p.name)).join("")}</div>
        <div class="scheme__title"><b>${esc(c.name)}</b><small>${c.delayDays ? `${c.delayDays} day${c.delayDays === 1 ? "" : "s"} after each order` : "Send right away"}${c.coupon ? ` · code <span class="mono">${esc(c.coupon)}</span>` : ""} · created ${timeAgo(c.created)}</small></div>
        <div class="scheme__prog"><span><b>${sent}</b>/${n} sent</span><i style="--w:${n ? (sent / n) * 100 : 0}%"></i></div>
        <div class="scheme__acts">${due ? `<button class="btn btn--sm btn--wa" data-act="send-next" data-c="${c.id}">${icon("wa")}Send next (${due})</button>` : ""}<button class="icon-btn icon-btn--sm icon-btn--danger" data-act="del-scheme" data-c="${c.id}" aria-label="Delete scheme">${icon("trash")}</button></div>
      </div>
      <details class="scheme__list" ${due ? "open" : ""}><summary>${n} customer${n === 1 ? "" : "s"}</summary>
        <div class="table-wrap"><table><tbody>${c.recipients.map((r) => { const st = recipientState(r); return `<tr>
          <td><b>${esc(r.name)}</b><small class="mono">+${esc(r.phone)}</small></td>
          <td><small>Ordered ${fmtDate(r.orderDate)}</small></td>
          <td><span class="sstate sstate--${st}">${st === "sent" ? `Sent ${timeAgo(r.sentAt)}` : st === "due" ? "Due now" : `Due ${fmtShort(new Date(r.dueAt))}`}</span></td>
          <td style="text-align:right"><button class="btn btn--sm ${st === "sent" ? "btn--ghost" : "btn--wa"}" data-act="send-wa" data-c="${c.id}" data-r="${esc(r.key)}">${icon("wa")}${st === "sent" ? "Send again" : st === "due" ? "Send" : "Send early"}</button></td></tr>`; }).join("")}</tbody></table></div>
      </details></section>`;
  }
  function sendScheme(cid, key) {
    const c = db.campaigns.find((x) => x.id === cid), r = c?.recipients.find((x) => x.key === key);
    if (!r) return;
    window.open(`https://wa.me/${r.phone}?text=${encodeURIComponent(schemeText(c, r))}`, "_blank", "noopener");
    r.sentAt = new Date().toISOString();
    JBData.log(db, `Sent “${c.name}” offer to ${r.name} on WhatsApp`);
    commit(`WhatsApp opened for ${esc(r.name)}. Press send there`) && (current === "schemes" ? rerender() : null);
  }
  function openSchemeForm() {
    const sel = [...ui.orders.sel];
    const active = draft().coupons.filter((c) => c.active);
    const st = { name: "", audience: sel.length ? "selected" : "all", sport: draft().categories[0]?.slug, delayDays: 7, coupon: active[0]?.code || "", productIds: draft().products.filter((p) => p.lists?.includes("drop")).slice(0, 3).map((p) => p.id),
      message: "Hi {name}! 👋 Thanks for shopping with JB Sports. Here are some offers picked for you:\n{products}\n\nUse code {coupon} for extra savings 🎁\nShop now: {link}" };
    const audiences = [["selected", `Selected orders (${sel.length})`, !sel.length], ["all", "Everyone who has ordered"], ["delivered", "Customers with a delivered order"], ["sport", "Customers who bought a sport"], ["repeat", "Repeat customers (2+ orders)"]];
    // one row per phone number, from their latest matching order
    const recipientsFor = () => {
      let orders = db.orders.filter((o) => isSale(o) && o.customer.phone);
      if (st.audience === "selected") orders = orders.filter((o) => sel.includes(o.id));
      if (st.audience === "delivered") orders = orders.filter((o) => o.status === "delivered");
      if (st.audience === "sport") orders = orders.filter((o) => o.items.some((l) => (l.sport || productById(l.id)?.sport) === st.sport));
      const count = {}; db.orders.forEach((o) => { const p = waPhone(o.customer.phone); count[p] = (count[p] || 0) + 1; });
      const m = new Map();
      orders.forEach((o) => { const phone = waPhone(o.customer.phone); if (phone.length < 10 || (st.audience === "repeat" && count[phone] < 2)) return; const cur = m.get(phone); if (!cur || cur.orderDate < o.date) m.set(phone, { key: phone, name: o.customer.name, phone, orderId: o.id, orderDate: o.date }); });
      return [...m.values()];
    };
    openDrawer({
      title: "Send an offer scheme", wide: true,
      body: `<div class="split"><form id="schForm" novalidate>
        <div class="form-section"><h3>Scheme</h3><label class="field"><span>Name <em>(only you see this)</em></span><input name="name" maxlength="50" placeholder="e.g. Football follow-up offer"></label></div>
        <div class="form-section"><h3>Who gets it</h3>
          <div class="choice">${audiences.map(([k, l, off]) => `<label class="choice__opt${off ? " is-disabled" : ""}"><input type="radio" name="audience" value="${k}" ${st.audience === k ? "checked" : ""} ${off ? "disabled" : ""}><span>${l}</span></label>`).join("")}</div>
          <label class="field" id="schSport"><span>Sport</span><select name="sport">${draft().categories.map((c) => `<option value="${c.slug}">${esc(c.name)}</option>`).join("")}</select></label>
          <p class="sch-count" id="schCount"></p></div>
        <div class="form-section"><h3>When</h3>
          <div class="seg seg--wrap" id="schWhen">${[[0, "Right away"], [3, "3 days after order"], [7, "1 week after"], [14, "2 weeks after"], [30, "1 month after"]].map(([d, l]) => `<button type="button" data-d="${d}" class="${st.delayDays === d ? "is-on" : ""}">${l}</button>`).join("")}</div>
          <small class="muted" style="display:block;margin-top:8px">Customers whose order is older than this are due straight away; newer ones wait in the schedule.</small></div>
        <div class="form-section"><h3>Offer items <em id="schPickCount"></em></h3><input class="input" id="schSearch" placeholder="Filter products…">
          <div class="picker" id="schPicker">${draft().products.filter((p) => p.status !== "hidden").map((p) => `<label data-name="${esc(p.name.toLowerCase())}"><input type="checkbox" value="${p.id}" ${st.productIds.includes(p.id) ? "checked" : ""}><img src="${esc(productImg(p))}" alt="" onerror="this.style.visibility='hidden'">${esc(p.name)}<small>${inr(p.price)}</small></label>`).join("")}</div></div>
        <div class="form-section"><h3>Message</h3>
          <label class="field"><span>Coupon code</span><select name="coupon"><option value="">No coupon</option>${active.map((c) => `<option ${st.coupon === c.code ? "selected" : ""}>${esc(c.code)}</option>`).join("")}</select></label>
          <label class="field"><span>Text <em>{name} {products} {coupon} {link} fill in for each customer</em></span><textarea name="message" rows="6" maxlength="900">${esc(st.message)}</textarea></label></div>
      </form>
      <div class="live"><small><i></i>WhatsApp preview</small><div class="wa-prev"><div class="wa-prev__bar">${icon("wa")}<b id="schTo">Customer</b></div><div class="wa-prev__chat"><div class="wa-prev__bubble" id="schPrev"></div></div></div></div></div>`,
      foot: `<button class="btn btn--ghost" data-act="close-drawer">Cancel</button><button class="btn btn--wa" id="schSave">${icon("wa")}Create scheme</button>`,
    });
    const form = $("#schForm");
    const sync = () => {
      const f = form.elements;
      Object.assign(st, { name: f.name.value, audience: f.audience.value, sport: f.sport.value, coupon: f.coupon.value, message: f.message.value, productIds: $$("#schPicker input:checked").map((x) => x.value) });
      $("#schSport").hidden = st.audience !== "sport";
      const R = recipientsFor(), now = Date.now(), dueNow = R.filter((r) => new Date(r.orderDate).getTime() + st.delayDays * DAY <= now).length;
      $("#schCount").innerHTML = R.length ? `${icon("customers")}<b>${R.length}</b> customer${R.length === 1 ? "" : "s"}${st.delayDays ? ` · <b>${dueNow}</b> due now, ${R.length - dueNow} later` : ""}` : `${icon("alert")}Nobody matches. Pick another group.`;
      $("#schPickCount").textContent = st.productIds.length ? `${st.productIds.length} selected` : "";
      $("#schTo").textContent = R[0]?.name || "Customer";
      $("#schPrev").innerHTML = esc(schemeText(st, R[0])).replace(/\n/g, "<br>") + `<small>${new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} ✓✓</small>`;
      return R;
    };
    sync();
    form.addEventListener("input", sync); form.addEventListener("change", sync);
    $("#schWhen").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; st.delayDays = +b.dataset.d; $$("button", e.currentTarget).forEach((x) => x.classList.toggle("is-on", x === b)); sync(); };
    $("#schSearch").oninput = (e) => { const q = e.target.value.toLowerCase(); $$("#schPicker label").forEach((l) => (l.hidden = !l.dataset.name.includes(q))); };
    $("#schSave").onclick = () => {
      const R = sync();
      if (!st.productIds.length) return toast("Pick at least one offer item", "error");
      if (!R.length) return toast("Nobody matches that group", "error");
      if (!st.message.trim()) return toast("Write the message", "error");
      const c = { id: JBData.uid("sch"), name: st.name.trim() || `${draft().products.find((p) => p.id === st.productIds[0])?.name || "Offer"} scheme`, created: new Date().toISOString(),
        productIds: st.productIds, coupon: st.coupon, message: st.message, delayDays: st.delayDays, audience: st.audience,
        recipients: R.map((r) => ({ ...r, dueAt: new Date(Math.max(Date.now(), new Date(r.orderDate).getTime() + st.delayDays * DAY)).toISOString(), sentAt: null })) };
      db.campaigns = [c, ...(db.campaigns || [])];
      JBData.log(db, `Created offer scheme “${c.name}” for ${R.length} customers`);
      ui.orders.sel.clear();
      closeDrawer();
      commit(`Scheme ready: ${R.length} customer${R.length === 1 ? "" : "s"}`, { label: "Open", fn: () => (location.hash = "#/schemes") });
      location.hash = "#/schemes"; if (current === "schemes") rerender();
    };
  }

  // a homepage block's Edit button: which editor it opens, and a mini preview built from the block's real words and photos
  let pendingJump = "";
  const EDIT_AT = { hero: "c-hero", marquee: "c-marquee", statement: "c-statement", passion: "c-panels", stats: "c-stats", trust: "c-trust", newsletter: "c-news", bigcta: "c-cta",
    newArrivals: "c-headings", trending: "c-headings", drop: "c-headings" };
  const EDIT_NOTE = { newArrivals: "Title here · products in Products", trending: "Title here · products in Products", drop: "Title here · prices in Products", collections: "Photos and names in Categories", sports: "Photos and names in Categories" };
  function blockPreview(k) {
    const d = draft(), H = homeD(), P = (d.products || []).filter((p) => p.status !== "draft"), inList = (l) => P.filter((p) => (p.lists || []).includes(l));
    const imgs = (arr, n) => arr.slice(0, n).map((p) => `<img src="${esc(productImg(p))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`).join("");
    const cats = (d.categories || []).filter((c) => c.img);
    switch (k) {
      case "hero": return `<div class="mini mini--hero"><img src="${esc(H.heroImg || "")}" alt="" onerror="this.remove()"><span><small>${esc(d.hero.eyebrow)}</small><b>${esc(d.hero.line1)}</b><b class="o">${esc(d.hero.line2)}</b></span></div>`;
      case "marquee": return `<div class="mini mini--dark mini--marq"><b>${esc((H.marquee1 || "").split(",").slice(0, 3).join(" ✦ "))}</b><b class="ol">${esc((H.marquee2 || "").split(",").slice(0, 3).join(" ✦ "))}</b></div>`;
      case "newArrivals": return `<div class="mini mini--grid"><small>${esc(H.newTitle || "New arrivals")}</small><div>${imgs(P, 4)}</div></div>`;
      case "statement": return `<div class="mini mini--dark mini--text"><p>${esc((d.statement || "").slice(0, 90))}…</p></div>`;
      case "passion": return `<div class="mini mini--panels">${(H.panels || []).slice(0, 3).map((p) => `<span style="--c1:${esc(p.c1)}"><img src="${esc(p.img)}" alt="" onerror="this.remove()"><b>${esc(p.title)}</b></span>`).join("")}</div>`;
      case "trending": return `<div class="mini mini--dark mini--row"><small>${esc(H.trendingTitle || "Trending")}</small><div>${imgs(inList("trending").length ? inList("trending") : P, 4)}</div></div>`;
      case "drop": return `<div class="mini mini--row"><small>${esc(H.dropTitle || "Price drop")}</small><div>${imgs(P.filter((p) => p.price < p.mrp), 4)}</div></div>`;
      case "collections": case "sports": return `<div class="mini mini--panels">${cats.slice(0, 3).map((c) => `<span><img src="${esc(c.img)}" alt="" onerror="this.remove()"><b>${esc(c.name)}</b></span>`).join("")}</div>`;
      case "stats": return `<div class="mini mini--stats">${(H.stats || []).slice(0, 3).map((s) => `<span><b>${esc(s.value)}${esc(s.suffix || "")}</b><small>${esc(s.label)}</small></span>`).join("")}</div>`;
      case "trust": return `<div class="mini mini--trust">${(H.trust || []).slice(0, 4).map((t) => `<span>✓ ${esc(t.title)}</span>`).join("")}</div>`;
      case "newsletter": return `<div class="mini mini--blue mini--text"><b>${esc(H.newsTitle || "")}</b><i>your@email.com</i></div>`;
      case "bigcta": return `<div class="mini mini--dark mini--cta"><small>${esc(H.ctaEyebrow || "")}</small><b>${esc(H.ctaLine1 || "")} <span>${esc(H.ctaLine2 || "")}</span></b></div>`;
      case "custom": { const s = d.sections[0]; return s ? `<div class="mini mini--hero"><img src="${esc(s.img || "")}" alt="" onerror="this.remove()"><span><small>${esc(s.eyebrow || "")}</small><b>${esc(s.title || "")}</b></span></div>` : `<div class="mini mini--empty">No sections yet</div>`; }
      default: return `<div class="mini mini--empty"></div>`;
    }
  }
  const blockSays = (k) => { const d = draft(), H = homeD();
    return ({ hero: `${d.hero.line1} ${d.hero.line2} · “${d.hero.sub}”`, marquee: H.marquee1, statement: d.statement, passion: (H.panels || []).map((p) => p.title).join(" · "),
      newArrivals: H.newTitle, trending: H.trendingTitle, drop: H.dropTitle, stats: (H.stats || []).map((s) => `${s.value}${s.suffix || ""} ${s.label}`).join(" · "),
      trust: (H.trust || []).map((t) => t.title).join(" · "), newsletter: H.newsTitle, bigcta: `${H.ctaLine1} ${H.ctaLine2}`, custom: d.sections.map((s) => s.title).join(" · ") })[k] || ""; };

  // homepage blocks in order: the hero is always first and the closing call to action always last
  function layoutRows() {
    const H = homeD(), meta = Object.fromEntries(BUILTINS.map(([k, l, dsc]) => [k, [l, dsc]]));
    const keys = ["hero", ...H.order.filter((k) => meta[k] && k !== "sports"), "bigcta"];
    return keys.map((k, i) => {
      const [label, desc] = k === "hero" ? ["Hero", "Headline, buttons and featured photo"] : meta[k];
      const fixed = k === "hero" || k === "bigcta", on = k === "hero" || k === "custom" || draft().builtins[k] !== false;
      const editBtn = EDIT_AT[k] ? `<a class="btn btn--sm btn--primary" href="#/content" data-act="edit-block" data-jump="${EDIT_AT[k]}">${icon("edit")}Edit</a>`
        : k === "custom" ? `<button class="btn btn--sm btn--primary" type="button" data-act="edit-custom">${icon("edit")}Edit</button>`
        : `<a class="btn btn--sm btn--ghost" href="#/categories">${icon("edit")}Edit</a>`;
      return `<div class="drow layout__row layout__row--card${on ? "" : " is-off"}" data-id="${k}" style="--r-i:${i}">
        <span class="layout__n">${String(i + 1).padStart(2, "0")}</span>
        ${blockPreview(k)}
        <div class="drow__main"><b>${label}${on ? "" : ` <span class="chip">Hidden</span>`}</b><small>${desc}${k === "custom" ? ` · ${draft().sections.length} section${draft().sections.length === 1 ? "" : "s"}` : ""}</small>
          ${blockSays(k) ? `<p class="layout__says">${esc(String(blockSays(k)).slice(0, 120))}</p>` : ""}${EDIT_NOTE[k] ? `<small class="layout__note">${EDIT_NOTE[k]}</small>` : ""}</div>
        <div class="drow__actions">${editBtn}
          ${fixed ? `<span class="layout__fixed">${k === "hero" ? "Always first" : "Always last"}</span>` : `<button class="icon-btn icon-btn--sm" data-act="move-block" data-key="${k}" data-d="-1" aria-label="Move up" ${i <= 1 ? "disabled" : ""}>${icon("up")}</button><button class="icon-btn icon-btn--sm" data-act="move-block" data-key="${k}" data-d="1" aria-label="Move down" ${i >= keys.length - 2 ? "disabled" : ""}>${icon("down")}</button>`}
          ${k === "hero" || k === "custom" ? `<span style="width:46px"></span>` : `<button class="switch-btn" role="switch" aria-checked="${on}" data-act="toggle-builtin" data-key="${k}" aria-label="Show ${label}"><span class="switch"><i></i></span></button>`}
        </div></div>`;
    }).join("");
  }
  function moveBlock(k, dir) {
    const O = homeD().order, i = O.indexOf(k), j = i + dir;
    if (i < 0 || j < 0 || j >= O.length) return;
    const list = $("#layoutList");
    flip(list, () => { [O[i], O[j]] = [O[j], O[i]]; list.innerHTML = layoutRows(); $$(".drow", list).forEach((r) => (r.style.animation = "none")); });
    commit("Homepage order saved to draft", previewAction);
  }
  // smooth reordering: measure, change, then animate each row from its old position (FLIP)
  function flip(container, change) {
    const first = new Map($$("[data-id]", container).map((r) => [r.dataset.id, r.getBoundingClientRect().top]));
    change();
    if (reduce) return;
    $$("[data-id]", container).forEach((r) => {
      r.style.animation = "none";
      const f = first.get(r.dataset.id);
      if (f == null) return;
      const dy = f - r.getBoundingClientRect().top;
      if (dy) r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.22,1,.36,1)" });
    });
  }
  function moveSection(id, toIndex) {
    const S = draft().sections, from = S.findIndex((s) => s.id === id);
    if (from < 0 || toIndex < 0 || toIndex >= S.length || from === toIndex) return;
    const list = $("#secList");
    flip(list, () => { const [s] = S.splice(from, 1); S.splice(toIndex, 0, s); list.innerHTML = S.map(sectionRow).join(""); });
    commit("Section order saved to draft", previewAction);
  }
  function enableDrag(list) {
    if (!list) return;
    let dragId = null;
    list.addEventListener("dragstart", (e) => { const r = e.target.closest(".drow"); if (!r) return; dragId = r.dataset.id; r.classList.add("is-dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); });
    list.addEventListener("dragover", (e) => { e.preventDefault(); const over = e.target.closest(".drow"); $$(".drow", list).forEach((r) => r.classList.toggle("is-over", r === over && r.dataset.id !== dragId)); });
    list.addEventListener("dragleave", (e) => { if (!list.contains(e.relatedTarget)) $$(".drow", list).forEach((r) => r.classList.remove("is-over")); });
    list.addEventListener("drop", (e) => {
      e.preventDefault();
      const over = e.target.closest(".drow");
      $$(".drow", list).forEach((r) => r.classList.remove("is-over", "is-dragging"));
      if (!over || !dragId || over.dataset.id === dragId) return;
      moveSection(dragId, draft().sections.findIndex((s) => s.id === over.dataset.id));
      dragId = null;
    });
    list.addEventListener("dragend", () => { $$(".drow", list).forEach((r) => r.classList.remove("is-over", "is-dragging")); dragId = null; });
  }

  /* ---------- Image picker (upload with compression, or pick from the store's photos) ---------- */
  function imagePicker(current = "") {
    return `<div class="drop" id="drop"><div class="drop__img" id="dropImg">${current ? `<img src="${esc(current)}" alt="">` : icon("image")}</div>
      <div class="drop__text"><b>Product image</b>Drag a photo here, upload one, or pick from your store's photos.
        <div class="drop__btns"><label class="btn btn--sm btn--ghost">${icon("upload")}Upload<input type="file" accept="image/*" id="fileIn" hidden></label><button type="button" class="btn btn--sm btn--ghost" id="libBtn">${icon("image")}Library</button>${current ? `<button type="button" class="btn btn--sm btn--ghost" id="clearImg">${icon("x")}Remove</button>` : ""}</div></div>
      <input type="hidden" name="img" value="${esc(current)}"></div>
      <div class="lib" id="lib" hidden>${LIB.map((src) => `<button type="button" data-src="${src}" class="${src === current ? "is-on" : ""}"><img src="${src}" alt="" loading="lazy"></button>`).join("")}</div>`;
  }
  // payment scanner: lossless PNG, at most 900px, smoothing off so the QR squares stay crisp
  function qrImage(file) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith("image/")) return reject(new Error("Please choose an image of your QR code"));
      const fr = new FileReader();
      fr.onload = () => { const img = new Image();
        img.onload = () => { const s = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          const ctx = c.getContext("2d"); ctx.imageSmoothingEnabled = s < 1; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/png")); };
        img.onerror = () => reject(new Error("That image couldn't be read")); img.src = fr.result; };
      fr.readAsDataURL(file);
    });
  }
  /* Photos are resized and compressed here, then saved on the server as a file; the store keeps only the
     returned address (/photos/…). Keeping the photo itself in the store data made every save carry all the
     photos, until saves went over the server's size limit and stopped reaching the website. */
  async function compressImage(file, max = 900) {
    const dataUrl = await shrinkImage(file, max);
    try { return await JBData.uploadPhoto(dataUrl); }
    catch (err) { throw new Error(`The photo couldn't be uploaded: ${err.message}`); }
  }
  function shrinkImage(file, max) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith("image/")) return reject(new Error("Please choose an image file"));
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = () => reject(new Error("That image couldn't be read"));
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function mountPicker(form, onChange) {
    const hidden = form.elements.img, box = $("#dropImg"), drop = $("#drop");
    const set = (src) => {
      hidden.value = src;
      box.innerHTML = src ? `<img src="${esc(src)}" alt="">` : icon("image");
      $$("#lib button").forEach((b) => b.classList.toggle("is-on", b.dataset.src === src));
      onChange?.();
    };
    const fromFile = async (file) => { try { set(await compressImage(file)); toast("Image added and compressed for the web"); } catch (err) { toast(err.message, "error"); } };
    $("#fileIn").onchange = (e) => e.target.files[0] && fromFile(e.target.files[0]);
    $("#libBtn").onclick = () => { $("#lib").hidden = !$("#lib").hidden; };
    $("#lib").onclick = (e) => { const b = e.target.closest("button"); if (b) set(b.dataset.src); };
    $("#clearImg") && ($("#clearImg").onclick = () => set(""));
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("is-over"); };
    drop.ondragleave = () => drop.classList.remove("is-over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("is-over"); const f = e.dataTransfer.files[0]; if (f) fromFile(f); };
  }
  const fieldErr = (form, name, msg) => {
    const f = form.elements[name].closest(".field");
    f.classList.add("has-error");
    if (!f.querySelector(".err")) f.insertAdjacentHTML("beforeend", `<small class="err">${msg}</small>`);
  };
  const clearErrs = (form) => $$(".field", form).forEach((f) => { f.classList.remove("has-error"); f.querySelector(".err")?.remove(); });

  /* ---------- Product form ---------- */
  function openProductForm(id) {
    const p = id ? draft().products.find((x) => x.id === id) : null;
    const isSized = p && ["shoe", "jersey", "skate"].includes(p.art);
    const type = p ? (isSized ? p.art : "one") : "shoe";
    const cats = draft().categories;
    let newId = null;
    openDrawer({
      title: p ? "Edit product" : "Add product", wide: true,
      body: `<div class="split"><form id="pForm" novalidate>
        <div class="form-section"><h3>Basics</h3>
          ${imagePicker(p ? productImg(p) : "")}
          <div class="field"><span>More photos <em>gallery on the product page · up to 5</em></span>
            <div class="gallery-edit" id="galEdit"></div>
            <div class="lib" id="lib2" hidden>${LIB.map((src) => `<button type="button" data-src="${src}"><img src="${src}" alt="" loading="lazy"></button>`).join("")}</div>
          </div>
          <label class="field"><span>Name</span><input name="name" value="${esc(p?.name || "")}" placeholder="e.g. Aura Pro Football Studs" maxlength="80"></label>
          <div class="form-grid">
            <label class="field"><span>Sport</span><select name="sport">${cats.map((c) => `<option value="${c.slug}" ${p?.sport === c.slug ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
            <label class="field"><span>Sizes</span><select name="type">${TYPES.map(([v, l]) => `<option value="${v}" ${type === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid" id="jerseyStyle"${type === "jersey" ? "" : " hidden"}>
            <label class="field"><span>Sleeve <em>jersey style</em></span><select name="sleeve"><option value="">Not set</option>${SLEEVES.map(([v, l]) => `<option value="${v}" ${p?.sleeve === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            <label class="field"><span>Neck <em>jersey style</em></span><select name="neck"><option value="">Not set</option>${NECKS.map(([v, l]) => `<option value="${v}" ${p?.neck === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          </div>
          <label class="field"><span>Description <em>(optional)</em></span><textarea name="description" rows="3" maxlength="400" placeholder="What makes it great (shown on the product page)">${esc(p?.description || "")}</textarea></label>
        </div>
        <div class="form-section"><h3>Price & stock</h3>
          <div class="form-grid">
            <label class="field"><span>Selling price (₹)</span><input name="price" type="number" min="1" value="${p?.price || ""}" placeholder="2499"></label>
            <label class="field"><span>MRP (₹) <em id="offHint"></em></span><input name="mrp" type="number" min="1" value="${p?.mrp || ""}" placeholder="2999"></label>
            <label class="field" id="stockOne"${type === "one" ? "" : " hidden"}><span>Stock</span><input name="stock" type="number" min="0" value="${p ? stockOf(p.id) : 20}"></label>
            <label class="field"><span>Badge <em>(optional)</em></span><input name="tag" value="${esc(p?.tag || "")}" placeholder="new, best seller…" maxlength="18"></label>
          </div>
          <div class="field" id="sizeStock"${type === "one" ? " hidden" : ""}><span>Quantity per size <em>leave a size empty if you don't have it: customers can't pick it</em></span>
            <div class="sizegrid" id="sizeGrid"></div>
            <small class="muted" id="sizeNote"></small></div>
        </div>
        <div class="form-section"><h3>Where it shows</h3>
          <div class="checks">${Object.entries(LIST_LABELS).map(([k, l]) => `<label class="check"><input type="checkbox" name="lists" value="${k}" ${p?.lists?.includes(k) ? "checked" : ""}>${l}</label>`).join("")}</div>
          <small class="muted">It always appears on its sport's category page.</small>
          <label class="check"><input type="checkbox" name="active" ${p?.status === "hidden" ? "" : "checked"}>Visible on the website</label>
        </div>
      </form>
      <div class="live"><small><i></i>Live card preview</small><div id="pPreview"></div><small style="text-transform:none;letter-spacing:0;font-weight:500">Saves to your draft. Use Preview to see it on the site, then Publish.</small></div></div>`,
      foot: `<button class="btn btn--ghost" data-act="close-drawer">Cancel</button><button class="btn btn--primary" id="pSave">${icon("check")}${p ? "Save changes" : "Add product"}</button>`,
    });
    const form = $("#pForm");
    const paint = () => {
      const f = form.elements, price = +f.price.value || 0, mrp = +f.mrp.value || price;
      const off = mrp > price && price ? Math.round((1 - price / mrp) * 100) : 0;
      $("#offHint").textContent = off ? `${off}% off` : "";
      const src = f.img.value;
      $("#pPreview").innerHTML = `<div class="mini"><div class="mini__img">${esc(initials(f.name.value) || "JB")}${src ? `<img src="${esc(src)}" alt="" onerror="this.remove()">` : ""}${f.tag.value ? `<span class="mini__tag ${off ? "mini__tag--sale" : ""}">${esc(f.tag.value)}</span>` : ""}</div>
        <div class="mini__body"><div class="mini__name">${esc(f.name.value || "Product name")}</div><div class="mini__price"><b>${inr(price)}</b>${off ? `<s>${inr(mrp)}</s><em>${off}% Off</em>` : ""}</div></div></div>`;
    };
    paint();
    form.addEventListener("input", paint);
    mountPicker(form, paint);

    // quantity per size: filled from the stock kept per size (empty = that size isn't available)
    const paintSizes = () => {
      const t = form.elements.type.value, list = SIZE_LISTS[t] || [];
      $("#stockOne").hidden = t !== "one";
      $("#sizeStock").hidden = t === "one";
      $("#jerseyStyle").hidden = t !== "jersey";
      const tracked = p && tracksSizes(p.id);
      $("#sizeGrid").innerHTML = list.map((s) => {
        const v = tracked && sizeKey(p.id, s) in db.stock && db.stock[sizeKey(p.id, s)] > 0 ? db.stock[sizeKey(p.id, s)] : "";
        return `<label class="sizegrid__cell"><b>${esc(s)}</b><input type="number" min="0" max="9999" inputmode="numeric" data-size="${esc(s)}" value="${v}" placeholder="—" aria-label="Quantity in size ${esc(s)}"></label>`;
      }).join("");
      $("#sizeNote").textContent = p && !tracked && stockOf(p.id) > 0 && list.length ? `Right now ${stockOf(p.id)} are in stock without sizes. Enter the count for each size you have.` : "";
    };
    paintSizes();
    form.elements.type.addEventListener("change", paintSizes);

    // extra gallery photos: upload (compressed) or pick from the library, reorder, remove
    const gallery = [...(p?.images || [])];
    const paintGallery = () => {
      $("#galEdit").innerHTML = gallery.map((src, i) => `<div class="gallery-edit__item" style="--r-i:${i}"><img src="${esc(src)}" alt="">
          <div class="gallery-edit__tools">${i ? `<button type="button" data-g="left" data-i="${i}" aria-label="Move earlier">${icon("left")}</button>` : ""}<button type="button" data-g="del" data-i="${i}" aria-label="Remove">${icon("x")}</button></div></div>`).join("")
        + (gallery.length < 5 ? `<label class="gallery-edit__add">${icon("upload")}<span>Upload</span><input type="file" accept="image/*" multiple hidden id="galFiles"></label><button type="button" class="gallery-edit__add" id="galLibBtn">${icon("image")}<span>Library</span></button>` : "");
      $("#galFiles")?.addEventListener("change", async (e) => {
        for (const f of [...e.target.files].slice(0, 5 - gallery.length)) { try { gallery.push(await compressImage(f)); } catch (err) { toast(err.message, "error"); } }
        paintGallery();
      });
      $("#galLibBtn")?.addEventListener("click", () => ($("#lib2").hidden = !$("#lib2").hidden));
    };
    paintGallery();
    $("#galEdit").addEventListener("click", (e) => {
      const b = e.target.closest("[data-g]"); if (!b) return;
      const i = +b.dataset.i;
      if (b.dataset.g === "del") gallery.splice(i, 1);
      if (b.dataset.g === "left") [gallery[i - 1], gallery[i]] = [gallery[i], gallery[i - 1]];
      paintGallery();
    });
    $("#lib2").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || gallery.length >= 5) return;
      gallery.push(b.dataset.src); paintGallery();
      if (gallery.length >= 5) $("#lib2").hidden = true;
    });

    $("#pSave").onclick = () => {
      clearErrs(form);
      const f = form.elements;
      const name = f.name.value.trim(), price = Math.round(+f.price.value), mrp = Math.round(+f.mrp.value || price), stock = Math.max(0, Math.round(+f.stock.value || 0));
      let bad = false;
      if (name.length < 3) { fieldErr(form, "name", "Give the product a name"); bad = true; }
      if (!(price > 0)) { fieldErr(form, "price", "Enter a price"); bad = true; }
      if (mrp < price) { fieldErr(form, "mrp", "MRP can't be lower than the price"); bad = true; }
      const t = f.type.value;
      const sizeQty = $$("#sizeGrid input", form).map((i) => [i.dataset.size, i.value.trim() === "" ? 0 : Math.max(0, Math.round(+i.value || 0))]);
      if (t !== "one" && !$$("#sizeGrid input", form).some((i) => i.value.trim() !== "")) {
        $("#sizeStock").classList.add("has-error");
        $("#sizeStock").insertAdjacentHTML("beforeend", `<small class="err">Enter how many you have for at least one size (0 is fine)</small>`);
        bad = true;
      }
      if (bad) { $(".has-error input, .has-error select", form)?.focus(); return; }
      const sport = f.sport.value;
      const art = t === "one" ? ((cats.find((c) => c.slug === sport) || {}).art || "ball") : t;
      const data = { name, sport, art, price, mrp, tag: f.tag.value.trim(), description: f.description.value.trim(), lists: $$('input[name="lists"]:checked', form).map((x) => x.value), status: f.active.checked ? "active" : "hidden", img: f.img.value, images: gallery };
      if (t === "jersey") { data.sleeve = f.sleeve.value; data.neck = f.neck.value; }
      else if (p) { delete p.sleeve; delete p.neck; }
      if (p) { Object.assign(p, data); JBData.log(db, `Edited product “${name}”`); }
      else {
        const np = { id: JBData.uid("p"), color: "#2f7cc8", ...data };
        draft().products.unshift(np); newId = np.id;
        JBData.log(db, `Added product “${name}”`);
      }
      const pid = p ? p.id : newId;
      Object.keys(db.stock).filter((k) => k.startsWith(`${pid}::`)).forEach((k) => delete db.stock[k]); // sizes are rewritten below
      if (t === "one") db.stock[pid] = stock;
      else { sizeQty.forEach(([s, n]) => (db.stock[sizeKey(pid, s)] = n)); syncTotal(pid); }
      if (commit(p ? "Product updated in draft" : "Product added to draft", previewAction)) { closeDrawer(); rerender(); }
    };
  }

  /* ---------- Category form ---------- */
  function openCategoryForm(slug) {
    const c = slug ? draft().categories.find((x) => x.slug === slug) : null;
    openDrawer({
      title: c ? `Edit ${c.name}` : "Add category",
      body: `<form id="cForm" class="form-section" novalidate style="border:0">
        ${imagePicker(c?.img || "")}
        <label class="field"><span>Name</span><input name="name" value="${esc(c?.name || "")}" placeholder="e.g. Tennis" maxlength="30"></label>
        <label class="field"><span>Web address <em>#/sport/…</em></span><input name="slug" value="${esc(c?.slug || "")}" ${c ? "disabled" : ""} placeholder="tennis"></label>
        <label class="field"><span>Short description</span><textarea name="blurb" rows="2" maxlength="140">${esc(c?.blurb || "")}</textarea></label>
        <label class="field"><span>Fallback drawing</span><select name="art">${ARTS.map((a) => `<option ${c?.art === a ? "selected" : ""}>${a}</option>`).join("")}</select></label>
      </form>`,
      foot: `<button class="btn btn--ghost" data-act="close-drawer">Cancel</button><button class="btn btn--primary" id="cSave">${icon("check")}${c ? "Save" : "Add category"}</button>`,
    });
    const form = $("#cForm");
    mountPicker(form);
    if (!c) form.elements.name.addEventListener("input", (e) => { if (!form.elements.slug.dataset.touched) form.elements.slug.value = slugify(e.target.value); });
    form.elements.slug?.addEventListener("input", (e) => (e.target.dataset.touched = "1"));
    $("#cSave").onclick = () => {
      clearErrs(form);
      const f = form.elements, name = f.name.value.trim(), s = c ? c.slug : slugify(f.slug.value || name);
      if (name.length < 2) return fieldErr(form, "name", "Enter a name");
      if (!c && (!s || draft().categories.some((x) => x.slug === s))) return fieldErr(form, "slug", "That address is already used");
      const data = { name, blurb: f.blurb.value.trim(), art: f.art.value, img: f.img.value };
      if (c) Object.assign(c, data); else draft().categories.push({ slug: s, visible: true, ...data });
      JBData.log(db, `${c ? "Edited" : "Added"} category “${name}”`);
      if (commit(c ? "Category updated in draft" : `Category added. Its page is #/sport/${s}`, previewAction)) { closeDrawer(); rerender(); }
    };
  }

  /* ---------- Section form (product row or promo banner) ---------- */
  function openSectionForm(id) {
    const s = id ? draft().sections.find((x) => x.id === id) : null;
    const st = s ? JBData.clone(s) : { type: "products", title: "", eyebrow: "", source: "sport", sport: draft().categories[0]?.slug, list: "new", productIds: [], limit: 8, text: "", cta: "Shop now", link: "#new", style: "brand", img: "", visible: true };
    const linkOptions = [["#new", "New arrivals"], ["#drop", "Weekly price drop"], ["#trending", "Trending"], ...draft().categories.map((c) => [`#/sport/${c.slug}`, `${c.name} page`])];
    openDrawer({
      title: s ? "Edit section" : "Create section", wide: true,
      body: `<div class="split"><form id="sForm" novalidate>
        <div class="form-section"><h3>Type</h3>
          <div class="seg" id="sType"><button type="button" data-t="products" class="${st.type === "products" ? "is-on" : ""}">${icon("row")}Product row</button><button type="button" data-t="banner" class="${st.type === "banner" ? "is-on" : ""}">${icon("banner")}Promo banner</button></div>
        </div>
        <div class="form-section"><h3>Text</h3>
          <label class="field"><span>Small label <em>(optional)</em></span><input name="eyebrow" value="${esc(st.eyebrow)}" maxlength="40" placeholder="e.g. Monsoon sale"></label>
          <label class="field"><span>Title</span><input name="title" value="${esc(st.title)}" maxlength="60" placeholder="e.g. Rain-ready football gear"></label>
          <div data-for="banner"><label class="field"><span>Text</span><textarea name="text" rows="2" maxlength="180">${esc(st.text)}</textarea></label></div>
        </div>
        <div class="form-section" data-for="products"><h3>Products</h3>
          <div class="seg" id="sSource"><button type="button" data-src="sport" class="${st.source === "sport" ? "is-on" : ""}">A sport</button><button type="button" data-src="list" class="${st.source === "list" ? "is-on" : ""}">A homepage list</button><button type="button" data-src="pick" class="${st.source === "pick" ? "is-on" : ""}">Hand-pick</button></div>
          <label class="field" data-src-for="sport"><span>Sport</span><select name="sport">${draft().categories.map((c) => `<option value="${c.slug}" ${st.sport === c.slug ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
          <label class="field" data-src-for="list"><span>List</span><select name="list">${Object.entries(LIST_LABELS).map(([k, l]) => `<option value="${k}" ${st.list === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <div data-src-for="pick" class="field"><span>Choose products <em id="pickCount"></em></span><input class="input" id="pickSearch" placeholder="Filter…"><div class="picker" id="picker">${draft().products.map((p) => `<label data-name="${esc(p.name.toLowerCase())}"><input type="checkbox" value="${p.id}" ${st.productIds?.includes(p.id) ? "checked" : ""}><img src="${esc(productImg(p))}" alt="" onerror="this.style.visibility='hidden'">${esc(p.name)}</label>`).join("")}</div></div>
          <label class="field"><span>Show up to</span><select name="limit">${[4, 8, 12].map((n) => `<option ${+st.limit === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        </div>
        <div class="form-section" data-for="banner"><h3>Button & look</h3>
          <div class="form-grid"><label class="field"><span>Button text</span><input name="cta" value="${esc(st.cta)}" maxlength="24"></label>
            <label class="field"><span>Button goes to</span><select name="link">${linkOptions.map(([v, l]) => `<option value="${v}" ${st.link === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label></div>
          <div class="field"><span>Background</span><div class="swatches" id="sStyle">${[["brand", "linear-gradient(120deg,#0a2540,#12447a)"], ["orange", "linear-gradient(120deg,#ef7f2b,#c2410c)"], ["dark", "linear-gradient(120deg,#0b0f17,#1d2533)"], ["light", "#f2f5f9"]].map(([k, bg]) => `<button type="button" data-style="${k}" class="${st.style === k ? "is-on" : ""}" style="background:${bg}" aria-label="${k}"></button>`).join("")}</div></div>
          ${imagePicker(st.img)}
        </div>
      </form>
      <div class="live"><small><i></i>Live preview</small><div id="sPreview"></div></div></div>`,
      foot: `<button class="btn btn--ghost" data-act="close-drawer">Cancel</button><button class="btn btn--primary" id="sSave">${icon("check")}${s ? "Save section" : "Create section"}</button>`,
    });
    const form = $("#sForm");
    const sync = () => {
      const f = form.elements;
      Object.assign(st, { eyebrow: f.eyebrow.value, title: f.title.value, text: f.text.value, sport: f.sport.value, list: f.list.value, limit: +f.limit.value, cta: f.cta.value, link: f.link.value, img: f.img.value, productIds: $$("#picker input:checked").map((x) => x.value) });
      $$("[data-for]", form).forEach((el) => (el.hidden = el.dataset.for !== st.type));
      $$("[data-src-for]", form).forEach((el) => (el.hidden = el.dataset.srcFor !== st.source));
      $("#pickCount").textContent = st.productIds.length ? `${st.productIds.length} selected` : "";
      paint();
    };
    const paint = () => {
      const prev = $("#sPreview");
      if (st.type === "banner") {
        prev.innerHTML = `<div class="mini-banner mini-banner--${st.style}">${st.eyebrow ? `<small>${esc(st.eyebrow)}</small>` : ""}<h4>${esc(st.title || "Your headline")}</h4>${st.text ? `<p>${esc(st.text)}</p>` : ""}${st.cta ? `<span class="pill">${esc(st.cta)} →</span>` : ""}${st.img ? `<img src="${esc(st.img)}" alt="">` : ""}</div>`;
      } else {
        const items = (st.source === "pick" ? st.productIds.map(productById) : st.source === "sport" ? draft().products.filter((p) => p.sport === st.sport && p.status !== "hidden") : draft().products.filter((p) => p.lists?.includes(st.list) && p.status !== "hidden")).filter(Boolean).slice(0, Math.min(4, st.limit));
        prev.innerHTML = `<div class="mini-row">${st.eyebrow ? `<small style="font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#ef7f2b">${esc(st.eyebrow)}</small>` : ""}<h4>${esc(st.title || "Section title")}</h4>
          <div class="mini-row__grid">${items.map((p) => `<div><img src="${esc(productImg(p))}" alt="" onerror="this.remove()"></div>`).join("") || `<div style="grid-column:1/-1;aspect-ratio:auto;padding:20px;text-align:center;color:#888;font-size:12px">No products yet</div>`}</div></div>`;
      }
    };
    sync();
    form.addEventListener("input", sync);
    form.addEventListener("change", sync);
    $("#sType").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; st.type = b.dataset.t; $$("#sType button").forEach((x) => x.classList.toggle("is-on", x === b)); sync(); };
    $("#sSource").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; st.source = b.dataset.src; $$("#sSource button").forEach((x) => x.classList.toggle("is-on", x === b)); sync(); };
    $("#sStyle").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; st.style = b.dataset.style; $$("#sStyle button").forEach((x) => x.classList.toggle("is-on", x === b)); sync(); };
    $("#pickSearch").oninput = (e) => { const q = e.target.value.toLowerCase(); $$("#picker label").forEach((l) => (l.hidden = !l.dataset.name.includes(q))); };
    mountPicker(form, sync);
    $("#sSave").onclick = () => {
      clearErrs(form); sync();
      if (st.title.trim().length < 2) { fieldErr(form, "title", "Give the section a title"); form.elements.title.focus(); return; }
      if (st.type === "products" && st.source === "pick" && !st.productIds.length) return toast("Pick at least one product", "error");
      if (s) Object.assign(s, st); else draft().sections.push({ ...st, id: JBData.uid("sec") });
      JBData.log(db, `${s ? "Edited" : "Created"} section “${st.title}”`);
      if (commit(s ? "Section updated in draft" : "Section created. It appears after New Arrivals", previewAction)) { closeDrawer(); rerender(); }
    };
  }

  /* ---------- Order & customer details ---------- */
  // when each status was reached (the customer's Track order page shows these dates)
  const stamp = (o, s) => { o.history = { ...(o.history || { placed: o.date }), [s]: new Date().toISOString() }; };
  let openOrderId = "";
  // courier / AWB / tracking link typed in the order drawer save straight to the order
  document.addEventListener("change", (e) => {
    const i = e.target.closest && e.target.closest("[data-ship]"); if (!i) return;
    const o = db.orders.find((x) => x.id === openOrderId); if (!o) return;
    o[i.dataset.ship] = i.value.trim();
    if (i.dataset.ship === "awb" && o.awb && !o.courier) o.courier = "Courier";
    commit("Shipping details saved. The customer can see them");
  });
  function openOrder(id) {
    const o = db.orders.find((x) => x.id === id);
    if (!o) return;
    openOrderId = id;
    const idx = STATUSES.indexOf(o.status), pending = o.status === "pending";
    const next = !pending && o.status !== "cancelled" && idx < STATUSES.length - 1 ? STATUSES[idx + 1] : null;
    const c = o.customer;
    // UPI to our own account: the admin checks the bank/UPI app for this amount + reference, then confirms
    const PAY_LABEL = { "refund due": "Paid: refund due (cancelled by the customer)", "refund check": "Customer said paid, then cancelled: check your bank and refund", awaiting: "Not paid yet", submitted: "Customer says paid: check your bank", paid: "Paid (confirmed)", "not received": "Not received", expired: "Not paid in time", cancelled: "Cancelled" };
    const upiBox = o.payment !== "upi" ? "" : `<div class="form-section"><h3>UPI payment</h3>
        ${pending ? `<div class="paycheck${o.paymentStatus === "submitted" ? " is-due" : ""}">${o.paymentStatus === "submitted"
          ? `<b>Open your bank or UPI business app and find a payment of <span class="mono">${inr(o.total)}</span> with reference <span class="mono">${esc(o.utr)}</span>.</b><span>Only confirm when you see the money in your account. Never trust a screenshot.</span>`
          : `<b>The customer hasn't sent a payment reference yet.</b><span>The order cancels itself at ${new Date(o.holdUntil).toLocaleString("en-IN", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" })} if nothing arrives. You can still confirm it if you can see the payment.</span>`}</div>` : ""}
        <dl class="kv"><dt>Status</dt><dd>${esc(PAY_LABEL[o.paymentStatus] || o.paymentStatus || "—")}</dd><dt>Reference (UTR)</dt><dd class="mono">${esc(o.utr || "—")}</dd><dt>Paid to</dt><dd class="mono">${esc(o.upi?.id || (o.upi?.scanner ? "Shop scanner" : "—"))}</dd>${o.paidAt ? `<dt>Confirmed</dt><dd>${fmtDate(o.paidAt)} · ${fmtTime(o.paidAt)}</dd>` : ""}</dl></div>`;
    openDrawer({
      title: `Order #${o.id}`,
      body: `<div class="form-section"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px">${statusPill(o.status)}<small class="muted">${fmtDate(o.date)} · ${fmtTime(o.date)}${o.demo ? " · demo order" : ""}</small></div>
          ${o.cancelledBy === "customer" ? `<p class="muted small" style="margin:10px 0 0">Cancelled by the customer${o.cancelledAt ? ` on ${fmtDate(o.cancelledAt)} at ${fmtTime(o.cancelledAt)}` : ""}${o.cancelReason ? `: “${esc(o.cancelReason)}”` : ""}${o.paymentStatus === "refund due" ? `. <b style="color:var(--danger)">Refund ${inr(o.total)} to the customer.</b>` : o.paymentStatus === "refund check" ? `. <b style="color:var(--danger)">They said they paid: check your bank and refund it.</b>` : ""}</p>` : ""}
          ${o.status === "cancelled" || pending ? "" : `<div class="flow">${STATUSES.map((s, i) => `<span class="${i <= idx ? "is-done" : ""}">${s[0].toUpperCase() + s.slice(1)}</span>`).join("")}</div>`}</div>
        <div class="form-section"><h3>Items</h3><div class="order-items">${o.items.map((l) => { const p = productById(l.id); return `<div class="order-item">${thumb(p ? productImg(p) : "", l.name)}<div><b>${esc(l.name)}</b><small class="muted" style="display:block">${l.size ? `Size ${esc(l.size)} · ` : ""}Qty ${l.qty} × ${inr(l.price)}</small></div><b class="mono">${inr(l.price * l.qty)}</b></div>`; }).join("")}</div></div>
        <div class="form-section"><h3>Payment</h3><dl class="kv"><dt>Subtotal</dt><dd class="mono">${inr(o.subtotal)}</dd>${o.discount ? `<dt>Coupon ${esc(o.coupon)}</dt><dd class="mono" style="color:var(--ok)">−${inr(o.discount)}</dd>` : ""}<dt>Delivery${o.speed === "express" ? " (express)" : o.speed === "local" ? " (quick)" : ""}</dt><dd class="mono">${o.shipping ? inr(o.shipping) : "Free"}</dd><dt class="total">Total</dt><dd class="total mono">${inr(o.total)}</dd><dt>Method</dt><dd>${esc(o.method)}</dd></dl></div>
        <div class="form-section"><h3>Shipping &amp; tracking</h3><p class="muted small" style="margin:-4px 0 10px">The customer sees these on their Track order page.</p><div class="form-grid"><label class="field"><span>Courier</span><input data-ship="courier" list="courierList" value="${esc(o.courier || "")}" placeholder="e.g. Delhivery"></label><label class="field"><span>Tracking / AWB number</span><input data-ship="awb" value="${esc(o.awb || "")}" placeholder="e.g. 1234567890"></label><label class="field wide"><span>Tracking link <em>(optional)</em></span><input data-ship="trackUrl" type="url" value="${esc(o.trackUrl || "")}" placeholder="https://…"></label></div><datalist id="courierList"><option>Delhivery</option><option>Blue Dart</option><option>DTDC</option><option>Ekart</option><option>India Post</option><option>Xpressbees</option><option>Shadowfax</option><option>Store delivery</option></datalist></div>
        ${upiBox}
        <div class="form-section"><h3>Customer</h3><dl class="kv"><dt>Name</dt><dd>${esc(c.name)}</dd><dt>Email</dt><dd>${esc(c.email)}</dd><dt>Phone</dt><dd>${esc(c.phone || "—")}</dd><dt>Address</dt><dd>${[c.line1, c.line2, c.city, c.state, c.pin].filter(Boolean).map(esc).join(", ")}</dd></dl></div>
        ${o.geo ? `<div class="form-section"><h3>⚡ Quick home delivery</h3>
          <div class="geo-card"><div><b>${o.geo.km.toFixed(1)} km from the store</b><small class="muted">${esc(o.quickEta || "")}${o.geo.label ? ` · near ${esc(o.geo.label.split(",").slice(0, 3).join(","))}` : ""}</small></div>
          <div class="geo-card__btns"><a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${o.geo.lat},${o.geo.lng}">${icon("truck")}Directions</a><a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${o.geo.lat},${o.geo.lng}">See pin</a>${/^[6-9]\d{9}$/.test(c.phone || "") ? `<a class="btn btn--ghost btn--sm" href="tel:+91${esc(c.phone)}">Call</a>` : ""}</div></div></div>` : ""}`,
      foot: pending
        ? `<button class="btn btn--danger" data-act="upi-reject" data-id="${o.id}" style="margin-right:auto">Not received · cancel</button><button class="btn btn--primary" data-act="upi-confirm" data-id="${o.id}">${icon("check")}Payment received</button>`
        : `<button class="btn btn--ghost" data-act="invoice" data-id="${o.id}" style="margin-right:auto">${icon("download")}Invoice</button>${/^[6-9]\d{9}$/.test(o.customer.phone || "") && o.status !== "cancelled" ? `<button class="btn btn--wa" data-act="wa-bill" data-id="${o.id}">${icon("wa")}Send bill</button>` : ""}${o.status !== "cancelled" && o.status !== "delivered" ? `<button class="btn btn--danger" data-act="cancel-order" data-id="${o.id}">Cancel</button>` : `<button class="btn btn--danger" data-act="delete-order" data-id="${o.id}">${icon("trash")}Delete order</button>`}${next ? `<button class="btn btn--primary" data-act="set-status" data-id="${o.id}" data-s="${next}">${icon(next === "shipped" ? "truck" : "check")}Mark as ${next}</button>` : `<button class="btn btn--ghost" data-act="close-drawer">Close</button>`}`,
    });
  }
  function openCustomer(email) {
    const c = customers().find((x) => x.key === email || x.email === email);
    if (!c) return;
    openDrawer({
      title: c.name,
      body: `<div class="form-section"><div class="kpis" style="grid-template-columns:1fr 1fr;margin:0"><div class="card"><div class="kpi__label">Orders</div><div class="kpi__value mono">${c.orders.length}</div></div><div class="card"><div class="kpi__label">Spent</div><div class="kpi__value mono">${inr(c.spent)}</div></div></div>
        <dl class="kv" style="margin-top:14px"><dt>Email</dt><dd>${esc(c.email)}</dd><dt>Phone</dt><dd>${esc(c.phone || "—")}</dd><dt>City</dt><dd>${esc(c.city)}, ${esc(c.state)}</dd></dl></div>
        <div class="form-section"><h3>Orders</h3><div class="dlist">${c.orders.map((o) => `<div class="drow" style="padding:10px 12px;cursor:pointer" data-act="open-order" data-id="${o.id}"><div class="drow__main"><b>#${o.id}</b><small>${fmtDate(o.date)} · ${o.items.length} item(s)</small></div>${statusPill(o.status)}<b class="mono">${inr(o.total)}</b></div>`).join("")}</div></div>`,
    });
  }

  /* ---------- Rendering & navigation ---------- */
  let current = "dashboard";
  function buildNav() {
    const placed = db.orders.filter((o) => o.status === "placed").length + toCheck().length; // to pack + payments to check
    $("#sideNav").innerHTML = NAV.map(([id, label]) => !label ? `<div class="side__group">${id}</div>`
      : `<a class="nav-link${id === current ? " is-active" : ""}" href="#/${id}">${icon(id)}<span>${label}</span>${id === "orders" && placed ? `<span class="count">${placed}</span>` : id === "products" ? `<span class="count count--soft">${draft().products.length}</span>` : ""}</a>`).join("");
  }
  function show(id) {
    if (!VIEWS[id]) id = "dashboard";
    const view = $("#view");
    const paint = () => {
      current = id;
      $("#pageTitle").textContent = VIEWS[id].title;
      $("#crumb").textContent = `JB Sports · ${VIEWS[id].crumb}`;
      document.title = `${VIEWS[id].title} · JB Sports Admin`;
      refreshChrome();   // also rebuilds the nav; re-checks whether the top "unpublished changes" panel belongs on this page
      view.classList.remove("view-out", "view-in");
      view.innerHTML = VIEWS[id].render();
      [...view.children].forEach((c, i) => c.style.setProperty("--i", i));
      void view.offsetWidth;
      view.classList.add("view-in");
      VIEWS[id].mount?.(view);
      scrollTo({ top: 0 });
      $("#app").classList.remove("side-open");
    };
    if (reduce || !view.children.length) paint();
    else { view.classList.add("view-out"); setTimeout(paint, 170); }
  }
  // re-render the current page in place (after a change) without the page-enter animation
  function rerender() {
    const view = $("#view"), y = scrollY;
    view.classList.remove("view-in");
    view.style.setProperty("--anim", "none");
    view.innerHTML = VIEWS[current].render();
    $$("tbody tr, .pcard, .ccard, .drow", view).forEach((el) => (el.style.animation = "none"));
    VIEWS[current].mount?.(view);
    $$("tbody tr, .pcard, .ccard, .drow", view).forEach((el) => (el.style.animation = "none"));
    buildNav();
    scrollTo({ top: y });
  }
  addEventListener("hashchange", () => show((location.hash.match(/^#\/(\w+)/) || [])[1]));

  /* ---------- Draft vs live: publish bar ---------- */
  function diffSummary() {
    const d = draft(), l = live(), out = [];
    const cmp = (da, la, key, label, nameKey) => {
      const lm = new Map(la.map((x) => [x[key], x])), dm = new Map(da.map((x) => [x[key], x]));
      dm.forEach((v, k) => { if (!lm.has(k)) out.push(`Added ${label} “${v[nameKey]}”`); else if (JSON.stringify(v) !== JSON.stringify(lm.get(k))) out.push(`Edited ${label} “${v[nameKey]}”`); });
      lm.forEach((v, k) => { if (!dm.has(k)) out.push(`Removed ${label} “${v[nameKey]}”`); });
      if (da.length === la.length && da.every((x) => lm.has(x[key])) && da.map((x) => x[key]).join() !== la.map((x) => x[key]).join()) out.push(`Reordered ${label === "category" ? "categories" : label + "s"}`);
    };
    cmp(d.products, l.products, "id", "product", "name");
    cmp(d.categories, l.categories, "slug", "category", "name");
    cmp(d.sections, l.sections, "id", "section", "title");
    cmp(d.coupons, l.coupons, "code", "coupon", "code");
    if (JSON.stringify(d.hero) !== JSON.stringify(l.hero)) out.push("Edited hero text");
    if (d.statement !== l.statement) out.push("Edited brand statement");
    if (JSON.stringify(d.builtins) !== JSON.stringify(l.builtins)) out.push("Changed built-in sections");
    const dp = d.payments || {}, lp = l.payments || {};
    if ((dp.qrImg || "") !== (lp.qrImg || "")) out.push(dp.qrImg ? (lp.qrImg ? "Replaced payment scanner" : "Added payment scanner") : "Removed payment scanner");
    if ((dp.upiId || "") !== (lp.upiId || "") || (dp.payee || "JB Sports") !== (lp.payee || "JB Sports")) out.push("Changed UPI details");
    return out;
  }
  function refreshChrome() {
    const changes = JBData.isDirty(db) ? diffSummary() : [];
    const btn = $("#publishBtn");
    if (!btn.classList.contains("is-done")) {
      btn.disabled = !changes.length;
      btn.classList.toggle("is-dirty", !!changes.length);
      btn.innerHTML = changes.length ? `${icon("publish")}<span class="publish__label">Publish ${changes.length}</span>` : `${icon("check")}<span class="publish__label">Published</span>`;
    }
    const bar = $("#changes");
    // on the Payments page the same panel sits inside the scanner section, so don't show it twice
    const payOnly = current === "payments" && changes.length && changes.every((c) => /payment scanner|UPI details/.test(c));
    if (changes.length && !payOnly) {
      bar.hidden = false;
      // what changed goes on the title line (two named, then "+N more"), instead of a row of tags under the panel
      const what = changes.slice(0, 2).join(" · ") + (changes.length > 2 ? ` · +${changes.length - 2} more` : "");
      bar.innerHTML = `<span class="changes__icon">${icon("edit")}</span><div class="changes__text"><b title="${esc(changes.join("\n"))}">${esc(what)}</b><small>Not published yet. Customers still see the live site. Preview to check, then publish.</small></div>
        <button class="btn btn--sm btn--ghost" data-act="discard">Discard</button><button class="btn btn--sm btn--ghost" data-act="open-preview">${icon("eye")}Preview</button><button class="btn btn--sm btn--accent" data-act="publish">${icon("publish")}Publish</button>`;
    } else bar.hidden = true;
    $("#pvPublish").disabled = !changes.length;
    buildNav();
  }
  async function publish() {
    if (!JBData.isDirty(db)) return;
    const btn = $("#publishBtn");
    btn.classList.add("is-busy");
    $("#pvPublish").classList.add("is-busy");
    // only say it's live once the server has saved it
    const [ok] = await Promise.all([JBData.publish(db), new Promise((r) => setTimeout(r, reduce ? 0 : 700))]);
    btn.classList.remove("is-busy"); $("#pvPublish").classList.remove("is-busy");
    if (!ok) { refreshChrome(); toast("Publishing didn't reach the website. Check your connection and press Publish again.", "error"); return; }
    btn.classList.add("is-done"); btn.disabled = true;
    btn.innerHTML = `${icon("check")}<span class="publish__label">Live!</span>`;
    setTimeout(() => { btn.classList.remove("is-done"); refreshChrome(); }, 1800);
    refreshChrome();
    reloadPreview();
    toast("Your changes are live on the website", "ok", { label: "View site", fn: () => open("index.html", "_blank") });
    if (current === "dashboard" || current === "settings" || current === "payments") rerender();
  }
  async function discard() {
    if (!(await confirmBox("Discard unpublished changes?", "Your draft goes back to match the live website. This can't be undone.", "Discard", true))) return;
    JBData.discard(db); refreshChrome(); rerender(); reloadPreview(); toast("Changes discarded");
  }

  /* ---------- Preview window ---------- */
  const pv = $("#pv"), frame = $("#pvFrame"), wrap = $("#pvFrameWrap");
  let pvMode = "draft";
  const pvSrc = () => `index.html${pvMode === "draft" ? "?preview=draft" : "?preview=live"}`;
  function openPreview() {
    pv.hidden = false;
    document.body.style.overflow = "hidden";
    $("#pvOpen").href = pvSrc();
    reloadPreview(true);
  }
  function reloadPreview(fresh) {
    if (pv.hidden) return;
    let hash = "";
    try { hash = fresh ? "" : frame.contentWindow.location.hash; } catch {}
    wrap.classList.remove("is-ready");
    frame.src = `${pvSrc()}&t=${Date.now()}${hash}`;
  }
  const schedulePreview = debounce(() => reloadPreview(false), 600);
  frame.addEventListener("load", () => wrap.classList.add("is-ready"));
  $("#pvClose").onclick = () => { pv.hidden = true; document.body.style.overflow = ""; frame.src = "about:blank"; };
  $("#pvReload").onclick = () => reloadPreview(false);
  $("#pvPublish").onclick = publish;
  $("#pvMode").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; pvMode = b.dataset.mode; $$("#pvMode button").forEach((x) => x.classList.toggle("is-on", x === b)); $("#pvOpen").href = pvSrc(); reloadPreview(true); };
  $("#pvDevice").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $$("#pvDevice button").forEach((x) => x.classList.toggle("is-on", x === b));
    wrap.dataset.device = b.dataset.device;
    wrap.style.height = b.dataset.device === "desktop" ? "100%" : b.dataset.device === "tablet" ? "min(1112px, 100%)" : "min(844px, 100%)";
  };

  /* ---------- Command palette ---------- */
  const palette = $("#palette"), pIn = $("#paletteInput"), pList = $("#paletteList");
  let pItems = [], pSel = 0;
  function paletteItems(q) {
    q = q.trim().toLowerCase();
    const items = [];
    const add = (group, label, ic, fn, hint = "") => items.push({ group, label, ic, fn, hint });
    NAV.filter(([, l]) => l).forEach(([id, l]) => add("Go to", l, id, () => (location.hash = `#/${id}`)));
    add("Actions", "Add product", "plus", () => openProductForm());
    add("Actions", "Create homepage section", "sections", () => { location.hash = "#/sections"; setTimeout(() => openSectionForm(), 250); });
    add("Actions", "Add sport category", "categories", () => openCategoryForm());
    add("Actions", "Preview website", "eye", openPreview);
    if (JBData.isDirty(db)) add("Actions", "Publish changes", "publish", publish);
    add("Actions", `Switch to ${html.dataset.theme === "dark" ? "light" : "dark"} mode`, "moon", () => setTheme(html.dataset.theme === "dark" ? "light" : "dark"));
    add("Actions", "Open the live website", "globe", () => open("index.html", "_blank"));
    let list = q ? items.filter((i) => i.label.toLowerCase().includes(q)) : items;
    if (q.length > 1) {
      draft().products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6).forEach((p) => list.push({ group: "Products", label: p.name, ic: "products", hint: inr(p.price), fn: () => openProductForm(p.id) }));
      db.orders.filter((o) => o.id.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q)).slice(0, 6).forEach((o) => list.push({ group: "Orders", label: `#${o.id} · ${o.customer.name}`, ic: "orders", hint: inr(o.total), fn: () => openOrder(o.id) }));
    }
    return list;
  }
  function paintPalette() {
    pItems = paletteItems(pIn.value);
    pSel = Math.min(pSel, Math.max(0, pItems.length - 1));
    let g = "";
    pList.innerHTML = pItems.map((it, i) => `${it.group !== g ? `<div class="palette__group">${(g = it.group)}</div>` : ""}<button class="palette__item${i === pSel ? " is-on" : ""}" data-i="${i}" role="option">${icon(it.ic)}<span>${esc(it.label)}</span>${it.hint ? `<small>${esc(it.hint)}</small>` : ""}</button>`).join("") || `<div class="empty"><b>No results</b></div>`;
    pList.querySelector(".is-on")?.scrollIntoView({ block: "nearest" });
  }
  function openPalette() { palette.hidden = false; pIn.value = ""; pSel = 0; paintPalette(); setTimeout(() => pIn.focus(), 30); }
  const closePalette = () => (palette.hidden = true);
  const runPalette = (i) => { const it = pItems[i]; if (!it) return; closePalette(); it.fn(); };
  pIn.addEventListener("input", () => { pSel = 0; paintPalette(); });
  pIn.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); pSel = Math.min(pItems.length - 1, pSel + 1); paintPalette(); }
    if (e.key === "ArrowUp") { e.preventDefault(); pSel = Math.max(0, pSel - 1); paintPalette(); }
    if (e.key === "Enter") runPalette(pSel);
  });
  pList.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) runPalette(+b.dataset.i); });
  palette.addEventListener("click", (e) => { if (e.target === palette) closePalette(); });
  $("#searchBtn").onclick = openPalette;

  /* ---------- Theme ---------- */
  function setTheme(t) {
    const apply = () => { html.dataset.theme = t; try { localStorage.setItem("jb-admin-theme", t); } catch {} $(".side__themeLabel").textContent = t === "dark" ? "Dark mode" : "Light mode"; if (current === "settings") rerender(); };
    if (document.startViewTransition && !reduce) document.startViewTransition(apply); else apply();
  }
  $("#themeToggle").onclick = () => setTheme(html.dataset.theme === "dark" ? "light" : "dark");
  $(".side__themeLabel").textContent = html.dataset.theme === "dark" ? "Dark mode" : "Light mode";

  /* ---------- Bell ---------- */
  $("#bellBtn").onclick = (e) => {
    e.stopPropagation();
    const panel = $("#bellPanel");
    panel.hidden = !panel.hidden;
    $("#bellDot").hidden = true;
    if (!panel.hidden) panel.innerHTML = `<h4>Notifications</h4>${db.activity.slice(0, 12).map((a) => `<div class="bell__item">${icon(a.type === "order" ? "cart" : a.type === "publish" ? "publish" : "info")}<div>${esc(a.msg)}<small>${timeAgo(a.t)}</small></div></div>`).join("")}`;
  };
  document.addEventListener("click", (e) => { if (!e.target.closest("#bellPanel, #bellBtn")) $("#bellPanel").hidden = true; });

  /* ---------- One click handler for every data-act button ---------- */
  document.addEventListener("click", async (e) => {
    const go = e.target.closest("[data-go]");
    if (go) { location.hash = `#/${go.dataset.go}`; return; }
    if (e.target.closest(".no-open")) return; // e.g. selection checkboxes inside clickable rows
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const { act, id, slug, code } = t.dataset;
    const d = draft();
    switch (act) {
      case "close-drawer": closeDrawer(); break;
      case "open-preview": openPreview(); break;
      case "publish": publish(); break;
      case "discard": discard(); break;
      case "new-product": openProductForm(); break;
      case "edit-product": openProductForm(id); break;
      case "dup-product": {
        const p = d.products.find((x) => x.id === id), np = { ...JBData.clone(p), id: JBData.uid("p"), name: `${p.name} (copy)` };
        d.products.splice(d.products.indexOf(p) + 1, 0, np); db.stock[np.id] = stockOf(p.id);
        commit(`Duplicated “${esc(p.name)}”`, { label: "Edit", fn: () => openProductForm(np.id) }) && rerender(); break;
      }
      case "del-product": {
        const i = d.products.findIndex((x) => x.id === id), p = d.products[i];
        if (!(await confirmBox(`Delete “${p.name}”?`, "It's removed from your draft. It stays on the live website until you publish.", "Delete", true))) return;
        d.products.splice(i, 1); JBData.log(db, `Deleted product “${p.name}”`);
        commit(`Deleted “${esc(p.name)}”`, { label: "Undo", fn: () => { d.products.splice(i, 0, p); commit("Restored"); rerender(); } }) && rerender(); break;
      }
      case "toggle-product": {
        const p = d.products.find((x) => x.id === id);
        p.status = p.status === "hidden" ? "active" : "hidden";
        t.setAttribute("aria-checked", p.status !== "hidden");
        commit(p.status === "hidden" ? "Hidden in draft" : "Visible in draft", previewAction); break;
      }
      case "stock": {
        db.stock[id] = Math.max(0, stockOf(id) + +t.dataset.d);
        commit();
        $$(`[data-stock="${id}"]`).forEach((s) => {
          const n = db.stock[id], num = s.querySelector("span");
          num.textContent = n; num.classList.remove("bump"); void num.offsetWidth; num.classList.add("bump");
          s.classList.toggle("is-low", n > 0 && n <= 5); s.classList.toggle("is-out", n <= 0);
        });
        break;
      }
      case "new-category": openCategoryForm(); break;
      case "edit-category": openCategoryForm(slug); break;
      case "toggle-category": { const c = d.categories.find((x) => x.slug === slug); c.visible = c.visible === false; commit(c.visible ? `${esc(c.name)} shown in draft` : `${esc(c.name)} hidden in draft`, previewAction) && rerender(); break; }
      case "move-category": {
        const i = d.categories.findIndex((x) => x.slug === slug), j = i + +t.dataset.d;
        if (j < 0 || j >= d.categories.length) return;
        [d.categories[i], d.categories[j]] = [d.categories[j], d.categories[i]];
        commit("Category order saved to draft") && rerender(); break;
      }
      case "del-category": {
        const c = d.categories.find((x) => x.slug === slug), n = d.products.filter((p) => p.sport === slug).length;
        if (n) return toast(`Move or delete its ${n} product${n === 1 ? "" : "s"} first`, "error");
        if (!(await confirmBox(`Delete ${c.name}?`, "The category and its page are removed from your draft.", "Delete", true))) return;
        d.categories = d.categories.filter((x) => x.slug !== slug); commit(`Deleted ${esc(c.name)}`) && rerender(); break;
      }
      case "new-section": openSectionForm(); break;
      case "edit-section": openSectionForm(id); break;
      case "toggle-section": { const s = d.sections.find((x) => x.id === id); s.visible = s.visible === false; commit(s.visible ? "Section shown in draft" : "Section hidden in draft", previewAction) && rerender(); break; }
      case "move-section": moveSection(id, d.sections.findIndex((x) => x.id === id) + +t.dataset.d); break;
      case "del-section": {
        const i = d.sections.findIndex((x) => x.id === id), s = d.sections[i];
        if (!(await confirmBox(`Delete “${s.title}”?`, "The section is removed from your draft.", "Delete", true))) return;
        d.sections.splice(i, 1);
        commit("Section deleted", { label: "Undo", fn: () => { d.sections.splice(i, 0, s); commit("Restored"); rerender(); } }) && rerender(); break;
      }
      case "toggle-builtin": { const k = t.dataset.key; d.builtins[k] = d.builtins[k] === false; t.setAttribute("aria-checked", d.builtins[k]); t.closest(".layout__row")?.classList.toggle("is-off", !d.builtins[k]); commit(); break; }
      case "move-block": moveBlock(t.dataset.key, +t.dataset.d); break;
      case "edit-block": pendingJump = t.dataset.jump; if (current === "content") { e.preventDefault(); rerender(); } break;   // the link opens Page content; its mount scrolls to the block
      case "edit-custom": document.getElementById("secList")?.scrollIntoView({ behavior: "smooth", block: "center" }); break;
      case "set-skin": {
        d.theme = { ...(d.theme || {}), skin: t.dataset.key };
        $$("[data-act='set-skin']").forEach((b) => b.classList.toggle("is-on", b === t));
        $("#snowRow") && ($("#snowRow").hidden = t.dataset.key !== "xmas");
        commit(`${SKINS.find(([k]) => k === t.dataset.key)[1]} skin saved to draft. Publish to show it to everyone`, previewAction); break;
      }
      case "toggle-snow": { d.theme = { skin: "normal", ...(d.theme || {}) }; d.theme.snow = d.theme.snow === false; t.setAttribute("aria-checked", d.theme.snow); commit(d.theme.snow ? "Snowfall on (draft)" : "Snowfall off (draft)"); break; }
      case "reset-skin": d.theme = { skin: "normal", snow: true }; commit("Theme reset to Classic JB in draft", previewAction) && rerender(); break;
      case "new-scheme": openSchemeForm(); break;
      case "store-sale": openStoreSale(); break;
      case "wa-bill": { const o = db.orders.find((x) => x.id === id); if (o) sendBill(o); break; }
      case "send-wa": sendScheme(t.dataset.c, t.dataset.r); break;
      case "send-next": { const c = db.campaigns.find((x) => x.id === t.dataset.c), r = c && c.recipients.find((x) => !x.sentAt && new Date(x.dueAt) <= new Date()); r ? sendScheme(c.id, r.key) : toast("Nobody is due yet", "info"); break; }
      case "del-scheme": {
        if (!(await confirmBox("Delete this scheme?", "Its schedule and send history are removed. Messages already sent stay with your customers.", "Delete", true))) return;
        db.campaigns = db.campaigns.filter((x) => x.id !== t.dataset.c); commit("Scheme deleted") && rerender(); break;
      }
      case "toggle-coupon": { const c = d.coupons.find((x) => x.code === code); c.active = !c.active; t.setAttribute("aria-checked", c.active); commit(`${c.code} ${c.active ? "activated" : "paused"} in draft`); break; }
      case "del-coupon": d.coupons = d.coupons.filter((x) => x.code !== code); commit(`Deleted ${code}`) && rerender(); break;
      case "open-order": openOrder(id); break;
      case "orders-filter": ui.orders.status = t.dataset.s; if (current === "orders") rerender(); else location.hash = "#/orders"; break;
      case "invoice": printInvoice(id); break;
      case "delete-order": {
        const o = db.orders.find((x) => x.id === id);
        if (!o) return;
        const sure = await confirmBox(`Delete order #${o.id}?`, `The order from <b>${esc(o.customer?.name || "this customer")}</b> (${inr(o.total)}) is removed for good: from Orders, from sales figures and from the customer's “My orders”. Stock doesn't change. This can't be undone.`, "Delete order", true);
        if (!sure) return;
        try { await JBData.adminDeleteOrder(id); }
        catch (err) { toast(esc(err.message), "error"); return; }
        db = JBData.load(); // fresh copy from the server
        closeDrawer(); refreshChrome(); rerender();
        toast(`Order #${id} deleted`);
        break;
      }
      case "upi-confirm":
      case "upi-reject": {
        const o = db.orders.find((x) => x.id === id), ok = act === "upi-confirm";
        const sure = ok
          ? await confirmBox(`Confirm payment for #${o.id}?`, `Only if your bank or UPI app shows <b>${inr(o.total)}</b>${o.utr ? ` with reference <b>${esc(o.utr)}</b>` : ""}. The order then moves to packing.`, "Payment received")
          : await confirmBox(`Payment not received for #${o.id}?`, "The order is cancelled and its items go back into stock. The customer sees that the payment wasn't found.", "Cancel order", true);
        if (!sure) return;
        try { await JBData.adminPayment(id, ok ? "confirm" : "reject"); }
        catch (err) { toast(esc(err.message), "error"); return; }
        db = JBData.load(); // fresh copy from the server
        refreshChrome(); rerender(); openOrder(id);
        toast(ok ? `Payment confirmed. #${id} is ready to pack` : `#${id} cancelled, stock returned`);
        break;
      }
      case "bulk-status": {
        const ids = [...ui.orders.sel], to = t.dataset.s;
        let n = 0;
        ids.forEach((oid) => { const o = db.orders.find((x) => x.id === oid); if (o && isSale(o) && STATUSES.indexOf(to) > STATUSES.indexOf(o.status)) { o.status = to; stamp(o, to); n++; } });
        JBData.log(db, `${n} orders marked as ${to}`);
        ui.orders.sel.clear();
        commit(n ? `${n} order${n === 1 ? "" : "s"} marked as ${to}` : "Nothing to update. Those orders are already further along") && rerender();
        break;
      }
      case "restock-low": {
        const ids = draft().products.filter((p) => stockOf(p.id) <= 5 && !tracksSizes(p.id)).map((p) => p.id); // products counted per size are restocked size by size
        ids.forEach((pid) => (db.stock[pid] = stockOf(pid) + 20));
        JBData.log(db, `Restocked ${ids.length} products (+20 each)`);
        commit(`Restocked ${ids.length} product${ids.length === 1 ? "" : "s"}, +20 each`) && rerender();
        break;
      }
      case "edit-goal": {
        const v = await promptBox("Monthly sales target", "Target for this month (₹)", db.settings?.monthlyGoal || 250000);
        if (v > 0) { db.settings = { ...(db.settings || {}), monthlyGoal: Math.round(v) }; commit(`Monthly target set to ${inr(v)}`) && rerender(); }
        break;
      }
      case "export-products": {
        const rows = [["ID", "Name", "Sport", "Price", "MRP", "Stock", "Status", "Shown in"], ...draft().products.map((p) => [p.id, p.name, catName(p.sport), p.price, p.mrp, stockOf(p.id), p.status || "active", (p.lists || []).map((l) => LIST_LABELS[l]).filter(Boolean).join("; ")])];
        download(`jb-products-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
        toast("Products exported"); break;
      }
      case "open-customer": openCustomer(t.dataset.email); break;
      case "set-status": {
        const o = db.orders.find((x) => x.id === id);
        o.status = t.dataset.s; stamp(o, o.status); JBData.log(db, `Order #${o.id} marked as ${o.status}`);
        commit(`Order #${o.id} is now ${o.status}`); openOrder(id); if (current === "orders" || current === "dashboard") rerender(); break;
      }
      case "cancel-order": {
        const o = db.orders.find((x) => x.id === id);
        if (!(await confirmBox(`Cancel order #${o.id}?`, "Its items go back into stock.", "Cancel order", true))) return;
        o.status = "cancelled"; stamp(o, "cancelled");
        o.items.forEach((l) => { const k = sizeKey(l.id, l.size || ""); if (l.size && k in db.stock) { db.stock[k] += l.qty; syncTotal(l.id); } else if (l.id in db.stock) db.stock[l.id] += l.qty; });
        JBData.log(db, `Order #${o.id} cancelled`); commit(`Order #${o.id} cancelled`); closeDrawer(); rerender(); break;
      }
      case "export-csv": {
        const rows = [["Order", "Date", "Customer", "Email", "City", "Items", "Total", "Payment", "Paid / COD", "Status"],
          ...db.orders.map((o) => [o.id, new Date(o.date).toISOString().slice(0, 10), o.customer.name, o.customer.email, o.customer.city, o.items.map((l) => `${l.qty}x ${l.name}`).join("; "), o.total, o.method, payType(o) === "cod" ? "Cash on delivery" : "Paid online", o.status])];
        download(`jb-orders-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
        toast("Orders exported"); break;
      }
      case "clear-demo": {
        if (!(await confirmBox("Clear demo orders?", "Sample orders are removed. Real orders from the website stay.", "Clear", true))) return;
        db.orders = db.orders.filter((o) => !o.demo);
        if (db.analytics) db.analytics.demo = { days: {}, products: {} };
        JBData.log(db, "Cleared demo orders and demo traffic"); commit("Demo data cleared") && rerender(); break;
      }
      case "reset-store": {
        if (!(await confirmBox("Reset the whole store?", "Products, sections, orders and settings go back to the starter data.", "Reset", true))) return;
        db = JBData.reset(); refreshChrome(); show("dashboard"); toast("Store reset to starter data"); break;
      }
      case "export-json": download(`jb-sports-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(db, null, 2), "application/json"); toast("Backup downloaded"); break;
    }
  });
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------- Keyboard ---------- */
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); palette.hidden ? openPalette() : closePalette(); }
    if (e.key === "Escape") {
      if (!palette.hidden) closePalette();
      else if (!$("#modal").hidden) $("#modal").click();
      else if (drawer.classList.contains("is-open")) closeDrawer();
      else if (!pv.hidden) $("#pvClose").click();
    }
  });
  $("#menuBtn").onclick = () => $("#app").classList.toggle("side-open");
  $("#sideScrim").onclick = () => $("#app").classList.remove("side-open");
  $("#previewBtn").onclick = openPreview;
  $("#publishBtn").onclick = publish;

  /* ---------- Live updates from the website (another tab) ---------- */
  addEventListener("storage", (e) => {
    if (e.key !== JBData.KEY) return;
    const before = new Set(db.orders.map((o) => o.id)), checkedBefore = new Set(toCheck().map((o) => o.id));
    db = JBData.load();
    const fresh = db.orders.filter((o) => !before.has(o.id));
    const view = (o) => ({ label: "View", fn: () => { location.hash = "#/orders"; setTimeout(() => openOrder(o.id), 250); } });
    fresh.forEach((o) => toast(`New order <b>#${o.id}</b> — ${inr(o.total)} from ${esc(o.customer.name)}${o.status === "pending" ? " (awaiting UPI payment)" : ""}`, "order", view(o)));
    const paid = toCheck().filter((o) => !checkedBefore.has(o.id));
    paid.forEach((o) => toast(`UPI payment to check: <b>#${o.id}</b>, ${inr(o.total)}, ref ${esc(o.utr)}`, "order", view(o)));
    if (fresh.length || paid.length) $("#bellDot").hidden = false;
    refreshChrome();
    // visitor events arrive constantly — only redraw the page when orders actually changed
    if ((fresh.length || paid.length) && !drawer.classList.contains("is-open") && ["dashboard", "orders", "customers", "products"].includes(current)) rerender();
  });

  /* ---------- Motion details ---------- */
  // cards light up where the cursor is
  document.addEventListener("pointermove", (e) => {
    const c = e.target.closest?.(".spot");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`);
    c.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });
  setInterval(() => $$("[data-clock]").forEach((el) => (el.textContent = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }))), 15000);
  document.addEventListener("click", (e) => { if (!e.target.closest(".pop-wrap")) $$(".pop").forEach((p) => (p.hidden = true)); });

  addEventListener("resize", debounce(() => { if (current === "dashboard" && !drawer.classList.contains("is-open")) rerender(); }, 300));

  /* ---------- Start ---------- */
  function enterApp() {
    $("#app").hidden = false;
    $("#app").classList.add("is-entering");
    setTimeout(() => $("#app").classList.remove("is-entering"), 1200);
    refreshChrome();
    show((location.hash.match(/^#\/(\w+)/) || [])[1] || "dashboard");
  }
  $("#signOut").onclick = () => JBData.logout();
  addEventListener("jb:sync-error", (e) => toast(`Couldn't save to the server: ${esc(e.detail || "")} Your next change will retry.`, "error"));
  setTimeout(() => { $("#boot").classList.add("is-gone"); enterApp(); }, reduce ? 0 : 600);
})();
