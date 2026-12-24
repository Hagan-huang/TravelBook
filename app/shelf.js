// 書架：一趟旅行一本，照年份排
"use strict";

const bookName = b => b.title.replace(/\s*\d+\s*天.*$/, ""); // 書名籤上只寫地方，幾天幾夜寫在日期旁邊
// 現在看的是這一本：下次打開網站直接到它；一個人的旅行打開過，也會留在這支手機的書架上。加到主畫面的話，也是先到它
let kept = false;
function remember() {
  if (kept) return; kept = true; $("link[rel=manifest]").href = BOOK.dir + "manifest.webmanifest";
  try { localStorage.book_last = BOOK.id; localStorage[BOOK.id + "_opened"] = "1"; } catch {}
}
// 這本現在怎麼樣：還沒去、正在旅行、去過了。打開的這本照自己的班機算，其他的只看日期
function bookSays(b) {
  const day = s => Math.round((Date.parse(s) - Date.parse(today())) / 864e5), st = b === BOOK ? tripState() : null;
  if (st ? st.before : day(b.from) > 0) { const n = st ? st.days : day(b.from); return n > 1 ? `還有 ${n} 天` : n === 1 ? "明天出發" : "今天出發"; }
  if (st ? !st.after : day(b.to) >= 0) return `旅行中，第${cn(st ? st.idx + 1 : 1 - day(b.from))}天`;
  let n = 0; try { n = Object.keys(JSON.parse(localStorage.getItem(b.id + "_memo")) || {}).length; } catch {}
  return n ? `去過了，留念 ${n} 天` : "去過了";
}
function drawShelf() {
  const years = [];
  [...SHOWN].sort((a, b) => b.from.localeCompare(a.from)).forEach(b => { const y = b.from.slice(0, 4), g = years.find(x => x[0] === y); if (g) g[1].push(b); else years.push([y, [b]]); });
  const book = b => {
    const say = bookSays(b), name = bookName(b);
    return `<li><button class="bk" data-book="${esc(b.id)}" style="--board:${esc(b.board || "#23405e")};--n:${name.length}" aria-label="《${esc(b.title)}》${esc(b.when)}，${say}"><img src="trips/${esc(b.id)}/images/small/${esc(b.cover)}-c.webp" alt=""><span class="bk-t">${tcy(name)}</span></button>
      <p class="bk-n"><b>${say}</b><span>${esc(b.when.replace(/^\d{4}\./, ""))}</span></p></li>`;
  };
  $("#shelf").classList.toggle("one", SHOWN.length < 2);
  put($("#shelf"), `<div class="sh-in"><h2>書架</h2><p>${years.length ? "一趟旅行一本，點書翻開。" : "這裡還沒有書。"}</p>${years.map(([y, bs]) => `<section><h3>${y}</h3><ul class="bks">${bs.map(book).join("")}</ul></section>`).join("")}${navigator.standalone ? `<p class="sh-add"><button class="btn txt" data-link>貼連結，打開新的一本</button></p>` : ""}</div>`);
  addFont(SHOWN.map(bookName).join("")); // 別本的書名，字型裡不一定有
}
// 翻開一本。不是現在這本的話，網頁重新打開那本的封面
function openBook(id) {
  if (id === BOOK.id && ORDER.includes("cover")) return turnTo("cover");
  try { sessionStorage.book_pick = "1"; localStorage.removeItem(id + "_skip"); } catch {}
  location.href = "?trip=" + encodeURIComponent(id);
}
// iPhone 從主畫面打開的時候沒有網址列，在別的地方點連結也只會開 Safari。一個人的旅行要從這裡貼上連結，才會出現在書架上
function openLink() {
  openSheet(`${sheetHead("打開新的一本", "一個人的旅行不擺在書架上，貼上它的連結就會出現")}<form id="linkForm"><input class="in" name="u" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="連結" placeholder="貼上連結"><p class="neg mt" role="alert"></p><button class="btn pri full" type="submit">打開</button></form>`);
  $("#linkForm input").focus();
}
function initShelf() {
  $("#shelf").addEventListener("click", e => { const b = e.target.closest("[data-book]"); if (b) openBook(b.dataset.book); else if (e.target.closest("[data-link]")) openLink(); });
  document.addEventListener("submit", e => {
    if (e.target.id !== "linkForm") return; e.preventDefault();
    const u = e.target.elements.u.value.trim(), id = (u.match(/[?&](?:trip|home)=([\w-]+)/) || [])[1] || u, b = BOOKS.find(x => x.id === id);
    if (b) openBook(b.id); else $("[role=alert]", e.target).textContent = u ? "找不到這本。看看連結有沒有貼完整；剛放上網的書，把 App 關掉再打開一次才會有。" : "先貼上連結。";
  });
}
