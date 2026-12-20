/* ---------- SVG product art (placeholder illustrations, swap for real photos) ---------- */
const ART = {
  ball: (c = "#e63a7a") => `<svg viewBox="0 0 200 200"><defs><radialGradient id="bg${c.slice(1)}" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d9d9e0"/></radialGradient></defs>
    <circle cx="100" cy="100" r="92" fill="url(#bg${c.slice(1)})"/>
    <path d="M100 62 136 88 122 130H78L64 88Z" fill="${c}"/>
    <path d="M100 8v54M136 88l50-14M122 130l30 44M78 130l-30 44M64 88 14 74" stroke="${c}" stroke-width="7" fill="none"/>
    <path d="M30 40c20 10 40 6 54-6M170 40c-20 10-40 6-54-6M40 160c16-10 34-12 46 2M160 160c-16-10-34-12-46 2" stroke="#7a2bd6" stroke-width="5" fill="none" opacity=".7"/>
    <text x="100" y="107" font-family="Poppins" font-weight="800" font-size="20" text-anchor="middle" fill="#fff">JB</text></svg>`,
  shoe: (c = "#e41f2d") => `<svg viewBox="0 0 240 140"><path d="M14 92c0-18 10-30 22-34l40-14c10-4 18-14 22-24 4-6 10-8 16-4l34 26c18 14 40 22 62 26 14 2 22 12 22 24v6c0 6-4 10-10 10H24c-6 0-10-4-10-10Z" fill="${c}"/>
    <path d="M14 104h208v8c0 6-4 10-10 10H24c-6 0-10-4-10-10Z" fill="#222"/>
    <path d="M30 122l-4 10M60 122l-4 10M110 122l-4 10M160 122l-4 10M200 122l-4 10" stroke="#222" stroke-width="6" stroke-linecap="round"/>
    <path d="M96 36l22 18M106 28l22 18M116 22l20 16" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <path d="M40 88c40-4 100 0 150-8" stroke="#fff" stroke-width="5" fill="none" opacity=".85"/></svg>`,
  jersey: (c = "#1d5fbf") => `<svg viewBox="0 0 200 200"><path d="M70 20h60l46 24-14 46-22-8v100H52V82l-22 8-14-46Z" fill="${c}"/>
    <path d="M78 20c4 14 12 20 22 20s18-6 22-20" fill="none" stroke="#f39c1f" stroke-width="6"/>
    <path d="M52 120h96" stroke="#f39c1f" stroke-width="4" opacity=".7"/>
    <text x="100" y="105" font-family="Poppins" font-weight="800" font-size="34" text-anchor="middle" fill="#fff">10</text></svg>`,
  basketball: (c = "#e8742a") => `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="90" fill="${c}"/><g stroke="#2a1608" stroke-width="5" fill="none"><path d="M10 100h180M100 10v180"/><path d="M36 36c30 30 30 98 0 128M164 36c-30 30-30 98 0 128"/></g></svg>`,
  shuttle: () => `<svg viewBox="0 0 200 200"><path d="M60 30h80l-22 110H82Z" fill="#fff" stroke="#bbb" stroke-width="3"/><path d="M75 30l14 110M100 30v110M125 30l-14 110" stroke="#ccc" stroke-width="3"/><path d="M82 140h36v8c0 18-36 18-36 0Z" fill="#1b1b1b"/><path d="M80 150h40c0 26-40 26-40 0Z" fill="#e41f2d"/></svg>`,
  racquet: (c = "#1d5fbf") => `<svg viewBox="0 0 200 200"><ellipse cx="100" cy="64" rx="44" ry="54" fill="none" stroke="${c}" stroke-width="9"/><g stroke="#999" stroke-width="1.5"><path d="M70 30v68M85 18v92M100 14v100M115 18v92M130 30v68M60 48h80M58 64h84M60 80h80M68 96h64"/></g><path d="M100 118v40" stroke="${c}" stroke-width="7"/><rect x="92" y="156" width="16" height="36" rx="6" fill="#111"/></svg>`,
  bat: () => `<svg viewBox="0 0 200 200"><g transform="rotate(35 100 100)"><rect x="88" y="10" width="24" height="56" rx="8" fill="#111"/><path d="M80 66h40l6 120c0 6-4 10-10 10H84c-6 0-10-4-10-10Z" fill="#e9c98e"/><path d="M90 90h20M90 170h20" stroke="#e41f2d" stroke-width="5"/></g></svg>`,
  volleyball: (c = "#f6c445") => `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="90" fill="#fff" stroke="#ddd" stroke-width="3"/><path d="M100 10c-20 40-20 70 0 90s50 30 86 20M100 100c-40 6-70 26-84 52M100 100c30-20 40-50 34-84" fill="none" stroke="${c}" stroke-width="12"/><path d="M100 10c-20 40-20 70 0 90" fill="none" stroke="#1d5fbf" stroke-width="12"/></svg>`,
  skate: (c = "#111") => `<svg viewBox="0 0 220 200"><path d="M50 20h70c10 0 16 8 16 18v60l40 16c14 6 22 16 22 28v6H40V36c0-10 4-16 10-16Z" fill="${c}"/><path d="M60 46h50M60 66h50M60 86h50" stroke="#e8ff3a" stroke-width="6" stroke-linecap="round"/><rect x="36" y="148" width="170" height="10" rx="5" fill="#888"/><g fill="#e8ff3a" stroke="#111" stroke-width="4"><circle cx="58" cy="176" r="16"/><circle cx="102" cy="176" r="16"/><circle cx="146" cy="176" r="16"/><circle cx="190" cy="176" r="16"/></g></svg>`,
  dumbbell: () => `<svg viewBox="0 0 200 200"><g fill="#222"><rect x="20" y="64" width="22" height="72" rx="6"/><rect x="44" y="52" width="24" height="96" rx="6"/><rect x="132" y="52" width="24" height="96" rx="6"/><rect x="158" y="64" width="22" height="72" rx="6"/></g><rect x="68" y="92" width="64" height="16" rx="4" fill="#aaa"/></svg>`,
  paddle: (c = "#12823b") => `<svg viewBox="0 0 200 200"><rect x="52" y="10" width="96" height="118" rx="44" fill="${c}"/><circle cx="100" cy="60" r="18" fill="#fff" opacity=".3"/><rect x="88" y="124" width="24" height="66" rx="8" fill="#111"/><circle cx="160" cy="160" r="18" fill="#e8ff3a"/></svg>`,
};

