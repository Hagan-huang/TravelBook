// 跑測試，只印沒過的和總數（加 -v 印全部；完整的紀錄在 %TEMP%\book-test\out-….txt）
//   全部：node tests/prep.mjs，再 node tests/run.mjs all（五到八分鐘；all 1/3 只跑三分之一）
//   電腦剛好很忙，等的時間會不夠。所以全部跑完以後，沒過的那幾組會一組一組單獨再跑一次，還是沒過才算有問題
//   幾個：node tests/run.mjs "flow.mjs money 5290" "shelf.mjs many 5310"　每個要給不一樣的埠號
import { spawn } from "node:child_process"; import { writeFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url"; import { HERE } from "./lib.mjs";
const AT_ONCE = 4; // 同時開幾個瀏覽器。再多的話記憶體會不夠，測試反而不準
// 每一份測試有哪幾組。用時間長的排前面，最後才不會剩一個在等
const ALL = {
  newbook: "blank,okinawa,long,group,make", memo: "pdf,day,back", solo: "use,look,look night,bare", size: "idle,phone,wide", offline: "out,mix,itin,two,split", look: "trip,trip night,contrast,contrast night,fit,font", update: "off,next,up,wipe",
  touch: "every,tap", login: "who,ask,old", cover: "", turn: "all,finger,tap", features: "cover,rest,map,tix,today", shelf: "away,home,hide,many", flow: "money,rest", twin: "team,solo,full"
};
const H = dirname(fileURLToPath(import.meta.url)), A = process.argv.slice(2), full = A.includes("-v"), L = A.filter(x => x !== "-v"); let list = L.map(x => x.split(" "));
if (L[0] === "all") {
  list = Object.entries(ALL).flatMap(([f, ps]) => ps.split(",").map(p => [f, ...p.split(" ")])).map(([f, part, ...more], i) => [f + ".mjs", ...(part ? [part] : []), String(7000 + i * 10), ...more]);
  const [n, of] = (L[1] || "1/1").split("/").map(Number); list = list.filter((_, i) => i % of === n - 1);
}
const one = c => new Promise(r => { const p = spawn(process.execPath, c, { cwd: H }); let o = ""; p.stdout.on("data", d => { o += d; }); p.stderr.on("data", d => { o += d; }); p.on("close", code => r([o, code])); });
const t0 = Date.now(), all = L[0] === "all", good = new Map(), bad = [];
const play = async c => {
  const [o, code] = await one(c), t = o.trim().split("\n"), n = t.filter(x => /^OK/.test(x)).length; good.set(c, n); writeFileSync(join(HERE, `out-${c.join("-").replace(".mjs", "")}.txt`), o);
  console.log(t.filter(x => full || !/^OK/.test(x)).map(x => x.slice(0, 900)).join("\n") + (full ? "" : `（通過 ${n} 項）`)); return !code;
};
const queue = [...list]; await Promise.all(Array.from({ length: all ? AT_ONCE : list.length }, async () => { for (let c; (c = queue.shift());) if (!await play(c)) bad.push(c); }));
let still = bad; if (all && bad.length) { still = []; console.log(`\n沒過的 ${bad.length} 組，單獨再跑一次：${bad.map(c => c.slice(0, 2).join(" ").replace(".mjs", "")).join("、")}`); for (const c of bad) if (!await play(c)) still.push(c); }
if (list.length > 1) console.log(`\n${list.length} 組跑完，${still.length ? `${still.length} 組有沒過的` : bad.length ? `全部通過（${bad.length} 組是單獨再跑一次才過的）` : "全部通過"}，一共 ${[...good.values()].reduce((a, n) => a + n, 0)} 項，花了 ${Math.round((Date.now() - t0) / 1000)} 秒`); process.exit(still.length ? 1 : 0);
