/* JB Sports — motion & interaction layer.
   One requestAnimationFrame loop drives every scroll effect by writing CSS variables
   (fx.css turns them into transforms). Mouse-only extras (cursor, magnets, tilt) are
   skipped on touch screens, and everything is skipped for reduced-motion users. */
(() => {
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const headH = () => $("#header").offsetHeight;

  /* ---------- Dark / light mode, with a circular reveal from the toggle ---------- */
  const modeBtn = $("#modeToggle");
  // dark mode swaps in the dark-background logo: original-colour emblem and a white wordmark (emblem-dark.png, wordmark-dark.png)
  const logoImgs = $$(".header img, .drawer__logo, .checkout__logo");
  function swapLogos(dark) {
    logoImgs.forEach((img) => {
      const src = img.getAttribute("src");
      const next = dark ? src.replace(/(emblem|wordmark)\.png$/, "$1-dark.png") : src.replace(/-dark\.png$/, ".png");
      if (next !== src) img.setAttribute("src", next);
    });
  }
  swapLogos(html.dataset.mode === "dark");
  // mode is "light", "dark" or "system" (follow the device setting)
  const systemDark = matchMedia("(prefers-color-scheme: dark)");
  function setMode(mode) {
    const dark = mode === "system" ? systemDark.matches : mode === "dark";
    if (dark) html.dataset.mode = "dark"; else delete html.dataset.mode;
    swapLogos(dark);
    modeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    try { mode === "system" ? localStorage.removeItem("jb-mode") : localStorage.setItem("jb-mode", mode); } catch {}
    dispatchEvent(new CustomEvent("jb:mode", { detail: mode }));
  }
  // change with a circular reveal spreading from the element that was clicked
  function switchMode(mode, fromEl = modeBtn) {
    if (!document.startViewTransition || reduce) { setMode(mode); return; }
    const r = fromEl.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => setMode(mode)).ready.then(() => {
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(.2,.8,.2,1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(() => {}); // the browser skips the animation when the tab is hidden; the mode still changes
  }
  systemDark.addEventListener("change", () => { try { if (!localStorage.getItem("jb-mode")) setMode("system"); } catch {} });
  window.JBMode = { set: switchMode, get: () => { try { return localStorage.getItem("jb-mode") || "system"; } catch { return "system"; } } };
  modeBtn.setAttribute("aria-label", html.dataset.mode === "dark" ? "Switch to light mode" : "Switch to dark mode");
  modeBtn.addEventListener("click", () => switchMode(html.dataset.mode === "dark" ? "light" : "dark"));

  /* ---------- Rolling nav labels ---------- */
  $$(".nav__item > a").forEach((a) => {
    const t = a.textContent.trim();
    a.innerHTML = `<span class="roll"><span class="roll__inner"><span>${t}</span><span aria-hidden="true">${t}</span></span></span>`;
  });

  /* ---------- Statement: wrap each word so it can light up ---------- */
  const ACCENT = new Set(["sprint", "set", "match", "best"]);
  const words = [];
  $$("[data-words]").forEach((p) => {
    p.innerHTML = p.textContent.trim().split(/\s+/).map((w) => {
      const bare = w.toLowerCase().replace(/[^a-z]/g, "");
      return `<span class="w${ACCENT.has(bare) ? " w--accent" : ""}">${w}</span>`;
    }).join(" ");
    words.push(...$$(".w", p));
  });

  /* ---------- Hero dot field ----------
     A grid of dots that slowly "breathes"; dots near the cursor swell, glow in the brand colours
     and drift aside; clicking (or tapping) sends a ripple through the field, and gentle ripples play on
     their own when nobody is moving the mouse. Colours follow light/dark mode and the active skin. */
  (() => {
    const cv = $("#heroField");
    if (!cv) return;
    const host = cv.closest(".cine__sticky"), cineEl = cv.closest(".cine"), ctx = cv.getContext("2d");
    const GAP = innerWidth < 760 ? 24 : 30, RADIUS = 170;
    const rgb = (c = "") => {
      c = c.trim();
      if (c[0] === "#") { if (c.length === 4) c = "#" + [...c.slice(1)].map((x) => x + x).join(""); const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
      const m = c.match(/\d+/g); return m ? m.slice(0, 3).map(Number) : [17, 17, 17];
    };
    const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
    let W = 0, H = 0, dots = [], ripples = [], col = {}, lastMove = -1e9, lastAuto = 0;
    const mouse = { x: 0, y: 0, on: false };
    const readColors = () => {
      const cs = getComputedStyle(html);
      col = { ink: rgb(cs.getPropertyValue("--ink")), a: rgb(cs.getPropertyValue("--blue")), b: rgb(cs.getPropertyValue("--orange")) };
    };
    function size() {
      const r = host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      for (let y = GAP / 2; y < H; y += GAP) for (let x = GAP / 2; x < W; x += GAP) dots.push({ x, y, ox: 0, oy: 0, s: 0 });
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      ripples = ripples.filter((r) => t - r.t0 < 2400);
      // fine lines from the cursor to the closest dots
      if (mouse.on) {
        ctx.lineWidth = 1;
        for (const d of dots) {
          const px = d.x + d.ox, py = d.y + d.oy, dist = Math.hypot(px - mouse.x, py - mouse.y);
          if (dist > 105) continue;
          const [r, g, b] = mix(col.a, col.b, d.x / W);
          ctx.strokeStyle = `rgba(${r},${g},${b},${((1 - dist / 105) * 0.35).toFixed(3)})`;
          ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(px, py); ctx.stroke();
        }
      }
      for (const d of dots) {
        let tx = 0, ty = 0, glow = 0;
        const wave = reduce ? 0.5 : (Math.sin(d.x * 0.011 + d.y * 0.017 - t * 0.0011) + 1) / 2;
        if (mouse.on) {
          const dx = d.x - mouse.x, dy = d.y - mouse.y, dist = Math.hypot(dx, dy);
          if (dist < RADIUS && dist > 0) { const f = (1 - dist / RADIUS) ** 2; glow = f; tx += (dx / dist) * f * 16; ty += (dy / dist) * f * 16; }
        }
        for (const r of ripples) {
          const age = (t - r.t0) / 1000, front = age * 480, dx = d.x - r.x, dy = d.y - r.y, dist = Math.hypot(dx, dy) || 1;
          const band = 1 - Math.abs(dist - front) / 56;
          if (band > 0) { const k = band * (1 - age / 2.4) * r.power; glow = Math.max(glow, k); tx += (dx / dist) * k * 11; ty += (dy / dist) * k * 11; }
        }
        d.ox += (tx - d.ox) * 0.18; d.oy += (ty - d.oy) * 0.18; d.s += (glow - d.s) * 0.22;
        const brand = mix(col.a, col.b, d.x / W);
        const [r, g, b] = mix(col.ink, brand, Math.min(1, d.s * 1.8));
        ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(0.95, 0.1 + wave * 0.1 + d.s * 1.1).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x + d.ox, d.y + d.oy, 1.05 + wave * 0.35 + d.s * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function loop(t) {
      // only animate while the top of the hero is on screen
      const p = parseFloat(cineEl.style.getPropertyValue("--p")) || 0;
      if (p < 0.55) {
        if (t - lastMove > 3500 && t - lastAuto > 2800) {
          ripples.push({ x: W * (0.2 + Math.random() * 0.6), y: H * (0.12 + Math.random() * 0.45), t0: t, power: 0.55 });
          lastAuto = t;
        }
        draw(t);
      }
      requestAnimationFrame(loop);
    }
    host.addEventListener("pointermove", (e) => {
      const r = host.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = e.pointerType === "mouse";
      lastMove = performance.now();
    }, { passive: true });
    host.addEventListener("pointerleave", () => (mouse.on = false));
    host.addEventListener("pointerdown", (e) => {
      if (e.target.closest("a, button, input, .cine__media")) return;
      const r = host.getBoundingClientRect();
      ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t0: performance.now(), power: 1 });
      lastMove = performance.now();
    });
    readColors(); size();
    setInterval(readColors, 700); // picks up mode / skin changes
    addEventListener("resize", () => { size(); if (reduce) draw(0); });
    if (reduce) draw(0); else requestAnimationFrame(loop);
  })();

  /* ---------- Count-up numbers ---------- */
  const countUp = (el) => {
    const end = parseFloat(el.dataset.count), dec = +(el.dataset.decimals || 0), suf = el.dataset.suffix || "";
    const fmt = (v) => v.toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
    if (reduce) { el.textContent = fmt(end); return; }
    const t0 = performance.now(), dur = 1600;
    const step = (t) => {
      const k = clamp((t - t0) / dur);
      el.textContent = fmt(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const counter = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { countUp(en.target); counter.unobserve(en.target); }
  }), { threshold: 0.6 });
  $$("[data-count]").forEach((el) => counter.observe(el));

  if (reduce) {
    html.classList.add("no-motion");
    words.forEach((w) => w.classList.add("is-lit"));
    return; // no scroll-driven motion, cursor, magnets or tilt
  }

  /* ---------- Scroll-driven sections ---------- */
  const cine = $(".cine"), statement = $(".statement"), panels = $$(".panel");
  const phone = matchMedia("(max-width: 760px)");
  const hs = $(".hscroll"), track = $("#hTrack"), bar = $("#scrollProgress");
  let vh = innerHeight, head = headH(), hsTravel = 0;

  // progress through a tall section whose child is sticky under the header: 0 at pin, 1 at release
  const pinProgress = (el) => {
    const r = el.getBoundingClientRect();
    return clamp((head - r.top) / Math.max(1, r.height - (vh - head)));
  };
  function layout() {
    vh = innerHeight; head = headH();
    if (hs && track) {
      if (phone.matches) { hsTravel = 0; hs.style.height = ""; track.style.removeProperty("--x"); }   // phones: a normal swipeable row, not pinned
      else {
        hsTravel = Math.max(0, track.scrollWidth - innerWidth);
        hs.style.height = `${hsTravel + vh}px`; // vertical distance = sideways distance
      }
    }
  }

  /* Marquee rows: duplicate content for a seamless loop; speed follows scroll velocity */
  const rows = $$(".mega-marquee__row").map((row) => {
    row.appendChild(row.firstElementChild.cloneNode(true));
    return { row, dir: +row.dataset.dir, x: 0, w: 0 };
  });
  let lastY = scrollY, velocity = 0, scrollDir = 1;

  function frame() {
    const y = scrollY;
    const dy = y - lastY; lastY = y;
    velocity += (dy - velocity) * 0.15;
    if (Math.abs(dy) > 0.5) scrollDir = Math.sign(dy);

    const docH = document.documentElement.scrollHeight - vh;
    bar.style.transform = `scaleX(${docH > 0 ? y / docH : 0})`;

    if (cine) {
      const p = pinProgress(cine);
      cine.style.setProperty("--p", p.toFixed(4));
      cine.style.setProperty("--m", clamp((p - 0.06) / 0.72).toFixed(4));
    }
    if (statement && words.length) {
      if (phone.matches) {
        // phones: the statement isn't pinned; each word lights up as it passes 70% of the way up the screen
        words.forEach((w) => w.classList.toggle("is-lit", w.getBoundingClientRect().top < vh * 0.7));
      } else {
        const lit = Math.round(clamp((pinProgress(statement) - 0.05) / 0.8) * words.length);
        words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
      }
    }
    panels.forEach((p, i) => {
      const next = panels[i + 1];
      const c = next ? clamp(1 - (next.getBoundingClientRect().top - head) / (vh - head)) : 0;
      p.style.setProperty("--c", c.toFixed(4));
    });
    if (hs && track && !phone.matches) {
      const p = pinProgress(hs);
      track.style.setProperty("--x", `${(-p * hsTravel).toFixed(1)}px`);
      hs.style.setProperty("--hp", p.toFixed(4));
    }
    const speed = (0.7 + Math.min(Math.abs(velocity) * 0.35, 14)) * scrollDir;
    rows.forEach((r) => {
      r.w = r.w || r.row.firstElementChild.offsetWidth;
      r.x -= speed * r.dir;
      if (r.x <= -r.w) r.x += r.w;
      if (r.x > 0) r.x -= r.w;
      r.row.style.transform = `translate3d(${r.x.toFixed(1)}px,0,0)`;
    });
    requestAnimationFrame(frame);
  }
  layout();
  addEventListener("resize", () => { layout(); rows.forEach((r) => (r.w = 0)); });
  addEventListener("load", layout);
  requestAnimationFrame(frame);

  if (!finePointer) return; // the rest is mouse-only

  /* ---------- Custom cursor ---------- */
  html.classList.add("has-cursor");
  const cursor = $(".cursor"), dot = $(".cursor__dot"), ring = $(".cursor__ring"), label = $(".cursor__ring b");
  let mx = -100, my = -100, rx = -100, ry = -100;
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  (function follow() {
    rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
    dot.style.transform = `translate(${mx}px,${my}px)`;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
    requestAnimationFrame(follow);
  })();
  document.addEventListener("pointerover", (e) => {
    const t = e.target;
    const view = t.closest("[data-cursor=view], .card__media");
    const go = t.closest("[data-cursor=go]");
    cursor.classList.toggle("is-view", !!view);
    cursor.classList.toggle("is-go", !view && !!go);
    cursor.classList.toggle("is-hover", !view && !go && !!t.closest("a, button, label, input, select, .size, .tab"));
    label.textContent = go ? "GO" : "VIEW";
  });
  addEventListener("pointerdown", () => cursor.classList.add("is-down"));
  addEventListener("pointerup", () => cursor.classList.remove("is-down"));
  document.addEventListener("pointerleave", () => { mx = my = -100; });

  /* ---------- Magnetic buttons ---------- */
  $$(".magnetic").forEach((el) => {
    const zone = el.closest(".bigcta__link") || el;
    zone.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      el.classList.add("is-pulling");
      el.style.transform = `translate(${dx * 0.3}px, ${dy * 0.3}px)`;
    });
    zone.addEventListener("pointerleave", () => { el.classList.remove("is-pulling"); el.style.transform = ""; });
  });

  /* ---------- 3D tilt with glare on product photos ---------- */
  let tilted = null;
  document.addEventListener("pointermove", (e) => {
    const m = e.target.closest(".card__media");
    if (tilted && tilted !== m) { tilted.classList.remove("is-tilting"); tilted.style.removeProperty("--rx"); tilted.style.removeProperty("--ry"); tilted = null; }
    if (!m) return;
    const r = m.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    m.style.setProperty("--ry", `${((px - 0.5) * 14).toFixed(2)}deg`);
    m.style.setProperty("--rx", `${((0.5 - py) * 12).toFixed(2)}deg`);
    m.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    m.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    m.classList.add("is-tilting"); tilted = m;
  }, { passive: true });
})();
