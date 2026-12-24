// 看得清楚嗎、排得下嗎、標題字型有沒有缺字。一次跑四組
// 用法：node tests/run.mjs "look.mjs fit 5198" "look.mjs contrast 5199" "look.mjs contrast 5197 night" "look.mjs font 5201"，再 "look.mjs trip 5199" "look.mjs trip 5197 night"
import { CLICK, DEMO, ESC, GIVE, LOW, NEAR, STRAY, TAB, TURN, WIDE, test, tour, until, wait } from "./lib.mjs";
const [part = "fit", PORT = 5198, night] = process.argv.slice(2), P = "2027-kansai_", q = JSON.stringify;
// 一張假照片（橫的或直的）
const PHOTO = (w, h) => `const c=document.createElement('canvas');c.width=${w};c.height=${h};const g=c.getContext('2d');g.fillStyle='#7d93a3';g.fillRect(0,0,${w},${h});g.fillStyle='#39505f';g.fillRect(0,${h * .6 | 0},${w},${h});const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'))`;
const ready = async (start, iso) => {
  const r = await start("t_demo", +PORT, { limit: 110000 }); await r.S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await r.clock(iso); await r.open(); await r.js(DEMO() + (night ? "localStorage.setItem('book_look','\"night\"');" : "")); await r.open(); return r;
};
// 對比夠不夠、有沒有超出畫面。畫面可能還在淡入，多看幾次
const seer = (ok, r) => async (n, js, code = LOW) => { if (js) await r.js(js); let c; for (let i = 0; i < 8; i++) { await wait(180); c = await r.js(code); if (!Object.keys(c.out).length) break; } const w = await r.js(WIDE); ok(`${n}（${c.cnt} 段文字）`, c.cnt > 3 && !Object.keys(c.out).length && !w.length, Object.keys(c.out).length || w.length ? [c.out, w] : undefined); };
const PARTS = {
  // 每一種螢幕：每一頁、九天 × 四種組別、十種標題都不能超出畫面、不能太擠；直書標題不能壓到畫、不能比畫長、不能被切掉
  async fit(ok, start) {
    const r = await ready(start); await r.enter();
    // 斷行的規則：_ 是不能斷的空格，| 是可以斷的地方
    const CUT = { "GK055 → 桃園 T1 17:15": "GK055_→ |桃園_T1 17:15", "Spa World 世界大溫泉（新今宮）": "Spa_World 世界大溫泉|（新今宮）", "JR 新快速 → 大阪": "JR_新快速_→ |大阪", "EN HOTEL 退房": "EN_HOTEL 退房", "約 7 分": "約_7_分" };
    const cut = await r.js(`return ${q(Object.keys(CUT))}.map(t=>brk(t).replace(/<\\/?span[^>]*>/g,'').replace(/\\u00a0/g,'_').replace(/<wbr>/g,'|'))`);
    ok("外文名字不會被拆成兩行，時間不會黏著站名", String(cut) === String(Object.values(CUT)), cut);
    const TITLE = `const r=[],pg=document.querySelector('.page.on'),p=pg.querySelector('.lead .plate button'),h=pg.querySelector('.lead-t');if(p&&h){const a=p.getBoundingClientRect(),H=h.getBoundingClientRect(),cut=getComputedStyle(h).overflow!=='visible',wr=pg.querySelector('.leaf>.wrap').getBoundingClientRect(),W=wr.left>a.right?wr.left+parseFloat(getComputedStyle(pg.querySelector('.leaf>.wrap')).paddingLeft)-18:document.documentElement.clientWidth;for(const s of h.querySelectorAll('.tate>span')){const q=s.getBoundingClientRect(),t=s.textContent;if(q.left<a.right-1&&q.top<a.bottom)r.push('壓到畫 '+t+' '+Math.round(q.left-a.right));if(q.bottom>a.bottom+2)r.push('比畫長 '+t+' '+Math.round(q.bottom-a.bottom));if(q.right>W+1)r.push('超出右邊 '+t+' '+Math.round(q.right-W));if(cut&&(q.bottom>H.bottom+1||q.left<H.left-1))r.push('被切掉 '+t)}}return r.slice(0,3)`;
    const SLIPS = "const r=[];for(const s of document.querySelectorAll('.page.on .slip')){const a=s.getBoundingClientRect(),t=s.querySelector('.s-t'),q=t.getBoundingClientRect();if(q.left<a.left-1||q.right>a.right+1||q.bottom>a.bottom+1)r.push('短冊放不下 '+t.textContent+' '+Math.round(q.width)+'/'+Math.round(a.width))}return r.slice(0,3)";
    const FN = `window.__bad=()=>[...(()=>{${WIDE}})(),...(()=>{${TITLE}})(),...(()=>{${SLIPS}})(),...(()=>{${NEAR}})().slice(0,3)]`, W0 = "const W=ms=>new Promise(r=>setTimeout(r,ms));";
    const TXT = ["抵達", "清水寺", "伏見稻荷大社", "嵯峨野小火車＋保津川遊船", "清水日出 → 稻荷 → 競馬場 → 宇治", "天橋立・伊根舟屋・美山茅草屋一日遊", "USJ 環球影城", "京都市區散步、買伴手禮、整理行李", "奈良公園餵鹿＋東大寺大佛殿＋春日大社＋奈良町", "回國 14:55 起飛"];
    await r.js(FN);
    for (const [w, h] of [[320, 568], [344, 882], [360, 740], [375, 812], [390, 844], [412, 915], [430, 932], [568, 320], [667, 375], [844, 390], [932, 430], [820, 1180], [1024, 768], [1180, 820], [1440, 900], [1920, 1080]]) {
      await r.size(w, h); await wait(200); const bad = [];
      for (const [n, js] of [["home", TURN("home")], ["flights", TURN("flights")], ["prep", TURN("prep")], ["記一筆", TURN("money") + CLICK("#mtabs [data-m=add]")], ["我的帳", CLICK("#mtabs [data-m=mine]")], ["團體分帳", CLICK("#mtabs [data-m=group]")], ["附錄", TURN("more")]]) { await r.js(js); let x; for (let i = 0; i < 8; i++) { await wait(60); x = await r.js("return __bad()"); if (!x.length) break; } if (x.length) bad.push([n, x]); }
      bad.push(...await r.js(`${W0}const out=[],real=T.days.map(d=>[d.title,d.alt]);
        for(const g of ['kyoto','osk15','osk16','all']){setGroup(g);for(let i=0;i<9;i++){turnTo('d'+i);Turn.finish();await W(14);const x=__bad();if(x.length)out.push([g+' 第'+(i+1)+'天',x])}turnTo('home');Turn.finish();await W(14);const x=__bad();if(x.length)out.push([g+' 目錄',x])}
        setGroup('kyoto');const L=${q(TXT)};for(let k=0;k<L.length;k++){T.days[k%9].title=L[k];T.days[k%9].alt=null;redraw();turnTo('d'+k%9);Turn.finish();await W(14);const x=__bad();if(x.length)out.push(['改成「'+L[k]+'」',x]);turnTo('home');Turn.finish();await W(14);const y=__bad();if(y.length)out.push(['目錄：「'+L[k]+'」',y])}
        T.days.forEach((d,i)=>{d.title=real[i][0];d.alt=real[i][1]});redraw();return out`));
      ok(`${w}×${h}：每一頁、九天四組、十種標題都排得下`, !bad.length, bad.length ? bad.slice(0, 6) : undefined);
    }
    // 很長的暱稱（自己和同伴都是）、上百萬的金額（去韓國、越南很常見）
    const LONG = ["一二三四五六七八九十".repeat(3), "Bartholomew Montgomery Jr."];
    for (const [n, me, pal, rest] of [["三十個字的暱稱、超支", ...LONG, 30000], ["英文全名、預算很多", LONG[1], LONG[0], 9999999]]) {
      const big = `D.budget=${rest};D.personal.push({id:'p9',date:'2027-01-17',amount:1234567,currency:'JPY',category:'購物',note:'${"一二三四五六七八九十".repeat(4)}',createdAt:9});D.demo.records.push({id:'r9',date:'2027-01-17',amount:2345678,currency:'JPY',category:'住宿',note:'Osaka Marriott Miyako Hotel three nights with breakfast',payer:'小海',split:{小海:1172839,阿凱:1172839},createdBy:'小海',createdAt:9});`;
      await r.js(DEMO().replace("for(const k in D)", () => big + "for(const k in D)").replace("JSON.stringify(D[k])", () => `JSON.stringify(D[k]).replaceAll('小海',${q(me)}).replaceAll('阿凱',${q(pal)})`)); await r.open(); await r.enter(); await r.js(FN); const bad = [];
      for (const [w, h] of [[320, 568], [360, 740], [375, 812], [430, 932], [667, 375], [768, 1024], [1000, 700], [1280, 800]]) { await r.size(w, h); await wait(150); for (const [at, js] of [["目錄", TURN("home")], ["航班", TURN("flights")], ["記一筆", TURN("money") + CLICK("#mtabs [data-m=add]")], ["分帳", CLICK("[data-k=s]")], ["自訂", CLICK("[data-md=cu]")], ["我的帳", CLICK("#mtabs [data-m=mine]")], ["團體分帳", CLICK("#mtabs [data-m=group]")]]) { await r.js(js); await wait(60); const x = await r.js("return __bad()"); if (x.length) bad.push([`${w} ${at}`, x]); } }
      ok(`${n}、上百萬的金額：八種螢幕都不會擠在一起`, !bad.length, bad.slice(0, 5));
    }
  },

  // 每一段文字跟背後顏色的對比；設定「減少動態」的人，畫面上沒有藏起來的字、沒有在動的東西
  async contrast(ok, start) {
    const r = await ready(start); await r.enter();
    const see = seer(ok, r);
    const STILL = "const P=document.querySelector('.page.on'),hid=[...P.querySelectorAll('*')].filter(e=>{if(!e.textContent.trim()||e.children.length||!e.getClientRects().length)return false;for(let x=e;x&&x!==document.body;x=x.parentElement)if(+getComputedStyle(x).opacity<.2)return true;return false}).map(e=>e.className+' '+e.textContent.trim().slice(0,20));const run=document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getComputedTiming().duration>50).map(a=>a.animationName||a.transitionProperty);const im=[...P.querySelectorAll('.plate img.c')].filter(i=>i.offsetWidth).filter(i=>+getComputedStyle(i).opacity<.85).length;return [...hid.slice(0,4),...new Set(run),...(im?['畫沒有顯示完整']:[])]";
    const bad = []; for (const id of await r.js("return LEAVES")) { await r.turn(id); await until(r.b, "[...document.querySelectorAll('.page.on .plate')].every(p=>p.classList.contains('lit'))", 4000); await wait(150); const x = await r.js(STILL); if (x.length) bad.push([id, x]); } ok("減少動態：每一頁沒有藏起來的字、沒有在動的東西、畫是完整的", !bad.length, bad.slice(0, 3));
    const [b0, t0] = await tour(r); ok(`出發前：每一頁、每個工具都看得清楚（${t0.join(" ")}）`, !b0.length, b0.slice(0, 4));
    await see("分帳表單", TAB("money") + CLICK("#mtabs [data-m=add]") + CLICK("[data-k=s]")); await see("自訂金額", CLICK("[data-md=cu]")); await see("我的帳", CLICK("#mtabs [data-m=mine]")); await see("團體分帳", CLICK("#mtabs [data-m=group]")); await see("登入以後的航班頁", TAB("flights"));
    await see("飛行過程", CLICK("#flightList .bp-go")); await see("看整張畫", ESC + TURN("d1") + CLICK("#d1 [data-print]")); await see("分享、票券按鈕都在的那天，1/18", ESC + TURN("d5"));
    // 留念：空的、寫字的視窗、橫的和直的照片、看大張
    await see("寫一句話", ESC + CLICK("#d5 [data-memo=words]")); await r.js("const f=document.querySelector('#memoForm');f.elements.t.value='鹿比人多，仙貝三秒就沒了';f.requestSubmit()");
    for (const [n, w, h] of [["橫的照片", 900, 600], ["直的照片", 600, 900]]) { await r.js(GIVE(n[0] === "橫" ? "#d5 [data-memofile]" : "#sheet [data-memofile]", "", "a.jpg", "image/jpeg", PHOTO(w, h))); await until(r.b, `(m=>m&&m.w/m.h${w > h ? ">" : "<"}1)(Memo.of('1/18'))&&!Memo.busy`, 9000); await wait(200); await r.js("document.querySelector('#d5 .memo').scrollIntoView()"); await see("留念，" + n); await r.js(CLICK("#d5 [data-memo=view]")); await wait(250); if (n[0] === "直") await see("看大張照片"); }
    await see("提示：刪掉以後的「復原」", CLICK("#sheet [data-memo=drop]")); await see("目錄有自己的小照片", TURN("home"));
    // 書架、登入
    await see("書架", TURN("shelf") + "document.querySelector('#toast').classList.remove('show')");
    await r.js(`localStorage.removeItem('${P}me');localStorage.setItem('${P}guest','false')`); await r.open(); await r.click("#enter"); await wait(500); await see("登入畫面", "", LOW.replace("#cover,", ".cv-t,.cv-n,.cv-go,"));
  },

  // 旅行當天、回來以後、還沒到的那一組
  async trip(ok, start) {
    for (const [n, iso] of [["旅行當天", "2027-01-17T13:05:00+09:00"], ["回來以後", "2027-01-30T10:00:00+09:00"]]) {
      const r = await ready(start, iso), see = seer(ok, r); if ((await r.see()).here === "cover") await r.enter(); const [b1] = await tour(r, { tools: false }); ok(`${n}：每一頁都看得清楚`, !b1.length, b1.slice(0, 4)); if (n !== "旅行當天") continue;
      await see("旅行當天的路線圖", TURN("d4") + CLICK("#d4 .dh-t [data-map]")); await see("攤開走過的行程", ESC + CLICK("#d4 [data-past]"));
      for (const g of ["osk15", "osk16", "all"]) { await r.js(`setGroup('${g}')`); const [b2] = await tour(r, { tools: false }); ok(`換成「${await r.js("return groupInfo()?groupInfo().name:'全部'")}」：每一頁都看得清楚`, !b2.length, b2.slice(0, 4)); if (g === "osk16") { await r.turn("home"); await r.js("document.querySelector('#toc').scrollIntoView()"); await wait(300); await r.shot(`look-off-${night || "day"}.jpg`); await r.turn("d3"); await wait(300); await r.shot(`look-off2-${night || "day"}.jpg`); } }
      await r.end();
    }
  },

  // 標題字型只下載列出來的字：各種日期、各種畫面，網站自己寫的字和這本書的字，一個都不能少
  async font(ok, start) {
    const r = await ready(start), miss = new Set(), look = async js => { if (js) await r.js(js); await wait(140); (await r.js(STRAY)).forEach(x => miss.add(x)); };
    for (const iso of ["2026-07-05T12:00:00+08:00", null, "2027-01-12T23:30:00+08:00", "2027-01-13T01:00:00+08:00", "2027-01-17T13:05:00+09:00", "2027-01-21T21:30:00+09:00", "2027-02-02T10:00:00+09:00"]) {
      if (iso) { await r.clock(iso); await r.open(); } await look("for(const p of ORDER)dress(p)");
      if (iso && !/17T/.test(iso)) continue;
      for (const k of await r.js("return Object.keys(TOOLS)")) await look(`TOOLS[${q(k)}]()`);
      for (const k of await r.js("return Object.keys(PRINTS)")) await look(`openPrint(${q(k)})`);
      for (const x of ["openFlight(T.flights[0])", "openFlight(T.flights[4])", "openLink()", "Memo.words('1/13')", "for(const t of ['add','mine','group']){M.tab=t;renderMoney()}", "pickOpen=true;renderFlights()", "Backup.read(new File(['{\"personal\":[]}'],'a'))"]) await look(x);
      for (const g of ["osk15", "osk16", "all"]) await look(`setGroup('${g}');for(const p of ORDER)dress(p)`); await r.js("setGroup('kyoto')");
    }
    ok("標題字型沒有缺字（半年前、出發前、起飛後、旅行中、最後一晚、回來以後）", !miss.size, [...miss].slice(0, 12)); miss.clear();
    // 平常碰不到的：出發前每一種天數、走不完的第幾天、行程還空著、每一種一日券
    await look("const s=new Set();for(let d=0;d<900;d++)for(const early of [true,false])stage({before:true,days:d,early}).forEach(x=>s.add(x));for(let i=0;i<60;i++)stage({idx:i}).forEach(x=>s.add(x));PB.passes.forEach(p=>s.add(p.name));const h=document.createElement('h3');h.innerHTML=[...s].join('');document.body.append(h)");
    await look("T.days.forEach(d=>d.items=[]);for(const p of ORDER)dress(p)"); ok("平常碰不到的字也沒有缺（出發前每一種天數、第六十天、空的行程、每一種一日券）", !miss.size, [...miss].slice(0, 12));
    const n = await r.js("return [(await document.fonts.load('40px \"Cactus Classical Serif\"','抵達銀閣寺')).length,(await document.fonts.load('40px \"Noto Serif TC\"','良')).length]"); ok("兩個字型檔真的下載得到", n[0] > 0 && n[1] > 0, n);
  }
};
await test({ fit: "各種螢幕大小", font: "標題字型", contrast: "看得清楚、減少動態" + (night ? "（夜色）" : ""), trip: "旅行當天、回來以後看得清楚" + (night ? "（夜色）" : "") }[part], PARTS[part]);
