// 開一本新的：從 tools/blank/ 的空白範本做出一個 trips/ 資料夾，放上書架。app/ 和 style/ 都不用改
//   node tools/new.mjs                                      會一項一項問
//   node tools/new.mjs okinawa 沖繩 2027-07-10 3 1 日本 那霸    一次寫完：英文名 去哪裡 出發日 幾天 幾個人 哪一國 看哪個城市的天氣
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const TOOLS = dirname(fileURLToPath(import.meta.url)), ROOT = join(TOOLS, ".."), BLANK = join(TOOLS, "blank");
const pad = n => String(n).padStart(2, "0"), day = ms => { const d = new Date(ms); return { iso: d.toISOString().slice(0, 10), y: d.getUTCFullYear(), md: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`, dow: "日一二三四五六"[d.getUTCDay()] }; };
const now = new Date(), today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const stop = m => { console.log(m + "\n什麼都沒有改。"); process.exit(1); };

// 認得的國家：時區、錢、語言。rate 是 1 塊等於多少台幣（大概），開書的時候會抓當天的
// 時區寫的是首都或最多人去的城市，去別的城市（例如美國西岸、峇里島）要在 place.js 改 tz
const PLACES = {
  "日本": ["JP", "Asia/Tokyo", "JPY", "¥", "日圓", 0, .21, "ja", "日文"],
  "韓國": ["KR", "Asia/Seoul", "KRW", "₩", "韓元", 0, .022, "ko", "韓文"],
  "香港": ["HK", "Asia/Hong_Kong", "HKD", "HK$", "港幣", 2, 4.1, "zh-Hant", "中文"],
  "澳門": ["MO", "Asia/Macau", "MOP", "MOP$", "澳門幣", 2, 4, "zh-Hant", "中文"],
  "中國": ["CN", "Asia/Shanghai", "CNY", "¥", "人民幣", 2, 4.5, "zh-Hans", "簡體中文"],
  "泰國": ["TH", "Asia/Bangkok", "THB", "฿", "泰銖", 0, .95, "th", "泰文"],
  "越南": ["VN", "Asia/Ho_Chi_Minh", "VND", "₫", "越南盾", 0, .0012, "vi", "越南文"],
  "新加坡": ["SG", "Asia/Singapore", "SGD", "S$", "新幣", 2, 24, "en", "英文"],
  "馬來西亞": ["MY", "Asia/Kuala_Lumpur", "MYR", "RM", "馬幣", 2, 7.3, "ms", "馬來文"],
  "印尼": ["ID", "Asia/Jakarta", "IDR", "Rp", "印尼盾", 0, .0019, "id", "印尼文"],
  "菲律賓": ["PH", "Asia/Manila", "PHP", "₱", "披索", 0, .55, "en", "英文"],
  "法國": ["FR", "Europe/Paris", "EUR", "€", "歐元", 2, 35, "fr", "法文"],
  "德國": ["DE", "Europe/Berlin", "EUR", "€", "歐元", 2, 35, "de", "德文"],
  "義大利": ["IT", "Europe/Rome", "EUR", "€", "歐元", 2, 35, "it", "義大利文"],
  "西班牙": ["ES", "Europe/Madrid", "EUR", "€", "歐元", 2, 35, "es", "西班牙文"],
  "英國": ["GB", "Europe/London", "GBP", "£", "英鎊", 2, 41, "en", "英文"],
  "美國": ["US", "America/New_York", "USD", "US$", "美元", 2, 32, "en", "英文"],
  "加拿大": ["CA", "America/Toronto", "CAD", "C$", "加幣", 2, 23, "en", "英文"],
  "澳洲": ["AU", "Australia/Sydney", "AUD", "A$", "澳幣", 2, 21, "en", "英文"],
  "紐西蘭": ["NZ", "Pacific/Auckland", "NZD", "NZ$", "紐幣", 2, 18.5, "en", "英文"],
  "台灣": ["TW", "Asia/Taipei", "TWD", "NT$", "台幣", 0, 1, "zh-Hant", "中文"]
};
const ASK = [
  ["資料夾的英文名字（例如 okinawa）", v => /^[a-z][a-z0-9-]{1,30}$/.test(v) || "只能用小寫英文、數字和 -"],
  ["去哪裡（書名，例如 沖繩）", v => (v.length > 0 && v.length <= 12 && !/["\\`<>]/.test(v)) || "一到十二個字，不要用引號"],
  ["哪天出發（例如 2027-07-10）", v => (/^20\d\d-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v) || "要寫成 2027-07-10 這樣，而且是真的有的日期"],
  ["總共幾天", v => (/^\d+$/.test(v) && +v >= 1 && +v <= 60) || "1 到 60"],
  ["幾個人", v => (/^\d+$/.test(v) && +v >= 1 && +v <= 50) || "1 到 50"],
  [`哪一國（${Object.keys(PLACES).join("、")}）`, v => !!PLACES[v] || "不在清單裡。先選時區和錢最像的，再改 place.js"]
];

