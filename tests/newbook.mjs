// 開新書：在暫存資料夾裡真的開幾本，看看不改程式能不能用
// 用法：node tests/run.mjs "newbook.mjs make" "newbook.mjs blank 5240" "newbook.mjs okinawa 5242" "newbook.mjs long 5244"（另外還有 "newbook.mjs group 5248"：接試算表）
import { execFileSync, spawn } from "node:child_process"; import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"; import { join } from "node:path";
import { KEY, backend, fakeGoogle } from "./gas.mjs"; import { CLICK, GIVE, HERE, TESTS, WIDE, WORDS, test, tour, until, wait } from "./lib.mjs";
const [part = "make", PORT = 5240] = process.argv.slice(2), ROOT = join(TESTS, ".."), DIR = "t_nb_" + part, to = join(HERE, DIR), U = `http://localhost:${PORT}/`;
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
for (const f of ["app", "style", "images", "trips", "tools", "index.html", "sw.js", "manifest.webmanifest", ".gitignore"]) cpSync(join(ROOT, f), join(to, f), { recursive: true });

/* ---------- 開書、看檔案 ---------- */
const env = { ...process.env, NO_NET: "1" };
const cmd = (f, ...a) => { try { return { ok: true, out: execFileSync(process.execPath, [join(to, "tools", f), ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env }) }; } catch (e) { return { ok: false, out: e.stdout + e.stderr }; } };
// 後端開在這個程式裡的時候，要用不會卡住的這種
const cmd2 = (f, ...a) => new Promise(done => { const p = spawn(process.execPath, [join(to, "tools", f), ...a], { env }); let out = ""; p.stdout.on("data", d => { out += d; }); p.stderr.on("data", d => { out += d; }); p.on("close", c => done({ ok: !c, out })); });
const walk = d => existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(join(d, x.name)) : [join(d, x.name)]) : [];
const program = () => createHash("sha1").update(Buffer.concat([...walk(join(to, "app")), ...walk(join(to, "style")), join(to, "index.html"), join(to, "sw.js")].map(f => readFileSync(f)))).digest("hex"), was = program();
const put = (id, f, fn) => { const p = join(to, "trips", id, f); writeFileSync(p, fn(readFileSync(p, "utf8"))); };
const load = f => { const w = {}; new Function("window", readFileSync(join(to, f), "utf8"))(w); return w; }, list = () => load("trips/list.js").BOOKS;

/* ---------- 打開書 ---------- */
const ALONE = "登入|訪客|分帳|同行"; // 沒有帳號的書不該出現的字
const book = id => "?trip=" + id, enter = async r => { if ((await r.see()).here === "cover") await r.enter(); };
const money = async (r, amt) => { await r.tab("money"); await r.js(`const a=document.querySelector('#fAmt');a.value='${amt}';a.dispatchEvent(new Event('input',{bubbles:true}));${CLICK("#mView .btn.pri")}`); await wait(300); };
const NAME = { make: "開新書的指令", blank: "剛開好、還沒填的書", okinawa: "沖繩 3 天獨旅（假資料）", long: "巴黎 14 天、跨年", group: "四個人去巴黎、接試算表" };

