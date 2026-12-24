// 省流量、省電。用法：node tests/run.mjs "size.mjs phone 5320" "size.mjs wide 5321" "size.mjs idle 5322"
// phone、wide：第一次打開下載多少（手機、電腦或橫放），再打開一次又下載多少　idle：放著不動的時候有沒有在忙
import { gzipSync } from "node:zlib"; import { DEMO, test, until, wait } from "./lib.mjs";
const [part = "phone", PORT = 5320] = process.argv.slice(2), KB = 1024; let log = [];
const add = (kb, what) => log.push([kb, what]), sum = () => Math.round(log.reduce((a, x) => a + x[0], 0)), big = () => [...log].sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => `${Math.round(x[0])} ${x[1].split("/").slice(-2).join("/")}`).join("、");
// 從伺服器這邊數，離線程式自己抓的也算得到。文字檔照 GitHub 的做法壓縮以後算。字型在 Google 那邊，看瀏覽器的網路紀錄
const fix = (p, d) => { add((/\.(webp|png)$/.test(p) ? d : gzipSync(d)).length / KB, p); return d; };
const watch = r => { const font = {}; r.b.subs.push(d => { if (d.method === "Network.responseReceived" && /gstatic|googleapis/.test(d.params.response.url) && !d.params.response.fromServiceWorker && !d.params.response.fromDiskCache) font[d.params.requestId] = d.params.response.url; if (d.method === "Network.loadingFinished" && font[d.params.requestId]) add(d.params.encodedDataLength / KB, "字型/" + font[d.params.requestId].split("/")[2]); }); };

// 這裡只數檔案。標頭和讀試算表還要大約 20 KB，加起來不能超過 500 KB，所以上限是 480
const first = (w, h, max) => async (ok, start) => {
  const r = await start("t_solo", +PORT, { fix }); watch(r); await r.size(w, h, 2); await r.b.go(r.U); await until(r.b, "window.__kept", 9000); await wait(1500);
  const n0 = sum(); ok(`第一次打開，停在封面：${max} KB 以內`, n0 <= max, `${n0} KB（${big()}）`); const twice = log.map(x => x[1]).filter((x, i, a) => !/字型|webmanifest/.test(x) && a.indexOf(x) !== i); ok("同一個檔案不會下載兩次", !twice.length, twice); log = [];
  await r.enter(); await wait(1500); const n1 = sum(); ok("翻到目錄：再下載的不多", n1 <= 330, `${n1} KB（${big()}）`); log = []; await r.day(1); await wait(1200); const n2 = sum(); ok("翻到一天：只下載那天的畫和天空", n2 <= 260 && log.every(x => /nanzenji|字型/.test(x[1])), `${n2} KB（${log.map(x => x[1].split("/").pop()).join("、")}）`);
  log = []; await wait(12000); const n3 = sum(); ok("在背景把其他的畫存好（出發前才會）", n3 > 500 && n3 < 2600, `${n3} KB，${log.length} 個檔案`); await r.turn("cover");
  // webmanifest（加到主畫面用的設定，不到 1 KB）什麼時候看，是瀏覽器自己決定的，不算
  log = []; await r.open(); await r.enter(); for (const id of await r.js("return LEAVES")) { await r.turn(id); await wait(80); } await wait(1500); const again = log.filter(x => !/(sw\.js|webmanifest)$/.test(x[1])); ok("再打開一次，每一頁都翻過：什麼都不用下載", !again.length, again.map(x => x[1])); ok("只問一次有沒有新版", log.filter(x => /sw\.js$/.test(x[1])).length <= 1 && sum() <= 4, `${sum()} KB`);
};
// 記下網頁排了哪些計時、動畫。放著不動時只能有「每分鐘更新一次」那一個
const SPY = `(()=>{const w=window;w.__spy=[];const st=w.setTimeout,si=w.setInterval,ra=w.requestAnimationFrame;w.setTimeout=(f,ms,...a)=>{w.__spy.push(['計時',Math.round(ms||0)]);return st(f,ms,...a)};w.setInterval=(f,ms,...a)=>{w.__spy.push(['一直重複',ms]);return si(f,ms,...a)};w.requestAnimationFrame=f=>{w.__spy.push(['動畫',0]);return ra(f)}})()`;
const PARTS = {
  phone: first(390, 844, 480), wide: first(1280, 800, 480),
  async idle(ok, start) {
    const r = await start("t_demo", +PORT, { fix, limit: 100000 }); watch(r); await r.S("Page.addScriptToEvaluateOnNewDocument", { source: SPY }); await r.clock("2027-01-17T13:05:10+09:00"); await r.open(); await r.js(DEMO()); await r.open(); await r.S("Performance.enable");
    const cost = async () => Object.fromEntries((await r.S("Performance.getMetrics")).metrics.filter(m => /^(LayoutCount|RecalcStyleCount|TaskDuration|ScriptDuration)$/.test(m.name)).map(m => [m.name, m.value]));
    // 真的一直在忙的話，每一段都不會安靜。電腦剛好卡一下、碰到每分鐘更新那一下，就再量一段
    const still = async (name, ms = 3000, left = 2) => { await r.js("window.__spy.length=0"); log = []; const a = await cost(); await wait(ms); const b = await cost(), run = await r.js("return document.getAnimations().filter(a=>a.playState==='running').map(a=>a.animationName||'?')"), spy = await r.js("return window.__spy"), busy = (b.TaskDuration - a.TaskDuration) * 1000, quiet = !run.length && !spy.length && !log.length && b.LayoutCount - a.LayoutCount <= 1 && busy < 60; if (!quiet && left) return still(name, ms, left - 1); ok(`${name}：放著不動時沒有動畫、沒有計時、沒有下載`, quiet, { 動畫: run, 計時: spy, 下載: log.map(x => x[1]), 重排: b.LayoutCount - a.LayoutCount, 毫秒: Math.round(busy) }); };
    await wait(4500); await still("封面"); await r.enter(); await until(r.b, "!Save.busy", 9000); await wait(9000); await still("目錄"); await r.turn("d4"); await wait(3500); await still("今天的行程"); await r.turn("more"); await wait(2500); await still("附錄"); await r.turn("shelf"); await wait(1500); await still("書架");
    await r.turn("flights"); await r.click("#flightList .bp-go"); await wait(6800); await still("看完飛行過程的動畫"); await r.esc(); await wait(300);
    // 手機鎖住：連每分鐘那一次也停
    await r.turn("d4"); await wait(1500); await r.js("window.__spy.length=0;Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); await wait(1500); ok("手機鎖住以後，連每分鐘那一次也停", !(await r.js("return window.__spy")).length, await r.js("return window.__spy")); await r.js("Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); await wait(300); const t = (await r.js("return window.__spy")).filter(x => x[1] > 5000); ok("打開以後，只有一個每分鐘的計時", t.length === 1 && t[0][1] <= 60050, t);
  }
};
await test({ phone: "流量：手機", wide: "流量：電腦、橫放", idle: "放著不動" }[part], PARTS[part]);
