// 路線圖
"use strict";

/* =========================================================
   路線圖：把當天的地點畫成一張古地圖。河、山在 geo.js，全部在手機上畫，不用下載地圖
   ========================================================= */
const GEO = { places: [], stays: {}, hills: [], rivers: [], sea: "", ...window.GEO };
if (!GEO.at) { const [, lat, lon] = GEO.places[0] || [0, 0, 0]; GEO.at = [lat, lon, 11132 * Math.cos(lat * Math.PI / 180), 11095]; } // 原點和一度有幾格：沒寫就從第一個地點算
const bedAt = s => s.at || GEO.stays[s.name];
const geoXY = (lat, lon) => [(lon - GEO.at[1]) * GEO.at[2], (GEO.at[0] - lat) * GEO.at[3]]; // 十公尺一格，y 往南
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100; // 公里
// 這一項行程裡提到的地點，照文字裡出現的順序。交通和提醒不標
const placesIn = it => it.type === "move" || it.type === "note" ? [] : GEO.places.map(p => [Math.min(...p[3].split("|").map(w => (it.text.indexOf(w) + 1) || 999)), p]).filter(x => x[0] < 999).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const stayOn = date => { const g = group === "all" ? GIDS[0] : group; return T.stays.find(s => (s.nights || []).includes(date) && (!s.g || s.g.includes(g))); };
// 一天分成幾張圖：相隔 9 公里以內的算同一區。只有一個地點的區不另外畫，寫在別張圖的邊上
function mapScenes(d) {
  const items = dayItems(d), i = T.days.indexOf(d), stops = [], nodes = [];
  items.forEach(it => placesIn(it).forEach(([name, lat, lon]) => {
    if (stops.some(s => s.name === name)) return;
    const [x, y] = geoXY(lat, lon); stops.push({ name, x, y, it, q: `${lat},${lon}`, n: stops.length + 1 });
  }));
  if (!stops.length) return [];
  const beds = [...new Set([i && stayOn(T.days[i - 1].date), stayOn(d.date)].filter(Boolean))].filter(bedAt).map(s => { const [x, y] = geoXY(...bedAt(s)); return { name: "住宿", bed: true, x, y, q: s.map }; });
  [...stops, ...beds].forEach(p => { const near = nodes.filter(c => c.some(q => far(p, q) < 9)); const c = [p, ...near.flat()]; near.forEach(n => nodes.splice(nodes.indexOf(n), 1)); nodes.push(c); });
  const big = nodes.filter(c => c.filter(p => !p.bed).length > 1 || (c.length > 1 && far(c[0], c[1]) > 1)).sort((a, b) => Math.min(...a.map(p => p.n || 99)) - Math.min(...b.map(p => p.n || 99)));
  const lone = nodes.filter(c => !big.includes(c)).flat();
  return big.map((pts, k) => ({ pts, stops, edge: k ? [] : lone }));
}
// 兩個框重疊多少（框：[x, y, 寬, 高]；m 是要多留的空隙）
const over = (a, b, m = 0) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) + m);
const least = (xs, f) => xs.map(x => [f(x), x]).sort((p, q) => p[0] - q[0])[0];
const cjk = s => /^[\u2e80-\u9fff\uff00-\uffef]+$/.test(s);
// 直書：一個字一個位置，每種瀏覽器都一樣。英文橫著寫
const vText = (c, s, x, y, step) => cjk(s) ? `<text class="${c}" x="${[...s].map(() => x.toFixed(1)).join(" ")}" y="${[...s].map((_, i) => (y + i * step).toFixed(1)).join(" ")}">${esc(s)}</text>` : `<text class="${c}" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${esc(s)}</text>`;
function drawScene({ pts, stops, edge }, live, cur, line) {
  const W = 346, R = 9.5, PX = 50, PY = 44, xs = pts.map(p => p.x), ys = pts.map(p => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  // 比例：放得下全部的地點；地點不擠的話就縮小一點，看得到附近的河和山
  const tight = Math.min(...pts.flatMap((a, i) => pts.slice(i + 1).map(b => far(a, b)))) * 100;
  const k = Math.min((W - 2 * PX) / w, 360 / h, Math.max(.62, 34 / tight), 1.4), H = Math.round(Math.max(250, h * k + 2 * PY)), ox = W / 2 - (x0 + w / 2) * k, oy = H / 2 - (y0 + h / 2) * k;
  const at = (x, y) => [x * k + ox, y * k + oy], inside = (x, y, m) => x > m && x < W - m && y > m && y < H - m;
  pts.forEach(p => { [p.px, p.py] = at(p.x, p.y); });
  // 太近的稍微推開，號碼才不會疊在一起
  for (let r = 0; r < 5; r++) pts.forEach((a, i) => pts.slice(i + 1).forEach(b => { const dx = b.px - a.px, dy = b.py - a.py, l = Math.hypot(dx, dy) || 1, m = (22 - l) / 2 / l; if (m > 0) { a.px -= dx * m; a.py -= dy * m; b.px += dx * m; b.py += dy * m; } }));
  // 很遠的地點：照方向寫在圖的邊上，畫箭頭
  edge.forEach(p => { const [x, y] = at(p.x, p.y), dx = x - W / 2, dy = y - H / 2, t = Math.min((W / 2 - 22) / Math.abs(dx), (H / 2 - 22) / Math.abs(dy)); p.px = W / 2 + dx * t; p.py = H / 2 + dy * t; p.km = `${Math.round(Math.min(...pts.map(q => far(p, q))))} 公里`; p.ang = Math.atan2(dy, dx) * 180 / Math.PI; });
  // 名牌：試點的四周，挑跟別的名牌、點、圖的邊界最不打架的位置，大家輪流調整三次
  const all = [...pts, ...edge], dots = all.map(p => [p.px - R, p.py - R, 2 * R, 2 * R]), names = all.filter(p => !p.bed || p.km);
  names.forEach(p => { p.w = cjk(p.name) ? 21 : p.name.length * 7.6 + 12; p.h = cjk(p.name) ? p.name.length * 15.4 + 8 : 22; if (p.km) { p.w = Math.max(p.w, 34); p.h += 13; } });
  const sides = p => { const g = R + 3; return [[g, -10], [-g - p.w, -10], [g, 10 - p.h], [-g - p.w, 10 - p.h], [g, -p.h / 2], [-g - p.w, -p.h / 2], [-p.w / 2, g], [-p.w / 2, -g - p.h]].map(([a, b]) => [p.px + a, p.py + b, p.w, p.h]); };
  const clash = (b, p) => names.reduce((a, q) => a + (q !== p && q.box ? 4 * over(b, q.box, 3) : 0), 0) + dots.reduce((a, q, i) => a + (all[i] === p ? 0 : 3 * over(b, q, 2)), 0) + 40 * (Math.max(0, 8 - b[0]) + Math.max(0, b[0] + b[2] - W + 8) + Math.max(0, 8 - b[1]) + Math.max(0, b[1] + b[3] - H + 8));
  for (let r = 0; r < 3; r++) names.forEach(p => { p.box = least(sides(p), b => clash(b, p))[1]; });
  const busy = [...dots, ...names.map(p => p.box)], free = (w, h, at) => { const b = at.map(([x, y]) => [x, y, w, h]).find(b => !busy.some(q => over(b, q, 2))); if (b) busy.push(b); return b; };
  // 比例尺和北：挑空的角落放
  const bar = [.2, .5, 1, 2, 5, 10].find(v => v * 100 * k > 38) || 10, bl = bar * 100 * k, scale = free(bl + 56, 16, [[13, H - 25], [W - bl - 69, H - 25], [40, 11]]), north = free(12, 28, [[14, 12], [W - 26, 12], [W - 26, H - 40], [14, H - 62]]);
  // 山：跟點、名牌重疊就不畫
  let hills = "";
  GEO.hills.forEach(([n, lat, lon, z]) => {
    const [x, y] = at(...geoXY(lat, lon)), m = .72 + z * .2, b = [x - 21 * m, y - 13 * m, 42 * m, 17 * m], tb = [x - n.length * 5.5, y + 5 * m, n.length * 11, 13]; if (!inside(x, y, 18) || busy.some(q => over(b, q) > 24)) return;
    const named = inside(x, y + 5 * m, 14) && !busy.some(q => over(tb, q)); busy.push(b); if (named) busy.push(tb);
    hills += `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${m.toFixed(2)})"><path class="hl" d="M-21 4C-15 2-13-5-9-6-6-6-5-3-3-2 0-9 3-13 6-13 10-12 13-1 21 4Z"/><path class="hs" d="M6-12.5C5-8 7-5 6-1M9-9.5C9-6 11-3 11 0M-9-5.5C-10-3-8-1-9 1"/></g>${named ? `<text class="ht" x="${x.toFixed(1)}" y="${(y + 5 * m + 10).toFixed(1)}">${esc(n)}</text>` : ""}`;
  });
  // 河：先畫粗的墨線，再疊細一點的水色，看起來就是兩條岸
  const wide = { 1: [3.2, 1.8], 2: [6.4, 4.8], 3: [11, 9] }, water = j => GEO.rivers.map(([, z, p]) => `<path d="${p}" stroke-width="${wide[z][j]}"/>`).join("");
  // 走的順序：上一站連到下一站
  const on = stops.filter(p => all.includes(p)), way = line && on.length > 1 ? `<path class="way" d="${on.map((p, i) => `${i ? "L" : "M"}${p.px.toFixed(1)} ${p.py.toFixed(1)}`).join("")}"/>` : "";
  const trod = way ? on.slice(1).flatMap((p, i) => { const o = on[i], l = Math.ceil(Math.hypot(p.px - o.px, p.py - o.py) / 6); return Array.from({ length: l }, (_, t) => [o.px + (p.px - o.px) * t / l, o.py + (p.py - o.py) * t / l]); }) : [];
  // 河名：沿著河找空的地方寫，不要壓到河、虛線、點和名牌
  const flow = GEO.rivers.map(([n, z, p]) => {
    const q = p.match(/-?\d+/g).map(Number), out = []; let x = q[0], y = q[1], a = at(x, y);
    for (let i = 2; i < q.length; i += 2) { const b = at(x += q[i], y += q[i + 1]), l = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let t = 1; t <= l; t++) { const c = [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]; if (inside(...c, 0)) out.push(c); } a = b; }
    return { n, z, out, d: Math.min(999, ...out.map(([x, y]) => Math.min(...pts.map(p => Math.hypot(p.px - x, p.py - y))))) - 20 * z };
  }), wet = [...flow.flatMap(f => f.out), ...trod], named = new Set(), tags = [], most = Math.round(W * H / 29000);
  let rivers = "";
  // 離要去的地方近的先寫，圖小就少寫幾條
  flow.sort((a, b) => a.d - b.d).forEach(({ n, z, out }) => {
    if (named.has(n) || named.size >= most || out.length < 5) return;
    const hh = n.length * 12, g = 4 + z * 1.6, spots = out.filter((_, i) => i % 2).flatMap(([x, y]) => [0, 6, 12].flatMap(e => [[x + g + e, y - hh / 2, 12, hh], [x - g - e - 12, y - hh / 2, 12, hh]]).concat([[x - 6, y + g, 12, hh], [x - 6, y - g - hh, 12, hh]])).filter(b => b[0] > 9 && b[0] < W - 21 && b[1] > 9 && b[1] + hh < H - 9); if (!spots.length) return;
    const others = flow.filter(f => f.n !== n).flatMap(f => f.out), gap = (ps, b) => ps.reduce((m, [x, y]) => Math.min(m, Math.hypot(x - b[0] - 6, y - b[1] - hh / 2)), 999);
    const [c, b] = least(spots, b => busy.reduce((m, q) => m + over(b, q, 3), 0) + (gap(others, b) < gap(out, b) + 5 ? 30 : 0) + tags.reduce((m, q) => m + over(b, q, 16) * .02, 0) + 25 * wet.filter(([x, y]) => x > b[0] - 2 && x < b[0] + 14 && y > b[1] - 2 && y < b[1] + hh + 2).length + Math.hypot(b[0] - W / 2, b[1] - H / 2) * .02); if (c > 20) return;
    named.add(n); busy.push(b); tags.push(b); rivers += vText("rt", n, b[0] + 6, b[1] + 10, 12);
  });
  const linkOf = p => { const q = p.it && p.it.map || p.q; return live ? navUrl(q) : mapUrl(q); };
  const hit = p => `<a href="${linkOf(p)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><circle cx="${p.px.toFixed(1)}" cy="${p.py.toFixed(1)}" r="21"/></a>`; // 點很小，手指按在旁邊也算。墊在最下面，不會搶走隔壁的
  const mark = p => {
    const x = p.px.toFixed(1), y = p.py.toFixed(1), num = t => `<text class="dn" x="${x}" y="${(p.py + 4.2).toFixed(1)}">${t}</text>`, b = p.box, h = b && b[3] - (p.km ? 13 : 0);
    const dot = p.km ? `<path class="arr" transform="translate(${x},${y}) rotate(${p.ang.toFixed(0)})" d="M10 0-5-7-1 0-5 7Z"/>` : p.bed ? `<rect class="bed" x="${(p.px - 9).toFixed(1)}" y="${(p.py - 9).toFixed(1)}" width="18" height="18" rx="2"/>${num("宿")}` : `<circle class="dot" cx="${x}" cy="${y}" r="${R}"/>${num(p.n)}`;
    const mid = b && b[0] + b[2] / 2, tw = b && (cjk(p.name) ? 21 : b[2]);
    const tag = b ? `<rect class="tag" x="${(mid - tw / 2).toFixed(1)}" y="${b[1].toFixed(1)}" width="${tw}" height="${h.toFixed(1)}"/>${vText("tt", p.name, mid, b[1] + 16, 15.4)}${p.km ? `<text class="km" x="${mid.toFixed(1)}" y="${(b[1] + h + 11).toFixed(1)}">${p.km}</text>` : ""}` : "";
    return `<a href="${linkOf(p)}" target="_blank" rel="noopener"${cur && p.it === cur ? ` class="now"` : ""} aria-label="${p.n ? `第 ${p.n} 站，` : ""}${esc(p.name)}${p.km ? `，離這裡 ${p.km}` : ""}">${dot}${tag}</a>`;
  };
  return `<svg class="gmap" viewBox="0 0 ${W} ${H}" role="group" aria-label="路線圖"><svg x="5" y="5" width="${W - 10}" height="${H - 10}" viewBox="5 5 ${W - 10} ${H - 10}"><g transform="matrix(${k.toFixed(4)} 0 0 ${k.toFixed(4)} ${ox.toFixed(1)} ${oy.toFixed(1)})"><path class="sea" d="${GEO.sea}"/><g class="ra">${water(0)}</g><g class="rb">${water(1)}</g></g>${hills}${rivers}${way}</svg>
    <rect class="fr" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/><rect class="fr2" x="4.5" y="4.5" width="${W - 9}" height="${H - 9}"/>${north ? `<g class="nn" transform="translate(${north[0] + 6},${north[1]})"><path d="M0 0-4 9 0 7 4 9Z"/><text y="21">北</text></g>` : ""}
    ${scale ? `<g class="sc" transform="translate(${scale[0].toFixed(1)},${scale[1]})"><path d="M0 8h${bl.toFixed(1)}M0 4.5v7M${bl.toFixed(1)} 4.5v7"/><text x="${(bl + 6).toFixed(1)}" y="12">${bar < 1 ? `${bar * 1000} 公尺` : `${bar} 公里`}</text></g>` : ""}
    <g class="hits">${all.map(hit).join("")}</g>${[...edge, ...pts.filter(p => p.bed), ...pts.filter(p => !p.bed)].map(mark).join("")}</svg>`;
}
function openMap(i) {
  const d = T.days[i], inf = dayInfo(d), items = dayItems(d), sc = mapScenes(d), st = tripState(), live = st.idx === i && !st.before;
  const jn = placeNow(), nm = jn.getUTCHours() * 60 + jn.getUTCMinutes(), cur = live ? [...items].reverse().find(it => toMin(it.t) != null && toMin(it.t) <= nm) : null;
  // 看「全部」而各組走的不一樣：只標地點，不連線
  const mixed = group === "all" && items.some(it => itemGroups(it, d).length < GIDS.length);
  const step = (j, t) => T.days[j] ? `<button class="btn txt" data-map="${j}">${t} ${esc(T.days[j].date)}</button>` : "<span></span>";
  openSheet(`${sheetHead(brk(inf.title), `${esc(d.date)} 週${esc(d.dow)}　${sunText(d)}`)}
    ${sc.length ? sc.map(x => drawScene(x, live, cur, !mixed)).join("") : `<p class="empty">這天沒有要標在圖上的地方</p>`}
    <div class="mnav">${step(i - 1, "前一天")}${step(i + 1, "後一天")}</div>
    <p class="hint">${mixed ? "這天每組走的不一樣，選一組就會連出順序。" : "虛線是走的順序，不是實際的路。"}點地名會開 Google 地圖。</p>
    ${GEO.rivers.length || GEO.sea ? `<p class="src">河和海岸線：© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</p>` : ""}`);
}
