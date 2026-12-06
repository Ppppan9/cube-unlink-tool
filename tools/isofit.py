# 等角视图拟合量测：立方体剪影 bbox + 若干环圆心（绿/蓝/紫(前面)、顶面橙/蓝）
import sys, json, numpy as np
from PIL import Image
from skimage.color import rgb2hsv
from scipy import ndimage
sys.path.insert(0, 'tools')
from ringmeas import masks, circfit
def cube_mask(a):
    h = rgb2hsv(a / 255.)
    bgish = (h[..., 0] > 0.42) & (h[..., 0] < 0.7) & (h[..., 1] > 0.06)   # 蓝/青背景
    m = ~bgish & (h[..., 2] > 0.45)
    m[:250] = False; m[1050:] = False
    l, n = ndimage.label(m); big = np.argmax(ndimage.sum(m, l, range(1, n + 1))) + 1
    return ndimage.binary_fill_holes(l == big)
def cen(a, c, roi):
    m = masks(a)[c][roi[1]:roi[3], roi[0]:roi[2]]; l, n = ndimage.label(m)
    if not n: return None
    big = np.argmax(ndimage.sum(m, l, range(1, n + 1))) + 1; ys, xs = np.nonzero(l == big)
    cx, cy, r = circfit(np.c_[xs, ys]); return [round(cx + roi[0], 1), round(cy + roi[1], 1)]
def meas(p):
    a = np.array(Image.open(p).convert('RGB'))
    from ringcmp import cube_box
    bb = cube_box(a.astype(int)); out = dict(bbox=bb, w=bb[2] - bb[0], h=bb[3] - bb[1])
    # R 面条：立方体中段行，盒面像素亮度剖面，右侧比 F 面中位暗 >10 的连续列宽
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    cm = (r > 170) & (r - b > 8) & (r - b < 80) & (g > 140)
    band = slice(640, 760); V = np.where(cm[band], (r + g + b)[band] / 3, np.nan)
    with np.errstate(all='ignore'): col = np.nanmedian(V, 0)
    xs = np.where(~np.isnan(col))[0]; xs = xs[(xs > bb[0]) & (xs < bb[2])]
    fmed = np.nanmedian(col[bb[0] + 60: bb[0] + 300]); dark = [x for x in xs if col[x] < fmed - 10 and x > (bb[0] + bb[2]) / 2]
    out['Rface'] = [int(min(dark)), int(max(dark)), int(max(dark) - min(dark) + 1)] if dark else None
    # 顶面可见深度近似：剪影顶端到 F 面上沿（各列最上 cube 像素中位数在中段）——用中列顶 y 与左列顶 y 差
    out['green'] = cen(a, 'green', (60, 520, 300, 760)); out['blue'] = cen(a, 'blue', (200, 480, 380, 680)); out['purple'] = cen(a, 'purple', (320, 540, 580, 780))
    out['top_orange'] = cen(a, 'orange', (60, 330, 330, 470)); out['top_blue'] = cen(a, 'blue', (180, 360, 420, 470))
    return out
if __name__ == '__main__':
    for p in sys.argv[1:]: print(p.split('/')[-1], json.dumps(meas(p)))
