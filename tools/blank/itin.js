// 每天的行程，直接寫在這裡{{sheetNote}}
//   days：每天的標題，沒寫會顯示「第一天」　items：一個行程一行，照時間自動排
//   t：「09:30」，或早上、上午、中午、下午、傍晚、晚上、—　type：交通、景點、吃、提醒　mode：地鐵、公車、開車…（交通才寫）
//   note：小字說明　close：幾點前要到，例如「16:00 前入場」，當天會倒數　map：Google 地圖的搜尋字
//   例：{"date":"{{first}}","t":"10:00","type":"景點","text":"去哪裡","note":"","map":""}
{{privateNote}}window.ITIN_SNAPSHOT = {
  ok: true,
  days: [
{{itinDays}}
  ],
  items: [
  ]
};
