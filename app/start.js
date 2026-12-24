// 封面、登入、記得看到哪裡、換新版，最後把整本書啟動
"use strict";

/* =========================================================
   封面
   ========================================================= */
function drawCover() {
  if (BOOK.open) { BOOK.open(); Save.book(); } else BOOK.fit(); // 先到書架的話，翻到這本的封面才下載畫
  const t = $("#tTitle"); if (put(t, tate(T.cover.title))) t.setAttribute("aria-label", T.cover.title + T.cover.sub);
  put($("#count"), `${stage(tripState()).join("")}<small>${esc(T.cover.sub)}</small>`);
  // 分享的連結（…/?trip=書的代號#d=1/17）：翻開後直接到那一天
  const d = T.days[jump]; put($("#jumpTo"), d ? `<div class="jumpto">分享給你的行程：${esc(d.date)} 週${esc(d.dow)} ${esc(d.title)}</div>` : "");
}
const hashDay = () => { try { const m = decodeURIComponent(location.hash).match(/^#d=(\d{1,2}\/\d{1,2})$/); return m ? T.days.findIndex(d => d.date === m[1]) : -1; } catch { return -1; } };

/* =========================================================
   登入：沒登入過的人，翻開封面時先出現這一頁；也可以用訪客模式直接進去看
   ========================================================= */
const known = () => !ON.account || Acct.logged() || store.get("guest", false);
// 需要先登入就打開登入畫面，回傳 true
function askLogin() {
  if (known()) return false;
  const gate = $("#gate");
  if (!gate.classList.contains("on")) {
    gate.innerHTML = `<div class="gate-in">${joinForm("同行的人請登入。")}
      <button class="btn txt" data-guest>先用訪客身分看看</button>
      <p class="hint">訪客能看行程、航班、清單和工具，同行名單和分帳要登入</p></div>`;
    if (here !== "cover") { dress("cover"); arrive("cover"); }
    gate.classList.add("on");
    setTimeout(() => { const n = $(".jName", gate); if (n && !n.value) n.focus(); }, 350);
  }
  return true;
}
function initGate() {
  const gate = $("#gate"), done = () => { gate.classList.remove("on"); turnTo(nextOf("cover", 1)); setTimeout(() => { gate.innerHTML = ""; }, 600); };
  gate.addEventListener("click", e => { if (e.target.closest("[data-guest]")) { store.set("guest", true); done(); } });
  window.__afterLogin = () => { if (gate.classList.contains("on")) done(); };
  // 登入表單（封面、航班、記帳共用）
  document.addEventListener("submit", e => { const f = e.target.closest(".join"); if (f) { e.preventDefault(); doJoin(f); } });
  document.addEventListener("input", e => { const f = e.target.matches(".jName") && e.target.closest(".join"); if (f && f.dataset.fresh) askNew(f, ""); });
  $("#enter").addEventListener("click", () => turnTo(nextOf("cover", 1)));
}

/* =========================================================
   打開時停在哪裡、離開時記下來
   ========================================================= */
let entered = false;
// 從封面或書架翻進書裡
function enterBook() {
  freshen(); if (entered) return;
  entered = true; Save.auto(); moreFont();
}
function initOpen() {
  jump = hashDay();
  const eatHash = () => { if (location.hash) history.replaceState(null, "", location.pathname + location.search); };
  eatHash();
  // 離開時記下看到哪裡：半小時內回來就接著看，不用再從封面進來。旅行中，封面一天只放一次（當地時間清晨四點換日）
  const j = placeNow(), dawn = Date.UTC(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate() + (j.getUTCHours() < 4 ? 0 : 1), 4) - offOf(PL.tz, Date.now());
  const leave = () => {
    const now = Date.now(), st = tripState();
    if (!isLeaf(here) || !known()) { store.set("skip", 0); return; }
    store.set("last", { at: now, id: here, y: Math.round(scrollY) });
    store.set("skip", !st.before && st.idx >= 0 ? Math.max(dawn, now + 30 * 6e4) : now + 30 * 6e4);
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); });
  addEventListener("pagehide", leave);
  if (!root.classList.contains("pick")) store.set("still", dawn); // 今天封面已經染過一次色，再看到就直接是完成的樣子
  // App 已經開著時點到分享連結
  addEventListener("hashchange", () => {
    const i = hashDay(); if (i < 0) return;
    eatHash(); closeSheet(); jump = i;
    if (isLeaf(here)) turnTo(dayId(i)); else { if (here === "shelf") turnTo("cover"); drawCover(); }
  });
  // 兩本以上又沒指定看哪本：先到書架挑。剛剛才用過：不放封面，接著看。其他時候停在封面
  const quick = root.classList.contains("nocover") && known(), l = store.get("last", null), was = l && Date.now() - l.at < 30 * 6e4 && isLeaf(l.id) ? l : null;
  const id = root.classList.contains("pick") ? "shelf" : !quick ? "cover" : jump >= 0 ? dayId(jump) : was ? was.id : "home";
  dress(id); arrive(id, id === (was && was.id) ? was.y : 0);
}

/* =========================================================
   同一本書開了兩份：主畫面打開一份、瀏覽器又開著一份，電腦上是兩個分頁。兩份存在同一個地方
   那邊存了東西，這邊馬上重新讀進來。不然手上拿著舊的，下次一存就把那邊剛記的帳蓋掉
   ========================================================= */
function catchUp() {
  const K = store.newer(); if (!K.length) return;
  // 那邊登入、登出、改名，或換了私人資料：整頁重新打開。M.me 先換掉，正在同步的看到換人了就會停下來
  if (K.some(k => ["me", "pin", "secret"].includes(k))) { M.me = store.get("me", ""); location.reload(); return; }
  HELD.forEach(f => f()); Acct.was = Acct.snapshot(); if (K.includes("itin")) moreFont();
  redrawAll(); const t = $("#tixRows"); if (t) put(t, tixRows(t.dataset.date));
}
function initTwin() {
  addEventListener("storage", e => { if (e.key === "book_look") { setLook(); redraw(); } else catchUp(); });
  addEventListener("pageshow", e => { if (e.persisted) catchUp(); }); // 按「上一頁」回來的：中間那段時間收不到通知
}

/* =========================================================
   「現在」「還有幾分」每分鐘更新一次。整個網站只有這一個計時器，手機鎖住或切到別的 App 就停，省電
   ========================================================= */
let minuteTimer = 0, dayWas = -2;
function tick(back) {
  const { idx } = tripState(), moved = idx !== dayWas; dayWas = idx;
  // 換日了：全部重寫。從背景切回來的話（手機上的 App 可能開著好幾天），順便翻到今天
  if (moved) {
    if (idx >= 0) curDay = Math.max(idx, firstDay());
    if (back && dayOf(here) >= 0 && here !== dayId(curDay)) { Turn.finish(); dress(dayId(curDay)); arrive(dayId(curDay)); }
    return redraw();
  }
  for (const id of ["home", "more", ...(idx >= 0 ? [dayId(idx)] : [])]) { fresh.delete(id); if (id === here) draw(id); }
  if (here === "home" || here === "more") freshen();
}
function everyMinute() {
  clearTimeout(minuteTimer);
  if (document.hidden) return;
  minuteTimer = setTimeout(() => { if (isLeaf(here) && !Turn.now && !sheetUp()) tick(); everyMinute(); }, 60050 - Date.now() % 60000);
}
function initClock() {
  dayWas = tripState().idx;
  document.addEventListener("visibilitychange", () => {
    everyMinute();
    if (document.hidden) { keepAwake(false); return; }
    catchUp(); // 放在背景時手機會讓它睡著，也收不到通知
    if (isLeaf(here)) { tick(true); refresh(); } else dress(here);
  });
  everyMinute();
}

/* =========================================================
   換新版：打開時用的是手機裡存的那版，新版由 sw.js 在背景抓；抓好了再重新打開一次就換上
   ========================================================= */
function initUpdate() {
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost")) return;
  const sw = navigator.serviceWorker; let old = false, asked = Date.now();
  addEventListener("load", () => sw.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
  // 正在打字、開著視窗、記帳打到一半：先不要動
  const busy = () => { readForm(); return !!(typingIn(document.body) || sheetUp() || $("#gate").classList.contains("on") || M.form.amt || M.form.note || $$(".addrow input").some(i => i.value)); };
  // 自動換只試一次，免得一直重新打開
  const swap = () => { if (sessionStorage.getItem("book_swap") !== window.APP_VER) { sessionStorage.setItem("book_swap", window.APP_VER); location.reload(); } };
  // 手機裡有版本號比這一頁新的，才是真的有新版（第一次打開，或這一頁已經是新的，就不用動）
  const look = async () => {
    if (!(await caches.keys()).some(k => /^book-v\d+$/.test(k) && k > "book-" + window.APP_VER)) return;
    old = true;
    if (!isLeaf(here) && !busy()) swap();
    else toast("網站有新版了", ["換上", () => location.reload()]);
  };
  sw.addEventListener("controllerchange", look);
  // 手機慢的時候，新版可能在這段程式跑起來以前就換好了，所以打開時也看一次
  sw.getRegistration().then(r => { if (r && r.active && !r.installing && !r.waiting) look(); }).catch(() => {});
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (old && !busy()) swap();
    else if (Date.now() - asked > 36e5) { asked = Date.now(); sw.getRegistration().then(r => r && r.update()).catch(() => {}); }
  });
}

initTurn(); initDays(); initMemo(); initFlights(); initPrep(); initMoney(); initHome(); initMore(); initTools(); initTix(); initAlbum(); initSolo(); initShelf(); initGate(); initTwin(); initClock(); initUpdate();
setLook(); updateBanners(); initOpen();
window.__ready = true; catchUp(); Save.book();
if (itinOld()) loadItin();
