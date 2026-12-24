// 畫、頁面的顏色、夜色、標題字型
"use strict";

/* =========================================================
   畫：每天一張，畫的就是當天要去的地方（trip.js 的 PRINTS）
   ========================================================= */
const PRINTS = T.PRINTS || {}, TONES = T.TONES || {}, DAY_PRINTS = T.DAY_PRINTS || {}, PAGE_PRINTS = T.PAGE_PRINTS || {};
const printSrc = (k, full) => `${BOOK.dir}images/prints/${k}${full ? "-f" : ""}.webp`, skySrc = k => `${BOOK.dir}images/sky/${k}.webp`, smallSrc = k => `${BOOK.dir}images/small/${k}.webp`;
const coverSrc = b => `trips/${b.id}/images/small/${b.cover}-c.webp`; // 書架上那一本的封面，每本都要有
// 跟另一張是同一幅畫、只是裁不同地方的（like）：說明和整張圖都用那一張的
const printInfo = k => { const p = PRINTS[k]; return !p ? null : p.like ? { ...PRINTS[p.like], ...p, full: p.like } : { ...p, full: k }; };
const shortTitle = p => p.title.split("　").pop();
// 這一頁用哪張。目錄：出發前是目錄自己的那張，旅行中是今天要去的地方，回來以後是最後一天
function printOf(id) {
  const i = dayOf(id);
  if (i >= 0) return DAY_PRINTS[T.days[i].date];
  if (id === "home") { const st = tripState(); if (!st.before) return DAY_PRINTS[T.days[st.after ? T.days.length - 1 : st.idx].date]; }
  return PAGE_PRINTS[id] || (id === "more" ? BOOK.cover : undefined);
}
// 同一張圖疊兩層：k 是墨線，c 是顏色，載好以後從上往下染開（style/ 裡的 suri）
// 每張一天只演一次，記在 inked（存在手機裡）；之後翻到就直接是完成的樣子，省電
const inkedOn = placeNow().toISOString().slice(0, 10);
const inked = new Set((x => x && x.on === inkedOn ? x.k : [])(store.get("inked", null)));
function plate(k) {
  const p = printInfo(k); if (!p) return "";
  const old = inked.has(k), img = c => `<img class="${c}" src="${printSrc(k)}" alt="" decoding="${old ? "sync" : "async"}"${p.at ? ` style="object-position:${esc(p.at)}"` : ""}>`;
  return `<figure class="plate${p.tall ? " tall" : ""}${old ? " lit done" : ""}"><button type="button" data-print="${esc(k)}" aria-label="${esc(p.by)}《${esc(shortTitle(p))}》，看整張畫和說明">${img("k")}${img("c")}</button><figcaption>${esc(p.by)}〈${esc(shortTitle(p))}〉</figcaption></figure>`;
}
// 載好才開始上色；動畫跑完就把墨線那層拿掉，捲動比較省力
document.addEventListener("load", e => {
  const i = e.target; if (i.tagName !== "IMG") return;
  i.classList.remove("gone"); if (i.matches(".plate .c")) i.closest(".plate").classList.add("lit");
}, true);
document.addEventListener("animationend", e => {
  if (e.animationName === "write") e.target.style.animation = "none";
  const f = e.animationName === "suri" && e.target.closest(".plate"); if (!f) return;
  f.classList.add("done"); inked.add($("[data-print]", f).dataset.print); store.set("inked", { on: inkedOn, k: [...inked] });
});
// 沒網路又沒存過的圖：收起來，看到的就是底下的紙，不會有破圖的符號。網路回來再載一次。有寫 alt 或自己會處理的（封面、整張畫、票券）不管
document.addEventListener("error", e => {
  const i = e.target; if (i.tagName !== "IMG" || i.alt || i.onerror) return;
  i.classList.add("gone"); const f = i.closest(".plate"); if (f) f.classList.remove("lit", "done");
}, true);
addEventListener("online", () => $$("img.gone").forEach(i => { i.src = i.src; }));
// 天色夠亮就用墨字，不夠亮用白字（相對亮度）
const isLight = h => [1, 3, 5].reduce((a, i, n) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return a + [.2126, .7152, .0722][n] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0) > .2;
// 染色：天色給日期列，紙色給整頁。沒有顏色的畫就用 style/base.css 的預設
const dye = (style, t) => { for (const [n, v] of [["sky", t && t[0]], ["paper", t && t[1]], ["on", t && (isLight(t[0]) ? "#0f151c" : "#fff")]]) style.setProperty("--p-" + n, v || ""); };
// 把這一頁的畫掛上去：畫換了才重放，順便把整頁染成那張畫的顏色，天空的圖給 .sky
function hang(id) {
  const pg = $("#" + id), sc = $(".scene", pg), k = printOf(id) || "";
  if (sc.dataset.k !== k) {
    sc.dataset.k = k; sc.innerHTML = plate(k); pg.classList.toggle("snow", id === "home" && !!(PRINTS[k] || {}).snow);
    const b = $(".plate button", sc); if (b) sizes.observe(b);
    dye(pg.style, TONES[k]); pg.style.setProperty("--img", TONES[k] ? `url("${new URL(skySrc(k), document.baseURI).href}")` : "none");
  }
  if (id === here) toneAll();
}
// 書頁外面的東西（視窗、手機最上面那一條）也跟著現在這一頁
function toneAll() {
  const t = TONES[here === "cover" ? BOOK.cover : isLeaf(here) ? printOf(here) : ""], dark = isDark();
  dye(root.style, t);
  $('meta[name="theme-color"]').content = here === "shelf" ? (dark ? "#141d28" : "#c9b48c") : dark && here !== "cover" ? "#0a1420" : t ? t[0] : "#164a7a";
}

