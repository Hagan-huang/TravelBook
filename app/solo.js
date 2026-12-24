// 一個人旅行：報平安、給醫護看的緊急卡、只存在手機的私人資料
"use strict";

/* ---------- 報平安：今天去哪、今晚住哪，一鍵傳給家人 ---------- */
function safeText() {
  const st = tripState(), d = T.days[st.idx >= 0 ? st.idx : st.before ? 0 : T.days.length - 1], s = stayOn(d.date);
  return [`${d.date} 週${d.dow} ${dayInfo(d).title}`, ...dayItems(d).filter(it => it.type === "spot" || it.type === "food").map(it => `${it.t} ${it.text}`),
    s ? `今晚住 ${s.name}\n${s.addr}${s.ja && s.ja.tel ? `\n電話 ${s.ja.tel}` : ""}` : ""].filter(Boolean).join("\n");
}
function openSafe() {
  openSheet(sheetHead("報平安", "今天的行程和住處，傳給家人") + `<textarea class="in" id="safeTx" rows="11" aria-label="要傳的內容">${esc(safeText())}</textarea>
    <p class="hint mt">可以先改再傳。位置要按了才會加，網站不會自己送出去。</p>
    <div class="row2 mt"><button class="btn pri" data-safe="send">傳給家人</button><button class="btn" data-safe="pos">加上我的位置</button></div>`);
}
async function sendSafe() {
  const text = $("#safeTx").value.trim(); if (!text) return;
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text); toast("已經複製，貼到 LINE 就好");
  } catch (e) { if (e && e.name !== "AbortError") toast("沒辦法分享，請長按文字自己複製"); }
}
function addPos(b) {
  if (!navigator.geolocation) return toast("這支手機沒辦法定位");
  b.disabled = true; b.textContent = "定位中";
  const end = msg => { b.disabled = false; b.textContent = "加上我的位置"; if (msg) toast(msg); };
  navigator.geolocation.getCurrentPosition(p => {
    const t = $("#safeTx"); end(); if (!t) return;
    t.value = t.value.replace(/\n?我現在在這裡：.*$/m, "").trimEnd() + `\n我現在在這裡：${mapUrl(p.coords.latitude.toFixed(5) + "," + p.coords.longitude.toFixed(5))}`;
  }, () => end("拿不到位置，看一下手機的定位有沒有打開"), { timeout: 12000, maximumAge: 6e4 });
}

/* ---------- 緊急卡：當地文字的標題，內容自己填。只存在這支手機 ---------- */
const CARD = PL.card || { title: ["緊急時請看這張", ""], name: ["姓名", ""], blood: ["血型", ""], allergy: ["過敏、病史、正在吃的藥", ""], contact: ["緊急聯絡人和電話", ""], insure: ["旅遊保險公司和電話", ""] };
const CARD_KEYS = ["name", "blood", "allergy", "contact", "insure"], CARD_TIP = { name: "照護照寫英文", blood: "例如 O 型 Rh+", allergy: "藥名寫英文最好懂", contact: "例如 Mom +886 912-345-678", insure: "保單號碼也可以寫" };
const cardFilled = () => { const c = store.get("card", {}); return CARD_KEYS.some(k => c[k]); };
function openCard() {
  const c = store.get("card", {});
  openSheet(sheetHead("緊急卡", "只存在這支手機，不會上傳") + `<form id="cardForm">${CARD_KEYS.map(k => `<label class="fld"><span>${esc(CARD[k][1] || CARD[k][0])}</span><input class="in" name="${k}" maxlength="160" autocomplete="off" value="${esc(c[k] || "")}" placeholder="${esc(CARD_TIP[k])}"></label>`).join("")}
    <button class="btn pri wide mt">存起來</button></form>`);
}
function showCard() {
  const c = store.get("card", {});
  openSheet(`<div class="driver ecard"><div class="ec-t" lang="${PL.lang}">${esc(CARD.title[0])}</div>${CARD.title[1] ? `<div class="zh">（${esc(CARD.title[1])}）</div>` : ""}
    <dl>${CARD_KEYS.filter(k => c[k]).map(k => `<div><dt lang="${PL.lang}">${esc(CARD[k][0])}${CARD[k][1] ? `<small lang="zh-Hant">${esc(CARD[k][1])}</small>` : ""}</dt><dd>${esc(c[k])}</dd></div>`).join("")}</dl>
    <div class="row2"><button class="btn" data-safe="edit">修改</button><button class="btn xx-t">關閉</button></div></div>`, true);
  keepAwake(true);
}

/* ---------- 私人資料：住宿、航班、試算表網址。檔案由 trips/這本/private.json 傳到手機 ---------- */
function drawSecret() {
  const has = store.get("secret", null);
  $("#secretBox").innerHTML = `<h3 class="sec">私人資料</h3>${has
    ? `<p>住宿 ${T.stays.length} 間、航班 ${T.flights.length} 筆，只存在這支手機，網站上沒有。</p><div class="row2 mt"><button class="btn sm" data-safe="pick">換一份</button><button class="btn txt sm" data-safe="drop">刪掉</button></div>`
    : `<p>住宿和航班不放在網站上，免得別人有網址就看得到。把 private.json 傳到這支手機，再從這裡選它。</p><button class="btn mt" data-safe="pick">選檔案</button>`}<input type="file" id="secretFile" accept="application/json,.json" hidden>`;
}
function initSolo() {
  if (!ON.safe && !ON.secret) return;
  if (ON.secret) drawSecret();
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-safe]"); if (!b) return;
    const k = b.dataset.safe;
    if (k === "send") sendSafe(); else if (k === "pos") addPos(b); else if (k === "edit") openCard(); else if (k === "pick") $("#secretFile").click();
    else if (k === "drop" && confirm("刪掉這支手機上的住宿和航班？檔案還在的話，可以再放一次。")) { store.set("secret", null); location.reload(); }
  });
  document.addEventListener("submit", e => {
    if (e.target.id !== "cardForm") return;
    e.preventDefault(); const c = {}; CARD_KEYS.forEach(k => { c[k] = e.target.elements[k].value.trim(); });
    if (!store.set("card", c)) return; // 沒有存進去：寫好的還留著
    cardFilled() ? showCard() : closeSheet(); toast("存好了");
  });
  document.addEventListener("change", async e => {
    if (e.target.id !== "secretFile" || !e.target.files[0]) return;
    let d; try { d = JSON.parse(await e.target.files[0].text()); } catch { return toast("這個檔案打不開，要選 private.json"); }
    if (!d || d.book !== BOOK.id) return toast(d && d.book ? `這份是另一本「${d.book}」的` : "這不是私人資料檔");
    if (store.set("secret", d)) location.reload();
  });
}
