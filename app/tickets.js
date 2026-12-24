// 票券
"use strict";

/* =========================================================
   票券：訂位截圖、QR 碼、編號。圖存在這支手機裡，不會上傳，沒有網路也打得開
   ========================================================= */
const Tix = {
  list: [], // [{ id, name, date, memo, img }]
  box: Box("tix-" + BOOK.id),
  of(date) { return this.list.filter(t => t.date === date); },
  // 存進手機。空間滿了就維持原來的樣子，回傳 false
  save(list) { const ok = store.set("tix", list); if (ok) this.list = list; redraw(); return ok; },
  async add(f) {
    const v = n => f.elements[n].value.trim(), file = f.elements.file.files[0], t = { id: uid(), name: v("name"), date: v("date"), memo: v("memo"), img: !!file };
    if (!t.name) { toast("先寫這是什麼票"); f.elements.name.focus(); return; }
    const b = $("button[type=submit]", f); b.classList.add("busy");
    try {
      // 長邊縮到 1800，QR 碼還是掃得到，不佔空間
      if (file) await this.box.put(t.id, await (await withPhoto(file, im => toJpeg(im, 1800, .88))).blob.arrayBuffer());
      if (!this.save([...this.list, t])) { this.box.drop(t.id); b.classList.remove("busy"); return; }
      toast("存好了"); keepData(); openTix(t.date);
    } catch { b.classList.remove("busy"); toast("這張圖存不進去，換一張截圖試試"); }
  },
  remove(id) {
    const at = this.list.findIndex(t => t.id === id), t = this.list[at]; if (!t) return;
    this.save(this.list.filter(x => x !== t)); openTix(t.date);
    // 可以復原的時間過了，才把圖真的刪掉
    const kill = setTimeout(() => { if (t.img) this.box.drop(id); }, 9000);
    toast(`刪掉了「${t.name}」`, ["復原", () => { clearTimeout(kill); this.save([...this.list.slice(0, at), t, ...this.list.slice(at)]); openTix(t.date); }]);
  }
};
hold(() => { Tix.list = store.load("tix", []); });
// iPhone 的 Safari 和主畫面打開的網站是分開存的，兩邊互相看不到
const inSafari = /iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone;
const tixWhen = t => { const d = T.days.find(x => x.date === t.date); return d ? `${d.date} 週${d.dow}` : "不分日期"; };
// 列表：date 那天的排最前面，其他照日期，不分日期的在最後
function tixRows(date) {
  const near = t => { const i = T.days.findIndex(d => d.date === t.date); return date && t.date === date ? -1 : i < 0 ? 99 : i; }, L = [...Tix.list].sort((a, b) => near(a) - near(b));
  return L.map(t => `<button class="phr" data-tix="${esc(t.id)}"><span class="tn">${esc(t.name)}</span><span class="zh">${tixWhen(t)}${t.memo ? `，${esc(t.memo)}` : ""}</span></button>`).join("") || `<p class="empty">還沒有存。訂位確認信、QR 碼先截圖存進來，到現場就不用翻信箱。</p>`;
}
function openTix(date = "") {
  keepAwake(false);
  openSheet(`${sheetHead("票券", "只存在這支手機，沒有網路也打得開")}
    <div id="tixRows" data-date="${esc(date)}">${tixRows(date)}</div>
    <form id="tixForm" class="box mt"><h3 class="shs">存一張</h3>
      ${inSafari ? `<p class="hint">iPhone 請先把網站加到主畫面，從主畫面打開再存。在 Safari 裡存的，主畫面那邊看不到。</p>` : ""}
      <label class="fld"><span>這是什麼</span><input class="in" name="name" maxlength="40" placeholder="例如：${esc((PL.eg || [])[1] || "來回車票")}" autocomplete="off"></label>
      <label class="fld"><span>哪一天用</span><select class="in" name="date"><option value="">不分日期</option>${T.days.map(d => `<option value="${esc(d.date)}"${d.date === date ? " selected" : ""}>${esc(d.date)} 週${esc(d.dow)}</option>`).join("")}</select></label>
      <label class="fld"><span>編號或備註</span><input class="in" name="memo" maxlength="120" placeholder="例如：預約編號、幾點集合" autocomplete="off"></label>
      <div class="row2"><label class="btn"><span id="tixName2">選照片或截圖</span><input id="tixFile" name="file" type="file" accept="image/*" class="vh"></label><button class="btn pri" type="submit">存起來</button></div>
      <p class="hint mt">PDF 要先截圖。畫面會動、要登入才看得到的電子票不能用截圖進場，那種還是要開原本的 App。</p>
    </form>`);
}
let tixUrl = "";
async function showTix(id) {
  const t = Tix.list.find(x => x.id === id); if (!t) return;
  openSheet(`<div class="tixv"><h3>${esc(t.name)}</h3><p class="zh">${tixWhen(t)}</p>${t.memo ? `<p class="memo-n">${esc(t.memo)}</p>` : ""}${t.img ? `<img alt="${esc(t.name)}的截圖">` : ""}
    <div class="row2"><button class="btn" data-tool="tix">回列表</button><button class="btn txt" data-tixdel="${esc(id)}">刪除</button><button class="btn xx-t">關閉</button></div></div>`, true);
  keepAwake(true);
  if (!t.img) return;
  try { const b = await Tix.box.get(id); URL.revokeObjectURL(tixUrl); const im = $(".tixv img"); if (b && im) im.src = tixUrl = URL.createObjectURL(new Blob([b], { type: "image/jpeg" })); else if (im) im.replaceWith("圖不見了，可能是瀏覽器清掉了，要重新存一次"); }
  catch { toast("圖讀不出來"); }
}
function initTix() {
  document.addEventListener("submit", e => { if (e.target.id === "tixForm") { e.preventDefault(); Tix.add(e.target); } });
  document.addEventListener("change", e => { if (e.target.id === "tixFile") $("#tixName2").textContent = e.target.files[0] ? "選好了，換一張" : "選照片或截圖"; });
}