// 1 問清楚
const arg = process.argv.slice(2), ans = [];
if (arg.length < ASK.length && !process.stdin.isTTY) stop("要寫六項：英文名 去哪裡 出發日 幾天 幾個人 哪一國，最後可以加看哪個城市的天氣\n例如 node tools/new.mjs okinawa 沖繩 2027-07-10 3 1 日本 那霸");
const rl = arg.length < ASK.length ? createInterface({ input: process.stdin, output: process.stdout }) : null;
for (const [i, [q, good]] of ASK.entries()) {
  let v = (arg[i] || "").trim();
  while (rl && good(v) !== true) { if (v) console.log("  " + good(v)); v = (await rl.question(q + "：")).trim(); }
  if (good(v) !== true) stop(`「${v}」不行。${q}：${good(v)}`);
  ans.push(v);
}
const [slug, name, from, dn, pn, country] = ans, N = +dn, people = +pn, home = country === "台灣";
const city = arg[6] || (rl ? (await rl.question("看哪個城市的天氣（直接按 Enter 就用書名去找）：")).trim() : "") || name; rl?.close();

// 2 算好每一項
const D = Array.from({ length: N }, (_, i) => day(Date.parse(from) + i * 864e5)), A = D[0], Z = D[N - 1], id = `${A.y}-${slug}`, dir = join(ROOT, "trips", id);
if (existsSync(dir) || readFileSync(join(ROOT, "trips/list.js"), "utf8").includes(`id: "${id}"`)) stop(`已經有「${id}」這本了`);
const [cc, tz, code, sign, moneyName, digits, rough, lang, langName] = PLACES[country];
const CN = "零一二三四五六七八九", cn = n => n < 10 ? CN[n] : n < 20 ? "十" + (n % 10 ? CN[n % 10] : "") : CN[n / 10 | 0] + "十" + (n % 10 ? CN[n % 10] : ""), many = n => n === 2 ? "兩" : cn(n);
const title = N > 1 ? `${name} ${N} 天 ${N - 1} 夜` : `${name}一日遊`, dot = d => d.md.replace("/", "."), when = N > 1 ? `${A.y}.${dot(A)}–${Z.y > A.y ? Z.y + "." : ""}${dot(Z)}` : `${A.y}.${dot(A)}`;
// 天氣的城市、今天的匯率：從 App 平常就在用的兩個免費服務查。查不到就先空著，不影響開書
const ask = async u => process.env.NO_NET ? null : (await fetch(u, { signal: AbortSignal.timeout(8000) })).json();
let spot = null, rate = home ? 1 : 0;
for (const q of [city, city + "市"]) try { if (!spot) spot = ((await ask(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=zh&format=json`))?.results || []).find(x => x.country_code === cc) || null; } catch {}
try { if (!home) rate = +((await ask("https://open.er-api.com/v6/latest/" + code))?.rates?.TWD || 0).toPrecision(3); } catch {}
const js = o => JSON.stringify(o).replace(/"([a-zA-Z]+)":/g, " $1: ").replace(/,(?= [a-zA-Z]+:)/g, ",").replace(/^\{/, "{").replace(/\}$/, " }");
// 書背的顏色：每開一本換一個，剛開好、封面還是借來的時候，在書架上才分得出來。之後可以在 trips/list.js 改
const BOARDS = ["#6b2f35", "#3b5140", "#4c4264", "#6a4d2a", "#23405e"], books = (readFileSync(join(ROOT, "trips/list.js"), "utf8").match(/^\s*id: "/gm) || []).length;
const LENT = ["izumi", "yase", "hira"], V = {
  id, name, title, when, people, country, tz, lang, langName, today, moneyName, first: A.md, last: Z.md, iso: A.iso, cars: Math.ceil(people / 4),
  sub: N > 1 ? `${many(N)}天${many(N - 1)}夜` : "一天", departAt: `${A.iso}T08:00:00+08:00`, rate: rate || rough,
  money: js({ code, sign, name: moneyName, digits, sample: Math.max(1, 10 ** Math.round(Math.log10(2000 / (rate || rough)))) }),
  cities: spot ? js({ k: "c1", name: city, lat: +spot.latitude.toFixed(4), lon: +spot.longitude.toFixed(4), show: true }) : "",
  days: D.map(d => `    { date: "${d.md}", dow: "${d.dow}" }`).join(",\n"), dayPrints: D.map((d, i) => `"${d.md}": "${LENT[i % LENT.length]}"`).join(", "),
  itinDays: D.map(d => "    " + JSON.stringify({ date: d.md, dow: d.dow, title: "" })).join(",\n"),
  sheetNote: people > 1 ? "。接了試算表以後改看試算表，這個檔案由 sync 產生" : "", privateNote: people > 1 ? "" : "// 這個檔案是公開的：不要寫住哪裡。連行程都不想公開，看這個資料夾的 README\n",
  sosHint: home ? "110、119" : "求助電話",
  sos: (home ? [["110", "警察", "遇到偷竊、搶劫、事故"], ["119", "救護車・消防", "受傷、急病、火災"]] : [["+886-800-085-095", "外交部 旅外急難救助專線", `從${country}撥回台灣（要付國際電話費）`]]).map(x => "    " + JSON.stringify(x)).join(",\n")
};
const kinds = { solo: people === 1, group: people > 1, abroad: !home, japan: country === "日本", other: !home && country !== "日本" };
const fill = s => s.replace(/^\/\/#(\w+)\n([\s\S]*?)^\/\/#end\n/gm, (_, k, x) => kinds[k] ? x : "").replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in V)) throw new Error("範本裡的 " + k + " 沒有對應的資料"); return V[k]; });

// 3 寫檔案。中間出錯就把做到一半的收掉，書架不動
const list = join(ROOT, "trips/list.js"), before = readFileSync(list, "utf8");
try {
  const out = {}; for (const f of readdirSync(BLANK)) if (/\.(js|md)$/.test(f) && !f.startsWith("place")) out[f] = fill(readFileSync(join(BLANK, f), "utf8"));
  out["place.js"] = fill(readFileSync(join(BLANK, existsSync(join(BLANK, `place-${country}.js`)) ? `place-${country}.js` : "place.js"), "utf8"));
  if (people === 1) out["private.json"] = JSON.stringify({ book: id, stays: [], airports: {}, flightDates: [], flights: [] }, null, 2) + "\n";
  mkdirSync(dir, { recursive: true }); cpSync(join(BLANK, "images"), join(dir, "images"), { recursive: true });
  for (const f in out) writeFileSync(join(dir, f), out[f]);
  const end = before.lastIndexOf("\n];"); if (end < 0) throw new Error("trips/list.js 的格式認不得");
  writeFileSync(list, `${before.slice(0, end)},\n  {\n    id: "${id}", title: "${title}", when: "${when}", from: "${A.iso}", to: "${Z.iso}",${people === 1 ? " solo: true," : ""}\n    cover: "izumi", alt: "歌川廣重《六十餘州名所圖會　和泉 高師之濱》：海邊的松樹和帆船", at: ["20% 0", "50% 45%"], board: "${BOARDS[(books - 1) % BOARDS.length]}",\n    font: ""\n  }${before.slice(end)}`);
  execFileSync(process.execPath, [join(TOOLS, "site.mjs"), "sync", id], { cwd: ROOT, stdio: "pipe" });
} catch (e) { rmSync(dir, { recursive: true, force: true }); writeFileSync(list, before); stop("沒有開成：" + e.message); }

console.log(`開好了：${title}（${when}，${people} 人）\n資料夾  trips/${id}/\n打開看  網址後面加 ?trip=${id}`);
if (people === 1) console.log("書架    別人的書架上看不到這本；你的手機用上面的網址打開過一次，才會放上書架");
console.log(spot ? `天氣    先看「${city}」（緯度 ${spot.latitude.toFixed(2)}、經度 ${spot.longitude.toFixed(2)}），位置不對的話改 place.js 的 cities` : home || city ? `天氣    找不到「${city}」，城市要自己填在 place.js 的 cities` : "");
console.log(`匯率    1 ${moneyName} ≈ ${rate || rough} 台幣${rate || home ? "" : "（查不到今天的，先用大概的）"}\n\n還缺什麼：`);
try { console.log(execFileSync(process.execPath, [join(TOOLS, "site.mjs"), "check", id], { cwd: ROOT, encoding: "utf8" })); } catch (e) { console.log(e.stdout || e.message); }
console.log("行程寫在 itin.js。都弄好以後執行 node tools/site.mjs release，手機才會拿到新的一本。");
