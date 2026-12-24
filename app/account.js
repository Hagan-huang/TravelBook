// 登入、跟著帳號走的資料、和試算表同步
"use strict";

const remote = !!T.SHEET_URL;

// ---- 後端：Google 試算表；沒設定網址時用本機測試模式 ----
// Google 程式有時要好幾秒才回應；超過 20 秒就當作失敗
const fetchT = (url, opt = {}, ms = 20000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); };
// 試算表那邊的程式比較舊，不認得網站要它做的事，會回「unknown action」：換成看得懂的話
const OLD_GAS = "試算表那邊的程式還是舊版，要先更新";
const api = remote ? {
  // 一律用 POST，密碼不會出現在網址裡
  list() { return this.post({ action: "list" }); },
  async post(body) {
    const r = await (await fetchT(T.SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ name: M.me, pin: Acct.pin, ...body, key: M.key }) })).json();
    return r.error === "unknown action" ? { ...r, error: OLD_GAS } : r;
  }
} : {
  db() { return store.get("demo", { members: [], records: [] }); },
  save(d) { store.set("demo", d); },
  async list() { return { ok: true, flights: {}, ...this.db() }; },
  async post(b) {
    const d = this.db();
    if (b.action === "setFlight") { d.flights = d.flights || {}; d.flights[b.name] = b.flight; this.save(d); return { ok: true }; }
    d.pins = d.pins || {}; d.user = d.user || {};
    if (b.action === "join") {
      if (!b.pin) return { ok: false, error: "請設定個人密碼" };
      const ex = d.members.includes(b.name);
      if (ex && d.pins[b.name] && d.pins[b.name] !== b.pin) return { ok: false, error: "個人密碼錯誤（這個暱稱已經有人用了）" };
      if (!ex) d.members.push(b.name); d.pins[b.name] = b.pin; this.save(d);
      return { ok: true, exists: ex, data: d.user[b.name] || null };
    }
    if (b.action === "getMe") return d.pins[b.name] === b.pin ? { ok: true, data: d.user[b.name] || null } : { ok: false, error: "個人密碼錯誤" };
    if (b.action === "saveMe") { if (d.pins[b.name] !== b.pin) return { ok: false, error: "個人密碼錯誤" }; d.user[b.name] = b.data; this.save(d); return { ok: true }; }
    if (b.action === "add") { if (!d.records.some(r => r.id === b.rec.id)) d.records.push(b.rec); this.save(d); return { ok: true }; }
    if (b.action === "delete") { d.records = d.records.filter(r => !(r.id === b.id && r.createdBy === b.by)); this.save(d); return { ok: true }; }
    if (b.action === "rename") {
      if (d.members.includes(b.to)) return { ok: false, error: "這個名字已經有人用了" };
      d.members = d.members.map(m => m === b.from ? b.to : m);
      d.records.forEach(r => { if (r.payer === b.from) r.payer = b.to; if (r.createdBy === b.from) r.createdBy = b.to; if (b.from in r.split) { r.split[b.to] = r.split[b.from]; delete r.split[b.from]; } });
      this.save(d); return { ok: true };
    }
    return { ok: false, error: "unknown" };
  }
};

