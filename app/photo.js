// 照片：先縮小，再存進手機（IndexedDB）。票券和留念共用
"use strict";

// 一個名字一個盒子：票券是 tix-書的代號，留念是 pho-書的代號
const Box = name => ({
  db: null,
  async tx(mode, fn, again) {
    try {
      this.db = this.db || await new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore("img"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
      return await new Promise((ok, no) => { const t = this.db.transaction("img", mode), q = fn(t.objectStore("img")); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
    } catch (e) { this.db = null; if (again) throw e; return this.tx(mode, fn, true); } // iPhone 放在背景久了會把連線切斷，重連一次就好
  },
  get(id) { return this.tx("readonly", s => s.get(id)); },
  put(id, buf) { return this.tx("readwrite", s => s.put(buf, id)); },
  drop(id) { return this.tx("readwrite", s => s.delete(id)).catch(() => {}); }
});
// 畫到畫布上，存成 JPEG。cut 有給就裁成那個比例（寬／高），沒給就是整張
async function toJpeg(im, long, q, cut) {
  const w = im.naturalWidth, h = im.naturalHeight, sw = cut ? Math.min(w, h * cut) : w, sh = cut ? Math.min(h, w / cut) : h, k = Math.min(1, long / Math.max(sw, sh));
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, "image/jpeg", q)); if (!b) throw new Error("toBlob");
  return { blob: b, w: c.width, h: c.height };
}
// 把選好的檔案讀成一張圖，用完就放掉
async function withPhoto(file, fn) {
  const url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try { await im.decode(); return await fn(im); } finally { URL.revokeObjectURL(url); }
}
const dataUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
// 請瀏覽器不要自己清掉存在這裡的東西
const keepData = () => { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); };
