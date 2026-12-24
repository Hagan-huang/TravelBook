// 書頁：順序、翻頁、頁尾、下面那排分頁
"use strict";

/* =========================================================
   一頁是一個 .page，平常畫面上只有一頁（.on）
   順序照一本書：書架、封面、目錄、航班、準備、一天一章、記帳、附錄
   ========================================================= */
const dayId = i => "d" + i, dayOf = id => /^d\d/.test(id) ? +id.slice(1) : -1;
const LEAVES = ["home", ...(ON.flights ? ["flights"] : []), "prep", ...T.days.map((d, i) => dayId(i)), "money", "more"];
// 書架上一本都看不到（全部是一個人的旅行，又還沒用連結打開過）：只有書架這一頁，不會滑到藏起來的那本
const ORDER = ["shelf", ...(SHOWN.includes(BOOK) ? ["cover", ...LEAVES] : [])];
const NAMES = { shelf: "書架", cover: "封面", home: "目錄", flights: "航班", prep: "準備", money: "記帳", more: "附錄" };
const TITLE = `${BOOK.title}｜${BOOK.when}`;
const isLeaf = id => LEAVES.includes(id), pageNo = id => cn(LEAVES.indexOf(id) + 1);
let here = "cover"; // 現在翻到哪一頁
let curDay = 0;     // 「行程」會翻到哪一天：上次看的那天
let jump = -1;      // 別人分享的是哪一天：從封面翻開就直接到那天

// 每一頁的字怎麼寫。圖另外由 print.js 的 hang 掛上去
const DRAW = { home: () => renderHome(), flights: () => renderFlights(), prep: () => Save.show(true), money: () => {}, more: () => renderMore() };
const fresh = new Set(); // 內容是最新的那幾頁
function draw(id) {
  if (dayOf(id) < 0) DRAW[id](); else renderDay(dayOf(id));
  put($(".folio", $("#" + id)), folio(id)); fresh.add(id);
}
// 快要看到這一頁了：內容舊了就重寫，再把圖掛上去。還沒翻到的頁只有字，不下載圖
function dress(id) {
  if (id === "shelf") return drawShelf();
  if (id === "cover") return drawCover();
  if (!fresh.has(id) || id === "prep") draw(id);
  hang(id); if (dayOf(id) >= 0) Memo.hang($("#" + id));
}
// 資料變了（換組、讀到新行程、登入、換日）：看得到的馬上重寫，其他的等翻到再寫
function redraw() {
  fresh.clear();
  for (const id of new Set([here, Turn.now ? Turn.now.to : here])) dress(id);
}
// 帳和清單可能也換了（從雲端下來的、另一份存的）：準備、記帳那兩頁平常是改到什麼就寫什麼，這時候要整頁重寫
function redrawAll() { renderPrep(); curDay = Math.max(curDay, firstDay()); redraw(); refreshMoney(); }

/* ---------- 頁尾：前後一頁、頁碼 ---------- */
function folio(id) {
  const step = (n, cls, word) => {
    const to = ORDER[ORDER.indexOf(id) + n], i = to ? dayOf(to) : -1; if (!to) return "<span></span>";
    return `<button class="${cls}" data-turn="${to}"><small>${word}</small>${i < 0 ? NAMES[to] : `${esc(T.days[i].date)} ${brk(dayInfo(T.days[i]).title)}`}</button>`;
  };
  return `<div>${step(-1, "prev", "前一頁")}<span class="no">${pageNo(id)}</span>${step(1, "next", "後一頁")}</div>`;
}

/* =========================================================
   翻頁：前面那頁蓋在後面那頁上。往左掀開就是下一頁，從左邊蓋回來就是上一頁
   要翻過去的那頁先用 .by 疊在旁邊，翻完才換成 .on
   ========================================================= */