/* ---- 帳號同步：個人帳、清單、設定 ---- */
// 每樣東西都記著最後什麼時候改的，兩邊不一樣就用比較晚的那個。所以手機和電腦各改各的，兩邊的都會留下
const Acct = {
  pin: "", timer: 0, run: null,
  at: {},                  // 什麼時候改的："x:編號" 是刪掉或放回來，"c:編號" 是打勾，還有 rate、budget、group
  was: null,               // 上一次的樣子，跟它比就知道這次改了什麼（initMoney 會先放好）
  logged() { return !!(M.me && this.pin && (!remote || M.key)); },
  snapshot() { return JSON.parse(JSON.stringify({ personal: M.personal, lists: LISTS, checks: CHECKS, rate: M.rate, budget: M.budget, group, at: this.at })); },
  // 有改動：記下改了哪些，等手停下來再傳
  dirty() {
    const now = Date.now(), a = this.was, b = this.snapshot(), ids = d => new Set([...d.personal, ...Object.keys(LKEYS).flatMap(k => d.lists[k])].map(x => x.id)), A = ids(a), B = ids(b);
    for (const id of A) if (!B.has(id)) this.at["x:" + id] = now;
    for (const id of B) if (!A.has(id) && this.at["x:" + id]) this.at["x:" + id] = now;
    for (const id in { ...a.checks, ...b.checks }) if (!a.checks[id] !== !b.checks[id]) this.at["c:" + id] = now;
    for (const k of ["rate", "budget", "group"]) if (a[k] !== b[k]) this.at[k] = now;
    this.was = b; store.set("at", this.at); store.set("dirty", true);
    clearTimeout(this.timer); if (this.logged()) this.timer = setTimeout(() => this.sync(), 1200);
  },
  // a：這支手機　b：雲端
  merge(a, b) {
    const ta = a.at, tb = b.at || {}, at = { ...tb }, late = k => (ta[k] || 0) > (tb[k] || 0), L = b.lists || {}, C = b.checks || {};
    for (const k in ta) if (late(k)) at[k] = ta[k];
    // 只有一邊有的留著，除非另一邊後來刪掉了。stock：trip.js 寫好的項目，雲端沒有就是以前刪掉的，不要從這支手機帶回去
    const stock = new Set(Object.keys(LKEYS).flatMap(k => T[k]).map(x => x.id));
    const join = (x, y) => [...y.filter(i => x.some(j => j.id === i.id) || !late("x:" + i.id)), ...x.filter(i => { const k = "x:" + i.id; return !y.some(j => j.id === i.id) && !((tb[k] || 0) > (ta[k] || 0)) && (ta[k] || !stock.has(i.id)); })];
    const lists = {}; for (const k in LKEYS) lists[k] = Array.isArray(L[k]) ? join(a.lists[k], L[k]) : a.lists[k];
    // 雲端補過哪些新項目。沒補過的留給 addNewItems 補；這支手機補了又刪掉的，算補過
    const adds = T.LIST_ADDS || [], seen = Array.isArray(L.seen) ? L.seen : b.lists ? adds.filter(x => x.old).map(addKey) : a.lists.seen;
    lists.seen = [...seen, ...adds.filter(x => !seen.includes(addKey(x)) && a.lists.seen.includes(addKey(x)) && at["x:" + x.id]).map(addKey)];
    const checks = {}; for (const id in { ...C, ...a.checks }) if ((late("c:" + id) ? a.checks : C)[id]) checks[id] = true;
    const last = k => late(k) || b[k] == null ? a[k] : b[k];
    return { personal: join(a.personal, b.personal || []), lists, checks, rate: last("rate"), budget: last("budget"), group: last("group"), at };
  },
  // 雲端那份，以前的網站也在用。它存的時候整份蓋掉、不記時間，不過 checks 裡它看不懂的東西會原封不動帶著。
  // 所以時間和「這次存了哪些」都放在 checks["~"]：下次拿來比，就知道它改了什麼，算是它存檔那時候改的
  pack({ at, lists: { bag, ...lists }, checks, ...d }) {
    const ids = l => l.map(x => x.id), { personal, ...set } = d, t = Date.now();
    return { ...d, lists, checks: { ...checks, "~": { t, at, bag, had: { personal: ids(personal), todo: ids(lists.todo), shopping: ids(lists.shopping) }, on: Object.keys(checks).filter(id => checks[id]), ...set } }, savedAt: t };
  },
  unpack({ savedAt: t, ...d }) {
    const { "~": was, ...checks } = d.checks || {}; d.checks = checks; if (!was) return d; // 還沒有記號：從來沒被這個網站存過
    const at = d.at = { ...was.at }, L = { ...d.lists }; d.ours = was.t === t; // ours：最後是這個網站存的
    // 少掉的是它刪的。多出來的是它加的，除非早就刪掉了：它打開時會把自己手機裡的帳又加回去
    const left = (k, l) => { if (!Array.isArray(l)) return was[k]; const had = was.had[k] || []; for (const id of had) if (!l.some(x => x.id === id)) at["x:" + id] = t; return l.filter(x => had.includes(x.id) || !was.at["x:" + x.id]); };
    d.personal = left("personal", d.personal || []); for (const k in LKEYS) L[k] = left(k, L[k]); d.lists = L; // 它沒有行李那張，存的時候會不見
    for (const id of new Set([...was.on, ...Object.keys(checks)])) if (was.on.includes(id) !== !!checks[id]) at["c:" + id] = t;
    for (const k of ["rate", "budget", "group"]) if (d[k] !== was[k]) at[k] = t;
    return d;
  },
  // 寫成固定的順序，才比得出來兩份一不一樣
  text(d) { const by = o => Object.entries(o || {}).filter(x => x[1]).sort((x, y) => x[0] < y[0] ? -1 : 1), L = d.lists || {}; return JSON.stringify([d.personal, Object.keys(LKEYS).map(k => L[k]), [...(L.seen || [])].sort(), by(d.checks), d.rate, d.budget, d.group, by(d.at)]); },
  apply(d) {
    const old = this.text(this.snapshot());
    store._applying = true;
    M.personal = d.personal; for (const k in LKEYS) LISTS[k] = d.lists[k]; LISTS.seen = d.lists.seen; addNewItems(); CHECKS = d.checks; this.at = d.at;
    if (d.rate > 0) M.rate = d.rate; if (d.budget >= 0) M.budget = d.budget; if (d.group === "all" || GIDS.includes(d.group)) group = d.group;
    for (const [k, v] of Object.entries({ personal: M.personal, lists: LISTS, checks: CHECKS, rate: M.rate, budget: M.budget, group, at: this.at })) store.set(k, v);
    store._applying = false; this.was = this.snapshot();
    if (window.__ready && this.text(this.was) !== old) redrawAll();
  },
  // 跟雲端對一次：先看雲端現在的樣子，合併好，有不一樣才存回去。都存好了回傳 true。一次只跑一個，後面的排隊
  async sync(cloud) {
    if (this.run) { await this.run; return cloud === undefined && !store.get("dirty", false) || this.sync(cloud); }
    clearTimeout(this.timer); this.run = this.once(cloud); const ok = await this.run; this.run = null; return ok;
  },
  // cloud：雲端的資料，已經拿到的話就不用再問一次；新帳號是 null
  async once(cloud) {
    if (!this.logged()) return false;
    const who = { name: M.me, pin: this.pin };
    try {
      if (cloud === undefined) {
        const r = await api.post({ action: "getMe", ...who }); if (M.me !== who.name) return false;
        if (!r.ok) { if (/個人密碼/.test(r.error)) { this.pin = ""; store.set("pin", ""); renderMoney(); toast("請重新登入"); } return false; }
        cloud = r.data;
      }
      const now = cloud && this.unpack(cloud); if (now) this.apply(this.merge(this.snapshot(), now));
      const next = this.snapshot(), same = this.text(next);
      // 以前的網站存過的，就算內容一樣也要重存一次：換上新的記號，下次才比得準
      if (!(now && now.ours && same === this.text(now)) && !(await api.post({ action: "saveMe", ...who, data: this.pack(next) })).ok) return false;
      if (M.me !== who.name) return false;
      const clean = this.text(this.snapshot()) === same; store.set("dirty", !clean); return clean; // 傳的時候又改了東西：dirty 已經排好下一次
    } catch { return false; }
  },
  clearLocal() {
    clearTimeout(this.timer); store._applying = true;
    M.personal = []; Object.assign(LISTS, newLists()); CHECKS = {}; M.rate = PL.rate; M.budget = 0; this.at = {}; this.was = this.snapshot();
    for (const k of ["personal", "lists", "checks", "rate", "budget", "at", "dirty"]) localStorage.removeItem(keyOf(k));
    store._applying = false;
  }
};
hold(() => { Acct.pin = store.load("pin", ""); Acct.at = store.load("at", {}); });
window.__acctDirty = () => Acct.dirty();

