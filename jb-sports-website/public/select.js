/* Styled dropdown lists for every <select> on the site and in the admin panel.
   The native <select> stays in place (so forms, values and validation keep working) — only its
   pop-up list is replaced with a rounded, animated, themed one. Works for selects added later too.
   Touch screens keep the phone's own picker. Add data-native to a select to opt out. */
(() => {
  if (matchMedia("(pointer: coarse)").matches) return;
  const pop = document.createElement("div");
  pop.className = "xsel-pop";
  pop.setAttribute("role", "listbox");
  pop.hidden = true;
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(pop));
  let sel = null, items = [], active = -1, typed = "", typedT;

  const usable = (el) => el?.tagName === "SELECT" && !el.multiple && !el.disabled && !("native" in el.dataset) && el.size <= 1;

  function open(s) {
    if (!document.body.contains(pop)) document.body.appendChild(pop);
    sel = s;
    items = [...s.options];
    pop.innerHTML = items.map((o, i) => `<div class="xsel-opt${o.selected ? " is-sel" : ""}${o.disabled ? " is-off" : ""}" role="option" data-i="${i}" aria-selected="${o.selected}">
      <span>${o.textContent.replace(/[<&]/g, (c) => (c === "<" ? "&lt;" : "&amp;"))}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></div>`).join("");
    active = s.selectedIndex;
    place();
    pop.hidden = false;
    pop.classList.remove("is-open");
    void pop.offsetWidth;
    pop.classList.add("is-open");
    s.classList.add("xsel-active");
    s.setAttribute("aria-expanded", "true");
    mark();
    pop.querySelector(".is-sel")?.scrollIntoView({ block: "nearest" });
  }
  function place() {
    const r = sel.getBoundingClientRect(), gap = 6, maxH = 300;
    const below = innerHeight - r.bottom - gap - 12, above = r.top - gap - 12;
    const up = below < Math.min(maxH, items.length * 42) && above > below;
    pop.style.minWidth = `${Math.max(r.width, 180)}px`;
    pop.style.left = `${Math.min(r.left, innerWidth - Math.max(r.width, 180) - 8)}px`;
    pop.style.maxHeight = `${Math.max(140, Math.min(maxH, up ? above : below))}px`;
    pop.style.top = up ? "" : `${r.bottom + gap}px`;
    pop.style.bottom = up ? `${innerHeight - r.top + gap}px` : "";
    pop.classList.toggle("is-up", up);
  }
  function close(refocus = true) {
    if (!sel) return;
    pop.classList.remove("is-open");
    pop.hidden = true;
    sel.classList.remove("xsel-active");
    sel.setAttribute("aria-expanded", "false");
    if (refocus) sel.focus({ preventScroll: true });
    sel = null;
  }
  function mark() {
    [...pop.children].forEach((el, i) => el.classList.toggle("is-active", i === active));
    pop.children[active]?.scrollIntoView({ block: "nearest" });
  }
  function choose(i) {
    const o = items[i];
    if (!o || o.disabled) return;
    const s = sel;
    const changed = s.selectedIndex !== i;
    s.selectedIndex = i;
    close();
    if (changed) { s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })); }
  }
  const step = (d) => { let i = active; do { i = Math.max(0, Math.min(items.length - 1, i + d)); } while (items[i]?.disabled && i > 0 && i < items.length - 1); active = i; mark(); };

  // open on click instead of the browser's list
  document.addEventListener("mousedown", (e) => {
    if (pop.contains(e.target)) return;
    const s = e.target.closest?.("select");
    if (usable(s) && e.button === 0) {
      e.preventDefault();
      s.focus({ preventScroll: true });
      sel === s ? close() : (close(false), open(s));
    } else if (sel) close(false);
  }, true);
  pop.addEventListener("mousemove", (e) => { const o = e.target.closest(".xsel-opt"); if (o && +o.dataset.i !== active) { active = +o.dataset.i; mark(); } });
  pop.addEventListener("mousedown", (e) => e.preventDefault());
  pop.addEventListener("click", (e) => { const o = e.target.closest(".xsel-opt"); if (o) choose(+o.dataset.i); });

  document.addEventListener("keydown", (e) => {
    if (sel) {
      if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
      else if (e.key === "Home") { e.preventDefault(); active = 0; mark(); }
      else if (e.key === "End") { e.preventDefault(); active = items.length - 1; mark(); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "Tab") close(false);
      else if (e.key.length === 1) { // type to jump
        clearTimeout(typedT); typed += e.key.toLowerCase(); typedT = setTimeout(() => (typed = ""), 600);
        const i = items.findIndex((o) => o.textContent.trim().toLowerCase().startsWith(typed));
        if (i >= 0) { active = i; mark(); }
      }
      return;
    }
    const s = e.target;
    if (usable(s) && (e.key === "Enter" || e.key === " " || (e.altKey && e.key === "ArrowDown"))) { e.preventDefault(); open(s); }
  }, true);
  addEventListener("resize", () => sel && close(false));
  addEventListener("scroll", (e) => { if (sel && !pop.contains(e.target)) place(); }, true);
})();
