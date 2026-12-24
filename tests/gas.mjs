// 假的 Google 試算表：在電腦裡把 apps-script/Code.gs 真的跑起來，不會連到任何試算表
// 照著真的行為做會影響結果的部分：沒設成純文字的格子，日期和數字會自動轉型；勾選框算有內容；範圍 0 列會出錯
import vm from "node:vm"; import { createHash } from "node:crypto"; import { createServer } from "node:http"; import { readFileSync } from "node:fs"; import { join } from "node:path"; import { TESTS, wait } from "./lib.mjs";
const TZ = "Asia/Taipei", part = (d, tz) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map(x => [x.type, x.value]));
const fmt = (d, tz, f) => { const p = part(d, tz); return f.replace("yyyy", p.year).replace("MM", p.month).replace("dd", p.day).replace("HH", p.hour).replace("mm", p.minute).replace(/M(?=\/)/, +p.month).replace(/(?<=\/)d$/, +p.day); };
class Range {
  constructor(sh, r, c, nr = 1, nc = 1) { if (nr < 1 || nc < 1) throw new Error("範圍至少要一列一欄"); Object.assign(this, { sh, r, c, nr, nc }); for (const k of ["setFontWeight", "setBackground", "setFontColor", "setNote"]) this[k] = () => this; }
  each(f) { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) f(this.r + i, this.c + j, i, j); return this; }
  getValues() { return Array.from({ length: this.nr }, (_, i) => Array.from({ length: this.nc }, (_, j) => this.sh.at(this.r + i, this.c + j))); }
  getValue() { return this.sh.at(this.r, this.c); }
  setValue(v) { return this.each((r, c) => this.sh.put(r, c, v)); }
  setValues(v) { if (v.length !== this.nr || v.some(x => x.length !== this.nc)) throw new Error("資料的大小跟範圍不一樣"); return this.each((r, c, i, j) => this.sh.put(r, c, v[i][j])); }
  setNumberFormat(f) { return this.each((r, c) => { this.sh.fmt[r + "," + c] = f; }); }
  setDataValidation(v) { return this.each((r, c) => { this.sh.rule[r + "," + c] = v; }); }
  insertCheckboxes() { return this.each((r, c) => { if (this.sh.at(r, c) === "") this.sh.put(r, c, false); }); }
}
class Sheet {
  constructor(name) { this.name = name; this.rows = []; this.fmt = {}; this.rule = {}; }
  at(r, c) { return this.rows[r - 1]?.[c - 1] ?? ""; }
  put(r, c, v) {
    if (typeof v === "string" && this.fmt[r + "," + c] !== "@") {
      if (v[0] === "'") v = v.slice(1); else if (/^\d{1,2}\/\d{1,2}$/.test(v)) v = new Date(`2027-${v.split("/").map(x => x.padStart(2, "0")).join("-")}T00:00:00+08:00`); else if (/^\d{4}-\d\d-\d\d$/.test(v)) v = new Date(v + "T00:00:00+08:00"); else if (/^\d{1,2}:\d\d$/.test(v)) v = new Date(`1899-12-30T${v.padStart(5, "0")}:00+08:00`); else if (/^\d+(\.\d+)?$/.test(v)) v = +v;
    }
    while (this.rows.length < r) this.rows.push([]); const row = this.rows[r - 1]; while (row.length < c) row.push(""); row[c - 1] = v;
  }
  getLastRow() { let n = this.rows.length; while (n && this.rows[n - 1].every(x => x === "")) n--; return n; }
  getLastColumn() { return Math.max(0, ...this.rows.map(r => r.reduce((a, x, i) => x === "" ? a : i + 1, 0))); }
  getRange(r, c, nr, nc) { return new Range(this, r, c, nr, nc); }
  getDataRange() { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  appendRow(row) { const r = this.getLastRow() + 1; row.forEach((v, i) => this.put(r, i + 1, v)); return this; }
  clear() { this.rows = []; this.fmt = {}; } getMaxRows() { return Math.max(1000, this.rows.length); } setFrozenRows() {} setColumnWidth() {}
  deleteRow(r) { this.rows.splice(r - 1, 1); } insertRowsBefore(r, n) { while (this.rows.length < r - 1) this.rows.push([]); this.rows.splice(r - 1, 0, ...Array.from({ length: n }, () => [])); } insertRowsAfter() {}
}
export function fakeGoogle(code, password) {
  const sheets = {}, cache = {}, props = {}, book = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)), getSpreadsheetTimeZone: () => TZ };
  const rule = () => { const o = { list: [], requireValueInList(l) { o.list = l; return o; }, setAllowInvalid: () => o, build: () => o }; return o; };
  const env = {
    Date, JSON, console, SpreadsheetApp: { getActiveSpreadsheet: () => book, newDataValidation: rule }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (_, s) => createHash("sha256").update(s, "utf8").digest(), base64Encode: b => Buffer.from(b).toString("base64"), formatDate: fmt }
  };
  vm.runInNewContext((password ? code.replace(/const PASSWORD = '[^']*'/, `const PASSWORD = ${JSON.stringify(password)}`) : code) + "\n;this.doGet = doGet; this.doPost = doPost;", env);
  return { sheets, get: q => JSON.parse(env.doGet({ parameter: q }).s), post: b => JSON.parse(env.doPost({ postData: { contents: JSON.stringify(b) } }).s) };
}

/* ---------- 假後台：一個小伺服器，收到的都交給真的 Code.gs。可以裝作連不上、很慢、傳到一半斷掉 ---------- */
export const KEY = "test-key";
export async function backend(port, begin) {
  const code = readFileSync(join(TESTS, "..", "apps-script", "Code.gs"), "utf8"); let G;
  const rows = n => (G.sheets[n]?.rows || []).slice(1).filter(r => r[0]), B = {
    log: [], dead: false, slow: 60, cut: null, old: [], // old：裝作忘了更新的舊版，不認得這幾個動作；cut：給它動作的名稱，回傳 "before"（還沒處理就斷）或 "after"（處理完了，回應沒送到）
    get sheets() { return G.sheets; }, post: b => G.post({ key: KEY, ...b }),
    reset() { B.log.length = 0; Object.assign(B, { dead: false, slow: 60, cut: null, old: [] }); G = fakeGoogle(code, KEY); if (begin) begin(B); },
    join: (name, pin) => B.post({ action: "join", name, pin }), save: (name, pin, data) => B.post({ action: "saveMe", name, pin, data }), can: (name, pin) => B.post({ action: "getMe", name, pin }).ok,
    seed: s => B.post({ action: "seedItin", days: s.days.map(d => [d.date, d.dow, d.title, d.stay, d.people]), items: s.items.map(r => [r.date, r.t, r.type, r.mode, r.text, r.note, r.close, r.map, r.tbd === true, r.g, r.people]) }),
    names: () => rows("成員").map(r => r[0]), recs: () => B.post({ action: "list" }).records, mine: name => { const r = rows("個人資料").find(x => x[0] === name); return r ? JSON.parse(r.slice(2).join("")) : null; },
    close() { srv.closeAllConnections(); srv.close(); }
  };
  const srv = createServer((q, s) => {
    if (B.dead) return q.socket.destroy();
    let t = ""; q.on("data", d => { t += d; }).on("end", async () => {
      const b = q.method === "POST" ? JSON.parse(t) : null, p = new URL(q.url, "http://x").searchParams, what = b ? b.action : "GET " + p; B.log.push(what); await wait(B.slow);
      const cut = B.cut && B.cut(what), ask = () => { if (!b) { const { ver, ...o } = G.get(Object.fromEntries(p)); return B.old.length ? o : { ...o, ver }; } return B.old.includes(what) ? { ok: false, error: "unknown action" } : G.post(b); }, out = cut === "before" ? "" : JSON.stringify(ask());
      s.writeHead(cut ? 500 : 200, { "access-control-allow-origin": "*", "content-type": cut ? "text/html" : "application/json" }); s.end(cut ? "<html>Google Apps Script error</html>" : out);
    });
  });
  B.reset(); await new Promise(r => srv.listen(port, "127.0.0.1", r)); return B;
}
// 測試用的副本 t_r：把試算表的網址換成假後台的
export const toBackend = (port, more = s => s) => (path, d) => /\/trips\/[^/]+\/trip\.js$/.test(path) ? more(d.toString("utf8").replace("PORT2", port)) : d;
// 網站上那份行程（itin.js）
export const snapshot = root => { const w = {}; new Function("window", readFileSync(join(root, "trips/2027-kansai/itin.js"), "utf8"))(w); return w.ITIN_SNAPSHOT; };
