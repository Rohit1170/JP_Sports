/* Stock per size. A sized product (shoe, jersey, skate) can keep a count per size under "id::SIZE".
   A size with 0 (or no entry) can't be bought. When a product has any size keys, its own "id" count is
   always the total of its sizes. Products without size keys keep a single number, as before. */
"use strict";
const Seed = require("../public/seed.js");
const { clean, UserError } = require("./config");

const sizeKey = (id, size) => `${id}::${size}`;
const tracksSizes = (stock, id) => Object.keys(stock).some((k) => k.startsWith(`${id}::`));

// keep each sized product's total equal to the sum of its sizes
function syncTotals(stock) {
  const sum = {};
  for (const [k, v] of Object.entries(stock)) {
    const i = k.indexOf("::");
    if (i > 0) sum[k.slice(0, i)] = (sum[k.slice(0, i)] || 0) + Math.max(0, +v || 0);
  }
  Object.assign(stock, sum);
}

// put items back (cancelled / unpaid orders); a negative qty takes them out again
function restock(stock, items) {
  for (const l of items) {
    const sk = sizeKey(l.id, l.size || "");
    if (l.size && sk in stock) stock[sk] = Math.max(0, stock[sk] + l.qty);
    else if (l.id in stock) stock[l.id] = Math.max(0, stock[l.id] + l.qty);
  }
  syncTotals(stock);
}

/* Checks cart lines against real products and stock (per size where the shop counts sizes).
   Returns priced lines; throws a UserError (409 with what's left) when there isn't enough. */
function checkItems(raw, products, stock, { onlyVisible = true, maxQty = 10 } = {}) {
  const items = Array.isArray(raw) ? raw : [];
  if (!items.length || items.length > 30) throw new UserError("Your cart is empty.");
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = [], need = {};
  for (const it of items) {
    const p = byId.get(clean(it?.id, 40));
    if (!p || (onlyVisible && p.status === "hidden")) throw new UserError("Something in your cart is no longer sold. Remove it and try again.", 409);
    const qty = Math.floor(+it.qty);
    if (!(qty >= 1 && qty <= maxQty)) throw new UserError(`Choose between 1 and ${maxQty} of “${p.name}”.`);
    const sizes = Seed.SIZES[p.art] || [];
    const size = sizes.length ? clean(it.size, 10) : "";
    if (sizes.length && !sizes.includes(size)) throw new UserError(`Choose a size for “${p.name}”.`);
    const key = size && tracksSizes(stock, p.id) ? sizeKey(p.id, size) : p.id;
    need[key] = (need[key] || 0) + qty;
    lines.push({ id: p.id, name: p.name, sport: p.sport, size, qty, price: p.price });
  }
  const short = {}, names = [];
  for (const [key, n] of Object.entries(need)) {
    if (!(key in stock) || stock[key] >= n) continue; // untracked products are always available
    short[key] = stock[key];
    const [id, size] = key.split("::");
    const name = byId.get(id).name, left = stock[key];
    names.push(size ? `“${name}” in size ${size} (${left > 0 ? `only ${left} left` : "sold out"})` : left > 0 ? `“${name}” (only ${left} left)` : `“${name}” (sold out)`);
  }
  if (names.length) throw new UserError(`Sorry, not enough stock for ${names.join(", ")}. Please update your cart.`, 409, { stock: short });
  return lines;
}

// takes the lines out of stock; returns the counts that changed, so pages can update
function takeStock(stock, lines) {
  const touched = new Set();
  for (const l of lines) {
    const sk = sizeKey(l.id, l.size);
    if (l.size && sk in stock) { stock[sk] = Math.max(0, stock[sk] - l.qty); touched.add(sk); }
    if (l.id in stock) { stock[l.id] = Math.max(0, stock[l.id] - l.qty); touched.add(l.id); }
  }
  syncTotals(stock);
  return Object.fromEntries([...touched].map((k) => [k, stock[k]]));
}

module.exports = { sizeKey, tracksSizes, syncTotals, restock, checkItems, takeStock };
