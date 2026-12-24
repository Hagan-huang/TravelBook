// 留念：每天一張照片、一句話。只存在這支手機，不會上傳
"use strict";

/* =========================================================
   字和小圖存在 localStorage（memo），照片存在手機的 IndexedDB（pho-書的代號）
   memo 的樣子：{ "1/13": { t: 一句話, p: 照片的編號, w, h: 照片大小, th: 目錄上那張小圖 } }
   ========================================================= */
const WORDS = 60; // 一句話最多幾個字：直書剛好排在照片旁邊
const Memo = {
  all: {}, box: Box("pho-" + BOOK.id), urls: {}, busy: "",
  of(date) { return this.all[date] || {}; },
  count() { return T.days.filter(d => this.all[d.date]).length; },
  // 還沒寫的第一天，都寫了就回到第一天
  next() { return Math.max(0, T.days.findIndex(d => !this.all[d.date])); },
  // 存進手機。空間滿了就維持原來的樣子，回傳 false
  set(date, m) {
    const was = this.all[date], put1 = x => { if (x && (x.t || x.p)) this.all[date] = x; else delete this.all[date]; };
    put1(m); const ok = store.set("memo", this.all);
    if (!ok) put1(was);
    redraw(); return ok;
  },

  /* ---------- 書頁上的樣子 ---------- */
  html(d) {
    const m = this.of(d.date), tall = m.h >= m.w * 1.2, at = esc(d.date);
    const shape = Math.min(2.8, Math.max(.5, m.w / m.h)).toFixed(3); // 很長的截圖、全景照：頁面上只露出中間，點開看整張
    const pic = m.p ? `<button class="mm-p" data-memo="view" data-date="${at}" style="aspect-ratio:${shape}" aria-label="看 ${at} 的照片">${this.img(m.p)}</button>` : "";
    const say = m.t ? `<button class="mm-t" data-memo="words" data-date="${at}" aria-label="改這句話：${esc(m.t)}"><span aria-hidden="true">${m.p && tall ? tcy(m.t) : esc(m.t)}</span></button>` : "";
    const add = [m.p ? "" : `<label class="btn sm${this.busy === d.date ? " busy" : ""}"><span>${this.busy === d.date ? "正在存" : "放一張照片"}</span><input type="file" accept="image/*" class="vh" data-memofile="${at}"></label>`, m.t ? "" : `<button class="btn sm" data-memo="words" data-date="${at}">寫一句話</button>`].join("");
    return `<h3 class="sec">留念</h3>${pic || say ? `<div class="mm${m.p ? tall ? " tall" : " wide" : ""}">${pic}${say}</div>` : `<p class="hint">一張照片、一句話，只存在這支手機，不會上傳。</p>`}${add ? `<div class="row2">${add}</div>` : ""}`;
  },
  // 照片等到翻到那頁才從手機裡拿出來；拿過一次就直接放，重寫頁面時才不會閃一下
  img(key, more = ' alt=""') { return `<img ${this.urls[key] ? `src="${this.urls[key]}" decoding="sync"` : `data-key="${esc(key)}"`}${more}>`; },
  async url(key) { if (!this.urls[key]) { const b = await this.box.get(key); if (b) this.urls[key] = URL.createObjectURL(new Blob([b], { type: "image/jpeg" })); } return this.urls[key]; },
  hang(el) {
    $$("img[data-key]:not([src])", el).forEach(async im => {
      let u = ""; try { u = await this.url(im.dataset.key); } catch {}
      if (u) im.src = u; else im.replaceWith(Object.assign(document.createElement("span"), { textContent: `照片不見了，可能是瀏覽器清掉了。${im.closest(".phov") ? "可以換一張" : "點這裡重放一張"}` }));
    });
    const m = $(".mm.tall", el); if (m) sizes.observe(m);
  },
  // 直的照片旁邊排不下這句話（字多、螢幕窄）：改成橫的，放在照片下面
  fit(m) {
    const t = $(".mm-t span", m); m.classList.remove("flat");
    if (t) m.classList.toggle("flat", t.getBoundingClientRect().left < $(".mm-p", m).getBoundingClientRect().right + 9);
  },

  /* ---------- 放照片、寫字 ---------- */
  async photo(date, file) {
    const old = this.of(date);
    this.busy = date; if (dayOf(here) >= 0) draw(here);
    try {
      const [big, small] = await withPhoto(file, async im => [await toJpeg(im, 1600, .82), await toJpeg(im, 208, .62, 3 / 4)]), key = uid();
      await this.box.put(key, await big.blob.arrayBuffer());
      const th = await dataUrl(small.blob); this.busy = "";
      if (!this.set(date, { ...this.of(date), p: key, w: big.w, h: big.h, th })) { this.box.drop(key); return; }
      keepData(); if (old.p) this.undo("換成新的照片了", date, old, old.p); else toast("放好了");
      if (sheetUp()) closeSheet();
    } catch { this.busy = ""; if (dayOf(here) >= 0) draw(here); toast("這張照片放不進去，可能是手機空間不夠，或檔案打不開"); }
  },
  // 可以復原的時間過了，才把照片真的刪掉
  undo(msg, date, was, key) {
    const kill = key && setTimeout(() => { this.box.drop(key); URL.revokeObjectURL(this.urls[key]); delete this.urls[key]; }, 9000);
    toast(msg, ["復原", () => { const now = this.of(date).p; clearTimeout(kill); this.set(date, was); if (now && now !== was.p) this.box.drop(now); }]);
  },
  words(date) {
    const d = T.days.find(x => x.date === date), t = this.of(date).t || "";
    openSheet(`${sheetHead("一句話", `${esc(date)} 週${esc(d.dow)}`)}<form id="memoForm" data-date="${esc(date)}"><textarea class="in" name="t" rows="3" maxlength="${WORDS}" aria-label="這天的一句話" placeholder="例如：今天走了兩萬步，晚餐特別好吃">${esc(t)}</textarea>
      <p class="hint mt">最多 ${WORDS} 個字。${t ? "清空再存，就是刪掉。" : ""}</p><button class="btn pri full" type="submit">寫好了</button></form>`);
    const a = $("#memoForm textarea"); a.focus(); a.setSelectionRange(t.length, t.length);
  },
  save(f) {
    const { date } = f.dataset, was = this.of(date), t = f.elements.t.value.replace(/\s*\n\s*/g, " ").trim();
    if (t !== (was.t || "") && !this.set(date, { ...was, t })) return; // 沒存進去：視窗留著，寫好的字還在
    closeSheet(); if (was.t && !t) this.undo("刪掉了這句話", date, was);
  },

  /* ---------- 看大張、傳給別人 ---------- */
  file: null, // 先準備好，按「傳給別人」的時候才來得及（手機規定要按了馬上傳）
  async view(date) {
    const m = this.of(date), d = T.days.find(x => x.date === date), at = esc(date);
    openSheet(`${sheetHead(`${at} 週${esc(d.dow)}`, esc(dayInfo(d).title))}<div class="phov">${this.img(m.p, ` alt="${at} 的照片" style="aspect-ratio:${m.w}/${m.h}"`)}${m.t ? `<p>${esc(m.t)}</p>` : ""}</div>
      <div class="row2"><button class="btn pri" data-memo="share" data-date="${at}">傳給別人</button><label class="btn"><span>換一張</span><input type="file" accept="image/*" class="vh" data-memofile="${at}"></label><button class="btn txt" data-memo="drop" data-date="${at}">刪除</button></div>`);
    this.hang($("#sheet")); this.file = null;
    let b = null; try { b = await this.box.get(m.p); } catch {}
    if (b) this.file = new File([b], `${BOOK.id}-${date.replace("/", "-")}.jpg`, { type: "image/jpeg" }); else { const x = $("#sheet [data-memo=share]"); if (x) x.remove(); }
  },
  share(date) {
    if (this.file) giveFile(this.file, this.of(date).t); else toast("照片還沒讀好，再按一次");
  },
  drop(date) { const { p, w, h, th, ...rest } = this.of(date), was = this.of(date); closeSheet(); this.set(date, rest); this.undo("照片刪掉了", date, was, p); }
};
hold(() => { Memo.all = store.load("memo", {}); });
function initMemo() {
  document.addEventListener("click", e => { const b = e.target.closest("[data-memo]"); if (b) Memo[b.dataset.memo](b.dataset.date); });
  document.addEventListener("change", e => { const f = e.target, at = f.dataset.memofile; if (at && f.files[0]) { Memo.photo(at, f.files[0]); f.value = ""; } });
  document.addEventListener("submit", e => { if (e.target.id === "memoForm") { e.preventDefault(); Memo.save(e.target); } });
}
