// 準備：待辦、待買、行李，還有「帶出國」
"use strict";

/* =========================================================
   待辦、待買、行李清單：可以新增、刪除，存在這支手機，登入後跟著帳號走
   ========================================================= */
// seen：trip.js 的 LIST_ADDS 補過哪些。跟清單存在一起，換裝置也不會漏補或重複補
const addKey = a => a.once || a.id;
const LKEYS = { todo: "待辦", shopping: "待買", bag: "行李" };
const newLists = () => ({ todo: T.todo.map(x => ({ ...x })), shopping: T.shopping.map(x => ({ ...x })), bag: T.bag.map(x => ({ ...x })), seen: (T.LIST_ADDS || []).map(addKey) });
const LISTS = {}; let CHECKS;
hold(() => {
  Object.assign(LISTS, store.load("lists", null) || newLists()); CHECKS = store.load("checks", {});
  if (!LISTS.bag) LISTS.bag = newLists().bag; // 以前存的清單還沒有行李這一張
});
const allItems = () => Object.keys(LKEYS).flatMap(k => LISTS[k]);
// 把新版補上的項目加進清單（每筆只補一次）；有補到東西回傳 true。沒有紀錄的舊清單，當作 old 的那幾筆已經有了
function addNewItems(before) {
  if (!LISTS.seen) LISTS.seen = before || (T.LIST_ADDS || []).filter(a => a.old).map(addKey);
  let changed = false;
  (T.LIST_ADDS || []).forEach(a => {
    if (LISTS.seen.includes(addKey(a))) return;
    LISTS.seen.push(addKey(a)); changed = true;
    const src = (T[a.list] || []).find(x => x.id === a.id), dst = LISTS[a.list];
    if (!src || !dst) return;
    const have = dst.find(x => x.id === a.id);
    if (a.edit) { if (have) have.text = src.text; }
    else if (!have) dst[a.top ? "unshift" : "push"]({ ...src });
  });
  return changed;
}
// 這裡不標記「有新改動」：登入的人等雲端的清單下載後再補（Acct.apply），才不會用這台的舊清單蓋掉雲端
if (addNewItems(store.get("listAdds", null))) store.set("lists", LISTS);
// 手機上一次看一張（先看還沒打完勾的），電腦三張排在一起
let listTab = Object.keys(LKEYS).find(k => LISTS[k].some(x => !CHECKS[x.id])) || "todo";
function listTabs() {
  put($("#ltabs"), Object.entries(LKEYS).map(([k, t]) => `<button data-l="${k}" class="${k === listTab ? "on" : ""}" aria-pressed="${k === listTab}">${t}<small>${LISTS[k].filter(x => CHECKS[x.id]).length}/${LISTS[k].length}</small></button>`).join(""));
  $$("#prep .ck").forEach(el => el.classList.toggle("on", el.dataset.k === listTab));
}
function renderPrep() {
  $$("#prep .ck").forEach(el => {
    const key = el.dataset.k, list = LISTS[key];
    put($(".sec", el), `${LKEYS[key]}清單<small>${list.filter(x => CHECKS[x.id]).length} / ${list.length}</small>`);
    put($(".rows", el), list.length ? list.map(x => `<div class="ckrow"><label><input type="checkbox" data-id="${esc(x.id)}" ${CHECKS[x.id] ? "checked" : ""}><span>${esc(x.text).replace(/[a-z\d-]+(\.[a-z\d-]+)+/gi, m => m.length < 25 ? `<span class="url">${m}</span>` : m)}</span></label><button class="x" data-del="${key}:${esc(x.id)}" aria-label="刪除「${esc(x.text)}」">${X}</button></div>`).join("") : `<div class="empty">清單是空的</div>`);
  });
  listTabs(); if (window.__ready) updateBanners();
}
function initPrep() {
  const save = () => store.set("lists", LISTS), pg = $("#prep");
  // 每張清單的架子只做一次，之後只重寫項目：「新增一項」打到一半的字才會留著
  $$(".ck", pg).forEach(el => { const k = el.dataset.k; el.innerHTML = `<h3 class="sec"></h3><div class="rows"></div><form class="addrow" data-add="${k}"><input class="in" maxlength="60" placeholder="新增一項" aria-label="新增到${LKEYS[k]}清單"><button class="btn sm" type="submit">加入</button></form>`; });
  renderPrep();
  pg.addEventListener("change", e => {
    const id = e.target.dataset.id; if (!id) return;
    CHECKS[id] = e.target.checked; store.set("checks", CHECKS); renderPrep();
    // 這張清單剛好全部打勾
    const key = Object.keys(LKEYS).find(k => LISTS[k].some(x => x.id === id));
    if (key && CHECKS[id] && LISTS[key].every(x => CHECKS[x.id])) toast({ todo: "待辦都完成了", shopping: "要買的都買齊了", bag: "行李都裝好了" }[key]);
  });
  pg.addEventListener("submit", e => {
    const f = e.target.closest("[data-add]"); if (!f) return;
    e.preventDefault();
    const inp = $("input", f), text = inp.value.trim(); if (!text) return;
    LISTS[f.dataset.add].push({ id: "u" + uid(), text }); inp.value = ""; save(); renderPrep(); inp.focus();
  });
  pg.addEventListener("click", e => {
    if (e.target.closest("[data-save]")) return void Save.run();
    if (e.target.closest("#hideInst")) { store.set("hideInstall", true); $("#installHint").innerHTML = ""; return; }
    const l = e.target.closest("[data-l]"); if (l) { listTab = l.dataset.l; listTabs(); return; }
    const b = e.target.closest("[data-del]"); if (!b) return;
    const [key, id] = b.dataset.del.split(":"), at = LISTS[key].findIndex(x => x.id === id), item = LISTS[key][at], was = CHECKS[id];
    if (!item) return;
    LISTS[key] = LISTS[key].filter(x => x.id !== id); delete CHECKS[id];
    store.set("checks", CHECKS); save(); renderPrep();
    toast(`刪掉了「${item.text.length > 14 ? item.text.slice(0, 13) + "…" : item.text}」`, ["復原", () => {
      if (LISTS[key].some(x => x.id === id)) return;
      LISTS[key] = [...LISTS[key].slice(0, at), item, ...LISTS[key].slice(at)];
      if (was) { CHECKS[id] = was; store.set("checks", CHECKS); }
      save(); renderPrep();
    }]);
  });
  // 加到主畫面提示（手機才顯示；已經是 App 模式就不用）
  const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches, phone = matchMedia("(pointer: coarse)").matches;
  if (phone && !standalone && !store.get("hideInstall", false)) {
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent), line = /\bLine\//.test(navigator.userAgent); // 在 LINE 裡面打開的沒辦法加到主畫面
    $("#installHint").innerHTML = `<div class="inst"><img src="images/apple-touch-icon.png" alt="">
      <div>${line ? `<b>改用手機的瀏覽器</b><p>現在是在 LINE 裡面，沒網路時打不開。<a href="${linkTo()}">用瀏覽器打開</a>，再加到主畫面。</p>` : `<b>加到主畫面，像 App 一樣用</b><p>${ios ? "Safari 下方點「分享」→「加入主畫面」。" : "瀏覽器選單 →「加到主畫面」或「安裝應用程式」。"}沒網路時也打得開行程。</p>`}</div>
      <button class="x" id="hideInst" aria-label="關閉">${X}</button></div>`;
  }
}

