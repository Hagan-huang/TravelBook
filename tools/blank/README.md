# {{title}}（{{when}}，{{people}} 人）

共通的說明看最外層的 `README.md`。這裡只記這一本的事：資料什麼時候查的、畫的出處、還沒確定的。

還缺什麼，執行 `node tools/site.mjs check {{id}}` 會列出來。
//#solo

## private.json 怎麼寫

這個檔案不會上傳。填好以後傳到自己手機，在「準備」頁的「私人資料」選它。

```json
{
  "book": "{{id}}",
  "stays": [
    { "name": "住處", "date": "{{first}} – {{last}}", "nights": ["{{first}}"], "addr": "地址", "station": "怎麼走", "time": "15:00 入住／11:00 退房",
      "map": "Google 地圖搜尋字", "at": [25.03, 121.56], "ja": { "name": "當地文字的名字", "zip": "", "addr": "當地文字的地址", "note": "", "tel": "" } }
  ],
  "airports": { "TPE": { "name": "桃園", "at": "台灣", "lat": 25.08, "lon": 121.23, "tz": 8 } },
  "flightDates": ["{{first}}"],
  "flights": [
    { "id": "go", "date": "{{first}}", "legs": [{ "no": "班號", "airline": "航空公司", "from": "TPE", "to": "", "dep": "{{iso}}T09:00+08:00", "arr": "{{iso}}T11:20+09:00" }] }
  ]
}
```

- `nights` 是住哪幾晚；`at` 是住處的緯度、經度，填了才會畫在路線圖上。
- 每個用到的機場都要在 `airports` 列一筆；`at` 是在哪一國，`tz` 是跟標準時間差幾小時。回程那班加 `"ret": true`。
- 連行程都不想公開：把 `itin.js` 裡 `{ ok: true, days: …, items: … }` 那一整段放進來，欄位叫 `itin`，`itin.js` 留空。
//#end