const PARTS = {
  async make(ok) {
    const l0 = readFileSync(join(to, "trips/list.js"), "utf8"), no = [["okinawa", "沖繩", "2027-02-30", "3", "1", "日本"], ["Oki nawa", "沖繩", "2027-07-10", "3", "1", "日本"], ["okinawa", "沖繩", "2027-07-10", "0", "1", "日本"], ["okinawa", "沖繩", "2027-07-10", "3", "1", "火星"], ["../x", "沖繩", "2027-07-10", "3", "1", "日本"], ["okinawa"]].map(a => cmd("new.mjs", ...a));
    ok("寫錯的時候不會開，也不會動到書架", no.every(r => !r.ok && /什麼都沒有改/.test(r.out)) && readFileSync(join(to, "trips/list.js"), "utf8") === l0 && readdirSync(join(to, "trips")).length === 2, no.map(r => r.ok));
    const r = cmd("new.mjs", "okinawa", "沖繩", "2027-07-10", "3", "1", "日本", "那霸"), again = cmd("new.mjs", "okinawa", "沖繩", "2027-07-10", "3", "1", "日本");
    ok("一行指令開好，檢查沒有錯誤", r.ok && /檢查完成，沒有錯誤/.test(r.out), r.ok ? undefined : r.out.slice(0, 400)); ok("同一本不能開兩次", !again.ok && /已經有/.test(again.out));
    const B = list(); ok("書架多一本，關西還是第一本", B.length === 2 && B[0].id === "2027-kansai" && B[1].title === "沖繩 3 天 2 夜" && B[1].when === "2027.7.10–7.12" && B[1].from === "2027-07-10" && B[1].to === "2027-07-12", B[1]);
    ok("一個人的書：不擺在別人的書架上，也說清楚", B[1].solo === true && /別人的書架上看不到這本/.test(r.out)); const home = JSON.parse(readFileSync(join(to, "trips/2027-okinawa/manifest.webmanifest"), "utf8")); ok("加到主畫面的話，先到這一本", home.start_url === "../../?home=2027-okinawa" && home.icons.every(i => existsSync(join(to, "trips/2027-okinawa", i.src))), home.start_url);
    // 沒寫完就一項一項問：答錯會再問一次
    const talk = say => new Promise(done => { const p = spawn(process.execPath, ["--import", "data:text/javascript,process.stdin.isTTY=true", join(to, "tools/new.mjs")], { env }); let out = "", i = 0, seen = 0; const f = d => { out += d; const n = out.split("：").length; if (/：$/.test(out) && n !== seen && i < say.length) { seen = n; p.stdin.write(say[i++] + "\n"); } }; p.stdout.on("data", f); p.stderr.on("data", f); p.on("close", c => done({ ok: !c, out, i })); setTimeout(() => p.kill(), 20000); });
    const q = await talk(["Seoul!", "seoul", "首爾", "2027-13-01", "2027-10-08", "4", "2", "韓國", ""]); ok("一項一項問也能開，答錯會再問", q.ok && q.i === 9 && /只能用小寫/.test(q.out) && /真的有的日期/.test(q.out) && /首爾 4 天 3 夜（2027\.10\.8–10\.11，2 人）/.test(q.out), q.ok ? undefined : q);
    const C = list(); ok("兩個人的書：書架上看得到；每一本的書背顏色不一樣", !C[2].solo && !/別人的書架上看不到/.test(q.out) && new Set(C.map(b => b.board)).size === 3, C.map(b => b.board));
    // 檢查工具擋得住：日期跟行程對不起來、少了小圖、忘了 solo
    const l1 = readFileSync(join(to, "trips/list.js"), "utf8"), face = join(to, "trips/2027-okinawa/images/small/izumi-c.webp"), pic = readFileSync(face);
    writeFileSync(join(to, "trips/list.js"), l1.replace('from: "2027-07-10"', 'from: "2027-07-09"').replace("solo: true,", "")); rmSync(face); const w = cmd("site.mjs", "check", "2027-okinawa"); writeFileSync(join(to, "trips/list.js"), l1); writeFileSync(face, pic);
    ok("檢查工具：書架的日期不對、少了小封面、忘了 solo 都抓得到", !w.ok && /from: "2027-07-10"/.test(w.out) && /沒有小圖/.test(w.out) && /要寫 solo/.test(w.out) && /有 3 個錯誤/.test(w.out), w.out.slice(0, 400));
    const gs = join(to, "apps-script/Code.gs"), code = readFileSync(join(ROOT, "apps-script/Code.gs"), "utf8"); mkdirSync(join(to, "apps-script"), { recursive: true }); writeFileSync(gs, code); const g0 = cmd("site.mjs", "check", "2027-okinawa"); writeFileSync(gs, code.replace("請改成你們的團體密碼", "abc123")); const g1 = cmd("site.mjs", "check", "2027-okinawa"); writeFileSync(gs, code);
    ok("檢查工具：團體密碼填進會公開的檔案，會擋下來，也不會把密碼印出來", g0.ok && !g1.ok && /Code\.gs 第 7 行填了密碼/.test(g1.out) && !/abc123/.test(g1.out), [g0.ok, g1.out.slice(0, 200)]);
    const all = "日本 韓國 香港 澳門 中國 泰國 越南 新加坡 馬來西亞 印尼 菲律賓 法國 德國 義大利 西班牙 英國 美國 加拿大 澳洲 紐西蘭 台灣".split(" "), bad = [], cur = new Set(Intl.supportedValuesOf("currency"));
    for (const [i, c] of all.entries()) {
      const x = cmd("new.mjs", "c" + i, c, "2028-02-28", "3", i % 2 ? "1" : "5", c);
      try {
        const P = load(`trips/2028-c${i}/place.js`).PLACE; new Intl.DateTimeFormat("en", { timeZone: P.tz });
        if (!x.ok || !cur.has(P.money.code) || !(P.rate > 0) || !(P.money.sample >= 1) || !/沒有錯誤/.test(x.out) || /\{\{|\/\/#/.test(walk(join(to, "trips", "2028-c" + i)).filter(f => /\.(js|md|json)$/.test(f)).map(f => readFileSync(f, "utf8")).join(""))) bad.push(c);
      } catch (e) { bad.push([c, x.out.slice(0, 200)]); }
    }
    ok(`清單裡 ${all.length} 個國家都開得成（閏年 2/28 出發）`, !bad.length, bad.slice(0, 3)); const D = load("trips/2028-c0/trip.js").TRIP.days; ok("閏年的日期和星期對", D.map(d => d.date + d.dow).join() === "2/28一,2/29二,3/1三", D);
  },

  // 剛開好、什麼都還沒填，也要能看
  async blank(ok, start) {
    for (const a of [["tokyo", "東京", "2027-07-10", "3", "1", "日本"], ["taichung", "台中", "2027-07-10", "1", "2", "台灣"]]) cmd("new.mjs", ...a);
    const r = await start(DIR, +PORT, { limit: 110000 });
    for (const [id, n, solo] of [["2027-tokyo", "剛開好的東京（一個人）", true], ["2027-taichung", "剛開好的台中（兩個人，一天）", false]]) {
      await r.open(book(id)); const c = (await r.read("#cover")) + " " + await r.js("return document.title"); ok(`${n}：封面是自己的書名`, solo ? /東京 3 天 2 夜/.test(c) : /台中一日遊/.test(c), c.slice(0, 80)); await wait(1800); await r.shot(`nb-${id}-cover.jpg`);
      await r.enter(); const [bad, tools] = await tour(r, { words: ALONE, shots: "nb-" + id }); ok(`${n}：每一頁、每一天、每個工具都正常`, !bad.length, bad.length ? bad.slice(0, 4) : tools.join(" "));
      ok(`${n}：沒填的功能不出現`, !tools.includes("map") && !tools.includes("driver") && tools.includes("tips") === solo && tools.includes("safe") === solo && tools.includes("share") !== solo, tools.join(" "));
      const slips = await r.js(`${"turnTo('home');Turn.finish();"}return [...document.querySelectorAll('#toc .slip')].map(x=>x.innerText.replace(/\\s+/g,''))`); ok(`${n}：目錄每天都在`, slips.length === (solo ? 3 : 1) && slips.every((x, i) => x.includes("第" + "一二三"[i] + "天")), slips);
      if (!solo) ok("在台灣玩：沒有匯率、沒有換幣別", await r.js("return !document.querySelector('#rate').textContent&&!document.querySelector('#mView .cur')"));
      await r.turn("shelf"); await wait(400); const s = await r.js("return [...document.querySelectorAll('#shelf .bk')].map(b=>[b.innerText.replace(/\\s+/g,''),b.querySelector('img')?.naturalWidth>0])"); ok(`${n}：書架上看得到這本，封面有畫`, s.some(x => x[0] === (solo ? "東京" : "台中一日遊")) && s.every(x => x[1]), s); await r.shot(`nb-${id}-shelf.jpg`);
    }
  },

  // 沖繩 3 天獨旅，全部是假資料
  async okinawa(ok, start) {
    const id = "2027-okinawa"; cmd("new.mjs", "okinawa", "沖繩", "2027-07-10", "3", "1", "日本", "那霸");
    const I = [["7/10", "13:30", "交通", "機場 → 旅館放行李", "", "單軌電車"], ["7/10", "15:00", "景點", "首里城公園", "", "", "18:30 前入場"], ["7/10", "19:00", "吃", "國際通晚餐", "約 ¥2,000"], ["7/11", "08:00", "交通", "旅館 → 水族館", "", "公車"], ["7/11", "10:30", "景點", "美麗海水族館"], ["7/11", "16:00", "景點", "古宇利島看海"], ["7/12", "10:00", "景點", "波上宮"], ["7/12", "15:00", "提醒", "回機場，兩小時前到"]];
    put(id, "itin.js", s => ["那霸・首里城", "水族館 → 古宇利島", "波上宮・回家"].reduce((a, t) => a.replace('"title":""', `"title":"${t}"`), s).replace("  items: [\n", "  items: [\n" + I.map(([date, t, type, text, note = "", mode = "", close = ""]) => "    " + JSON.stringify({ date, t, type, mode, text, note, close, map: type === "景點" ? text : "" })).join(",\n") + "\n"));
    put(id, "geo.js", s => s.replace("  places: []", `  places: [\n    ["首里城", 26.2170, 127.7195, "首里城"], ["國際通", 26.2145, 127.6860, "國際通"], ["美麗海水族館", 26.6943, 127.8780, "水族館"], ["古宇利島", 26.7030, 128.0200, "古宇利島"], ["波上宮", 26.2205, 127.6714, "波上宮"]\n  ]`));
    put(id, "prices.js", s => s.replace("rules: []", `rules: [\n    { has: ["機場", "旅館"], parts: [{ op: "yui", cost: 300, label: "單軌電車（假的價格）" }] },\n    { has: ["旅館", "水族館"], parts: [{ op: "bus", cost: 2000, label: "公車（假的價格）" }] },\n    { has: ["美麗海水族館"], parts: [{ op: "in", cost: 2180, label: "門票（假的價格）" }] }\n  ]`));
    put(id, "place.js", s => s.replace(/cities: \[.*\]/, `cities: [{ k: "naha", name: "那霸", lat: 26.2124, lon: 127.6809, show: true }]`));
    const bed = "假的海邊旅館", leg = (no, from, to, dep, arr) => ({ no, airline: "假的航空", from, to, dep, arr });
    const SEC = JSON.stringify({ book: id, stays: [{ name: bed, date: "7/10 – 7/12", nights: ["7/10", "7/11"], addr: "那霸市假地址 1-2-3", station: "單軌電車假站走路 3 分", time: "15:00 入住／11:00 退房", map: "naha", at: [26.2150, 127.6900], ja: { name: "うそのホテル", zip: "", addr: "沖縄県那覇市うその町1-2-3", note: "", tel: "098-000-0000" } }], airports: { TPE: { name: "桃園", at: "台灣", lat: 25.08, lon: 121.23, tz: 8 }, OKA: { name: "那霸", at: "日本", lat: 26.2, lon: 127.65, tz: 9 } }, flightDates: ["7/10"], flights: [{ id: "go", date: "7/10", legs: [leg("XX101", "TPE", "OKA", "2027-07-10T10:00+08:00", "2027-07-10T12:30+09:00")] }, { id: "back", date: "7/12", ret: true, legs: [leg("XX102", "OKA", "TPE", "2027-07-12T18:00+09:00", "2027-07-12T18:40+08:00")] }] });
    writeFileSync(join(to, "trips", id, "private.json"), SEC); cmd("site.mjs", "sync", id); const c = cmd("site.mjs", "check", id); ok("填好以後，檢查沒有錯誤", c.ok && !/字型少了|沒有價格|路線圖上沒有/.test(c.out), c.out.split("\n").filter(x => /提醒|錯誤/.test(x)).slice(0, 5));
    ok("旅館的名字沒有跑進公開的檔案", !walk(join(to, "trips")).filter(f => !f.endsWith("private.json")).some(f => readFileSync(f).includes(bed)) && ![..."旅館邊假"].every(x => list()[1].font.includes(x)));
    const r = await start(DIR, +PORT, { limit: 110000 }), asked = []; r.b.subs.push(d => { if (d.method === "Network.requestWillBeSent") asked.push(d.params.request.url); });
    await r.clock("2027-07-11T09:30:00+09:00"); await r.open(book(id)); await r.enter(); await r.turn("prep"); await r.js("window.__old=1"); const n0 = asked.length;
    await r.js(GIVE("#secretFile", SEC, "private.json")); await until(r.b, "!window.__old&&window.__ready"); await enter(r);
    const [bad, tools] = await tour(r, { words: ALONE, shots: "nb-okinawa" }); ok("旅行第二天的沖繩：每一頁、每一天、每個工具都正常", !bad.length, bad.length ? bad.slice(0, 4) : tools.join(" "));
    await r.turn("home"); await wait(200); const e = await r.js("const q=document.body.getBoundingClientRect();return [q.left,q.top,q.width]"); ok("半小時內重新打開：畫面貼齊邊，沒有多一圈", e.join() === "0,0,390", e);
    const h = await r.read("#home"); ok("目錄：下一站是水族館，今晚住哪裡也對", /下一站/.test(h) && /美麗海水族館/.test(h) && h.includes(bed), h.slice(0, 120));
    await r.day(1); await r.click("#d0 .dh-t [data-map]"); await wait(300); const m = await r.text("#sheet"); ok("路線圖：只填地點就畫得出來，也有住宿", /首里城/.test(m) && /宿2/.test(m) && !/OpenStreetMap/.test(m), m.slice(0, 80)); await r.shot("nb-okinawa-map.jpg"); await r.esc(); const d1 = await r.read("#d0"); ok("票價：照價格簿算", /300/.test(d1) && !/沒有價格/.test(d1));
    await r.turn("flights"); await r.click("#flightList .bp-go"); await wait(400); ok("飛行過程：有海岸線、時間對", await r.js("return document.querySelector('#sheet .cl').getAttribute('d').length>1000&&/12:30/.test(document.querySelector('#sheet').innerText)")); await r.esc();
    ok("放進私人資料以後，沒有再跟 Google 要字型", !asked.slice(n0).some(u => /fonts\.googleapis/.test(u) && /%E5%81%87/.test(u)));
    // 兩本放在一起，互不影響；沒網路也都打得開
    await money(r, "777"); await until(r.b, "window.__kept", 15000);
    await r.open(book("2027-kansai")); await until(r.b, "window.__kept", 15000); const k = await r.js("return {t:document.title,p:localStorage.getItem('2027-kansai_personal'),o:localStorage.getItem('2027-okinawa_personal')}"); ok("換到關西那本：書名換了，沖繩的帳沒有混進去", /京都/.test(k.t) && !/777/.test(k.p || "") && /777/.test(k.o || ""), k.t);
    await until(r.b, "navigator.serviceWorker.controller"); await r.S("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    const seen = [], now = () => r.js("return window.BOOK.id+(window.TRIP?.days?.length||0)+(document.querySelector('#cover img')?.naturalWidth>0?'有封面':'')"); for (const x of [id, "2027-kansai", ""]) { await r.open(x && book(x)); if ((await r.see()).here !== "cover") { await r.turn("cover"); } await wait(200); seen.push(await now()); }
    ok("沒網路：兩本都打得開；沒指定就開上次看的那本", seen[0] === id + "3有封面" && seen[1] === "2027-kansai9有封面" && seen[2] === seen[1], seen);
  },

  // 14 天、跨年、四個人、歐元
  async long(ok, start) {
    const id = "2027-paris"; cmd("new.mjs", "paris", "巴黎", "2027-12-28", "14", "4", "法國"); const r = await start(DIR, +PORT, { limit: 110000 });
    const RAIL = "const l=document.querySelector('.page.on .rail'),o=l.querySelector('.on').getBoundingClientRect(),q=l.getBoundingClientRect();return {n:l.children.length,i:[...l.children].findIndex(x=>x.classList.contains('on')),看得到:o.left>=q.left-1&&o.right<=q.right+1,可以滑:l.scrollWidth>l.clientWidth+20,一格:Math.round(o.width)}";
    for (const [iso, n, day] of [[null, "還沒出發", 0], ["2028-01-06T12:00:00Z", "第十天（隔年 1/6）", 9]]) {
      await r.js("localStorage.clear()").catch(() => {}); await r.clock(iso); await r.open(book(id)); await r.enter();
      if (iso) { const h = await r.text("#home .lead"); ok("今天是第十天", /第十天/.test(h.replace(/\s/g, "")), h.slice(0, 40)); }
      const slips = await r.js("return [...document.querySelectorAll('#toc .slip')].map(e=>{const q=e.getBoundingClientRect();return [Math.round(q.left),Math.round(q.top)]})"); ok(`目錄：14 天排成兩列（${n}）`, slips.length === 14 && new Set(slips.map(x => x[1])).size === 2 && slips.every(x => x[0] >= 0 && x[0] < 390), slips.length);
      await r.tab("days"); await wait(400); const q = await r.js(RAIL); ok(`日期列：14 天可以滑，停在${n}那一格`, q.n === 14 && q.i === day && q.看得到 && q.可以滑 && q.一格 >= 44, q);
      await r.click(".page.on .rail .dt:nth-child(14)"); await r.js("Turn.finish()"); await wait(400); const e = await r.js(RAIL), t = await r.read(".page.on .dh-s"); ok("點最後一天：日期列跟著滑過去，日期是 1/10 週一", e.看得到 && e.i === 13 && /1\/10 週一/.test(t), [e, t]);
      const [bad] = await tour(r, { words: ALONE, shots: iso ? "nb-paris" : "" }); ok(`14 天跨年，${n}：每一頁、每一天、每個工具都正常`, !bad.length, bad.slice(0, 4));
      await r.day(14); await r.size(1280, 860); await wait(500); const wide = [await r.js(WIDE), await r.js(RAIL)]; ok("換成電腦的寬度：排得下，選的那天還看得到", !wide[0].length && wide[1].一格 >= 100 && wide[1].看得到, wide); if (iso) { await wait(900); await r.shot("nb-paris-wide.jpg"); await r.turn("home"); await wait(1500); await r.shot("nb-paris-wide-home.jpg"); } await r.size(390, 844, 2);
    }
    await money(r, "12.5"); await r.click("#mtabs [data-m=mine]"); await wait(200); const m = await r.read("#mView"); ok("歐元有小數：€12.50", /€\s?12\.50/.test(m), m.slice(0, 80));
  },

  // 四個人去巴黎、接試算表：後端是真的 Code.gs，試算表是假的
  async group(ok, start) {
    const id = "2027-paris", B = +PORT + 1, code = readFileSync(join(ROOT, "apps-script/Code.gs"), "utf8"), G = await backend(B), cell = (n, r, c) => G.sheets[n]?.at(r, c), settle = async f => { for (let i = 0; i < 40 && !f(); i++) await wait(150); };
    ok("忘了改團體密碼：後端不讓人登入，也說清楚要改哪裡", /第 7 行/.test(fakeGoogle(code).post({ action: "join", key: "請改成你們的團體密碼", name: "甲", pin: "1234" }).error));
    cmd("new.mjs", "paris", "巴黎", "2027-12-28", "14", "4", "法國"); const c0 = cmd("site.mjs", "check", id); ok("還沒接試算表：檢查會提醒", c0.ok && /還沒接試算表/.test(c0.out));
    put(id, "trip.js", s => s.replace('SHEET_URL: ""', `SHEET_URL: "http://127.0.0.1:${B}/exec"`)); const c1 = await cmd2("site.mjs", "sync", id); ok("試算表還是空的：sync 說清楚，不會弄壞行程檔", !c1.ok && /還沒有行程/.test(c1.out) && !/at /.test(c1.out), c1.out.slice(0, 160));
    const r = await start(DIR, +PORT, { limit: 110000 }), again = async () => { await r.js(`localStorage.removeItem('${id}_itinAt')`); await r.open(book(id)); await enter(r); };
    await r.clock("2027-12-20T04:00:00Z"); await r.open(book(id)); await r.click("#enter"); await until(r.b, "document.querySelector('#gate .join')"); ok("接了試算表：打開要登入", await r.js("return !!document.querySelector('#gate .join .jKey')"));
    for (const [k, v] of [[".jName", "小美"], [".jPin", "1234"], [".jKey", KEY]]) await r.js(`const e=document.querySelector('#gate .join ${k}');e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))`);
    await r.click("#gate [data-join]"); await until(r.b, "/建立新帳號/.test(document.querySelector('#gate [data-join]').textContent)&&!document.querySelector('#gate .busy')"); await r.click("#gate [data-join]"); await until(r.b, "isLeaf(here)&&!document.querySelector('#gate').classList.contains('on')"); await settle(() => cell("每日", 15, 1));
    ok("第一個人登入：試算表自己建好分頁，十四天的日期和星期都填好", cell("成員", 2, 1) === "小美" && cell("每日", 2, 1) === "12/28" && cell("每日", 2, 2) === "二" && cell("每日", 15, 1) === "1/10" && cell("每日", 15, 2) === "一" && cell("行程", 1, 5) === "內容" && !cell("行程", 2, 1), [Object.keys(G.sheets), G.sheets["每日"]?.rows.length]);
    // 大家在試算表上填行程；標題先填好，不能被蓋掉
    G.sheets["每日"].put(3, 3, "羅浮宮"); await again(); await wait(900); ok("只填了標題、還沒填行程：不會被重新建一次", cell("每日", 3, 3) === "羅浮宮");
    for (const [i, x] of [["12/29", "10:00", "景點", "", "羅浮宮", "門票 €22"], ["12/29", "14:30", "交通", "RER", "羅浮宮 → 凡爾賽宮", "買一日券比較便宜"], ["1/10", "09:00", "提醒", "", "退房"]].entries()) x.forEach((v, j) => G.sheets["行程"].put(i + 2, j + 1, v));
    await again(); await r.day(2); await until(r.b, "/凡爾賽宮/.test(document.querySelector('#d1').innerText)"); const d2 = await r.read("#d1"); ok("試算表填的行程出現在手機上，備註沒有被藏起來", /10:00/.test(d2) && /RER/.test(d2) && /€22/.test(d2) && /買一日券比較便宜/.test(d2), d2.slice(0, 160));
    await r.turn("home"); ok("目錄上那天的標題也是試算表填的", /羅浮宮/.test(await r.read("#toc .slip:nth-child(2)")));
    const c2 = await cmd2("site.mjs", "sync", id), c3 = await cmd2("site.mjs", "check", id); ok("sync 把行程抓回檔案；沒填的那幾天會提醒", c2.ok && /3 個行程/.test(c2.out) && c3.ok && /還沒有行程：12\/28、12\/30/.test(c3.out), c3.out.split("\n").filter(x => /錯誤/.test(x)).slice(0, 2));
    // 改了 Code.gs 卻忘了貼到試算表那邊：不用密碼也看得出來
    mkdirSync(join(to, "apps-script"), { recursive: true }); writeFileSync(join(to, "apps-script/Code.gs"), code); const v0 = await cmd2("site.mjs", "check", id); G.old = ["list"]; const v1 = await cmd2("site.mjs", "check", id); G.old = []; writeFileSync(join(to, "apps-script/Code.gs"), code.replace(/const VER = '.+?'/, "const VER = '2099-01-01'")); const v2 = await cmd2("site.mjs", "check", id), told = x => (x.out.match(/試算表那邊的程式[^，]+/) || [""])[0]; rmSync(join(to, "apps-script"), { recursive: true });
    ok("檢查工具：試算表那邊的程式不是同一版會提醒，同一版就不會", !told(v0) && told(v1) === "試算表那邊的程式是舊版" && /那一版$/.test(told(v2)) && v1.ok && v2.ok, [v0, v1, v2].map(told));
    // 分帳：€12.50 四個人分
    for (const n of ["阿德", "Mina", "老王"]) G.join(n, "1234");
    await r.tab("money"); await r.js("return sync(true)"); await r.click(".tog [data-k=s]"); await wait(150); const chips = await r.js("return [...document.querySelectorAll('.quick [data-amt]')].map(x=>x.textContent).join()"); ok("快速金額跟著幣別走：歐元是 5、10、30、50", chips === "5,10,30,50", chips);
    await r.js(`const a=document.querySelector('#fAmt');a.value='12.5';a.dispatchEvent(new Event('input',{bubbles:true}));${CLICK("#fSave")}`); await settle(() => cell("分帳紀錄", 2, 1));
    ok("試算表記的是歐元，不是日圓", cell("分帳紀錄", 2, 5) === "EUR" && cell("分帳紀錄", 2, 4) === 12.5 && Object.keys(JSON.parse(cell("分帳紀錄", 2, 8) || "{}")).length === 4, G.sheets["分帳紀錄"]?.rows[1]?.slice(1, 9));
    await r.js("return sync(true)"); await r.click("#mtabs [data-m=group]"); await wait(300); const st = await r.js("return [...document.querySelectorAll('#mView .settle')].map(x=>x.innerText.replace(/\\s+/g,' '))"), sum = st.reduce((a, x) => a + +(x.match(/€([\d.]+)/) || [])[1], 0); ok("結算算到分：三個人各還 €3.12 或 €3.13", st.length === 3 && st.every(x => /→ 小美 €3\.1[23]/.test(x)) && Math.abs(sum - 9.37) < .011, st); await wait(500); await r.shot("nb-group.jpg");
    const bad = []; for (const k of await r.js("return LEAVES")) { await r.turn(k); await wait(120); const w = await r.js(WORDS("¥|日圓|JPY|一蘭|保津")); if (w.length) bad.push([k, w]); } ok("每一頁都沒有日圓、沒有關西的字", !bad.length, bad.slice(0, 4)); G.close();
  }
};
await test(NAME[part], async (ok, start) => { await PARTS[part](ok, start); ok("程式和樣式一個字都沒改", program() === was); });
