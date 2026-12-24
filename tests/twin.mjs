// 同一本書開了兩份（主畫面一份、瀏覽器又一份）：兩邊存的都要留著，那邊改了這邊馬上看得到
// 用法：node tests/run.mjs "twin.mjs solo 5400" "twin.mjs team 5410" "twin.mjs full 5420"
import { join } from "node:path"; import { KEY, backend, snapshot, toBackend } from "./gas.mjs"; import { CLICK, GIVE, HERE, test, until, wait } from "./lib.mjs";
const [part = "solo", PORT = 5400] = process.argv.slice(2), P1 = +PORT, P2 = P1 + 1, q = JSON.stringify, ID = "2027-kansai_";
const LS = (r, k) => r.js(`return JSON.parse(localStorage.getItem('${ID}${k}')||'null')`), sum = L => (L || []).map(x => x.amount).sort((a, b) => a - b).join();
const spend = async (r, n) => { await r.js(`${CLICK("#mtabs [data-m=add]")}document.querySelector("[data-k=p]")?.click();const a=document.querySelector('#fAmt');a.value='${n}';a.dispatchEvent(new Event('input',{bubbles:true}));${CLICK("#fSave")}`); await wait(60); };
const add = (r, k, text) => r.js(`const f=document.querySelector('[data-add=${k}]');f.querySelector('input').value=${q(text)};f.requestSubmit()`), tick = (r, k, i) => r.js(`document.querySelectorAll('.ck[data-k=${k}] input[data-id]')[${i}].click()`);
// 放在背景睡著了：收不到通知；醒來時手機會說「又看得到了」
const DEAF = "window.__catch=catchUp;window.catchUp=()=>{};Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))";
const WAKE = "window.catchUp=window.__catch;delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))";