const art = (type, color) => (ART[type] || ART.ball)(color);

/* Real photo with the drawing as fallback: a shimmer shows while it loads, then the photo (or the drawing if it fails).
   No loading="lazy" here: the img is display:none until loaded, and lazy images that aren't rendered never load. */
const pic = (src, alt, svg) =>
  `<span class="pic is-loading"><img src="${src}" alt="${alt}" onload="this.parentNode.classList.add('has-img');this.parentNode.classList.remove('is-loading')" onerror="this.parentNode.classList.remove('is-loading')">${svg}</span>`;
const IMG_EXT = "jpg"; // change to "png" or "webp" if your photos use that format
const productImg = (p) => p.img || `images/products/${p.id}.${IMG_EXT}`;
const productPic = (p) => pic(productImg(p), p.name, art(p.art, p.color));

/* ---------- Catalog (from data.js, shared with the admin panel) ----------
   ?preview=draft shows the admin's unpublished changes (used by the admin Preview window). */
const PREVIEW_PARAM = new URLSearchParams(location.search).get("preview"); // set by the admin Preview window
const PREVIEW = PREVIEW_PARAM === "draft";
// store traffic for the admin dashboard (skipped inside the admin's preview window)
const track = (type, id) => { if (!PREVIEW_PARAM) JBData.track(type, id); };
track("views");
const DB = JBData.load();
const CONTENT = JBData.content(DB, PREVIEW ? "draft" : "live");
const ALL_PRODUCTS = CONTENT.products.filter((p) => p.status !== "hidden");
const CATEGORIES = CONTENT.categories.filter((c) => c.visible !== false);
const catBySlug = (slug) => CONTENT.categories.find((c) => c.slug === slug);
const inList = (list) => ALL_PRODUCTS.filter((p) => (p.lists || []).includes(list));
const NEW_ARRIVALS = inList("new");
const PRICE_DROP = inList("drop");
// the Football Turf Range was taken off the homepage on 20 Dec 2026 (products tagged "turf" stay in the store)
const COLLECTIONS = [
  { key: "kids", title: "Kids Range", art: "shoe", c1: "#f59e0b", c2: "#b45309", color: "#1d5fbf", img: 2 },
  { key: "skating", title: "Skating", art: "skate", c1: "#1f2937", c2: "#000000", color: "#e41f2d", img: 3 },
].map((c) => ({ ...c, items: inList(c.key).slice(0, 4) })).filter((c) => c.items.length);
const stockOf = (id) => (id in DB.stock ? DB.stock[id] : 99);
const BEST = [
  ["AURA Football Stud Shoe", "Rise above the competition. Speed, agility & precision for players who dominate.", "shoe", "#e63a7a", "#7f1d3a", "#2b0a14"],
  ["ASHTANG", "Built to match your speed. Engineered to amplify it.", "shoe", "#e8ff3a", "#1f2937", "#030712"],
  ["ASTRO TRAINING SHOE", "Grip that sticks. Elite-level performance with zero distractions.", "shoe", "#0ea5e9", "#0c4a6e", "#03141f"],
  ["PICKLEBALL", "It’s a small court, but your game is bigger, faster, sharper.", "paddle", "#12823b", "#3f6212", "#11190a"],
  ["TRAINING & GYM", "Made in reps. Forged in sweat. This is where champions are built.", "dumbbell", "", "#78350f", "#1c0d03"],
];

const byId = (id) => ALL_PRODUCTS.find((p) => p.id === id);

