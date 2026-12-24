// 工具：給司機看、會話、緊急、須知、分享、看整張畫。除了導航都不用網路
"use strict";
const TAXI = PL.taxi || ["Please take me to this address.", "請載我到這裡"];

function openDriver(x) {
  openSheet(`<div class="driver">
    <div class="say" lang="${PL.lang}">${esc(TAXI[0])}</div><div class="zh">（${esc(TAXI[1])}）</div>
    <div class="nm" lang="${PL.lang}">${esc(x.name).replace(/（.*）/, "<small>$&</small>")}</div>
    ${x.zip ? `<div class="zip">${esc(x.zip)}</div>` : ""}<div class="ad" lang="${PL.lang}">${esc(x.addr)}</div>
    ${x.note ? `<div class="nt" lang="${PL.lang}">${esc(x.note)}</div>` : ""}
    ${x.tel ? `<a class="tel" href="tel:${esc(x.tel)}">電話 ${esc(x.tel)}</a>` : ""}
    <div class="row2"><a class="btn" href="${mapUrl(x.map || x.addr)}" target="_blank" rel="noopener">開地圖</a><button class="btn xx-t">關閉</button></div>
  </div>`, true);
  keepAwake(true);
}
// 今晚住哪：照當地時間（凌晨 5 點前算前一晚）和組別挑
function stayTonight() {
  const t = new Date(placeNow().getTime() - 5 * 36e5), date = `${t.getUTCMonth() + 1}/${t.getUTCDate()}`;
  const g = group === "all" ? GIDS[0] : group;
  const mine = T.stays.filter(s => !s.g || s.g.includes(g));
  const hit = mine.find(s => (s.nights || []).includes(date));
  if (hit) return hit;
  // 出發前：第一間；旅程最後一天（退房日）或結束後：最後一間
  return tripState().before ? (mine[0] || T.stays[0]) : (mine[mine.length - 1] || T.stays[T.stays.length - 1]);
}
const stayDriver = s => ({ ...(s.ja || { name: s.name, addr: s.addr }), map: s.map });
// 螢幕恆亮：給司機、店員看的時候不要自己變暗
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && "wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => wakeLock = null); }
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}

// ---- 會話卡（內容在 place.js）：點一句會放大，拿給店員看 ----
function openPhrases() {
  openSheet(sheetHead(PL.langName + "會話卡", "點一句會放大，直接拿給店員看；＿＿ 的地方用手指給他看") +
    PL.phrases.map(([g, list], gi) => `<div class="shs">${esc(g)}</div>` + list.map(([zh, ja], i) =>
      `<button class="phr" data-ph="${gi}:${i}"><span class="ja" lang="${PL.lang}">${esc(ja)}</span><span class="zh">${esc(zh)}</span></button>`).join("")).join(""));
}
function showPhrase(gi, i) {
  const [zh, ja] = PL.phrases[gi][1][i];
  openSheet(`<div class="phbig"><div class="ja" lang="${PL.lang}">${esc(ja)}</div><div class="zh">${esc(zh)}</div>
    <div class="row2"><button class="btn" data-tool="phrases">回列表</button><button class="btn xx-t">關閉</button></div></div>`, true);
  keepAwake(true);
}

