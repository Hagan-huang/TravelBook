// 一個人旅行：同一份行程，1 個人和 8 個人各跑一次
// 先 node tests/prep.mjs，再 node tests/run.mjs "solo.mjs use 5230" "solo.mjs look 5232" "solo.mjs look 5234 night" "solo.mjs bare 5236"
import { execFileSync } from "node:child_process"; import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { join } from "node:path";
import { CLICK, ESC, GIVE, HERE, LOW, STRAY, TESTS, TOOL, TURN, WIDE, WORDS, test, tour, until, wait } from "./lib.mjs";
const [part = "use", PORT = 5230, night] = process.argv.slice(2), SEC = readFileSync(join(HERE, "solo-private.json"), "utf8"), own = JSON.parse(SEC), P = "2027-kansai_";
const ALONE = "登入|訪客|分帳|同行|登記|乘客|群組|幾組|全部組"; // 一個人用不到的字
const DEMO = `{${readFileSync(join(TESTS, "demo.js"), "utf8")};const D=DEMO();for(const k of ['wx','fx','rate','budget','personal'])if(D[k]!=null)localStorage.setItem('${P}'+k,JSON.stringify(D[k]));}`;
const CARD = { name: "WANG XIAOMING", blood: "O Rh+", allergy: "Penicillin 青黴素過敏", contact: "Mom +886 912-345-678", insure: "旅平險 0800-000-000" };
const FILL = `for(const [k,v] of Object.entries(${JSON.stringify(CARD)}))document.querySelector('#cardForm').elements[k].value=v;document.querySelector('#cardForm').requestSubmit();`;
// 打開一本，先放好假資料
const ready = async (start, root, port, { iso, pre = "" } = {}) => { const r = await start(root, port, { limit: 110000 }); r.asked = []; r.b.subs.push(d => { if (d.method === "Network.requestWillBeSent") r.asked.push(d.params.request.url + " " + (d.params.request.postData || "")); }); await r.clock(iso); await r.open(); await r.js(DEMO + pre); await r.open(); return r; };
const enter = async r => { if ((await r.see()).here === "cover") await r.enter(); };
// 放私人資料進去：網頁會自己重新打開
const secret = async (r, text) => { await r.turn("prep"); await r.js("window.__old=1"); await r.js(GIVE("#secretFile", text, "private.json")); await until(r.b, "!window.__old&&window.__ready"); await enter(r); await wait(200); };
const get = (r, k) => r.js(`return JSON.parse(localStorage.getItem('${P}${k}'))`);

