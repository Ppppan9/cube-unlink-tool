# 参考视频手套位置跟踪：python3 tools/glove.py t0 t1 [fps]
import sys, subprocess, numpy as np
from PIL import Image
t0, t1 = float(sys.argv[1]), float(sys.argv[2]); fps = float(sys.argv[3]) if len(sys.argv) > 3 else 30
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t0), '-i', '/workspace/t337-unlink-frames/reference.mp4', '-t', str(t1 - t0), '-vf', f'fps={fps}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
n = len(raw) // (720 * 1280 * 3); a = np.frombuffer(raw[:n * 720 * 1280 * 3], np.uint8).reshape(n, 1280, 720, 3).astype(int)
for i in range(n):
    f = a[i]; r, g, b = f[..., 0], f[..., 1], f[..., 2]
    m = (r > 238) & (g > 238) & (b > 238) & (abs(r - b) < 10); m[:150] = False; m[1040:] = False
    ys, xs = np.nonzero(m)
    if m.sum() < 400: print(round(t0 + i / fps, 3), 'none'); continue
    # 指尖 = 手套最上方像素附近
    top = ys.min(); tx = xs[ys < top + 12].mean()
    print(round(t0 + i / fps, 3), 'px', m.sum(), 'c', int(xs.mean()), int(ys.mean()), 'tip', int(tx), int(top))
