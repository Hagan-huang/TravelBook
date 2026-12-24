# 換畫以後要跑這支，做兩種圖。要先裝 Python 和 numpy、scipy、Pillow
#   天空長條 images/sky/名稱.webp：取那張畫天空的顏色和紙紋，做成可以一直往旁邊接的長條，往下淡進那一頁的紙色，再把天色寫回 trip.js 的 TONES
#   小圖 images/small/：每天的畫（目錄的短冊）是「名稱.webp」，封面（書架）是「名稱-c.webp」
# 用法（改紙色，也就是 TONES 每一組的第二個顏色，也要重跑）：
#   python tools/sky.py 2027-kansai            全部重做（約 20 秒）
#   python tools/sky.py 2027-kansai kasuga     只做一張
#   python tools/sky.py 2027-kansai small      只做小圖
import re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, gaussian_filter1d

ROOT = Path(__file__).resolve().parent.parent
BOOK = ROOT / "trips" / sys.argv[1]
PRINTS, SKY, SMALL, DATA = BOOK / "images/prints", BOOK / "images/sky", BOOK / "images/small", BOOK / "trip.js"
PART = .6  # 長條的高度是畫的幾成（style/base.css 的 .sky 也是 .6）

# sky：畫裡乾淨的天空，一塊一塊的 (左, 右, 上, 下)，不能有樹、字、線；至少一塊要從最上面開始。刻度是直幅寬 400、橫幅寬 620
# fade：從畫高的幾成開始淡、到幾成全部變成紙色    tile：長條多寬才重複一次
# 天空不夠乾淨的畫：stops 自己指定顏色 (畫高的比例, 顏色)、grain 向別張畫借紙紋 (名稱, 只用最上面多少)
# tint：顏色照哪幾塊取（橫幅的畫在網頁上靠右，天空往左接，所以照畫的左邊）    kiri：撒金箔（比良暮雪原畫上就有）
CFG = {
    "gion": dict(sky=[(340, 399, 0, 168), (0, 60, 0, 58), (150, 268, 112, 178)], fade=(.30, .58), tile=1024, grain=("dotonbori", 76)),
    "nanzenji": dict(sky=[(250, 399, 0, 78), (160, 226, 0, 62), (0, 56, 0, 148), (62, 106, 140, 197)], fade=(.37, .45), tile=640),
    "yase": dict(sky=[(0, 150, 0, 28), (0, 96, 0, 96), (345, 392, 4, 136), (150, 399, 0, 22)], fade=(.18, .45), tile=640),
    "hira": dict(fade=(.243, .31), tile=960, grain=("kiyomizu", 98), kiri=(.066, .152), stops=[
        (0, "#082a53"), (.01, "#174b75"), (.02, "#4a788e"), (.03, "#93aaa1"), (.04, "#c0bfa2"), (.06, "#d8c9a2"), (.09, "#decca2"),
        (.13, "#e0cba1"), (.155, "#dfbf95"), (.18, "#d49a70"), (.205, "#c98b62"), (.228, "#bd7f59"), (.243, "#cf9d75"), (.26, "#e6cfa9")]),
    "arashiyama": dict(fade=(.37, .46), tile=640, grain=("kiyomizu", 98), stops=[
        (0, "#3d6673"), (.018, "#476f7a"), (.045, "#6d8f90"), (.075, "#a9b9a5"), (.115, "#ddd0ac"), (.17, "#ead7b1"), (.23, "#edcda7"),
        (.29, "#eba98a"), (.34, "#e98a72"), (.37, "#e67c66")]),
    "kiyomizu": dict(sky=[(0, 250, 0, 40), (0, 196, 0, 74), (0, 168, 0, 98), (0, 118, 0, 160)], fade=(.16, .42), tile=640),
    "kasuga": dict(sky=[(252, 398, 0, 44)], fade=(.12, .34), tile=640, stops=[
        (0, "#356c85"), (.012, "#3f7c93"), (.03, "#4a889c"), (.045, "#528d9f"), (.07, "#6ba0a6"), (.10, "#88afa9"), (.14, "#a6bdab"),
        (.19, "#c3cab1"), (.26, "#d6d6bf")]),
    "dotonbori": dict(sky=[(0, 62, 0, 102), (78, 399, 0, 98)], fade=(.185, .33), tile=640),
    "tsuyu": dict(sky=[(4, 150, 0, 86), (4, 132, 0, 158), (300, 396, 0, 70), (4, 396, 0, 56)], fade=(.18, .44), tile=640),
    "izumi": dict(sky=[(16, 225, 0, 118), (250, 325, 18, 108), (20, 62, 104, 131)], fade=(.222, .31), tile=640),
    "hakkenya": dict(sky=[(130, 606, 0, 72)], tint=[(28, 82, 1, 72)], fade=(.17, .44), tile=800),
    "junkei": dict(sky=[(6, 516, 0, 84)], tint=[(6, 220, 1, 84)], fade=(.2, .46), tile=800),
    "dojima": dict(sky=[(140, 606, 0, 52)], tint=[(27, 43, 2, 52), (100, 200, 2, 52)], fade=(.2, .46), tile=800),
    "fune": dict(sky=[(258, 480, 0, 82), (4, 168, 0, 40)], tint=[(4, 168, 1, 40), (258, 480, 1, 82)], fade=(.18, .44), tile=800),
}
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def load(key):
    im = np.asarray(Image.open(PRINTS / f"{key}.webp").convert("RGB"), float)
    return im, im.shape[1] / (620 if im.shape[1] > im.shape[0] else 400)


