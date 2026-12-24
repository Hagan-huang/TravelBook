// 做出測試用的副本：t_demo（沒接試算表）、t_r（接假的試算表）、t_old 和 t_new（同一份，版本號一舊一新，測換版）
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { HERE, TESTS } from "./lib.mjs";
const ROOT = join(TESTS, ".."), SKIP = /^(\.git|tools|tests|apps-script|README\.md)/;
for (const [d, url, ver] of [["t_demo", ""], ["t_r", "http://localhost:PORT2/exec"], ["t_old", null, "2026129900"], ["t_new", null, "2026129901"]]) {
  const to = join(HERE, d); rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
  for (const f of readdirSync(ROOT)) if (!SKIP.test(f)) cpSync(join(ROOT, f), join(to, f), { recursive: true });
  for (const b of readdirSync(join(to, "trips"))) { const f = join(to, "trips", b, "trip.js"); try { if (url != null) writeFileSync(f, readFileSync(f, "utf8").replace(/SHEET_URL: "[^"]*"/, `SHEET_URL: "${url}"`).replace("  people: 8,", "  people: 8, use: { account: true },")); } catch {} }
  if (ver) for (const f of ["index.html", "sw.js"]) { const p = join(to, f); writeFileSync(p, readFileSync(p, "utf8").replace(/(\?v=|APP_VER="v|V = ")\d{10}/g, "$1" + ver)); }
}
// t_solo：同一份行程改成一個人走，住宿、航班搬到 solo-private.json（放在網站資料夾外面）。t_bare：只有行程，價格、地圖、天氣、會話都沒填
for (const d of ["t_solo", "t_bare"]) {
  const to = join(HERE, d), dir = join(to, "trips", "2027-kansai"); rmSync(to, { recursive: true, force: true }); cpSync(join(HERE, "t_demo"), to, { recursive: true });
  const load = f => { const w = {}; new Function("window", readFileSync(join(dir, f), "utf8"))(w); return w; }, save = (f, k, v) => writeFileSync(join(dir, f), `window.${k} = ${JSON.stringify(v)};\n`);
  const T = load("trip.js").TRIP, I = load("itin.js").ITIN_SNAPSHOT, P = load("place.js").PLACE, G = T.groups[0], bare = d === "t_bare", squash = x => String(x).replace(/\s/g, "");
  const mine = x => !x.g || [].concat(x.g).some(g => String(g).split(/[、,，;；]+/).some(y => squash(y) === squash(G.name) || y.trim() === G.id));
  const own = { book: "2027-kansai", stays: T.stays.filter(mine).map(({ g, ...s }) => s), flights: T.flights.filter(mine).map(({ g, pax, who, ...f }) => f), flightDates: T.flightDates, airports: T.airports };
  T.people = 1; delete T.use; for (const k of ["groups", "stays", "flights", "flightDates", "airports"]) delete T[k];
  I.items = I.items.filter(mine).map(({ g, people, ...r }) => r);
  I.days = I.days.map(({ stay, people, ...x }) => { const alt = ((T.days.find(y => y.date === x.date) || {}).alt || {})[G.id] || {}; return { ...x, title: alt.title || x.title }; });
  T.days = T.days.map(({ alt, stay, people, g, ...x }) => ({ ...x, ...((alt || {})[G.id] || {}).title ? { title: alt[G.id].title } : {} }));
  if (bare) { for (const k of ["taxi", "LIST_ADDS"]) delete T[k]; for (const f of ["prices.js", "geo.js", "coast.js"]) writeFileSync(join(dir, f), "// 還沒填\n"); const { name, tz, home, money, homeMoney, rate, lang, langName } = P; save("place.js", "PLACE", { name, tz, home, money, homeMoney, rate, lang, langName }); }
  else writeFileSync(join(HERE, "solo-private.json"), JSON.stringify(own));
  save("trip.js", "TRIP", T); save("itin.js", "ITIN_SNAPSHOT", I);
}
// t_old、t_new 多一本一個人的旅行（拿 t_solo 那份）：平常看不到，用連結打開過才會在書架上
for (const d of ["t_old", "t_new"]) {
  cpSync(join(HERE, "t_solo", "trips", "2027-kansai"), join(HERE, d, "trips", "2026-solo"), { recursive: true });
  const f = join(HERE, d, "trips", "list.js"); writeFileSync(f, readFileSync(f, "utf8").trimEnd() + `\nwindow.BOOKS.push({ id: "2026-solo", solo: true, title: "一個人的旅行 9 天", when: "2026.5.1–5.9", from: "2026-05-01", to: "2026-05-09", cover: "yodo", alt: "", font: "" });\n`);
}
console.log("副本做好了：" + HERE);
