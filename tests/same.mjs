// 整理程式以後，確定樣子沒有變：同一個時間、同一份假資料，兩個版本每一頁、每個工具都比（逐點比畫面，也比網頁內容）
// 用法：改以前先 node tests/prep.mjs，把 %TEMP%\book-test\t_demo 改名成 t_before；改完再 prep 一次，然後 node tests/run.mjs "same.mjs t_before t_demo 5330 before 390"
//   before：出發前　trip：旅行中　after：回來以後；最後可以加 night（夜色）。不一樣的會存成 same-…-a.png（舊）、-b.png（新）
import { writeFileSync } from "node:fs"; import { join } from "node:path"; import { DEMO, HERE, TOOLS, test, until, wait } from "./lib.mjs";
const [OLD = "t_demo", NEW = "t_demo", PORT = 5330, WHEN = "before", WIDTH = 390, LOOK = "day"] = process.argv.slice(2), W = +WIDTH, NOW = { before: "2026-12-23T16:00:00+08:00", trip: "2027-01-17T13:05:00+09:00", after: "2027-02-01T10:00:00+08:00" }[WHEN];
// 時間完全停住、亂數固定，兩邊才會一樣。天氣和匯率也用同一份假的
const STOP = `(()=>{const D=Date,t=D.parse('${NOW}');const F=function(...a){return new.target?(a.length?new D(...a):new D(t)):new D(t).toString()};F.prototype=D.prototype;F.now=()=>t;F.parse=D.parse;F.UTC=D.UTC;window.Date=F;Math.random=()=>.5})()`;
const FAKE = `localStorage.setItem('2027-kansai_wx',JSON.stringify(FAKEWX('${NOW}')));localStorage.setItem('2027-kansai_fx',JSON.stringify({rate:.2043,at:Date.now(),got:Date.now()}));localStorage.book_look='"${LOOK}"'`;
// 版本號、伺服器的位置本來就不一樣，先拿掉再比
const DOM = "const f=n=>n?n.outerHTML.replace(/\\?v=\\d+/g,'').replace(/http:\\/\\/localhost:\\d+\\//g,'').replace(/blob:[^\"]+/g,'blob').replace(/v20\\d{8}/g,'v').replace(/\\s+/g,' '):'';return sheetUp()?f(document.querySelector('#sheet')):f(document.querySelector('.page.on,.cover.on,.shelf.on'))";
const CMP = (a, b) => `const L=async s=>createImageBitmap(await (await fetch('data:image/png;base64,'+s)).blob());const [x,y]=await Promise.all([L("${a}"),L("${b}")]);if(x.height!==y.height)return '高度 '+x.height+' 變成 '+y.height;const g=new OffscreenCanvas(x.width,x.height).getContext('2d',{willReadFrequently:true}),D=i=>{g.clearRect(0,0,i.width,i.height);g.drawImage(i,0,0);return g.getImageData(0,0,i.width,i.height).data},p=D(x),q=D(y);let n=0;for(let i=0;i<p.length;i+=4)if(Math.max(Math.abs(p[i]-q[i]),Math.abs(p[i+1]-q[i+1]),Math.abs(p[i+2]-q[i+2]))>24)n++;return n>30?'有 '+n+' 點不一樣':''`;
await test(`${OLD} 和 ${NEW} 一不一樣（${WHEN}，${W}px${LOOK === "night" ? "，夜色" : ""}）`, async (ok, start) => {
  const R = await Promise.all([OLD, NEW].map(async (d, i) => {
    const r = await start(d, +PORT + i, { limit: 110000 }); await r.size(W, W > 700 ? 900 : 844); await r.S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await r.S("Page.addScriptToEvaluateOnNewDocument", { source: STOP });
    await r.open(); await r.js(`localStorage.clear();${DEMO()}`); await r.js(FAKE); await r.open(); return r;
  })), [A, B] = R, both = f => Promise.all(R.map(f));
  const take = async r => { await until(r.b, "document.fonts.status==='loaded'&&[...document.images].filter(i=>i.getClientRects().length&&i.loading!=='lazy').every(i=>i.complete)", 5000); await wait(180); const h = await r.js("return sheetUp()||!isLeaf(here)?innerHeight:Math.max(document.documentElement.scrollHeight,innerHeight)"); return [(await r.S("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: Math.min(h, 6000), scale: 1 } })).data, await r.js(DOM)]; };
  const look = async (name, id) => {
    const [[p, a], [q, b]] = await both(take), px = p === q ? "" : await A.js(CMP(p, q)); let k = 0; if (a !== b) while (a[k] === b[k]) k++;
    ok(`${name} 一樣`, !px && a === b, !px && a === b ? undefined : `${px}${a === b ? "" : `　內容：${a.slice(Math.max(0, k - 40), k + 60)} ⇔ ${b.slice(Math.max(0, k - 40), k + 60)}`}`); if (px) [p, q].forEach((x, i) => writeFileSync(join(HERE, `same-${id}-${"ab"[i]}.png`), Buffer.from(x, "base64")));
  };
  await look("封面", "cover"); await both(r => r.enter()); ok("兩邊都翻得開", (await both(r => r.js("return isLeaf(here)"))).every(Boolean)); const L = await A.js("return LEAVES"); ok("頁數一樣", String(L) === String(await B.js("return LEAVES")), L.length); for (const id of L) { await both(r => r.turn(id)); await look(id, id); }
  for (const m of ["add", "mine", "group"]) { await both(async r => { await r.turn("money"); await r.click(`#mtabs [data-m=${m}]`); }); await look("記帳 " + m, "money-" + m); }
  const T = await TOOLS(A); ok("工具一樣多", String(T) === String(await TOOLS(B)), T); for (const k of T) { await both(r => r.tool(k)); await look("工具 " + k, "tool-" + k); await both(r => r.esc()); }
  await both(async r => { await r.turn("d4"); await r.click("#d4 [data-map]"); }); await look("路線圖", "map"); await both(async r => { await r.esc(); await r.click("#d4 [data-print]"); }); await look("看整張畫", "print"); await both(r => r.esc()); await both(r => r.turn("shelf")); await look("書架", "shelf");
});
