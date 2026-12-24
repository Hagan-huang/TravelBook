// 行程：一天一頁
"use strict";

/* =========================================================
   每一天的頁接在「準備」和「記帳」中間：日期列、畫和直書標題、行程、留念
   ========================================================= */
$("#money").insertAdjacentHTML("beforebegin", T.days.map((d, i) => `<section class="page day" id="${dayId(i)}" tabindex="-1">
  <nav class="rail${T.days.length > 9 ? " long" : ""}" style="--days:${T.days.length}" aria-label="選日期"></nav>
  <div class="sky" aria-hidden="true"></div>
  <div class="leaf spread">
    <header class="lead"><div class="scene"></div><h2 class="lead-t"></h2><div class="lead-c"></div></header>
    <div class="wrap"><div class="gsel"></div><div class="dview"></div><section class="memo"></section><div class="rd"></div></div>
  </div>
  <footer class="folio"></footer>
</section>`).join(""));

const GIDS = T.groups.map(g => g.id);
let group; // 看哪一組的行程，"all" 是全部
hold(() => { group = store.load("group", GIDS[0]); if (group !== "all" && !GIDS.includes(group)) group = GIDS[0] || "all"; });
const itemGroups = (it, d) => it.g || d.g || GIDS;
const visibleItems = d => group === "all" ? d.items : d.items.filter(it => itemGroups(it, d).includes(group));
// 照時間排（試算表裡的列不一定照順序）：「上午」「晚上」排在差不多的位置，沒寫時間的放最前面
const rank = t => { const m = String(t).match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 100 + +m[2] : ({ "早上": 800, "上午": 900, "中午": 1200, "下午": 1400, "傍晚": 1700, "晚上": 2000 }[t] ?? -1); };
const dayItems = d => visibleItems(d).map((it, k) => [it, k]).sort((x, y) => rank(x[0].t) - rank(y[0].t) || x[1] - y[1]).map(x => x[0]);
// 這天對自己這組來說的標題、住宿、人數
const dayInfo = d => ({ title: d.title || `第${cn(T.days.indexOf(d) + 1)}天`, stay: d.stay || (stayOn(d.date) || {}).name, people: d.people, wx: d.wx, ...((group !== "all" && d.alt && d.alt[group]) || {}) });
const hasBed = inf => !/^[—-]?$/.test(inf.stay || ""); // 那天有住的地方（回國那天寫「—」）

function groupSel() {
  if (!ON.groups) return "";
  const g = groupInfo(), opt = (id, name) => `<button data-g="${id}" class="${group === id ? "on" : ""}" aria-pressed="${group === id}">${esc(name)}</button>`;
  return `<div class="opts" role="group" aria-label="看誰的行程">${T.groups.map(x => opt(x.id, x.name)).join("")}${opt("all", "全部")}</div><p>${esc(g ? g.desc : "所有組一起看")}</p>`;
}
const railHtml = (i, st) => T.days.map((d, j) => `<button class="dt${j === i ? " on" : ""}${j < st.first ? " off" : ""}${j === st.idx ? " now" : ""}" data-turn="${dayId(j)}"${j === i ? ' aria-current="page"' : ""} aria-label="${esc(d.date)} 週${esc(d.dow)}${j === st.idx ? "，今天" : ""}"><b>${esc(d.date.split("/")[1])}</b><small>${esc(d.dow)}</small><em>${brk(dayInfo(d).title)}</em></button>`).join("");
function setGroup(g) {
  group = g; store.set("group", g); curDay = Math.max(curDay, firstDay());
  redraw(); updateBanners();
  if (dayOf(here) >= 0 && dayOf(here) < firstDay()) turnTo(dayId(firstDay())); // 這天他們還沒到：翻到那組的第一天
}
function initDays() {
  // 「行程」先翻到今天（當地時間）；出發前是自己的第一天，結束後是最後一天
  const s = tripState(); curDay = s.after ? T.days.length - 1 : Math.max(s.idx, s.first);
  $$(".rail").forEach(r => sizes.observe(r));
  $("#book").addEventListener("click", e => {
    const g = e.target.closest("[data-g]"); if (g) { if (g.dataset.g !== group) setGroup(g.dataset.g); return; }
    // 點價錢：在下面展開這筆錢怎麼算的
    const pc = e.target.closest("button.pchip");
    if (pc) { const box = $(".pbrk", pc.closest(".it")); box.hidden = !box.hidden; pc.setAttribute("aria-expanded", !box.hidden); return; }
    if (e.target.closest("[data-past]")) { showPast = showPast === dayOf(here) ? -1 : dayOf(here); draw(here); return; }
    if (e.target.closest("[data-reload]")) loadItin(true);
  });
}