def rows(im, rects):
    """每一列天空的顏色（取中位數），還有量得到的最後一列"""
    ok = np.zeros(im.shape[:2], bool)
    for x0, x1, y0, y1 in rects: ok[y0:y1, x0:x1] = True
    m = np.full((len(im), 3), np.nan)
    for y in range(len(im)):
        if ok[y].sum() > 20: m[y] = np.median(im[y][ok[y]], axis=0)
    has = np.where(~np.isnan(m[:, 0]))[0]
    for c in range(3): m[:, c] = np.interp(np.arange(len(im)), has, m[has, c])
    return gaussian_filter1d(m, 1.6, axis=0, mode="nearest"), int(has.max()) + 1


def fine(res, rects):
    """只留紙紋：濾掉污漬、折痕那種大塊的明暗，不然一重複就看得到直條"""
    res = res.mean(2); mask = np.zeros(res.shape)
    for x0, x1, y0, y1 in rects: mask[y0:y1, x0:x1] = 1
    res = res - .88 * gaussian_filter(res * mask, (5, 14)) / np.maximum(gaussian_filter(mask, (5, 14)), 1e-3)
    lim = 2.6 * res[mask > 0].std(); return np.clip(res, -lim, lim)


def quilt(res, rects, W, H, pw=72, ph=44, ov=20, oy=12, seed=3):
    """把紙紋切成小塊重新拼成一長條，左右接得起來、看不出重複"""
    rng = np.random.default_rng(seed); out, wt = np.zeros((H, W)), np.zeros((H, W)); n = W // (pw - ov); used = []; y = 0
    wx = np.minimum(1, np.minimum(np.arange(pw) + 1, pw - np.arange(pw)) / ov); wx = wx * wx * (3 - 2 * wx)
    while y < H:
        h = min(ph, H - y); cand = [x for x0, x1, y0, y1 in rects if y0 <= y and y + h <= y1 for x in range(x0, x1 - pw + 1, 3)]
        if not cand: break
        wy = np.ones(h)
        if y > 0: wy[:oy] = ((np.arange(oy) + 1) / (oy + 1))[:h]
        if y + h < H and h >= oy: wy[h - oy:] = (oy - np.arange(oy)) / (oy + 1)
        for i in range(n):
            xs = (round(i * W / n) + np.arange(pw)) % W; best = None
            for j in rng.choice(len(cand), min(40, len(cand)), replace=False):
                x = cand[j]; w = wt[y:y + h][:, xs]; o = out[y:y + h][:, xs] / np.maximum(w, 1e-6)
                e = 3 * (((res[y:y + h, x:x + pw] - o) ** 2) * (w > 1e-6)).sum() + rng.random() * 4000 + sum(6000 for u in used[-6:] if abs(u - x) < 30)
                if best is None or e < best[0]: best = (e, x)
            x = best[1]; used.append(x); w = wx[None] * wy[:, None]; at = np.ix_(range(y, y + h), xs); out[at] += res[y:y + h, x:x + pw] * w; wt[at] += w
        y += ph - oy
        if h < ph: break
    wt[wt < 1e-6] = 1; return out / wt