/* =========================================================
   帶出國：先把畫和字型存進手機，到了當地打開就不用再下載
   文字、行程、會話卡本來就跟著網站一起存好了（sw.js 的 CORE），這裡存的是圖
   ========================================================= */
const Save = {
  busy: false, fail: false,
  ok: "caches" in window && "serviceWorker" in navigator,
  prints: [...new Set([...Object.values(PAGE_PRINTS), ...Object.values(DAY_PRINTS)])],
  small: [...new Set(Object.values(DAY_PRINTS))].map(smallSrc), // 目錄上的小圖
  // 字型的 CSS 裡面寫的才是真正的字型檔
  fontFiles: css => [...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]),
  // 這個檔案存過了沒。只看自己存的（book- 開頭的）：同一個網域的別的網站也會存一樣的字型，但是沒網路時這裡拿不到那邊的
  async kept() {
    const mine = (await caches.keys()).filter(k => k.startsWith("book-"));
    return async u => { for (const cacheName of mine) { const r = await caches.match(u, { cacheName, ignoreVary: true }).catch(() => {}); if (r) return r; } };
  },
  // 還沒存進手機的檔案
  async missing(ks) {
    const all = [...$$("link[data-font]").map(l => l.href), ...(Object.values(PRINTS).some(p => p.snow) ? ["images/snow.webp"] : []), coverSrc(BOOK), ...this.small, ...ks.flatMap(k => [printSrc(k), skySrc(k)])], out = [], kept = await this.kept();
    for (const f of all) {
      const r = await kept(f); let has = !!r;
      if (has && /googleapis/.test(f)) for (const u of this.fontFiles(await r.text())) if (!await kept(u)) has = false;
      if (!has) out.push(f);
    }
    return out;
  },
  // 等 sw.js 開始幫忙存檔（第一次打開網站時要等一下）
  ready: () => navigator.serviceWorker.controller ? null : Promise.race([new Promise(r => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true })), new Promise((_, no) => setTimeout(no, 15000))]),
  // 這本的資料和封面（現在看的那個方向），停在書架上就是每一本的小封面。sw.js 只會先存每本都用得到的檔案，第一次打開時這些要另外請它存（瀏覽器剛下載過，不會再用一次流量）
  async book() {
    if (!this.ok) return;
    try { await this.ready(); const kept = await this.kept(); for (const f of [...BOOK.files, ...(BOOK.open ? [] : [$("#cover .c").currentSrc || printSrc(BOOK.cover), skySrc(BOOK.cover)]), ...(here === "shelf" ? SHOWN.map(coverSrc) : [])]) if (!await kept(f)) await (await fetch(f)).blob(); window.__kept = true; } catch {}
  },
  // 一次抓完，網路只忙一下子。抓下來的檔案由 sw.js 存起來
  async run(ks = this.prints) {
    if (!this.ok || this.busy) return;
    this.busy = true; this.fail = false; this.show();
    try {
      await this.ready();
      const got = await Promise.allSettled((await this.missing(ks)).map(async f => {
        const r = await fetch(f); if (!r.ok) throw 0;
        if (/googleapis/.test(f)) for (const u of this.fontFiles(await r.text())) await (await fetch(u)).blob();
        else await r.blob();
      }));
      this.fail = got.some(x => x.status === "rejected");
    } catch { this.fail = true; }
    this.busy = false; this.show();
  },
  // 翻開書以後在背景自動存：出發前全部存好；旅行中只存今天和明天的，其他的翻到那天才下載。手機開了省數據就不自動存
  auto() {
    const c = navigator.connection || {}, st = tripState();
    if (!this.ok || st.after || c.saveData || /2g/.test(c.effectiveType || "")) return;
    const ks = st.before ? this.prints : [st.idx, st.idx + 1].map(i => T.days[i] && DAY_PRINTS[T.days[i].date]).filter(Boolean);
    setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(() => this.run(ks)) : this.run(ks)), 4000);
  },
  // 要一個一個問手機存了沒，所以只在看得到「準備」這一頁、或正要翻過去的時候做
  async show(on = here === "prep") {
    if (!on) return;
    const n = this.ok ? (await this.missing(this.prints)).length : 0;
    const say = !this.ok ? "這個瀏覽器不能存，沒有網路時會打不開。換成 Safari 或 Chrome，再加到主畫面就可以。"
      : this.busy ? `正在把畫存進手機，大約 ${(this.prints.length * .09 + this.small.length * .01 + .05).toFixed(1)} MB，十幾秒就好。`
      : n ? `${this.fail ? "剛才網路不穩，還" : "還"}有 ${n} 個圖檔沒存。有 Wi-Fi 的時候存好，到${PL.name}就不用再下載。` : "都存好了。行程、住宿地址、會話卡、緊急電話、路線圖和每天的畫，沒有網路也打得開。";
    put($("#saveBox"), `<h3 class="sec">帶出國</h3><p>${say}</p>${this.ok && n && !this.busy ? `<div class="row2"><button class="btn" data-save>現在存好</button></div>` : ""}
      <p class="hint">${inSafari ? "iPhone 要從主畫面打開網站再按，在 Safari 裡存的，主畫面那邊用不到。<br>" : ""}要有網路的只有：天氣、匯率、同步記帳，還有在 Google 地圖上查路線。</p>`);
  }
};
