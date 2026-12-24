// 功能：封面和接著看、路線圖、票券、夜色和清單和省電。四組可以同時跑
// 用法：node tests/run.mjs "features.mjs cover 5182" "features.mjs map 5184" "features.mjs tix 5186" "features.mjs rest 5188"
import { DEMO, test, until, wait } from "./lib.mjs";
const [part = "cover", PORT = 5182] = process.argv.slice(2), P = "2027-kansai_";
const ready = async (start, iso) => { const r = await start("t_demo", +PORT, { limit: 110000 }); await r.clock(iso); await r.open(); await r.js(DEMO()); await r.open(); return r; };
const enter = async r => { if ((await r.see()).here === "cover") await r.enter(); };

const PARTS = {
  // 隔多久回來、從哪裡打開，會看到哪一頁
  async cover(ok, start) {
    const r = await ready(start, "2026-12-23T12:00:00+09:00"), at = async (iso, hash = "") => { await r.clock(iso); await r.open(hash); return r.see(); }, day = n => r.js(`return T.days[${n}].date`);
    let s = await r.see(); ok("第一次打開有封面", s.here === "cover" && s.on === "cover", s); await r.enter(); await r.day(3); await r.js("scrollTo(0,300)"); await wait(100);
    s = await at("2026-12-23T12:20:00+09:00"); ok("20 分鐘內回來：不放封面，接著看 1/15，捲到一樣的地方", s.here === "d2" && (await day(2)) === "1/15" && Math.abs(s.y - 300) < 4, s);
    s = await at("2026-12-23T13:05:00+09:00"); ok("45 分鐘後回來：從封面開始，但不重播上色", s.here === "cover" && /calm/.test(s.cls), s); await r.enter(); s = await r.see(); ok("從封面翻開是目錄", s.here === "home", s);
    s = await at("2026-12-24T09:00:00+09:00"); ok("隔天：封面照常上色", s.here === "cover" && !/calm/.test(s.cls), s);
    // 有些瀏覽器關掉分頁時，只會收到 pagehide
    await r.enter(); await r.day(5); ok("直接關掉分頁：也會記下看到哪一頁", await r.js(`localStorage.removeItem('${P}last');dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage.getItem('${P}last')||'{}').id==='d4'`)); await r.turn("home");
    // 停在封面或書架上離開的，下次還是從封面開始
    await r.turn("shelf"); s = await at("2026-12-24T09:03:00+09:00"); ok("在書架上離開：三分鐘後打開是封面", s.here === "cover", s);
    // 分享的連結
    await r.enter(); s = await at("2026-12-24T09:05:00+09:00", "#d=1/19"); ok("點朋友分享的連結：直接到那一天", s.here === "d6" && (await day(6)) === "1/19", s);
    s = await at("2026-12-24T11:00:00+09:00", "#d=1/14"); const j = await r.read("#jumpTo"); await r.enter(); const s2 = await r.see(); ok("隔比較久才點：先看到封面，寫著是哪一天，翻開就是那一天", s.here === "cover" && /1\/14/.test(j) && s2.here === "d1", [s, j, s2]);
    s = await at("2026-12-24T14:00:00+09:00", "#d=9/99"); await r.enter(); ok("亂寫的連結：當作沒寫，照常從封面進目錄", s.here === "cover" && (await r.see()).here === "home", s);
    // 書開著的時候點到分享的連結
    await r.js("location.hash='#d=1/18'"); await wait(500); await r.js("Turn.finish()"); s = await r.see(); ok("書開著的時候點連結：翻到那一天，網址不留尾巴", s.here === "d5" && !(await r.js("return location.hash")), s);
    // 旅行中
    s = await at("2027-01-17T08:00:00+09:00"); ok("旅行中當天第一次：有封面", s.here === "cover", s); await r.enter(); s = await r.see(); ok("旅行中翻開是目錄，寫著今天是第幾天", s.here === "home" && /第五天/.test((await r.text("#home .lead")).replace(/\s/g, "")), s); await r.tab("money");
    s = await at("2027-01-17T08:10:00+09:00"); ok("旅行中 10 分鐘內回來：接著記帳", s.here === "money", s); s = await at("2027-01-17T19:30:00+09:00"); ok("旅行中同一天晚上：不再放封面，直接到目錄", s.here === "home", s);
    s = await at("2027-01-18T01:30:00+09:00"); ok("凌晨一點半還算同一天", s.here !== "cover", s); s = await at("2027-01-18T07:30:00+09:00"); ok("隔天早上：封面再放一次", s.here === "cover", s);
    await r.enter(); await r.tab("days"); s = await r.see(); ok("按「行程」就是今天（1/18）", s.here === "d5", s); await r.day(2); await r.tab("days"); ok("翻到別天以後再按「行程」：回到今天", (await r.see()).here === "d5");
    // 還沒登入的人
    await r.js("localStorage.clear()"); s = await at("2026-12-23T12:00:00+09:00"); await r.click("#enter"); await wait(300); ok("還沒登入：按翻開會先看到登入", (await r.see()).gate); s = await at("2026-12-23T12:01:00+09:00"); ok("還沒登入的人每次都從封面開始", s.here === "cover", s);
    // 登出以後
    await r.js(DEMO()); await r.open(); await enter(r); await r.tab("money"); await r.js("window.confirm=()=>true;window.__old=1"); await r.click("#logout"); await until(r.b, "!window.__old&&window.__ready"); s = await r.see(); ok("登出以後回到封面", s.here === "cover", s);
  },

  // 每一組、每一天的路線圖都打開量：名牌有沒有互相蓋住、超出去
  async map(ok, start) {
    const r = await ready(start); await r.enter(); let maps = 0, stops = 0; const bad = [], open = async n => { await r.day(n); await r.click(".page.on .dh-t [data-map]"); await wait(250); };
    for (const g of ["kyoto", "osk15", "osk16", "all"]) {
      const list = await r.js(`setGroup('${g}');const out=[],X=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
        for(let i=0;i<9;i++){turnTo('d'+i);Turn.finish();const btn=document.querySelector('#d'+i+' .dh-t [data-map]'),o={d:TRIP.days[i].date,btn:!!btn,bad:[],n:0,maps:0};out.push(o);if(!btn)continue;btn.click();await new Promise(r=>setTimeout(r,60));
          for(const m of document.querySelectorAll('#sheet .gmap')){o.maps++;const f=m.querySelector('.fr').getBoundingClientRect(),k=f.width/346,A=[...m.querySelectorAll(':scope>a')].map(a=>({t:a.getAttribute('aria-label'),h:a.getAttribute('href'),tag:a.querySelector('.tag')?.getBoundingClientRect(),dot:(a.querySelector('.dot,.bed,.arr')).getBoundingClientRect()}));o.n+=m.querySelectorAll('.dot').length;
            const rv=[...m.querySelectorAll('.rt,.ht')].map(e=>({t:e.textContent,q:e.getBoundingClientRect()})),fix=[...m.querySelectorAll('.nn,.sc')].map(e=>e.getBoundingClientRect());
            for(const a of A){if(!/^https:\\/\\/www\\.google\\.com\\/maps/.test(a.h))o.bad.push('連結 '+a.t);for(const q of [a.tag,a.dot])if(q&&(q.left<f.left-1||q.right>f.right+1||q.top<f.top-1||q.bottom>f.bottom+1))o.bad.push('超出框 '+a.t);
              for(const c of A)if(c!==a){if(a.tag&&c.tag&&A.indexOf(c)>A.indexOf(a)&&X(a.tag,c.tag)>30*k*k)o.bad.push('名牌疊到 '+a.t+'×'+c.t+' '+Math.round(X(a.tag,c.tag)));if(a.tag&&X(a.tag,c.dot)>60*k*k)o.bad.push('名牌蓋到點 '+a.t+'→'+c.t+' '+Math.round(X(a.tag,c.dot)))}
              for(const q of rv)if(a.tag&&X(a.tag,q.q)>40*k*k)o.bad.push('蓋到河名 '+a.t+'→'+q.t+' '+Math.round(X(a.tag,q.q)));for(const q of fix)if(a.tag&&X(a.tag,q)>40*k*k)o.bad.push('蓋到比例尺 '+a.t)}
            for(let x=0;x<rv.length;x++)for(let y=x+1;y<rv.length;y++)if(X(rv[x].q,rv[y].q)>20*k*k)o.bad.push('河名疊到 '+rv[x].t+'×'+rv[y].t)}
          document.querySelector('#sheet .xx').click()}
        return out`);
      for (const o of list) { maps += o.maps; stops += o.n; if (o.bad.length) bad.push([g, o.d, ...o.bad]); if (o.btn === (o.d === "1/21" || /^osk/.test(g) && ["1/13", "1/14", "1/15"].includes(o.d))) bad.push([g, o.d, o.btn ? "多出路線圖按鈕" : "沒有路線圖按鈕"]); }
    }
    ok(`路線圖：四組九天共 ${maps} 張、${stops} 個點，名牌沒有互相蓋住、都在框裡`, maps > 25 && !bad.length, bad.slice(0, 14));
    // 前一天、後一天
    await r.js("setGroup('kyoto')"); await open(5); const h = () => r.text("#sheet .hd p"), a = await h(); await r.click(".mnav [data-map]:last-child"); const c = await h(); await r.click(".mnav [data-map]:first-child"); await r.click(".mnav [data-map]:first-child"); const e = await h(); ok("路線圖可以直接翻前一天、後一天", /^1\/17/.test(a) && /^1\/18/.test(c) && /^1\/16/.test(e), [a, c, e]);
    ok("翻的時候焦點還在視窗裡", await r.js("return document.querySelector('#modal').contains(document.activeElement)")); await r.esc();
    await r.js("setGroup('all')"); await open(3); ok("看「全部」：只標地點，說明要選一組", /選一組就會連出順序/.test(await r.text("#sheet")) && !(await r.js("return !!document.querySelector('.gmap .way')"))); await r.esc();
    // 旅行當天：現在這一站是紅的，連結是導航
    await r.js(`localStorage.setItem('${P}group','"kyoto"')`); await r.clock("2027-01-17T09:50:00+09:00"); await r.open(); await enter(r); await r.tool("map"); const now = await r.js("const a=document.querySelector('.gmap a.now');return a&&{t:a.getAttribute('aria-label'),h:a.getAttribute('href'),head:document.querySelector('#sheet .hd p').textContent}"); ok("旅行當天從附錄打開就是今天，現在這一站有標出來，點了是導航", !!now && /1\/17/.test(now.head) && /伏見稻荷/.test(now.t) && /dir/.test(now.h), now);
  },

  async tix(ok, start) {
    const r = await ready(start), b = r.b, list = () => r.js("return [...document.querySelectorAll('#sheet [data-tix]')].map(e=>e.textContent)"), count = n => until(b, `document.querySelectorAll('#sheet [data-tix]').length===${n}`, 6000), seen = () => until(b, "(i=>i&&i.complete&&i.naturalWidth>0)(document.querySelector('.tixv img'))", 5000);
    const add = (name, date, memo, w, h) => r.js(`const f=document.querySelector('#tixForm');f.elements.name.value=${JSON.stringify(name)};f.elements.date.value=${JSON.stringify(date)};f.elements.memo.value=${JSON.stringify(memo)};${w ? `const c=document.createElement('canvas');c.width=${w};c.height=${h};const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,${w},${h});g.fillStyle='#000';for(let i=0;i<20;i++)for(let j=0;j<20;j++)if((i*7+j*3)%5<2)g.fillRect(i*${w / 20 | 0},j*${w / 20 | 0},${w / 20 | 0},${w / 20 | 0});const blob=await new Promise(r=>c.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'a.png',{type:'image/png'}));f.elements.file.files=dt.files;f.elements.file.dispatchEvent(new Event('change',{bubbles:true}));window.__lab=document.querySelector('#tixName2').textContent;` : ""}f.requestSubmit()`);
    const keys = "return await new Promise((r,n)=>{const q=indexedDB.open('tix-2027-kansai');q.onsuccess=()=>{const g=q.result.transaction('img').objectStore('img').getAllKeys();g.onsuccess=()=>{r(g.result.length);q.result.close()}};q.onerror=n})";
    await r.enter(); await r.tool("tix"); ok("沒有票券時有說明", /還沒有存/.test(await r.text("#sheet"))); await r.js("document.querySelector('#tixForm').requestSubmit()"); ok("沒寫名稱會提醒", (await r.toast()) === "先寫這是什麼票");
    await add("京阪一日券 <b>x</b>", "1/17", "放在 <i>スルッと</i>", 3000, 4000); await count(1); ok("選好圖，按鈕會說選好了", (await r.js("return window.__lab")) === "選好了，換一張"); ok("名稱和備註的符號不會變成網頁碼", await r.js("return !document.querySelector('#sheet [data-tix] b,#sheet [data-tix] i')&&/<b>x<\\/b>/.test(document.querySelector('#sheet [data-tix]').textContent)"));
    await add("保津川遊船", "1/16", "編號 88"); await count(2); await add("旅平險", "", ""); await count(3); const L = await list(); ok("沒有圖也可以只存編號；三張都在", L.length === 3 && ["旅平險", "保津川遊船", "京阪一日券"].every(x => L.some(y => y.includes(x))), L.map(x => x.slice(0, 22)));
    await r.click("#sheet .xx"); await r.turn("more"); ok("附錄寫著存了幾張，目錄也是", /存了 3 張/.test(await r.text("#more [data-tool=tix]")) && /票券.?3.?張/.test((await r.text("#home [data-turn=more]")).replace(/\s/g, "")) || /3/.test(await r.js("turnTo('home');Turn.finish();return document.querySelector('#toc [data-turn=more]').textContent")));
    await r.day(5); ok("1/17 那天寫著 1 張", /票券 1/.test(await r.text("#d4 .dh-t"))); await r.click("#d4 [data-tixday]"); await wait(200); const order = await r.js("return [...document.querySelectorAll('#sheet [data-tix] .tn')].map(e=>e.textContent)"); ok("從 1/17 點進去，那天的排最前面，日期也先選好", /京阪/.test(order[0]) && (await r.js("return document.querySelector('#tixForm').elements.date.value")) === "1/17", order);
    await r.click("#sheet [data-tix]"); ok("打開看得到圖", await seen()); const sz = await r.js("const i=document.querySelector('.tixv img'),r=i.getBoundingClientRect();return {n:[i.naturalWidth,i.naturalHeight],w:Math.round(r.width),bg:getComputedStyle(document.querySelector('#sheet')).backgroundColor,over:document.documentElement.scrollWidth>innerWidth}"), light = c => Math.min(...c.match(/\d+/g).map(Number)) > 180;
    ok("大圖縮到 1800 以內，視窗是淺色底，沒有超出畫面", Math.max(...sz.n) === 1800 && light(sz.bg) && !sz.over, sz); await r.js("document.documentElement.classList.add('dark')"); await wait(80); const dk = await r.js("return getComputedStyle(document.querySelector('#sheet')).backgroundColor"); ok("夜色時票券也還是淺色底（給人掃 QR 碼）", light(dk), dk); await r.js("document.documentElement.classList.remove('dark')");
    await r.click("[data-tixdel]"); await wait(150); ok("刪掉後列表少一張，有「復原」", (await list()).length === 2 && /刪掉了.*復原/.test(await r.toast()), await r.toast()); await r.click("#toast button"); await wait(150); ok("按「復原」就回來", (await list()).length === 3); await r.click("#sheet [data-tix]"); ok("復原以後圖還在", await seen() && (await r.js(keys)) === 1);
    await r.open(); await enter(r); await r.tool("tix"); ok("重新打開網站，票券都在", (await list()).length === 3); await r.js("[...document.querySelectorAll('#sheet [data-tix]')].find(e=>/京阪/.test(e.textContent)).click()"); ok("重新打開後圖也在", await seen());
    await r.click("[data-tixdel]"); await wait(9600); ok("超過可以復原的時間，圖真的刪掉，不佔空間", (await r.js(keys)) === 0);
  },

  async rest(ok, start) {
    const r = await ready(start, "2026-12-23T12:00:00+09:00"), b = r.b; await r.enter();
    // 夜色
    const bg = () => r.js("return getComputedStyle(document.body).backgroundColor+' '+document.querySelector('meta[name=theme-color]').content"), dark = () => r.js("return document.documentElement.classList.contains('dark')"), media = v => r.S("Emulation.setEmulatedMedia", { features: v ? [{ name: "prefers-color-scheme", value: v }] : [] });
    await r.turn("more"); const day = await bg(); ok("一開始是紙色", !(await dark()) && (await r.text("#look .on")) === "紙色", day); await r.click("[data-look=night]"); const nt = await bg(); ok("選夜色：馬上變深，手機上方的顏色也跟著", await dark() && nt !== day, nt);
    await r.S("Page.addScriptToEvaluateOnNewDocument", { source: "const f=()=>document.body?window.__f=document.documentElement.className||'沒有':requestAnimationFrame(f);requestAnimationFrame(f)" }); await r.open(); await until(b, "window.__f"); ok("重新打開還是夜色，而且第一個畫面就是深的", await dark() && /dark/.test(await r.js("return window.__f||''")), await r.js("return window.__f"));
    await r.js("localStorage.setItem('book_look','\"auto\"')"); await media("dark"); await r.open(); ok("跟著手機：手機是深色就用夜色", await dark()); await media("light"); await wait(150); ok("手機換成淺色，馬上跟著變", !(await dark())); await r.js("localStorage.setItem('book_look','\"day\"')"); await media();
    // 清單：分頁、復原
    await r.open(); await enter(r); await r.tab("prep"); const shown = () => r.js("return [...document.querySelectorAll('#prep .ck')].filter(e=>e.offsetHeight).map(e=>e.dataset.k).join()"), rows = () => r.js("return document.querySelectorAll('.ck[data-k=bag] .ckrow').length"), s0 = await shown(); await r.click("#ltabs [data-l=bag]"); const s1 = await shown(); ok("手機上一次看一張清單，按「行李」就換", s0 === "todo" && s1 === "bag", [s0, s1]); ok("行李清單有 12 項", (await rows()) === 12, await rows());
    await r.click(".ck[data-k=bag] .ckrow:nth-of-type(3) input"); ok("打勾後分頁上的數字跟著變", /行李1\/12/.test(await r.text("#ltabs"))); const third = await r.js("return document.querySelectorAll('.ck[data-k=bag] .ckrow')[2].textContent"); await r.click(".ck[data-k=bag] .ckrow:nth-of-type(3) .x"); await wait(80); ok("刪掉一項，有「復原」", (await rows()) === 11 && /刪掉了.*復原/.test(await r.toast()), await r.toast());
    await r.click("#toast button"); await wait(80); ok("復原後回到原來的位置，勾也還在", await r.js(`const r=document.querySelectorAll('.ck[data-k=bag] .ckrow');return r.length===12&&r[2].textContent===${JSON.stringify(third)}&&r[2].querySelector('input').checked`));
    await r.turn("home"); ok("目錄上「準備」的數字也跟著變", /完成.?1.?\//.test((await r.text("#toc [data-turn=prep]")).replace(/\s/g, "")), await r.text("#toc [data-turn=prep]")); await r.turn("prep"); await r.size(1280, 900); await wait(150); ok("電腦上三張清單排在一起，沒有分頁", (await shown()) === "todo,shopping,bag" && await r.js("return !document.querySelector('#ltabs').offsetHeight")); await r.size(390, 844, 2);
    // 個人帳：刪掉可以復原
    await r.tab("money"); await r.click("#mtabs [data-m=mine]"); await wait(80); const ids = () => r.js(`return JSON.parse(localStorage.getItem('${P}personal')).map(r=>r.id).join()`), c0 = await ids(); await r.click("[data-delp]"); await wait(80); const c1 = await ids(), t1 = await r.toast(); await r.click("#toast button"); await wait(80); ok("個人帳刪掉可以復原，順序也一樣", c1 !== c0 && /刪掉了這筆.*復原/.test(t1) && (await ids()) === c0, [c0, c1, t1]);
    // 飛行過程只播一次
    await r.tab("flights"); await r.js("window.__n=0;const q=window.requestAnimationFrame;window.requestAnimationFrame=f=>{window.__n++;return q(f)}"); const n = () => r.js("return window.__n"); await r.click("#flightList .bp-go"); await wait(7600); const a1 = [await n(), await r.js("return document.querySelector('#fagain').hidden")]; await wait(700); const a2 = await n(); ok("飛行過程播一次就停，出現「再看一次」", a1[0] > 30 && a2 === a1[0] && a1[1] === false, [a1, a2]);
    await r.click("#fagain"); await wait(500); const a3 = await n(); ok("按「再看一次」會再飛", a3 > a2 + 5); await r.esc(); await wait(200); const a4 = await n(); await wait(400); ok("關掉視窗就不再動", (await n()) === a4);
    // 停著不動的時候，沒有東西在跑
    const still = [], STILL = "const n=window.__n;await new Promise(r=>setTimeout(r,400));return {raf:window.__n-n,an:document.getAnimations().filter(a=>a.playState==='running').map(a=>a.animationName||a.transitionProperty||'?')}"; for (const id of await r.js("return ORDER")) { await r.turn(id); await wait(300); await until(r.b, "!document.getAnimations().some(a=>a.playState==='running')", 5000); const x = await r.js(STILL); if (x.raf || x.an.length) still.push([id, x]); } ok("每一頁停著不動時，沒有動畫、沒有在重畫（連封面、書架共 16 頁）", !still.length, still);
  },

  // 旅行當天：走過的收起來、跨過一分鐘、放在口袋裡過了一天
  async today(ok, start) {
    const r = await ready(start, "2027-01-17T13:20:00+09:00"); await enter(r); await r.tab("days"); await wait(200); const vis = () => r.js("return [...document.querySelectorAll('.page.on .dview .it')].filter(e=>e.offsetHeight).length"), v0 = await vis(), pb = await r.text(".page.on [data-past]"); ok("翻到今天（1/17）", (await r.see()).here === "d4"); await r.click(".page.on [data-past]"); const v1 = await vis(); await r.click(".page.on [data-past]"); ok("走過的行程先收起來，按一下攤開，再按收回去", /前面走過的 \d+ 個/.test(pb) && v1 > v0 && (await vis()) === v0, [pb, v0, v1]);
    ok("附錄八個工具", (await r.js("turnTo('more');Turn.finish();return document.querySelectorAll('#tools .tool').length")) === 8); await r.turn("home"); const h = await r.read("#hNext"); ok("目錄有下一站、還有多久、導航、回住宿、票券、緊急求助", /下一站/.test(h) && /還有/.test(h) && /導航過去/.test(h) && /回住宿/.test(h) && /票券/.test(h) && /緊急求助/.test(h), h); ok("今天那一張短冊有標出來", (await r.js("return [...document.querySelectorAll('#toc .slip')].findIndex(e=>e.classList.contains('now'))")) === 4);
    // 分鐘跳過去：倒數會變
    const left = () => r.text("#hNext .nx-k span"), l0 = await left(); await r.js("const D=Date;const n=D.now.bind(D);D.now=()=>n()+6e4*3;tick()"); const l1 = await left(); ok("過了三分鐘：還有多久跟著變", l0 !== l1, [l0, l1]);
    // 放在口袋裡過了一天，再拿出來：翻到新的今天
    await r.turn("d4"); await r.js("const D=Date;const n=D.now.bind(D);D.now=()=>n()+864e5;Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); await wait(300); ok("隔天才拿出來：自己翻到新的今天（1/18）", (await r.see()).here === "d5", await r.see());
    // 記帳的日期：旅行中照當地的，手機沒有自己換時區也一樣；出發前、回來以後照手機的
    const got = []; for (const [iso, tz] of [["2027-01-12T23:30:00+08:00", "Asia/Taipei"], ["2027-01-17T00:10:00+09:00", "Asia/Taipei"], ["2027-01-17T00:10:00+09:00", "Asia/Tokyo"], ["2027-01-22T00:30:00+08:00", "Asia/Taipei"]]) { await r.S("Emulation.setTimezoneOverride", { timezoneId: tz }); await r.clock(iso); await r.open(); await r.turn("money"); await r.js("M.tab='add';renderMoney()"); got.push(await r.js("return document.querySelector('#fDate').value")); }
    ok("記帳的日期：旅行中照當地的，手機沒換時區也一樣", got.join() === "2027-01-12,2027-01-17,2027-01-17,2027-01-22", got);
  }
};
await test({ map: "路線圖", cover: "封面和接著看", tix: "票券", rest: "夜色、清單、飛行過程、省電", today: "旅行當天" }[part], PARTS[part]);
