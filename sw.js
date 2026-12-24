// 離線：網站存在手機裡，打開時直接用手機裡的，不等網路
// 版本號用 node tools/site.mjs release 一次換掉，不用手動改
const V = "2026122501", VER = "book-v" + V;
const IMG = "book-images-1", FONT = "book-fonts-1"; // 畫和字型不跟著版本清掉，換版本時不用重新下載
// 圖片和字型存過一次就不會再問網路。圖片內容改了要換檔名；全部都換過的話，把 IMG 的數字加一
const at = (dir, names, ext) => names.split(" ").map(n => `./${dir}/${n}.${ext}?v=${V}`);
// 每一本都用得到的檔案，一定要先存。順序和 index.html 一樣，加檔案時兩邊都要加
const CORE = [
  "./index.html", "./manifest.webmanifest", ...at("trips", "list", "js"),
  ...at("style", "base page print cover shelf home days memo flights prep money more sheet screens", "css"),
  ...at("app", "open base leaf print photo flights days memo fares prep account money sheet home more tools map tickets album solo shelf start", "js")
];
// 一本書的資料。看過的書才存：第一次打開時由 prep.js 的 Save.book 存，換新版時由下面的 install 存
const BOOK = id => at("trips/" + id, "trip place itin prices geo coast", "js");
const PICS = ["./images/paper.webp", "./images/water.webp"]; // 每一頁都會用到的圖。每本的畫由 Save 在出發前存好

// 把這一版整份存進手機
async function keep() {
  // 這支手機看過哪幾本：舊版存過的，新版也要有
  const mine = new Set();
  for (const k of await caches.keys()) if (k.startsWith("book-v")) for (const r of await (await caches.open(k)).keys()) { const m = r.url.match(/\/trips\/([^/]+)\/trip\.js/); if (m) mine.add(m[1]); }
  const now = await caches.open(VER), pics = await caches.open(IMG);
  // 網址有版本號的檔案，瀏覽器剛剛才下載過，直接拿來存；沒有版本號的要跳過瀏覽器的暫存，確定是新的
  await now.addAll(CORE.map(u => new Request(u, { cache: u.includes("?v=") ? "default" : "reload" })));
  // 已經從書架拿掉的書（404）就算了；網路斷掉要整個重來，才不會存到一半
  await Promise.all([...mine].flatMap(BOOK).map(async u => { const r = await fetch(u); if (r.ok) await now.put(u, r); else if (r.status !== 404) throw new Error(u); }));
  await Promise.all(PICS.map(async u => { if (!await pics.match(u)) await pics.add(u).catch(() => {}); }));
}
self.addEventListener("install", e => { e.waitUntil(keep().then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("book-") && ![VER, IMG, FONT].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url), home = new URL("./", location).pathname;
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  // 只管自己的檔案和字型。試算表、天氣、匯率一律直接走網路，才不會把舊資料當成新的
  if (req.method !== "GET" || (url.origin !== location.origin && !font)) return;
  if (req.mode === "navigate") { if ([home, home + "index.html"].includes(url.pathname)) e.respondWith(page(e)); return; }
  e.respondWith(asset(e, font ? FONT : url.pathname.includes("/images/") ? IMG : VER));
});

// 打開網頁：用手機裡存好的那版，馬上就開，沒訊號也一樣。
// 新版由瀏覽器在背景檢查這個檔案（sw.js）時抓下來，抓好以後 start.js 的 initUpdate 會換上去
async function page(e) {
  const kept = await (await caches.open(VER)).match("./index.html"); if (kept) return kept;
  // 存好的不見了（同一個網域的別的網站清掉的）：這次從網路拿，順便整份補回來，下次沒網路才打得開
  const r = await fetch(e.request); if (r.ok) e.waitUntil(keep().catch(() => {})); return r;
}
// 其他檔案：存過就用存的，沒有才下載。ignoreVary：Google 字型的回應會看是誰來要的，不忽略的話存了也對不起來
async function asset(e, name) {
  const c = await caches.open(name), hit = await c.match(e.request, { ignoreVary: true });
  if (hit) return hit;
  const r = await fetch(e.request);
  // waitUntil：還沒存完以前，不要讓手機先把這支程式停掉
  if (r.ok) { const saved = c.put(e.request, r.clone()).catch(() => {}); try { e.waitUntil(saved); } catch {} }
  return r;
}
