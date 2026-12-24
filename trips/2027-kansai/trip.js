// =============================================
//  這一趟的固定資料：日期、組別、航班、住宿、清單、圖片
//  每天的行程不在這裡，在 Google 試算表的「每日」「行程」兩個分頁
//  時區、錢、天氣、會話、緊急電話在 place.js；票價在 prices.js；路線圖的地點在 geo.js
// =============================================

window.TRIP = {
  title: "京都・大阪 9 天 8 夜",
  cover: { title: "京都・大阪", sub: "九天八夜" },   // 封面的直書標題
  // 幾個人。1 ＝ 獨旅：不用登入、沒有分帳和分組，多了報平安、緊急卡，住宿和航班改放 private.json（不上傳）
  // 想單獨開關某個功能，寫 use: { safe: true }，有哪些看 app/base.js 的 ON
  people: 8,
  departAt: "2027-01-13T01:55:00+08:00",
  updated: "2026-12-25",

  // 共用帳本：Google Apps Script 部署後的網址（設定步驟見 README）
  SHEET_URL: "https://script.google.com/macros/s/AKfycbwOpjTe9wPVYV4QP1Sl7c1Rf0TN4n66Gn96t36PQorv4yIU3pHELckhgYSiupUTiuOdvA/exec",

  // 每一頁的畫：浮世繪，畫的就是那天要去的地方。原圖都在日本國立國會圖書館，公有領域
  // 圖檔在這個資料夾的 images/prints/：名稱.webp 是頁面上的裁切，名稱-f.webp 是點開看的整張
  // tall：整張直幅（2:3）；沒寫的是裁過的（3:4）。snow：目錄用這張畫的時候，整頁跟著下雪
  // like：跟另一張是同一幅畫，只是裁不同的地方，說明和整張圖都用那一張的。at：頁首太窄放不下時要露出哪一塊
  // title：系列名　畫名；id：國會圖書館的編號（dl.ndl.go.jp/pid/編號）；note：點開畫時的說明
  // 圖從哪裡來。某一張來源不同，就在那張寫 from（名稱）和 url（網址）
  printFrom: { name: "日本國立國會圖書館", url: "https://dl.ndl.go.jp/pid/" },
  PRINTS: {
    yodo: { by: "歌川廣重", year: "約 1834 年", id: "1303491", title: "京都名所之內　淀川",
      note: "以前京都和大阪之間坐船往來，半路上會有小船靠過來賣吃的，畫的就是這一段。1/17 去競馬場下車的淀站，就在這條水路旁邊。" },
    gion: { snow: true, by: "歌川廣重", year: "約 1834 年", id: "1303500", title: "京都名所之內　祇園社雪中",
      note: "祇園社就是現在的八坂神社，1868 年才改名，鳥居上的「感神院」是舊名。1/17 早上看完日出會走到這裡。" },
    nanzenji: { by: "長谷川貞信", year: "約 1870 年", id: "1304824", title: "都名所之內　南禪寺大燈爐",
      note: "南禪寺三門前的大石燈籠，1628 年三門重建時立的，現在還在。1/13 從哲學之道走過來就會看到。" },
    yase: { by: "歌川廣重", year: "約 1834 年", id: "1303493", title: "京都名所之內　八瀨之里",
      note: "八瀨的女人把柴頂在頭上趕路。叡山電車在寶池站分成兩條：1/14 要搭的往鞍馬，另一條的終點就是八瀨。" },
    hira: { tall: true, by: "歌川廣重", year: "1857 年", id: "1303465", title: "近江八景　比良暮雪",
      note: "傍晚的比良山和琵琶湖，是近江八景裡唯一的雪景。1/15 去白鬚神社坐的湖西線，就從比良山腳下經過。" },
    arashiyama: { by: "歌川廣重", year: "1853 年", id: "1308302", title: "六十餘州名所圖會　山城 嵐山渡月橋",
      note: "橋是嵐山的渡月橋，河上有人撐著木筏。保津川遊船的終點就在橋的上游，下船後會走過這座橋。" },
    kiyomizu: { by: "歌川廣重", year: "約 1834 年", id: "1303498", title: "京都名所之內　清水",
      note: "山上是清水寺的本堂和舞台。本堂是 1633 年重建的，1/17 看日出站的就是同一座舞台。" },
    kasuga: { tall: true, by: "川瀨巴水", year: "1921 年", id: "2592076", title: "旅みやげ第二集　奈良春日神社",
      note: "朱紅的社殿、成排的石燈籠，還有兩隻鹿。1/18 餵完鹿、看完大佛，最後就走到春日大社。" },
    dotonbori: { by: "歌川廣重", year: "約 1834 年", id: "1303487", title: "浪花名所圖會　道頓堀之圖",
      note: "對岸插旗子的都是戲院，道頓堀從江戶時代就是看戲的地方。1/19 的忍者體驗和晚餐都在這一帶。" },
    tsuyu: { by: "長谷川貞信", year: "約 1870 年", id: "1304786", title: "浪花百景之內　露之天神",
      note: "露天神社，也叫お初天神，離阪急大阪梅田站走路 5 分鐘。1703 年有一對戀人在這裡殉情，後來寫成名劇《曾根崎心中》。" },
    izumi: { tall: true, by: "歌川廣重", year: "1853 年", id: "1308305", title: "六十餘州名所圖會　和泉 高師之濱",
      note: "大阪灣南邊的海岸，古人常寫進和歌裡。1/21 從難波坐南海電車去關西機場，會經過這一帶。" },
    hakkenya: { by: "歌川廣重", year: "約 1834 年", id: "1303484", title: "浪花名所圖會　八軒家著船之圖",
      note: "以前從京都坐船到大阪，就在八軒家這個碼頭下船，現在的天滿橋站旁邊。" },
    junkei: { by: "歌川廣重", year: "約 1834 年", id: "1303482", title: "浪花名所圖會　順慶町夜見世之圖",
      note: "大阪順慶町晚上的攤販，點著燈籠做生意。" },
    dojima: { by: "歌川廣重", year: "約 1834 年", id: "1303483", title: "浪花名所圖會　堂島米市",
      note: "大阪堂島的米市場，1730 年就有官方認可的期貨交易。收市後還有人不肯走，只好提水來潑，畫的就是這一幕。" },
    fune: { like: "yodo", at: "100% 0" }
  },
  // 每張畫的顏色：[天色, 紙色]。天色是畫最上面那一條的顏色，給選日期的那一列；紙色給整頁
  // 天空往旁邊延伸的圖在 images/sky/名稱.webp，最上面和最下面的顏色跟這裡一樣，換顏色時要一起換
  TONES: {
    gion: ["#27232b", "#cdd6d8"], nanzenji: ["#0d3269", "#ebe4ca"], yase: ["#e7ad61", "#f3e3bd"], hira: ["#113b64", "#eedabd"],
    arashiyama: ["#406875", "#f1dac3"], kiyomizu: ["#03295f", "#efdfc6"], kasuga: ["#39738b", "#dedec6"], dotonbori: ["#333237", "#ebdcb8"],
    tsuyu: ["#80a7b3", "#e4e5cd"], izumi: ["#676c68", "#f5e5be"], hakkenya: ["#032b5e", "#dae1d2"], junkei: ["#28252b", "#ddd3d2"],
    dojima: ["#a6806c", "#f0dbb6"], fune: ["#054a7a", "#e2dcc4"]
  },
  // 哪一天、哪一頁用哪張（封面用哪張寫在 trips/list.js）
  DAY_PRINTS: { "1/13": "nanzenji", "1/14": "yase", "1/15": "hira", "1/16": "arashiyama", "1/17": "kiyomizu", "1/18": "kasuga", "1/19": "dotonbori", "1/20": "tsuyu", "1/21": "izumi" },
  PAGE_PRINTS: { home: "gion", flights: "hakkenya", prep: "junkei", money: "dojima", more: "fune" },

  groups: [
    { id: "kyoto", name: "京都組", desc: "我們 3 人＋1/14 會合 1 人", arrive: 0 },
    { id: "osk15", name: "1/15 大阪組", desc: "IT212・2 人", arrive: 2 },
    { id: "osk16", name: "1/16 大阪組", desc: "IT210・2 人", arrive: 3 }
  ],

  // 機場：lat/lon 用來畫航線地圖；at 是哪一國；tz 是那幾天的時區（台灣 +8，韓國、日本 +9）
  airports: {
    TPE: { name: "桃園", at: "台灣", lat: 25.08, lon: 121.23, tz: 8 },
    KHH: { name: "高雄", at: "台灣", lat: 22.58, lon: 120.35, tz: 8 },
    TAE: { name: "大邱", at: "韓國", lat: 35.90, lon: 128.66, tz: 9 },
    KIX: { name: "關西", at: "日本", lat: 34.43, lon: 135.24, tz: 9 }
  },


  // 去程依出發日期分頁；回程只有一筆
  flightDates: ["1/13", "1/14", "1/15", "1/16"],
  flights: [
    { id: "f13", pax: 3, date: "1/13", g: "kyoto", who: "我們 3 人",
      note: "大邱要入境：領行李、重新託運（轉機 2h40m）",
      legs: [
        { no: "TW664", airline: "德威航空", from: "TPE", fromT: "T1", to: "TAE", dep: "2027-01-13T01:55+08:00", arr: "2027-01-13T05:20+09:00" },
        { no: "TW509", airline: "德威航空", from: "TAE", to: "KIX", toT: "T1", dep: "2027-01-13T08:00+09:00", arr: "2027-01-13T09:30+09:00" }
      ] },
    { id: "f14", pax: 1, date: "1/14", g: "kyoto", who: "京都會合 1 人", note: "約 21:30 到京都站",
      legs: [ { no: "CI176", airline: "中華航空", from: "KHH", to: "KIX", toT: "T1", dep: "2027-01-14T15:25+08:00", arr: "2027-01-14T19:10+09:00" } ] },
    { id: "f15", pax: 2, date: "1/15", g: "osk15", who: "大阪會合 2 人", note: "",
      legs: [ { no: "IT212", airline: "台灣虎航", from: "TPE", fromT: "T1", to: "KIX", toT: "T1", dep: "2027-01-15T14:40+08:00", arr: "2027-01-15T17:55+09:00" } ] },
    { id: "f16", pax: 2, date: "1/16", g: "osk16", who: "大阪會合 2 人", note: "",
      legs: [ { no: "IT210", airline: "台灣虎航", from: "TPE", fromT: "T1", to: "KIX", toT: "T1", dep: "2027-01-16T07:00+08:00", arr: "2027-01-16T10:25+09:00" } ] },
    { id: "ret", ret: true, pax: 8, date: "1/21", who: "回程・全員", note: "捷星廉航：最晚 12:55 到機場",
      legs: [ { no: "GK055", airline: "捷星日本", from: "KIX", fromT: "T1", to: "TPE", toT: "T1", dep: "2027-01-21T14:55+09:00", arr: "2027-01-21T17:15+08:00" } ] }
  ],

  // 每天固定的設定。標題、住宿、行程內容都在試算表，這裡平常不用動
  // g：這天預設是哪一組的（沒填＝全部）；wx：看哪個城市的天氣（place.js 的 cities）
  // alt：某一組這天的標題、住宿、人數不一樣時填
  days: [
    { date: "1/13", dow: "三", wx: "kyoto", g: ["kyoto"] },
    { date: "1/14", dow: "四", wx: "kyoto", g: ["kyoto"] },
    { date: "1/15", dow: "五", wx: "kyoto", g: ["kyoto"],
      alt: { osk15: { title: "抵達關西 → 京都", stay: "京都麗嘉皇家酒店", people: "2 人" } } },
    { date: "1/16", dow: "六", wx: "kyoto",
      alt: { osk15: { title: "保津川遊船 → 搬去大阪", people: "6 人 → 全員" }, osk16: { title: "抵達大阪 → 全員會合", people: "2 人 → 全員", wx: "osaka" } } },
    { date: "1/17", dow: "日", wx: "kyoto" },
    { date: "1/18", dow: "一", wx: "nara" },
    { date: "1/19", dow: "二", wx: "osaka" },
    { date: "1/20", dow: "三", wx: "osaka" },
    { date: "1/21", dow: "四", wx: "osaka" }
  ],

  todo: [
    { id: "keta", text: "韓國 K-ETA 不用辦：台灣人免申請已延長到 2027/12/31（外交部公告）" },
    { id: "earrival", text: "1/10 起填韓國電子入境卡（我們 3 人；免費，只認 e-arrivalcard.go.kr。官網維修到 1/6，出發前還不能用就填紙本）" },
    { id: "transfer", text: "確認大邱轉機：兩段分開買，延誤有沒有保障" },
    { id: "vjw", text: "填 Visit Japan Web（入境日本）" },
    { id: "haruka", text: "搭 HARUKA 的人：出發前先買優惠單程票 ¥2,700（日本境內不賣，一本護照一張；JR 西日本官網、KKday、Klook）" },
    { id: "shugakuin", text: "申請 1/14 15:00 修學院離宮：代表人本人線上申請，台灣時間 1/11 22:59 截止；3 人當天都要帶護照" },
    { id: "hozu", text: "預約 1/16 10:00 保津川遊船 6 人（前一天 23:59 前可免費取消；今年冬天是開放式的船，要穿暖）" },
    { id: "ninja", text: "預約 1/19 忍者體驗" },
    { id: "dinner", text: "訂 1/16 晚上 8 人晚餐" },
    { id: "firsttrain", text: "查 1/17 週日首班車時刻" },
    { id: "student", text: "帶學生證（EN HOTEL 入住要出示）" },
    { id: "checkin", text: "GK055 網路報到" },
    { id: "taxrefund", text: "日本 11/1 起退稅新制：買東西先付含稅價，1/21 在機場安檢前給海關看商品才退稅；退稅品先別拆、別託運，當天提早到機場" },
    { id: "safetyapp", text: "手機裝 Safety tips（日本觀光局官方 App，地震、海嘯警報有中文推播）" },
    { id: "sos", text: "在附錄的「緊急求助」填好旅平險、信用卡掛失電話" }
  ],
  // 已經在用網站的人，清單存在自己手機；這裡列的項目會補進去一次（刪掉後不會再出現）
  // edit：已經有的同一項改成新的文字（同一項要再改一次，就換一個新的 once）；top：有期限的，補在最上面
  // old：2026-11 就發過的，大家都有了
  LIST_ADDS: [
    { id: "taxrefund", list: "todo", old: true }, { id: "safetyapp", list: "todo", old: true }, { id: "sos", list: "todo", old: true },
    { id: "keihan", list: "shopping", edit: true, once: "keihan-2026-11", old: true },
    // 2026-12：對照預約清單更新
    { id: "shugakuin", list: "todo", top: true }, { id: "haruka", list: "todo", top: true },
    { id: "keta", list: "todo", edit: true, once: "keta-2026-12" }, { id: "earrival", list: "todo", edit: true, once: "earrival-2026-12" },
    { id: "hozu", list: "todo", edit: true, once: "hozu-2026-12" }, { id: "sos", list: "todo", edit: true, once: "sos-2026-12" },
    { id: "icoca", list: "shopping", edit: true, once: "icoca-2026-12" }, { id: "shoes", list: "shopping", edit: true, once: "shoes-2026-12" }
  ],

  shopping: [
    { id: "icoca", text: "ICOCA（關西機場 JR 售票機，或加進 Apple 錢包）" },
    { id: "keihan", text: "京阪 大阪・京都1日乗車券 ¥1,650（1/17 用，スルッとQRtto 先買，一次最多 4 張）" },
    { id: "yen", text: "日圓現金（屋台、錢湯常只收現金）" },
    { id: "esim", text: "日本網卡或 eSIM" },
    { id: "shoes", text: "防滑的鞋（鞍馬、貴船可能積雪）" }
  ],

  // 行李清單：一月的京都、鞍馬可能下雪，也有三次泡湯
  bag: [
    { id: "b-pass", text: "護照（效期六個月以上），另外拍一張存手機" },
    { id: "b-card", text: "信用卡兩張、台灣金融卡（出發前開通跨國提款）" },
    { id: "b-power", text: "行動電源、充電線（行動電源只能放隨身行李）" },
    { id: "b-plug", text: "三孔插頭的轉接頭（日本插座只有兩孔）" },
    { id: "b-coat", text: "厚外套、毛帽、手套、圍巾" },
    { id: "b-inner", text: "發熱衣、厚襪子" },
    { id: "b-umb", text: "摺疊傘" },
    { id: "b-onsen", text: "泡湯的小毛巾、替換衣物（梅湯、船岡溫泉、Spa World）" },
    { id: "b-med", text: "常用的藥、腸胃藥、OK 繃" },
    { id: "b-wash", text: "牙刷、保養品、護唇膏（隨身液體每瓶 100 ml 以下）" },
    { id: "b-bag", text: "摺疊購物袋、裝垃圾的塑膠袋" },
    { id: "b-lens", text: "眼鏡或隱形眼鏡、藥水" }
  ],

  // 給司機看的目的地（住宿以外）
  taxi: [
    { label: "關西機場 第 1 航廈", name: "関西国際空港 第1ターミナル", zip: "〒549-0001", addr: "大阪府泉南郡田尻町泉州空港中1", note: "国際線の出発ロビー（4階）までお願いします" }
  ],

  stays: [
    // nights：住哪幾晚（「回住宿」會照今天日期挑）；g：只給某組住，沒填＝所有組
    { name: "EN HOTEL Kyoto", date: "1/13 – 1/16", nights: ["1/13", "1/14", "1/15"], g: ["kyoto"], addr: "京都市下京區西洞院通四条下ル妙伝寺町 698", station: "烏丸線「四條」、阪急「烏丸」走路約 6 分", time: "15:00 入住／10:00 退房，可寄放行李", extra: "入住要出示學生證", map: "EN HOTEL Kyoto",
      ja: { name: "EN HOTEL Kyoto（エン ホテル 京都）", zip: "〒600-8472", addr: "京都府京都市下京区西洞院通四条南入ル妙伝寺町698", note: "四条西洞院のバス停の近くです", tel: "" } },
    { name: "京都麗嘉皇家酒店（1/15 大阪組）", date: "1/15 – 1/16", nights: ["1/15"], g: ["osk15"], addr: "京都市下京區東堀川通塩小路下ル松明町 1", station: "JR 京都站中央口走路約 7 分；八条口有免費接駁車（約每 20 分一班，京都站發 9:10–19:10）", time: "14:00 入住／11:00 退房", extra: "", map: "リーガロイヤルホテル京都",
      ja: { name: "リーガロイヤルホテル京都", zip: "〒600-8237", addr: "京都府京都市下京区東堀川通塩小路下ル松明町1番地", note: "京都駅から歩いて7分ほどです", tel: "075-341-1121" } },
    { name: "大阪 九条南", date: "1/16 – 1/21", nights: ["1/16", "1/17", "1/18", "1/19", "1/20"], addr: "大阪市西區九条南 1-5-2", station: "阪神「ドーム前」「九條」走路 3–4 分；長堀鶴見綠地線「ドーム前千代崎」約 5 分", time: "入住時間待確認", extra: "", map: "大阪市西区九条南1-5-2",
      ja: { name: "宿泊先（民泊）", zip: "〒550-0025", addr: "大阪府大阪市西区九条南1丁目5-2", note: "京セラドーム大阪の北側です", tel: "" } }
  ]
};
