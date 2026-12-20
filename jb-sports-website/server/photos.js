/* Uploaded photos are saved as files (data/photos/<hash>.jpg) and the store keeps only their address
   (/photos/<hash>.jpg). Before this, photos were kept inside the store data as text: every admin save sent
   all of them, twice (draft and live), until saves went over the size limit and stopped reaching the website.
   Photos still stored that way are moved out to files when the server starts and on every admin save. */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { config } = require("./config");

const DIR = path.join(config.DATA_DIR, "photos");
fs.mkdirSync(DIR, { recursive: true });
const URL_PREFIX = "/photos/";
const MAX_BYTES = 5 * 1024 * 1024;
const DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;
// check the file itself, not just what the browser said it was
const MAGIC = { jpeg: [0xff, 0xd8, 0xff], png: [0x89, 0x50, 0x4e, 0x47], webp: [0x52, 0x49, 0x46, 0x46] };
const EXT = { jpeg: "jpg", png: "png", webp: "webp" };

/* Saves one data: URL as a file and returns its address. The name is the content's hash, so the same
   photo uploaded twice is stored once, and the file never changes (browsers may cache it for a year). */
function saveDataUrl(dataUrl) {
  const m = DATA_URL_RE.exec(String(dataUrl || ""));
  if (!m) throw new Error("That isn't a JPEG, PNG or WebP image.");
  const buf = Buffer.from(m[2], "base64");
  if (!buf.length || buf.length > MAX_BYTES) throw new Error("That photo is too large (5 MB at most).");
  if (!MAGIC[m[1]].every((b, i) => buf[i] === b)) throw new Error("That file isn't a real image.");
  const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 24) + "." + EXT[m[1]];
  const file = path.join(DIR, name);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file + ".tmp", buf);
    fs.renameSync(file + ".tmp", file);
  }
  return URL_PREFIX + name;
}

/* Walks any part of the store and replaces embedded photos with file addresses. Skips the UPI scanner
   (payments.qrImg), which the checkout shows as-is. Returns how many photos were moved out. */
function externalize(node, skip = new Set(["qrImg"])) {
  let n = 0;
  const walk = (obj) => {
    if (!obj || typeof obj !== "object") return;
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (typeof v === "string") {
        if (!skip.has(k) && v.startsWith("data:image/")) {
          try { obj[k] = saveDataUrl(v); n++; } catch { /* leave anything unreadable as it was */ }
        }
      } else walk(v);
    }
  };
  walk(node);
  return n;
}

module.exports = { DIR, URL_PREFIX, saveDataUrl, externalize };
