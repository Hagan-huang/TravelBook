// 用真的手指座標點（不是程式直接觸發）：按鈕有沒有被別的東西蓋住、夠不夠大，點了有沒有用
// 用法：node tests/run.mjs "touch.mjs tap 5179" "touch.mjs every 5178"
import { CLICK, DEMO, test, until, wait } from "./lib.mjs";
const [part = "tap", PORT = 5179] = process.argv.slice(2), q = JSON.stringify;
await test({ tap: "用手指點", every: "每一個按鈕都按得到" }[part], async (ok, start) => {
  const r = await start("t_demo", +PORT, { limit: 110000 }); await r.fingers(); await r.open(); await r.js(DEMO()); await r.open();

  if (part === "every") {
    // 每一頁、每個視窗裡的每一個按鈕（地圖上的點在下面 tap 那一組）：捲到畫面中間，那個位置點下去要真的是它；從中間往上下左右各量一次，至少要有 40 × 40（九天排成一列的日期只能窄一點，但是高度夠）
    const EVERY = root => `const out=[];let n=0;for(const e of document.querySelectorAll(${q(root)}.split(',').flatMap(x=>['button','a[href]','label','input:not([type=checkbox]):not(.vh)','select','textarea'].map(y=>x+' '+y)).join())){if(!e.getClientRects().length||e.disabled||e.closest('p,li')&&e.tagName==='A'||e.closest('.gmap')||getComputedStyle(e).visibility==='hidden')continue;n++;const q0=e.getBoundingClientRect();if(q0.top<100||q0.bottom>innerHeight-110)e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+Math.min(q.height,300)/2,own=(x,y)=>{const t=document.elementFromPoint(x,y);return !!t&&(e===t||e.contains(t)||t.contains(e)&&t.matches('label'))},far=(dx,dy)=>{let k=0;while(k<24&&own(x+dx*k,y+dy*k))k+=2;return k},nm=(e.getAttribute('aria-label')||e.textContent.trim()||e.id||e.className).slice(0,14);if(!own(x,y)){const t=document.elementFromPoint(x,y);out.push('蓋住了 '+nm+' ← '+(t&&(t.id||t.className||t.tagName)));continue}const h=far(0,-1)+far(0,1),w=far(-1,0)+far(1,0);if(h<(e.matches('.ft')?34:40)||w<(e.matches('.dt,.slip')?28:40))out.push('太小 '+nm+' '+w+'×'+h)}return {n,out:out.slice(0,6)}`;
    for (const w of [320, 390]) {
      await r.size(w, w === 320 ? 568 : 844, 2); const bad = []; let n = 0; const see = async (name, root) => { await wait(260); const x = await r.js(EVERY(root)); n += x.n; if (x.out.length) bad.push([name, ...x.out]); };
      await r.turn("cover"); await see("封面", ".cv-go"); await r.turn("shelf"); await see("書架", "#shelf");
      for (const id of await r.js("return LEAVES")) { await r.turn(id); await see(id, ".page.on,#tabbar"); }
      for (const m of ["mine", "group"]) { await r.turn("money"); await r.click(`#mtabs [data-m=${m}]`); await see("記帳 " + m, "#mView"); } await r.click("#mtabs [data-m=add]"); await r.click("[data-k=s]"); await see("分帳表單", "#mView"); await r.click("[data-md=cu]"); await see("自訂金額", "#mView");
      for (const k of ["tix", "map", "phrases", "sos", "tips", "album", "backup", "driver"]) { await r.tool(k); await see("視窗 " + k, "#sheet"); } await r.esc();
      await r.turn("d1"); await r.click("#d1 [data-memo=words]"); await see("視窗 一句話", "#sheet"); await r.esc(); await r.click("#d1 [data-print]"); await see("視窗 看畫", "#sheet"); await r.esc(); await r.turn("flights"); await r.click("#flightList .bp-go"); await see("視窗 飛行過程", "#sheet"); await r.esc();
      ok(`${w} 寬：${n} 個按鈕和格子都按得到，沒有被蓋住、夠大`, n > 250 && !bad.length, bad.slice(0, 8));
    }
    return;
  }

  // 捲到看得見，確認那一點上面真的是這個按鈕，再用手指點
  const tap = async (sel, name) => {
    const p = await r.js(`const e=document.querySelector(${q(sel)});if(!e)return null;const q0=e.getBoundingClientRect();if(q0.top<70||q0.bottom>innerHeight-90)e.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,120));const q=e.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+q.height/2,t=document.elementFromPoint(x,y);return {x,y,hit:!!t&&(e===t||e.contains(t)),top:t&&(t.id||t.className||t.tagName)}`);
    if (!p || !p.hit) { ok(`${name}：按得到`, false, p || sel); return; }
    await r.down([p.x, p.y]); await r.up(); await wait(200); await until(r.b, "!Turn.now", 1500); await wait(80);
  };
  const is = async (n, e, x) => ok(n, await r.js(`return !!(${e})`), x), at = async (n, id) => ok(n, (await r.see()).here === id, (await r.see()).here), closed = "!sheetUp()&&!document.querySelector('#app').inert";
  await tap("#enter", "翻開"); await at("手指按「翻開」會翻到目錄", "home"); await tap("#toc [data-turn=flights]", "目錄的航班"); await at("按目錄上的一列會翻過去", "flights"); await tap("#tabbar [data-tab=home]", "目錄"); await tap("#toc .slip:nth-child(5)", "1/17 的短冊"); await at("按短冊翻到那一天", "d4");
  await tap("#d4 .rail .dt:nth-child(2)", "日期 1/14"); await at("按日期列換天", "d1"); await tap("#d1 .folio .next", "後一頁"); await at("按頁尾的後一頁", "d2"); await tap("#d2 .folio .prev", "前一頁"); await at("按頁尾的前一頁", "d1");
  await tap("#d1 .dh-t [data-map]", "路線圖"); await is("打開這天的路線圖", "/^1\\/14/.test(document.querySelector('#sheet .hd p').textContent)&&document.querySelector('#sheet .gmap')"); await tap(".mnav [data-map]:last-child", "後一天"); await is("翻到 1/15", "/^1\\/15/.test(document.querySelector('#sheet .hd p').textContent)");
  // 地圖上的名牌點得到
  const m = await r.js("const L=[...document.querySelectorAll('.gmap>a')];return L.map(a=>{a.scrollIntoView({block:'center'});const h=e=>{const q=e.getBoundingClientRect(),t=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return !!t&&a.contains(t)};const d=a.querySelector('.dot,.bed,.arr').getBoundingClientRect(),near=[[0,-16],[0,16],[-16,0],[16,0]].filter(([x,y])=>{const t=document.elementFromPoint(d.left+d.width/2+x,d.top+d.height/2+y);return t&&t.closest('.gmap a')}).length;return [a.getAttribute('aria-label'),h(a.querySelector('.tag,.bed'))||h(a.querySelector('.dot,.bed,.arr')),near]}).filter(x=>!x[1]||x[2]<3)"); ok("地圖上每個地點都點得到，按在旁邊一點也算", !m.length, m);
  await tap("#sheet .xx", "關閉"); await is("關得掉", closed); await tap("#d1 [data-print]", "畫"); await is("按畫會看到整張和說明", "document.querySelector('#sheet .pfull')&&document.querySelector('#sheet .pnote')"); await tap("#sheet .xx", "關閉畫"); await tap("#d1 .pchip[aria-expanded]", "價錢"); await is("按價錢會展開", "document.querySelector('#d1 .pchip[aria-expanded=true]')");
  await tap("#d1 [data-memo=words]", "寫一句話"); await is("可以打字", "document.activeElement.matches('#memoForm textarea')"); await r.S("Input.insertText", { text: "雪很大，溫泉很燙" }); await tap("#memoForm [type=submit]", "寫好了"); await is("一句話寫進書頁", "/雪很大/.test(document.querySelector('#d1 .memo').textContent)&&!sheetUp()"); await tap("#d1 .gsel [data-g=osk16]", "換組別"); await is("換組別有用", "group==='osk16'"); await at("還沒到的那組：翻到他們的第一天", "d3"); await tap("#d3 .gsel [data-g=kyoto]", "換回來");
  await tap("#tabbar [data-tab=prep]", "準備"); await tap("#ltabs [data-l=bag]", "行李分頁"); await is("換到行李", "document.querySelector('.ck[data-k=bag].on')"); await is("手指點的不會出現外框", "!document.activeElement.matches('#ltabs :focus-visible')");
  await tap(".ck[data-k=bag] .ckrow:nth-of-type(2) label", "打勾"); await is("點整行就打勾", "document.querySelectorAll('.ck[data-k=bag] input:checked').length===1"); await tap(".ck[data-k=bag] .ckrow:nth-of-type(2) .x", "刪除一項"); await is("少了一項", "document.querySelectorAll('.ck[data-k=bag] .ckrow').length===11"); await tap("#toast button", "復原"); await is("手指按「復原」有用", "document.querySelectorAll('.ck[data-k=bag] .ckrow').length===12");
  await tap("#tabbar [data-tab=money]", "記帳"); await tap("#fAmt", "金額"); await r.S("Input.insertText", { text: "650" }); await tap("[data-cat=交通]", "分類"); await tap("#fSave", "記下來"); await is("用手指記一筆", "M.personal.some(x=>x.amount===650&&x.category==='交通')");
  await tap("#tabbar [data-tab=more]", "附錄"); await tap("#tools [data-tool=tix]", "票券"); await r.js("const f=document.querySelector('#tixForm');f.elements.name.value='測試票';f.requestSubmit()"); await wait(400); await tap("#sheet [data-tix]", "票券"); await tap("[data-tixdel]", "刪除票券"); await is("票券刪掉了", "!document.querySelector('#sheet [data-tix]')"); await tap("#toast button", "視窗開著時的復原"); await is("視窗開著時也按得到「復原」", "document.querySelector('#sheet [data-tix]')"); await tap("#sheet .xx", "關閉票券");
  await tap("[data-look=night]", "夜色"); await is("換成夜色", "document.documentElement.classList.contains('dark')"); await tap("[data-look=day]", "紙色"); await is("換回紙色", "!document.documentElement.classList.contains('dark')"); await tap("#taxi [data-taxi]", "給司機看"); await is("給司機看的大字", "document.querySelector('#sheet .driver .ad')"); await tap("#sheet .xx-t", "關閉大字"); await is("大字關得掉", closed);
  await tap("#tabbar [data-tab=flights]", "航班"); await tap("#flightList .bp-go", "飛行過程"); await until(r.b, "!document.querySelector('#fagain').hidden", 9000); await tap("#fagain", "再看一次"); await is("再飛一次", "document.querySelector('#fagain').hidden"); await tap("#sheet .xx", "關閉飛行"); await is("飛行過程關得掉", closed);
  await tap("#tabbar [data-tab=more]", "附錄"); await tap("#colophon [data-turn=shelf]", "回書架"); await at("回到書架", "shelf"); await tap("#shelf [data-book]", "書"); await at("點書到封面", "cover");
});
