/* JB Sports — the browser's link to the store server.
   Keeps the same JBData interface the website and admin always used, but the data now lives on the server:
   - the server puts the starting data into the page (window.JB_BOOT), so load() still works instantly
   - the website only ever receives published content and stock; never orders, customers or coupon codes
   - checkout, coupons and "my orders" go through the server, which checks prices, stock and coupons itself
   - the admin panel (signed in) saves its changes to the server; new website orders arrive by polling */
(() => {
  const KEY = "jb-db-v1"; // name of the "data changed" event the pages already listen for
  const MY = "jb-my-orders"; // { id, token } for orders placed in this browser
  const S = window.JBSeed;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = (p = "id") => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const boot = window.JB_BOOT || null;
  const isAdmin = !!boot?.admin;

  const fill = (d) => {
    d = d || {};
    d.content = d.content || {};
    d.content.live = d.content.live || clone(S.CONTENT);
    d.content.draft = d.content.draft || d.content.live;
    return { stock: {}, orders: [], activity: [], campaigns: [], settings: {}, analytics: { days: {}, products: {}, demo: { days: {}, products: {} } }, ...d };
  };
  let latest = boot ? fill(boot.db) : null;
  let incomingRev = boot?.incomingRev || 0;
  let lastBytes = 0;

  const changed = () => dispatchEvent(new StorageEvent("storage", { key: KEY }));
  async function api(path, { method = "GET", body } = {}) {
    const res = await fetch(path, {
      method, credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const err = new Error(data?.error || `Something went wrong (${res.status}). Please try again.`);
      err.status = res.status; err.data = data;
      throw err;
    }
    return data;
  }

  /* ---------- Admin: load / save ---------- */
  // "base" is the admin's last confirmed view of stock and order IDs, so the server can apply only the admin's
  // own changes (a +5 restock, a cancelled order) on top of anything the website did meanwhile.
  let base = null, failedBase = null;
  const viewOf = (db) => ({ stock: { ...db.stock }, orderIds: db.orders.map((o) => o.id) });
  function load() {
    if (!latest) return null;
    if (!isAdmin) return latest; // the website shares one object so stock updates show everywhere
    const db = clone(latest);
    base = viewOf(db); failedBase = null;
    return db;
  }
  let queue = Promise.resolve();
  function save(db) {
    if (!isAdmin) return false;
    let json;
    try { json = JSON.stringify(db); } catch { return false; }
    lastBytes = json.length;
    const myBase = base; // each save is measured against the state the previous save left behind
    base = viewOf(db);
    queue = queue.then(async () => {
      const useBase = failedBase || myBase; // a failed save's changes ride along with the next one
      try {
        const r = await api("/api/admin/db", { method: "PUT", body: `{"db":${json},"base":${JSON.stringify(useBase)}}` });
        failedBase = null;
        if (r.incomingRev !== incomingRev) await refresh(); // orders arrived while the admin was editing
      } catch (err) {
        if (err.status === 401) { location.reload(); return; }
        failedBase = useBase;
        dispatchEvent(new CustomEvent("jb:sync-error", { detail: err.message }));
      }
    });
    return true;
  }
  async function refresh() {
    const r = await api("/api/admin/db");
    latest = fill(r.db); incomingRev = r.incomingRev;
    changed(); // the admin reloads its data and toasts the new orders
  }
  if (isAdmin) {
    setInterval(async () => {
      if (document.hidden) return;
      try { const r = await api("/api/admin/ping"); if (r.incomingRev !== incomingRev) await queue.then(refresh); }
      catch (err) { if (err.status === 401) location.reload(); }
    }, 10000);
  }

  const log = (db, msg, type = "info") => {
    db.activity.unshift({ t: new Date().toISOString(), type, msg });
    db.activity = db.activity.slice(0, 60);
  };

  /* ---------- Website: traffic, coupons, orders ---------- */
  function track(type, productId) {
    if (isAdmin) return;
    try {
      const body = JSON.stringify({ type, productId });
      if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) api("/api/track", { method: "POST", body }).catch(() => {});
    } catch {}
  }
  const checkCoupon = (code) => api("/api/coupons/check", { method: "POST", body: { code } });

  /* ---------- Customer sign-in (code by email; the session is an HttpOnly cookie the page can't read) ---------- */
  let user = boot?.user || null;
  const userChanged = () => dispatchEvent(new CustomEvent("jb:user", { detail: user }));
  const auth = {
    requestCode: (email) => api("/api/auth/request-code", { method: "POST", body: { email } }),
    async verify(email, code) {
      const r = await api("/api/auth/verify", { method: "POST", body: { email, code } });
      user = r.user; userChanged();
      refreshMine(); // their orders from any device
      return r;
    },
    async logout() {
      try { await api("/api/auth/logout", { method: "POST", body: {} }); } catch {}
      user = null; mine = []; userChanged();
      refreshMine(); // back to the orders this browser placed as a guest
    },
    // shows the change straight away, then confirms it with the server
    async updateProfile(fields) {
      const before = user;
      user = { ...user, ...fields };
      try { user = (await api("/api/account", { method: "PATCH", body: fields })).user; return user; }
      catch (err) { user = err.status === 401 ? null : before; userChanged(); throw err; }
    },
    async deleteAccount() {
      await api("/api/account", { method: "DELETE", body: {} });
      user = null; mine = []; userChanged();
    },
  };

  const myTokens = () => { try { return JSON.parse(localStorage.getItem(MY)) || []; } catch { return []; } };
  let mine = [];
  async function placeOrder(payload) {
    let r;
    try { r = await api("/api/orders", { method: "POST", body: payload }); }
    catch (err) { // e.g. sold out meanwhile: show the real stock on the cards
      if (latest && err.data?.stock) Object.entries(err.data.stock).forEach(([id, n]) => { if (n != null) latest.stock[id] = n; });
      throw err;
    }
    try { localStorage.setItem(MY, JSON.stringify([{ id: r.order.id, token: r.token }, ...myTokens()].slice(0, 50))); } catch {}
    mine = [r.order, ...mine.filter((o) => o.id !== r.order.id)];
    if (latest && r.stock) Object.entries(r.stock).forEach(([id, n]) => { if (n != null) latest.stock[id] = n; });
    return r;
  }
  // UPI: the QR again (paying later from My orders), and sending the payment reference number
  const payInfo = (id) => api("/api/orders/pay-info", { method: "POST", body: { id, token: myTokens().find((t) => t.id === id)?.token } });
  async function submitUtr(id, token, utr) {
    const r = await api("/api/orders/utr", { method: "POST", body: { id, token: token || myTokens().find((t) => t.id === id)?.token, utr } });
    refreshMine();
    return r;
  }
  // Track order: one order by its number + the phone or email used at checkout (checked by the server)
  const trackOrder = async (id, who) => (await api("/api/orders/track", { method: "POST", body: { id, who } })).order;
  // the customer cancels their own order (before it ships); stock on the cards and "My orders" update straight away
  async function cancelOrder(id, reason = "") {
    const t = myTokens().find((x) => x.id === id);
    const r = await api("/api/orders/cancel", { method: "POST", body: { id, token: t?.token, reason } });
    mine = mine.map((o) => (o.id === id ? r.order : o));
    if (latest && r.stock) Object.entries(r.stock).forEach(([k, n]) => { if (n != null) latest.stock[k] = n; });
    changed();
    return r.order;
  }
  async function refreshMine() {
    const tokens = myTokens();
    if (!tokens.length && !user) return;
    try { mine = (await api("/api/orders/mine", { method: "POST", body: { tokens } })).orders; changed(); } catch {}
  }
  if (!isAdmin) {
    refreshMine();
    // order status changes made in the admin show up on the "My orders" page
    setInterval(() => { if (!document.hidden && /^#\/account/.test(location.hash)) refreshMine(); }, 30000);
  }

  window.JBData = {
    KEY, uid, clone, load, save, log, track, placeOrder, checkCoupon, isAdmin, auth, payInfo, submitUtr, trackOrder, cancelOrder,
    // admin: a payment confirmed / rejected on the server, then the admin's copy of the store is reloaded
    async adminPayment(id, action) {
      await queue; // let earlier saves finish first
      await api(`/api/admin/orders/${encodeURIComponent(id)}/payment`, { method: "POST", body: { action } });
      const r = await api("/api/admin/db");
      latest = fill(r.db); incomingRev = r.incomingRev;
    },
    // admin: delete a past order on the server, then a fresh copy of the store
    async adminDeleteOrder(id) {
      await queue;
      await api(`/api/admin/orders/${encodeURIComponent(id)}`, { method: "DELETE" });
      const r = await api("/api/admin/db");
      latest = fill(r.db); incomingRev = r.incomingRev;
    },
    // admin: a sale made in the shop (saved as a completed order, stock taken off the website), then a fresh copy
    async adminStoreSale(sale) {
      await queue;
      const r = await api("/api/admin/store-sale", { method: "POST", body: sale });
      const d = await api("/api/admin/db");
      latest = fill(d.db); incomingRev = d.incomingRev;
      return r.order;
    },
    user: () => user,
    dayKey: S.dayKey, HOME: S.HOME,
    myOrders: () => mine,
    dataBytes: () => lastBytes || (latest ? JSON.stringify(latest).length : 0),
    content: (db, mode = "live") => db.content[mode] || db.content.live,
    isDirty: (db) => JSON.stringify(db.content.draft) !== JSON.stringify(db.content.live),
    // resolves true once the server has the published copy, false if that save failed (it retries with the next change)
    async publish(db) {
      const before = db.content.live;
      db.content.live = clone(db.content.draft); log(db, "Published changes to the live website", "publish"); save(db);
      await queue;
      if (failedBase) { db.content.live = before; return false; } // still unpublished, so Publish stays available
      return true;
    },
    // resolves true once every save so far has reached the server, false if the last one failed
    async synced() { await queue; return !failedBase; },
    // a photo is saved on the server as a file; the store keeps only the address it returns
    async uploadPhoto(dataUrl) { return (await api("/api/admin/photos", { method: "POST", body: { data: dataUrl } })).url; },
    discard(db) { db.content.draft = clone(db.content.live); log(db, "Discarded unpublished changes"); save(db); },
    reset() {
      queue.then(() => api("/api/admin/reset-store", { method: "POST", body: {} })).then(() => location.reload(), (err) => dispatchEvent(new CustomEvent("jb:sync-error", { detail: err.message })));
      return load();
    },
    async logout() { try { await api("/api/admin/logout", { method: "POST", body: {} }); } catch {} location.href = "admin.html"; },
    async login(password) { await api("/api/admin/login", { method: "POST", body: { password } }); },
  };
})();
