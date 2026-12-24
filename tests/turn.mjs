// 翻頁：用真的手指滑。用法：node turn.mjs all|finger|tap 埠號（三組可以同時跑）
import { CLICK, DEMO, test, until, wait } from "./lib.mjs";
const [part = "all", PORT = 5180] = process.argv.slice(2);
await test({ all: "翻頁：整本滑一遍", finger: "翻頁：手指", tap: "翻頁：按鈕、鍵盤、登入" }[part], async (ok, start) => {
  const r = await start("t_demo", +PORT), { js } = r; await r.fingers(); await r.open(); await js(DEMO()); await r.open();
  // 畫面上那幾頁現在的樣子：移了多少、哪一頁在上面、哪一頁在旁邊
  const now = () => js("const t=document.querySelector('.top'),b=document.querySelector('.by');return {here,top:t&&t.id,by:b&&b.id,x:t?Math.round(new DOMMatrix(getComputedStyle(t).transform).m41):0}");
  const calm = () => until(r.b, "!Turn.now&&!document.querySelector('.top,.by')", 3000), at = async id => { await calm(); return (await r.see()).here === id; };
  const left = o => r.swipe(330, 500, 60, 505, o), right = o => r.swipe(60, 500, 330, 505, o);

  if (part === "all") {
    // 一頁一頁滑過整本書，再滑回來
    const all = await js("return ORDER"), seen = ["cover"]; ok("整本書的順序：書架、封面、目錄、航班、準備、九天、記帳、附錄", all.join() === "shelf,cover,home,flights,prep,d0,d1,d2,d3,d4,d5,d6,d7,d8,money,more", all.join());
    for (let i = 0; i < all.length - 2; i++) { await left(); await calm(); seen.push((await r.see()).here); } ok("一直往左滑：從封面一頁一頁翻到附錄", seen.join() === all.slice(1).join(), seen.join());
    const back = []; for (let i = 0; i < all.length - 1; i++) { await right(); await calm(); back.push((await r.see()).here); } ok("一直往右滑：一頁一頁翻回書架", back.join() === [...all].reverse().slice(1).join(), back.join());
    const one = await js("return [...document.querySelectorAll('.page,.cover,.shelf')].filter(e=>e.getClientRects().length).map(e=>e.id).join()"); ok("翻完以後畫面上只有一頁", one === "shelf", one);
    // 第一頁和最後一頁
    for (const [id, n, x0, x1] of [["shelf", "書架再往前", 80, 300], ["more", "附錄再往後", 310, 90]]) { await r.turn(id); await r.swipe(x0, 480, x1, 482, { up: false }); await wait(30); const p = await js("return Math.round(new DOMMatrix(getComputedStyle($('#'+here)).transform).m41)"); await r.up(); await wait(320); const q = await js("return getComputedStyle($('#'+here)).transform"); ok(`${n}：拉得動一點點，放手彈回去`, Math.abs(p) > 15 && Math.abs(p) < 60 && q === "none" && await at(id), [p, q]); }
  } else if (part === "finger") {
    // 書頁跟著手指
    await r.turn("d3"); await r.down([320, 480]); await r.move([300, 481]); await r.move([250, 482]); await wait(40); const a = await now(); await r.move([180, 482]); await wait(40); const b = await now(); ok("書頁跟著手指走，下一頁在下面等著", a.top === "d3" && a.by === "d4" && a.x === -50 && b.x === -120, [a, b]); await r.shot("turn-left.jpg");
    await r.move([270, 482]); await wait(140); await r.up(); ok("只拉一點點就放手：退回來", await at("d3"));
    await r.swipe(320, 480, 130, 482, { gap: 30, hold: 200 }); ok("慢慢拉過三分之一再放手：翻過去", await at("d4"));
    await r.swipe(300, 480, 230, 482, { steps: 3, gap: 8 }); ok("短短甩一下：也會翻", await at("d5"));
    await r.down([60, 480]); await r.move([80, 480]); await r.move([190, 481]); await wait(40); const c = await now(); await r.shot("turn-right.jpg"); ok("往右拉：上一頁從左邊蓋回來", c.top === "d4" && c.by === "d4" && c.here === "d5" && c.x < -250 && c.x > -340, c);
    await r.move([85, 481]); await wait(140); await r.up(); ok("拉回去再放手：還在原來那頁", await at("d5"));
    await r.down([200, 480]); await r.move([180, 480]); await r.move([120, 480]); await wait(30); const e1 = await now(); await r.move([260, 480]); await wait(30); const e2 = await now(); await r.move([190, 480]); await wait(120); await r.up(); await calm(); ok("往左拉又往右拉：換成看前一頁，沒有卡住", e1.by === "d6" && e2.by === "d4" && await at("d5") && !(await js("return !!document.querySelector('.page[style*=transform]')")), [e1, e2]);
    for (let i = 0; i < 3; i++) await r.swipe(330, 480, 200, 482, { gap: 5, steps: 3 }); ok("連續快甩三下：剛好翻三頁", await at("d8"), (await r.see()).here);
    // 上下捲、螢幕邊緣都不翻
    await r.turn("d4"); await r.swipe(200, 600, 214, 250, { steps: 10 }); await wait(350); const v = await r.see(); ok("上下滑：照平常捲動，不會翻頁", v.here === "d4" && v.y > 200 && !(await now()).top, v);
    await r.swipe(200, 600, 180, 300, { steps: 10, up: false }); await r.move([40, 300]); await wait(60); const w = await now(); await r.up(); ok("捲到一半往旁邊滑：不會翻頁", !w.top && await at("d4"), w);
    await r.swipe(10, 480, 260, 482); const g1 = await at("d4"); await r.swipe(384, 480, 100, 482); ok("從螢幕最左最右邊開始滑：留給手機的「返回」", g1 && await at("d4"));
    await r.swipe(320, 480, 150, 482, { up: false }); const m = await now(); await r.S("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); ok("滑到一半被打斷（例如來電）：退回來", m.top === "d4" && await at("d4"), m);
    // 視窗開著、正在打字、還沒打字的格子
    await r.turn("more"); await r.click("#tools [data-tool=sos]"); await wait(300); await right(); ok("視窗開著的時候滑：書頁不動", (await r.see()).here === "more" && await js("return sheetUp()")); await r.esc();
    await r.turn("money"); await js("document.querySelector('#fAmt').scrollIntoView({block:'center'})"); await wait(80); const f = await js("const q=document.querySelector('#fAmt').getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2]"), over = () => r.swipe(f[0] + 60, f[1], f[0] - 120, f[1]);
    await js("document.querySelector('#fAmt').focus()"); const w0 = await js(`const e=document.elementFromPoint(${f[0] + 60},${f[1]});return [document.activeElement.id,e.id||e.className]`); await over(); ok("在正在打字的格子裡滑：不翻頁", await at("money"), w0); await js("document.activeElement.blur()"); await over(); ok("格子沒有在打字：滑過去照樣翻頁，也不會跳出鍵盤", await at("more") && !await js("return typingIn(document.body)"));
    // 減少動態：馬上換頁，手指滑一樣可以
    await r.S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await r.open(); await js(CLICK("#tabbar [data-tab=prep]")); ok("手機設定「減少動態」：直接換頁，沒有動畫", (await r.see()).here === "prep" && !(await now()).top); await left(); ok("減少動態時手指滑也能翻", await at("d0")); await r.S("Emulation.setEmulatedMedia", { features: [] });
    // 兩根手指放大；放大以後，滑動是用來移動畫面。這一段放最後：無頭瀏覽器放大過再重開，就收不到觸控
    await r.turn("d4"); await r.down([120, 400], [260, 500]); await r.move([60, 400], [320, 500]); await wait(60); const z = await now(); await r.up(); ok("兩根手指放大：不會翻頁", !z.top && await at("d4"), z);
    const k = await js("return visualViewport.scale"); await left(); ok("放大看的時候滑：移動畫面，不翻頁", k > 1.1 && await at("d4"), k); await r.S("Emulation.setPageScaleFactor", { pageScaleFactor: 1 }); await wait(100); await left(); ok("縮回來就能翻了", await at("d5"));
  } else {
    // 鍵盤、分頁、頁尾、目錄、日期列
    const key = k => js(`(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true,cancelable:true}))`);
    await r.turn("money"); await key("ArrowLeft"); ok("鍵盤往左：前一頁", await at("d8")); await key("ArrowRight"); ok("鍵盤往右：後一頁", await at("money")); await js("document.querySelector('#fAmt').focus()"); await key("ArrowLeft"); ok("正在打字時按左右鍵：不翻頁", await at("money")); await js("document.activeElement.blur()");
    const go = async (s, id) => { await r.click(s); return at(id); }, L = [];
    for (const [s, id] of [["#tabbar [data-tab=home]", "home"], ["#toc [data-turn=flights]", "flights"], [".page.on .folio .next", "prep"], [".page.on .folio .prev", "flights"], ["#tabbar [data-tab=home]", "home"], ["#toc .slip:nth-child(7)", "d6"], [".page.on .rail .dt:nth-child(2)", "d1"], ["#tabbar [data-tab=money]", "money"], ["#tabbar [data-tab=days]", "d1"], ["#tabbar [data-tab=home]", "home"], ["#toc [data-turn=more]", "more"], ["#colophon [data-turn=shelf]", "shelf"], ["#shelf [data-book]", "cover"], [".cv-b [data-turn=shelf]", "shelf"], ["#shelf [data-book]", "cover"], ["#enter", "home"]]) if (!await go(s, id)) L.push([s, id, (await r.see()).here]);
    ok("分頁、目錄、短冊、日期列、頁尾、奧付、書架、封面：每一個都翻到對的頁", !L.length, L.length ? L : undefined);
    await r.turn("d4"); await js("scrollTo(0,500)"); await r.click(".page.on .folio .next"); await calm(); ok("翻過去的新頁從最上面開始", (await r.see()).y === 0 && (await r.see()).here === "d5");
    await js("scrollTo(0,600)"); await r.tab("days"); await wait(700); ok("在行程裡再按「行程」：回到最上面", (await r.see()).y === 0 && (await r.see()).here === "d5", await r.see());
    const lab = await js("return [document.title,document.querySelector('#tabbar .on').textContent,document.querySelector('#tabbar [aria-current]').textContent,document.querySelectorAll('.page.on').length,document.querySelector('#app').inert]"); ok("網頁標題、下面亮的分頁跟著換", /^1\/18 /.test(lab[0]) && lab[1] === "行程" && lab[2] === "行程" && lab[3] === 1 && !lab[4], lab);
    // 停下來以後沒有東西在跑；沒翻到的頁按 Tab 也跳不進去
    await wait(3500); const idle = await js("let n=0;const f=requestAnimationFrame;window.requestAnimationFrame=x=>{n++;return f(x)};await new Promise(r=>setTimeout(r,500));window.requestAnimationFrame=f;return {n,an:document.getAnimations().filter(a=>a.playState==='running').length}"); ok("翻完停下來：沒有動畫、沒有在重畫", !idle.n && !idle.an, idle);
    ok("看不到的頁面不能用鍵盤跳進去", await js("return [...document.querySelectorAll('.page:not(.on) button')].every(b=>!b.getClientRects().length)"));
    // 還沒登入的人：滑封面會出現登入，不會偷翻
    await js("localStorage.clear()"); await r.open(); await left(); await wait(500); const gate = await r.see(); ok("還沒登入：滑封面會出現登入的畫面，不翻過去", gate.here === "cover" && gate.gate && !(await now()).top, gate); await right(); ok("登入畫面開著時滑：不動", (await r.see()).here === "cover");
    await r.click("[data-guest]"); ok("選訪客：翻開到目錄", await at("home"));
    // 還沒登入，先去看書架，再從書架翻回來
    await js("localStorage.clear()"); await r.open(); await r.click(".cv-b [data-turn=shelf]"); const s1 = await at("shelf"); await left(); const s2 = await at("cover"); await left(); await wait(300); ok("還沒登入：書架可以看，要翻開書才問", s1 && s2 && (await r.see()).gate, await r.see());
  }
});
