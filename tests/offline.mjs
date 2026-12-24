// 同步：兩台裝置、另一台還在用以前的網站、沒網路時記帳、行程多久重讀一次。後台是真的 Code.gs（gas.mjs 在電腦裡跑），不會連到正式的試算表
// 用法：node tests/run.mjs "offline.mjs two 5270" "offline.mjs mix 5282" "offline.mjs out 5273" "offline.mjs split 5276" "offline.mjs itin 5279"
import { readFileSync } from "node:fs"; import { join } from "node:path"; import { KEY, backend, snapshot, toBackend } from "./gas.mjs"; import { CLICK, HERE, TESTS, test, until, wait } from "./lib.mjs";
const [part = "two", PORT = 5270] = process.argv.slice(2), P1 = +PORT, P2 = P1 + 1, snap = snapshot(join(HERE, "t_r")), ME = "測試員", LOGIN = { me: ME, pin: "1234", key: KEY, guest: false };
const old = JSON.parse(readFileSync(join(TESTS, "old-lists.json"), "utf8")); // 2026-11 那份清單。雲端的資料是以前的網站存的：沒有 seen，也沒有記時間
const REC = (id, amount, note) => ({ id, amount, category: "餐飲", currency: "JPY", date: "2026-12-20", note, createdAt: 1 });
const B = await backend(P2, B => { B.join(ME, "1234"); B.join("阿凱", "9999"); B.seed(snap); }), fix = toBackend(P2), mine = () => B.mine(ME), ids = L => L.map(x => x.id);
const set = o => Object.entries(o).map(([k, v]) => `localStorage.setItem('2027-kansai_${k}',${JSON.stringify(JSON.stringify(v))})`).join(";"), settle = async (f, ms = 6000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await wait(120); } return false; };
const online = r => r.js("dispatchEvent(new Event('online'))"), idle = r => until(r.b, "!Acct.run&&!syncing&&!store.get('dirty',false)", 6000), add = (r, k, text) => r.js(`const f=document.querySelector('[data-add=${k}]');f.querySelector('input').value=${JSON.stringify(text)};f.requestSubmit()`);
const log = async (r, data = {}) => { await r.open(); await r.js("localStorage.clear();" + set({ ...LOGIN, ...data })); await r.open(); await idle(r); };
const spend = (r, n) => r.js(`${CLICK("#mtabs [data-m=add]")}${CLICK("[data-k=p]")}const a=document.querySelector('#fAmt');a.value='${n}';a.dispatchEvent(new Event('input',{bubbles:true}));${CLICK("#fSave")}`);
const amounts = L => L.map(x => x.amount).sort((a, b) => a - b).join();