// 導航：從目前位置搭大眾運輸過去
const navUrl = q => "https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=" + encodeURIComponent(q);
// 最晚幾點要到（一天的第幾分鐘）：先看「16:00 前」「20:30 截止」「最晚 12:55」，再看「9:00–17:00」的後面那個；只寫開門時間的回傳 null
function closeMin(s) {
  s = String(s || "");
  let m = s.match(/(\d{1,2}):(\d{2})\s*(?:前|截止)/) || s.match(/(?:最晚|最後)\D{0,6}(\d{1,2}):(\d{2})/);
  if (m) return +m[1] * 60 + +m[2];
  m = s.match(/\d{1,2}:\d{2}\s*[–—~～-]\s*(翌\s*)?(\d{1,2}):(\d{2})/);
  return m ? +m[2] * 60 + +m[3] + (m[1] ? 1440 : 0) : null;
}
// 這天看哪個城市的天氣：trip.js 有指定就用指定的，沒有就看住哪裡
const cityOf = d => { const i = dayInfo(d), s = i.stay || ""; return i.wx || (CITIES.find(c => s.includes(c.name) || s.toLowerCase().includes(c.k)) || CITIES[0] || {}).k; };
// 這天的預報（16 天內才有）
function dayForecast(d) {
  const w = store.get("wx", null), x = w && w[cityOf(d)], k = x && x.daily ? x.daily.time.indexOf(isoOf(d)) : -1;
  if (k < 0) return null;
  return { text: wx(x.daily.weather_code[k]), lo: Math.round(x.daily.temperature_2m_min[k]), hi: Math.round(x.daily.temperature_2m_max[k]), rain: x.daily.precipitation_probability_max[k] };
}
const castText = f => `${f.text} ${deg(f.lo)}～${deg(f.hi)}°${f.rain != null ? `，雨 ${f.rain}%` : ""}`;
// 日出日落：用日期和位置算出來的，不用上網，誤差一分鐘左右
function sun(d) {
  const c = CITIES.find(x => x.k === cityOf(d)), sin = x => Math.sin(x * Math.PI / 180), cos = x => Math.cos(x * Math.PI / 180), D = 180 / Math.PI;
  const n = Math.round(Date.parse(isoOf(d) + "T12:00:00Z") / 864e5 - 10957.5) - c.lon / 360, m = 357.5291 + .98560028 * n;
  const l = m + 1.9148 * sin(m) + .02 * sin(2 * m) + 282.9372, dec = Math.asin(sin(l) * sin(23.4397)) * D;
  const noon = n + .0053 * sin(m) - .0069 * sin(2 * l), w = Math.acos((sin(-.833) - sin(c.lat) * sin(dec)) / (cos(c.lat) * cos(dec))) * D / 360;
  return [noon - w, noon + w].map(x => hhmm(localAt(PL.tz, (x + 10957.5) * 864e5 + 3e4)));
}
const sunText = d => { if (!ON.wx) return ""; const [a, b] = sun(d); return `日出 ${a}，日落 ${b}`; };

