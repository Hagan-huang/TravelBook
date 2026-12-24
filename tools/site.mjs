// 旅遊書維護小工具（電腦要先裝 Node.js；在專案資料夾裡執行）
//   node tools/site.mjs sync      從試算表抓最新行程，更新那本的 itin.js（第一次打開、沒網路時用的快照），補上標題字型少的字和加到主畫面用的設定檔
//   node tools/site.mjs check     上線前檢查：檔案、版本號、行程格式、沒有價格的項目、流量
//   node tools/site.mjs release   換新版本號，大家的手機才會拿到新檔案（上線前最後一步）
// 只想處理某一本：後面加資料夾名稱，例如 node tools/site.mjs check 2027-kansai。沒寫的話，sync 做還沒結束的，check 全部都看
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = f => readFileSync(join(ROOT, f), "utf8");
const write = (f, s) => writeFileSync(join(ROOT, f), s);
// trips/ 裡的檔案都是「window.某某 = {...}」，借一個假的 window 讀出來
const load = f => { const w = {}; new Function("window", read(f))(w); return w; };
const now = new Date(), pad = n => String(n).padStart(2, "0");
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const BOOKS = load("trips/list.js").BOOKS;
// 一本書的全部資料
const book = b => { const dir = `trips/${b.id}`; return { b, dir, T: load(`${dir}/trip.js`).TRIP, PL: load(`${dir}/place.js`).PLACE, G: load(`${dir}/geo.js`).GEO, PB: load(`${dir}/prices.js`).PRICES, snap: load(`${dir}/itin.js`).ITIN_SNAPSHOT }; };
// 「1/13」→「2027-01-13」；跨年的旅行，月份比出發那個月小的是隔年
const isoOf = (T, date) => { const [m, d] = date.split("/"); return `${+T.departAt.slice(0, 4) + (+m < +T.departAt.slice(5, 7) ? 1 : 0)}-${pad(m)}-${pad(d)}`; };
const over = T => isoOf(T, T.days[T.days.length - 1].date) < today;
const only = process.argv[3]; if (only && !BOOKS.some(b => b.id === only)) { console.log(`trips/list.js 裡沒有「${only}」`); process.exit(1); }
const picked = BOOKS.filter(b => !only || b.id === only).map(book);
// sw.js 開頭列的檔案清單
const SW = new Function("self", read("sw.js") + "\nreturn { CORE, BOOK, PICS, V };")({ addEventListener() {} });

// 後端程式是哪一天的。改了要貼到試算表那邊才算數，忘了貼就會不能登入
const GAS = "apps-script/Code.gs", gasVer = s => (s.match(/^const VER = '(.+?)';/m) || [])[1];

async function fetchItin(T) {
  const r = await fetch(`${T.SHEET_URL}?action=itin`, { signal: AbortSignal.timeout(30000) });
  const d = await r.json();
  if (!d.ok || !d.items?.length) throw new Error("試算表裡還沒有行程");
  return { days: d.days, items: d.items, ver: d.ver };
}

// 標題字型只下載列出來的字：每本都會用到的在 app/open.js 的 BASE 和 ODD，各本多出來的在 trips/list.js 的 font。這本的 font 該有哪些字（哪些地方用標題字型，寫在 app/print.js 的 titleChars）
const BASE = ["BASE", "ODD"].map(k => JSON.parse(read("app/open.js").match(new RegExp(`const ${k} = (".*?");\\n`))[1])).join("");
const titleChars = new Function(read("app/print.js").match(/const titleChars = [\s\S]*?\n};/)[0] + "return titleChars;")();
const fontOf = ({ b, T, PL, G, PB }, itin) => [...new Set(b.title + titleChars([...itin.days, { items: itin.items }], T, PL, G || {}, PB || {}))].filter(c => /\S/.test(c) && !BASE.includes(c)).sort().join("");

// 加到主畫面用的設定檔：每本一份，跟最外層的 manifest.webmanifest 一樣，只差從主畫面第一次打開時先到這一本（app/open.js 的 ?home=）
const homeFile = b => { const m = JSON.parse(read("manifest.webmanifest")); return JSON.stringify({ ...m, start_url: "../../?home=" + b.id, scope: "../../", icons: m.icons.map(i => ({ ...i, src: "../../" + i.src })) }, null, 2) + "\n"; };

