// 行程從 Google 試算表讀進來
"use strict";

/* =========================================================
   行程從 Google 試算表讀取（「每日」「行程」兩個分頁）
   ========================================================= */
const TYPE_ZH = { move: "交通", spot: "景點", food: "吃", note: "提醒" };
const TYPE_EN = Object.fromEntries(Object.entries(TYPE_ZH).map(([k, v]) => [v, k]));
const DEFAULT_DAYS = JSON.parse(JSON.stringify(T.days)); // 每天固定的設定（圖示、組別…），行程內容由試算表填進來
const gName = id => (T.groups.find(g => g.id === id) || {}).name || id;
const gId = n => { n = String(n).replace(/\s/g, ""); const g = T.groups.find(x => x.name.replace(/\s/g, "") === n || x.id === n); return g ? g.id : null; };
// 試算表是空的時候，把手上這份行程寫回去（第一次使用才會發生）
function itinToRows() {
  const s = store.get("itin", null) || window.ITIN_SNAPSHOT;
  return { days: s.days.map(d => [d.date, d.dow, d.title, d.stay, d.people]), items: s.items.map(r => [r.date, r.t, r.type, r.mode, r.text, r.note, r.close, r.map, r.tbd === true, r.g, r.people]) };
}
// 試算表的資料 → 網頁的行程
function applyItin(data) {
  if (!data || !data.items || (!data.items.length && data !== window.ITIN_SNAPSHOT)) return false;
  const byDate = {};
  data.items.forEach(r => {
    const date = String(r.date || "").trim(); if (!date) return;
    const it = { t: String(r.t || "").trim() || "—", type: TYPE_EN[String(r.type).trim()] || "spot", text: String(r.text || "").trim() };
    if (!it.text) return;
    if (r.mode) it.mode = String(r.mode).trim();
    if (r.note) it.note = String(r.note).trim();
    if (r.close) it.close = String(r.close).trim();
    if (r.map) it.map = String(r.map).trim();
    if (r.tbd === true || /^(TRUE|是|✓|v|y)$/i.test(String(r.tbd).trim())) it.tbd = true;
    // 組別名稱本身會有空格，所以只用頓號、逗號分隔
    const gs = String(r.g || "").split(/[、,，;；]+/).map(gId).filter(Boolean);
    if (gs.length) it.g = gs;
    if (r.people) it.people = String(r.people).trim();
    (byDate[date] = byDate[date] || []).push(it);
  });
  const dayInfo = {}; (data.days || []).forEach(d => dayInfo[String(d.date).trim()] = d);
  T.days = DEFAULT_DAYS.map(d0 => {
    const d = JSON.parse(JSON.stringify(d0)), info = dayInfo[d.date];
    if (info) { if (info.title) d.title = String(info.title); if (info.stay) d.stay = String(info.stay); if (info.people) d.people = String(info.people); }
    d.items = byDate[d.date] || [];
    return d;
  });
  return true;
}
// 開網頁時：先用這支手機上次存下來的行程；第一次打開（或沒網路）用 itin.js 的快照；再去試算表抓最新的
T.days.forEach(d => { d.items = d.items || []; });
// itinAt：上次讀到試算表的時間。十分鐘內讀過就先不再讀，省流量；急的話每天那一頁最下面可以自己按
let itinAt, itinBusy = false;
hold(() => { if (!applyItin(store.load("itin", null))) applyItin(window.ITIN_SNAPSHOT); itinAt = store.load("itinAt", 0); });
const itinOld = () => Date.now() - itinAt > 10 * 6e4;
async function loadItin(ask) {
  if (!T.SHEET_URL || itinBusy) return;
  itinBusy = true; redraw();
  let msg = "現在連不上試算表，先看手機裡存的";
  try {
    const r = await (await fetchT(`${T.SHEET_URL}?action=itin`)).json();
    if (r.ok && (!r.items || !r.items.length)) { msg = "試算表裡還沒有行程"; store.set("itinAt", itinAt = Date.now()); seedItin(); }
    else if (r.ok && await applyPatches()) msg = ""; // 有新的行程修改寫進試算表：那邊會提示，也會重新讀一次
    else if (r.ok) {
      const changed = JSON.stringify(r) !== JSON.stringify(store.get("itin", null));
      store.set("itin", r); store.set("itinAt", itinAt = Date.now());
      msg = changed ? "行程換成最新的了" : "行程沒有變，已經是最新的";
      if (changed && applyItin(r)) moreFont();
    }
  } catch {}
  itinBusy = false; redraw();
  if (ask && msg) toast(msg);
}
// 「12/23 14:05」：手機上的時間
const stamp = ms => new Date(ms).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
// 每天那一頁最下面：行程什麼時候讀的。沒有接試算表就不寫
const itinLine = () => !T.SHEET_URL ? "" : `<span>${itinAt ? `行程是 ${stamp(itinAt)} 從試算表讀的` : "行程還沒從試算表更新過"}</span><button class="btn txt" data-reload${itinBusy ? " disabled" : ""}>${itinBusy ? "讀取中" : "再讀一次"}</button>`;
// 把 trip.js 裡的行程修改寫進試算表（每個 id 只寫一次；回傳 true 代表有寫入）
async function applyPatches() {
  if (!Acct.logged()) return false;
  const done = store.get("patchesDone", []);
  let wrote = false;
  for (const p of T.ITIN_PATCHES || []) {
    if (done.includes(p.id)) continue;
    try {
      const r = await api.post({ action: "patchItin", id: p.id, dates: p.dates, rows: p.rows });
      if (!r.ok) { if (r.error === "unknown action") toast("行程有更新，但 Apps Script 還是舊版，請更新"); break; }
      done.push(p.id); store.set("patchesDone", done);
      if (!r.skipped) wrote = true;
    } catch { break; }
  }
  if (wrote) { toast("行程已更新到試算表"); setTimeout(loadItin, 1200); }
  return wrote;
}
// 試算表還沒有行程：由登入的人把網頁上的行程寫進去（只會寫一次）
async function seedItin() {
  if (!Acct.logged()) return;
  try {
    const r = await api.post({ action: "seedItin", ...itinToRows() });
    if (r.ok && !r.skipped) { toast("已把行程寫進試算表，之後可以直接在試算表修改"); setTimeout(loadItin, 1500); }
  } catch {}
}