def gold(o, g, band, HH):
    """切箔、砂子、野毛：照原畫撒在題詩的那一帶"""
    H, W = g.shape; q = 3; r = np.random.default_rng(5); L = Image.new("RGBA", (W * q, H * q)); d = ImageDraw.Draw(L)
    y0, y1 = band[0] * HH, band[1] * HH; col = [(231, 163, 131), (236, 192, 106), (233, 172, 140), (238, 199, 122)]

    def put(pts, alpha):
        c = (*col[r.integers(4)], int(alpha))
        for ox in (-W, 0, W): d.polygon([((x + ox) * q, y * q) for x, y in pts], fill=c)
    for _ in range(int(W * (y1 - y0) / 62)):
        x, y, s = r.uniform(0, W), np.clip(r.normal((y0 + y1) / 2 + 6, (y1 - y0) * .27), y0 - 6, y1 + 8), r.uniform(1.1, 2.3)
        put([(x + s * np.cos(u), y + s * np.sin(u)) for u in np.linspace(0, 6.283, 8)[:-1]], r.uniform(90, 170))
    for _ in range(W // 52):
        x, y, t, n = r.uniform(0, W), r.uniform(y0 + 18, y1 - 6), r.uniform(-.45, .45), r.uniform(16, 34); X, Y = x + n * np.cos(t), y + n * np.sin(t)
        put([(x, y), (X, Y), (X, Y + 1.5), (x, y + 1.7)], 150)
    done = []
    while len(done) < W // 15:
        x, y, s = r.uniform(0, W), np.clip(r.normal((y0 + y1) / 2 + 4, (y1 - y0) * .23), y0 + 3, y1 - 3), r.uniform(6.6, 9.6)
        if any(min(abs(x - u), W - abs(x - u)) < 17 and abs(y - v) < 15 for u, v in done): continue
        done.append((x, y)); t = r.uniform(0, 1.57)
        put([(x + s * np.cos(t + i * 1.5708) * r.uniform(.93, 1.07), y + s * np.sin(t + i * 1.5708) * r.uniform(.93, 1.07)) for i in range(4)], r.uniform(150, 215))
    L = np.asarray(L.resize((W, H), Image.LANCZOS), float); a = L[..., 3:] / 255
    return o * (1 - a) + (L[..., :3] + g[..., None] * 1.4) * a


def small(o):
    """存成四分之三大，手機上看不出來，省流量。縮之前先在左右各接一段，縮完左右才接得起來"""
    im = Image.fromarray(np.concatenate([o[:, -32:], o, o[:, :32]], 1)); w, h = o.shape[1] * 3 // 4, round(o.shape[0] * .75)
    return im.resize((w + 48, h), Image.LANCZOS).crop((24, 0, 24 + w, h))


def make(key, paper):
    c = CFG[key]; im, s = load(key); HH = len(im); H = int(HH * PART); scale = lambda rs, k: [tuple(int(v * k) for v in r) for r in rs]
    if "grain" in c:
        name, low = c["grain"]; src, k = load(name); rects = scale([(a, b, y0, min(y1, low)) for a, b, y0, y1 in CFG[name]["sky"] if y0 < low], k)
    else: src, rects = im, scale(c["sky"], s)
    m, last = rows(src, rects); g = fine(src - m[:, None], rects)
    if "tint" in c: m, _ = rows(im, scale(c["tint"], s)); last = rects[0][3]
    elif "grain" in c and "stops" not in c: m, _ = rows(im, scale(c["sky"], s))
    if "stops" in c:
        y = np.arange(HH) / HH; m = np.stack([np.interp(y, [a for a, _ in c["stops"]], [rgb(b)[i] for _, b in c["stops"]]) for i in range(3)], 1)
        m = gaussian_filter1d(m, 5, axis=0, mode="nearest")
    n = min(last, H); g = quilt(g, rects, c["tile"], n)
    if n < H: tail = g[n // 3:]; g = np.concatenate([g] + [tail[::-1], tail] * (2 + H // (2 * len(tail))))[:H]  # 天空以下用上面的紙紋鏡射。最上面那條深色的紙紋比較粗，不用
    a, b = c["fade"]; t = np.clip((np.arange(H) / HH - a) / (b - a), 0, 1); t = (t * t * (3 - 2 * t))[:, None, None]
    o = m[:H, None] * (1 - t) + rgb(paper) * t + g[..., None] * (1 - t * .65)
    if "kiri" in c: o = gold(o, g, c["kiri"], HH)
    small(np.clip(o, 0, 255).astype("uint8")).save(SKY / f"{key}.webp", quality=74, method=6)
    return "#%02x%02x%02x" % tuple(int(round(v)) for v in m[:max(3, int(HH * .01))].mean(0))


def shrink(key, name, w, ratio, q):
    """從畫的最上面裁一塊，縮小"""
    im = Image.open(PRINTS / f"{key}.webp").convert("RGB"); im = im.crop((0, 0, im.width, min(im.height, round(im.width * ratio))))
    SMALL.mkdir(exist_ok=True); im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(SMALL / f"{name}.webp", quality=q, method=6)
    print(f"{name}  小圖", round((SMALL / f"{name}.webp").stat().st_size / 1024), "KB")


text = DATA.read_text(encoding="utf8"); want = sys.argv[2:]
days = set(re.findall(r'"[\d/]+": "(\w+)"', re.search(r"DAY_PRINTS: \{([^}]*)\}", text)[1]))
cover = re.search(r'id: "%s".*?cover: "(\w+)"' % re.escape(sys.argv[1]), (ROOT / "trips/list.js").read_text(encoding="utf8"), re.S)[1]
used = re.findall(r'^    (\w+): \{', re.search(r"\n  PRINTS: \{\n(.*?)\n  \}", text, re.S)[1], re.M)
for key in [k for k in want if k != "small"] or ([] if want else [k for k in used if re.search(r'\b%s: \["#' % k, text)]):
    if key not in CFG: sys.exit(f"CFG 裡沒有「{key}」，先照上面的說明加一筆")
    old = re.search(r'\b%s: \["(#[0-9a-f]{6})", "(#[0-9a-f]{6})"\]' % key, text)
    if not old: sys.exit(f"trip.js 的 TONES 沒有「{key}」，先加一筆：{key}: [\"#000000\", \"紙色\"]")
    top = make(key, old[2]); text = text.replace(old[0], f'{key}: ["{top}", "{old[2]}"]'); print(key, "天色", top, "紙色", old[2], round((SKY / f"{key}.webp").stat().st_size / 1024), "KB")
DATA.write_text(text, encoding="utf8", newline="\n")
for key in sorted(days):
    if not want or "small" in want or key in want: shrink(key, key, 216, 4 / 3, 66)
if not want or "small" in want or cover in want: shrink(cover, cover + "-c", 440, 1.5, 68)