async function sync() {
  for (const k of picked) if (only || !over(k.T)) await syncOne(k);
}
async function syncOne(k) {
  const { b, dir, T } = k; write(`${dir}/manifest.webmanifest`, homeFile(b));
  let d = k.snap; if (T.SHEET_URL) try { d = await fetchItin(T); } catch (e) { console.log(`${b.title}：${e.message}，${dir}/itin.js 沒有動`); process.exitCode = 1; return; }
  if (!T.SHEET_URL) console.log(`${b.title}：沒有接試算表，行程直接寫在 ${dir}/itin.js`);
  const rows = a => a.map(x => "    " + JSON.stringify(x)).join(",\n");
  if (T.SHEET_URL) write(`${dir}/itin.js`, `// 自動產生，不要手動改。${today} 從 Google 試算表抓的行程快照：
// 第一次打開網站、還沒連上試算表（或沒網路）時先用這份。更新：node tools/site.mjs sync
window.ITIN_SNAPSHOT = {
  ok: true,
  days: [
${rows(d.days)}
  ],
  items: [
${rows(d.items)}
  ]
};
`);
  if (T.SHEET_URL) console.log(`${b.title}：itin.js 已更新，${d.days.length} 天、${d.items.length} 個行程`);
  const font = fontOf(k, d), diff = (a, c) => [...a].filter(x => !c.includes(x)).join(""), add = diff(font, b.font), cut = diff(b.font, font);
  if (add || cut) {
    const l = read("trips/list.js"), at = l.indexOf(`id: "${b.id}"`); write("trips/list.js", l.slice(0, at) + l.slice(at).replace(/font: "[^"]*"/, () => `font: "${font}"`)); b.font = font;
    console.log("標題字型" + [add && `補上「${add}」`, cut && `拿掉用不到的「${cut}」`].filter(Boolean).join("，"));
  }
}

const kb = f => { const b = readFileSync(join(ROOT, f)); return (/\.(webp|png)$/.test(f) ? b : gzipSync(b)).length / 1024; };
const bare = u => u.replace(/^\.\//, "").replace(/\?v=\d+$/, "");

async function check() {
  const bad = [], note = [], html = read("index.html");
  // 1 版本號：index.html 和 sw.js 裡的每一個都要一樣
  const vers = new Set([...(html + read("sw.js")).matchAll(/(?:\?v=|APP_VER="v|V = ")(\d{10})/g)].map(m => m[1]));
  if (vers.size !== 1) bad.push(`版本號不一致：${[...vers].join("、")}（執行 release 會全部換成同一個）`);
  if (!existsSync(join(ROOT, ".gitignore")) || !read(".gitignore").includes("trips/*/private.json")) bad.push(".gitignore 要有 trips/*/private.json，私人資料才不會上傳");
  // 團體密碼只填在 Apps Script：這個資料夾是公開的，寫在這裡就等於告訴所有人
  if (existsSync(join(ROOT, GAS)) && !/^const PASSWORD = '請改成你們的團體密碼';$/m.test(read(GAS))) bad.push(`${GAS} 第 7 行填了密碼。這個檔案是公開的，要改回「請改成你們的團體密碼」，密碼只填在 Apps Script 裡`);
  // 2 檔案都在
  const refs = [...html.matchAll(/(?:src|href)="([^":]+?)(?:\?v=\d+)?"/g)].map(m => m[1]).filter(f => !f.startsWith("#")), core = SW.CORE.map(bare);
  for (const f of new Set([...refs, ...core, ...SW.PICS.map(bare)])) if (!existsSync(join(ROOT, f))) bad.push(`找不到檔案：${f}`);
  // index.html 用到的程式和樣式，sw.js 都要存，沒網路才打得開
  for (const f of refs) if (/\.(js|css)$/.test(f) && !core.includes(f)) bad.push(`sw.js 的 CORE 少了 ${f}`);
  for (const d of ["app", "style"]) for (const f of readdirSync(join(ROOT, d))) if (!refs.includes(`${d}/${f}`)) note.push(`${d}/${f} 沒有放進 index.html`);
  for (const k of picked) await checkOne(k, x => bad.push(`${k.b.id}：${x}`), x => note.push(`${k.b.id}：${x}`), core);

  note.forEach(x => console.log("提醒  " + x)); bad.forEach(x => console.log("錯誤  " + x));
  console.log(bad.length ? `\n有 ${bad.length} 個錯誤要先修` : `\n檢查完成，沒有錯誤${note.length ? `（${note.length} 個提醒）` : ""}`);
  if (bad.length) process.exitCode = 1;
}

// 檢查一本書
async function checkOne(k, bad, note, core) {
  const { b, dir, T, PL, G, PB, snap } = k, open = { ...T }, img = (d, f) => `${dir}/images/${d}/${f}.webp`, has = f => existsSync(join(ROOT, f)), P = T.PRINTS;
  // like 的那張跟另一張是同一幅畫，整張圖用那一張的，自己不用有 -f
  for (const f of [...SW.BOOK(b.id).map(bare), ...Object.keys(P).flatMap(p => P[p].like ? [img("prints", p)] : [img("prints", p), img("prints", p + "-f")]), img("sky", b.cover)]) if (!has(f)) bad(`找不到檔案：${f}`);
  for (const p of Object.keys(P)) if (P[p].like && (!P[P[p].like] || P[P[p].like].like)) bad(`「${p}」的 like 寫的「${P[p].like}」要是 PRINTS 裡另一張完整的畫`);
  const hf = `${dir}/manifest.webmanifest`; if (!has(hf) || JSON.stringify(JSON.parse(read(hf))) !== JSON.stringify(JSON.parse(homeFile(b)))) bad(`加到主畫面用的 ${hf} 不對（執行 node tools/site.mjs sync ${b.id}）`);
  // 目錄上每天的小圖、書架上的小封面
  const small = [...new Set(Object.values(T.DAY_PRINTS || {}))].map(p => img("small", p)), face = img("small", b.cover + "-c");
  for (const f of [...small, face]) if (!has(f)) bad(`沒有小圖 ${f}（執行 python tools/sky.py ${b.id} small）`);
  // 書架上的日期要跟行程一樣，不然順序和「還有幾天」會錯
  const span = [T.days[0], T.days[T.days.length - 1]].map(d => isoOf(T, d.date));
  if (b.from !== span[0] || b.to !== span[1]) bad(`trips/list.js 要寫 from: "${span[0]}", to: "${span[1]}"`);
  if (T.people === 1 && !b.solo) bad("一個人旅行，trips/list.js 要寫 solo: true，別人的書架上才看不到這本");
  let mine = null;
  // 獨旅：住宿、航班、試算表網址放在 private.json，這個檔案不能上傳
  if (T.people === 1) {
    for (const [f, n] of [["stays", "住宿"], ["flights", "航班"]]) if ((T[f] || []).length) bad(`一個人旅行，${n}不要寫在公開的 trip.js，搬到 private.json`);
    const beds = [...T.days, ...((snap || {}).days || [])].filter(d => d.stay && !/^[—-]$/.test(d.stay)).map(d => d.date);
    if (beds.length) bad(`一個人旅行，公開的行程不要寫住哪裡（${[...new Set(beds)].join("、")} 的 stay 拿掉，住宿寫在 private.json 就會自己帶出來）`);
    if (T.SHEET_URL) bad("一個人旅行，試算表網址不要寫在公開的 trip.js，搬到 private.json");
    if (!existsSync(join(ROOT, `${dir}/private.json`))) note("還沒有 private.json（住宿、航班放在裡面，傳到自己手機）");
    else { const p = JSON.parse(read(`${dir}/private.json`)); if (p.book !== b.id) bad(`private.json 的 book 要寫「${b.id}」`); Object.assign(T, p); mine = p.itin; }
  }
  if (!P[b.cover]) bad(`封面的畫「${b.cover}」不在 PRINTS`);
  for (const tz of [PL.tz, PL.home.tz]) try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); } catch { bad(`時區「${tz}」認不得`); }
  for (const d of T.days) if (d.wx && !PL.cities.some(c => c.k === d.wx)) bad(`${d.date} 的天氣城市「${d.wx}」不在 place.js 的 cities`);
  for (const d of T.days) if ("日一二三四五六"[new Date(isoOf(T, d.date) + "T00:00:00Z").getUTCDay()] !== d.dow) bad(`${d.date} 不是星期${d.dow}`);
  for (const [on, p] of Object.entries({ ...T.DAY_PRINTS, ...T.PAGE_PRINTS })) if (!P[p]) bad(`${on} 用到的畫「${p}」不在 PRINTS`);
  for (const d of T.days) if (!T.DAY_PRINTS[d.date]) note(`${d.date} 沒有畫`);
  // 每張用到的畫都要有天色、紙色和往旁邊延伸的天空
  const color = c => /^#[\da-f]{6}$/.test(c || "");
  for (const p of new Set(Object.values({ ...T.DAY_PRINTS, ...T.PAGE_PRINTS }))) {
    if (!color(T.TONES?.[p]?.[0]) || !color(T.TONES?.[p]?.[1])) bad(`TONES 沒有「${p}」的顏色`);
    if (!existsSync(join(ROOT, img("sky", p)))) bad(`沒有天空圖 ${img("sky", p)}（執行 python tools/sky.py ${b.id} ${p}）`);
  }
  // 3 航班：時間順序、每組第一天要跟航班同一天
  for (const k of ["groups", "flights", "stays"]) T[k] = T[k] || [];
  for (const f of T.flights) {
    f.legs.forEach((l, i) => { if (new Date(l.arr) <= new Date(l.dep) || (i && new Date(l.dep) <= new Date(f.legs[i - 1].arr))) bad(`航班 ${l.no} 的時間順序不對`); });
  }
  for (const g of T.groups) if (!T.flights.some(f => f.g === g.id && f.date === T.days[g.arrive]?.date)) bad(`「${g.name}」的 arrive 跟航班日期對不起來`);
  // 4 行程：先看試算表最新的，抓不到就看快照
  let itin = mine || snap;
  if (open.SHEET_URL) try {
    itin = await fetchItin(T);
    if (JSON.stringify([itin.days, itin.items]) !== JSON.stringify([snap.days, snap.items])) note("試算表比 itin.js 新，執行 sync 更新快照");
    const v = existsSync(join(ROOT, GAS)) && gasVer(read(GAS)); if (v && itin.ver !== v) note(`試算表那邊的程式是${itin.ver ? ` ${itin.ver} 那一版` : "舊版"}，${GAS} 是 ${v}，登入和分帳可能不能用（照 README 的「更新後端程式」做）`);
  } catch (e) { note(`讀不到試算表的行程，改檢查 itin.js（${e.message}）`); }
  const dates = new Set(T.days.map(d => d.date)), names = T.groups.map(g => g.name.replace(/\s/g, "")), seen = new Set();
  const rules = PB || { rules: [], passes: [] }, onMap = ((G || {}).places || []).flatMap(p => p[3].split("|"));
  for (const r of itin.items) {
    const at = `${r.date} ${r.t} ${r.text}`;
    if (!dates.has(String(r.date).trim())) bad(`日期不在旅程裡：${at}`);
    if (!["交通", "景點", "吃", "提醒"].includes(String(r.type).trim())) bad(`類型「${r.type}」認不得：${at}`);
    if (!/^(\d{1,2}:\d{2}|早上|上午|中午|下午|傍晚|晚上|—)$/.test(String(r.t).trim())) bad(`時間格式認不得：${at}`);
    for (const g of String(r.g || "").split(/[、,，;；]+/).filter(Boolean)) if (!names.includes(g.replace(/\s/g, ""))) bad(`組別「${g}」認不得：${at}`);
    const key = [r.date, r.t, r.text, r.g].join("|"); if (seen.has(key)) note(`重複的行程：${at}`); seen.add(key);
    if (rules.rules.length && r.type === "交通" && !["飛機", "步行"].includes(r.mode) && !rules.rules.some(p => p.has.every(h => r.text.includes(h)) && (!p.mode || p.mode === r.mode))) note(`沒有價格：${at}`);
    if (["景點", "吃"].includes(r.type) && onMap.length && r.map && !/入住/.test(r.text) && !onMap.some(w => r.text.includes(w))) note(`路線圖上沒有：${at}（要標就在 geo.js 的 places 補一行）`);
  }
  // 住宿和行程只放在手機的話，不要把那些字寫進公開的字型清單
  const lack = [...fontOf({ ...k, T: open }, mine ? snap : itin)].filter(c => !b.font.includes(c)).join(""); if (lack) note(`標題字型少了「${lack}」（執行 sync 會補上；不補的話，網站打開時會自己多下載一次）`);
  const idle = [...dates].filter(d => !itin.items.some(r => String(r.date).trim() === d)); if (!itin.items.length) note("行程還沒寫"); else if (idle.length) note(`這幾天還沒有行程：${idle.join("、")}`);
  // 新開的書還沒填的
  if (T.people > 1 && !T.SHEET_URL) note("還沒接試算表，所以沒有登入和分帳。不需要就不用管（trip.js 的 SHEET_URL）");
  if (PL.sos.length < 2) note("緊急電話只有外交部那支，當地的報警、救護車還沒填（place.js 的 sos）");
  if (!PL.cities.length) note("天氣的城市還沒填（place.js 的 cities）");
  if (!PL.phrases.length && PL.lang !== "zh-Hant") note("會話還沒寫，App 裡不會出現（place.js 的 phrases）");
  const lent = Object.keys(P).filter(p => P[p].borrowed); if (lent.length) note(`還在用借來的畫：${lent.join("、")}`);
  // 5 太久沒更新的資料
  const age = !rules.rules.length ? 0 : Math.floor((now - new Date(rules.checked)) / 864e5); if (age > 45 && !over(T)) note(`票價是 ${age} 天前查的（${rules.checked}）`);

  // 6 流量：在國外用的是漫遊網路，檔案不要越改越大。文字檔照壓縮後算；標題字型一個字大約 0.18 KB。封面直的、橫的畫面各用一張，兩種都要算
  // 每個檔案還會多傳大約 0.2 KB 的標頭，接了試算表的會再讀一次，大約 8 KB。不算進去會少報快 20 KB（2026-12-25 在真的網址比對過）
  const first = [...core, "sw.js", "images/icon-48.png", "images/icon-192.png", ...SW.PICS.map(bare), ...SW.BOOK(b.id).map(bare), img("sky", b.cover)], base = first.reduce((a, f) => a + (has(f) ? kb(f) : 0) + .2, new Set(BASE + b.font).size * .18 + (T.SHEET_URL ? 8 : 0));
  const [tall, wide] = [b.cover, b.cover + "-f"].map(k => Math.round(base + (has(img("prints", k)) ? kb(img("prints", k)) : 0)));
  if (Math.max(tall, wide) > 500) note(`第一次打開要下載 ${Math.max(tall, wide)} KB（${tall > wide ? "直" : "橫"}的畫面），超過 500 KB 了，把封面圖壓小一點`);
  for (const p of Object.keys(P)) if (kb(img("prints", p)) > 130) note(`${img("prints", p)} 超過 130 KB，壓小一點`);
  console.log(`${b.title}：第一次打開大約 ${tall} KB（橫的畫面 ${wide} KB），之後每次打開只檢查有沒有新版`);
}

function release() {
  const old = read("index.html").match(/APP_VER="v(\d{10})"/)[1], day = today.replace(/-/g, "");
  const next = day + pad(old.startsWith(day) ? +old.slice(8) + 1 : 1);
  for (const f of ["index.html", "sw.js"]) write(f, read(f).replace(/(\?v=|APP_VER="v|V = ")\d{10}/g, `$1${next}`));
  for (const { dir, T } of picked) if (!over(T)) write(`${dir}/trip.js`, read(`${dir}/trip.js`).replace(/(\n  updated: ")[\d-]+"/, `$1${today}"`));
  console.log(`版本號 ${old} → ${next}`);
}

const run = { sync, check, release }[process.argv[2]];
if (run) await run(); else console.log("用法：node tools/site.mjs sync｜check｜release [哪一本]");
