// 共用：小工具、日期、提示、視窗
"use strict";

// T：這趟旅行（trip.js）　PL：當地資料（place.js）　BOOK：書架上的這一本（open.js 決定的）
const T = window.TRIP, PL = window.PLACE;
const CUR = PL.money, HOME = PL.homeMoney; // 當地的錢、家裡的錢
const root = document.documentElement;
for (const k of ["groups", "flights", "flightDates", "stays", "taxi", "todo", "shopping", "bag"]) if (!T[k]) T[k] = [];
for (const k of ["cities", "phrases", "sos", "tips"]) if (!PL[k]) PL[k] = [];

/* =========================================================
   存在手機裡的東西
   ========================================================= */
// 名字：每本分開，只有紙色、夜色是整個書架共用
const keyOf = k => (k === "look" ? "book_" : BOOK.id + "_") + k;
const SYNC_KEYS = ["personal", "lists", "checks", "rate", "budget", "group"]; // 跟著帳號走的，登入後存到 Google 試算表（account.js 的 Acct）
const OWN_KEYS = [...SYNC_KEYS, "memo", "tix", "sosNote", "card", "secret"];  // 自己寫的、放的。備份檔裡就是這些
const store = {
  raw(k) { try { return localStorage.getItem(keyOf(k)); } catch { return null; } },
  get(k, d) { try { const v = this.raw(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  // 存進去了回傳 true。沒有存進去是 false，自己寫的東西會說一聲
  set(k, v) {
    const s = JSON.stringify(v); let ok = true;
    try { localStorage.setItem(keyOf(k), s); if (k in this.was) this.was[k] = s; }
    catch (e) { ok = false; if (OWN_KEYS.includes(k) || k === "pending") setTimeout(() => toast(e.name === "SecurityError" ? "這個瀏覽器不讓網站存東西，關掉就不見了" : "手機空間滿了，剛才的沒有存進去")); }
    if (!store._applying && ON.account && SYNC_KEYS.includes(k) && window.__acctDirty) window.__acctDirty();
    return ok;
  },
  // 帳、清單、票券這些，讀進來以後就一直拿在手上用。這種用 load 讀，寫在 hold 裡面
  // was 記著每一樣最後的樣子。跟手機裡的不一樣，就是同一本書還開著另一份，那邊又存過了（start.js 的 catchUp）
  was: {},
  load(k, d) { this.was[k] = this.raw(k); return this.get(k, d); },
  newer() { return Object.keys(this.was).filter(k => { const v = this.raw(k); return v != null && v !== this.was[k]; }); }
};
// 打開時讀一次；另一份又存過的話，每一個都再讀一次
const HELD = [], hold = f => { HELD.push(f); f(); };

// 一個人旅行：住宿、航班、試算表網址不放在公開的檔案裡，只存在自己手機（solo.js 的「私人資料」）。有存的話在這裡補進來
{
  const s = store.load("secret", null);
  // 檔案寫壞了也不能讓整本書打不開：該是清單的要真的是清單
  if (s) { for (const k of ["stays", "flights", "flightDates", "taxi"]) if (Array.isArray(s[k])) T[k] = s[k]; if (typeof s.SHEET_URL === "string") T.SHEET_URL = s.SHEET_URL; if (s.airports && typeof s.airports === "object") T.airports = s.airports; root.classList.add("own"); if (s.itin && Array.isArray(s.itin.items)) { window.ITIN_SNAPSHOT = s.itin; root.classList.add("own-days"); } }
}

// 功能開關：照人數和資料決定。某一趟想要不一樣，在 trip.js 寫 use，例如 use: { safe: true }
const SOLO = T.people === 1;
const ON = {
  account: !SOLO && !!T.SHEET_URL,                 // 登入、帳號同步、團體分帳、登記航班（要接試算表才有）
  groups: T.groups.length > 1,                     // 分組走，可以切換看誰的行程
  flights: T.flights.length > 0,
  map: !!(window.GEO && (window.GEO.places || []).length), // 路線圖
  fx: CUR.code !== HOME.code,                      // 兩種錢：匯率、換算
  wx: PL.cities.length > 0,                        // 天氣、日出日落
  phrases: PL.phrases.length > 0,                  // 會話卡
  tips: PL.tips.length > 0,                        // 旅遊須知
  safe: SOLO,                                      // 報平安、給醫護看的緊急卡
  secret: SOLO,                                    // 住宿、航班只存在手機
  ...T.use
};
// 沒有的功能整塊收起來（style/base.css 的 .no-…）
for (const k in ON) root.classList.toggle("no-" + k, !ON[k]);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let toastTimer;
// act：[按鈕上的字, 按了要做的事]，例如刪掉以後可以復原
function toast(msg, act) {
  const t = $("#toast"); t.textContent = msg; t.classList.toggle("act", !!act);
  if (act) { const b = document.createElement("button"); b.type = "button"; b.textContent = act[0]; b.onclick = () => { t.classList.remove("show"); act[1](); }; t.append(b); }
  t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), act ? 8000 : Math.max(2200, String(msg).length * 80));
}
const mapUrl = q => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
// 刪除用的叉叉。其他地方都用字，不用圖示
const X = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4l16 16M20 4 4 20"/></svg>`;
// 把檔案交給使用者：手機打開「分享」的選單（可以存起來，也可以傳給別人），電腦直接下載。要在按下去的當下呼叫，手機才會准
function saveFile(file) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const canGive = file => matchMedia("(pointer: coarse)").matches && !!navigator.canShare && navigator.canShare({ files: [file] });
function giveFile(file, text) {
  if (canGive(file)) navigator.share({ files: [file], ...(text ? { text } : {}) }).catch(e => { if (e.name !== "AbortError") saveFile(file); });
  else saveFile(file);
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// 使用者是不是正在這一塊裡面打字
const typingIn = el => { const a = document.activeElement; return !!(el && a && a.matches("input:not([type=checkbox]),textarea,select") && el.contains(a)); };
// 重寫一塊內容。用鍵盤或讀螢幕的人剛按的那個按鈕也會被換掉，寫完把焦點放回同一個位置
const FOCI = "button,a[href],input[type=checkbox]";
function fill(el, html) {
  const at = $$(FOCI, el).indexOf(document.activeElement);
  el._html = html; el.innerHTML = html;
  const l = at < 0 ? [] : $$(FOCI, el); if (l.length) l[Math.min(at, l.length - 1)].focus({ preventScroll: true });
}
// 內容有變才重寫，手指正要按的按鈕才不會被換掉；使用者正在裡面打字也先不動
function put(el, html) {
  if (!el || el._html === html || typingIn(el)) return false;
  fill(el, html); return true;
}
// 「7 分」「約 2 小時」這種不要拆成兩行
const nb = s => esc(s).replace(/(\d) (?=[^\sA-Za-z\d])/g, "$1\u00a0").replace(/約 (?=\d)/g, "約\u00a0");
// 地名不要被切成兩半：只在箭頭、標點後面和括號前面換行（樣式是 .kw，一段真的太長還是會照常換行）
// 外文名字（Spa World）不拆開，太長的才在字和字之間換行；跟中文之間可以換行。只有一個字的（T1、JR）跟著旁邊的中文走，後面的時間（17:15）不算名字
// \u2060 是看不見的連接符號，讓「＋」「・」留在上一行的結尾，不要跑到下一行開頭
const NAME = /( ?)(\p{Script=Latin}[\p{Script=Latin}\d'’.-]*(?: (?!\d+:)[\p{Script=Latin}\d][\p{Script=Latin}\d'’.-]*)+)( ?)/gu;
const brk = s => `<span class="kw">${nb(s).replace(NAME, (_, a, n, z) => `${a && "\u0001"}${n.length < 16 ? n.replace(/ /g, "\u00a0") : n}${z && "\u0001"}`).replace(/ →/g, "\u00a0→").replace(/([^\x00-\x7f]) (?=[A-Za-z\d])|([A-Za-z\d]) (?=[^\x00-\x7f])/g, "$1$2\u00a0").replace(/(\S)([・＋])/g, "$1\u2060$2").replace(/([・→＋，、；：）」])(\s?)(?=[^・→＋，、；：）」\s])|(?=[（「])/g, "$1$2<wbr>").replace(/\u0001/g, " ")}</span>`;

/* =========================================================
   日期：當地時間、家裡的時間、現在是旅行的哪個階段
   ========================================================= */
const YEAR = +T.departAt.slice(0, 4);
// 那個時區在某一刻比標準時間快多少（有夏令時間的地方也會對）。同一刻鐘問過就不重算
const tzFmt = {}, tzOff = {};
function offOf(tz, ms) {
  const key = tz + Math.floor(ms / 9e5); if (key in tzOff) return tzOff[key];
  const f = tzFmt[tz] || (tzFmt[tz] = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })), p = {};
  f.formatToParts(new Date(ms)).forEach(x => { p[x.type] = +x.value; });
  return tzOff[key] = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
