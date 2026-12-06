# C 钩缺口量测：给定颜色+圆心+中线半径，把该色所有像素（含被夹块打断的段）按角度直方图，列出 >=25° 的空档。
# 角度用“面坐标”：0°=右, 逆时针为正（=屏幕角取负）。用法: python3 tools/hookmeas.py out.json  (spec 在下方 SPEC)
import sys, json, numpy as np
from PIL import Image
sys.path.insert(0, 'tools')
from ringmeas import masks
def gaps(path, color, c, r, band=10, minrun=5):
    m = masks(np.array(Image.open(path).convert('RGB')))[color]
    ys, xs = np.nonzero(m); d = np.hypot(xs - c[0], ys - c[1]); k = np.abs(d - r) < band
    ang = (-np.degrees(np.arctan2(ys[k] - c[1], xs[k] - c[0]))) % 360   # 面坐标 CCW
    h = np.histogram(ang, bins=72, range=(0, 360))[0] > 2
    out = []; hh = np.r_[h, h]; i = 0
    while i < 72:
        if not hh[i]:
            j = i
            while j < i + 72 and not hh[j]: j += 1
            if j - i >= minrun and (i > 0 or not hh[71]): out.append(dict(gap=(j - i) * 5, frm=i * 5, to=(j * 5) % 360, mid=round(((i + j) / 2 * 5) % 360)))
            i = j
        else: i += 1
    # 起点在 0 的空档若跨 360 已由 i>0 条件排除，再补上跨界的
    if not hh[0] and not hh[71]:
        a = 71
        while not hh[a]: a -= 1
        b = 0
        while not hh[b]: b += 1
        g = (b + 71 - a) * 5
        if g // 5 >= minrun: out.append(dict(gap=g, frm=(a + 1) * 5 % 360, to=b * 5, mid=round(((a + 1) * 5 + g / 2) % 360)))
    return sorted(out, key=lambda q: -q['gap'])
