// 登入。後台是真的 Code.gs（gas.mjs 在電腦裡跑），不會連到正式的試算表。用法：node tests/run.mjs "login.mjs ask 5221" "login.mjs who 5223" "login.mjs old 5225"
import { join } from "node:path"; import { KEY, backend, snapshot, toBackend } from "./gas.mjs"; import { HERE, TURN, test, until, wait } from "./lib.mjs";
const [part = "ask", PORT = 5221] = process.argv.slice(2), P1 = +PORT, P2 = P1 + 1, G = "#gate .join", q = JSON.stringify, snap = snapshot(join(HERE, "t_r"));
const DATA = { personal: [{ id: "p1", amount: 1280, currency: "JPY", category: "餐飲", date: "2026-12-01", note: "十一月記的" }], lists: { todo: [{ id: "u1", text: "十一月自己加的待辦" }], shopping: [], seen: [] }, checks: { u1: true }, rate: .2063, budget: 30000, group: "kyoto" };
const B = await backend(P2, B => { B.join("Haru", "nov-1111"); B.join("Mori", "snow-2222"); B.join("小林", "aaaa"); B.save("Haru", "nov-1111", DATA); B.seed(snap); }), names = () => B.names().join(), THREE = "Haru,Mori,小林";

await test({ ask: "登入：會先問、不會多出帳號", who: "登入：每個地方都能登入", old: "登入：試算表那邊的程式忘了更新" }[part], async (ok, start) => {
  const r = await start("t_r", P1, { limit: 110000, fix: toBackend(P2) });
  const type = (sel, v, root = G) => r.js(`const e=document.querySelector(${q(root + " " + sel)});e.focus();e.value=${q(v)};e.dispatchEvent(new Event('input',{bubbles:true}))`), press = (root = G) => r.click(root + " [data-join]");
  const me = k => r.js(`return JSON.parse(localStorage.getItem('2027-kansai_${k}')||'null')`), idle = (root = G) => until(r.b, `!document.querySelector(${q(root + " [data-join].busy")})`);
  // 登入表單現在的樣子；gone：表單收起來了
  const see = async (root = G) => ({ ...await r.js(`const f=document.querySelector(${q(root)}),t=document.querySelector('#toast').textContent;if(!f||isLeaf(here)&&f.closest('#gate'))return {gone:true,toast:t,in:isLeaf(here)};const a=f.querySelector('.join-q');return {btn:f.querySelector('[data-join]').textContent,ask:a.hidden?'':a.textContent,toast:t,in:isLeaf(here)}`), me: (await me("me")) || "" });
  const begin = async () => { B.reset(); await r.js("localStorage.clear()").catch(() => {}); await r.open(); await r.click("#enter"); await until(r.b, `document.querySelector(${q(G)})`); };
  const fill = async (n, p, k = KEY, root = G) => { await type(".jName", n, root); await type(".jPin", p, root); await type(".jKey", k, root); };
  const login = async (n, p, k) => { await fill(n, p, k); await press(); await wait(80); await idle(); await wait(500); };
  // 表單上的那段話在各種寬度都放得下
  const fits = async () => { const lay = []; for (const w of [320, 390, 820, 1280]) { await r.size(w, 844); await wait(120); const o = await r.js(`const a=document.querySelector('${G} .join-q'),r=a.getBoundingClientRect(),g=document.querySelector('${G}').getBoundingClientRect();return {over:document.documentElement.scrollWidth>innerWidth,out:r.left<g.left-1||r.right>g.right+1,cut:a.scrollWidth>a.clientWidth+1}`); if (o.over || o.out || o.cut) lay.push([w, o]); } await r.size(390, 844, 2); return lay; };
  await r.open(); let v;

  if (part === "ask") {
    // 1 帳號是 Haru，輸入 haru
    await begin(); ok("標題只寫「登入」，不再寫建立帳號", (await r.text(G + " h3")) === "登入"); await login("haru", "nov-1111"); await wait(300); v = await see();
    ok("帳號是 Haru，打 haru 也登入同一個帳號", v.me === "Haru" && v.in, v); ok("後台沒有多出新帳號", names() === THREE, names());
    const b1 = [await me("personal"), await me("budget"), (await me("lists")).todo.map(x => x.id), await me("checks")]; ok("十一月存的個人帳、預算、待辦、打勾都回來", b1[0].length === 1 && b1[1] === 30000 && b1[2].includes("u1") && b1[3].u1 === true, b1);
    await wait(1700); const c = B.mine("Haru"); ok("雲端資料沒有被蓋成空的", c.budget === 30000 && c.personal.length === 1 && c.lists.todo.some(x => x.id === "u1"), c);
    // 2 全形、大寫、前後空白
    for (const n of ["ＨＡＲＵ", "HARU", " haru "]) { await begin(); await login(n, "nov-1111"); v = await see(); ok(`打「${n}」也是同一個帳號`, v.me === "Haru" && names() === THREE, v.me); }
    // 3 個人密碼打錯；一直錯會先停 15 分鐘
    await begin(); await login("haru", "wrong-pin"); v = await see(); ok("個人密碼打錯：說密碼錯，不會建立新帳號", /個人密碼錯誤/.test(v.toast) && !v.in && names() === THREE && v.btn === "登入", v);
    for (let i = 0; i < 7; i++) B.join("Haru", "guess" + i); await login("haru", "nov-1111"); v = await see(); ok("錯太多次：先停 15 分鐘，猜不下去", /15 分鐘後再試/.test(v.toast) && !v.in, v);
    // 4 名單裡沒有的暱稱：先問
    await begin(); await login("hagen", "abcd"); v = await see(); ok("名單裡沒有的暱稱：先問，還沒建立", /名單裡沒有「hagen」/.test(v.ask) && v.btn === "建立新帳號" && !v.in && names() === THREE, v);
    await r.js(`document.querySelector('${G} .join-q').scrollIntoView({block:'center'})`); await wait(150); await r.shot("login-ask.jpg");
    const lay = await fits(); ok("詢問的文字在各種寬度都放得下", !lay.length, lay);
    // 電腦忙的時候也一樣：在登入畫面往左滑，不會溜進書裡
    await r.fingers(); await r.swipe(340, 200, 60, 205); await wait(500); v = await see(); ok("在登入畫面左右滑：不會跳過登入", !v.in && (await r.see()).here === "cover" && (await r.see()).gate, await r.see());
    await type(".jName", "haru"); v = await see(); ok("改暱稱後，按鈕變回「登入」，詢問收起來", v.btn === "登入" && v.ask === "", v);
    await type(".jPin", "nov-1111"); await press(); await wait(80); await idle(); await wait(400); v = await see(); ok("改回正確的暱稱就能登入", v.me === "Haru" && v.in, v);
    // 5 真的是新的人：按第二次才建立
    await begin(); await login("新朋友", "abcd"); const before = names(); await press(); await wait(580); v = await see(); ok("第一次來的人：確認後才建立", before === THREE && B.can("新朋友", "abcd") && v.me === "新朋友" && /帳號建立好了/.test(v.toast), v);
    // 6 連點三下不會跳過詢問
    await begin(); B.slow = 400; await fill("連點", "abcd"); await r.js(`const x=document.querySelector('${G} [data-join]');x.click();x.click();x.click()`); await wait(150); await idle(); await wait(500); ok("連點三下不會跳過詢問直接建立", names() === THREE && (await see()).btn === "建立新帳號", names());
    // 7 團體密碼錯、沒網路
    await begin(); await login("haru", "nov-1111", "bad"); v = await see(); ok("團體密碼錯：說團體密碼錯誤", v.toast === "團體密碼錯誤" && !v.in && v.ask === "" && v.btn === "登入", v);
    B.dead = true; await login("haru", "nov-1111"); v = await see(); ok("連不上時：說連不上，按鈕可以再按", /連不上/.test(v.toast) && v.btn === "登入" && !v.in, v);
  } else if (part === "old") {
    // 試算表那邊還是舊版（2026-12-25 真的發生過：登入只跳出一句「unknown action」）
    const ODD = x => /unknown|action/i.test(x), money = () => r.read("#mView .status");
    await begin(); B.old = ["list"]; await login("haru", "nov-1111"); v = await see(); ok("登入：說清楚是試算表那邊的程式要更新，現在可以先怎麼用", /舊版，要先更新/.test(v.ask) && /訪客身分/.test(v.ask) && !ODD(v.ask + v.toast) && v.btn === "登入" && !v.in, v);
    await r.js(`document.querySelector('${G} .join-q').scrollIntoView({block:'center'})`); await wait(2600); await r.shot("login-old.jpg"); ok("那段話留在畫面上，不會自己不見", /舊版/.test((await see()).ask)); const lay = await fits(); ok("那段話在各種寬度都放得下", !lay.length, lay);
    // 先當訪客記一筆，等更新好了再登入：那筆會帶進帳號，以前存的也在
    await r.click("#gate [data-guest]"); await r.js("Turn.finish()"); await until(r.b, "isLeaf(here)"); await r.tab("money"); await r.js("const a=document.querySelector('#fAmt');a.value='350';a.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#fSave').click()"); await wait(300); ok("訪客照樣能記帳", ((await me("personal")) || []).some(x => x.amount === 350));
    await r.js("const m=document.querySelector('#mtabs [data-m=group]');m&&m.click()"); await wait(200); const F = "#mView .join"; await fill("haru", "nov-1111", KEY, F); await press(F); await wait(80); await idle(F); await wait(200); v = await see(F); ok("記帳頁的登入表單也一樣說清楚", /舊版/.test(v.ask || "") && !ODD((v.ask || "") + v.toast), v);
    B.old = []; await press(F); await wait(80); await idle(F); await until(r.b, "Acct.logged()&&!store.get('dirty',false)&&document.querySelector('#mView .status')"); await wait(300); const mine = B.mine("Haru").personal.map(x => x.amount).sort((a, c) => a - c).join(); ok("更新好以後再按一次就登入，當訪客時記的帳帶進帳號，以前的也在", (await me("me")) === "Haru" && mine === "350,1280", mine);
    // 以前就登入過的人：不要只寫「離線中」
    B.old = ["list"]; await r.js("return sync(false)"); await wait(150); let s = await money(), t = await r.toast(); ok("已經登入的人：寫的是程式還是舊版，不是「離線中」", /舊版/.test(s) && !/離線/.test(s + t) && /舊版/.test(t) && !ODD(s + t), [s, t]); await wait(300); await r.shot("login-old-money.jpg");
    await r.js("M.cache.flights={};return pickFlight(T.flights.find(f=>!f.ret).id)"); B.old = ["list", "setFlight"]; await r.js("return pickFlight(T.flights.filter(f=>!f.ret).at(-1).id)"); t = await r.toast(); ok("登記航班遇到舊版：也說得清楚", /舊版/.test(t) && !ODD(t), t);
    B.dead = true; await r.js("return pickFlight(T.flights.filter(f=>!f.ret).at(-1).id)"); t = await r.toast(); ok("沒網路時登記航班：說連不上、還沒登記到，不是英文", /連不上網路/.test(t) && !/[a-z]{3}/i.test(t), t);
    await r.js("return sync(false)"); s = await money(); ok("真的沒網路的時候，還是寫離線中", /離線中/.test(s) && !/舊版/.test(s), s);
    B.dead = false; B.old = []; await r.js("return sync(false)"); s = await money(); ok("更新好以後：重新整理就變回已連線", /已連線/.test(s), s);
  } else {
    // 8 兩個帳號都在的時候，照打的大小寫
    await begin(); B.join("haru", "dec-3333"); await login("Haru", "nov-1111"); const a1 = await me("me"); await begin(); B.join("haru", "dec-3333"); await login("haru", "dec-3333"); const a2 = await me("me"); ok("兩個帳號都在時，照打的大小寫進各自的帳號", a1 === "Haru" && a2 === "haru", [a1, a2]);
    // 9 登出再登入
    await begin(); await login("haru", "nov-1111"); await r.js("window.confirm=()=>true;"); await r.tab("money"); await wait(200); const has = await r.js("return !!document.querySelector('#logout')"); await r.js("window.__old=1"); await r.click("#logout"); await until(r.b, "!window.__old&&window.__ready"); v = await r.see(); ok("登出以後回到封面", v.here === "cover" && !v.gate, v);
    ok("登出以後：這支手機上沒有留下個人帳和清單", !((await me("personal")) || []).length && !(await me("lists")) && !(await me("me")) && !(await me("pin")));
    await r.click("#enter"); await until(r.b, `document.querySelector(${q(G)})`); await login("Haru", "nov-1111"); v = await see(); ok("記帳頁按登出，再用 Haru 登入，舊資料回來", has && v.me === "Haru" && (await me("budget")) === 30000 && B.mine("Haru").budget === 30000, v);
    // 換另一個人登入：不會看到前一個人的帳，前一個人的帳也不會跑到這個人的帳號裡
    await r.tab("money"); await r.js("window.confirm=()=>true;window.__old=1"); await r.click("#logout"); await until(r.b, "!window.__old&&window.__ready"); await r.click("#enter"); await until(r.b, `document.querySelector(${q(G)})`); await login("mori", "snow-2222"); await wait(1800); ok("同一支手機換人登入：兩個人的帳不會混在一起", (await me("me")) === "Mori" && !((await me("personal")) || []).length && !B.mine("Mori").personal.length && B.mine("Haru").personal.length === 1, [B.mine("Mori"), B.mine("Haru").personal.length]);
    // 10 忘記個人密碼：試算表那一格清空後，用新的密碼登入
    await begin(); B.sheets["成員"].put(2, 4, ""); await login("haru", "new-pass"); ok("個人密碼那格清空後，用新密碼登入，資料還在", (await me("me")) === "Haru" && B.can("Haru", "new-pass") && !B.can("Haru", "nov-1111") && (await me("budget")) === 30000);
    // 11 先當訪客，之後在航班頁、記帳頁、目錄登入
    const guest = async () => { await begin(); await r.click("#gate [data-guest]"); await r.js("Turn.finish()"); await until(r.b, "isLeaf(here)"); await wait(150); };
    for (const [n, go, root] of [["記帳", `${TURN("money")}const m=document.querySelector('#mtabs [data-m=group]');m&&m.click();`, "#mView .join"], ["航班", `${TURN("flights")}const m=document.querySelector('[data-pickopen]');m&&m.click();`, "#fpick .join"], ["目錄（登入）", "document.querySelector('#hGuest [data-login]').click();Turn.finish();", "#mView .join"]]) {
      await guest(); await r.js(go); await wait(500); if (!await r.js(`return !!document.querySelector('${root}')`)) { ok(`${n}的登入表單`, false, "找不到"); continue; }
      await fill("hagen", "nov-1111", KEY, root); await press(root); await wait(80); await idle(root); await wait(150); const q1 = await see(root);
      await type(".jName", "HARU", root); await press(root); await wait(80); await idle(root); await wait(500); ok(`${n}的登入表單也一樣`, /名單裡沒有「hagen」/.test(q1.ask || "") && (await me("me")) === "Haru" && names() === THREE, [q1.ask, await me("me")]);
    }
    // 12 從別人分享的連結打開，登入完要到那一天
    B.reset(); await r.js("localStorage.clear()"); await r.open("#d=1/17"); ok("分享的連結：封面寫著是哪一天", /1\/17/.test(await r.read("#jumpTo"))); await r.click("#enter"); await until(r.b, `document.querySelector(${q(G)})`); await login("haru", "nov-1111"); await until(r.b, "isLeaf(here)"); ok("登入完直接到分享的那一天", (await r.see()).here === "d4", (await r.see()).here);
    // 13 改名：帳號、分帳、個人資料一起換；名字被用了會說
    B.post({ action: "add", name: "Haru", pin: "nov-1111", rec: { id: "r1", date: "2027-01-13", payer: "Haru", amount: 900, currency: "JPY", category: "餐飲", split: { Haru: 300, Mori: 300, 小林: 300 }, createdAt: 1 } });
    await r.tab("money"); await r.js("window.prompt=()=>'Mori'"); await r.click("#rename"); await wait(400); ok("改成別人的名字：會擋下來", /已經有人用了/.test(await r.toast()) && names() === THREE, await r.toast());
    await r.js("window.prompt=()=>'春'"); await r.click("#rename"); await wait(700); const rec = B.recs()[0]; ok("改名：名單、分帳、個人資料都換，密碼照舊", names() === "春,Mori,小林" && rec.payer === "春" && rec.split["春"] === 300 && !("Haru" in rec.split) && B.mine("春").budget === 30000 && B.can("春", "nov-1111") && (await me("me")) === "春", [names(), rec]);
  }
  ok("團體密碼和個人密碼沒有出現在網址裡", !B.log.some(x => /key=|pin=|nov-|test-key/.test(x)), B.log.filter(x => /GET/.test(x)).slice(0, 2)); B.close();
});