const PARTS = {
  // 沒有帳號，資料只在這支手機：蓋掉就沒了
  async solo(ok, start) {
    const a = await start("t_solo", P1, { limit: 240000 }); await a.open(); await a.js("localStorage.clear()"); await a.open(); await a.enter(); const b = await a.twin(); await b.open(); await b.enter();
    await a.turn("money"); await b.turn("money"); await spend(a, 111); await until(b.b, "M.personal.length===1"); await spend(b, 222); await until(a.b, "M.personal.length===2"); await spend(a, 333);
    ok("兩份輪流記帳：每一筆都在", sum(await LS(a, "personal")) === "111,222,333", sum(await LS(a, "personal")));
    await b.click("#mtabs [data-m=mine]"); await spend(a, 444); ok("那邊記的，這邊不用重新整理就看得到", await until(b.b, "/¥444/.test(document.querySelector('#mView').textContent)", 3000));
    // 打字打到一半，那邊存了東西
    await b.js(`${CLICK("#mtabs [data-m=add]")}const a=document.querySelector('#fAmt'),n=document.querySelector('#fNote');a.value='555';n.value='打到一半';n.focus()`); await spend(a, 666); await until(b.b, "M.personal.length===5"); await wait(100);
    ok("正在打字：打到一半的不會不見", await b.js("return document.querySelector('#fAmt').value==='555'&&document.querySelector('#fNote').value==='打到一半'&&document.activeElement.id==='fNote'")); await b.click("#fSave"); await wait(100);
    ok("打完存起來：兩邊的都在", sum(await LS(a, "personal")) === "111,222,333,444,555,666", sum(await LS(a, "personal")));
    // 清單、預算
    await a.turn("prep"); await b.turn("prep"); await tick(a, "todo", 0); await until(b.b, "Object.keys(CHECKS).length===1"); await tick(b, "todo", 1); await until(a.b, "Object.keys(CHECKS).length===2"); await add(a, "todo", "第一份加的"); await until(b.b, "LISTS.todo.some(x=>x.text==='第一份加的')"); await add(b, "bag", "第二份加的"); await wait(150);
    const L = await LS(a, "lists"); ok("兩份輪流打勾、加清單：都在", Object.values(await LS(a, "checks")).filter(Boolean).length === 2 && L.todo.some(x => x.text === "第一份加的") && L.bag.some(x => x.text === "第二份加的"));
    ok("打的勾，那邊的畫面也跟著勾", await until(a.b, "document.querySelectorAll('.ck[data-k=todo] input:checked').length===2&&/第二份加的/.test(document.querySelector('.ck[data-k=bag]').textContent)", 3000));
    const del = await b.js(`const x=LISTS.bag.find(x=>x.text==='第二份加的').id;document.querySelector('[data-del="bag:'+x+'"]').click();return x`); await until(a.b, `!LISTS.bag.some(x=>x.id==='${del}')`); await tick(a, "todo", 2); await wait(100); ok("在一邊刪掉的，不會被另一邊帶回來", !(await LS(a, "lists")).bag.some(x => x.id === del));
    // 留念
    await a.day(1); await b.day(1); await a.js("Memo.set('1/13',{t:'第一份寫的'})"); ok("那邊寫的一句話，這邊的同一頁馬上看得到", await until(b.b, "/第一份寫的/.test(document.querySelector('#d0 .memo').textContent)", 3000)); await b.js("Memo.set('1/14',{t:'第二份寫的'})"); await wait(100);
    ok("兩份輪流寫留念：都在", Object.values(await LS(a, "memo")).map(m => m.t).join() === "第一份寫的,第二份寫的", await LS(a, "memo"));
    // 票券：那邊開著列表
    const ticket = (r, n) => r.js(`const f=document.querySelector('#tixForm');f.elements.name.value=${q(n)};f.requestSubmit()`); await b.tool("tix"); await b.js("document.querySelector('#tixForm').elements.memo.value='寫到一半'"); await a.tool("tix"); await ticket(a, "第一份的票");
    ok("開著票券列表：那邊存的會出現，寫到一半的還在", await until(b.b, "/第一份的票/.test(document.querySelector('#tixRows').textContent)&&document.querySelector('#tixForm').elements.memo.value==='寫到一半'", 3000)); await ticket(b, "第二份的票"); await wait(200);
    ok("兩份輪流存票券：都在", (await LS(a, "tix")).map(t => t.name).join() === "第一份的票,第二份的票", await LS(a, "tix")); await a.esc(); await b.esc();
    // 睡著的那份：中間的通知都沒收到，醒來先讀新的
    await b.turn("money"); await b.js(DEAF); await a.turn("money"); await spend(a, 777); await wait(200); const slept = await b.js("return M.personal.some(x=>x.amount===777)"); await b.js(WAKE); await spend(b, 888); await wait(100);
    ok("放在背景睡著了：醒來先跟上，再存也不會蓋掉", !slept && sum(await LS(a, "personal")) === "111,222,333,444,555,666,777,888", [slept, sum(await LS(a, "personal"))]);
    // 夜色是整個書架共用
    await a.js("store.set('look','night');setLook()"); ok("那邊換成夜色，這邊也跟著換", await until(b.b, "document.documentElement.classList.contains('dark')", 3000)); await a.js("store.set('look','day');setLook()");
    // 瀏覽器把資料清掉了，但這份還開著：手上的不要跟著丟掉，下次存的時候會整份寫回去
    await a.js("localStorage.clear()"); await wait(250); const kept = await b.js("return M.personal.length"); await spend(b, 999); ok("手機裡的被清掉了，還開著的那份會把帳寫回去", kept === 8 && sum(await LS(b, "personal")) === "111,222,333,444,555,666,777,888,999", [kept, sum(await LS(b, "personal"))]);
    // 住宿、航班放進手機
    await b.js("window.__old=1"); await a.turn("more"); await a.js(GIVE("#secretFile", JSON.stringify({ book: "2027-kansai", stays: [{ name: "測試旅館", addr: "大阪市", in: "2027-01-13", out: "2027-01-14" }], flights: [] }), "private.json"));
    ok("在一邊放進住宿：另一邊自己重新打開，也看得到", await until(b.b, "window.__ready&&!window.__old&&T.stays.length===1&&T.stays[0].name==='測試旅館'", 9000));
  },

  // 有帳號：分帳還沒上傳、登出、換人登入
  async team(ok, start) {
    const B = await backend(P2, B => { B.join("測試員", "1234"); B.join("阿凱", "9999"); B.seed(snapshot(join(HERE, "t_r"))); }), a = await start("t_r", P1, { fix: toBackend(P2), limit: 240000 });
    const set = o => Object.entries(o).map(([k, v]) => `localStorage.setItem('${ID}${k}',${q(q(v))})`).join(";"), idle = r => until(r.b, "!Acct.run&&!syncing&&!store.get('dirty',false)&&!M.pending.length", 8000), recs = () => B.recs().map(x => x.amount).sort((x, y) => x - y).join();
    const share = async (r, n) => { await r.js(`${CLICK("#mtabs [data-m=add]")}${CLICK("[data-k=s]")}const a=document.querySelector('#fAmt');a.value='${n}';a.dispatchEvent(new Event('input',{bubbles:true}));${CLICK("#fSave")}`); await wait(150); };
    const net = on => Promise.all([a, b].map(r => r.js(on ? "dispatchEvent(new Event('online'))" : "1")));
    await a.open(); await a.js("localStorage.clear();" + set({ me: "測試員", pin: "1234", key: KEY, guest: false })); await a.open(); await idle(a); await a.enter(); const b = await a.twin(); await b.open(); await b.enter(); await idle(b); await a.turn("money"); await b.turn("money");
    // 沒網路，兩份都記了分帳和個人帳
    B.dead = true; await share(a, 1000); await until(b.b, "M.pending.length===1"); await share(b, 2000); await until(a.b, "M.pending.length===2"); await spend(a, 30); await until(b.b, "M.personal.length===1"); await spend(b, 40); await until(a.b, "M.personal.length===2");
    ok("沒網路時兩份都記了分帳：都在待上傳裡", (await LS(a, "pending")).map(p => p.rec.amount).join() === "1000,2000" && sum(await LS(a, "personal")) === "30,40", [await LS(a, "pending"), sum(await LS(a, "personal"))]);
    B.dead = false; await net(true); await idle(a); await idle(b); await wait(1500); await idle(a); await idle(b);
    ok("有網路了，兩份一起傳：雲端每筆只有一次", recs() === "1000,2000" && sum(B.mine("測試員").personal) === "30,40", [recs(), sum(B.mine("測試員").personal)]);
    ok("傳完兩份都說沒有待上傳的，畫面一樣", await a.js("return !M.pending.length") && await b.js("return !M.pending.length&&M.cache.records.length===2") && !(await LS(a, "pending")).length);
    // 一份正在上傳，另一份又記一筆
    B.slow = 600; await share(a, 3000); await share(b, 4000); await wait(400); await share(a, 5000); B.slow = 60; await idle(a); await idle(b); await wait(300); ok("一份傳到一半，另一份又記：都傳上去，沒有重複", recs() === "1000,2000,3000,4000,5000" && !(await LS(a, "pending")).length, [recs(), await LS(a, "pending")]);
    { const n = B.log.length; await a.js("Acct.sync()"); await idle(a); await b.js("Acct.sync()"); await idle(b); await wait(1500); ok("兩份都安靜以後，不會一直互相存", B.log.slice(n).join() === "getMe,getMe", B.log.slice(n)); }
    // 改名、登出：另一份正在跟雲端同步
    await b.js("window.__old=1"); await a.js("window.prompt=()=>'小測'"); await a.click("#rename"); ok("在一邊改名：另一邊跟著換", await until(b.b, "window.__ready&&!window.__old&&M.me==='小測'&&Acct.logged()", 9000)); await idle(a); await idle(b);
    B.slow = 900; await b.js("window.__old=1;Acct.sync()"); await wait(150); B.slow = 60; await a.js("window.confirm=()=>true;window.__old=1"); await a.click("#logout"); const out = await until(b.b, "window.__ready&&!window.__old&&!M.me&&!Acct.pin", 12000); await until(a.b, "window.__ready&&!window.__old", 9000); await wait(1200);
    ok("在一邊登出：另一邊也登出，手機裡沒有留下帳", out && !await a.js(`return ['personal','checks','budget'].some(k=>localStorage['${ID}'+k]&&!/^(\\[\\]|\\{\\}|0)$/.test(localStorage['${ID}'+k]))`), await a.js(`return Object.keys(localStorage).filter(k=>k.startsWith('${ID}')).map(k=>k.slice(${ID.length})+'='+localStorage[k].slice(0,30))`));
    ok("雲端的都還在", sum(B.mine("小測").personal) === "30,40" && recs() === "1000,2000,3000,4000,5000", sum(B.mine("小測").personal));
    // 換人登入：另一邊一起換，前一個人的不會混進去
    await b.js("window.__old=1"); await a.js(`store.set('guest',true)`); await a.enter(); await a.turn("money"); await a.click("#mtabs [data-m=group]"); await a.js(`const f=document.querySelector('#mView .join');for(const [k,v] of [['.jName','阿凱'],['.jPin','9999'],['.jKey','${KEY}']])f.querySelector(k).value=v;f.requestSubmit()`);
    ok("換另一個人登入：另一邊也換成他", await until(b.b, "window.__ready&&!window.__old&&M.me==='阿凱'&&Acct.logged()", 9000)); await idle(a); await idle(b); ok("前一個人的帳沒有混進去", !(B.mine("阿凱")?.personal || []).length && await b.js("return !M.personal.length"));
  },

  // 手機空間滿了：每一種都要說沒有存進去，寫好的還留著
  async full(ok, start) {
    const r = await start("t_solo", P1); await r.open(); await r.js("localStorage.clear()"); await r.open(); await r.enter(); await r.turn("money"); await spend(r, 100);
    const FULL = "window.__set=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')}", FREE = "Storage.prototype.setItem=window.__set;document.querySelector('#toast').textContent=''", said = () => until(r.b, "/手機空間滿了，剛才的沒有存進去/.test(document.querySelector('#toast').textContent)", 2000), clear = () => r.js("document.querySelector('#toast').textContent=''");
    await r.js(FULL); await spend(r, 250); ok("記帳：說沒有存進去，金額還留在表單裡，帳上沒有這筆", await said() && await r.js("return document.querySelector('#fAmt').value==='250'&&M.personal.length===1")); await clear();
    await r.tool("tix"); await r.js("const f=document.querySelector('#tixForm');f.elements.name.value='存不進去的票';f.requestSubmit()"); ok("票券：說沒有存進去，寫好的還在，列表上沒有這張", await said() && await r.js("return document.querySelector('#tixForm').elements.name.value==='存不進去的票'&&!Tix.list.length&&!document.querySelector('#tixForm .busy')")); await clear(); await r.esc();
    await r.turn("prep"); await tick(r, "todo", 0); ok("打勾：說沒有存進去", await said()); await clear();
    await r.js("openCard()"); await r.js("const f=document.querySelector('#cardForm');f.elements.name.value='CHEN HAI';f.requestSubmit()"); ok("緊急卡：說沒有存進去，寫好的還在", await said() && await r.js("return document.querySelector('#cardForm')?.elements.name.value==='CHEN HAI'")); await clear(); await r.esc();
    await r.turn("more"); await r.js("window.__old=1"); await r.js(GIVE("#secretFile", JSON.stringify({ book: "2027-kansai", stays: [], flights: [] }), "private.json")); ok("住宿和航班：說沒有存進去，不會當作放好了", await said() && await r.js("return !!window.__old")); await clear();
    await r.js(GIVE("[data-restore]", JSON.stringify({ app: "travel-book", v: 1, book: "2027-kansai", keep: { personal: [{ id: "x1", date: "2027-01-13", amount: 500, currency: "JPY", category: "餐飲", createdAt: 1 }], tix: [], memo: {} } }), "b.json")); await until(r.b, "document.querySelector('[data-album=back]')"); await r.click("[data-album=back]");
    ok("放回備份：說停在一半，不會說放回去了", await until(r.b, "/放到一半停了|手機空間滿了/.test(document.querySelector('#toast').textContent)", 3000) && await r.js("return !!window.__old&&!document.querySelector('[data-album=back].busy')"));
    await r.js(FREE); await r.esc(); await r.turn("money"); await r.click("#fSave"); await wait(150); ok("有空間以後再按一次：就存進去了", sum(await LS(r, "personal")).split(",").includes("250"), sum(await LS(r, "personal")));
    // 瀏覽器不讓網站存東西（把 Cookie 全部關掉）
    await r.js("Storage.prototype.setItem=function(){throw new DOMException('blocked','SecurityError')}"); await spend(r, 70); ok("瀏覽器不讓網站存：說關掉就不見了", await until(r.b, "/不讓網站存東西/.test(document.querySelector('#toast').textContent)", 2000)); await r.js(FREE);
  }
};
await test({ solo: "同時開兩份：一個人的書", team: "同時開兩份：有帳號的書", full: "手機空間滿了" }[part], PARTS[part]);
