// 記帳：個人、分帳、誰該給誰多少
"use strict";

/* =========================================================
   Money
   ========================================================= */
const CATS = ["餐飲", "交通", "門票", "購物", "住宿", "其他"];
const M = { tab: "add", form: { kind: "p", cur: CUR.code, cat: "餐飲", split: [], mode: "eq" }, online: null };
hold(() => Object.assign(M, {
  me: store.load("me", ""),
  key: store.load("key", ""),
  rate: store.load("rate", PL.rate),       // 1 塊當地的錢 = 家裡的多少錢
  budget: store.load("budget", 0),         // 用家裡的錢算
  personal: store.load("personal", []),
  cache: store.load("cache", { members: [], records: [] }),
  pending: store.load("pending", [])
}));

// J：當地的錢　T：家裡的錢（換算出來的，只寫整數）
const cash = (n, sign, digits) => { const v = +Math.abs(n).toFixed(digits); return (n < 0 && v ? "−" : "") + sign + v.toLocaleString(undefined, { minimumFractionDigits: v % 1 ? digits : 0 }); };
const fmtJ = n => cash(n, CUR.sign, CUR.digits), fmtT = n => cash(n, HOME.sign, 0);
const unitOf = c => [1, .1, .01, .001][(c === CUR.code ? CUR : HOME).digits]; // 最小算到多少
const tidy = n => +n.toFixed(CUR.digits);                                      // 0.1 + 0.2 這種誤差收掉
const slack = c => unitOf(c) === 1 ? .5 : .01;                                // 加總差這麼多以內算一樣
const toJ = (a, c) => c === CUR.code ? a : a / M.rate;
const toT = (a, c) => c === HOME.code ? a : a * M.rate;
const fmtOrig = (a, c) => c === CUR.code ? fmtJ(a) : HOME.sign + (+a).toLocaleString(undefined, { maximumFractionDigits: HOME.digits });
// 今天幾號。旅行中照當地的日期：手機沒有自己換時區，半夜記的帳也不會算成前一天
const today = () => { const st = tripState(); if (st.idx >= 0 && !st.before && !st.after) return isoOf(T.days[st.idx]); const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const shortDate = s => { const [, m, d] = s.split("-"); return `${+m}/${+d}`; };

function splitEqual(amount, names, cur) {
  const unit = unitOf(cur), total = Math.round(amount / unit), n = names.length;
  const base = Math.floor(total / n), rem = total - base * n, out = {};
  names.forEach((nm, i) => out[nm] = +((base + (i < rem ? 1 : 0)) * unit).toFixed(2));
  return out;
}

// 目前看得到的分帳資料（伺服器快取＋還沒上傳的）
function sharedView() {
  const del = new Set(M.pending.filter(p => p.action === "delete").map(p => p.id));
  const recs = M.cache.records.filter(r => !del.has(r.id)).map(r => ({ ...r }));
  M.pending.filter(p => p.action === "add").forEach(p => { if (!recs.some(r => r.id === p.rec.id)) recs.push({ ...p.rec, _pending: true }); });
  const members = [...M.cache.members];
  if (M.me && !members.includes(M.me)) members.push(M.me);
  return { members, records: recs };
}

// 背景同步完更新記帳頁：內容沒變就不動，打到一半的字也留著
function refreshMoney() { readForm(); renderMoney(put); }

function renderMoney(write = fill) {
  renderWho();
  renderPick();
  if (window.__ready) updateBanners();
  $$("#mtabs button").forEach(b => { b.classList.toggle("on", b.dataset.m === M.tab); b.setAttribute("aria-pressed", b.dataset.m === M.tab); });
  const v = $("#mView");
  v.classList.toggle("wide", M.tab === "mine" || (M.tab === "group" && Acct.logged()));
  write(v, M.tab === "add" ? viewAdd() : M.tab === "mine" ? viewMine() : viewGroup());
}

function viewAdd() {
  const f = M.form, sv = sharedView(), needJoin = f.kind === "s" && !Acct.logged(), nt = f.cur === HOME.code;
  const chip = (on, data, html) => `<button type="button" class="chip${on ? " on" : ""}" aria-pressed="${!!on}" ${data}>${html}</button>`;
  let shared = "";
  if (f.kind === "s" && !needJoin) {
    if (!f.splitTouched) f.split = [...sv.members];
    if (!f.payer || !sv.members.includes(f.payer)) f.payer = M.me;
    const amt = parseFloat(f.amt) || 0, eq = f.split.length ? splitEqual(amt, f.split, f.cur) : {};
    shared = `
      <label class="fld"><span>誰付的</span><select class="in" id="fPayer">${sv.members.map(m => `<option ${m === f.payer ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>
      <div class="fld"><span>分給誰（${f.split.length} 人）</span>
        <div class="chips">${sv.members.map(m => chip(f.split.includes(m), `data-sp="${esc(m)}"`, esc(m))).join("")}</div>
        <div class="row2"><button class="btn txt" data-q="all">全選</button><button class="btn txt" data-q="none">清除</button></div>
        ${sv.members.length < 2 ? `<p class="hint">目前群組只有你一個人，等其他人加入後就能選他們。</p>` : ""}
      </div>
      <div class="fld"><span>分法</span><div class="chips">${chip(f.mode === "eq", `data-md="eq"`, "均分")}${chip(f.mode === "cu", `data-md="cu"`, "自訂金額")}</div>
        ${f.mode === "eq" ? `<p class="hint mt" id="eqHint">${f.split.length && amt ? `每人約 ${fmtOrig(Object.values(eq)[0], f.cur)}` : ""}</p>` :
          `<div class="custom">${f.split.map(m => `<span>${esc(m)}</span><input class="in cu" type="number" inputmode="decimal" data-cu="${esc(m)}" value="${f.custom?.[m] ?? ""}" placeholder="0" aria-label="${esc(m)} 的金額">`).join("")}</div><p class="hint mt" id="cuSum"></p>`}
      </div>`;
  }
  return `<section>
    <div class="tog"><button data-k="p" class="${f.kind === "p" ? "on" : ""}" aria-pressed="${f.kind === "p"}">個人</button><button data-k="s" class="${f.kind === "s" ? "on" : ""}" aria-pressed="${f.kind === "s"}">分帳</button></div>
    ${needJoin ? joinForm("要分帳，先登入。") : `
    <div class="amt${nt ? " nt" : ""}"><label><span>${nt ? HOME.sign : CUR.sign}</span><input class="in" id="fAmt" type="number" inputmode="${unitOf(f.cur) === 1 ? "numeric" : "decimal"}" enterkeyhint="done" placeholder="0" aria-label="金額" value="${esc(f.amt ?? "")}"></label>
      <select class="in" id="fCur" aria-label="幣別"><option value="${CUR.code}" ${nt ? "" : "selected"}>${CUR.name}</option><option value="${HOME.code}" ${nt ? "selected" : ""}>${HOME.name}</option></select></div>
    <div class="quick">${(nt ? [100, 300, 500, 1000] : [.05, .1, .3, .5].map(k => tidy(CUR.sample * k))).map(v => `<button class="chip" data-amt="${v}">${v.toLocaleString()}</button>`).join("")}</div>
    <div class="fld"><span>分類</span><div class="cats">${CATS.map(c => chip(f.cat === c, `data-cat="${c}"`, c)).join("")}</div></div>
    <label class="fld"><span>備註</span><input class="in" id="fNote" maxlength="40" placeholder="例如：${esc((PL.eg || [])[0] || "晚餐")}" value="${esc(f.note || "")}"></label>
    <label class="fld"><span>日期</span><input class="in" id="fDate" type="date" value="${f.date || today()}"></label>
    ${shared}
    <button class="btn full pri" id="fSave">記下來</button>`}
  </section>`;
}

function mineList() {
  const sv = sharedView(), list = [];
  M.personal.forEach(r => list.push({ ...r, kind: "p", mine: r.amount }));
  if (M.me) sv.records.forEach(r => { if (r.split && M.me in r.split) list.push({ ...r, kind: "s", mine: r.split[M.me] }); });
  return list.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
}

function viewMine() {
  const list = mineList();
  const totJ = list.reduce((s, r) => s + toJ(r.mine, r.currency), 0), totT = totJ * M.rate;
  const pct = M.budget ? Math.min(100, totT / M.budget * 100) : 0;
  const byCat = {}; list.forEach(r => byCat[r.category] = (byCat[r.category] || 0) + toJ(r.mine, r.currency));
  const maxCat = Math.max(1, ...Object.values(byCat));
  const groups = {}; list.forEach(r => (groups[r.date] = groups[r.date] || []).push(r));
  return `
  <section class="m-a">
    <p class="hint">我的總花費${ON.account ? "（含分帳份額）" : ""}</p>
    <div class="big">${fmtJ(totJ)}<small class="fx">約 ${fmtT(totT)}</small></div>
    ${M.budget ? `<div class="bar"><i style="width:${pct}%"></i></div>
      <p class="hint">預算 ${fmtT(M.budget)}，${totT > M.budget ? `<span class="neg">超支 ${fmtT(totT - M.budget)}</span>` : `剩 ${fmtT(M.budget - totT)}`}</p>` : `<p class="hint">在下面的設定填預算，這裡就會顯示還剩多少。</p>`}
    ${list.length ? `<div class="mt">${CATS.filter(c => byCat[c]).map(c => `<div class="cat"><span>${c}</span><div class="bar"><i style="width:${byCat[c] / maxCat * 100}%"></i></div><span class="v">${fmtJ(byCat[c])}</span></div>`).join("")}</div>` : ""}
  </section>
  <section class="m-b"><h3 class="sec">紀錄<small>${list.length} 筆</small></h3>
    ${list.length ? Object.keys(groups).map(d => {
      const sub = groups[d].reduce((s, r) => s + toJ(r.mine, r.currency), 0);
      return `<div class="dayh"><span>${d ? shortDate(d) : "—"}</span><span>${fmtJ(sub)}</span></div>` + groups[d].map(r => `
        <div class="rec">
          <div class="rt">${esc(r.note || r.category)}${r._pending ? '<i class="pend">待上傳</i>' : ""}
            <small>${r.note ? esc(r.category) + "，" : ""}${r.kind === "s" ? `分帳，${esc(r.payer)} 付 ${fmtOrig(r.amount, r.currency)}` : "個人"}</small></div>
          <div class="ra">${fmtOrig(r.mine, r.currency)}<small class="fx">約 ${r.currency === CUR.code ? fmtT(toT(r.mine, CUR.code)) : fmtJ(toJ(r.mine, HOME.code))}</small></div>
          ${r.kind === "p" ? `<button class="x" data-delp="${esc(r.id)}" aria-label="刪除「${esc(r.note || r.category)}」">${X}</button>` : ""}
        </div>`).join("");
    }).join("") : `<div class="empty">還沒有紀錄。到「記一筆」輸入金額，這裡就會出現。</div>`}
  </section>
  <section class="m-c"><h3 class="sec">設定</h3>
    <label class="fld fxl"><span>匯率：1 ${CUR.name} = ? ${HOME.name}</span><input class="in" id="sRate" type="number" step="0.001" inputmode="decimal" value="${M.rate}"></label>
    <label class="fld"><span>我的預算（${HOME.name}）</span><input class="in" id="sBudget" type="number" inputmode="numeric" value="${M.budget || ""}" placeholder="例如 30000"></label>
    <div class="row2 mt"><button class="btn sm pri" id="sSave">儲存設定</button><button class="btn sm" id="exCsv">匯出 CSV</button></div>
    <p class="hint mt">${!ON.account ? "帳只存在這支手機。" : Acct.logged() ? "個人帳會跟著帳號同步，換手機登入就會回來。" : "還沒登入，個人帳只存在這支手機。"}連照片、票券一起備份，在<button class="ft" data-turn="more">附錄</button>。</p>
  </section>`;
}

function balances(sv) {
  const b = {}; sv.members.forEach(m => b[m] = { paid: 0, owe: 0 });
  sv.records.forEach(r => {
    const p = b[r.payer] || (b[r.payer] = { paid: 0, owe: 0 });
    p.paid += toJ(r.amount, r.currency);
    Object.entries(r.split || {}).forEach(([n, a]) => (b[n] || (b[n] = { paid: 0, owe: 0 })).owe += toJ(a, r.currency));
  });
  return b;
}
function settle(b) {
  const cr = [], db = [], unit = unitOf(CUR.code); // 用最小的單位算：日圓算到 1，歐元算到分
  Object.entries(b).forEach(([n, x]) => { const net = Math.round((x.paid - x.owe) / unit); if (net > 0) cr.push([n, net]); else if (net < 0) db.push([n, -net]); });
  cr.sort((a, c) => c[1] - a[1]); db.sort((a, c) => c[1] - a[1]);
  const out = []; let i = 0, j = 0;
  while (i < db.length && j < cr.length) {
    const amt = Math.min(db[i][1], cr[j][1]);
    if (amt > 0) out.push([db[i][0], cr[j][0], tidy(amt * unit)]);
    db[i][1] -= amt; cr[j][1] -= amt;
    if (db[i][1] <= 0) i++; if (cr[j][1] <= 0) j++;
  }
  return out;
}

function viewGroup() {
  if (!Acct.logged()) return joinForm("登入後才看得到團體分帳。");
  const sv = sharedView(), b = balances(sv), st = settle(b);
  const pend = M.pending.length;
  const status = !remote ? `<i class="dot warn"></i>單機測試模式（共用帳本還沒設定）`
    : M.online === false ? `<i class="dot warn"></i>${M.old ? OLD_GAS : "離線中"}${pend ? `，${pend} 筆待上傳` : ""}`
    : `<i class="dot ok"></i>已連線${pend ? `，${pend} 筆待上傳` : ""}`;
  const recs = [...sv.records].sort((a, c) => (c.date || "").localeCompare(a.date || "") || (c.createdAt || 0) - (a.createdAt || 0));
  // 每個人：先墊、應分攤、差額。金額長的時候一行放不下，名字自己一行
  const each = Object.entries(b).map(([n, x]) => { const net = x.paid - x.owe, half = unitOf(CUR.code) / 2; return [n, fmtJ(x.paid), fmtJ(x.owe), (net > half ? "+" : "") + fmtJ(net), net > half ? "pos" : net < -half ? "neg" : ""]; }), two = each.some(x => x.slice(1, 4).some(s => s.length > 8)) ? " two" : "";
  return `
  <section class="m-a">
    <div class="status"><span>${status}</span><button class="btn sm" id="gSync">重新整理</button></div>
    <h3 class="sec mt">結算建議</h3>
    ${st.length ? st.map(([f, t, a]) => `<div class="settle"><p><span>${esc(f)}</span><i>→</i><span>${esc(t)}</span></p><b>${fmtJ(a)}<small>約&nbsp;${fmtT(a * M.rate)}</small></b></div>`).join("") : `<div class="empty">目前大家都不欠錢</div>`}
    <p class="hint mt">轉帳次數最少的算法，${HOME.name}照你設定的匯率。</p>
  </section>
  <section class="m-b"><h3 class="sec">所有分帳紀錄<small>${recs.length} 筆</small></h3>
    ${recs.length ? recs.map(r => `<div class="rec">
      <div class="rt">${esc(r.note || r.category)}${r._pending ? '<i class="pend">待上傳</i>' : ""}
        <small>${chunks(`${r.date ? shortDate(r.date) + " " : ""}${esc(r.payer)} 付，`, `分 ${Object.keys(r.split || {}).length} 人，`, `${esc(r.createdBy)} 記`)}</small></div>
      <div class="ra">${fmtOrig(r.amount, r.currency)}</div>
      ${r.createdBy === M.me ? `<button class="x" data-dels="${esc(r.id)}" aria-label="刪除「${esc(r.note || r.category)}」">${X}</button>` : ""}</div>`).join("") : `<div class="empty">還沒有分帳紀錄</div>`}
  </section>
  <section class="m-c"><h3 class="sec">每個人的帳<small>${sv.members.length} 人</small></h3>
    <div class="bal h${two}"><span>成員</span><span>先墊</span><span>應分攤</span><span>差額</span></div>
    ${each.map(([n, paid, owe, net, cls]) => `<div class="bal${two}"><span>${esc(n)}${n === M.me ? "（我）" : ""}</span><span>${paid}</span><span>${owe}</span><span class="${cls}">${net}</span></div>`).join("")}
    <p class="hint mt">差額是正的，別人要還你；負的，你要還別人。</p>
  </section>`;
}

function readForm() {
  const f = M.form;
  if ($("#fAmt")) f.amt = $("#fAmt").value;
  if ($("#fCur")) f.cur = $("#fCur").value;
  if ($("#fDate")) f.date = $("#fDate").value;
  if ($("#fNote")) f.note = $("#fNote").value;
  if ($("#fPayer")) f.payer = $("#fPayer").value;
  $$(".cu").forEach(i => { f.custom = f.custom || {}; f.custom[i.dataset.cu] = i.value; });
}

async function saveRecord() {
  readForm();
  const f = M.form, amount = parseFloat(f.amt);
  if (!(amount > 0)) return toast("請輸入金額");
  const base = { id: uid(), date: f.date || today(), amount, currency: f.cur, category: f.cat, note: (f.note || "").trim(), createdAt: Date.now() };
  if (f.kind === "p") {
    const own = !Acct.logged(); // 沒有帳號，帳只在這支手機
    M.personal.push(base); if (!store.set("personal", M.personal) && own) { M.personal.pop(); return; } // 沒有存進去：寫好的留在表單裡
    if (own) keepData();
    toast("已記到個人帳");
  } else {
    if (!f.split.length) return toast("至少要分給一個人");
    let split;
    if (f.mode === "eq") split = splitEqual(amount, f.split, f.cur);
    else {
      split = {}; let sum = 0;
      f.split.forEach(m => { const v = parseFloat(f.custom?.[m]) || 0; split[m] = v; sum += v; });
      if (Math.abs(sum - amount) > slack(f.cur)) return toast(`自訂金額加總 ${fmtOrig(sum, f.cur)}，跟總額不一樣`);
    }
    const rec = { ...base, payer: f.payer || M.me, split, createdBy: M.me };
    M.pending.push({ action: "add", rec }); store.set("pending", M.pending);
    toast("已記到分帳");
    sync(true);
  }
  M.form = { kind: f.kind, cur: f.cur, cat: f.cat, split: f.split, splitTouched: f.splitTouched, mode: "eq", payer: f.payer, date: f.date };
  renderMoney();
}

function initMoney() {
  Acct.was = Acct.snapshot();
  $("#mtabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; readForm(); M.tab = b.dataset.m; renderMoney(); });
  $("#who").addEventListener("click", e => {
    if (e.target.id === "rename") doRename();
    if (e.target.id === "logout") doLogout();
  });
  const v = $("#mView");
  v.addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t) return;
    const f = M.form;
    if (t.dataset.k) { readForm(); f.kind = t.dataset.k; renderMoney(); }
    else if (t.dataset.cat) { readForm(); f.cat = t.dataset.cat; renderMoney(); }
    else if (t.dataset.sp) { readForm(); const n = t.dataset.sp; f.split = f.split.includes(n) ? f.split.filter(x => x !== n) : [...f.split, n]; f.splitTouched = true; renderMoney(); }
    else if (t.dataset.q) { readForm(); f.split = t.dataset.q === "all" ? [...sharedView().members] : []; f.splitTouched = t.dataset.q !== "all"; renderMoney(); }
    else if (t.dataset.md) { readForm(); f.mode = t.dataset.md; renderMoney(); }
    else if (t.dataset.amt) { readForm(); f.amt = t.dataset.amt; renderMoney(); }
    else if (t.id === "fSave") saveRecord();
    else if (t.id === "gSync") { sync(false); Acct.sync(); }
    else if (t.dataset.delp) { const at = M.personal.findIndex(r => r.id === t.dataset.delp), gone = M.personal[at]; if (!gone) return;
      const keep = list => { M.personal = list; store.set("personal", M.personal); renderMoney(); };
      keep(M.personal.filter(r => r !== gone));
      toast(`刪掉了這筆 ${fmtOrig(gone.amount, gone.currency)}`, ["復原", () => { if (!M.personal.some(r => r.id === gone.id)) keep([...M.personal.slice(0, at), gone, ...M.personal.slice(at)]); }]);
    }
    else if (t.dataset.dels) { if (confirm("刪除這筆分帳？所有人都會看不到。")) { const id = t.dataset.dels; if (M.pending.some(p => p.action === "add" && p.rec.id === id)) M.pending = M.pending.filter(p => !(p.action === "add" && p.rec.id === id)); else M.pending.push({ action: "delete", id, by: M.me }); store.set("pending", M.pending); renderMoney(); sync(true); } }
    else if (t.id === "sSave") {
      const r = parseFloat($("#sRate").value), bgt = parseFloat($("#sBudget").value) || 0;
      if (r > 0) { M.rate = r; store.set("rate", r); }
      M.budget = bgt; store.set("budget", bgt); toast("設定已儲存"); renderMoney();
    }
    else if (t.id === "exCsv") {
      const rows = [["日期", "類型", "分類", "備註", "我的金額", "幣別", "約" + HOME.name]];
      mineList().forEach(r => rows.push([r.date, r.kind === "s" ? "分帳" : "個人", r.category, r.note || "", r.mine, r.currency, Math.round(toT(r.mine, r.currency))]));
      saveFile(new File(["\ufeff" + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], `${BOOK.id}-記帳-${today()}.csv`, { type: "text/csv" }));
    }
  });
  v.addEventListener("change", e => {
    if (e.target.id === "fCur" || e.target.id === "fPayer") { readForm(); renderMoney(); }
  });
  v.addEventListener("input", e => {
    if (e.target.id === "fAmt" && M.form.kind === "s" && M.form.mode === "eq") {
      const f = M.form, amt = parseFloat(e.target.value) || 0;
      const names = f.split, eq = $("#eqHint");
      if (eq) eq.textContent = names.length && amt ? `每人約 ${fmtOrig(Object.values(splitEqual(amt, names, f.cur))[0], f.cur)}` : "";
    }
    if (e.target.classList.contains("cu")) {
      const f = M.form; let sum = 0; $$(".cu", v).forEach(i => sum += parseFloat(i.value) || 0);
      const amt = parseFloat($("#fAmt").value) || 0, el = $("#cuSum");
      if (el) el.textContent = `加總 ${fmtOrig(sum, f.cur)} ／ 總額 ${fmtOrig(amt, f.cur)}${Math.abs(sum - amt) > slack(f.cur) ? "（還差 " + fmtOrig(amt - sum, f.cur) + "）" : " ✓"}`;
    }
  });
  // 網路恢復：手機裡有還沒上傳的才馬上傳；其他的夠舊才重讀（搭地鐵時網路斷斷續續，不要每次都重來）
  addEventListener("online", () => {
    if (M.pending.length) sync(true);
    if (store.get("dirty", false)) Acct.sync();
    refresh();
  });
  renderMoney();
  if (M.me) sync(true);
  Acct.sync();
}
