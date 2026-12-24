// 目錄：倒數或第幾天、下一站、整本書有哪些頁
"use strict";

/* ---------- 每一頁現在的狀況：寫在那頁的標題下面，也寫在目錄上 ---------- */
const spent = list => list.reduce((a, r) => a + toJ(r.mine, r.currency), 0);
// 一段一段寫（.bit）：放不下就整段換行，數字不會被拆成兩半
const chunks = (...a) => a.filter(Boolean).map(x => `<span class="bit">${x}</span>`).join("");
const STATUS = {
  flights() { const out = T.flights.filter(f => !f.ret).length; return chunks(`去程 <b>${out}</b> 班，`, `回程 <b>${T.flights.length - out}</b> 班`); },
  prep() { const all = allItems(); return chunks(`完成 <b>${all.filter(x => CHECKS[x.id]).length}</b> / ${all.length}`); },
  // 目錄上那行比較窄，不寫名字
  money(toc) {
    const n = spent(mineList()), left = M.budget - n * M.rate;
    return chunks(M.me && !toc && esc(M.me) + "，", `花了 <b>${fmtJ(n)}</b>${M.budget ? "，" : ""}`, M.budget && (left < 0 ? `<span class="neg">超支 ${fmtT(-left)}</span>` : `剩 <b>${fmtT(left)}</b>`));
  },
  more() { const a = [`票券${Tix.list.length ? ` <b>${Tix.list.length}</b> 張` : ""}`, ON.phrases && "會話", "緊急", Memo.count() && "留念"].filter(Boolean); return chunks(...a.map((x, i) => x + (a[i + 1] ? "、" : ""))); }
};
function updateBanners() {
  for (const k in STATUS) put($(`[data-bs="${k}"]`), STATUS[k]());
  if (here === "home") renderHome(); else fresh.delete("home");
}

/* ---------- 最上面的字：出發前是第一天，旅行中是今天，回來以後是留念 ---------- */
function heroHtml(st, day) {
  const inf = dayInfo(day), at = `${esc(day.date)} 週${esc(day.dow)}`;
  if (st.before) return `<p>第一天 ${at}${day.title ? `，${esc(inf.title)}` : ""}</p>`;
  if (!st.after) { const f = dayForecast(day); return `<h3>${brk(inf.title)}</h3><p>${at}${hasBed(inf) ? `，今晚住 ${esc(inf.stay)}` : ""}${f ? `<br>${castText(f)}` : ""}</p>`; }
  const n = Memo.count(), left = n < T.days.length;
  return `<p>${n ? `留念寫了 ${n} 天${left ? `，還有 ${T.days.length - n} 天空著` : "，每天都有了"}。` : "每天那一頁可以補一張照片、一句話，這本就變成留念。"}${ON.account ? "分帳還沒算清的話，記帳那頁有結算建議。" : ""}</p>
    <div class="dh-t">${left ? `<button class="btn txt" data-turn="${dayId(Memo.next())}">補 ${esc(T.days[Memo.next()].date)} 的留念</button>` : ""}<button class="btn txt" data-tool="album">存成 PDF</button></div>`;
}

/* ---------- 下一站：出發前（和飛行中）是自己的航班，旅行中是下一個行程 ---------- */
function nextHtml(st) {
  const f = st.flight, L = f ? f.legs : [], a = L[0], z = L[L.length - 1], now = Date.now(), dep = f ? Date.parse(a.dep) : 0, arr = f ? Date.parse(z.arr) : 0;
  if (now < arr && (st.before || now >= dep)) {
    const eve = localAt(PL.home.tz, dep - 864e5), mins = Math.round((dep - now) / 6e4);
    return `<button class="nx" data-flight="${T.flights.indexOf(f)}"><span class="nx-k"><b>${esc(f.date)} 週${esc(dowOf(f.date))}　${legNos(f)}</b><span>${now >= dep ? `飛行中，還有 ${fmtDur(Math.round((arr - now) / 6e4))}` : mins < 1440 ? `${fmtDur(mins)}後起飛` : "看飛行過程"}</span></span>
      <span class="nx-fl"><span><time>${localT(a.dep, a.from)}</time><span>${esc(apName(a.from, a.fromT))}</span></span><span class="ln"></span><span class="r"><time>${localT(z.arr, z.to)}</time><span>${esc(apName(z.to, z.toT))}</span></span></span>
      ${st.before && st.early ? `<span class="nx-w">凌晨的班機，${eve.getUTCMonth() + 1}/${eve.getUTCDate()} 晚上就要到機場</span>` : ""}</button>`;
  }
  if (st.before || st.after || st.idx < 0) return "";
  const d = T.days[st.idx], nm = placeMin(), items = dayItems(d), nxt = items.find(it => toMin(it.t) != null && toMin(it.t) >= nm), s = stayTonight(), tix = Tix.of(d.date).length;
  // 在外面最常用的三樣，不用翻到附錄
  const quick = `${s ? `<a class="btn txt" target="_blank" rel="noopener" href="${navUrl((s.ja && s.ja.addr) || s.map)}">回住宿</a>` : ""}<button class="btn txt" data-tixday="${esc(d.date)}">票券${tix ? ` ${tix}` : ""}</button><button class="btn txt" data-tool="sos">緊急求助</button>`;
  if (!nxt) return `<div class="nx"><h3>${items.length ? "今天的行程都走完了，好好休息" : "今天還沒有排行程"}</h3><div class="row2">${quick}</div></div>`;
  return `<div class="nx"><p class="nx-k"><b>下一站　${esc(nxt.t)}</b><span>還有 ${fmtDur(toMin(nxt.t) - nm)}</span></p><h3>${brk(nxt.text)}</h3>${nxt.note ? `<p class="hint">${esc(nxt.type === "move" ? cleanNote(nxt.note) : nxt.note)}</p>` : ""}
    <div class="row2">${nxt.map ? `<a class="btn pri" target="_blank" rel="noopener" href="${navUrl(nxt.map)}">導航過去</a>` : ""}${quick}</div></div>`;
}
// 訪客模式：提醒一下，隨時可以登入
const guestHtml = () => !ON.account || Acct.logged() ? "" : `<div class="guest"><span>你現在是訪客。登記航班、看同行名單和分帳要登入。</span><button class="btn sm" data-login>登入</button></div>`;

