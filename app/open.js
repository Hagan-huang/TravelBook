// 打開書架上的哪一本：把那本的封面、字型、資料接進來。其他程式都排在這支後面
"use strict";
(() => {
  // 標題字型裡每一本都會用到的字；各本多出來的字在 trips/list.js。ODD：這套字型寫成古早的樣子、看起來像別的字，換一套
  const BASE = "!\"#$%&'()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~¥°–…⁠→−、〇「」・一七三上下不中主之乘九了二五交享京人今份休位住你保修個們備先入全八公六具出分划到券前助動北匯十午卡原去句只可司吃合名周和員哪單四回國圖在地報場多夜大天好字存安完定家宿封導小山川工市帳帶平年底店建張往待後念怎急息成我或所手才打抵拉排搭支放文料新旅日早明時晚書最會月有本李束架機步每比氣求沒河津海淀清準物狀率班現理由留登發的目直看知票私程空站第等算紀約組結絡給緊線置翻聯自至航船色花落著號行補裡要見覽訂記設話議買費資購走跟路車轉辦這通週進遊過達還邊都里金銀錄錢門開間關阪附降集離雪零電面頁順須餐首驗體麵麼點（）＋，：＝？";
  const ODD = "良";
  let ls = {}; try { ls = localStorage; } catch {}
  const all = window.BOOKS, by = id => all.find(b => b.id === id), root = document.documentElement;
  // 網址有寫（?trip=資料夾名稱）就照網址，沒寫就開上次看的。都沒有的話：只有一本就開那本，兩本以上先到書架挑（pick）
  // ?home= 是從主畫面打開的：iPhone 的主畫面跟 Safari 分開存，第一次打開不記得看過哪本，就開加到主畫面那時候看的
  const q = new URLSearchParams(location.search);
  // 在 LINE 裡點連結，會用 LINE 自己的瀏覽器打開：不能離線、不能加到主畫面，登入和票券也留不住。第一次打開就請 LINE 改用手機的瀏覽器
  // （developers.line.biz/en/docs/line-login/using-line-url-scheme）。已經在這裡看過、存過東西的就不換，才不會突然找不到
  if (/\bLine\//.test(navigator.userAgent) && !q.has("openExternalBrowser") && !ls.book_last) location.replace(`?${location.search ? location.search.slice(1) + "&" : ""}openExternalBrowser=1${location.hash}`);
  const asked = by(q.get("trip")) || by(ls.book_last) || by(q.get("home"));
  // 一個人的旅行（solo）不擺在別人的書架上：這支手機用連結打開過，才看得到
  const shown = window.SHOWN = all.filter(b => !b.solo || b === asked || ls[b.id + "_opened"]), pick = !asked && shown.length !== 1;
  // 先挑正在旅行的，再來是最快要出發的，最後是剛回來的
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const near = b => b.to < today ? 2e13 - Date.parse(b.to) : b.from > today ? Date.parse(b.from) : 0;
  const B = window.BOOK = asked || [...shown].sort((a, b) => near(a) - near(b))[0] || all[0], dirOf = b => `trips/${b.id}/`;
  B.dir = dirOf(B);
  window.filesOf = b => ["trip", "place", "itin", "prices", "geo", "coast"].map(f => `${dirOf(b)}${f}.js?v=${window.APP_VER.slice(1)}`);
  B.files = filesOf(B);
  if (!pick) document.title = `${B.title}｜${B.when}`; // 停在書架上的時候就是「旅遊書」

  // 剛剛才用過（旅行中：今天看過封面了）就不放封面，直接進去；同一天再看到封面、從書架挑過來的，就不重播上色。時間由 start.js 的 leave 記
  let from = ""; try { from = sessionStorage.book_pick || ""; sessionStorage.removeItem("book_pick"); } catch {}
  const now = Date.now();
  if (pick) root.classList.add("pick"); else if (from) root.classList.add("calm"); else if (now < +ls[B.id + "_skip"]) root.classList.add("nocover"); else if (now < +ls[B.id + "_still"]) root.classList.add("calm");
  // 封面：直的畫面用「名稱.webp」，橫的用「名稱-f.webp」（整張）。兩層疊在一起，k 是墨線，c 是顏色
  const wide = matchMedia("(min-aspect-ratio:1/1)"), src = full => `${B.dir}images/prints/${B.cover}${full ? "-f" : ""}.webp`, pic = (c, alt) => `<img class="${c}" src="${src(wide.matches)}" alt="${alt}" onerror="coverAlt(this)">`;
  // 沒有網路，這個方向的那張又沒存過：用另一張。兩張都沒有就先收起來，不要出現破掉的圖
  window.coverAlt = img => { if (img.dataset.alt) { img.style.display = "none"; return; } img.dataset.alt = 1; img.src = src(!wide.matches); };
  // 手機轉了方向：那個方向的畫載好了才換上去，載不到就繼續用原來的，不會空白
  B.fit = () => {
    const l = document.querySelectorAll("#cover .cv-art img"), want = src(wide.matches), i = new Image(); if (!l.length || l[0].getAttribute("src") === want) return;
    i.onload = () => { if (want === src(wide.matches)) l.forEach(x => { delete x.dataset.alt; x.style.display = ""; x.src = want; }); }; i.src = want;
  };
  const refit = () => { if (document.querySelector("#cover.on")) B.fit(); };
  if (wide.addEventListener) wide.addEventListener("change", refit);
  addEventListener("online", refit); // 網路回來：剛才沒有的那張補上
  B.open = () => { document.querySelector("#cover .cv-art").innerHTML = pic("k", "") + pic("c", B.alt); B.open = null; };
  if (!pick) B.open(); // 要先挑書的時候，挑到這本才下載封面
  root.style.setProperty("--cv", `url("${new URL(`${B.dir}images/sky/${B.cover}.webp`, document.baseURI).href}")`);
  if (B.at) { root.style.setProperty("--cva", B.at[0]); root.style.setProperty("--cvb", B.at[1]); }

  // 標題和地名用仙人掌明體（保留傳統字形的明體），只下載用得到的字：整套要 1 MB 以上，這樣大約 0.1 MB。
  // 之後行程多了新的字，print.js 的 moreFont 會自己補。內文用手機內建的黑體，不用下載。media="print"：先不擋住畫面，載好才套用
  const font = (name, text) => {
    const l = document.createElement("link"); l.dataset.font = ""; l.rel = "stylesheet"; l.crossOrigin = "anonymous"; l.media = "print"; l.onload = () => { l.media = "all"; };
    l.href = `https://fonts.googleapis.com/css2?family=${name}&text=${encodeURIComponent([...new Set(text)].sort().join(""))}&display=swap`; document.head.append(l);
  };
  font("Cactus+Classical+Serif", BASE + B.font); font("Noto+Serif+TC", ODD);

  // 拿不到這本的資料（沒有網路、手機裡也沒存過）：在封面上說一聲，也要能回到剛才那本
  window.noBook = () => {
    const at = s => document.querySelector("#cover " + s), back = ls.book_last && ls.book_last !== B.id;
    root.classList.remove("pick", "nocover"); at(".cv-t").innerHTML = `<span class="tate"><span>${B.title.replace(/\s*\d+\s*天.*$/, "")}</span></span>`;
    at(".cv-go").innerHTML = `<p class="jumpto">這本還沒有存進這支手機，要有網路才打得開。</p><div class="cv-b">${back ? `<button class="enter" onclick="location.href='./'">上一本</button>` : ""}<button class="enter pri" onclick="location.reload()">再試一次</button></div>`;
  };
  // 這本的資料要比其他程式先跑完，所以直接寫進網頁裡，瀏覽器會照順序等它
  document.write(B.files.map(f => `<script src="${f}"></${"script"}>`).join("") + `<script>window.TRIP&&window.PLACE||noBook()</${"script"}>`);
})();
