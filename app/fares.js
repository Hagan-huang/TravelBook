// 交通和門票：每一項多少錢、一日券划不划算（價格在 prices.js）
"use strict";

/* ---------- 價格：價格簿（prices.js）跟著行程文字走，每天自動比較單買和一日券 ---------- */
const PB = window.PRICES || { rules: [], passes: [] };
// 備註裡的價錢，例如「約 ¥500」
const SIGN = CUR.sign.replace(/[$.*+?^{}()|[\]\\]/g, "\\$&");
const inNote = new RegExp(`(約\\s*)?${SIGN}\\s?([\\d,]+(?:\\.\\d+)?)`), onlyPrice = new RegExp(`^\\s*(約\\s*)?${SIGN}[\\d,.]+\\s*$`);
// 給這一項找價格：先查價格簿，沒有的話景點／吃的可以用備註裡的價錢（交通的備註常常是票券建議，不拿來用）
function priceOf(it) {
  const tx = String(it.text || "");
  const r = PB.rules.find(r => r.has.every(h => tx.includes(h)) && (!r.mode || r.mode === it.mode));
  if (r) return { parts: r.parts, rule: true };
  if (it.type === "spot" || it.type === "food") {
    const m = String(it.note || "").match(inNote);
    if (m && !/日券|周遊/.test(it.note)) return { parts: [{ op: "in", cost: +m[2].replace(/,/g, ""), est: !!m[1] || /約/.test(it.note) }] };
    return null;
  }
  return null;
}
const needsPrice = it => PB.rules.length > 0 && it.type === "move" && !["飛機", "步行"].includes(it.mode);
// 備註裡「買哪張票」的建議交給下方自動計算，避免行程改了以後建議過期。價格簿沒有一日券的話就不會算，備註照原樣留著
const PASSY = ["一日券", "1日券", ...(PB.skip || [])];
const cleanNote = n => !PB.passes.length ? String(n || "") : String(n || "").split("；").filter(s => !PASSY.some(w => s.includes(w))).join("；");
// 行程右邊的價錢；有明細的可以點開
function priceTag(p) {
  if (!p || !p.parts.length) return { tag: "", more: "" };
  const sum = p.parts.reduce((a, x) => a + x.cost, 0), est = p.parts.some(x => x.est), txt = `${est ? "約 " : ""}${fmtJ(sum)}`;
  if (!p.parts.some(x => x.label)) return { tag: `<span class="pchip">${txt}</span>`, more: "" };
  return {
    tag: `<button class="pchip" aria-expanded="false" aria-label="${txt}，看怎麼算的">${txt}</button>`,
    more: `<div class="pbrk" hidden>${p.parts.map(x => `<div><span>${esc(x.label || "")}</span><b>${x.est ? "約 " : ""}${fmtJ(x.cost)}</b></div>`).join("")}</div>`
  };
}
// 一天的交通＋門票：單買 vs 最多兩張一日券的所有組合
function dayCost(d, items) {
  const we = /[六日]/.test(d.dow || ""), parts = [], missing = [];
  items.forEach(it => {
    const p = priceOf(it);
    if (p) parts.push(...p.parts); else if (needsPrice(it)) missing.push(it.text);
  });
  const trans = parts.filter(x => x.op !== "in"), tix = parts.filter(x => x.op === "in");
  const single = parts.reduce((a, x) => a + x.cost, 0);
  const key = x => x.op === "in" ? "in:" + (x.id || "") : x.op;
  const P = PB.passes.map(p => ({ ...p, price: we && p.costWE ? p.costWE : p.cost }));
  const combos = [];
  P.forEach((a, i) => { combos.push([a]); P.slice(i + 1).forEach(b => combos.push([a, b])); });
  const opts = combos.map(cb => {
    const cov = new Set(cb.flatMap(p => p.covers));
    const used = cb.every(p => parts.some(x => p.covers.includes(key(x))));
    const rest = parts.filter(x => !cov.has(key(x))).reduce((a, x) => a + x.cost, 0);
    // 顯示用：只看交通（＋這張券剛好包含的門票），沒包含的門票兩邊一樣，不列進來
    const base = parts.filter(x => x.op !== "in" || cov.has(key(x))).reduce((a, x) => a + x.cost, 0);
    const restT = parts.filter(x => x.op !== "in" && !cov.has(key(x))).reduce((a, x) => a + x.cost, 0);
    const pay = cb.reduce((a, p) => a + p.price, 0);
    return { cb, used, rest: restT, base, pay, total: pay + rest, show: pay + restT };
  }).filter(o => o.used).sort((a, b) => a.total - b.total);
  return { trans: trans.reduce((a, x) => a + x.cost, 0), tix: tix.reduce((a, x) => a + x.cost, 0), single, best: opts[0], alt: opts[1], missing, est: parts.some(x => x.est) };
}
function costCard(d, items) {
  if (!PB.rules.length) return "";
  // 看「全部」而各組行程不同時，加在一起不是任何一個人的花費
  if (group === "all" && items.some(it => itemGroups(it, d).length < GIDS.length)) return `<section class="cost"><h3 class="sec">交通和門票</h3><p class="hint">這天每組走的不一樣，選一組就會算出每個人的花費。</p></section>`;
  const c = dayCost(d, items);
  if (!c.single && !c.missing.length) return "";
  const nm = cb => cb.map(p => esc(p.name)).join(" ＋ ");
  let adv;
  if (c.best && c.best.total < c.single) {
    const b = c.best, buy = b.cb.map(p => esc(p.buy || "")).filter(Boolean).join("；");
    adv = `<div class="pc-best"><b>買 ${nm(b.cb)}</b><p>${b.cb.map(p => fmtJ(p.price)).join("＋")}${b.rest ? ` ＋ 其他交通單買 ${fmtJ(b.rest)}` : ""} ＝ ${fmtJ(b.show)}（全部單買 ${fmtJ(b.base)}），<em>省 ${fmtJ(c.single - b.total)}</em></p>${buy ? `<p>${buy}</p>` : ""}</div>` +
      (c.alt ? `<p class="hint">次好：${nm(c.alt.cb)}，${c.alt.total === c.single ? "跟單買一樣" : c.alt.total < c.single ? `省 ${fmtJ(c.single - c.alt.total)}` : `比單買多 ${fmtJ(c.alt.total - c.single)}`}</p>` : "");
  } else {
    const b = c.best, d0 = b ? b.total - c.single : 0;
    adv = `<div class="pc-best plain"><b>單買最划算</b><p>${b ? `${nm(b.cb)} ${fmtJ(b.pay)}，${d0 ? `比單買多 ${fmtJ(d0)}` : "跟單買一樣，買不買都行"}` : "這天沒有適用的一日券"}</p></div>`;
  }
  const miss = c.missing.length ? `<p class="pc-miss">還有 ${c.missing.length} 項沒有價格：${c.missing.map(esc).join("、")}</p>` : "";
  return `<section class="cost"><h3 class="sec">交通和門票<small>一個人${c.est ? "，含估計" : ""}</small></h3>
    <dl class="cost-n"><div><dt>交通</dt><dd>${fmtJ(c.trans)}</dd></div><div><dt>門票</dt><dd>${fmtJ(c.tix)}</dd></div><div><dt>合計</dt><dd>${fmtJ(c.single)}</dd></div></dl>
    ${adv}${miss}<p class="src">票價查於 ${esc(PB.checked || "")}，行程改了會自動重算</p></section>`;
}