// 一次只跑一個，後面的排隊。同時跑兩個的話，還沒上傳成功的分帳會被另一個從待上傳裡拿掉
let syncing = null, syncAt = 0;
const sameJob = (x, y) => x.action === y.action && (x.id || x.rec.id) === (y.id || y.rec.id); // 待上傳的同一件事
function sync(quiet) {
  if (syncing) return syncing.then(() => sync(quiet));
  return (syncing = syncOnce(quiet).finally(() => { syncing = null; }));
}
async function syncOnce(quiet) {
  if (remote && !M.key) return;
  try {
    // 先上傳離線時記的
    while (M.pending.length) {
      const p = M.pending[0];
      const r = await api.post(p);
      if (!r.ok && r.error === "密碼錯誤") throw new Error("密碼錯誤");
      // 個人密碼驗證失敗：先留在手機，不要丟掉這筆
      if (!r.ok && /重新登入|個人密碼|太多次/.test(r.error || "")) throw new Error("relogin");
      M.pending = M.pending.filter(x => !sameJob(x, p)); store.set("pending", M.pending);
    }
    const data = await api.list();
    if (!data.ok) throw new Error(data.error || "讀取失敗");
    M.cache = { members: data.members || [], records: data.records || [], flights: data.flights || {} };
    renderFlights();
    store.set("cache", M.cache);
    M.online = true; M.old = false; syncAt = Date.now();
    if (!quiet) toast("已同步");
  } catch (e) {
    M.online = false; M.old = e.message === OLD_GAS;
    if (e.message === "密碼錯誤") { M.key = ""; store.set("key", ""); toast("團體密碼錯誤，請重新輸入"); }
    else if (e.message === "relogin") toast("個人密碼驗證失敗，分帳先存在手機；請到記帳頁重新登入");
    else if (!quiet) toast(M.old ? OLD_GAS + "，才看得到大家新記的帳" : "離線中，連上網路後會自動上傳");
  }
  refreshMoney();
}