/* ---------- 底色：紙色、夜色，或跟著手機的深色模式（index.html 開頭那一行也會看 book_look，才不會先閃一下亮的） ---------- */
const LOOKS = { day: "紙色", night: "夜色", auto: "跟著手機" }, dim = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => { const l = store.get("look", "day"); return l === "night" || (l === "auto" && dim.matches); };
function setLook() { root.classList.toggle("dark", isDark()); toneAll(); }
if (dim.addEventListener) dim.addEventListener("change", setLook);

// 天空要跟畫一樣高才接得起來：量畫的高度；電腦版的畫停在日期列下面，也量日期列。日期列剛出現、大小變了（手機轉橫），就捲到選的那天
const sizes = "ResizeObserver" in window ? new ResizeObserver(es => es.forEach(({ target: e }) => {
  const pg = e.closest(".page"); if (!pg || !e.offsetHeight) return;
  if (e.classList.contains("mm")) { if (e._w !== e.offsetWidth) { e._w = e.offsetWidth; Memo.fit(e); } return; } // 寬度變了才重排，不然會自己一直叫自己
  if (!e.classList.contains("rail")) { pg.style.setProperty("--ph", e.offsetHeight + "px"); return; }
  pg.style.setProperty("--rail", e.offsetHeight + "px");
  const b = $(".on", e); if (b) e.scrollLeft = b.offsetLeft - (e.clientWidth - b.offsetWidth) / 2;
})) : { observe() {} };

/* =========================================================
   直書標題：在「→ ＋ ・」的地方分欄，一欄比一欄低一點
   ========================================================= */
const parts = s => String(s ?? "").split(/\s*[・→＋+，、]\s*/).filter(Boolean);
const tcy = s => String(s).split(/(\d+)/).map(x => /^\d\d?$/.test(x) ? `<i class="tcy">${x}</i>` : esc(x)).join(""); // 兩位數以內橫著擠一格
function tate(s) {
  const ps = parts(s), long = Math.max(1, ...ps.map(x => x.length));
  const size = ps.length > 3 || long > 9 ? "s" : ps.length > 2 || long > 6 ? "m" : ps.length < 2 && long < 5 ? "xl" : "l";
  return `<span class="tate ${size}" aria-hidden="true">${ps.map((x, i) => `<span style="--i:${i}">${tcy(x)}</span>`).join("")}</span>`;
}

/* =========================================================
   標題字型：open.js 只載網站用得到的字。行程改了、多出新的字，就在這裡補那幾個字
   ========================================================= */
// 這本書自己的資料，有哪些地方用標題字型寫。tools/site.mjs 也用這一段來補 trips/list.js 的 font，所以裡面不能用到別的程式
const titleChars = (days, T, PL, G, PB) => {
  const of = (list, f) => Object.values(list || {}).map(f), first = x => x[0];
  const words = [T.cover.title, T.cover.sub, PL.home.name, PL.name, PL.langName, PL.money.sign, PL.homeMoney.sign, days.map(d => [d.title, of(d.items, it => it.text)]), of(PB.passes, p => p.name),
    of(T.groups, g => g.name), of(T.flights, f => f.who), of(T.airports, a => a.name), of(T.stays, s => s.name), of(T.taxi, x => x.label), of(T.PRINTS, p => (p.title || "").split("　").pop()),
    of(PL.phrases, first), of(PL.tips, first), of(PL.sos, s => s[0].length < 6 ? s[1] : ""), of(G.places, first), of(G.hills, first), of(G.rivers, first)].flat(9).join("");
  return [...new Set(words)].filter(c => /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Latn}\p{N}\p{P}\p{Sc}]/u.test(c)).join(""); // 表情符號、韓文、泰文，這套字型本來就沒有
};
const haveChars = new Set($$("link[data-font]").flatMap(l => [...decodeURIComponent((l.href.match(/[?&]text=([^&]*)/) || [])[1] || "")]));
async function addFont(text) {
  const miss = [...new Set(text)].filter(c => c > "\x7f" && /\S/.test(c) && !haveChars.has(c)).sort();
  if (!miss.length || !haveChars.size || !window.FontFace) return;
  miss.forEach(c => haveChars.add(c));
  try {
    const css = await (await fetchT(`https://fonts.googleapis.com/css2?family=Cactus+Classical+Serif&display=swap&text=${encodeURIComponent(miss.join(""))}`, {}, 12000)).text(), m = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/);
    // 可能補好幾次，每次都寫明是哪幾個字，後面補的才不會蓋掉前面的
    if (m) document.fonts.add(await new FontFace("Cactus More", `url(${m[1]})`, { unicodeRange: miss.map(c => "U+" + c.codePointAt(0).toString(16)).join(",") }).load());
  } catch { miss.forEach(c => haveChars.delete(c)); }
}
// 住宿、行程只放在手機的人（solo），裡面的字也不送出去
const moreFont = async () => { if (!(ON.secret && store.get("secret", null))) await addFont(titleChars(T.days, T, PL, GEO, PB)); };
