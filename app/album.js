// 整本存成 PDF、整份備份。都在這支手機裡做，不用網路，也不會上傳
"use strict";

/* =========================================================
   PDF：一頁畫成一張圖，再包成 PDF。A5 直的，一本書的大小
   封面、目錄、一天一頁、奧付。那天有放照片就用照片，沒有就用那天的畫
   ========================================================= */
const Album = {
  W: 1240, H: 1754, pad: 96, file: null, // A5 印出來每吋 210 點
  INK: "#16202b", DIM: "rgba(22,32,43,.72)", LINE: "rgba(38,44,50,.32)",

  /* ---------- 寫字 ---------- */
  font(size, body) { return `400 ${size}px ${this.face[body ? 1 : 0]}`; },
  // 直書：一個字一個字往下寫。兩位數以內擠一格；英文、長數字、破折號整個轉橫。回傳寫到多低
  tate(g, text, x, y, size) {
    g.save(); g.font = this.font(size); g.textAlign = "center"; g.textBaseline = "middle";
    for (const t of bits(text, /(\d+|[A-Za-z][A-Za-z.'’&\- ]*)/)) {
      if (!/^([A-Za-z]|\d{3}|[ー—–～〜（）()「」…]$)/.test(t)) { if (t !== " ") g.fillText(t, x, y + size / 2); y += size * (t === " " ? .4 : 1.08); continue; }
      const w = g.measureText(t).width; g.save(); g.translate(x, y + w / 2); g.rotate(Math.PI / 2); g.fillText(t, 0, 0); g.restore(); y += w + size * .1;
    }
    g.restore(); return y;
  },
  // 直書標題：分成幾欄，一欄比一欄低一點，從右邊排到左邊。高 height、寬 width 放不下就把字縮小。回傳最左邊在哪裡
  title(g, text, right, top, height, size, width) {
    const ps = parts(text); while (size > 26 && (size * (1 + (ps.length - 1) * 1.34) > width || ps.some((p, i) => (p.length + i * 1.1) * size * 1.08 > height))) size -= 2;
    ps.forEach((p, i) => this.tate(g, p, right - size * (.5 + i * 1.34), top + i * size * 1.1, size));
    return right - size * (1 + (ps.length - 1) * 1.34);
  },
  // 橫的一段字：太長就換行，最多 rows 行。回傳下一行的位置
  words(g, text, x, y, width, size, rows, body = true) {
    g.font = this.font(size, body); g.textAlign = "left"; g.textBaseline = "alphabetic";
    const lines = [""]; let full = false;
    for (const w of bits(text, /([A-Za-z\d][A-Za-z\d.,:'’\-]*)/)) {
      const n = lines.length - 1; if (g.measureText(lines[n] + w).width <= width || !lines[n] || /[，。、；：！？）」]/.test(w)) lines[n] += w; else if (n + 1 < rows) lines.push(w.trim()); else { full = true; break; }
    }
    if (full) lines[rows - 1] = this.clip(g, lines[rows - 1], width, true);
    lines.forEach(s => { y += size * 1.62; g.fillText(s, x, y); });
    return y;
  },
  // 太長就截掉，後面加「…」。must：還有字沒寫完，一定要加
  clip(g, s, width, must) {
    if (!must && g.measureText(s).width <= width) return s;
    const a = glyphs(s); while (a.length > 1 && g.measureText(a.join("") + "…").width > width) a.pop();
    return a.join("") + "…";
  },

  /* ---------- 一張紙 ---------- */
  sheet(tone) {
    const c = this.cv, g = c.getContext("2d"), { W, H } = this; c.width = W; c.height = H; g.imageSmoothingQuality = "high";
    g.fillStyle = tone || "#ece2c7"; g.fillRect(0, 0, W, H);
    if (this.fiber) { g.globalCompositeOperation = "soft-light"; g.fillStyle = g.createPattern(this.fiber, "repeat"); g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
    g.fillStyle = this.INK; return g;
  },
  // 頁碼在下面正中間，左邊是書名
  foot(g, no) {
    const { W, H, pad } = this; g.fillStyle = this.DIM; g.font = this.font(28); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(cn(no), W / 2, H - 64);
    g.font = this.font(22, true); g.textAlign = "left"; g.fillText(bookName(BOOK), pad, H - 64); g.fillStyle = this.INK;
  },
  async image(src) { const im = new Image(); im.src = src; try { await im.decode(); return im; } catch { return null; } },
  // 裁成剛好蓋滿：ax、ay 是要露出哪一塊（0～1）
  cover(g, im, x, y, w, h, ax = .5, ay = .5) {
    const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k;
    g.drawImage(im, (im.naturalWidth - sw) * ax, (im.naturalHeight - sh) * ay, sw, sh, x, y, w, h);
  },

  /* ---------- 四種頁 ---------- */
  async front() {
    const { W, H } = this, g = this.sheet(TONES[BOOK.cover] && TONES[BOOK.cover][1]), im = await this.image(printSrc(BOOK.cover)), [ax, ay] = ((BOOK.at || [])[0] || "50% 0").split(" ").map(s => parseFloat(s) / 100);
    if (im) this.cover(g, im, 0, 0, W, H, ax, ay);
    g.globalCompositeOperation = "multiply"; g.fillStyle = "#1c1712";
    const ps = parts(T.cover.title), size = Math.min(200, 1180 / Math.max(...ps.map((p, i) => p.length + i * .8)));
    ps.forEach((p, i) => this.tate(g, p, W - 84 - size * (.5 + i * 1.12), 150 + i * size * .8, size));
    this.tate(g, T.cover.sub, 108, 172, 52); this.tate(g, `${cnYear(T.departAt.slice(0, 4))}年`, 188, 172, 46);
    g.globalCompositeOperation = "source-over";
  },
  contents() {
    const { W, H, pad } = this, k = PAGE_PRINTS.home, g = this.sheet((TONES[k] || [])[1]), n = T.days.length, top = Math.max(470, Math.min(900, H - 170 - n * 100)), row = Math.min(100, (H - top - 170) / n), size = Math.min(34, row * .42), low = top - 90;
    // 天數少就把畫放大。畫的下半部淡掉，接到紙上
    if (this.homePic) this.cover(g, this.homePic, 0, 0, W, low, .5, parseFloat(((PRINTS[k] || {}).at || "50% 60%").split(" ")[1]) / 100);
    const veil = g.createLinearGradient(0, low * .55, 0, low), tone = (TONES[k] || [])[1] || "#ece2c7"; veil.addColorStop(0, tone + "00"); veil.addColorStop(1, tone);
    if (this.homePic) { g.fillStyle = veil; g.fillRect(0, low * .55, W, low * .45 + 2); }
    g.fillStyle = this.INK; g.font = this.font(58); g.textAlign = "left"; g.fillText("目錄", pad, top - 40);
    T.days.forEach((d, i) => {
      const y = top + row * i; g.strokeStyle = this.LINE; g.lineWidth = 1.5; g.beginPath(); g.moveTo(pad, y); g.lineTo(W - pad, y); g.stroke();
      const base = y + row * .62; g.textAlign = "left"; g.font = this.font(size); g.fillText(d.date, pad, base);
      g.font = this.font(size * .74, true); g.fillStyle = this.DIM; g.fillText(d.dow, pad + size * 2.7, base); g.fillStyle = this.INK;
      g.font = this.font(size); g.fillText(this.clip(g, dayInfo(d).title, W - pad * 2 - size * 7), pad + size * 4.2, base); g.textAlign = "right"; g.fillText(cn(i + 1), W - pad, base);
    });
    g.textAlign = "left";
  },
  async day(d, i) {
    const { W, H, pad } = this, k = DAY_PRINTS[d.date], g = this.sheet((TONES[k] || [])[1]), m = Memo.of(d.date), wide = W - pad * 2, top = 210, L = dayItems(d).filter(it => it.type === "spot" || it.type === "food");
    let im = null, url = "", print = false;
    if (m.p) { try { const b = await Memo.box.get(m.p); if (b) { url = URL.createObjectURL(new Blob([b], { type: "image/jpeg" })); im = await this.image(url); } } catch {} }
    if (!im && k) { im = await this.image(printSrc(k)); print = !!im; }
    // 日期
    g.font = this.font(64); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(d.date, pad, 158);
    const w = g.measureText(d.date).width; g.font = this.font(28, true); g.fillStyle = this.DIM; g.fillText(`週${d.dow}　第${cn(i + 1)}天`, pad + w + 22, 156); g.fillStyle = this.INK;
    // 照片：直的放左邊，標題在右邊；橫的放滿，標題在下面。都不裁切
    let y = top, left = wide, titleTop = top;
    if (im) {
      const tall = im.naturalHeight > im.naturalWidth * 1.05;
      // 直的：先留位置給那句話和去過的地方，其他都給照片
      const rest = H - top - 130 - (print ? 40 : 12) - (m.t ? 22 + Math.ceil(glyphs(m.t).length / 28) * 59 : 0) - (L.length ? 52 + L.length * 48 : 0), mw = tall ? 770 : wide, mh = tall ? Math.min(1000, Math.max(820, rest)) : 840, s = Math.min(mw / im.naturalWidth, mh / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s;
      if (!print) { g.fillStyle = "#fbf6e8"; g.fillRect(pad - 12, top - 12, iw + 24, ih + 24); g.strokeStyle = this.LINE; g.lineWidth = 1.5; g.strokeRect(pad - 12, top - 12, iw + 24, ih + 24); }
      g.drawImage(im, pad, top, iw, ih); g.fillStyle = this.INK; y = top + ih + (print ? 0 : 12);
      if (print) { const p = printInfo(k); g.font = this.font(22, true); g.fillStyle = this.DIM; g.fillText(`${p.by}〈${shortTitle(p)}〉`, pad, y + 36); g.fillStyle = this.INK; y += 40; }
      if (tall) left = wide - iw - 52; else titleTop = y + 56; // left 先借來記：直書標題有多寬的位置
    }
    if (url) URL.revokeObjectURL(url);
    left = this.title(g, dayInfo(d).title, W - pad, titleTop, titleTop > top ? H - titleTop - 150 : 1000, 74, titleTop > top ? wide * .5 : left) - 56;
    const room = titleTop > top ? left - pad : wide; // 橫的照片：字要讓開右邊的標題
    // 一句話，再來是那天去的地方
    if (m.t) y = this.words(g, m.t, pad, y + 22, room, 36, 3, true);
    const y0 = y + 48, line = 48, rows = Math.max(1, Math.floor((H - 130 - y0) / line)), cols = L.length > rows && room > 700 ? 2 : 1, cw = room / cols;
    L.slice(0, rows * cols).forEach((it, j) => {
      const per = Math.max(rows, Math.ceil(L.length / cols)), cx = pad + Math.floor(j / Math.min(per, rows)) * cw, cy = y0 + (j % Math.min(per, rows)) * line;
      g.font = this.font(24, true); g.fillStyle = this.DIM; g.textAlign = "left"; if (it.t !== "—") g.fillText(it.t, cx, cy + 30);
      g.fillStyle = this.INK; g.font = this.font(27); g.fillText(this.clip(g, it.text, cw - 124), cx + 92, cy + 31);
    });
    this.foot(g, i + 1);
  },
  back() {
    const { W, H, pad } = this, g = this.sheet((TONES[PAGE_PRINTS.more] || [])[1]), by = [...new Set([BOOK.cover, ...Object.values(DAY_PRINTS)].map(k => (printInfo(k) || {}).by).filter(Boolean))], n = Memo.count();
    const rows = [["書名", T.title], ["日期", BOOK.when], n ? ["留念", `${n} 天`] : null, by.length ? ["畫", `${by.join("、")}（${T.printFrom.name}等地收藏，公有領域）`] : null, ["製作", today().replace(/-/g, ".")]].filter(Boolean);
    let y = H - 260 - rows.length * 78; g.strokeStyle = this.INK; g.lineWidth = 2;
    g.beginPath(); g.moveTo(pad, y - 20); g.lineTo(W - pad, y - 20); g.stroke();
    rows.forEach(([a, b]) => { g.font = this.font(26, true); g.fillStyle = this.DIM; g.textAlign = "left"; g.fillText(a, pad, y + 42); g.fillStyle = this.INK; const z = this.words(g, b, pad + 130, y, W - pad * 2 - 130, 27, 2); y = Math.max(y + 66, z + 26); });
    g.beginPath(); g.moveTo(pad, y + 8); g.lineTo(W - pad, y + 8); g.stroke();
  },

  /* ---------- 包成 PDF（1.4 版，每頁一張滿版的 JPEG） ---------- */
  pack(pics) {
    const out = [], at = [], w = 419.53, h = 595.28; let n = 0;
    const add = (...xs) => xs.forEach(x => { out.push(x); n += typeof x === "string" ? x.length : x.size; }); // 字串都只有英數，一個字一個位元組
    const obj = (...xs) => { at.push(n); add(`${at.length} 0 obj\n`, ...xs, "\nendobj\n"); };
    const hex = s => "<FEFF" + [...Array(s.length)].map((_, i) => s.charCodeAt(i).toString(16).padStart(4, "0")).join("").toUpperCase() + ">";
    add("%PDF-1.4\n", new Blob([new Uint8Array([37, 226, 227, 207, 211, 10])]));
    obj("<</Type/Catalog/Pages 2 0 R/PageLayout/SinglePage>>");
    obj(`<</Type/Pages/Count ${pics.length}/Kids[${pics.map((_, i) => `${4 + i * 3} 0 R`).join(" ")}]>>`);
    obj(`<</Title ${hex(T.title)}/Creator ${hex("旅遊書")}>>`);
    pics.forEach((p, i) => {
      const id = 4 + i * 3, draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
      obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</P ${id + 2} 0 R>>>>/Contents ${id + 1} 0 R>>`);
      obj(`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
      obj(`<</Type/XObject/Subtype/Image/Width ${this.W}/Height ${this.H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.size}>>\nstream\n`, p, "\nendstream");
    });
    const x = n; add(`xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${at.length + 1}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF\n`);
    return new File(out, `${bookName(BOOK).replace(/[\\/:*?"<>|・\s]+/g, "-")}-${T.departAt.slice(0, 4)}.pdf`, { type: "application/pdf" });
  },
  async make() {
    const run = this.run = {}, css = getComputedStyle(root), pics = [], ink = this.cv = document.createElement("canvas");
    const jobs = [() => this.front(), () => this.contents(), ...T.days.map((d, i) => () => this.day(d, i)), () => this.back()];
    const show = html => { const el = $("#albumGo"); if (this.run !== run || !el || !sheetUp()) return false; el.innerHTML = html; return true; }; // 視窗關掉、或又重新開始做：這一次就停
    this.file = null; this.face = [css.getPropertyValue("--disp"), css.getPropertyValue("--body")];
    try {
      show(`<p>正在準備</p><div class="bar"><i style="width:0"></i></div>`);
      await Promise.all([moreFont(), document.fonts && document.fonts.load(this.font(40), T.title + "目錄奧付")]).catch(() => {});
      this.fiber = await this.image("images/paper.webp"); this.homePic = PAGE_PRINTS.home ? await this.image(printSrc(PAGE_PRINTS.home)) : null;
      for (let i = 0; i < jobs.length; i++) {
        if (!show(`<p>正在做第 ${i + 1} 頁，共 ${jobs.length} 頁</p><div class="bar"><i style="width:${i / jobs.length * 100}%"></i></div>`)) return;
        await jobs[i](); pics.push(await new Promise((ok, no) => ink.toBlob(b => b ? ok(b) : no(), "image/jpeg", .86)));
      }
      this.file = this.pack(pics);
      show(`<p>做好了，${jobs.length} 頁，${mb(this.file)}。</p><button class="btn pri full" data-album="give">${canGive(this.file) ? "存起來或傳給別人" : "下載"}</button>`);
    } catch { show(`<p class="neg">做到一半停了，可能是手機記憶體不夠。關掉其他 App 再試一次。</p><button class="btn full" data-album="make">再試一次</button>`); }
    finally { ink.width = ink.height = 0; if (this.run === run) this.cv = this.homePic = this.fiber = null; }
  }
};
// 拆成一塊一塊：word 抓到的（英文、數字）整個留著，其他一個字一塊。表情符號由好幾個碼組成，不能拆散
const glyphs = s => window.Intl && Intl.Segmenter ? [...new Intl.Segmenter("zh", { granularity: "grapheme" }).segment(s)].map(x => x.segment) : [...s];
const bits = (s, word) => String(s ?? "").split(word).flatMap((x, i) => i % 2 ? [x] : glyphs(x));
const cnYear = y => [...String(y)].map(c => c === "0" ? "〇" : CN[+c]).join("");
const mb = f => f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1e3))} KB`;
function openAlbum() {
  const n = Memo.count(), k = T.days.length;
  openSheet(`${sheetHead("存成 PDF", "封面、目錄、一天一頁，A5 大小，可以拿去印")}
    <p>${n ? `有留念的 ${n} 天放你的照片和那句話${n < k ? `，其他 ${k - n} 天放那天的畫` : ""}。` : "你還沒有放照片，每一天會先用那天的畫。"}在手機裡做，不會上傳。</p>
    <div id="albumGo"><button class="btn pri full" data-album="make">開始做</button></div>`);
}

/* =========================================================
   整份備份：帳、清單、票券、留念、緊急卡存成一個檔案，換手機時放回去
   登入用的名字和密碼不會放進去
   ========================================================= */
const Backup = {
  KEYS: OWN_KEYS.filter(k => k !== "secret" || ON.secret), file: null,
  async save() {
    this.file = null;
    openSheet(`${sheetHead("備份", "存成一個檔案，換手機時放回去")}<p>裡面有帳、清單、${Tix.list.length ? `票券 ${Tix.list.length} 張、` : ""}${Memo.count() ? `留念 ${Memo.count()} 天、` : ""}${ON.safe ? "緊急卡、" : ""}緊急聯絡。${ON.secret ? "也有住宿和航班，不要傳給別人。" : ""}</p><div id="backGo"><p class="hint mt">正在整理</p></div>`);
    const keep = {}; this.KEYS.forEach(k => { const v = store.get(k, null); if (v != null) keep[k] = v; });
    const out = [JSON.stringify({ app: "travel-book", v: 1, book: BOOK.id, at: new Date().toISOString(), keep }).slice(0, -1)]; let lost = 0;
    const put64 = async (name, box, ids) => {
      out.push(`,"${name}":{`); let first = true;
      for (const id of ids) { let b = null; try { b = await box.get(id); } catch {} if (!b) { lost++; continue; } out.push(`${first ? "" : ","}${JSON.stringify(id)}:"`, (await dataUrl(new Blob([b]))).split(",")[1], `"`); first = false; }
      out.push("}");
    };
    await put64("photos", Memo.box, Object.values(Memo.all).map(m => m.p).filter(Boolean)); await put64("tickets", Tix.box, Tix.list.filter(t => t.img).map(t => t.id)); out.push("}");
    this.file = new File(out, `${bookName(BOOK).replace(/[\\/:*?"<>|・\s]+/g, "-")}-備份-${today()}.json`, { type: "application/json" });
    const el = $("#backGo"); if (el) el.innerHTML = `${lost ? `<p class="neg mt">有 ${lost} 張圖在手機裡找不到，沒有放進去。</p>` : ""}<button class="btn pri full" data-album="keep">${canGive(this.file) ? "存起來或傳給自己" : "下載"}（${mb(this.file)}）</button>`;
  },
  // 選好檔案：先說裡面有什麼，按了才放回去
  data: null,
  async read(file) {
    let d = null; try { d = JSON.parse(await file.text()); } catch {}
    if (d && !d.book && Array.isArray(d.personal)) d = { book: BOOK.id, keep: d }; // 以前只有帳的那種備份
    if (!d || typeof d.keep !== "object" || !d.keep) return toast("這不是備份檔");
    if (d.book !== BOOK.id) { const b = BOOKS.find(x => x.id === d.book); return toast(`這份是${b ? `《${b.title}》` : "另一本"}的備份，要到那本的附錄放回去`); }
    this.data = d; const k = d.keep, n = x => (Array.isArray(x) ? x : Object.keys(x || {})).length, has = [n(k.personal) && `帳 ${n(k.personal)} 筆`, n(k.tix) && `票券 ${n(k.tix)} 張`, n(k.memo) && `留念 ${n(k.memo)} 天`, k.lists && !Acct.logged() && "清單"].filter(Boolean);
    openSheet(`${sheetHead("放回備份", d.at ? `${stamp(Date.parse(d.at))} 存的` : "")}<p>裡面有${has.join("、") || "一些設定"}。</p>
      <p class="hint mt">帳、票券、留念會跟手機裡的合在一起，不會重複；同一天都有留念，留手機裡的。${k.lists ? Acct.logged() ? "清單跟著帳號走，不會動。" : "清單會換成備份那時候的樣子。" : ""}</p>
      <button class="btn pri full" data-album="back">放回去</button>`);
  },
  async back() {
    const { keep: k, photos = {}, tickets = {} } = this.data, str = (s, n) => String(s ?? "").slice(0, n), num = x => +x || 0;
    const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, b = $("[data-album=back]"); b.classList.add("busy");
    const put = (key, v) => { if (!store.set(key, v)) throw new Error("full"); };
    try {
      // 檔案可能壞掉或被改過：只收看得懂的欄位。先把圖都放進手機，再一口氣加進清單
      const tix = [], memo = {}, have = new Set(M.personal.map(r => r.id)), more = (Array.isArray(k.personal) ? k.personal : []).filter(r => r && r.id && r.amount > 0 && !have.has(r.id)).map(r => ({
        id: str(r.id, 40), date: /^\d{4}-\d\d-\d\d$/.test(r.date) ? r.date : today(), amount: num(r.amount), currency: r.currency === HOME.code ? HOME.code : CUR.code,
        category: CATS.includes(r.category) ? r.category : "其他", note: str(r.note, 40), createdAt: num(r.createdAt)
      }));
      for (const t of Array.isArray(k.tix) ? k.tix : []) {
        if (!t || !/^\w+$/.test(t.id) || [...Tix.list, ...tix].some(x => x.id === t.id)) continue;
        if (tickets[t.id]) await Tix.box.put(t.id, bin(tickets[t.id]));
        tix.push({ id: t.id, name: str(t.name, 40), date: str(t.date, 5), memo: str(t.memo, 120), img: !!tickets[t.id] });
      }
      for (const d of T.days) {
        const m = (k.memo || {})[d.date]; if (!m || Memo.all[d.date]) continue;
        const pic = /^\w+$/.test(m.p) && photos[m.p] && num(m.w) > 0 && num(m.h) > 0; if (pic) await Memo.box.put(m.p, bin(photos[m.p]));
        const one = { ...(m.t ? { t: str(m.t, WORDS) } : {}), ...(pic ? { p: m.p, w: num(m.w), h: num(m.h), th: /^data:image\/jpeg;base64,[\w+/=]+$/.test(m.th) ? m.th : "" } : {}) };
        if (one.t || one.p) memo[d.date] = one;
      }
      if (more.length) { M.personal = [...M.personal, ...more]; put("personal", M.personal); }
      put("tix", Tix.list = [...Tix.list, ...tix]); put("memo", Memo.all = { ...memo, ...Memo.all });
      if (k.sosNote && !store.get("sosNote", "")) put("sosNote", str(k.sosNote, 300));
      if (k.card && !cardFilled()) put("card", Object.fromEntries(CARD_KEYS.map(x => [x, str(k.card[x], 160)])));
      // 有登入的人，清單和設定跟著帳號走
      if (!Acct.logged()) {
        if (k.lists && Object.keys(LKEYS).every(x => Array.isArray(k.lists[x]))) {
          const L = {}; for (const x in LKEYS) L[x] = k.lists[x].filter(i => i && i.id && i.text).map(i => ({ id: str(i.id, 40), text: str(i.text, 300) }));
          put("lists", { ...L, seen: Array.isArray(k.lists.seen) ? k.lists.seen.map(String) : newLists().seen });
          put("checks", Object.fromEntries(Object.entries(k.checks || {}).filter(x => x[1] === true)));
        }
        for (const x of ["rate", "budget"]) if (num(k[x]) > 0) put(x, num(k[x]));
        if (k.group === "all" || GIDS.includes(k.group)) put("group", k.group);
      }
      if (ON.secret && k.secret && k.secret.book === BOOK.id && !store.get("secret", null)) put("secret", k.secret);
      keepData(); try { sessionStorage.book_said = "放回去了"; } catch {}
      location.reload();
    } catch { b.classList.remove("busy"); toast("放到一半停了，可能是手機空間不夠"); }
  }
};
function initAlbum() {
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-album]"); if (!b) return; const k = b.dataset.album;
    if (k === "make") Album.make(); else if (k === "give") giveFile(Album.file); else if (k === "keep") giveFile(Backup.file); else Backup.back();
  });
  document.addEventListener("change", e => { const f = e.target; if (f.matches("[data-restore]") && f.files[0]) { Backup.read(f.files[0]); f.value = ""; } });
  try { const s = sessionStorage.book_said; if (s) { sessionStorage.removeItem("book_said"); toast(s); } } catch {}
}
