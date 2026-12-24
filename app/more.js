// 附錄：工具、天氣、匯率、住宿、給司機看、留念和備份、底色、奧付
"use strict";

/* ---------- 天氣、匯率：跟網路上要 ---------- */
const WX = { 0: "晴", 1: "晴時多雲", 2: "多雲", 3: "陰", 45: "霧", 48: "霧", 51: "毛毛雨", 53: "毛毛雨", 55: "毛毛雨", 56: "凍雨", 57: "凍雨", 61: "小雨", 63: "雨", 65: "大雨", 66: "凍雨", 67: "凍雨", 71: "小雪", 73: "雪", 75: "大雪", 77: "雪", 80: "陣雨", 81: "陣雨", 82: "大陣雨", 85: "陣雪", 86: "大陣雪", 95: "雷雨", 96: "雷雨", 99: "雷雨" };
const wx = c => WX[c] || "—";
const deg = n => String(Math.round(n)).replace("-", "−");
const CITIES = PL.cities; // 在 place.js
const netFail = {}, netTry = {};
async function fetchWeather() {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${CITIES.map(c => c.lat).join(",")}&longitude=${CITIES.map(c => c.lon).join(",")}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=${encodeURIComponent(PL.tz)}&forecast_days=16`;
  const res = await fetchT(url, {}, 12000); if (!res.ok) throw new Error("wx");
  const r = await res.json(), arr = Array.isArray(r) ? r : [r];
  if (!arr[0] || !arr[0].daily) throw new Error("wx");
  const out = {}; CITIES.forEach((c, i) => { out[c.k] = arr[i]; });
  out.at = Date.now(); store.set("wx", out);
}
async function fetchRate() {
  const r = await (await fetchT("https://open.er-api.com/v6/latest/" + CUR.code, {}, 12000)).json();
  if (r.result !== "success" || !r.rates || !r.rates[HOME.code]) throw new Error("rate");
  store.set("fx", { rate: r.rates[HOME.code], at: r.time_last_update_unix * 1000, got: Date.now() });
}
// 天氣超過一小時、匯率超過 20 小時（那邊一天只更新一次）才重抓；失敗的話隔 10 分鐘再試
function freshen() {
  const w = store.get("wx", null), fx = store.get("fx", null), now = Date.now();
  const ask = (k, old, get) => {
    if (!old || now - (netTry[k] || 0) < 10 * 6e4) return;
    netTry[k] = now; get().then(() => { netFail[k] = false; }, () => { netFail[k] = true; }).then(redraw);
  };
  ask("wx", ON.wx && (!w || CITIES.some(c => !w[c.k]) || now - w.at > 60 * 6e4), fetchWeather);
  ask("fx", ON.fx && (!fx || now - (fx.got || fx.at) > 20 * 36e5), fetchRate);
}

/* ---------- 給司機看的地點：住宿，和其他地方（機場） ---------- */
const DESTS = [...T.stays.filter(s => s.ja).map(s => ({ key: "s" + T.stays.indexOf(s), label: s.name, ...s.ja, map: s.map })), ...T.taxi.map((t, i) => ({ key: "t" + i, map: t.name, ...t }))];

/* ---------- 一塊一塊的內容，順序在 index.html ---------- */
const MORE = {
  tools(st) {
    const s = stayTonight(), tool = (k, name, sub, cls = "") => `<button class="tool${cls}" data-tool="${k}"><b>${name}</b><small>${sub}</small></button>`;
    return `<h3 class="sec">工具</h3><div class="tgrid">
      ${s ? `<a class="tool" href="${navUrl((s.ja && s.ja.addr) || s.map)}" target="_blank" rel="noopener"><b>回住宿</b><small>${esc(s.name.replace(/（.*?）/, ""))}</small></a>${tool("driver", "給司機看", `住宿的${PL.langName}地址`)}` : ""}
      ${tool("tix", "票券", Tix.list.length ? `存了 ${Tix.list.length} 張` : "訂位截圖、QR 碼")}
      ${tool("map", "路線圖", `${st.idx >= 0 ? "今天" : "每天"}要去的地方`)}
      ${tool("phrases", PL.langName + "會話", "點一句拿給店員看")}
      ${tool("sos", "緊急求助", esc(PL.sosHint || "報警、救護車"), " red")}
      ${tool("tips", "旅遊須知", esc(PL.tipsHint || "出發前看一次"))}
      ${ON.safe ? tool("safe", "報平安", "今天的行程傳給家人") : tool("share", "分享行程", "傳到群組")}
    </div>`;
  },
  weather(st) {
    if (!ON.wx) return "";
    const w = store.get("wx", null), now = `<small>${PL.name}現在 ${hhmm(placeNow())}</small>`;
    if (!w || !w[CITIES[0].k]) return `<h3 class="sec">天氣${now}</h3><p class="hint">${netFail.wx ? "目前連不上天氣服務，等一下再看" : "讀取中"}</p>`;
    const city = c => {
      const d = w[c.k]; if (!d || !d.current) return "";
      const t0 = Math.max(0, d.daily.time.indexOf(placeNow().toISOString().slice(0, 10)));
      return `<div><h4>${c.name}</h4><div class="wx-n"><b>${deg(d.current.temperature_2m)}°</b><span>${wx(d.current.weather_code)}<br>${deg(d.daily.temperature_2m_min[t0])}～${deg(d.daily.temperature_2m_max[t0])}°</span></div></div>`;
    };
    // 旅行日期進入預報範圍（16 天內）後，顯示那幾天的預報
    const trip = T.days.map(d => [d, dayForecast(d)]).filter(x => x[1]), word = s => /雪/.test(s) ? "雪" : /雨/.test(s) ? "雨" : /霧/.test(s) ? "霧" : /晴/.test(s) ? "晴" : "雲";
    return `<h3 class="sec">天氣${now}</h3><div class="wx2">${CITIES.filter(c => c.show).map(city).join("")}</div>
      ${trip.length ? `<p class="hint mt">旅行期間的預報</p><div class="wxd">${trip.map(([d, f]) => `<div>${esc(d.date)}<b>${word(f.text)}</b><i>${deg(f.lo)}～${deg(f.hi)}°</i>雨 ${f.rain ?? "–"}%</div>`).join("")}</div>` : ""}
      <p class="src">Open-Meteo・${stamp(w.at)} 更新${trip.length || !st.before ? "" : "，出發前 16 天會出現旅行那幾天的預報"}</p>`;
  },
  rate() {
    if (!ON.fx) return "";
    const fx = store.get("fx", null); if (!fx) return `<h3 class="sec">匯率</h3><p class="hint">${netFail.fx ? "目前連不上匯率服務，記帳先用自訂匯率" : "讀取中"}</p>`;
    const j = store.get("convJ", CUR.sample), same = Math.abs(M.rate - fx.rate) < .0005;
    return `<h3 class="sec">匯率<small>1 ${CUR.name} = ${fx.rate.toFixed(4)} ${HOME.name}</small></h3>
      <div class="conv"><label><span>${CUR.sign}</span><input class="in" id="convIn" type="number" inputmode="decimal" aria-label="${CUR.name}金額" value="${j || ""}"></label><span aria-hidden="true">＝</span><output id="convOut">${fmtT((j || 0) * fx.rate)}</output></div>
      <div class="fx-f"><p class="src">市場匯率，跟銀行換匯價會差一點<br>${new Date(fx.at).toLocaleDateString("zh-TW")} 更新</p>${same ? `<span class="hint">記帳已套用</span>` : `<button class="btn txt" id="useRate">套用到記帳</button>`}</div>`;
  },
  stays() {
    return !T.stays.length ? "" : `<h3 class="sec">住宿</h3><div class="staylist">${T.stays.map((s, i) => `<article class="stay">
      <p class="stay-d">${esc(s.date)}</p><h4>${esc(s.name)}</h4>
      <ul><li>${esc(s.addr)}</li><li>${esc(s.station)}</li><li>${esc(s.time)}</li>${s.extra ? `<li class="neg">${esc(s.extra)}</li>` : ""}</ul>
      <div class="row2"><a class="btn sm" href="${mapUrl(s.map)}" target="_blank" rel="noopener">開地圖</a>${s.ja ? `<button class="btn sm" data-taxi="s${i}">給司機看</button>` : ""}</div>
    </article>`).join("")}</div>`;
  },
  taxi() {
    return !DESTS.length ? "" : `<h3 class="sec">給司機看</h3><p class="hint">搭計程車時點一下，手機拿給司機看${PL.langName}地址。</p><div class="taxis">${DESTS.map(x => `<button data-taxi="${x.key}">${esc(x.label)}</button>`).join("")}</div>`;
  },
  keep() {
    const n = Memo.count(), k = T.days.length, only = ["照片", "票券", ON.safe && "緊急卡", !Acct.logged() && "清單", !Acct.logged() && "帳"].filter(Boolean).join("、");
    return `<h3 class="sec">留念和備份</h3>
      <p>${n ? `照片和一句話寫了 ${n} 天${n < k ? `，還有 ${k - n} 天空著` : "，每天都有了"}。` : "每天那一頁都能放一張照片、寫一句話，回來就是一本留念。"}可以把整本存成 PDF，傳給別人或印出來。</p>
      <div class="row2"><button class="btn" data-tool="album">存成 PDF</button>${n < k ? `<button class="btn txt" data-turn="${dayId(Memo.next())}">從 ${esc(T.days[Memo.next()].date)} 開始寫</button>` : ""}</div>
      <p class="hint mt">${only}都只在這支手機裡。換手機、清除瀏覽器資料以前，先存一份備份，到新手機再放回去。</p>
      <div class="row2"><button class="btn sm" data-tool="backup">存一份備份</button><label class="btn sm"><span>放回備份</span><input type="file" accept="application/json,.json" class="vh" data-restore></label></div>`;
  },
  look() {
    const now = store.get("look", "day");
    return `<h3 class="sec">底色</h3><div class="opts" role="group" aria-label="底色">${Object.entries(LOOKS).map(([k, t]) => `<button data-look="${k}" class="${k === now ? "on" : ""}" aria-pressed="${k === now}">${t}</button>`).join("")}</div>`;
  },
  // 奧付：日本的書最後面，寫這本是哪裡來的
  colophon() {
    const p = printInfo(BOOK.cover), q = printInfo(PAGE_PRINTS.more);
    return `<dl class="okuzuke"><div><dt>書名</dt><dd>${esc(T.title)}</dd></div><div><dt>日期</dt><dd>${esc(BOOK.when)}</dd></div>
      ${p ? `<div><dt>封面</dt><dd>${esc(p.by)}<button class="ft" data-print="${esc(BOOK.cover)}">〈${esc(shortTitle(p))}〉</button></dd></div>` : ""}
      ${q || p ? `<div><dt>畫</dt><dd>都是沒有版權問題的老畫，${esc(T.printFrom.name)}等地收藏。點畫看說明</dd></div>` : ""}
      <div><dt>行程</dt><dd>${T.SHEET_URL ? "以試算表為準，隨時會改" : "寫在這本書裡"}</dd></div><div><dt>更新</dt><dd>${esc(T.updated)}，${esc(window.APP_VER || "")}</dd></div></dl>
      <div class="row2"><button class="btn sm" data-turn="shelf">回書架</button></div>`;
  }
};
function renderMore() { const st = tripState(); for (const k in MORE) put($("#" + k), MORE[k](st)); }
function initMore() {
  $("#more").addEventListener("click", e => {
    const l = e.target.closest("[data-look]"); if (l) { store.set("look", l.dataset.look); setLook(); draw("more"); return; }
    const t = e.target.closest("[data-taxi]"); if (t) { const x = DESTS.find(d => d.key === t.dataset.taxi); if (x) openDriver(x); return; }
    if (e.target.closest("#useRate")) { const fx = store.get("fx", null); if (fx) { M.rate = +fx.rate.toFixed(4); store.set("rate", M.rate); toast("記帳匯率已更新"); draw("more"); refreshMoney(); } }
  });
  $("#more").addEventListener("input", e => {
    if (e.target.id !== "convIn") return;
    const fx = store.get("fx", null), j = parseFloat(e.target.value) || 0; store.set("convJ", j);
    if (fx) $("#convOut").textContent = fmtT(j * fx.rate);
  });
}