const localAt = (tz, ms) => new Date(ms + offOf(tz, ms)); // 用 getUTC* 讀出那裡的時間
const placeNow = () => localAt(PL.tz, Date.now());
const placeMin = () => { const n = placeNow(); return n.getUTCHours() * 60 + n.getUTCMinutes(); }; // 當地現在是一天的第幾分鐘
const hhmm = d => `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
const toMin = t => /^\d{1,2}:\d{2}$/.test(t) ? +t.split(":")[0] * 60 + +t.split(":")[1] : null;
const fmtDur = m => m >= 1440 ? `${Math.floor(m / 1440)} 天 ${Math.floor(m % 1440 / 60)} 時` : m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分`;
const homeDayNo = ms => Math.floor(localAt(PL.home.tz, ms) / 864e5); // 家裡日曆上的第幾天
// 「1/13」→「2027-01-13」。跨年的旅行：月份比出發那個月小的，就是隔年
const isoOf = d => { const [m, n] = d.date.split("/"); return `${YEAR + (+m < +T.departAt.slice(5, 7) ? 1 : 0)}-${m.padStart(2, "0")}-${n.padStart(2, "0")}`; };
// 國字的數字：21 → 二十一
const CN = "零一二三四五六七八九";
const cn = n => n < 10 ? CN[n] : n < 20 ? "十" + (n % 10 ? CN[n % 10] : "") : n < 100 ? CN[n / 10 | 0] + "十" + (n % 10 ? CN[n % 10] : "") : String(n);
const groupInfo = () => T.groups.find(g => g.id === group) || null; // 選「全部」時是 null
const firstDay = () => (groupInfo() || { arrive: 0 }).arrive;
// 自己搭的那班：有登記用登記的，沒有就用組別的班次
const myFlight = () => T.flights.find(f => f.id === flightOf()[M.me]) || T.flights.find(f => f.g === group && !f.ret) || T.flights[0];
// 傳給別人的連結。最後那個參數是給 LINE 看的：點了直接用手機的瀏覽器打開，不用 LINE 自己的（原因在 open.js）
const linkTo = (hash = "") => `${location.origin}${location.pathname}?trip=${BOOK.id}&openExternalBrowser=1${hash}`;
// before：自己還沒起飛　idx：今天是第幾天（當地日期，不在旅程中是 -1）　after：回程已經降落
function tripState() {
  const iso = placeNow().toISOString().slice(0, 10), now = Date.now(), f = myFlight(), ret = T.flights.find(x => x.ret);
  const idx = T.days.findIndex(d => isoOf(d) === iso);
  const dep = Date.parse(f ? f.legs[0].dep : T.departAt), before = now < dep;
  const after = !before && (idx < 0 || !!ret && now > Date.parse(ret.legs[ret.legs.length - 1].arr));
  // 清晨的班機要前一天晚上就出門
  const early = localAt(PL.home.tz, dep).getUTCHours() < 5;
  return { idx, before, after, flight: f, days: homeDayNo(dep) - homeDayNo(now), early, first: firstDay() };
}
// 倒數／第幾天：封面、目錄、書架共用
function stage(st) {
  if (st.before && st.days >= 100) { const m = st.days / 30.44; return [`還有<b>${cn(Math.floor(m))}</b>個${m % 1 > .15 ? "多" : ""}月`, "出發"]; } // 三位數直著寫太長，也不用那麼準
  if (st.before) return st.days > 1 ? [`還有<b>${cn(st.days)}</b>天`, "出發"] : [`<b>${st.days < 1 ? "今天" : st.early ? "今晚" : "明天"}</b>`, "出發"];
  return st.after ? ["旅程", "結束"] : [`第<b>${cn(st.idx + 1)}</b>天`];
}

// 下方彈出的視窗：航班、司機、會話卡、緊急求助、須知共用
let lastFocus = null;
function openSheet(html, white) {
  const sh = $("#sheet"), m = $("#modal");
  Turn.finish(); // 正在翻的那一頁先翻完
  if (!m.classList.contains("open")) lastFocus = document.activeElement;
  sh.classList.toggle("white", !!white); sh.innerHTML = html; sh.scrollTop = 0;
  m.classList.add("open"); root.classList.add("lock"); $("#app").inert = true;
  sh.focus({ preventScroll: true });
}
const sheetUp = () => $("#modal").classList.contains("open");
function closeSheet() {
  if (!sheetUp()) return;
  keepAwake(false);
  $("#modal").classList.remove("open"); root.classList.remove("lock"); $("#app").inert = !isLeaf(here);
  cancelAnimationFrame(flightRAF); clearTimeout(flightRAF);
  if (lastFocus) (lastFocus.isConnected ? lastFocus : $("#" + here)).focus({ preventScroll: true }); // 按鈕被換掉了就回到這一頁
  lastFocus = null;
}
const sheetHead = (title, sub) => `<div class="hd"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ""}</div><button class="btn txt xx">關閉</button></div>`;

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
