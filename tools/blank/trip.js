// =============================================
//  這一趟的固定資料：幾個人、日期、清單、每一頁用哪張畫
//  每天的行程在 itin.js；時區、錢、天氣、會話、緊急電話在 place.js；票價在 prices.js；路線圖的地點在 geo.js
// =============================================

window.TRIP = {
  title: "{{title}}",
  cover: { title: "{{name}}", sub: "{{sub}}" },   // 封面的直書標題
  // 幾個人。1 ＝ 獨旅：不用登入、沒有分帳和分組，多了報平安、緊急卡
  // 想單獨開關某個功能，寫 use: { safe: true }，有哪些看 app/base.js 的 ON
  people: {{people}},
  departAt: "{{departAt}}",   // 出發的時間。填了航班以後，倒數改看航班
  updated: "{{today}}",
//#group

  // 要登入、團體分帳、用試算表改行程，才要填 Apps Script 的網址（做法在最外層 README 的「試算表」）
  SHEET_URL: "",
//#end

  // 每一頁的畫。圖檔在這個資料夾的 images/prints/：名稱.webp 是頁面上的裁切，名稱-f.webp 是點開看的整張
  // borrowed：先借來用的，換成當地的畫以後拿掉。換畫的步驟在最外層 README 的「外觀」
  // 每天的畫還要一張小圖（目錄用）、封面要一張小封面（書架用），放在 images/small/，由 tools/sky.py 做
  // tall：整張直幅（2:3）。snow：目錄用這張畫的時候，整頁跟著下雪。at：頁首太窄放不下時要露出哪一塊
  // 某一張來源不同，就在那張寫 from（名稱）和 url（網址）
  printFrom: { name: "日本國立國會圖書館", url: "https://dl.ndl.go.jp/pid/" },
  PRINTS: {
    izumi: { borrowed: true, tall: true, by: "歌川廣重", year: "1853 年", id: "1308305", title: "六十餘州名所圖會　和泉 高師之濱",
      note: "先借來用的畫，之後換成這次要去的地方。" },
    yase: { borrowed: true, by: "歌川廣重", year: "約 1834 年", id: "1303493", title: "京都名所之內　八瀨之里",
      note: "先借來用的畫，之後換成這次要去的地方。" },
    hira: { borrowed: true, tall: true, by: "歌川廣重", year: "1857 年", id: "1303465", title: "近江八景　比良暮雪",
      note: "先借來用的畫，之後換成這次要去的地方。" },
    hakkenya: { borrowed: true, by: "歌川廣重", year: "約 1834 年", id: "1303484", title: "浪花名所圖會　八軒家著船之圖",
      note: "先借來用的畫，之後換成這次要去的地方。" },
    junkei: { borrowed: true, by: "歌川廣重", year: "約 1834 年", id: "1303482", title: "浪花名所圖會　順慶町夜見世之圖",
      note: "先借來用的畫，之後換成這次要去的地方。" },
    dojima: { borrowed: true, by: "歌川廣重", year: "約 1834 年", id: "1303483", title: "浪花名所圖會　堂島米市",
      note: "先借來用的畫，之後換成這次要去的地方。" },
    fune: { borrowed: true, at: "100% 0", by: "歌川廣重", year: "約 1834 年", id: "1303491", title: "京都名所之內　淀川",
      note: "先借來用的畫，之後換成這次要去的地方。" }
  },
  // 每張畫的顏色：[天色, 紙色]
  TONES: { izumi: ["#676c68", "#f5e5be"], yase: ["#e7ad61", "#f3e3bd"], hira: ["#113b64", "#eedabd"], hakkenya: ["#032b5e", "#dae1d2"], junkei: ["#28252b", "#ddd3d2"], dojima: ["#a6806c", "#f0dbb6"], fune: ["#054a7a", "#e2dcc4"] },
  // 哪一天、哪一頁用哪張：home 目錄、flights 航班、prep 準備、money 記帳、more 附錄（封面用哪張寫在 trips/list.js）
  DAY_PRINTS: { {{dayPrints}} },
  PAGE_PRINTS: { home: "yase", flights: "hakkenya", prep: "junkei", money: "dojima", more: "fune" },

  // wx：這天看哪個城市的天氣（place.js 的 cities 裡的 k），沒寫就看第一個
  days: [
{{days}}
  ],
//#solo

  // 住宿和航班寫在 private.json（不會上傳），這裡不要寫。寫法在這個資料夾的 README
//#end
//#group

  // 分組走才要填，例如 { id: "a", name: "早到組", desc: "7/10 出發，2 人", arrive: 0 }；arrive 是第幾天到（0 是第一天）
  groups: [],

  // 機場：代碼、名稱、在哪一國（畫面上寫「日本時間」用的）、位置、跟標準時間差幾小時
  airports: {
    // TPE: { name: "桃園", at: "台灣", lat: 25.08, lon: 121.23, tz: 8 }
  },
  flightDates: [],   // 有航班的日期，例如 ["7/10"]
  flights: [
    // { id: "go", pax: 4, date: "7/10", legs: [{ no: "班號", airline: "航空公司", from: "TPE", to: "OKA", dep: "2027-07-10T09:00+08:00", arr: "2027-07-10T11:20+09:00" }] },
    // { id: "back", pax: 4, date: "7/12", ret: true, legs: [ … ] }
  ],

  // 住宿：nights 是住哪幾晚；ja 是給司機看的當地文字
  stays: [
    // { name: "住處", date: "7/10 – 7/12", nights: ["7/10", "7/11"], addr: "地址", station: "怎麼走", time: "15:00 入住／11:00 退房", map: "Google 地圖搜尋字",
    //   ja: { name: "", zip: "", addr: "", note: "", tel: "" } }
  ],
//#end

  // 給司機看的目的地（住宿以外），例如 { label: "機場", name: "當地的寫法", zip: "", addr: "", note: "" }
  taxi: [],

  // 清單：每一項的 id 不要重複、不要改，手機靠它記得打勾
  todo: [
//#abroad
    { id: "passport", text: "看護照效期（回國那天還要有六個月以上），拍一張存手機" },
//#end
    { id: "tickets", text: "訂交通和住宿" },
//#japan
    { id: "vjw", text: "填 Visit Japan Web（入境日本）" },
//#end
//#other
    { id: "entry", text: "查入境規定：簽證、電子入境卡（只看官方網站）" },
//#end
//#abroad
    { id: "insure", text: "買旅平險" },
    { id: "bank", text: "開通提款卡的跨國提款、信用卡的海外刷卡" },
//#end
//#solo
    { id: "private", text: "把 private.json 傳到手機，在這一頁的「私人資料」選它" },
    { id: "card", text: "在附錄的「緊急求助」填緊急卡" },
//#end
//#group
    { id: "sos", text: "在附錄的「緊急求助」填好旅平險、信用卡掛失電話" },
//#end
    { id: "save", text: "出發前用 Wi-Fi 打開一次，這一頁的「帶出國」寫著「都存好了」才可以" }
  ],
  // 已經在用的人，清單存在自己手機；之後加的項目要列在這裡才會補進去（寫法看關西那本）
  LIST_ADDS: [],

  shopping: [
//#abroad
    { id: "esim", text: "網卡或 eSIM" },
    { id: "cash", text: "當地的現金" },
//#end
    { id: "meds", text: "常備藥" }
  ],

  bag: [
//#abroad
    { id: "b-pass", text: "護照" },
    { id: "b-card", text: "信用卡兩張、提款卡" },
    { id: "b-plug", text: "插頭的轉接頭（先查當地插座）" },
//#end
    { id: "b-power", text: "行動電源、充電線（行動電源只能放隨身行李）" },
    { id: "b-cloth", text: "換洗衣物、外套" },
    { id: "b-umb", text: "摺疊傘" },
    { id: "b-med", text: "常用的藥、OK 繃" },
    { id: "b-wash", text: "牙刷、保養品（隨身液體每瓶 100 ml 以下）" },
    { id: "b-bag", text: "摺疊購物袋、塑膠袋" }
  ]
};
