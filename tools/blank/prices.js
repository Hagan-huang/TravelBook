// 價格簿：交通票價、門票、一日券（每人、當地的錢）。一筆都沒寫的話，App 裡只會算備註寫的價錢
//   { has: ["關鍵字"], parts: [{ op: "bus", cost: 240 }] }
//   has：行程文字裡全部出現這些字才算　op：誰收的錢（自己取名），in 是門票　est: true ＝ 估的　parts 寫 [] ＝ 免費
//   一日券：{ name: "名稱", cost: 800, covers: ["bus"] }，更多寫法看關西那本
window.PRICES = {
  checked: "{{today}}",
  rules: [],
  passes: []
};