/* ---------- Helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const inr = (n) => "₹" + n.toLocaleString("en-IN");
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

let cart = store.get("jb-cart", {}); // { "productId|size": qty }
let wish = new Set(store.get("jb-wish", []));

const SIZES = {
  shoe: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"],
  jersey: ["S", "M", "L", "XL", "XXL"],
  skate: ["UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10"],
};
const sizesFor = (p) => SIZES[p.art] || [];
// stock per size: the shop can count each size ("id::size"); a size with none left can't be picked
const countsSizes = (id) => Object.keys(DB.stock).some((k) => k.startsWith(`${id}::`));
const sizeStock = (id, size) => (size && countsSizes(id) ? DB.stock[`${id}::${size}`] || 0 : stockOf(id));
// jersey styles (set in the admin): sleeve + neck, e.g. short sleeve with a round neck
const SLEEVES = { sleeveless: "Sleeveless", short: "Short sleeve", "off-shoulder": "Off-shoulder" };
const NECKS = { round: "Round neck", v: "V neck", collar: "Collar" };
const styleOf = (p) => [SLEEVES[p.sleeve], NECKS[p.neck]].filter(Boolean).join(" · ");
const cartKey = (id, size = "") => `${id}|${size}`;
const cartLines = () => Object.entries(cart).map(([key, qty]) => {
  const [id, size = ""] = key.split("|");
  return { key, p: byId(id), size, qty };
}).filter((l) => l.p);
const cartSubtotal = () => cartLines().reduce((a, l) => a + l.p.price * l.qty, 0);
function addToCart(id, size = "", qty = 1) {
  const k = cartKey(id, size);
  cart[k] = (cart[k] || 0) + qty;
  renderCart();
  track("cart");
}

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function cardHTML(p) {
  const off = p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
  const left = stockOf(p.id);
  const tag = left <= 0 ? `<span class="card__tag card__tag--out">Sold out</span>`
    : left <= 5 ? `<span class="card__tag card__tag--low">Only ${left} left</span>`
    : p.tag ? `<span class="card__tag ${off ? "card__tag--sale" : ""}">${esc(p.tag)}</span>` : "";
  return `<article class="card${left <= 0 ? " is-soldout" : ""}" data-id="${p.id}">
    <div class="card__media">
      ${tag}
      <button class="card__wish ${wish.has(p.id) ? "is-on" : ""}" data-wish="${p.id}" aria-label="Add to wishlist"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg></button>
      ${productPic(p)}
      ${left <= 0 ? `<button class="card__add" disabled>Sold out</button>` : `<button class="card__add" data-add="${p.id}">${sizesFor(p).length ? "Choose size" : "Add to cart"}</button>`}
    </div>
    <h3 class="card__title">${esc(p.name)}</h3>
    ${styleOf(p) ? `<p class="card__style">${esc(styleOf(p))}</p>` : ""}
    <div class="price">
      <span class="price__now">${inr(p.price)}</span>
      ${off ? `<span class="price__mrp">${inr(p.mrp)}</span><span class="price__off">${off}% Off</span>` : ""}
    </div>
  </article>`;
}

/* ---------- Render sections ---------- */
function renderNew(filter = "all") {
  const list = NEW_ARRIVALS.filter((p) => filter === "all" || p.sport === filter).slice(0, 8);
  $("#newGrid").innerHTML = list.map(cardHTML).join("");
}
renderNew();
$("#newTabs").addEventListener("click", (e) => {
  const t = e.target.closest(".tab");
  if (!t) return;
  $$(".tab", e.currentTarget).forEach((b) => b.classList.toggle("is-active", b === t));
  renderNew(t.dataset.filter);
});

if ($("#sportsRow")) $("#sportsRow").innerHTML = CATEGORIES.map((c) =>
  `<a href="#/sport/${c.slug}" class="sport"><span class="sport__tile">${pic(c.img || "", c.name, art(c.art))}</span>${esc(c.name)}</a>`).join("");

$("#dropGrid").innerHTML = PRICE_DROP.map(cardHTML).join("");

$("#collections").innerHTML = COLLECTIONS.map((c, i) => `
  <div class="collection ${i === 0 ? "is-active" : ""}">
    <div class="collection__banner" style="--c1:${c.c1};--c2:${c.c2}">
      ${pic(`images/collections/collection-${c.img}.${IMG_EXT}`, c.title, art(c.art, c.color))}
      <h3>${c.title}</h3>
      <a href="#/sport/${c.key === "skating" ? "skating" : "football"}" class="btn btn--light">View Collection</a>
    </div>
    <div class="grid">${c.items.map(cardHTML).join("")}</div>
  </div>`).join("");

let colIdx = 0;
function showCollection(i) {
  colIdx = (i + COLLECTIONS.length) % COLLECTIONS.length;
  $$(".collection").forEach((el, j) => el.classList.toggle("is-active", j === colIdx));
  $("#colCount").textContent = `${colIdx + 1} / ${COLLECTIONS.length}`;
}
if (COLLECTIONS.length) showCollection(0); // the counter shows the real number of ranges
$("#colPrev").onclick = () => showCollection(colIdx - 1);
$("#colNext").onclick = () => showCollection(colIdx + 1);

if ($("#bestGrid")) $("#bestGrid").innerHTML = BEST.map(([t, d, a, color, c1, c2], i) => `
  <a href="#" class="best__card" style="--c1:${c1};--c2:${c2}">
    ${pic(`images/best/best-${i + 1}.${IMG_EXT}`, t, art(a, color || undefined))}
    <h3>${t}</h3><p>${d}</p><span class="btn btn--light">Shop</span>
  </a>`).join("");

$$("[data-art]").forEach((el) => {
  const svg = art(el.dataset.art, el.dataset.color);
  el.innerHTML = el.dataset.img ? pic(`images/${el.dataset.img}.${IMG_EXT}`, "", svg) : svg;
});