const EDGE = 30; // 紙邊的影子多寬（style/page.css 的 .top::after），翻過去的時候要整條移出畫面
const nextOf = (id, n) => id === "cover" && n > 0 && jump >= 0 ? dayId(jump) : ORDER[ORDER.indexOf(id) + n];
const Turn = {
  now: null, // 正在翻的這一下：{ to 要去哪頁, fwd 往後翻, el 在上面的那頁, w 要移多遠, p 掀開多少（0～1）, ok 翻過去還是退回來 }
  begin(to) {
    const fwd = ORDER.indexOf(to) > ORDER.indexOf(here), el = $("#" + (fwd ? here : to));
    if (isLeaf(to)) root.classList.add("book");
    dress(to); $("#" + to).classList.add("by"); el.classList.add("top");
    this.now = { to, fwd, el, w: el.offsetWidth + EDGE }; this.put(fwd ? 0 : 1);
  },
  put(p, ms) {
    const { el, w } = this.now; this.now.p = p;
    el.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.7,.25,1)` : "none"; el.style.transform = `translate3d(${(-p * w).toFixed(1)}px,0,0)`;
  },
  // 放手以後：翻過去，或退回來
  settle(ok) {
    const n = this.now, goal = ok === n.fwd ? 1 : 0, far = Math.abs(goal - n.p); n.ok = ok;
    if (reduce || !far) return this.finish();
    n.el.getBoundingClientRect(); // 讓起點先生效，才會動
    const ms = Math.round(150 + 230 * far); this.put(goal, ms); n.timer = setTimeout(() => this.finish(), ms + 20);
  },
  // 馬上結束這一下。手指還沒放開的，當作退回來
  finish() {
    const n = this.now; if (!n) return;
    this.now = null; clearTimeout(n.timer);
    if (n.ok) arrive(n.to); else root.classList.toggle("book", isLeaf(here));
    n.el.classList.remove("top"); n.el.style.transform = n.el.style.transition = ""; $("#" + n.to).classList.remove("by");
  }
};
// 翻到某一頁。相隔好幾頁也只翻一下
function turnTo(id) {
  if (!ORDER.includes(id)) id = ORDER.includes("home") ? "home" : "shelf";
  Turn.finish(); closeSheet();
  if (id === here) { scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); return; }
  if (isLeaf(id) && !isLeaf(here) && askLogin()) return;
  if (reduce) { dress(id); arrive(id); return; }
  Turn.begin(id); Turn.settle(true);
}
// 已經翻到了：換成這一頁
let ahead = 0;
function arrive(id, y = 0) {
  const old = $("#" + here), inside = isLeaf(here), book = isLeaf(id), lost = old.contains(document.activeElement);
  root.classList.toggle("book", book); root.classList.remove("nocover", "pick");
  if (here === "cover" && id !== here) root.classList.add("calm"); // 封面染過色了，翻回來不用再染一次
  old.classList.remove("on"); $("#" + id).classList.add("on"); here = id; scrollTo(0, y);
  $("#app").inert = !book || sheetUp();
  if (dayOf(id) >= 0) curDay = dayOf(id);
  if (id !== "shelf") remember();
  const tab = dayOf(id) < 0 ? id : "days";
  $$("#tabbar button").forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  document.title = id === "shelf" ? "旅遊書" : !book || id === "home" ? TITLE : `${dayOf(id) < 0 ? NAMES[id] : `${T.days[curDay].date} ${dayInfo(T.days[curDay]).title}`}｜${TITLE}`;
  toneAll();
  if (lost) $("#" + id).focus({ preventScroll: true });
  if (book) { jump = -1; if (!inside) enterBook(); }
  // 前後兩頁先把字寫好，翻的時候才不會頓一下
  clearTimeout(ahead);
  ahead = setTimeout(() => [1, -1].map(n => nextOf(here, n)).forEach(k => { if (isLeaf(k) && k !== "prep" && !fresh.has(k)) draw(k); }), 260);
}

/* ---------- 手指左右滑：書頁跟著手指走 ---------- */
// 這些地方要自己左右滑，不翻頁；正在打字的那一格也是。螢幕最左最右邊留給手機的「返回」手勢
const NOTURN = ".rail.long,.wxd,.gate", RIM = 24, writing = el => !!el && el === document.activeElement && el.matches("input:not([type=checkbox]),textarea,select");
let tch = null; // 這根手指：x、y 從哪裡開始，lx、lt 上一次的位置和時間，v 多快，on 正在翻頁，band 拉到底了
function initTurn() {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  // 前面或後面沒有頁了：拉得動一點點，放手彈回去
  const band = (dx, ms) => { const s = $("#" + here).style; s.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.7,.25,1)` : ""; s.transform = dx ? `translate3d(${(dx * .18).toFixed(1)}px,0,0)` : ms ? "translate3d(0,0,0)" : ""; if (ms) setTimeout(() => { if (!tch) s.transform = s.transition = ""; }, ms + 20); };
  const end = ok => { const t = tch; tch = null; if (!t || !t.on) return; if (t.band) band(0, 200); if (Turn.now) Turn.settle(ok); };
  addEventListener("touchstart", e => {
    if (e.touches.length > 1) return end(false);
    const t = e.touches[0], x = t.clientX, vv = window.visualViewport;
    Turn.finish();
    tch = sheetUp() || x < RIM || x > innerWidth - RIM || (vv && vv.scale > 1.02) || writing(e.target) || (e.target.closest && e.target.closest(NOTURN)) ? null : { x, y: t.clientY, lx: x, lt: e.timeStamp, v: 0 };
  }, { passive: true });
  addEventListener("touchmove", e => {
    if (!tch) return;
    const t = e.touches[0], dt = e.timeStamp - tch.lt; let dx = t.clientX - tch.x; const dy = t.clientY - tch.y;
    if (!tch.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2 || !e.cancelable) { tch = null; return; } // 上下滑：照平常捲動
      e.preventDefault();
      if (dx < 0 && here === "cover" && askLogin()) { tch = null; return; } // 還沒登入：不翻，出現登入的畫面
      tch.on = true; tch.x = t.clientX; dx = 0;
    }
    if (e.cancelable) e.preventDefault();
    if (dt > 0) { tch.v = .7 * (t.clientX - tch.lx) / dt + .3 * tch.v; tch.lx = t.clientX; tch.lt = e.timeStamp; }
    if (!dx && !Turn.now) return;
    const fwd = dx ? dx < 0 : Turn.now.fwd, to = nextOf(here, fwd ? 1 : -1);
    if (Turn.now && Turn.now.fwd !== fwd) Turn.finish(); // 拉回來，又往另一邊拉
    if (!to) { tch.band = true; band(dx); return; }
    if (tch.band) { tch.band = false; band(0); }
    if (!Turn.now) Turn.begin(to);
    const p = Math.abs(dx) / Turn.now.w; Turn.put(fwd ? Math.min(1, p) : Math.max(0, 1 - p));
  }, { passive: false });
  addEventListener("touchend", e => {
    if (!tch || !tch.on || !Turn.now) return end(false);
    const n = Turn.now, v = e.timeStamp - tch.lt > 90 ? 0 : tch.v, gone = n.fwd ? n.p : 1 - n.p, push = n.fwd ? -v : v; // 掀開多少、往那個方向甩多快
    end(push > .3 ? gone > .03 : push > -.3 && gone > .32);
  }, { passive: true });
  addEventListener("touchcancel", () => end(false), { passive: true });
  // 鍵盤左右鍵
  addEventListener("keydown", e => {
    if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || sheetUp() || $("#gate").classList.contains("on") || writing(document.activeElement)) return;
    const to = nextOf(here, e.key === "ArrowRight" ? 1 : -1); if (to) { e.preventDefault(); turnTo(to); }
  });
  // 點日期、目錄、頁尾、分頁
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-turn],[data-tab]"); if (!b) return;
    const { turn, tab } = b.dataset; if (tab !== "days") return turnTo(turn || tab);
    // 「行程」：翻到上次看的那天；已經在行程裡，再按一次就回到今天
    const { idx } = tripState(); turnTo(dayId(dayOf(here) >= 0 && idx >= 0 ? idx : curDay));
  });
}