function renderWho() {
  put($("#who"), !Acct.logged() ? `<span>還沒登入：個人帳先存在這支手機，登入後會跟著帳號走</span>`
    : `<span><b>${esc(M.me)}</b>，資料跟著帳號同步</span>${!remote ? '<i class="pend">單機測試模式</i>' : ""}<button class="btn txt sm" id="rename">改名</button><button class="btn txt sm" id="logout">登出</button>`);
}

// 登入表單：封面、航班、記帳三個地方共用（送出在 start.js 的 initGate 統一處理）
function joinForm(msg) {
  return `<form class="join">
    <h3>登入</h3>
    <p class="hint">${esc(msg || "")}輸入之前用的暱稱和個人密碼，個人帳、清單和設定都會回來。第一次來就填想用的暱稱，會先問你要不要建立帳號。</p>
    <label class="fld"><span>暱稱（最多 30 字）</span><input class="in jName" maxlength="30" value="${esc(M.me)}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
    <label class="fld"><span>個人密碼（4–30 字，自己記得就好）</span><input class="in jPin" type="password" maxlength="30" autocomplete="current-password"></label>
    ${remote ? `<label class="fld"><span>團體密碼</span><input class="in jKey" type="password" value="${esc(M.key)}" autocomplete="off"></label>` : `<p class="hint">共用帳本還沒設定，現在是單機測試模式。</p>`}
    <p class="join-q" role="alert" hidden></p>
    <button class="btn full pri" type="submit" data-join>登入</button>
  </form>`;
}