const PARTS = {
  async use(ok, start) {
    const [r, g] = await Promise.all([ready(start, "t_solo", +PORT), ready(start, "t_demo", +PORT + 1, { pre: `localStorage.setItem('${P}guest','true');localStorage.setItem('${P}group','"kyoto"');` })]);
    ok("封面沒有要登入", !(await r.js(WORDS(ALONE))).length, await r.js(WORDS(ALONE))); await enter(r); await enter(g); ok("按「翻開」直接到目錄，沒有登入畫面", (await r.see()).here === "home" && !(await r.see()).gate);
    const TABS = "const r=[...document.querySelectorAll('#tabbar button')].filter(x=>x.getClientRects().length);return {n:r.map(x=>x.textContent.trim()).join(),w:[...new Set(r.map(x=>Math.round(x.getBoundingClientRect().width)))]}";
    let t = await r.js(TABS); ok("還沒放航班：下面剩五頁，寬度平均", t.n === "目錄,準備,行程,記帳,附錄" && t.w.every(x => Math.abs(x - 390 / 5) < 2), t); ok("沒有航班那一頁，翻也翻不到", await r.js("return !LEAVES.includes('flights')&&nextOf('home',1)==='prep'&&!document.querySelector('#toc [data-turn=flights]')"));
    ok("8 個人的有六頁，沒有報平安", (await g.js(TABS)).n === "目錄,航班,準備,行程,記帳,附錄" && await g.js(`${TURN("more")}return !document.querySelector('[data-tool=safe]')&&!document.querySelector('#secretBox').innerHTML`));
    // 行程：九天都要跟 8 人版的京都組一樣
    const DAYS = "const out=[];for(let i=0;i<9;i++){turnTo('d'+i);Turn.finish();const p=document.querySelector('#d'+i);out.push([p.querySelector('.lead-t').textContent,...[...p.querySelectorAll('li.it')].map(x=>x.innerText.replace(/\\s+/g,' ').replace(/(^| )\\d+ 人 /,'$1'))])}return out"; // 8 人版多了「6 人」的標籤，不算
    const [da, dg] = await Promise.all([r.js(DAYS), g.js(DAYS)]), diff = da.map((x, i) => JSON.stringify(x) === JSON.stringify(dg[i]) ? null : [i + 1, x.find((y, k) => y !== dg[i][k]), dg[i].find((y, k) => y !== x[k])]).filter(Boolean); ok(`九天的行程跟 8 人版一樣（${da.flat().length} 項）`, da.flat().length > 60 && !diff.length, diff.slice(0, 2));
    ok("行程頁沒有選組別", await r.js("return !document.querySelector('.page.on .gsel').innerText")); const [b0, t0] = await tour(r, { words: ALONE }); ok("還沒放私人資料：每一頁、每個工具都沒有登入、分帳這些字", !b0.length, b0.length ? b0.slice(0, 4) : t0.join(" "));
    // 記帳
    await r.tab("money"); await r.js(`${CLICK("#mtabs [data-m=add]")}const a=document.querySelector('#fAmt');a.value='880';a.dispatchEvent(new Event('input',{bubbles:true}));${CLICK("#mView .btn.pri")}`); await wait(300); ok("記一筆不用登入", (await get(r, "personal")).some(x => x.amount === 880)); await r.click("#mtabs [data-m=mine]"); await wait(100); const w1 = await r.js(WORDS(ALONE)); ok("我的花費：沒有登入、分帳這些字", !w1.length, w1);
    // 私人資料
    await r.turn("prep"); ok("準備頁有「私人資料」", /private\.json/.test(await r.read("#secretBox")));
    await r.js(GIVE("#secretFile", JSON.stringify({ book: "2030-paris", stays: [] }), "private.json")); await wait(400); ok("選到別本的檔案：不會用，會說是哪一本", !(await get(r, "secret")) && /2030-paris/.test(await r.read("body")));
    await r.js(GIVE("#secretFile", "不是 JSON", "private.json")); await wait(300); ok("選到壞的檔案：不會用，會說明", !(await get(r, "secret")) && /打不開/.test(await r.read("body")));
    await secret(r, SEC); t = await r.js(TABS); ok("放進去以後：航班頁出現", t.n === "目錄,航班,準備,行程,記帳,附錄", t.n);
    await r.turn("more"); const st = await r.read("#stays"); ok("放進去以後：住宿都在附錄裡", own.stays.every(s => st.includes(s.name)), own.stays.length + " 間"); ok("附錄有「回住宿」和「給司機看」", /回住宿/.test(await r.read("#tools")) && /給司機看/.test(await r.read("#taxi")));
    const [b1, t1] = await tour(r, { words: ALONE }); ok("放了私人資料：每一頁、每個工具都沒有登入、分帳這些字", !b1.length, b1.length ? b1.slice(0, 4) : t1.join(" "));
    await r.turn("flights"); await r.click("#flightList .bp-go"); await wait(500); const w2 = await r.js(WORDS(ALONE)); ok("飛行過程：沒有登入、分帳這些字", !w2.length, w2); await r.esc(); await r.turn("home"); ok("目錄的下一站是自己的航班，有起飛時間", await r.js("return /\\d\\d:\\d\\d/.test(document.querySelector('#hNext [data-flight]')?.textContent||'')"));
    // 緊急卡
    await r.tool("sos"); await wait(200); ok("緊急求助裡有緊急卡", /填緊急卡/.test(await r.read("#sheet"))); await r.click("#sheet [data-tool=card]"); await wait(200); await r.js(FILL); await wait(300); const ec = await r.js("return document.querySelector('#sheet').innerText");
    ok("緊急卡：日文標題，內容都在", /緊急時はこちら/.test(ec) && /アレルギー/.test(ec) && Object.values(CARD).every(v => ec.includes(v))); await r.tool("sos"); await wait(150); await r.click("#sheet [data-tool=card]"); await wait(150); ok("填過以後再按，直接打開大字的卡", /WANG/.test(await r.read("#sheet .ecard"))); await r.esc();
    // 報平安
    await r.js("navigator.share=async d=>{window.__sent=d.text}"); await r.b.send("Browser.grantPermissions", { permissions: ["geolocation"], origin: r.U.slice(0, -1) }); await r.S("Emulation.setGeolocationOverride", { latitude: 35.0116, longitude: 135.7681, accuracy: 10 }); const tx = () => r.js("return document.querySelector('#safeTx').value");
    await r.tool("safe"); await wait(200); const s0 = await tx(); ok("報平安：有日期、行程、今晚的住處，還沒有位置", /1\/13/.test(s0) && s0.includes(own.stays[0].name) && s0.includes(own.stays[0].addr) && !/我現在在/.test(s0), s0.split("\n").length + " 行");
    await r.click("[data-safe=pos]"); await until(r.b, "/我現在在/.test(document.querySelector('#safeTx').value)", 5000); await r.click("[data-safe=pos]"); await wait(700); const s1 = await tx(); ok("加位置：按兩次也只有一行", s1.split("我現在在").length === 2 && /35\.01160/.test(decodeURIComponent(s1)), s1.split("\n").pop());
    await r.js("document.querySelector('#safeTx').value+='\\n一切平安'"); await r.click("[data-safe=send]"); await wait(200); ok("傳出去的是改過的內容", /一切平安$/.test(await r.js("return window.__sent||''"))); await r.esc();
    // 留念跟一個人的書一起用：寫一句話
    await r.day(1); await r.js(`${CLICK("#d0 [data-memo=words]")}const f=document.querySelector('#memoForm');f.elements.t.value='一個人也很好玩';f.requestSubmit()`); await wait(200); ok("一個人的書也能寫留念", (await get(r, "memo"))["1/13"].t === "一個人也很好玩" && /一個人也很好玩/.test(await r.read("#d0 .memo")));
    // 備份和搬家：附錄的「存一份備份」
    await r.turn("prep"); await r.js("const f=document.querySelector('[data-add=todo]');f.querySelector('input').value='我自己加的';f.requestSubmit()"); await wait(150);
    await r.tool("backup"); await until(r.b, "Backup.file&&document.querySelector('#backGo [data-album=keep]')", 8000); ok("備份：先說裡面有住宿和航班，不要傳給別人", /也有住宿和航班，不要傳給別人/.test(await r.read("#sheet")));
    const file = await r.js("return await Backup.file.text()"), J = JSON.parse(file).keep || {}; ok("備份檔有帳、清單、緊急卡、留念、住宿，可以整個搬家", J.personal?.some(x => x.amount === 880) && J.lists?.todo.some(x => x.text === "我自己加的") && J.card?.name === CARD.name && J.memo?.["1/13"].t === "一個人也很好玩" && J.secret?.stays.length === own.stays.length, Object.keys(J)); await r.esc();
    await r.js("localStorage.clear()"); await r.open(); await enter(r); await r.turn("more"); await r.js(GIVE("[data-restore]", file, "b.json")); await until(r.b, "document.querySelector('#sheet [data-album=back]')", 6000); await r.js("window.__old=1"); await r.click("#sheet [data-album=back]"); await until(r.b, "!window.__old&&window.__ready", 9000);
    ok("換手機：放回備份以後，帳、清單、緊急卡、留念、住宿都回來", (await get(r, "lists") || { todo: [] }).todo.some(x => x.text === "我自己加的") && (await get(r, "personal") || []).some(x => x.amount === 880) && (await get(r, "card") || {}).name === CARD.name && ((await get(r, "memo") || {})["1/13"] || {}).t === "一個人也很好玩" && (await get(r, "secret") || {}).stays?.length === own.stays.length);
    // 私人資料有沒有流出去
    const bad = r.asked.filter(u => /private\.json|WANG|912-345|%E9%9D%92%E9%BB%B4/.test(u) || own.stays.some(s => decodeURIComponent(u.replace(/%(?![0-9a-f]{2})/gi, "")).includes(s.addr))); ok(`住宿、緊急卡沒有送到網路上（看了 ${r.asked.length} 個連線）`, r.asked.length > 10 && !bad.length, bad.slice(0, 2));
    // 維護工具會不會擋住公開的檔案裡有住宿
    const to = join(HERE, "t_check"), run = () => { try { return execFileSync(process.execPath, [join(to, "tools", "site.mjs"), "check"], { encoding: "utf8" }); } catch (e) { return "沒過\n" + e.stdout + e.stderr; } };
    rmSync(to, { recursive: true, force: true }); cpSync(join(HERE, "t_solo"), to, { recursive: true }); for (const f of ["tools", ".gitignore"]) cpSync(join(TESTS, "..", f), join(to, f), { recursive: true }); writeFileSync(join(to, "trips/2027-kansai/private.json"), SEC);
    const l = join(to, "trips/list.js"); writeFileSync(l, readFileSync(l, "utf8").replace('to: "2027-01-21",', 'to: "2027-01-21", solo: true,')); const r1 = run(); ok("維護工具：獨旅的書檢查得過", !r1.startsWith("沒過"), r1.startsWith("沒過") ? r1.slice(0, 500) : undefined);
    const f = join(to, "trips/2027-kansai/trip.js"); writeFileSync(f, readFileSync(f, "utf8") + `window.TRIP.stays=${JSON.stringify(own.stays)};window.TRIP.days[0].stay="某旅館";\n`); const r2 = run(); ok("維護工具：住宿寫在公開的檔案會擋下來", r2.startsWith("沒過") && /住宿不要寫在公開/.test(r2) && /不要寫住哪裡/.test(r2), r2.slice(0, 160));
  },

  // 只有行程，其他都還沒填：每一頁、每個工具都打得開
  async bare(ok, start) {
    for (const [i, [when, iso]] of [["出發前"], ["旅行中", "2027-01-15T02:30:00Z"], ["回國後", "2027-02-01T02:00:00Z"]].entries()) {
      const r = await ready(start, "t_bare", +PORT + i, { iso }); await enter(r); const [bad, tools] = await tour(r, { words: ALONE }); ok(`${when}：只填行程也能用，沒有怪字`, !bad.length, bad.length ? bad.slice(0, 4) : tools.join(" ")); ok(`${when}：沒填的功能不會出現`, !tools.some(k => ["map", "phrases", "tips", "driver"].includes(k)), tools.join(" "));
      if (!i) { // 連行程都不想公開：放在私人資料的 itin
        await secret(r, JSON.stringify({ book: "2027-kansai", itin: { ok: true, days: [{ date: "1/13", dow: "三", title: "只有我知道的一天" }], items: [{ date: "1/13", t: "10:00", type: "景點", text: "祕密的咖啡店" }] } }));
        await r.day(1); ok("行程也放進私人資料：看得到自己的行程", /祕密的咖啡店/.test(await r.read("#d0"))); await r.turn("home"); ok("目錄上那天的標題也換了", /只有我知道的一天/.test(await r.js("return document.querySelector('#toc .slip').getAttribute('aria-label')")));
        const own = await r.js("for(const p of ORDER)dress(p);Memo.words('1/13');" + STRAY); ok("私人行程的字：整串都用手機內建的字型，不會一個粗一個細", !own.length, own.slice(0, 4)); await r.esc();
        const sent = r.asked.filter(u => /%E7%A5%95|%E5%8F%AA%E6%9C%89%E6%88%91/.test(u)); ok("私人行程的字沒有送去要字型", !sent.length, sent.slice(0, 2));
      }
    }
  },

  // 排版和對比：旅行當天，資料都放好
  async look(ok, start) {
    const r = await ready(start, "t_solo", +PORT, { iso: "2027-01-14T02:30:00Z", pre: `localStorage.setItem('${P}secret',${JSON.stringify(SEC)});localStorage.setItem('${P}card',JSON.stringify(${JSON.stringify(CARD)}));${night ? "localStorage.setItem('book_look','\"night\"');" : ""}` }); await enter(r);
    const views = [["目錄", TURN("home")], ["行程", TURN("d1")], ["航班", TURN("flights")], ["準備", TURN("prep")], ["記帳", TURN("money")], ["附錄", TURN("more")], ["報平安", TOOL("safe")], ["緊急求助", TOOL("sos")], ["緊急卡", CLICK("#sheet [data-tool=card]")], ["改緊急卡", CLICK("[data-safe=edit]")]], low = {}, out = [];
    for (const w of night ? [390] : [320, 390, 1024]) { await r.size(w, 844); await wait(200); await r.esc();
      for (const [n, js] of views) { await r.js(js); await wait(260); const x = await r.js(WIDE); if (x.length) out.push([w, n, x]); if (w !== 390) continue; let c; for (let i = 0; i < 6; i++) { c = await r.js(LOW); if (!Object.keys(c.out).length) break; await wait(200); } if (Object.keys(c.out).length || c.cnt < 6) low[n] = c.out; if (["目錄", "準備", "報平安", "緊急卡", "改緊急卡"].includes(n)) await r.shot(`solo-${night || "day"}-${views.findIndex(v => v[0] === n)}.jpg`); } }
    ok("十個畫面都排得下", !out.length, out.slice(0, 5)); ok(`文字都看得清楚（${night ? "夜色" : "白天"}）`, !Object.keys(low).length, low); await r.js(ESC); await r.turn("home"); ok("旅行中：目錄有下一站", /下一站/.test(await r.read("#hNext"))); await r.tool("safe"); await wait(150); ok("報平安是今天的（1/14）", /^1\/14/.test(await r.js("return document.querySelector('#safeTx').value")));
  }
};
await test({ use: "一個人旅行：功能", bare: "只填了行程的新書" }[part] || `一個人旅行：排版和對比${night ? "（夜色）" : ""}`, PARTS[part]);