const PARTS = {
  async two(ok, start) {
    // 雲端是以前的網站存的：自己加了一項、打了兩個勾、刪掉一項、記了一筆帳
    B.save(ME, "1234", { personal: [REC("c1", 500, "手機記的")], lists: { todo: [...old.todo.filter(x => x.id !== "student"), { id: "u1", text: "只在手機加的" }], shopping: old.shopping }, checks: { vjw: true, u1: true }, rate: .21, budget: 30000, group: "kyoto" });
    // 電腦：很久沒開，存的是舊的
    const [a, b] = await Promise.all([start("t_r", P1, { fix, limit: 100000 }), start("t_r", P2 + 1, { fix, limit: 100000 })]);
    await log(a, { lists: { todo: old.todo, shopping: old.shopping }, listAdds: ["taxrefund", "safetyapp", "sos", "icoca-2026-11", "keihan-2026-11"], checks: {}, budget: 0 }); let c = mine(), t = ids(c.lists.todo);
    ok("舊裝置打開後，雲端的打勾、預算、自己加的待辦都還在", c.checks.vjw && c.checks.u1 && c.budget === 30000 && t.includes("u1") && c.personal.length === 1, [c.checks, c.budget, t]);
    ok("這台也看得到手機加的項目、打勾、帳", await a.js("return LISTS.todo.some(x=>x.id==='u1')&&CHECKS.vjw===true&&M.personal.length===1&&M.budget===30000"));
    ok("新的待辦補進雲端，刪掉的沒有跑回來", ["haruka", "shugakuin"].every(k => t.filter(x => x === k).length === 1) && !t.includes("student") && c.lists.seen.includes("haruka") && c.checks["~"].bag.length === 12, t);
    // 兩台都開著，不重新整理：電腦加兩項、記一筆，手機打勾、記一筆。兩邊的都要留下
    await log(b); await a.enter(); await b.enter(); await a.turn("prep"); await b.turn("prep"); await add(a, "todo", "電腦加的一"); await add(a, "shopping", "電腦加的二"); await a.turn("money"); await spend(a, 777); await idle(a);
    await b.js("const c=document.querySelector('.ck[data-k=todo] input[data-id=hozu]');c.click()"); await b.turn("money"); await spend(b, 888); await idle(b); c = mine();
    ok("手機一直開著：在手機上打勾、記帳，不會蓋掉電腦剛加的", c.lists.todo.some(x => x.text === "電腦加的一") && c.lists.shopping.some(x => x.text === "電腦加的二") && c.checks.hozu === true && amounts(c.personal) === "500,777,888", [c.checks, amounts(c.personal)]);
    ok("手機同步完也看得到電腦加的", await b.js("return LISTS.todo.some(x=>x.text==='電腦加的一')&&M.personal.length===3&&/電腦加的一/.test(document.querySelector('#prep').textContent)"));
    // 刪掉的不會從另一台跑回來
    await b.js(`${CLICK("#mtabs [data-m=mine]")}document.querySelector('[data-delp]').click()`); const gone = await b.js("return 1665-500-0+500-M.personal.reduce((a,r)=>a+r.amount,0)+500"); await b.js(CLICK('[data-del="todo:haruka"]')); await idle(b); await a.js("Acct.sync()"); await wait(100); await idle(a); c = mine();
    ok("在手機刪掉的帳和待辦：電腦上也不見了，沒有再傳回去", c.personal.length === 2 && !ids(c.lists.todo).includes("haruka") && await a.js("return M.personal.length===2&&!LISTS.todo.some(x=>x.id==='haruka')"), [amounts(c.personal), gone]);
    await a.open(); await idle(a); ok("刪掉新待辦，重開不會再補一次", !ids(mine().lists.todo).includes("haruka") && !await a.js("return LISTS.todo.some(x=>x.id==='haruka')"));
    // 刪掉、已經傳上去了，再按復原
    await b.turn("prep"); await b.js(CLICK('[data-del="todo:ninja"]')); await idle(b); const off = !ids(mine().lists.todo).includes("ninja"); await a.js("Acct.sync()"); await wait(100); await idle(a); await b.js(CLICK("#toast button")); await wait(50); await idle(b); await a.js("Acct.sync()"); await wait(100); await idle(a);
    ok("刪掉已經傳上去了再按「復原」：兩台都回來", off && ids(mine().lists.todo).includes("ninja") && await a.js("return LISTS.todo.some(x=>x.id==='ninja')"));
    // 沒事的時候不要一直傳
    const n = B.log.length; await a.js("Acct.sync()"); await wait(100); await idle(a); ok("沒有改東西：只看一下，不會再存一次", B.log.slice(n).join() === "getMe", B.log.slice(n));
    // 三台裝置亂數操作：在網頁裡用真的 Acct.merge 跑。每樣東西最後都要是「最晚改的那次」的樣子
    const f = await a.js(`let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/65536)%n},cp=x=>JSON.parse(JSON.stringify(x)),stock=T.todo.map(x=>x.id);const bad=[];let rounds=0;
      const keep=[LISTS,CHECKS,M.personal,M.rate,M.budget,group,Acct.at,Acct.was,Date.now].map(x=>typeof x==='function'?x:cp(x)),real=Date.now;let clock=real();Date.now=()=>clock;const setAll=(L,C,p,r,g,at)=>{for(const k in LKEYS)LISTS[k]=L[k];LISTS.seen=L.seen;CHECKS=C;M.personal=p;M.rate=r;M.budget=g;Acct.at=at;Acct.was=Acct.snapshot()};
      const realSet=store.set,realTimer=setTimeout;store._applying=true;const get=()=>Acct.snapshot(),put=d=>setAll(d.lists,d.checks,d.personal,d.rate,d.budget,d.at);
      for(let round=0;round<300;round++){
        rounds++;setAll(newLists(),{},[],PL.rate,0,{});const zero=get();let cloud=null;const dev=[cp(zero),cp(zero),cp(zero)],want={};let uid=0;
        const sync=i=>{put(cp(dev[i]));if(cloud){const m=Acct.merge(get(),Acct.unpack(cp(cloud)));put(m);addNewItems();Acct.was=Acct.snapshot()}cloud=cp(Acct.pack(get()));dev[i]=cp(get())};
        sync(0);sync(1);sync(2);
        for(let s=0;s<14;s++){const i=rnd(3);if(rnd(4)===0){sync(i);continue}clock+=1000;put(cp(dev[i]));const all=[...LISTS.todo],p=rnd(6);
          if(p===0){const id='u'+round+'-'+(uid++);LISTS.todo=[...LISTS.todo,{id,text:id}];want['x'+id]=true}
          else if(p===1&&all.length){const id=all[rnd(all.length)].id;LISTS.todo=LISTS.todo.filter(x=>x.id!==id);want['x'+id]=false}
          else if(p===2&&all.length){const id=all[rnd(all.length)].id;CHECKS={...CHECKS,[id]:!CHECKS[id]};want['c'+id]=CHECKS[id]}
          else if(p===3){const id='p'+round+'-'+(uid++);M.personal=[...M.personal,{id,amount:1}];want['x'+id]=true}
          else if(p===4&&M.personal.length){const id=M.personal[rnd(M.personal.length)].id;M.personal=M.personal.filter(x=>x.id!==id);want['x'+id]=false}
          else if(p===5){M.budget=100+rnd(900);want.budget=M.budget}
          const e=Acct.logged;Acct.logged=()=>false;Acct.dirty();Acct.logged=e;dev[i]=cp(get())}
        for(let k=0;k<2;k++)for(let i=0;i<3;i++)sync(i);
        const T3=dev.map(d=>Acct.text(d));if(T3[0]!==T3[1]||T3[1]!==T3[2])bad.push([round,'三台不一樣']);
        const have=new Set([...cloud.lists.todo,...cloud.personal].map(x=>x.id)),sorted=[...have].length===cloud.lists.todo.length+cloud.personal.length;if(!sorted)bad.push([round,'重複']);
        for(const k in want){const id=k.slice(1);if(k==='budget'?cloud.budget!==want[k]:k[0]==='x'?have.has(id)!==want[k]:!!cloud.checks[id]!==want[k])bad.push([round,k,want[k]])}
        if(bad.length>5)break}
      Date.now=real;store._applying=false;put({lists:keep[0],checks:keep[1],personal:keep[2],rate:keep[3],budget:keep[4],at:keep[6]});Acct.at=keep[6];Acct.was=Acct.snapshot();for(const [k,v] of Object.entries({at:Acct.at,dirty:false}))store.set(k,v);return {rounds,bad:bad.slice(0,5)}`);
    ok("三台裝置亂數操作 300 回合：最後都一樣，每樣都是最晚改的那次", f.rounds === 300 && !f.bad.length, f);
  },

  // 以前的網站照它的寫法模仿：打開時整份拿下來（帳跟手機裡的合在一起），改了就整份蓋回去，不記時間，也沒有行李那張
  async mix(ok, start) {
    const cp = x => JSON.parse(JSON.stringify(x)); let L = { personal: [], lists: { todo: [...old.todo, { id: "u1", text: "以前加的" }], shopping: old.shopping, seen: undefined }, checks: { vjw: true }, rate: .21, budget: 30000, group: "kyoto" };
    const load = () => { const c = cp(mine()), have = new Set(ids(c.personal)); L = { ...c, personal: [...c.personal, ...L.personal.filter(x => !have.has(x.id))], lists: { todo: c.lists.todo, shopping: c.lists.shopping || [], seen: c.lists.seen } }; };
    const save = f => { f(L); B.save(ME, "1234", cp({ ...L, savedAt: Date.now() })); }, again = async r => { await r.js("Acct.sync()"); await wait(100); await idle(r); }, phone = r => r.js("return {帳:M.personal.map(x=>x.amount).sort((a,b)=>a-b).join(),勾:Object.keys(CHECKS).filter(k=>CHECKS[k]).sort().join(),待辦:LISTS.todo.map(x=>x.id),行李:LISTS.bag.length,預算:M.budget}");
    save(L => { L.personal = [REC("c1", 500, "在舊網站記的")]; }); const [a, b] = await Promise.all([start("t_r", P1, { fix, limit: 100000 }), start("t_r", P2 + 1, { fix, limit: 100000 })]); await log(a); await a.enter(); await a.turn("prep");
    await a.js("document.querySelector('.ck[data-k=todo] input[data-id=hozu]').click()"); await a.js("document.querySelector('[data-l=bag]').click();document.querySelector('.ck[data-k=bag] [data-del]').click()"); await a.turn("money"); await spend(a, 777); await idle(a); let p = await phone(a);
    ok("第一次打開：舊網站存的都看得到", p.帳 === "500,777" && p.勾 === "hozu,vjw" && p.待辦.includes("u1") && p.預算 === 30000 && p.行李 === 11, p);
    // 舊網站打開，改了每一種東西
    load(); await wait(20); save(L => { delete L.checks.hozu; L.checks.ninja = true; L.lists.todo = L.lists.todo.filter(x => x.id !== "u1").concat({ id: "u2", text: "在舊網站加的" }); L.personal = [...L.personal.filter(x => x.id !== "c1"), REC("c2", 300, "舊網站後來記的")]; L.budget = 40000; });
    await again(a); p = await phone(a); ok("在舊網站刪掉、取消打勾、改預算：手機上也跟著變，不會又跑回來", p.帳 === "300,777" && p.勾 === "ninja,vjw" && !p.待辦.includes("u1") && p.待辦.includes("u2") && p.預算 === 40000, p);
    ok("舊網站沒有的行李清單，不會因此不見", p.行李 === 11, p.行李); await log(b); const q = await phone(b); ok("這時候換一支新手機登入，看到的一樣", JSON.stringify(q) === JSON.stringify(p), q);
    // 舊網站開著沒重新整理，手機先改，舊網站再整份蓋回去
    load(); await a.turn("money"); await spend(a, 888); await a.js(`${CLICK("#mtabs [data-m=mine]")}document.querySelector('[data-delp="'+M.personal.find(x=>x.amount===777).id+'"]').click()`); await a.turn("prep"); await a.js("document.querySelector('[data-l=todo]').click();document.querySelector('.ck[data-k=todo] input[data-id=hozu]').click()"); await idle(a);
    save(L => { L.lists.todo = [...L.lists.todo, { id: "u3", text: "蓋回去那次加的" }]; }); const lost = amounts(mine().personal) === "300,777" && !mine().checks.hozu; await again(a); p = await phone(a); let c = mine();
    ok("舊網站蓋掉手機剛改的：下次打開會補回去，舊網站改的也留著", lost && p.帳 === "300,888" && p.勾 === "hozu,ninja,vjw" && p.待辦.includes("u3") && amounts(c.personal) === "300,888" && c.checks.hozu && ids(c.lists.todo).includes("u3"), [lost, p, amounts(c.personal)]);
    // 舊網站的手機裡還留著刪掉的那筆，打開時會自己加回去
    load(); save(L => { L.checks.haruka = true; }); const back = amounts(mine().personal) === "300,777,888"; await again(a); p = await phone(a); ok("在手機刪掉的帳，不會被舊網站帶回來", back && p.帳 === "300,888" && /haruka/.test(p.勾) && amounts(mine().personal) === "300,888", [back, p, amounts(mine().personal)]);
    { const n = B.log.length; await again(a); await again(b); await again(a); ok("兩邊都安靜以後，不會一直互相存", !B.log.slice(n + 2).includes("saveMe"), B.log.slice(n)); }
    // 兩支新的、一支舊的，亂數操作。沒有人刪的一定在，刪掉的不會回來；只有一邊改過的，是最後改的樣子
    // 例外（mess）：舊網站拿到新的記號以前，同一樣東西改了又改回去。看不出來它改過，寧可留著也不要弄丟
    const f = await a.js(`let seed=11;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/65536)%n},cp=x=>JSON.parse(JSON.stringify(x));const bad=[];let rounds=0,clock=Date.now();const real=Date.now,realSet=store.set,keep=cp(Acct.snapshot());Date.now=()=>clock;store._applying=true;
      const put=d=>{for(const k in LKEYS)LISTS[k]=d.lists[k];LISTS.seen=d.lists.seen;CHECKS=d.checks;M.personal=d.personal;M.rate=d.rate;M.budget=d.budget;Acct.at=d.at;Acct.was=Acct.snapshot()},get=()=>Acct.snapshot(),pick=l=>l[rnd(l.length)];
      for(let round=0;round<300;round++){rounds++;put({lists:newLists(),checks:{},personal:[],rate:PL.rate,budget:0,at:{}});const zero=cp(get());let cloud=null,uid=0,O={personal:[]},mark=0;const mine=new Set(),mess=new Set();const dev=[cp(zero),cp(zero)],here={},who={},last={},note=(k,v,i)=>{(who[k]=who[k]||new Set()).add(i<2?'新':'舊');last[k]=v;touch(k,i)},touch=(k,i)=>{if(i===2){if(mine.has(k))mess.add(k);mine.add(k)}};
        const sync=i=>{clock+=10;put(cp(dev[i]));let c=null;if(cloud){c=Acct.unpack(cp(cloud));put(Acct.merge(get(),c));addNewItems();Acct.was=get()}const n=get();if(!c||!c.ours||Acct.text(n)!==Acct.text(c))cloud=cp(Acct.pack(n));dev[i]=cp(n)};
        const load=()=>{const c=cp(cloud);if(c.checks['~'].t!==mark){mark=c.checks['~'].t;mine.clear()}const h=new Set(c.personal.map(x=>x.id));O={...c,personal:[...c.personal,...O.personal.filter(x=>!h.has(x.id))],lists:{todo:c.lists.todo,shopping:c.lists.shopping,seen:c.lists.seen}}};
        const act=(d,i)=>{const p=rnd(6),t=d.lists.todo;if(p===0){const id='u'+(uid++);d.lists.todo=[...t,{id,text:id}];here[id]=true;touch(id,i)}else if(p===1&&t.length){const id=pick(t).id;d.lists.todo=t.filter(x=>x.id!==id);here[id]=false;touch(id,i)}else if(p===2&&t.length){const id=pick(t).id;if(d.checks[id])delete d.checks[id];else d.checks[id]=true;note('c'+id,!!d.checks[id],i)}else if(p===3){const id='p'+(uid++);d.personal=[...d.personal,{id,amount:1}];here[id]=true;touch(id,i)}else if(p===4&&d.personal.length){const id=pick(d.personal).id;d.personal=d.personal.filter(x=>x.id!==id);here[id]=false;touch(id,i)}else if(p===5){d.budget=100+rnd(900);note('budget',d.budget,i)}};
        sync(0);sync(1);sync(0);load();
        for(let s=0;s<16;s++){clock+=1000;const i=rnd(3);if(i<2){if(rnd(3)===0){sync(i);continue}put(cp(dev[i]));const d=cp(get());act(d,i);LISTS.todo=d.lists.todo;CHECKS=d.checks;M.personal=d.personal;M.budget=d.budget;const e=Acct.logged;Acct.logged=()=>false;Acct.dirty();Acct.logged=e;dev[i]=cp(get())}else{if(rnd(2))load();act(O,2);clock+=5;cloud=cp({...O,savedAt:clock})}}
        for(let k=0;k<3;k++)for(let i=0;i<2;i++)sync(i);
        if(Acct.text(dev[0])!==Acct.text(dev[1]))bad.push([round,'兩支不一樣']);const all=[...dev[0].lists.todo,...dev[0].personal].map(x=>x.id),have=new Set(all);if(have.size!==all.length)bad.push([round,'重複']);
        for(const id in here)if(have.has(id)!==here[id]&&(here[id]||!mess.has(id)))bad.push([round,id,here[id]?'不見了':'又回來了']);for(const k in last)if(who[k].size===1&&!mess.has(k)){const v=k==='budget'?dev[0].budget:!!dev[0].checks[k.slice(1)];if(v!==last[k]&&(k==='budget'||here[k.slice(1)]!==false))bad.push([round,k,v,last[k],[...who[k]].join()])}if(bad.length>5)break}
      Date.now=real;store._applying=false;put(keep);for(const [k,v] of Object.entries({at:Acct.at,dirty:false}))store.set(k,v);return {rounds,bad:bad.slice(0,6)}`);
    ok("兩支新的、一支舊的，亂數操作 300 回合：沒有人刪的一定在，刪掉的不會回來", f.rounds === 300 && !f.bad.length, f);
  },

  async out(ok, start) {
    const r = await start("t_r", P1, { fix, limit: 100000 }), again = async () => { await until(r.b, "window.__ready&&!window.__old", 8000); await wait(200); }, bye = async () => { await r.js("window.__old=1;window.confirm=()=>true"); await r.turn("money"); await r.click("#logout"); };
    // 剛改完就登出：以前會把空的資料傳上去，雲端的帳就不見了
    B.save(ME, "1234", { personal: [REC("c1", 500, "以前記的")], lists: { todo: [{ id: "u1", text: "自己加的" }], shopping: [], bag: [], seen: [] }, checks: { u1: true }, rate: .21, budget: 30000, group: "kyoto" });
    for (const [i, ms] of [0, 500, 1050].entries()) { await log(r); await r.enter(); await r.turn("money"); await spend(r, 100 + i); await wait(ms); await bye(); await again(); await wait(1500); }
    let c = mine(); ok("剛記完帳就登出（馬上、半秒、一秒）：雲端的帳都在，剛記的也有", amounts(c.personal) === "100,101,102,500" && c.lists.todo.some(x => x.id === "u1") && c.budget === 30000, [amounts(c.personal), c.budget]);
    ok("登出後這支手機上沒有留下帳和清單", await r.js("return !M.me&&!Acct.pin&&!M.personal.length&&!localStorage['2027-kansai_personal']&&!LISTS.todo.some(x=>x.id==='u1')"));
    // 清掉手機的資料以後，排好的自動上傳也要取消：不然會把空的傳上去
    await log(r); { const n = B.log.length; await r.js("CHECKS.vjw=!CHECKS.vjw;store.set('checks',CHECKS);Acct.clearLocal()"); await wait(1700); ok("清掉手機的資料以後，不會再把空的傳上去", !B.log.slice(n).includes("saveMe") && amounts(mine().personal) === "100,101,102,500", B.log.slice(n)); }
    // 沒網路就登出
    await log(r); await r.enter(); await r.turn("money"); B.dead = true; await spend(r, 200); await wait(1500); await bye(); await wait(700);
    ok("沒網路、還有沒傳的：不登出，說清楚", /沒傳上去/.test(await r.toast()) && await r.js("return M.me==='測試員'&&M.personal.some(x=>x.amount===200)&&!!window.__old"), await r.toast());
    B.dead = false; await bye(); await again(); ok("有網路以後再登出：那筆也在雲端", amounts(mine().personal) === "100,101,102,200,500", amounts(mine().personal));
    // 都傳好了，沒網路也可以登出
    await log(r); await r.enter(); await r.turn("money"); B.dead = true; await bye(); await again(); B.dead = false; ok("都傳好了：沒網路也能登出", await r.js("return !M.me&&here==='cover'"));
    // 訪客先用了一陣子，再登入舊帳號
    await r.js("localStorage.clear();" + set({ guest: true })); await r.open(); await r.enter(); await r.turn("prep"); await add(r, "todo", "訪客時加的"); await r.js("document.querySelector('.ck[data-k=todo] input[data-id=vjw]').click()"); await r.turn("money"); await spend(r, 300); await r.click("#mtabs [data-m=group]");
    await r.js(`const f=document.querySelector('#mView .join');for(const [k,v] of [['.jName','${ME}'],['.jPin','1234'],['.jKey','${KEY}']])f.querySelector(k).value=v;f.requestSubmit()`); await until(r.b, "Acct.logged()"); await wait(300); await idle(r); c = mine();
    ok("訪客時記的帳、加的待辦、打的勾，登入後放進帳號；帳號原本的也都在", amounts(c.personal) === "100,101,102,200,300,500" && c.lists.todo.some(x => x.text === "訪客時加的") && c.lists.todo.some(x => x.id === "u1") && c.checks.vjw && c.checks.u1 && c.budget === 30000, [amounts(c.personal), ids(c.lists.todo), c.checks]);
    // 別台改了名字：這支手機要重新登入，還沒傳的放得進去
    B.dead = true; await spend(r, 400); await wait(1400); B.dead = false; B.post({ action: "rename", from: ME, to: "新名字", pin: "1234" }); await online(r); await until(r.b, "!Acct.pin", 4000); await wait(200);
    await r.click("#mtabs [data-m=group]"); await r.js(`window.confirm=t=>{window.__ask=t;return true};const f=document.querySelector('#mView .join');for(const [k,v] of [['.jName','新名字'],['.jPin','1234']])f.querySelector(k).value=v;f.requestSubmit()`); await until(r.b, "Acct.logged()"); await wait(300); await idle(r);
    ok("在別台改了名字：重新登入，還沒傳的那筆也放進去", /還沒傳上去/.test(await r.js("return window.__ask||''")) && amounts(B.mine("新名字").personal) === "100,101,102,200,300,400,500", amounts(B.mine("新名字").personal));
    // 登入失效以後換別人登入：前一個人的不會混進去
    await r.js("Acct.pin='';store.set('pin','');renderMoney()"); await r.click("#mtabs [data-m=group]"); await r.js(`const f=document.querySelector('#mView .join');for(const [k,v] of [['.jName','阿凱'],['.jPin','9999']])f.querySelector(k).value=v;f.requestSubmit()`); await until(r.b, "Acct.logged()"); await wait(300); await idle(r);
    ok("登入失效後換別人登入：前一個人的帳沒有混進去", !B.mine("阿凱").personal.length && !B.mine("阿凱").budget && B.mine("新名字").personal.length === 7, B.mine("阿凱").personal);
  },

  async split(ok, start) {
    const r = await start("t_r", P1, { fix, limit: 100000 }), pend = () => r.js("return JSON.parse(localStorage.getItem('2027-kansai_pending')||'[]').map(p=>p.rec?p.rec.amount:p.id)"), recs = () => B.recs().map(x => x.amount).sort().join();
    const share = async n => { await r.js(`${CLICK("#mtabs [data-m=add]")}${CLICK("[data-k=s]")}const a=document.querySelector('#fAmt');a.value='${n}';a.dispatchEvent(new Event('input',{bubbles:true}));${CLICK("#fSave")}`); await wait(300); };
    await log(r); await r.enter(); await r.turn("money"); B.dead = true; for (const n of [1111, 2222, 3333]) await share(n); ok("沒網路時三筆都先留在手機", (await pend()).join() === "1111,2222,3333", await pend());
    await r.click("#mtabs [data-m=group]"); const s = await r.read("#mView"); ok("帳上看得到，也寫著還沒上傳", (s.match(/待上傳/g) || []).length >= 3 && /離線中，3 筆待上傳/.test(s), s.slice(0, 60));
    // 恢復網路：第二筆傳到一半斷線
    let k = 0; B.dead = false; B.cut = x => x === "add" && ++k === 2 ? "before" : null; await online(r); await wait(900); ok("傳到一半又斷：沒傳成功的還留在手機", (await pend()).join() === "2222,3333" && recs() === "1111", [await pend(), recs()]);
    // 傳成功了，但是回應沒有收到
    k = 0; B.cut = x => x === "add" && ++k === 1 ? "after" : null; await online(r); await wait(900); const mid = [await pend(), recs()]; B.cut = null; await online(r); await settle(async () => !(await pend()).length); ok("存進去了但沒收到回應：再傳一次也不會變兩筆", mid[0].length === 2 && mid[1] === "1111,2222" && recs() === "1111,2222,3333", [mid, recs()]);
    // 沒網路時刪掉一筆、又把還沒傳的那筆刪掉
    await r.js("window.confirm=()=>true"); await until(r.b, "!syncing"); await r.click("#mtabs [data-m=group]"); B.dead = true; await share(4444); await r.click("#mtabs [data-m=group]"); const del = async n => { const id = await r.js(`return sharedView().records.find(x=>x.amount===${n}).id`); await r.js(CLICK(`[data-dels="${id}"]`)); await wait(250); }; await del(4444); await del(2222);
    const v = await r.js("return sharedView().records.map(x=>x.amount).join()"); B.dead = false; await online(r); await settle(async () => !(await pend()).length); ok("沒網路時刪掉的：馬上不見，有網路以後雲端也刪掉；還沒傳的那筆不會傳", !/2222|4444/.test(v) && recs() === "1111,3333", [v, recs()]);
    // 上傳到一半又記一筆
    B.slow = 700; await share(555); await share(666); await settle(async () => !(await pend()).length, 9000); B.slow = 60; ok("上傳到一半又記一筆：兩筆都在", recs() === "1111,3333,555,666", recs());
    ok("記帳人是登入的人；分帳加起來等於總額", B.recs().every(x => x.createdBy === ME && Object.values(x.split).reduce((a, n) => a + n, 0) === x.amount));
    // 只有記帳的人看得到刪除
    B.post({ action: "add", name: "阿凱", pin: "9999", rec: { id: "k1", date: "2027-01-13", payer: "阿凱", amount: 900, currency: "JPY", category: "餐飲", split: { [ME]: 450, 阿凱: 450 }, createdAt: 2 } }); await r.click("#mtabs [data-m=group]"); await r.click("#gSync"); await until(r.b, "M.cache.records.length===5"); await wait(150);
    ok("別人記的看得到，但不能刪；說已同步", await r.js("return /阿凱 付/.test(document.querySelector('#mView').textContent)&&!document.querySelector('[data-dels=k1]')") && /已同步/.test(await r.toast()), await r.toast());
  },

  async itin(ok, start) {
    const patch = [{ id: "test-1", dates: ["1/14"], rows: [["1/14", "09:00", "景點", "", "改過的第一站", "", "", "", false, "", ""], ["1/14", "11:00", "吃", "", "改過的午餐", "", "", "", true, "", ""]] }];
    const [r, p] = await Promise.all([start("t_r", P1, { fix, limit: 100000 }), start("t_r", P2 + 1, { fix: toBackend(P2, s => s.replace("window.TRIP = {", `window.TRIP = { ITIN_PATCHES: ${JSON.stringify(patch)},`)), limit: 100000 })]);
    const gets = () => B.log.filter(x => x.startsWith("GET")).length, days = n => r.read(`#d${n - 1} .dview`); await log(r); await r.enter(); await wait(900);
    let n = gets(); await r.open(); await wait(1500); ok("十分鐘內再打開：不重讀行程", gets() === n, [n, gets()]);
    const l1 = B.log.length; for (let i = 0; i < 4; i++) { await online(r); await wait(250); } ok("網路斷斷續續、沒有待上傳的：不會一直重新同步", B.log.length === l1, B.log.slice(l1));
    const again = async () => { await r.day(1); await r.js(CLICK("#d0 [data-reload]")); await until(r.b, "!itinBusy"); await wait(150); return r.toast(); };
    n = gets(); const t1 = await again(); ok("按「再讀一次」：真的去讀，也說沒有變", gets() === n + 1 && /行程沒有變/.test(t1), [gets() - n, t1]);
    const S = B.sheets["行程"], row = S.rows.findIndex(x => x[0] === "1/13" && x[2] === "景點") + 1, was = S.at(row, 5); S.put(row, 5, "測試改過的地點"); const t2 = await again(); ok("試算表改了，按一下就換成新的行程", /換成最新的了/.test(t2) && (await days(1)).includes("測試改過的地點"), t2);
    await r.turn("home"); B.sheets["每日"].put(2, 3, "改過的標題"); await again(); await r.turn("home"); ok("標題改了，目錄也跟著改", /改過的標題/.test(await r.text("#toc .slip:nth-child(1)")), await r.text("#toc .slip:nth-child(1)")); S.put(row, 5, was);
    B.dead = true; const t3 = await again(); B.dead = false; ok("連不上時說先看手機裡存的，行程還在", /連不上試算表/.test(t3) && await r.js("return document.querySelectorAll('#d0 .it').length") > 4, t3);
    await r.js("localStorage.setItem('2027-kansai_itinAt',String(Date.now()-11*6e4))"); n = gets(); await r.open(); await wait(1500); ok("超過十分鐘再打開：會自動重讀", gets() === n + 1, gets() - n);
    // 試算表整個空了：不會把手機裡的行程清掉
    const keep = S.rows; S.rows = [keep[0]]; const l2 = B.log.length; const t4 = await again(); await wait(500); ok("試算表的行程被清空：手機裡的還在，登入的人會自動寫回去", (await r.js("return document.querySelectorAll('#d0 .it').length")) > 4 && B.log.slice(l2).includes("seedItin"), [t4, B.log.slice(l2)]); S.rows = keep;
    // trip.js 寫好的行程修改：訪客不寫，登入的人寫一次，舊的先備份
    const old14 = S.rows.filter(x => x[0] === "1/14").length; await p.open(); await p.js("localStorage.clear();" + set({ guest: true })); await p.open(); await wait(900); ok("行程修改：訪客打開不會去改試算表", !B.log.includes("patchItin"));
    await log(p); await until(p.b, "/改過的第一站/.test(dayItems(T.days[1]).map(x=>x.text).join())", 6000); const now = S.rows.filter(x => x[0] === "1/14"), bk = B.sheets["行程備份"]; await p.enter(); await p.day(2);
    ok("行程修改：登入的人打開就寫進試算表，手機也換成新的", now.length === 2 && now[0][4] === "改過的第一站" && now[1][8] === true && /改過的午餐/.test(await p.read("#d1 .dview")), now);
    ok("行程修改：被換掉的舊行程有備份", bk && bk.rows.length === old14 + 1 && bk.rows[1][1] === "test-1", bk && bk.rows.length); await p.js("localStorage.removeItem('2027-kansai_patchesDone');localStorage.removeItem('2027-kansai_itinAt')"); await p.open(); await wait(1500);
    ok("行程修改：別台再打開不會重複寫", S.rows.filter(x => x[0] === "1/14").length === 2 && bk.rows.length === old14 + 1); ok("別天的行程沒有動到", S.rows.filter(x => x[0] === "1/13").length === snap.items.filter(x => x.date === "1/13").length && S.rows.filter(x => x[0] && x[0] !== "日期").length === snap.items.length - old14 + 2);
  }
};
await test({ two: "同步：兩台裝置", mix: "同步：另一台還在用以前的網站", out: "同步：登出、換人", split: "同步：沒網路時分帳", itin: "同步：試算表的行程" }[part], async (ok, start) => { await PARTS[part](ok, start); ok("密碼沒有出現在網址裡", !B.log.some(x => /key=|pin=|test-key/.test(x))); B.close(); });