// 一項行程
function itemHtml(it, k, d, ctx) {
  const st = !ctx.live ? "" : it === ctx.cur ? "now" : it === ctx.nxt ? "next" : toMin(it.t) != null && toMin(it.t) < ctx.nm ? "past" : "";
  const tags = [];
  if (st === "now") tags.push(`<span class="live">現在</span>`);
  if (st === "next") tags.push(`<span class="next">下一個</span>`);
  if (/會合|集合/.test(it.text)) tags.push(`<span class="meet">集合</span>`);
  if (it.tbd) tags.push(`<span>還沒確定</span>`);
  if (it.people) tags.push(`<span>${esc(it.people)}</span>`);
  // 看「全部」時，標出這項是哪幾組的
  const only = group === "all" && itemGroups(it, d).length < GIDS.length ? `<p class="gs">${itemGroups(it, d).map(id => esc(gName(id))).join("、")}</p>` : "";
  const time = `<time>${it.t === "—" ? "" : esc(it.t)}</time>`;
  // 關門倒數
  let left = "";
  if (ctx.live && it.close && st !== "past") {
    const cm = closeMin(it.close), r = cm == null ? null : cm - ctx.nm;
    if (r != null && r <= 0) left = `<span class="cdn over">已經過了</span>`;
    else if (r != null && r <= 120) left = `<span class="cdn${r <= 45 ? " warn" : ""}">還有 ${fmtDur(r)}</span>`;
  }
  const { tag, more } = priceTag(priceOf(it)), name = brk(it.text);
  // 有價格標籤了，備註裡只寫「約 ¥500」這種就不用再重複一次
  const nt = it.type === "move" ? cleanNote(it.note) : tag ? String(it.note || "").split(/[；，]/).filter(x => !onlyPrice.test(x)).join("，") : it.note;
  // 旅行當天按下去直接導航；出發前只是看地圖
  const url = it.map ? (ctx.live ? navUrl(it.map) : mapUrl(it.map)) : "";
  const foot = it.close ? `<div class="mf"><span>${nb(it.close)}</span>${left}</div>` : "";
  const mode = it.mode ? `<i>${esc(it.mode)}</i>` : "";
  return `<li class="it t-${it.type}${st ? " lv-" + st : ""}${tags.length ? " hk" : ""}" data-k="${k}">
    ${time}<div class="bd">${tag}${tags.length ? `<p class="k">${tags.join("")}</p>` : ""}${url ? `<a class="n" href="${url}" target="_blank" rel="noopener" title="${ctx.live ? "開路線" : "看地圖"}">${mode}${name}</a>` : `<p class="n">${mode}${name}</p>`}${only}${nt ? `<p class="sub">${nb(nt)}</p>` : ""}${foot}${more}</div></li>`;
}
let showPast = -1; // 哪一天走過的行程要攤開
function renderDay(i) {
  const d = T.days[i], pg = $("#" + dayId(i)), st = tripState(), inf = dayInfo(d), g = groupInfo(), items = dayItems(d);
  const away = !!g && i < g.arrive, title = away ? `還在${PL.home.name}` : inf.title;
  put($(".rail", pg), railHtml(i, st));
  const h = $(".lead-t", pg); if (put(h, tate(title))) { h.setAttribute("aria-label", title); h.classList.toggle("still", inked.has(printOf(pg.id))); }
  const f = dayForecast(d), tix = Tix.of(d.date).length;
  put($(".lead-c", pg), `<p class="dh-s"><b>${esc(d.date)} 週${esc(d.dow)}</b>${away ? "" : `${hasBed(inf) ? `<span>住 ${esc(inf.stay)}</span>` : ""}${inf.people ? `<span>${esc(inf.people)}</span>` : ""}${f ? `<span>${castText(f)}</span>` : ""}<span>${sunText(d)}</span>`}</p>
    <div class="dh-t">${!away && ON.map && mapScenes(d).length ? `<button class="btn txt" data-map="${i}">路線圖</button>` : ""}<button class="btn txt" data-tixday="${esc(d.date)}">票券${tix ? ` ${tix}` : ""}</button><button class="btn txt" data-share="${esc(d.date)}">分享這天</button></div>`);
  put($(".gsel", pg), groupSel());
  // 今天：標出「現在」、已經過去的項目，關門時間倒數
  const nm = placeMin(), live = !away && i === st.idx, timed = live ? items.filter(it => toMin(it.t) != null) : [];
  const ctx = { live, nm, cur: [...timed].reverse().find(it => toMin(it.t) <= nm), nxt: timed.find(it => toMin(it.t) > nm) };
  // 走過的先收起來，打開就看到現在這一站
  const past = timed.filter(it => it !== ctx.cur && toMin(it.t) < nm).length, fold = past > 2 && showPast !== i;
  const v = $(".dview", pg), open = $$(".it [aria-expanded=true]", v).map(b => b.closest(".it").dataset.k);
  const html = away
    ? `<div class="away"><p>${esc(T.days[g.arrive].date)} 才出發</p>${esc(g.name)}這天還沒到${PL.name}<br><button class="btn sm" data-turn="${dayId(g.arrive)}">看 ${esc(T.days[g.arrive].date)} 的行程</button></div>`
    : `${past > 2 ? `<button class="btn txt past-b" data-past aria-expanded="${!fold}">${fold ? `前面走過的 ${past} 個` : "把走過的收起來"}</button>` : ""}<ol class="tl${fold ? " fold" : ""}">${items.map((it, k) => itemHtml(it, k, d, ctx)).join("")}</ol>${items.length ? "" : `<p class="hint">這天還沒有行程。</p>`}${costCard(d, items)}`;
  if (put(v, html)) open.forEach(k => { const b = $(`.it[data-k="${k}"] .pchip`, v); if (b) b.click(); }); // 重寫以前攤開的價錢，寫完再攤開
  // 留念：旅行中放在行程後面，回來以後放在最前面
  const m = $(".memo", pg); if (m.nextElementSibling === v !== st.after) v.insertAdjacentElement(st.after ? "beforebegin" : "afterend", m);
  if (put(m, Memo.html(d)) && here === pg.id) Memo.hang(m);
  put($(".rd", pg), itinLine());
}
