// 航班：登記、飛行過程
"use strict";

/* =========================================================
   Flights
   ========================================================= */
const AP = T.airports || {};
// 用機場當地時間顯示
const localT = (iso, code) => { const d = new Date(iso); const u = new Date(d.getTime() + AP[code].tz * 36e5); return String(u.getUTCHours()).padStart(2, "0") + ":" + String(u.getUTCMinutes()).padStart(2, "0"); };
const durTxt = ms => { const m = Math.round(ms / 6e4); return `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ""}`; };
const apName = (c, t) => AP[c].name + (t ? " " + t : "");
const dowOf = date => (T.days.find(d => d.date === date) || {}).dow || "";
const legNos = (f, sep = "\u00a0→\u00a0") => f.legs.map(l => esc(l.no || l.airline)).join(sep);

// 一班飛機：印成時刻表的樣子
function flightCard(f, i) {
  const L = f.legs, a = L[0], z = L[L.length - 1];
  const via = L.slice(0, -1).map(l => AP[l.to].name).join("、");
  return `<article class="bp" data-f="${i}">
    <p class="bp-h"><b>${esc(f.date)} 週${esc(dowOf(f.date))}</b><span>${legNos(f)}</span></p>
    <div class="bp-r">
      <div><time>${localT(a.dep, a.from)}</time><span>${esc(apName(a.from, a.fromT))}</span></div>
      <div class="bp-mid"><span class="ln"></span><span>${durTxt(new Date(z.arr) - new Date(a.dep))}</span>${via ? `<span>經${esc(via)}</span>` : ""}</div>
      <div class="r"><time>${localT(z.arr, z.to)}</time><span>${esc(apName(z.to, z.toT))}</span></div>
    </div>
    ${f.note ? `<p class="bp-nt">${esc(f.note)}</p>` : ""}
    <div class="bp-s"><span>${paxCount(f)}</span><button class="btn txt bp-go">看飛行過程</button></div>
  </article>`;
}
let fTab = 0;
// 誰搭哪一班（存在 Google 試算表）
const flightOf = () => M.cache.flights || {};
// 這班有誰（回程＝所有人）
function paxNames(f) {
  const fm = flightOf(), members = M.cache.members || [];
  return { names: f.ret ? members : members.filter(n => fm[n] === f.id), want: f.pax };
}
// 票卡上只寫人數，名單在點開的飛行過程裡
function paxCount(f) {
  const { names, want } = paxNames(f);
  return !names.length ? `預計 <b>${want}</b> 人` : names.length > want ? `乘客 <b>${names.length}</b> 人` : `乘客 <b>${names.length}</b> / ${want}`; // 登記的比預計的多，就不寫「2 / 1」
}
function paxBlock(f) {
  const { names, want } = paxNames(f);
  if (!names.length) return `<div class="paxs">預計 ${want} 人，${Acct.logged() ? "還沒有人登記" : "登入後看得到名單"}</div>`;
  return `<div class="paxs"><span class="pl">乘客 ${names.length}${names.length > want ? " 人" : " / " + want}</span>${names.map(n => `<span class="pn${n === M.me ? " me" : ""}">${esc(n)}</span>`).join("")}</div>`;
}
// 登記搭哪班：登記好就收成一行，要改再點開；沒登入時只顯示一行提示
let pickOpen = false;
function renderPick() {
  const mine = flightOf()[M.me], mf = T.flights.find(f => f.id === mine), line = (text, go) => `<button class="fmini" data-pickopen><span>${text}</span><em>${go}</em></button>`;
  put($("#fpick"), !Acct.logged() ? pickOpen ? joinForm("登入後，就能登記你搭哪一班。") : line("登入後可以登記你搭哪一班", "登入")
    : mf && !pickOpen ? line(`${esc(M.me)} 搭 <b>${esc(mf.date)} ${legNos(mf)}</b>`, "更改")
    : `<div class="fpick">
    <h3>你搭哪一班？${mf ? `<button class="x" data-pickclose aria-label="收起">${X}</button>` : ""}</h3>
    <div class="chips">${T.flights.filter(f => !f.ret).map(f => `<button class="chip${mine === f.id ? " on" : ""}" data-pick="${f.id}">${esc(f.date)} ${legNos(f, "→")}</button>`).join("")}</div>
    <p class="hint">${mine ? "點別班可以更改。" : `點一下，就登記在「${esc(M.me)}」名下。`}回程大家都一樣，不用選。</p></div>`);
}
async function pickFlight(id) {
  const old = flightOf()[M.me];
  M.cache.flights = { ...flightOf(), [M.me]: id }; pickOpen = false; renderFlights();
  try {
    const r = await api.post({ action: "setFlight", name: M.me, flight: id, pin: Acct.pin });
    if (!r.ok) throw new Error(r.error === "unknown action" ? "要先更新 Apps Script 程式" : r.error || "登記失敗");
    store.set("cache", M.cache);
    // 順便把行程切到這班對應的組別
    const f = T.flights.find(x => x.id === id);
    if (f && f.g && f.g !== group) setGroup(f.g);
    toast("已登記 " + (f ? f.date + " " + f.legs.map(l => l.no || l.airline).join("→") : ""));
  } catch (e) { M.cache.flights = { ...flightOf(), [M.me]: old }; renderFlights(); toast(e.message || "連不上網路"); }
}
let renderFlights = () => {}; // initFlights 以後才有東西可以寫
function initFlights() {
  const out = T.flights.map((f, i) => [f, i]).filter(([f]) => !f.ret);
  renderFlights = () => {
    renderPick();
    put($("#retList"), T.flights.map((f, i) => f.ret ? flightCard(f, i) : "").join(""));
    put($("#ftabs"), T.flightDates.map((d, k) => { const n = out.filter(([f]) => f.date === d).reduce((a, [f]) => a + (f.pax || 1), 0); return `<button class="${k === fTab ? "on" : ""}" data-t="${k}" aria-pressed="${k === fTab}">${esc(d)}${SOLO ? "" : `<small>${n ? n + " 人" : "—"}</small>`}</button>`; }).join(""));
    const list = out.filter(([f]) => f.date === T.flightDates[fTab]);
    put($("#flightList"), list.length ? list.map(([f, i]) => flightCard(f, i)).join("") : `<div class="none-day">這天沒有人搭機</div>`);
  };
  // 預設選自己那組的日期
  const mine = out.find(([f]) => f.g === group);
  fTab = mine ? T.flightDates.indexOf(mine[0].date) : Math.max(0, T.flightDates.findIndex(d => out.some(([f]) => f.date === d)));
  renderFlights();
  $("#ftabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { fTab = +b.dataset.t; renderFlights(); } });
  $("#flights").addEventListener("click", e => {
    const p = e.target.closest("[data-pick]"); if (p) return pickFlight(p.dataset.pick);
    if (e.target.closest("[data-pickopen]")) { pickOpen = true; renderPick(); const n = $("#fpick input"); n && n.focus(); return; }
    if (e.target.closest("[data-pickclose]")) { pickOpen = false; renderPick(); return; }
    const c = e.target.closest(".bp"); if (c) openFlight(T.flights[+c.dataset.f]);
  });
}

/* ---- 航線地圖 ---- */
// 機場都在 coast.js 的範圍裡就用它的海岸線；不在的話照機場的位置自己抓範圍（一點代表幾度），只畫海和航線
const COAST = (c => c && Object.values(AP).every(p => p.lon > c.at.lon0 && p.lon < c.at.lon1 && p.lat > c.at.lat0 && p.lat < c.at.lat1) ? c : null)(window.COAST);
const MAPB = COAST ? COAST.at : (() => {
  const a = Object.values(AP), x = a.map(p => p.lon), y = a.map(p => p.lat), mid = v => v.length ? (Math.min(...v) + Math.max(...v)) / 2 : 0, wide = v => v.length ? Math.max(...v) - Math.min(...v) : 1;
  const k = Math.cos(mid(y) * Math.PI / 180), d = Math.max(wide(x) * k / 440, wide(y) / 370, .005) * 1.5;
  return { lon0: mid(x) - 220 * d / k, lon1: mid(x) + 220 * d / k, lat0: mid(y) - 185 * d, lat1: mid(y) + 185 * d, w: 440, h: 370 };
})(), MW = MAPB.w, MH = MAPB.h;
const P = (lat, lon) => [((lon - MAPB.lon0) / (MAPB.lon1 - MAPB.lon0) * MW).toFixed(1), ((MAPB.lat1 - lat) / (MAPB.lat1 - MAPB.lat0) * MH).toFixed(1)];
function arcPath(a, b) {
  const [x1, y1] = P(a.lat, a.lon).map(Number), [x2, y2] = P(b.lat, b.lon).map(Number);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  let nx = -dy / len, ny = dx / len; if (ny > 0) { nx = -nx; ny = -ny; }
  const k = 0.18 * len, cx = mx + nx * k, cy = my + ny * k;
  return `M${x1},${y1} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2},${y2}`;
}
let flightRAF = 0;
function openFlight(f) {
  const L = f.legs, codes = [...new Set(L.flatMap(l => [l.from, l.to]))];
  const svg = `<svg viewBox="0 0 ${MW} ${MH}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s1"/><stop offset=".2" class="s2"/><stop offset=".55" class="s3"/><stop offset="1" class="s4"/></linearGradient></defs>
    <rect width="${MW}" height="${MH}" fill="url(#sea)"/>
    <path d="${COAST ? COAST.d : ""}" class="cl"/>
    <g class="ap">${L.map((l, k) => `<path id="leg${k}" d="${arcPath(AP[l.from], AP[l.to])}"/>`).join("")}</g>
    <path id="trail"/>
    ${codes.map(c => { const [x, y] = P(AP[c].lat, AP[c].lon); return `<g><circle cx="${x}" cy="${y}" r="3.5"/><text x="${x}" y="${+y + 23}">${AP[c].name}</text></g>`; }).join("")}
    <g id="plane"><path d="M12 0 L-7 -8 L-3 0 L-7 8 Z"/></g>
  </svg>`;
  let legsHtml = "";
  L.forEach((l, k) => {
    legsHtml += `<div class="leg">
      <div class="pt"><b>${localT(l.dep, l.from)}</b><span>${esc(apName(l.from, l.fromT))} 起飛</span></div>
      <div class="air">${esc(l.airline)} ${esc(l.no)}，飛 ${durTxt(new Date(l.arr) - new Date(l.dep))}
        ${l.no ? `　<a class="ft" href="https://www.flightradar24.com/data/flights/${l.no.toLowerCase()}" target="_blank" rel="noopener">即時位置</a>` : ""}</div>
      <div class="pt"><b>${localT(l.arr, l.to)}</b><span>${esc(apName(l.to, l.toT))} 降落</span></div></div>`;
    if (k < L.length - 1) legsHtml += `<div class="lay">在${AP[l.to].name}轉機 ${durTxt(new Date(L[k + 1].dep) - new Date(l.arr))}${f.note ? "，" + esc(f.note.replace(/^.*?：/, "").replace(/（.*?）/g, "")) : ""}</div>`;
  });
  const tzs = [...new Set(codes.map(c => AP[c].tz))];
  openSheet(`${sheetHead(esc(!ON.secret && f.who || (f.ret ? "回程" : "去程")), `${esc(f.date)} 週${esc(dowOf(f.date))}　${legNos(f)}`)}
    ${paxBlock(f)}
    <div class="map">${svg}</div>
    <div class="fst"><span id="fst"></span><button class="btn txt" id="fagain" hidden>再看一次</button></div><div class="fbar"><i id="fbar"></i></div>
    ${legsHtml}
    ${f.note && L.length === 1 ? `<p class="bp-nt">${esc(f.note)}</p>` : ""}
    ${tzs.length > 1 ? `<p class="tzn">${tzText(codes)}</p>` : ""}`);
  animateFlight(f);
}

// 「台灣 UTC+8，日本 UTC+9（比台灣快 1 小時）」
function tzText(codes) {
  const by = {}; codes.forEach(c => { const k = AP[c].tz; if (!by[k]) by[k] = new Set(); by[k].add(AP[c].at); });
  const z = Object.keys(by).map(Number), home = offOf(PL.home.tz, Date.parse(T.departAt)) / 36e5, far = z.filter(x => x !== home), d = far[0] - home;
  return "時間都是當地時間：" + z.map(x => `${[...by[x]].join("、")} UTC${x < 0 ? "−" : "+"}${Math.abs(x)}`).join("，") + (far.length === 1 && z.length === 2 ? `（比${PL.home.name}${d > 0 ? "快" : "慢"} ${Math.abs(d)} 小時）` : "");
}
function animateFlight(f) {
  const L = f.legs, paths = L.map((_, k) => $("#leg" + k)), lens = paths.map(p => p.getTotalLength());
  const plane = $("#plane"), trail = $("#trail"), st = $("#fst"), bar = $("#fbar");
  const t0 = +new Date(L[0].dep), t1 = +new Date(L[L.length - 1].arr);
  // 依時間算出飛機在哪一段、飛了多少
  const where = now => {
    for (let k = 0; k < L.length; k++) {
      const d = +new Date(L[k].dep), a = +new Date(L[k].arr);
      if (now < d) return { k, p: 0, ground: true };
      if (now <= a) return { k, p: (now - d) / (a - d) };
    }
    return { k: L.length - 1, p: 1 };
  };
  // 每一段先取 40 個點，動畫時直接查，不用每一格都重新量路線
  const N = 40, pts = paths.map((p, k) => Array.from({ length: N + 1 }, (_, i) => p.getPointAtLength(lens[k] * i / N)));
  const line = ps => ps.map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join("");
  const place = (k, p) => {
    const a = pts[k], i = Math.min(N - 1, Math.floor(p * N)), u = a[i], v = a[i + 1], r = p * N - i, q = { x: u.x + (v.x - u.x) * r, y: u.y + (v.y - u.y) * r };
    plane.setAttribute("transform", `translate(${q.x.toFixed(1)},${q.y.toFixed(1)}) rotate(${(Math.atan2(v.y - u.y, v.x - u.x) * 180 / Math.PI).toFixed(1)})`);
    trail.setAttribute("d", pts.slice(0, k).map(line).join("") + line([...a.slice(0, i + 1), q])); // 飛過的部分
  };
  const nowMs = Date.now();
  if (nowMs >= t0 && nowMs <= t1) {
    // 飛行中：顯示真實位置
    const tick = () => {
      const n = Date.now(), w = where(n);
      place(w.k, w.p);
      bar.style.width = ((n - t0) / (t1 - t0) * 100).toFixed(1) + "%";
      st.innerHTML = w.ground ? `<span class="dot warn"></span>在${AP[L[w.k].from].name}轉機中，下一班 ${localT(L[w.k].dep, L[w.k].from)} 起飛` : `<span class="dot ok"></span>${L[w.k].no || L[w.k].airline} 飛行中，還有 <b>${durTxt(+new Date(L[w.k].arr) - n)}</b>`;
      flightRAF = setTimeout(tick, 30000);
    };
    tick(); return;
  }
  const done = nowMs > t1;
  const days = homeDayNo(t0) - homeDayNo(nowMs);
  st.innerHTML = done ? `<span class="dot ok"></span>已抵達` : `<span class="dot warn"></span>${days > 0 ? `還有 <b>${days}</b> 天起飛` : "今天起飛"}，這是模擬`;
  bar.style.width = done ? "100%" : "0";
  if (done) { place(L.length - 1, 1); return; }
  // 模擬：照各段飛行時間的比例飛一趟（約 5 秒），轉機時停一下。飛完就停在終點，不一直重播，省電
  const durs = L.map(l => +new Date(l.arr) - +new Date(l.dep)), sum = durs.reduce((a, b) => a + b, 0), total = 5000, pause = 600, last = L.length - 1;
  const again = $("#fagain");
  const fly = () => {
    again.hidden = true;
    const start = performance.now(), step = now => {
      let t = Math.max(0, now - start), k = 0;
      for (; k <= last; k++) {
        const d = durs[k] / sum * total;
        if (t <= d) { place(k, t / d); break; }
        t -= d;
        if (k < last && t <= pause) { place(k, 1); break; }
        if (k < last) t -= pause;
      }
      if (k > last) { place(last, 1); again.hidden = false; return; }
      flightRAF = requestAnimationFrame(step);
    };
    flightRAF = requestAnimationFrame(step);
  };
  again.onclick = fly;
  if (reduce) { place(last, 1); return; }
  fly();
}
