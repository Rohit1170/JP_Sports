/* JB Sports — starter catalogue and the shape of a fresh store.
   Loaded by the server (to create the database on first run) and by the browser (for HOME defaults).
   The store database itself has these parts:
     content.live   – what customers see
     content.draft  – what the admin is editing; shown only in Preview until it's published
     stock          – live stock per product (applies instantly, not drafted)
     orders         – placed from the website checkout (plus optional demo orders)
     activity       – recent events for the admin feed */
((root) => {
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- Seed catalogue ---------- */
  const P = (id, name, sport, art, color, mrp, price, tag, lists = [], extra = {}) =>
    ({ id, name, sport, art, color, mrp, price, tag, lists, status: "active", description: "", ...extra });
  const PRODUCTS = [
    P("n1", "Indian Football Team – Home Jersey", "football", "jersey", "#1d5fbf", 3499, 3499, "new", ["new"]),
    P("n2", "Indian Football Team – Away Jersey", "football", "jersey", "#f3f3f3", 3129, 3129, "", ["new"]),
    P("n3", "Indian Football Team – Training Jersey", "football", "jersey", "#0e2a4f", 1999, 1999, "new", ["new"]),
    P("n4", "Aura Match Football – ISL Match Ball", "football", "ball", "#e63a7a", 3499, 3499, "", ["new"]),
    P("n5", "Warrior 2.0 Basketball Shoes", "basketball", "shoe", "#6d28d9", 3299, 2799, "new", ["new"]),
    P("n6", "Warrior 12 Panel BFI Match Basketball", "basketball", "basketball", "#e8742a", 1249, 1249, "", ["new"]),
    P("n7", "Jury Badminton Shoes", "badminton", "shoe", "#0ea5e9", 4299, 2599, "new arrival", ["new", "drop"]),
    P("n8", "HY-Court 3.0 Badminton Shoes", "badminton", "shoe", "#111111", 1775, 1775, "new", ["new"]),
    P("d1", "Gully Labs × NIVIA Sova White Sneakers", "fitness", "shoe", "#f2f2f2", 7490, 4499, "weekly price drop", ["drop", "trending"]),
    P("d3", "Crick 1000 2.0 Cricket Shoes", "cricket", "shoe", "#ffffff", 3049, 2299, "best seller", ["drop", "trending"]),
    P("d4", "Ashtang 3.0 Football Studs", "football", "shoe", "#e8ff3a", 2599, 1949, "new", ["drop", "trending"]),
    P("t1", "Aura Turf Football Shoe", "football", "shoe", "#e63a7a", 5499, 4699, "new arrival", ["turf", "trending"]),
    P("t2", "Ashtang 3.0 Football Turf Shoe", "football", "shoe", "#e8ff3a", 2949, 2212, "", ["turf", "trending"]),
    P("t3", "Safari 2.0 Turf Football Shoe", "football", "shoe", "#d97706", 1849, 1849, "", ["turf", "trending"]),
    P("t4", "Encounter Retro Turf Football Shoe", "football", "shoe", "#111111", 2149, 1612, "", ["turf", "trending"]),
    P("k1", "Carbonite 8.0 Kids Stud", "football", "shoe", "#1d5fbf", 939, 939, "", ["kids", "trending"]),
    P("k2", "Carbonite 8.0 Kids Turf", "football", "shoe", "#16a34a", 1149, 1149, "", ["kids", "trending"]),
    P("k3", "Mid Court Kids Badminton Shoe", "badminton", "shoe", "#e41f2d", 1349, 1349, "", ["kids", "trending"]),
    P("k4", "Warrior 2.0 Kids Basketball Shoes", "basketball", "shoe", "#6d28d9", 2299, 2299, "", ["kids", "trending"]),
    P("s1", "PRO 90 Inline Skate", "skating", "skate", "#111111", 8249, 5774, "", ["skating", "trending"]),
    P("s2", "Classic Inline Skate", "skating", "skate", "#1d5fbf", 5699, 4274, "", ["skating", "trending"]),
    P("s3", "Speed Pro 110 mm Inline Skate", "skating", "skate", "#e41f2d", 9999, 6999, "", ["skating", "trending"]),
    P("s4", "Speed 80 Inline Skate", "skating", "skate", "#16a34a", 7799, 5459, "", ["skating", "trending"]),
    // added so every sport has products
    P("fb2", "Aura Pro Football Studs", "football", "shoe", "#a3e635", 7499, 6499, "flagship", ["trending"], { img: "images/best/best-1.jpg" }),
    P("fb3", "Ashtang Elite Studs", "football", "shoe", "#a3e635", 4599, 3999, "", [], { img: "images/best/best-2.jpg" }),
    P("cr2", "Crick-500 Batting Shoes", "cricket", "shoe", "#ffffff", 3299, 2799, "new", ["new"], { img: "images/sports/cricket.jpg" }),
    P("cr3", "Junior Cricket Shoes", "cricket", "shoe", "#ffffff", 1899, 1599, "kids", ["kids"], { img: "images/collections/collection-2.jpg" }),
    P("bd2", "Court Pro Badminton Shoes", "badminton", "shoe", "#0ea5e9", 2899, 2399, "", [], { img: "images/sports/badminton.jpg" }),
    P("bb2", "Engraver Basketball Shoes", "basketball", "shoe", "#111111", 3499, 2999, "", [], { img: "images/sports/basketball.jpg" }),
    P("v1", "Spike Pro Volleyball – Size 4", "volleyball", "volleyball", "#f6c445", 1599, 1299, "new", ["trending"], { img: "images/sports/volleyball.jpg" }),
    P("p1", "Pickleball Paddle Pro Set", "pickleball", "paddle", "#12823b", 3199, 2499, "new", ["trending"], { img: "images/best/best-4.jpg" }),
    P("tf1", "Sprint Elite Track Spikes", "track-field", "shoe", "#f6c445", 3999, 3299, "", ["trending"], { img: "images/sports/track-field.jpg" }),
    P("f1", "Pro Training Duffel Bag", "fitness", "dumbbell", "#c2410c", 2499, 1899, "best seller", [], { img: "images/best/best-5.jpg" }),
  ];

  const CATEGORIES = [
    ["football", "Football", "images/sports/football.jpg", "ball", "Studs, turf shoes, match balls and team jerseys for every pitch."],
    ["cricket", "Cricket", "images/sports/cricket.jpg", "bat", "Shoes built for long innings, plus kit for every format."],
    ["badminton", "Badminton", "images/sports/badminton.jpg", "shuttle", "Court shoes with grip and speed for every rally."],
    ["basketball", "Basketball", "images/sports/basketball.jpg", "basketball", "Match balls and high-support shoes for the paint."],
    ["volleyball", "Volleyball", "images/sports/volleyball.jpg", "volleyball", "Match balls and gear for indoor and beach."],
    ["pickleball", "Pickleball", "images/sports/pickleball.jpg", "paddle", "Paddles and balls. Own every inch of the court."],
    ["track-field", "Track & Field", "images/sports/track-field.jpg", "shoe", "Spikes and running gear built for speed."],
    ["skating", "Skating", "images/collections/collection-3.jpg", "skate", "Inline skates for beginners through to speed racers."],
    ["fitness", "Fitness", "images/best/best-5.jpg", "dumbbell", "Bags, sneakers and training essentials."],
  ].map(([slug, name, img, art, blurb]) => ({ slug, name, img, art, blurb, visible: true }));

  /* Every text, image and the order of the homepage blocks; edited in the admin "Homepage content" view */
  const HOME = {
    order: ["marquee", "newArrivals", "custom", "statement", "passion", "trending", "sports", "drop", "collections", "stats", "trust", "newsletter"],
    heroCta: "Shop now", heroLink: "Explore sports", heroImg: "images/best/hero-boot.jpg", heroCaptionLabel: "Featured", heroCaption: "Engineered\nfor speed.",
    marquee1: "FOOTBALL, CRICKET, BADMINTON, BASKETBALL, FITNESS, RUNNING",
    marquee2: "GEAR UP, LEVEL UP, PLAY HARD, TRAIN SMART, MOVE FAST",
    newTitle: "NEW ARRIVALS",
    passionEyebrow: "Shop by passion", passionTitle: "Pick your game.",
    panels: [
      { title: "FOOTBALL", text: "Studs, turf shoes, match balls and team jerseys for every pitch.", cta: "Shop football", link: "#/sport/football", img: "images/best/best-2.jpg", c1: "#0d2c52", c2: "#061528" },
      { title: "CRICKET", text: "Shoes built for long innings, plus bats, balls and protective gear.", cta: "Shop cricket", link: "#/sport/cricket", img: "images/collections/collection-2.jpg", c1: "#0f4a2c", c2: "#05200f" },
      { title: "RACQUET", text: "Badminton, pickleball and tennis. Own every inch of the court.", cta: "Shop racquet sports", link: "#/sport/badminton", img: "images/best/best-4.jpg", c1: "#7a3410", c2: "#2a0f02" },
      { title: "FITNESS", text: "Bags, mats and training essentials. Made in reps, forged in sweat.", cta: "Shop fitness", link: "#/sport/fitness", img: "images/best/best-5.jpg", c1: "#1d1d1f", c2: "#000000" },
    ],
    trendingEyebrow: "Hot right now", trendingTitle: "TRENDING AT JB",
    sportsTitle: "EXPLORE ALL SPORTS", dropTitle: "WEEKLY PRICE DROP",
    stats: [
      { value: "10000", suffix: "+", label: "Happy athletes" }, { value: "500", suffix: "+", label: "Products in store" },
      { value: "25", suffix: "+", label: "Sports covered" }, { value: "4.8", suffix: "★", label: "Customer rating" },
    ],
    trust: [
      { title: "Free Shipping", text: "On orders above ₹999" }, { title: "Easy Returns", text: "7-day hassle-free returns" },
      { title: "EMI Available", text: "No-cost EMI on select cards" }, { title: "Expert Advice", text: "Talk to our in-store team" },
    ],
    newsTitle: "Join the JB Sports squad", newsText: "Get early access to new stock, exclusive offers and training tips.",
    ctaEyebrow: "Ready when you are", ctaLine1: "LET'S", ctaLine2: "PLAY.",
    footerAbout: "JB Sports – the fitness & sports store. Quality gear for every game, every workout and every athlete.",
  };

  const CONTENT = {
    products: PRODUCTS,
    categories: CATEGORIES,
    hero: { eyebrow: "The fitness & sports store", line1: "GEAR UP.", line2: "LEVEL UP.", sub: "Football, cricket, badminton, gym & more. Gear built for every game." },
    announcements: ["Welcome to JB Sports 🏆", "Extra 10% off on orders Rs 5000+", "New gym & fitness stock just in", "Free Shipping on orders above Rs 999"],
    statement: "We don't just sell gear. We fuel every sprint, every set and every match, from your first game to your best one.",
    builtins: { marquee: true, newArrivals: true, statement: true, passion: true, trending: true, sports: false, drop: true, collections: true, stats: true, trust: true, newsletter: true, bigcta: true },
    home: clone(HOME),
    theme: { skin: "normal", snow: true },
    whatsapp: { enabled: true, number: "919876543210", message: "Hi JB Sports! I have a question about…" },
    sections: [
      { id: "sec-team", type: "banner", visible: true, eyebrow: "Bulk & team orders", title: "Kitting out a whole team?", text: "Jerseys, balls and shoes for clubs and schools, with up to 20% off on team orders.", cta: "Shop football", link: "#/sport/football", img: "images/best/best-2.jpg", style: "brand" },
    ],
    coupons: [
      { code: "JB10", type: "percent", value: 10, min: 0, active: true },
      { code: "XMAS10", type: "percent", value: 10, min: 0, active: true },
      { code: "FIRST200", type: "flat", value: 200, min: 1499, active: true },
    ],
  };

  const SEED_STOCK = (() => {
    const s = {};
    PRODUCTS.forEach((p, i) => (s[p.id] = 6 + ((i * 37) % 55)));
    Object.assign(s, { n2: 4, s3: 2, k3: 0, v1: 3 }); // a few low / sold-out items so stock alerts show
    return s;
  })();

  /* ---------- Demo orders (deterministic, last 60 days, slowly growing) ---------- */
  function demoOrders() {
    let seed = 42;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const names = ["Aarav Mehta", "Diya Sharma", "Kabir Nair", "Ananya Iyer", "Rohan Gupta", "Ishita Rao", "Vihaan Reddy", "Meera Pillai", "Arjun Das", "Saanvi Joshi", "Aditya Kulkarni", "Riya Menon", "Karthik Bhat", "Neha Verma", "Siddharth Jain", "Tara Fernandes"];
    const places = [["Bengaluru", "Karnataka", "560001"], ["Mumbai", "Maharashtra", "400001"], ["Chennai", "Tamil Nadu", "600001"], ["Hyderabad", "Telangana", "500001"], ["Kochi", "Kerala", "682001"], ["Pune", "Maharashtra", "411001"], ["Delhi", "Delhi", "110001"]];
    const methods = ["UPI · Google Pay", "UPI · PhonePe", "VISA •••• 4242", "MASTERCARD •••• 5100", "Net banking · HDFC Bank", "Cash on delivery"];
    const orders = [];
    const now = Date.now();
    // busier evenings and weekends, so the "when customers buy" heatmap has a real shape
    const hourPick = () => { const r = rnd(); return r < .08 ? 7 + Math.floor(rnd() * 3) : r < .35 ? 11 + Math.floor(rnd() * 4) : r < .9 ? 17 + Math.floor(rnd() * 6) : 23; };
    for (let i = 0; i < 130; i++) {
      const daysAgo = Math.floor(Math.pow(rnd(), 1.25) * 60);
      const day = new Date(now - daysAgo * 86400000);
      if ((day.getDay() === 2 || day.getDay() === 3) && rnd() < .35) continue; // quieter mid-week
      day.setHours(hourPick(), Math.floor(rnd() * 60), 0, 0);
      const date = day > new Date(now) ? new Date(now - 3600000) : day;
      const lines = [];
      const n = 1 + Math.floor(rnd() * 2.4);
      for (let j = 0; j < n; j++) {
        const p = pick(PRODUCTS);
        lines.push({ id: p.id, name: p.name, sport: p.sport, size: "", qty: 1 + (rnd() < .2 ? 1 : 0), price: p.price });
      }
      const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
      const discount = rnd() < .25 ? Math.round(subtotal * .1) : 0;
      const shipping = subtotal >= 999 ? 0 : 79;
      const name = pick(names), [city, state, pin] = pick(places);
      const status = daysAgo > 6 ? "delivered" : daysAgo > 3 ? pick(["shipped", "delivered"]) : daysAgo > 1 ? pick(["packed", "shipped"]) : pick(["placed", "packed"]);
      orders.push({
        id: "JB" + (100000 + i * 137).toString(36).toUpperCase(), date: date.toISOString(), demo: true,
        customer: { name, email: name.split(" ")[0].toLowerCase() + "@example.com", phone: "98" + String(10000000 + i * 7919).slice(0, 8), city, state, pin },
        items: lines, subtotal, discount, shipping, total: subtotal - discount + shipping,
        method: pick(methods), coupon: discount ? "JB10" : "", status,
      });
    }
    return orders.sort((a, b) => b.date.localeCompare(a.date));
  }

  /* ---------- Store traffic (visits → product views → add to cart → checkout) ----------
     The website records real events per day; demo traffic matching the demo orders is kept separately
     so "Clear demo data" can remove it. */
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function demoTraffic(orders) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const perDay = {};
    orders.forEach((o) => { const k = dayKey(new Date(o.date)); perDay[k] = (perDay[k] || 0) + 1; });
    const days = {}, products = {};
    for (let i = 0; i < 60; i++) {
      const k = dayKey(new Date(Date.now() - i * 86400000));
      const n = perDay[k] || 0;
      const views = Math.round((n + 1.2) * (38 + rnd() * 26));
      const pdp = Math.round(views * (0.42 + rnd() * 0.1));
      const cart = Math.max(n, Math.round(pdp * (0.2 + rnd() * 0.08)));
      days[k] = { views, pdp, cart, checkout: Math.max(n, Math.round(cart * (0.5 + rnd() * 0.12))) };
    }
    PRODUCTS.forEach((p, i) => (products[p.id] = 40 + ((i * 97) % 380)));
    return { days, products };
  }

  // demo = false starts a real store with no sample orders or traffic
  function seedDB({ demo = true } = {}) {
    const orders = demo ? demoOrders() : [];
    return {
      version: 4,
      incomingRev: 0,
      campaigns: [],
      content: { live: clone(CONTENT), draft: clone(CONTENT) },
      stock: clone(SEED_STOCK),
      orders,
      analytics: { days: {}, products: {}, demo: demo ? demoTraffic(orders) : { days: {}, products: {} } },
      settings: { monthlyGoal: 400000 },
      activity: [{ t: new Date().toISOString(), type: "info", msg: "Store created with the starter catalogue" }],
    };
  }

  // fill in anything an older or hand-edited store is missing, without touching real data
  function normalize(db) {
    db.version = 4;
    db.incomingRev = db.incomingRev || 0;
    db.campaigns = db.campaigns || [];
    db.stock = db.stock || {};
    db.orders = db.orders || [];
    db.activity = db.activity || [];
    db.settings = { monthlyGoal: 400000, ...(db.settings || {}) };
    db.analytics = db.analytics || {};
    db.analytics.days = db.analytics.days || {};
    db.analytics.products = db.analytics.products || {};
    db.analytics.demo = db.analytics.demo || { days: {}, products: {} };
    db.content = db.content || { live: clone(CONTENT), draft: clone(CONTENT) };
    ["live", "draft"].forEach((m) => {
      const c = (db.content[m] = db.content[m] || clone(CONTENT));
      ["products", "categories", "sections", "coupons"].forEach((k) => (c[k] = Array.isArray(c[k]) ? c[k] : []));
      c.home = { ...clone(HOME), ...(c.home || {}) };
      c.theme = c.theme || { skin: "normal", snow: true };
      c.whatsapp = c.whatsapp || clone(CONTENT.whatsapp);
      c.builtins = { ...CONTENT.builtins, ...(c.builtins || {}) };
    });
    return db;
  }

  const api = { HOME, CONTENT, SIZES: { shoe: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"], jersey: ["S", "M", "L", "XL", "XXL"], skate: ["UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10"] }, clone, dayKey, seedDB, normalize, demoOrders, demoTraffic };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.JBSeed = api;
})(typeof window !== "undefined" ? window : globalThis);