// 比對暱稱時不管大小寫、全形半形：手機會自動把第一個字母變大寫，電腦不會
const nameKey = s => String(s).normalize("NFKC").trim().toLowerCase();
// 寫在表單上的話：會留在畫面上，不像 toast 一下就不見
const tell = (root, text) => { const q = $(".join-q", root); q.hidden = !text; q.textContent = text; };
// 名單裡沒有這個暱稱時先問一次，免得打錯字變成新帳號（改了暱稱就重來）
function askNew(root, name) {
  if (name) root.dataset.fresh = name; else delete root.dataset.fresh;
  tell(root, name ? `名單裡沒有「${name}」。以前登入過的話，先檢查暱稱有沒有打錯；第一次來的話，按下面的按鈕建立帳號。` : "");
  $("[data-join]", root).textContent = name ? "建立新帳號" : "登入";
}
async function doJoin(root) {
  let name = ($(".jName", root).value || "").trim(); const pin = ($(".jPin", root).value || "").trim();
  if (!name) return toast("請輸入暱稱");
  if (pin.length < 4) return toast("個人密碼至少 4 個字");
  if (remote) { M.key = ($(".jKey", root).value || "").trim(); if (!M.key) return toast("請輸入團體密碼"); store.set("key", M.key); }
  const btn = $("[data-join]", root);
  if (btn) { if (btn.classList.contains("busy")) return; btn.classList.add("busy"); btn.textContent = "登入中"; }
  const done = () => { if (btn && btn.isConnected) { btn.classList.remove("busy"); btn.textContent = root.dataset.fresh ? "建立新帳號" : "登入"; } };
  try {
    let r = null;
    if (root.dataset.fresh !== name) {
      tell(root, "");
      const l = await api.list(), all = l.members || [], hit = all.find(n => n === name) || all.find(n => nameKey(n) === nameKey(name));
      if (!l.ok) r = l; else if (hit) name = hit; else { askNew(root, name); return done(); }
    }
    if (!r) r = await api.post({ action: "join", name, pin });
    done();
    if (!r.ok) { if (r.error === "密碼錯誤") { M.key = ""; store.set("key", ""); toast("團體密碼錯誤"); return; }
      return r.error === OLD_GAS ? tell(root, `${OLD_GAS}才能登入，請跟管試算表的人說一聲。行程現在就看得到；先用訪客身分記的帳會存在這支手機，登入以後會帶過去。`) : toast(r.error || "登入失敗"); }
    if (document.activeElement) document.activeElement.blur(); // 收起鍵盤，下面的畫面才會更新
    // 換了帳號：先清掉這支手機上別人的個人資料。有還沒傳上去的，先問是不是同一個人（例如在別台改了名字）
    if (M.me && M.me !== name && !(store.get("dirty", false) && confirm(`這支手機上有「${M.me}」還沒傳上去的帳或清單。你就是「${M.me}」的話按「確定」，會放進「${name}」這個帳號；不是的話按「取消」，會清掉。`))) Acct.clearLocal();
    M.me = name; store.set("me", name); Acct.pin = pin; store.set("pin", pin); M.form.splitTouched = false; store.set("guest", false);
    if (remote && !("data" in r)) toast("登入了，但 Apps Script 還是舊版，個人資料還不會同步，請照步驟更新");
    else { Acct.sync(r.data || null); toast(r.data ? `歡迎回來，${name}` : r.exists ? `登入成功，${name}` : `帳號建立好了，${name}`); }
    window.__afterLogin && window.__afterLogin();
    await sync(true);
    loadItin();
    redraw();
  } catch (e) { done(); toast(e && e.name === "AbortError" ? "Google 回應太久，請再按一次" : "連不上共用帳本，請確認網路或 Apps Script 有沒有部署好"); }
}

// 還沒傳上去的先傳。都傳好了回傳 true
const unsent = () => M.pending.length > 0 || store.get("dirty", false);
async function flush() { if (unsent()) { await sync(true); await Acct.sync(); } return !unsent(); }
async function doRename() {
  const to = (prompt("新的暱稱（最多 30 字）", M.me) || "").trim().slice(0, 30);
  if (!to || to === M.me) return;
  if (!await flush()) return toast("改名需要網路"); // 用舊名字記的分帳要先傳上去，才會一起改
  try {
    const r = await api.post({ action: "rename", from: M.me, to, pin: Acct.pin });
    if (!r.ok) return toast(r.error || "改名失敗");
    M.me = to; store.set("me", to); M.form.splitTouched = false; M.form.payer = ""; toast("已改名"); sync(true);
  } catch { toast("改名需要網路"); }
}
async function doLogout() {
  if (!confirm("登出後，這支手機上的個人帳和清單會清掉（雲端的資料還在，重新登入就會回來）。確定登出？")) return;
  if (!await flush()) return toast("現在連不上，還有資料沒傳上去。先不登出，等有網路再試一次");
  Acct.clearLocal(); M.me = Acct.pin = ""; store.set("me", ""); store.set("pin", ""); location.reload();
}

// 行程、分帳超過十分鐘沒讀才重讀；天氣、匯率也看夠不夠舊
function refresh() {
  if (itinOld()) loadItin();
  if (Acct.logged() && Date.now() - syncAt > 10 * 6e4) { sync(true); Acct.sync(); }
  if (isLeaf(here)) freshen();
}
