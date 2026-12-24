// 測試共用：小網站伺服器＋自己的 Edge（暫存設定檔、看不到視窗，用完就關、就刪）
import { createServer } from "node:http"; import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, statSync, mkdtempSync } from "node:fs"; import { join, extname, dirname } from "node:path"; import { fileURLToPath } from "node:url"; import { homedir, tmpdir } from "node:os";
// TESTS：這個資料夾；HERE：測試用的副本和截圖放在電腦的暫存資料夾，不會進 OneDrive
export const PY = process.env.PYTHON || join(homedir(), "anaconda3", "python.exe"); // 別的位置用環境變數 PYTHON 指定
export const TESTS = dirname(fileURLToPath(import.meta.url)), HERE = join(tmpdir(), "book-test"), wait = ms => new Promise(r => setTimeout(r, ms));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };
export const SHEET = "MAP script.google.com 127.0.0.1:9, MAP *.googleusercontent.com 127.0.0.1:9";
export const until = async (b, x, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await b.js(`return !!(${x})`)) return true; } catch {} await wait(120); } return false; };
export function report() { const out = []; let bad = 0; const t0 = Date.now(); return { ok: (n, c, x) => { if (!c) bad++; out.push((c ? "OK   " : "FAIL ") + n + (x === undefined ? "" : "  -> " + (typeof x === "string" ? x : JSON.stringify(x)))); }, done: name => { console.log(`===== ${name}（${((Date.now() - t0) / 1000).toFixed(0)} 秒）\n${out.join("\n")}\n${bad ? bad + " 項沒過" : "全部通過"}`); process.exit(bad ? 1 : 0); } }; }
export function site(root, port, fix) {
  const st = { root, mode: "ok", srv: null };
  st.up = () => new Promise(r => { st.srv = createServer(async (q, s) => {
    const path = decodeURIComponent(new URL(q.url, "http://x").pathname), f = join(HERE, st.root, path === "/" ? "index.html" : path);
    if (st.mode === "500") { s.writeHead(500); return s.end("error"); }
    if (st.gone && path.includes(st.gone)) { s.writeHead(404); return s.end(); } // 這個資料夾已經拿掉了
    if (st.mode === "slow" && (path === "/" || path === "/index.html")) await wait(9000);
    if (!existsSync(f) || !statSync(f).isFile()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream", "cache-control": `max-age=${st.age ?? 600}` }); let d = readFileSync(f); if (fix) d = fix(path, d); s.end(d);
  }).listen(port, "127.0.0.1", r); });
  st.down = () => new Promise(r => { st.srv.closeAllConnections(); st.srv.close(r); }); return st;
}
export function profile() { const p = mkdtempSync(join(HERE, "profile-")); return { dir: p }; }
export async function browser(prof, rules = SHEET, limit = 75000) {
  const p = spawn(EDGE, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${prof.dir}`, "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions", "--window-size=390,844", `--host-resolver-rules=${rules}`, "about:blank"], { stdio: "ignore" });
  const dog = setTimeout(() => { console.log("超過時間，先關掉"); p.kill(); setTimeout(() => process.exit(1), 500); }, limit);
  let port = null; for (let i = 0; i < 100 && !port; i++) { await wait(100); try { const t = readFileSync(join(prof.dir, "DevToolsActivePort"), "utf8").split("\n"); if ((await fetch(`http://127.0.0.1:${t[0]}/json/version`)).ok) port = t[0]; } catch {} }
  const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(), ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
  let id = 0; const pend = new Map(), subs = [];
  ws.addEventListener("message", m => { const d = JSON.parse(m.data); if (d.id) { const q = pend.get(d.id); pend.delete(d.id); d.error ? q[1](new Error(JSON.stringify(d.error))) : q[0](d.result); } else subs.forEach(f => f(d)); });
  const send = (method, params = {}, sessionId) => new Promise((a, b) => { const n = ++id; pend.set(n, [a, b]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  const errs = []; subs.push(d => { if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); });
  // 開一個分頁
  const tab = async () => {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" }), { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }), S = (m, q) => send(m, q, sessionId);
    await Promise.all([S("Page.enable"), S("Runtime.enable"), S("Network.enable")]); await S("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    const go = async (url, max = 15000) => { const t = Date.now(); let f; const load = new Promise(r => { f = d => { if (d.method === "Page.loadEventFired" && d.sessionId === sessionId) r(); }; subs.push(f); }); const n = await S("Page.navigate", { url }); await Promise.race([load, wait(max)]); subs.splice(subs.indexOf(f), 1); return { ms: Date.now() - t, err: n.errorText }; };
    const js = async e => { const r = await S("Runtime.evaluate", { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const shot = async f => writeFileSync(join(HERE, f), Buffer.from((await S("Page.captureScreenshot", { format: "jpeg", quality: 88 })).data, "base64"));
    return { go, js, shot, S };
  };
  const close = async () => { clearTimeout(dog); const gone = new Promise(r => p.once("exit", r)); send("Browser.close").catch(() => {}); await Promise.race([gone, wait(4000)]); if (p.exitCode === null) p.kill(); };
  return { ...await tab(), tab, close, errs, send, subs };
}

/* ---------- 網頁裡的小動作：都是字串，交給 b.js 執行。翻頁的動畫直接跳到結束（動畫本身在 turn.mjs 測） ---------- */
const q = JSON.stringify;
export const CLICK = s => `{const e=document.querySelector(${q(s)});if(!e)throw new Error('找不到 '+${q(s)});e.click()}`;
export const TURN = id => `Turn.finish();turnTo(${q(id)});Turn.finish();`, DAY = n => TURN("d" + (n - 1));
export const TAB = t => `Turn.finish();${CLICK(`#tabbar [data-tab=${t}]`)}Turn.finish();`;
export const ESC = "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));";
export const TOOL = k => `${ESC}${TURN("more")}${CLICK(`#more [data-tool=${k}]`)}`;
// 把檔案交給選檔案的欄位；text 是文字內容，或用 make 寫一段會做出 blob 的程式
export const GIVE = (s, text, name, type = "application/json", make) => `{${make || `const blob=new Blob([${q(text)}],{type:'${type}'})`};const f=document.querySelector(${q(s)});if(!f)throw new Error('找不到 '+${q(s)});const dt=new DataTransfer();dt.items.add(new File([blob],'${name}',{type:'${type}'}));f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}))}`;
// 測試用的假資料：登入狀態、分帳、個人帳
export const DEMO = (book = "2027-kansai") => `{${readFileSync(join(TESTS, "demo.js"), "utf8")};const D=DEMO();for(const k in D)localStorage.setItem('${book}_'+k,JSON.stringify(D[k]))}`;
// 把網頁的時鐘調到某一刻，之後照常走
export const CLOCK = iso => `(()=>{const D=Date,off=D.parse('${iso}')-D.now();const F=function(...a){return new.target?(a.length?new D(...a):new D(D.now()+off)):new D(D.now()+off).toString()};F.prototype=D.prototype;F.now=()=>D.now()+off;F.parse=D.parse;F.UTC=D.UTC;window.Date=F})()`;

/* ---------- 一本打開的書：自己的小伺服器、自己的瀏覽器，加上測試常用的動作 ---------- */
export async function reader(root, port, { prof = profile(), rules = SHEET, limit = 75000, fix } = {}) {
  const st = site(root, port, fix), U = `http://localhost:${port}/`; await st.up(); const b = await browser(prof, rules, limit); let over = null;
  // twin：同一個瀏覽器再開一份
  return { ...hands(b, U), st, errs: b.errs, twin: async () => hands(await b.tab(), U), end: () => over ||= (async () => { await b.close(); await st.down(); })() };
}
// 對一個分頁做的動作
function hands(b, U) {
  const { js, S } = b; let clk = null, left = null;
  const r = {
    b, U, js, S, shot: b.shot,
    clock: async iso => { if (clk) await S("Page.removeScriptToEvaluateOnNewDocument", { identifier: clk }); clk = iso ? (await S("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK(iso) })).identifier : null; },
    // 離開：手機切走時會先通知網頁（visibilitychange），網頁馬上記下看到哪。照同樣的順序，電腦忙的時候才不會後面的先跑
    // 記完就不讓這一頁再存：真的關頁時瀏覽器還會再通知兩次（pagehide、visibilitychange），電腦忙的時候晚好幾秒才寫進去，會把下一頁剛存的蓋掉（pagehide 在 features.mjs cover 單獨測）
    away: async () => { left = await js("if(!window.__ready)return null;Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));const n=localStorage.test_last=String(Math.random());Storage.prototype.setItem=()=>{};return n"); await b.go("about:blank"); await wait(250); },
    // 再打開。電腦忙的時候，上一頁存的東西可能晚一秒才到。test_last 是最後放的記號，還沒看到就不算數（stale）：什麼都不讓它存，馬上重新載入
    // 完全沒存過又沒網路的書不會有 __ready，畫面停了六秒就不等了
    open: async (path = "") => {
      await r.away(); const s = left && await S("Page.addScriptToEvaluateOnNewDocument", { source: `if(self===top&&location.href.startsWith(${q(U)})&&localStorage.test_last!==${q(left)}){window.stale=1;Storage.prototype.setItem=()=>{};stop();setTimeout(()=>location.reload(),80)}` });
      await b.go(U + path); await until(b, "!window.stale&&(window.__ready||document.readyState==='complete'&&performance.now()>6000)", 40000); if (s) await S("Page.removeScriptToEvaluateOnNewDocument", s); await wait(120);
    },
    // 從封面翻開
    enter: async () => { await js(`${CLICK("#enter")}Turn.finish()`); await until(b, "isLeaf(here)", 4000); await wait(120); },
    tab: t => js(TAB(t)), day: n => js(DAY(n)), turn: id => js(TURN(id)), click: s => js(CLICK(s)), esc: () => js(ESC),
    // 打開附錄上的工具，等視窗真的出現（還沒出現以前讀不到字）
    tool: async k => { await js(TOOL(k)); await until(b, "getComputedStyle(document.querySelector('#modal')).visibility==='visible'", 1500); },
    text: s => js(`return (document.querySelector(${q(s)})||{}).textContent||''`), read: s => js(`return ((document.querySelector(${q(s)})||{}).innerText||'').replace(/\\s+/g,' ').trim()`),
    toast: () => js("const t=document.querySelector('#toast');return t.classList.contains('show')?t.textContent:''"),
    see: () => js("return {here,y:Math.round(scrollY),cls:document.documentElement.className.trim(),gate:document.querySelector('#gate').classList.contains('on'),sheet:sheetUp(),on:[...document.querySelectorAll('.page.on,.cover.on,.shelf.on')].map(e=>e.id).join()}"),
    // 換螢幕大小。等到寬度真的換了、又畫過兩格才算好：網頁裡量大小的程式（ResizeObserver）這時候才跑完
    size: async (w, h, dpr = 1) => {
      await S("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: w < 1000 });
      await js(`await Promise.race([new Promise(r=>setTimeout(r,1000)),new Promise(r=>{const f=()=>requestAnimationFrame(innerWidth===${w}?()=>requestAnimationFrame(r):f);f()})])`);
    },
    // 真的手指：touch(開始)、move、up。swipe 是一口氣滑過去
    fingers: () => S("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }),
    down: (...ps) => S("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: ps.map(([x, y], id) => ({ x, y, id })) }),
    move: (...ps) => S("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: ps.map(([x, y], id) => ({ x, y, id })) }),
    up: () => S("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
    // 每一步的時間自己寫，電腦忙的時候快慢才不會跑掉
    swipe: async (x0, y0, x1, y1, { steps = 6, gap = 16, hold = 0, up = true } = {}) => {
      let t = Date.now() / 1000; const send = (type, p) => S("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 0 }] : [], timestamp: t });
      await send("touchStart", [x0, y0]); for (let i = 1; i <= steps; i++) { t += gap / 1000; await send("touchMove", [x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps]); await wait(gap); }
      if (hold) { t += hold / 1000; await wait(hold); } if (up) { t += .005; await send("touchEnd"); }
    }
  };
  return r;
}
// 跑一份測試：中間出錯也會記下來、把瀏覽器關掉
export async function test(name, fn) {
  const R = report(), open = []; const start = async (...a) => { const r = await reader(...a); open.push(r); return r; };
  try { await fn(R.ok, start); } catch (e) { R.ok("測試腳本", false, String(e.stack || e)); }
  const errs = open.flatMap(r => r.errs); R.ok("全程沒有程式錯誤", !errs.length, errs.length ? errs.slice(0, 3) : undefined);
  await Promise.all(open.map(r => r.end().catch(() => {}))); R.done(name);
}

/* ---------- 整本走一遍 ---------- */
// 看得到的字裡，有沒有程式沒處理好的。more：這本不該出現的字，用 | 隔開（行程裡本來就有的「登記候位」這種不算）
export const WORDS = (more = "") => `return (document.body.innerText.replace(/要登入才看得到的電子票|登記候位/g,'').match(/.{0,8}(undefined|NaN|\\[object|null|Invalid|\\{\\{${more && "|" + more}).{0,8}/g)||[]).slice(0,4)`;
// 有沒有字超出畫面
export const WIDE = "const W=document.documentElement.clientWidth,r=[];if(document.documentElement.scrollWidth>W)r.push('整頁 '+document.documentElement.scrollWidth);for(const e of document.querySelectorAll('.page.on *,.cover.on *,.shelf.on *,.tabbar *,#sheet *')){if(!e.getClientRects().length||e.closest('.wxd,svg,.rail.long,.plate,.cv-art,.vh'))continue;const q=e.getBoundingClientRect();if(q.width&&(q.right>W+1||q.left<-1)&&e.textContent.trim())r.push(e.tagName+'.'+e.className+' '+Math.round(q.left)+'～'+Math.round(q.right))}return r.slice(0,3)";
// 太擠的地方：字離畫、離別的字、離框線、離螢幕邊太近；數字、英文字被拆成兩行
function crowded() {
  const W = document.documentElement.clientWidth, open = document.querySelector("#modal.on"), root = open ? document.querySelector("#sheet") : document.querySelector(".page.on,.shelf.on");
  const out = new Set(), texts = [], css = e => getComputedStyle(e), clear = c => /rgba\(.*, 0\)|transparent/.test(c);
  const box = e => { const q = e.getBoundingClientRect(); return { e, x0: q.left, x1: q.right, y0: q.top, y1: q.bottom }; };
  // 看得到的部分：外面有 overflow 的就照它裁掉。整個藏起來的回傳 null
  const seen = (b, e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const c = css(x); if (+c.opacity < .1 || c.visibility === "hidden") return null; if (c.display !== "inline" && x !== root && /hidden|clip|auto|scroll/.test(c.overflowX + c.overflowY)) { const q = box(x); b = { ...b, x0: Math.max(b.x0, q.x0), x1: Math.min(b.x1, q.x1), y0: Math.max(b.y0, q.y0), y1: Math.min(b.y1, q.y1) }; } } return b.x1 - b.x0 > 2 && b.y1 - b.y0 > 4 ? b : null; };
  const walk = document.createTreeWalker(root, 4), r = document.createRange();
  for (let n; (n = walk.nextNode());) {
    const s = n.textContent, e = n.parentElement; if (!s.trim() || !e.getClientRects().length || e.closest("script,style,svg,.vh")) continue;
    let block = e; while (/^inline/.test(css(block).display) && block !== root) block = block.parentElement;
    const tate = css(e).writingMode !== "horizontal-tb"; r.selectNodeContents(n);
    // 字的方框比看到的字大，照中文字實際的高度縮小：橫的上 19%、下 11%，直的左右各 15%
    for (const q of r.getClientRects()) { const w = q.width, h = q.height, b = seen(tate ? { x0: q.left + w * .15, x1: q.right - w * .15, y0: q.top, y1: q.bottom } : { x0: q.left, x1: q.right, y0: q.top + h * .19, y1: q.bottom - h * .11 }, e); if (b) texts.push({ ...b, e, block, t: s.trim().slice(0, 14) }); }
    if (!tate) for (const m of s.matchAll(/[¥$€₩£]?\d[\d,.:]*\d|[A-Za-z]{3,}/g)) { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const a = [...r.getClientRects()].filter(x => x.width > 1); if (a.length > 1 && a[a.length - 1].top > a[0].top + 4) out.add(`拆成兩行「${m[0]}」 ${s.trim().slice(0, 20)}`); }
  }
  const gap = (a, b) => [Math.max(a.x0 - b.x1, b.x0 - a.x1), Math.max(a.y0 - b.y1, b.y0 - a.y1)], say = x => x.toFixed(1);
  const pics = [...root.querySelectorAll(".plate button,.mm-p,.s-p,.phov img,.bk,.tix img")].filter(e => e.getClientRects().length).map(e => seen(box(e), e.parentElement)).filter(Boolean);
  for (const t of texts) for (const p of pics) { if (p.e.contains(t.e)) continue; const [x, y] = gap(t, p); if (y < -2 && x < 6) out.add(`離畫 ${say(x)}「${t.t}」`); else if (x < -2 && y < 4) out.add(`離畫（上下） ${say(y)}「${t.t}」`); }
  texts.forEach((a, i) => { for (const b of texts.slice(i + 1)) { if (a.block === b.block) continue; const [x, y] = gap(a, b), slip = a.e.closest(".slip"); if (y < -2 && x < (slip ? 2 : 5)) out.add(`兩段字 ${say(x)}「${a.t}」「${b.t}」`); else if (x < -2 && y < 1) out.add(`兩段字（上下） ${say(y)}「${a.t}」「${b.t}」`); } });
  for (const t of texts) {
    if (t.e.closest(".rail.long")) continue; // 可以左右滑的日期列，本來就會被切到
    if ((t.x0 < 9 || t.x1 > W - 9)) out.add(`離螢幕邊 ${say(Math.min(t.x0, W - t.x1))}「${t.t}」`);
    // 有底色或框線的東西：字不能貼到邊
    for (let e = t.e; e && e !== root; e = e.parentElement) {
      const c = css(e); if (c.display === "inline") continue; const fill = !clear(c.backgroundColor), line = s => parseFloat(c[`border${s}Width`]) > 0 && !clear(c[`border${s}Color`]), side = line("Left"); if (!fill && !side) continue;
      const q = box(e), near = e.closest(".slip") ? 1 : 4; for (const [g, min, s] of [[t.x0 - q.x0, near, "左"], [q.x1 - t.x1, near, "右"], [t.y0 - q.y0, 2, "上"], [q.y1 - t.y1, 2, "下"]]) if (g < min) out.add(`離框 ${s} ${say(g)}「${t.t}」 ${e.tagName}.${e.className}`); break;
    }
  }
  return [...out];
}
export const NEAR = `return (${crowded})()`;
// 標題字型只下載列出來的字（app/open.js 的 BASE、trips/list.js 的 font、打開以後補的）。用標題字型寫、卻沒有的字，手機會換別的字型來寫，粗細不一樣。
// 另外看標題有沒有空著。整個網頁都看，沒翻到的頁也算
function stray() {
  const out = {}, walk = document.createTreeWalker(document.body, 4);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement; if (!e || e.closest("script,style") || !getComputedStyle(e).fontFamily.startsWith('"Noto Serif TC"')) continue;
    for (const c of n.textContent) if (/[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Latn}\p{N}\p{P}\p{Sc}]/u.test(c) && !haveChars.has(c)) out[c] = `標題字型沒有「${c}」：${n.textContent.trim().slice(0, 16)} < ${e.getAttribute("class") || e.tagName}`;
  }
  for (const e of document.querySelectorAll("h2,h3,h4")) if (e.getClientRects().length && !e.textContent.trim() && !e.querySelector("[aria-label],img")) out[e.className || e.tagName] = "空的標題 " + (e.className || e.tagName);
  return Object.values(out);
}
export const STRAY = `return (${stray})()`;
// 有哪些工具：附錄上看得到的按鈕
export const TOOLS = r => r.js(`${TURN("more")}return [...new Set([...document.querySelectorAll('#more [data-tool]')].filter(x=>x.getClientRects().length).map(x=>x.dataset.tool))]`);
// 每一頁、每一天、每個工具、每張畫、每張路線圖都打開看：怪字、超出畫面、太擠、標題字型少了的字、看不清楚的字。回傳 [哪裡有問題, 有哪些工具]。shots：把每一頁存成圖，檔名用這個開頭
export async function tour(r, { words = "", shots = "", low = true, tools = true } = {}) {
  const bad = [], look = async (n, id) => {
    const w = [...await r.js(WORDS(words)), ...await r.js(WIDE), ...(await r.js(NEAR)).slice(0, 3), ...(await r.js(STRAY)).slice(0, 6)]; if (w.length) bad.push([n, ...w]);
    if (low) { let c; for (let i = 0; i < 6; i++) { c = await r.js(LOW); if (!Object.keys(c.out).length) break; await wait(200); } if (Object.keys(c.out).length) bad.push([n, "看不清楚", c.out]); }
    if (shots && id) { await until(r.b, "[...document.images].filter(i=>i.getClientRects().length).every(i=>i.complete)", 4000); await wait(1300); await r.shot(`${shots}-${id}.jpg`); }
  };
  for (const id of await r.js("return LEAVES")) { await r.turn(id); await wait(120); await look(id, id); }
  const list = await TOOLS(r); if (tools) {
    for (const k of list) { await r.tool(k); await wait(320); await look(k); await r.esc(); }
    for (const [n, js] of await r.js(`return [...T.flights.map((f,i)=>['航班 '+(i+1),'openFlight(T.flights['+i+'])']),...Object.keys(PRINTS).map(k=>['畫 '+k,'openPrint('+JSON.stringify(k)+')']),...(ON.map?T.days.map((d,i)=>mapScenes(d).length?['路線圖 '+d.date,'openMap('+i+')']:null).filter(Boolean):[])]`)) { await r.js(js); await wait(300); await look(n); await r.esc(); }
  }
  return [bad, list];
}

// 找出對比不夠的文字（WCAG AA）。今天的日期（日期列、目錄）是白字放在紅圓上，圓是 ::before 畫的、這裡看不到，另外算過是 6.2，所以跳過
export const LOW = `const d=document,P=s=>{const m=s.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const a=m[1].split(/[ ,\\/]+/).map(Number);return [a[0],a[1],a[2],a.length>3?a[3]:1]},L=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])},mix=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);const out={};const tw=d.createTreeWalker(d.body,4);let n,cnt=0;while(n=tw.nextNode()){if(!n.textContent.trim())continue;const e=n.parentElement;if(!e||!e.getClientRects().length||e.closest('script,style,#cover,svg,.toast:not(.show),.dt.now b,.slip.now b'))continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden')continue;let bg=[255,255,255,1],st=[],op=1;for(let x=e;x;x=x.parentElement){const c=getComputedStyle(x);op*=+c.opacity;const b=P(c.backgroundColor);if(b&&b[3]>0){st.push(b);if(b[3]===1)break}}for(const b of st.reverse())bg=mix(b,bg);const fc=P(cs.color);if(!fc)continue;cnt++;fc[3]*=op;const f=mix(fc,bg),a=L(f),b=L(bg),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),sz=parseFloat(cs.fontSize),big=sz>=24||(sz>=18.66&&+cs.fontWeight>=700);if(r<(big?3:4.5)){const k=e.tagName.toLowerCase()+'.'+e.className+' < '+(e.parentElement.className||e.parentElement.tagName);out[k]=out[k]||[+r.toFixed(2),sz,n.textContent.trim().slice(0,18)]}}return {cnt,out}`;
