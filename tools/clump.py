# 绿碎块成簇度：连通块数量与平均块面积（tool vs ref）：python3 tools/clump.py stripdir t0 step
import sys, glob; from PIL import Image; import numpy as np; from scipy import ndimage
d, t0, st = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); n = len(glob.glob(d + '/tool_*.png'))
for i in range(n):
    o = []
    for k in ['tool', 'ref']:
        a = np.asarray(Image.open(f'{d}/{k}_{i}.png').convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
        m = (g > 170) & (r < 190) & (r > 60) & (b < 120) & (g - b > 80); m[:380] = False; m[900:] = False; m[:, 330:] = False
        lab, nb = ndimage.label(m); sz = np.bincount(lab.ravel())[1:]; sz = sz[sz >= 6]
        o.append('%s blobs=%3d mean=%5.1f big(>150)=%d' % (k, len(sz), sz.mean() if len(sz) else 0, (sz > 150).sum()))
    print(round(t0 + i * st, 3), ' | '.join(o))
