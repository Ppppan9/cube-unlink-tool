# 环/扣子 2D 量测：按颜色分割立方体正面上的零件，输出外径、管粗、圆弧覆盖角(=缺口)、直臂长、高光占比
# python3 tools/ringmeas.py img.png x0,y0,x1,y1 cubeW  -> JSON
import sys, json, numpy as np
from PIL import Image
from skimage.color import rgb2hsv
from skimage.morphology import skeletonize, remove_small_objects
from scipy import ndimage

HUES = {'red': [(0.96, 1.0), (0.0, 0.03)], 'orange': [(0.06, 0.13)], 'green': [(0.2, 0.36)], 'teal': [(0.42, 0.5)],
        'blue': [(0.53, 0.62)], 'purple': [(0.68, 0.8)], 'pink': [(0.86, 0.955)]}

def masks(a):
    h = rgb2hsv(a / 255.0); H, S, V = h[..., 0], h[..., 1], h[..., 2]
    out = {}
    for k, rs in HUES.items():
        m = np.zeros(H.shape, bool)
        for lo, hi in rs: m |= (H >= lo) & (H <= hi)
        out[k] = m & (S > 0.42) & (V > 0.35)
    # 灰色套管 / 蓝灰珠：低饱和偏蓝、比盒面暗
    out['gray'] = (S < 0.3) & (V > 0.35) & (V < 0.72) & (a[..., 2] >= a[..., 0])
    return out

def circfit(p):
    # 迭代剔除直臂/柄后再拟合（稳健圆拟合）
    keep = np.ones(len(p), bool)
    for it in range(5):
        x, y = p[keep, 0].astype(float), p[keep, 1].astype(float)
        A = np.c_[2 * x, 2 * y, np.ones(len(x))]; b = x * x + y * y
        cx, cy, c = np.linalg.lstsq(A, b, rcond=None)[0]; r = np.sqrt(max(c + cx * cx + cy * cy, 0))
        res = np.abs(np.hypot(p[:, 0] - cx, p[:, 1] - cy) - r); thr = max(2.5, np.percentile(res[keep], 70))
        nk = res < thr
        if nk.sum() < 15: break
        keep = nk
    return cx, cy, r

def comp_stats(m, ox, oy, cubeW, img):
    ys, xs = np.nonzero(m)
    dt = ndimage.distance_transform_edt(m); sk = skeletonize(m)
    sy, sx = np.nonzero(sk); thick = float(2 * np.median(dt[sk])) if len(sy) else 0
    d = {'bbox': [int(xs.min() + ox), int(ys.min() + oy), int(xs.max() + ox), int(ys.max() + oy)], 'area': int(m.sum()),
         'thickness_px': round(thick, 1), 'thickness_ratio': round(thick / cubeW, 4)}
    # 高光（截面圆度/光泽的代理）：零件内亮度 > 0.9 的像素占比、亮带相对管粗的位置
    hsv = rgb2hsv(img / 255.0); V, S = hsv[..., 2], hsv[..., 1]
    d['highlight_frac'] = round(float(((V > 0.93) & (S < 0.45) & m).sum() / max(1, m.sum())), 3)
    if len(sy) > 20:
        pts = np.c_[sx, sy]; cx, cy, r = circfit(pts)
        res = np.abs(np.hypot(sx - cx, sy - cy) - r)
        on = res < max(3, thick * 0.6)
        if on.mean() > 0.5 and r < 2.5 * max(m.shape):
            ang = np.degrees(np.arctan2(sy[on] - cy, sx[on] - cx)) % 360
            hist = np.histogram(ang, bins=72, range=(0, 360))[0] > 0
            cover = hist.sum() * 5
            # 最大连续空档 = 缺口
            hh = np.r_[hist, hist]; gap = 0; run = 0
            for v in hh:
                run = 0 if v else run + 1; gap = max(gap, run)
            gap = min(gap, 72) * 5
            gap_mid = None
            if gap and gap < 360:
                run = 0
                for i, v in enumerate(hh):
                    run = 0 if v else run + 1
                    if run * 5 == gap: gap_mid = ((i - run / 2 + 0.5) * 5) % 360; break
            d.update({'center': [round(cx + ox, 1), round(cy + oy, 1)], 'outer_diam_px': round(2 * r + thick, 1),
                      'outer_diam_ratio': round((2 * r + thick) / cubeW, 4), 'centerline_r_px': round(r, 1),
                      'arc_cover_deg': int(cover), 'gap_deg': int(gap), 'gap_center_deg_screen': None if gap_mid is None else round(gap_mid),
                      'arm_len_px': int((~on).sum()), 'thick_to_diam': round(thick / (2 * r + thick), 3)})
    return d

def measure(path, box, cubeW, minarea=150):
    img = np.asarray(Image.open(path).convert('RGB')).astype(int)
    x0, y0, x1, y1 = box; a = img[y0:y1, x0:x1]
    res = {}
    for k, m in masks(a).items():
        m = ndimage.binary_closing(m, iterations=2); m = ndimage.binary_opening(m, iterations=1); m = remove_small_objects(m, max_size=minarea)
        lab, n = ndimage.label(m); comps = []
        for i in range(1, n + 1):
            c = lab == i
            if c.sum() < minarea: continue
            comps.append(comp_stats(c, x0, y0, cubeW, a))
        comps.sort(key=lambda d: -d['area'])
        if comps: res[k] = comps[:4]
    return res

if __name__ == '__main__':
    p, box, cw = sys.argv[1], list(map(int, sys.argv[2].split(','))), float(sys.argv[3])
    print(json.dumps(measure(p, box, cw), ensure_ascii=False, indent=1))
