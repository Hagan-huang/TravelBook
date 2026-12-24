// 封面在各種視窗大小：字有沒有碰到鳥、有沒有超出畫面、有沒有壓到按鈕。用倒數最長的那幾天測（還有九十九天）
// 用法：node tests/run.mjs "cover.mjs 5196"。每種大小的截圖拼成 covers.jpg
import { HERE, PY, test, until, wait } from "./lib.mjs"; import { execFileSync } from "node:child_process";
const SIZES = [[320, 568], [360, 740], [390, 844], [430, 932], [600, 960], [768, 1024], [820, 1180], [900, 1000], [667, 375], [740, 360], [844, 390], [932, 430], [1000, 1000], [1100, 1000], [1000, 700], [1024, 768], [1211, 908], [1024, 1366], [1280, 720], [1366, 768], [1440, 900], [1536, 730], [1920, 1080], [2560, 1080]];
// 鳥在原圖上的範圍（比例）：手機用的裁切、電腦用的整張
const BIRD = { "yodo.webp": [.54, .056, .65, .116], "yodo-f.webp": [.625, .05, .67, .122] }, files = [];
await test("封面在各種螢幕大小", async (ok, start) => {
  const r = await start("t_demo", +(process.argv[2] || 5196)); await r.S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await r.clock("2026-10-06T12:00:00+08:00");
  for (const [w, h] of SIZES) {
    await r.size(w, h); await r.open(); await until(r.b, "document.fonts.status==='loaded'&&[...document.querySelectorAll('.cv-art img')].every(i=>i.complete&&i.naturalWidth)", 6000); await wait(120);
    const x = await r.js(`const B=${JSON.stringify(BIRD)},i=document.querySelector('.cv-art img'),q=i.getBoundingClientRect(),k=i.currentSrc.split('/').pop(),s=Math.max(q.width/i.naturalWidth,q.height/i.naturalHeight),W=i.naturalWidth*s,H=i.naturalHeight*s,p=getComputedStyle(i).objectPosition.split(' ').map(parseFloat),ox=q.left+(q.width-W)*p[0]/100,oy=q.top+(q.height-H)*p[1]/100,z=B[k],bird=[ox+z[0]*W,oy+z[1]*H,ox+z[2]*W,oy+z[3]*H];
      const box=e=>{const r=document.createRange();r.selectNodeContents(e);const c=[...r.getClientRects()].filter(x=>x.width);return [Math.min(...c.map(x=>x.left)),Math.min(...c.map(x=>x.top)),Math.max(...c.map(x=>x.right)),Math.max(...c.map(x=>x.bottom))]},hit=(a,b,m=4)=>a[0]<b[2]+m&&a[2]>b[0]-m&&a[1]<b[3]+m&&a[3]>b[1]-m;
      const n=box(document.querySelector('.cv-n')),T=[...document.querySelectorAll('.cv-t .tate>span')].map(box),t=box(document.querySelector('.cv-t')),g=document.querySelector('.cv-b').getBoundingClientRect(),go=[g.left,g.top,g.right,g.bottom],o=[];if(hit(n,bird))o.push('小字碰到鳥');if(T.some(x=>hit(x,bird)))o.push('標題碰到鳥');if(hit(n,t))o.push('小字碰到標題');if(hit(t,go)||hit(n,go))o.push('字壓到按鈕');for(const x of [n,t,go])if(x[0]<0||x[1]<0||x[2]>innerWidth||x[3]>innerHeight)o.push('超出畫面');if(!/九十九天/.test(document.querySelector('.cv-n').textContent))o.push('倒數不對 '+document.querySelector('.cv-n').textContent);return {k,o,b:[bird,n,t,go].map(a=>a.map(Math.round))}`);
    ok(`${w}×${h}（${x.k}）`, !x.o.length, x.o.length ? [x.o, x.b] : undefined); const f = `cv-${w}x${h}.jpg`; await r.shot(f); files.push(f);
  }
  execFileSync(PY, ["-I", "-X", "utf8", "-c", `
from PIL import Image
import sys
H=330; I=[Image.open(x).convert("RGB") for x in sys.argv[1:]]; I=[i.resize((max(1,round(i.width*H/i.height)),H)) for i in I]; R=[[]]; w=0
for i in I:
    if w+i.width+12>2300: R.append([]); w=0
    R[-1].append(i); w+=i.width+12
c=Image.new("RGB",(2312,len(R)*(H+12)+12),(96,104,114)); y=12
for r in R:
    x=12
    for i in r: c.paste(i,(x,y)); x+=i.width+12
    y+=H+12
c.save("covers.jpg",quality=88)`, ...files], { cwd: HERE, stdio: "inherit" });
});
