# 橙/黄碎块像素量、质心、扩散：python3 tools/omeas.py stripdir t0 step x,y,w,h
import sys, glob; from PIL import Image; import numpy as np
d, t0, st = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); x, y, w, h = map(int, sys.argv[4].split(','))
n = len(glob.glob(d + '/tool_*.png'))
for i in range(n):
    out = []
    for k in ['tool', 'ref']:
        a = np.asarray(Image.open(f'{d}/{k}_{i}.png').convert('RGB')).astype(int)[y:y + h, x:x + w]; r, g, b = a[..., 0], a[..., 1], a[..., 2]
        m = (r > 220) & (g > 140) & (g < 200) & (b < 90); ys, xs = np.nonzero(m)
        out.append('%s px=%5d c=(%d,%d) s=(%d,%d)' % (k, m.sum(), xs.mean() + x, ys.mean() + y, xs.std(), ys.std()) if m.sum() > 20 else k + ' 0')
    print(round(t0 + i * st, 3), ' | '.join(out))
