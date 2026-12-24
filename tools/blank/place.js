// =============================================
//  當地資料：時區、錢、天氣、語言、緊急電話、須知
//  沒填的功能不會出現，之後補上就有
// =============================================

window.PLACE = {
  name: "{{country}}",
  tz: "{{tz}}",                       // 時區的正式名稱（IANA），夏令時間會自己算
  home: { name: "台灣", tz: "Asia/Taipei" },

  // 錢：digits 是算到小數第幾位；sample 是附錄的匯率換算一開始的金額
  money: {{money}},
  homeMoney: { code: "TWD", sign: "NT$", name: "台幣", digits: 2 },
  rate: {{rate}},   // 1 {{moneyName}}等於多少台幣，還沒套用市場匯率以前先用這個

  // 天氣：show 是附錄會顯示的城市，其他只用來查當天的預報和日出日落。例如 { k: "naha", name: "那霸", lat: 26.21, lon: 127.68, show: true }
  cities: [{{cities}}],

  // 語言：lang 是代碼；taxi 是給司機看的那一句：["當地的話", "請載我到這裡"]
  lang: "{{lang}}", langName: "{{langName}}",

  // 會話卡：[分類, [[中文, 當地的話], …]]，例如 ["吃飯", [["可以刷卡嗎？", "Can I pay by card?"]]]
  phrases: [],

  // 緊急求助：[電話, 名稱, 什麼時候打]，前兩個會放大。當地的報警、救護車一定要補，號碼看外交部領務局的網站
  sosHint: "{{sosHint}}",
  sos: [
{{sos}}
  ],

  // 旅遊須知：[標題, 內容]
  tips: []
};