/* Trending track for the pinned sideways-scrolling section (motion lives in fx.js) */
if ($("#hTrack")) $("#hTrack").innerHTML = inList("trending").map(cardHTML).join("");

/* ---------- Admin-editable content ---------- */
{
  const h = CONTENT.hero;
  const lines = $$(".cine__line > span");
  if (lines.length === 2) { lines[0].textContent = h.line1; lines[1].textContent = h.line2; $(".cine__title").setAttribute("aria-label", `${h.line1} ${h.line2}`); }
  if ($(".cine__eyebrow")) $(".cine__eyebrow").textContent = h.eyebrow;
  if ($(".cine__sub")) $(".cine__sub").textContent = h.sub;
  if ($(".statement__text")) $(".statement__text").textContent = CONTENT.statement;

  // every other homepage text and image (admin → Homepage content)
  const H = { ...JBData.HOME, ...(CONTENT.home || {}) };
  const setText = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.textContent = v; };
  ["heroCta", "heroLink", "newTitle", "passionEyebrow", "passionTitle", "trendingEyebrow", "trendingTitle", "sportsTitle", "dropTitle", "newsTitle", "newsText", "ctaEyebrow", "ctaLine1", "ctaLine2", "footerAbout"].forEach((k) => setText(k, H[k]));
  setText("heroCapLabel", H.heroCaptionLabel);
  if ($("#heroCaption")) $("#heroCaption").innerHTML = esc(H.heroCaption).replace(/\n/g, "<br>");
  // older saved content still points at the small single-boot crop: show the three-boot photo instead
  if ($("#heroImg") && H.heroImg) $("#heroImg").src = /hero-boot\.jpg$/.test(H.heroImg) ? "images/best/best-1.jpg" : H.heroImg;
  const words = (s) => s.split(",").map((w) => w.trim()).filter(Boolean).map((w) => `${esc(w)} <i>✦</i> `).join("") + "&nbsp;";
  if ($("#mq1")) $("#mq1").innerHTML = words(H.marquee1);
  if ($("#mq2")) $("#mq2").innerHTML = words(H.marquee2);
  const stack = $("#passion");
  if (stack && H.panels?.length) {
    $$(".panel", stack).forEach((p) => p.remove());
    stack.insertAdjacentHTML("beforeend", H.panels.map((p, i) => `<article class="panel" style="--pc1:${esc(p.c1 || "#0d2c52")};--pc2:${esc(p.c2 || "#061528")}">
      <div class="container panel__inner">
        <div class="panel__text"><span class="panel__num">${String(i + 1).padStart(2, "0")}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>
          ${p.cta ? `<a href="${esc(p.link || "#passion")}" class="arrow-link arrow-link--light">${esc(p.cta)} <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></a>` : ""}</div>
        ${p.img ? `<div class="panel__media" data-cursor="view"><img src="${esc(p.img)}" alt="${esc(p.title)}"></div>` : ""}
      </div></article>`).join(""));
  }
  if ($("#statsRow")) $("#statsRow").innerHTML = H.stats.map((s) => { const n = parseFloat(s.value) || 0, dec = (String(s.value).split(".")[1] || "").length; return `<div><b data-count="${n}" data-decimals="${dec}" data-suffix="${esc(s.suffix || "")}">0</b><span>${esc(s.label)}</span></div>`; }).join("");
  if ($("#trustRow")) $("#trustRow").innerHTML = H.trust.map((t) => `<div><strong>${esc(t.title)}</strong><span>${esc(t.text)}</span></div>`).join("");

  // built-in homepage sections the admin can switch off
  const BUILTIN = { marquee: ".mega-marquee", newArrivals: "#new", custom: "#customSections", statement: ".statement", passion: "#passion", trending: "#trending", sports: "#sports", drop: "#drop", collections: "#turf", stats: ".stats", trust: ".trust", newsletter: ".newsletter", bigcta: ".bigcta" };
  // ...and put the rest in the admin's order (they all sit in <main> after the hero)
  let anchor = $(".xmas-banner") || $("#hero");
  (H.order || []).forEach((k) => { const el = k !== "bigcta" && $(BUILTIN[k]); if (el && anchor) { anchor.after(el); anchor = el; } });
  Object.entries(BUILTIN).forEach(([k, sel]) => { if (CONTENT.builtins[k] === false) $(sel)?.remove(); });
  if (!COLLECTIONS.length) $("#turf")?.remove();
  if (!PRICE_DROP.length) $("#drop")?.remove(); // no deals this week: no empty "Weekly price drop" block
}

/* WhatsApp chat: floating button, header icon and menu link (number + greeting from the admin) */
{
  const W = CONTENT.whatsapp || {};
  const num = String(W.number || "").replace(/\D/g, "");
  const href = `https://wa.me/${num}?text=${encodeURIComponent(W.message || "")}`;
  const on = W.enabled !== false && num.length >= 8;
  [$("#waFab"), $("#waHead"), ...$$(".js-wa")].forEach((a) => { if (!a) return; if (on) { a.href = href; a.target = "_blank"; a.rel = "noopener"; } else a.remove(); });
}

/* Sections the admin created (product rows and promo banners), shown after New Arrivals */
function sectionProducts(s) {
  if (s.source === "pick") return (s.productIds || []).map(byId).filter(Boolean);
  if (s.source === "sport") return ALL_PRODUCTS.filter((p) => p.sport === s.sport);
  return inList(s.list || "new");
}
function customSectionHTML(s) {
  if (s.type === "banner") {
    return `<section class="cs-banner cs-banner--${s.style || "brand"} reveal" data-section="${s.id}">
      <div class="container cs-banner__inner">
        <div class="cs-banner__text">
          ${s.eyebrow ? `<span class="eyebrow">${esc(s.eyebrow)}</span>` : ""}
          <h2>${esc(s.title)}</h2>
          ${s.text ? `<p>${esc(s.text)}</p>` : ""}
          ${s.cta ? `<a href="${esc(s.link || "#new")}" class="btn btn--accent arrow-btn">${esc(s.cta)} <span class="arrow-btn__icon" aria-hidden="true"><i>→</i><i>→</i></span></a>` : ""}
        </div>
        ${s.img ? `<div class="cs-banner__media" data-cursor="view"><img src="${s.img}" alt="" loading="lazy"></div>` : ""}
      </div>
    </section>`;
  }
  const items = sectionProducts(s).slice(0, s.limit || 8);
  if (!items.length) return "";
  const more = s.source === "sport" ? `<a href="#/sport/${s.sport}" class="arrow-link">View all <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></a>` : "";
  return `<section class="section container reveal" data-section="${s.id}">
    <div class="section__head"><div>${s.eyebrow ? `<span class="eyebrow">${esc(s.eyebrow)}</span>` : ""}<h2>${esc(s.title)}</h2></div>${more}</div>
    <div class="grid grid--4">${items.map(cardHTML).join("")}</div>
  </section>`;
}
if ($("#customSections")) $("#customSections").innerHTML = CONTENT.sections.filter((s) => s.visible !== false).map(customSectionHTML).join("");

/* Menu, mobile menu and footer sport links go to the matching category page */
{
  const ALIAS = { "training & gym": "fitness", yoga: "fitness", running: "track-field", sneakers: "fitness", "running shoes": "track-field", studs: "football", "turf shoes": "football", futsal: "football", "badminton shoes": "badminton", "basketball shoes": "basketball", "cricket shoes": "cricket", "kids shoes": "football" };
  const slugFor = (text) => {
    const t = text.trim().toLowerCase();
    const c = CONTENT.categories.find((x) => x.name.toLowerCase() === t);
    return c ? c.slug : ALIAS[t] || t.replace(/&/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  };
  $$(".mega__col a").forEach((a) => (a.href = `#/sport/${slugFor(a.textContent)}`));
  $$(".mobile-links a").forEach((a) => { if (a.textContent.trim() === "Fitness") a.href = "#/sport/fitness"; });
  $$(".nav__item > a").forEach((a) => { if (a.textContent.trim() === "Fitness") a.href = "#/sport/fitness"; });
}

/* ---------- Sport category pages (#/sport/<slug>) ----------
   Swaps the homepage for a listing of every product in that sport; product → cart → checkout as usual. */
const catpage = $("#catpage");
const catState = { sort: "featured", filter: "all", sleeve: "", neck: "" };
const SORTS = {
  featured: (a, b) => (b.lists || []).length - (a.lists || []).length,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  discount: (a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp,
};
const FILTERS = {
  all: () => true,
  sale: (p) => p.mrp > p.price,
  under2k: (p) => p.price < 2000,
  instock: (p) => stockOf(p.id) > 0,
};
function renderCategory(slug) {
  const cat = catBySlug(slug) || { slug, name: slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()), blurb: "", img: "", art: "ball" };
  const all = ALL_PRODUCTS.filter((p) => p.sport === slug);
  // jersey style filters, only with the styles this sport actually has
  const sleevesHere = Object.keys(SLEEVES).filter((k) => all.some((p) => p.sleeve === k));
  const necksHere = Object.keys(NECKS).filter((k) => all.some((p) => p.neck === k));
  if (!sleevesHere.includes(catState.sleeve)) catState.sleeve = "";
  if (!necksHere.includes(catState.neck)) catState.neck = "";
  const styleTabs = (key, list, names, anyLabel) => list.length ? `<div class="tabs tabs--style" data-style="${key}" aria-label="${anyLabel}">${[["", anyLabel], ...list.map((k) => [k, names[k]])].map(([k, l]) => `<button class="tab${catState[key] === k ? " is-active" : ""}" data-v="${k}">${l}</button>`).join("")}</div>` : "";
  catpage.innerHTML = `
    <div class="catpage__hero">
      ${cat.img ? `<img class="catpage__bg" src="${cat.img}" alt="">` : ""}
      <div class="container catpage__heroInner">
        <nav class="catpage__crumbs" aria-label="Breadcrumb"><a href="#">Home</a><span>/</span><a href="#passion">Sports</a><span>/</span><b>${esc(cat.name)}</b></nav>
        <span class="eyebrow">Shop by sport</span>
        <h1 class="catpage__title">${esc(cat.name)}</h1>
        ${cat.blurb ? `<p class="catpage__blurb">${esc(cat.blurb)}</p>` : ""}
        <p class="catpage__count"><b>${all.length}</b> product${all.length === 1 ? "" : "s"}</p>
      </div>
    </div>
    <div class="container catpage__sports" aria-label="Other sports">
      ${CATEGORIES.map((c) => `<a href="#/sport/${c.slug}" class="chip-link${c.slug === slug ? " is-on" : ""}">${esc(c.name)}</a>`).join("")}
    </div>
    <div class="container catpage__tools">
      <div class="tabs" id="catFilters">
        ${[["all", "All"], ["sale", "On sale"], ["under2k", "Under ₹2,000"], ["instock", "In stock"]].map(([k, l]) => `<button class="tab${catState.filter === k ? " is-active" : ""}" data-filter="${k}">${l}</button>`).join("")}
      </div>
      <label class="catpage__sort">Sort
        <select id="catSort">
          <option value="featured">Featured</option><option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option><option value="discount">Biggest discount</option>
        </select>
      </label>
    </div>
    ${sleevesHere.length || necksHere.length ? `<div class="container catpage__styles" id="catStyles"><span class="catpage__stylesLabel">Jersey style</span>${styleTabs("sleeve", sleevesHere, SLEEVES, "Any sleeve")}${styleTabs("neck", necksHere, NECKS, "Any neck")}</div>` : ""}
    <div class="container"><div class="grid grid--4 catpage__grid" id="catGrid"></div></div>`;
  $("#catSort").value = catState.sort;
  const paint = () => {
    const list = all.filter(FILTERS[catState.filter]).filter((p) => (!catState.sleeve || p.sleeve === catState.sleeve) && (!catState.neck || p.neck === catState.neck)).sort(SORTS[catState.sort]);
    $("#catGrid").innerHTML = list.length ? list.map(cardHTML).join("")
      : `<div class="catpage__empty"><b>${all.length ? "Nothing matches that filter" : "New stock is on its way"}</b><p>${all.length ? "Try another filter." : `We're restocking ${esc(cat.name)}. Check back soon or explore another sport.`}</p><a href="#" class="arrow-link">Back to the store <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></a></div>`;
  };
  paint();
  $("#catStyles")?.addEventListener("click", (e) => {
    const b = e.target.closest(".tab"); if (!b) return;
    const group = b.closest("[data-style]");
    catState[group.dataset.style] = b.dataset.v;
    $$(".tab", group).forEach((x) => x.classList.toggle("is-active", x === b));
    paint();
  });
  $("#catFilters").addEventListener("click", (e) => {
    const b = e.target.closest(".tab"); if (!b) return;
    catState.filter = b.dataset.filter;
    $$(".tab", e.currentTarget).forEach((x) => x.classList.toggle("is-active", x === b));
    paint();
  });
  $("#catSort").addEventListener("change", (e) => { catState.sort = e.target.value; paint(); });
  document.title = `${cat.name} – JB Sports`;
}
// pages that replace the homepage: #/sport/<slug> and #/account/<tab> (account page lives in account.js)
function route() {
  const m = location.hash.match(/^#\/sport\/([\w-]+)/);
  const acct = location.hash.match(/^#\/account(?:\/([\w-]+))?/);
  const trk = location.hash.match(/^#\/track(?:\/([\w-]+))?/);
  const wasPage = ["on-catpage", "on-acct", "on-track"].some((c) => document.body.classList.contains(c));
  const acctPage = $("#acctPage"), trackPage = $("#trackPage");
  document.body.classList.toggle("on-catpage", !!m); catpage.hidden = !m;
  document.body.classList.toggle("on-acct", !!acct); if (acctPage) acctPage.hidden = !acct;
  document.body.classList.toggle("on-track", !!trk); if (trackPage) trackPage.hidden = !trk;
  if (trk) {
    window.JBTrack?.render(trk[1] || "");
    scrollTo({ top: 0, behavior: "instant" });
    closeDrawers?.();
  } else if (m) {
    catState.filter = "all";
    renderCategory(m[1]);
    scrollTo({ top: 0, behavior: "instant" });
    closeDrawers?.();
  } else if (acct) {
    window.JBAccount?.render(acct[1] || "overview");
    scrollTo({ top: 0, behavior: "instant" });
    closeDrawers?.();
  } else if (wasPage) {
    document.title = "JB Sports – The Fitness & Sports Store";
    dispatchEvent(new Event("resize")); // let scroll effects re-measure the homepage
    const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (target) requestAnimationFrame(() => target.scrollIntoView());
    else scrollTo({ top: 0, behavior: "instant" });
  }
}
addEventListener("hashchange", route);

/* ---------- Countdown (resets every Sunday midnight) ---------- */
function tick() {
  const box = $("#countdown");
  if (!box) return; // the price-drop block is hidden
  const now = new Date(), end = new Date(now);
  end.setDate(now.getDate() + ((7 - now.getDay()) % 7 || 7));
  end.setHours(0, 0, 0, 0);
  let s = Math.floor((end - now) / 1000);
  const parts = [["Days", 86400], ["Hrs", 3600], ["Min", 60], ["Sec", 1]].map(([l, d]) => {
    const v = Math.floor(s / d); s %= d; return `<div><b>${String(v).padStart(2, "0")}</b><small>${l}</small></div>`;
  });
  box.innerHTML = parts.join("");
}
tick(); setInterval(tick, 1000);

/* ---------- Cart & wishlist ---------- */
const FREE_SHIP = 999;
function renderCart() {
  const lines = cartLines();
  const count = lines.reduce((a, l) => a + l.qty, 0);
  const total = cartSubtotal();
  const badge = $("#cartCount");
  badge.textContent = count; badge.toggleAttribute("data-zero", !count);
  $("#cartItems").innerHTML = lines.length ? lines.map(({ key, p, size, qty }) => `<div class="cart-item">
      <div class="cart-item__img">${productPic(p)}</div>
      <div><h5>${p.name}</h5>${size ? `<small class="cart-item__size">Size: ${size}</small>` : ""}<strong>${inr(p.price)}</strong><br>
        <div class="qty"><button data-dec="${key}" aria-label="Decrease">−</button><span>${qty}</span><button data-inc="${key}" aria-label="Increase">+</button></div></div>
      <button class="cart-item__remove" data-remove="${key}">Remove</button>
    </div>`).join("") : `<div class="cart-empty"><p>Your cart is empty.</p><br><a href="#new" class="btn btn--outline" data-close>Start shopping</a></div>`;
  $("#checkoutBtn").disabled = !lines.length;
  $("#cartTotal").textContent = inr(total);
  $("#shipFill").style.width = Math.min(100, (total / FREE_SHIP) * 100) + "%";
  $("#shipMsg").textContent = total >= FREE_SHIP ? "🎉 You’ve unlocked free shipping!" : `Add ${inr(FREE_SHIP - total)} more for free shipping`;
  store.set("jb-cart", cart);
}
function renderWish() {
  const b = $("#wishCount");
  b.textContent = wish.size; b.toggleAttribute("data-zero", !wish.size);
  store.set("jb-wish", [...wish]);
}

let toastT;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("is-show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-show"), 2200);
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-add],[data-wish],[data-inc],[data-dec],[data-remove],[data-close]");
  if (!t) return;
  const d = t.dataset;
  if (d.add) {
    const p = byId(d.add);
    if (sizesFor(p).length) { search.hidden = true; openProduct(p.id); return; } // needs a size: go to the product page
    // short spinner so adding feels confirmed, then update the cart
    t.classList.add("is-busy");
    setTimeout(() => {
      t.classList.remove("is-busy");
      addToCart(p.id); toast(`Added “${p.name}” to cart`);
    }, 650);
  }
  if (d.wish) {
    wish.has(d.wish) ? wish.delete(d.wish) : wish.add(d.wish);
    $$(`[data-wish="${d.wish}"]`).forEach((b) => b.classList.toggle("is-on", wish.has(d.wish)));
    renderWish(); toast(wish.has(d.wish) ? "Saved to wishlist" : "Removed from wishlist");
    // the wishlist page drops an item as soon as its heart is switched off
    if (/^#\/account\/wishlist/.test(location.hash) && !wish.has(d.wish)) window.JBAccount?.render("wishlist");
  }
  if (d.inc) {
    const [id, size = ""] = d.inc.split("|"), left = sizeStock(id, size);
    if (cart[d.inc] >= left) { toast(left > 0 ? `Only ${left} left${size ? ` in size ${size}` : ""}` : "That's sold out"); return; }
    cart[d.inc]++; renderCart();
  }
  if (d.dec) { if (--cart[d.dec] <= 0) delete cart[d.dec]; renderCart(); }
  if (d.remove) { delete cart[d.remove]; renderCart(); }
  if ("close" in d) closeDrawers();
});
renderCart(); renderWish();

/* ---------- Drawers ---------- */
const overlay = $("#overlay");
function openDrawer(el) { el.classList.add("is-open"); overlay.hidden = false; document.body.style.overflow = "hidden"; }
function closeDrawers() { $$(".drawer").forEach((d) => d.classList.remove("is-open")); overlay.hidden = true; document.body.style.overflow = ""; }
$("#cartOpen").onclick = () => openDrawer($("#cart"));
$("#menuToggle").onclick = () => openDrawer($("#mobileNav"));
overlay.onclick = closeDrawers;
$$(".mobile-links a").forEach((a) => a.addEventListener("click", closeDrawers));

/* ---------- Search ---------- */
const search = $("#search"), sInput = $("#searchInput");
$("#searchOpen").onclick = () => { search.hidden = false; sInput.focus(); runSearch(); };
$("#searchClose").onclick = () => { search.hidden = true; };
function runSearch() {
  const q = sInput.value.trim().toLowerCase();
  const seen = new Set();
  const res = ALL_PRODUCTS.filter((p) => !seen.has(p.name) && seen.add(p.name) && (!q || p.name.toLowerCase().includes(q)));
  $("#searchResults").innerHTML = res.length ? res.map(cardHTML).join("") : `<p class="search__empty">No results for “${sInput.value}”.</p>`;
}
sInput.addEventListener("input", runSearch);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { search.hidden = true; closeDrawers(); } });

/* ---------- Store skin (Classic, Christmas, Stadium Neon, Sunset) ----------
   Chosen by the admin for every visitor (admin → Settings → Website theme); visitors only switch light/dark. */
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function applyTheme(theme, snowOn) {
  if (theme && theme !== "normal") document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
  snow.toggle(theme === "xmas" && snowOn && !reduceMotion.matches);
}

/* Snowfall drawn on one fixed canvas; the loop only runs while snow is showing. */
const snow = (() => {
  const canvas = $("#snow"), ctx = canvas.getContext("2d");
  let flakes = [], raf = 0, w = 0, h = 0;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(160, (w * h) / 9000));
    flakes = Array.from({ length: count }, () => newFlake(true));
  }
  function newFlake(anywhere) {
    const r = Math.random() * 2.6 + 0.8;
    return { x: Math.random() * w, y: anywhere ? Math.random() * h : -10, r, vy: r * 0.45 + 0.3, sway: Math.random() * Math.PI * 2, o: Math.random() * 0.5 + 0.45 };
  }
  function frame() {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.vy; f.sway += 0.01; f.x += Math.sin(f.sway) * 0.4;
      if (f.y > h + 10) Object.assign(f, newFlake(false));
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${f.o})`;
      ctx.shadowColor = "rgba(70,105,150,.85)"; ctx.shadowBlur = 4; // outline keeps flakes visible on white sections
      ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  return {
    toggle(on) {
      canvas.classList.toggle("is-on", on);
      cancelAnimationFrame(raf);
      if (on) { resize(); frame(); } else ctx.clearRect(0, 0, w, h);
    },
    resize() { if (canvas.classList.contains("is-on")) resize(); },
  };
})();
addEventListener("resize", () => snow.resize());

applyTheme(CONTENT.theme?.skin || "normal", CONTENT.theme?.snow !== false);

/* ---------- Misc ---------- */
window.addEventListener("scroll", () => $("#header").classList.toggle("is-scrolled", scrollY > 10), { passive: true });
$("#newsForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button");
  btn.classList.add("is-busy");
  setTimeout(() => { btn.classList.remove("is-busy"); e.target.reset(); toast("Welcome to the JB Sports squad! 🏆"); }, 900);
});
$("#year").textContent = new Date().getFullYear();
route();

/* Admin preview: no intro, and a small badge so it's clear these are unpublished changes */
if (PREVIEW_PARAM) {
  document.body.insertAdjacentHTML("beforeend", `<div class="preview-badge" role="status"><span></span>${PREVIEW ? "Preview: your unpublished changes" : "Preview: live website"}</div>`);
  // keep links inside the preview (the admin iframe) instead of leaving preview mode
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="index.html"], a[href="/"]');
    if (a) e.preventDefault();
  });
}

/* ---------- Scroll reveal ---------- */
const revealer = "IntersectionObserver" in window && !reduceMotion.matches
  ? new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-in"); revealer.unobserve(en.target); }
    }), { threshold: 0.12 })
  : null;
$$(".reveal").forEach((el) => (revealer ? revealer.observe(el) : el.classList.add("is-in")));

/* ---------- Intro ----------
   First visit in a session: "Train · Play · Win" line, then the logo; later visits: logo only.
   The counter eases towards whichever is lower: images loaded, or time elapsed out of MIN_MS
   (so the intro always gets to play). At 100% the screen wipes upward (CSS .is-leaving);
   the hero text starts rising as it passes. "Skip intro" leaves straight away. */
(() => {
  const loader = $("#loader"), bar = $("#loaderBar"), pct = $("#loaderPct");
  if (PREVIEW_PARAM) { loader.classList.add("is-done"); loader.setAttribute("aria-hidden", "true"); document.body.classList.remove("is-loading"); return; }
  let seen = false;
  try { seen = sessionStorage.getItem("jb-intro") === "1"; sessionStorage.setItem("jb-intro", "1"); } catch {}
  if (seen) loader.classList.add("is-short");
  const MIN_MS = seen ? 1900 : 3400, MAX_MS = seen ? 3800 : 6000;
  const imgs = $$("img").filter((i) => !loader.contains(i));
  const started = performance.now();
  let shown = 0, loaded = false, leaving = false;
  addEventListener("load", () => (loaded = true));

  const leave = () => {
    if (leaving) return;
    leaving = true;
    loader.classList.add("is-leaving");
    setTimeout(() => document.body.classList.remove("is-loading"), 700); // hero text rises as the wipe passes
    setTimeout(() => { loader.classList.add("is-done"); loader.setAttribute("aria-hidden", "true"); }, 1550);
  };
  (function tick(now) {
    if (leaving) return;
    const elapsed = now - started;
    const timeShare = Math.min(1, elapsed / MIN_MS);
    const imgShare = loaded || !imgs.length ? 1 : imgs.filter((i) => i.complete).length / imgs.length;
    const target = Math.min(imgShare, timeShare) * 100;
    shown += (target - shown) * 0.12;
    if ((loaded && timeShare >= 1 && shown > 99.4) || elapsed > MAX_MS) shown = 100;
    bar.style.width = shown + "%";
    pct.textContent = Math.round(shown);
    if (shown >= 100) { setTimeout(leave, 200); return; }
    requestAnimationFrame(tick);
  })(started);
  $("#introSkip").addEventListener("click", leave);
  // animation frames pause in background tabs, so a plain timer guarantees the intro still ends
  setTimeout(() => { bar.style.width = "100%"; pct.textContent = 100; leave(); }, MAX_MS + 300);
})();

/* footer: back to top */
document.getElementById("toTop")?.addEventListener("click", (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });

/* footer: the Shop column lists real sport pages (the first five), then all sports */
{ const box = document.getElementById("ftSports"); if (box) box.innerHTML = CATEGORIES.slice(0, 5).map((c) => `<a href="#/sport/${c.slug}">${esc(c.name)}</a>`).join("") + `<a href="#passion">All sports →</a>`; }