/* ---------- 目錄：照書的順序。每天是一條直的短冊 ---------- */
// 短冊上的字：八個字以內寫一欄，再多就在「・」的地方分兩欄，兩欄盡量一樣長。放不下的不寫，整個標題在那天的頁上
function slipText(s) {
  const all = parts(s), col = a => a.join("・"), MOST = 9;
  for (let n = all.length; n > 1; n--) {
    const ps = all.slice(0, n); if (col(ps).length < 9) return [col(ps)];
    const cut = ps.slice(1).map((_, i) => [col(ps.slice(0, i + 1)) + "・", col(ps.slice(i + 1))]).sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0];
    if (Math.max(cut[0].length, cut[1].length) <= MOST) return cut;
  }
  const t = all[0] || "", half = Math.min(MOST, Math.ceil(t.length / 2));
  return t.length <= MOST ? [t] : [t.slice(0, half), t.length > MOST * 2 ? t.slice(half, MOST * 2 - 1) + "…" : t.slice(half)];
}
function tocHtml(st) {
  const line = id => { const f = id === "flights" && myFlight(); return `<button class="t-row" data-turn="${id}"><b>${NAMES[id]}</b><span>${f ? `${esc(f.date)} ${legNos(f)}` : STATUS[id](true)}</span><i aria-hidden="true"></i><em>${pageNo(id)}</em></button>`; };
  // 九天以內排一列，再多就平均分成幾列
  const n = T.days.length, per = Math.ceil(n / Math.ceil(n / 9));
  const slip = (d, i) => {
    const title = dayInfo(d).title, k = DAY_PRINTS[d.date], src = Memo.of(d.date).th || (k ? smallSrc(k) : "");
    return `<button class="slip${i === st.idx ? " now" : ""}${i < st.first ? " off" : ""}"${TONES[k] ? ` style="--c:${TONES[k][1]}"` : ""} data-turn="${dayId(i)}" aria-label="${esc(d.date)} 週${esc(d.dow)} ${esc(title)}"><span class="s-p">${src ? `<img src="${src}" alt="" loading="lazy">` : ""}</span><b>${esc(d.date.split("/")[1])}</b><small>${esc(d.dow)}</small><span class="s-t">${slipText(title).map(x => `<span>${tcy(x)}</span>`).join("")}</span></button>`;
  };
  return `<h3 class="sec">目錄</h3>${ON.flights ? line("flights") : ""}${line("prep")}<div class="slips" style="--n:${per}">${T.days.map(slip).join("")}</div>${line("money")}${line("more")}
    <p class="hint">左右滑就翻頁，點日期直接翻到那天。</p>`;
}
function renderHome() {
  const st = tripState(), day = T.days[st.before ? st.first : st.after ? T.days.length - 1 : st.idx], pg = $("#home"), h = $(".lead-t", pg);
  if (put(h, `<span class="tate l">${stage(st).map((x, i) => `<span style="--i:${i}">${x}</span>`).join("")}</span>`)) h.classList.toggle("still", inked.has(printOf("home")));
  put($(".lead-c", pg), heroHtml(st, day));
  put($("#hNext"), nextHtml(st)); put($("#hGuest"), guestHtml()); put($("#toc"), tocHtml(st));
}
function initHome() {
  $("#home").addEventListener("click", e => {
    const f = e.target.closest("[data-flight]"); if (f) return openFlight(T.flights[+f.dataset.flight]);
    if (e.target.closest("[data-login]")) { M.tab = "group"; renderMoney(); turnTo("money"); setTimeout(() => { const n = $("#mView .jName"); if (n) n.focus(); }, 450); }
  });
}