// ---- 緊急求助（號碼在 place.js）----
function openSos() {
  const s = stayTonight(), my = store.get("sosNote", "");
  openSheet(sheetHead("緊急求助", "點號碼直接撥打；沒網路也看得到") +
    `<div class="sos">${PL.sos.map(([n, t, d], i) => `<a class="sosr${i < 2 && n.length < 6 ? " loud" : ""}" href="tel:${n.replace(/[^\d+]/g, "")}"><span class="t">${esc(t)}</span><b>${esc(n)}</b><small>${esc(d)}</small></a>`).join("")}</div>
    ${ON.safe ? `<div class="shs">緊急卡（只存在這支手機）</div>
    <div class="box">${cardFilled() ? "給醫護人員看的，血型、過敏、聯絡人都在上面" : "還沒填。生病、受傷講不清楚時，打開給醫護人員看"}<br><button class="btn sm mt" data-tool="card">${cardFilled() ? "打開緊急卡" : "填緊急卡"}</button></div>` : ""}
    ${s ? `<div class="shs">今晚住宿</div>
    <div class="box"><b>${esc(s.name)}</b><div class="hint">${esc(s.addr)}</div>${s.ja && s.ja.tel ? `<a class="btn sm mt" href="tel:${esc(s.ja.tel.replace(/[^\d+]/g, ""))}">電話 ${esc(s.ja.tel)}</a>` : `<div class="hint">（住宿電話還沒填）</div>`}</div>` : ""}
    <div class="shs">我的緊急聯絡（只存在這支手機）</div>
    <textarea class="in" id="sosNote" rows="3" maxlength="300" placeholder="例如：旅平險理賠 0800-…、信用卡掛失 …、家人電話">${esc(my)}</textarea>
    <div class="hint">${esc(PL.sosTip || "")}</div>`);
}
function openTips() {
  openSheet(sheetHead("旅遊須知", "出發前看一次，在當地忘了再打開") +
    PL.tips.map(([t, d]) => `<div class="tip"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join(""));
}
// ---- 分享某一天：傳到 LINE 群組，對方點開就是那天 ----
async function shareDay(date) {
  const d = T.days.find(x => x.date === date); if (!d) return;
  const url = linkTo("#d=" + date);
  const text = `${T.title}｜${d.date} 週${d.dow}・${dayInfo(d).title}`;
  try {
    if (navigator.share) { await navigator.share({ title: text, text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`); toast("連結已複製，貼到群組就好");
  } catch (e) { if (e && e.name !== "AbortError") toast("沒辦法分享，請手動複製網址"); }
}
// ---- 看整張畫：畫的是哪裡、誰畫的 ----
function openPrint(k) {
  const p = printInfo(k); if (!p) return;
  openSheet(`${sheetHead(esc(shortTitle(p)), `${esc(p.by)}，${esc(p.year)}`)}<img class="pfull" src="${printSrc(p.full, true)}" alt="${esc(p.by)}《${esc(shortTitle(p))}》整張">
    <p class="pnote">${esc(p.note)}</p><p class="src">《${esc(p.title)}》，<a href="${esc(p.url || T.printFrom.url + p.id)}" target="_blank" rel="noopener">${esc(p.from || T.printFrom.name)}</a>收藏，公有領域。</p>`);
  // 沒網路又沒看過整張：先放頁面上那張裁切
  const im = $("#sheet .pfull"); let half = false;
  im.onerror = () => { if (half) im.outerHTML = `<p class="empty">這張畫還沒存進手機，有網路的時候才看得到。</p>`; else { half = true; im.src = printSrc(k); } };
}

const TOOLS = {
  driver: () => openDriver(stayDriver(stayTonight())),
  phrases: () => { keepAwake(false); openPhrases(); },
  sos: () => openSos(),
  tips: () => openTips(),
  safe: () => openSafe(),
  card: () => cardFilled() ? showCard() : openCard(),
  tix: () => openTix(),
  map: () => { const st = tripState(); openMap(st.before ? st.first : st.idx < 0 ? T.days.length - 1 : st.idx); },
  share: () => { const { idx } = tripState(); shareDay(T.days[idx >= 0 ? idx : curDay].date); },
  album: () => openAlbum(),
  backup: () => Backup.save()
};
function initTools() {
  document.addEventListener("click", e => {
    if (e.target.id === "modal" || e.target.closest(".xx,.xx-t")) return closeSheet();
    const on = s => e.target.closest(`[data-${s}]`); let b;
    if ((b = on("tool"))) TOOLS[b.dataset.tool]();
    else if ((b = on("print"))) openPrint(b.dataset.print);
    else if ((b = on("map"))) openMap(+b.dataset.map);
    else if ((b = on("tixday"))) openTix(b.dataset.tixday);
    else if ((b = on("tix"))) showTix(b.dataset.tix);
    else if ((b = on("tixdel"))) Tix.remove(b.dataset.tixdel);
    else if ((b = on("ph"))) showPhrase(...b.dataset.ph.split(":").map(Number));
    else if ((b = on("share"))) shareDay(b.dataset.share);
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
  document.addEventListener("input", e => { if (e.target.id === "sosNote") store.set("sosNote", e.target.value); });
  // 沒網路時在畫面下緣提示（行程、住宿、會話卡都照樣能看）
  const bar = document.createElement("div"); bar.className = "offline"; bar.textContent = "沒有網路，行程和住宿照樣能看"; document.body.append(bar);
  const upd = () => bar.classList.toggle("on", !navigator.onLine);
  addEventListener("online", upd); addEventListener("offline", upd); upd();
}
