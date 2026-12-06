#!/usr/bin/env python3
"""粗略合成 AE timeline.json 的某一帧（只做 2D：位置/缩放/不透明度 + PNG 序列），用来核对导出是否和页面一致。
用法: ae_composite.py <解压目录> <秒> out.png"""
import sys, json, os, bisect
from PIL import Image
d, T, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
tl = json.load(open(os.path.join(d, 'timeline.json')))
A = {a['id']: a for a in tl['assets']}
main = [c for c in tl['comps'] if c['id'] == tl['mainComp']][0]
W, H, fps = main['w'], main['h'], main['fps']
def val(p, t):
    if not isinstance(p, dict): return p
    ts, vs = p['t'], p['v']
    if t <= ts[0]: return vs[0]
    if t >= ts[-1]: return vs[-1]
    i = bisect.bisect_right(ts, t) - 1; u = (t - ts[i]) / (ts[i + 1] - ts[i])
    a, b = vs[i], vs[i + 1]
    return [x + (y - x) * u for x, y in zip(a, b)] if isinstance(a, list) else a + (b - a) * u
img = Image.new('RGBA', (W, H), (0, 0, 0, 255))
for L in main['layers']:
    src = L.get('src', {})
    if 'asset' not in src or src['asset'] not in A or A[src['asset']]['file'].endswith('.wav'): continue
    if L.get('in') is not None and T < L['in'] - 1e-6: continue
    if L.get('out') is not None and T >= L['out'] - 1e-6: continue
    a = A[src['asset']]
    if a.get('seq'):
        f = os.path.join(d, 'assets/cube3d/cube_%05d.png' % int(T * fps + 1e-6))
        im = Image.open(f).convert('RGBA')
    else:
        im = Image.open(os.path.join(d, a['file'])).convert('RGBA')
    tr = L['tr']; anc = val(tr['anchor'], T); pos = val(tr['position'], T); scl = val(tr.get('scale', [100, 100]), T); op = val(tr.get('opacity', 100), T)
    sx, sy = scl[0] / 100, scl[1] / 100
    if abs(sx) < 1e-3 or abs(sy) < 1e-3: continue
    im2 = im.resize((max(1, int(round(im.width * abs(sx)))), max(1, int(round(im.height * abs(sy))))))
    if sx < 0: im2 = im2.transpose(Image.FLIP_LEFT_RIGHT)
    if op < 100:
        al = im2.split()[3].point(lambda v: int(v * op / 100)); im2.putalpha(al)
    x = pos[0] - anc[0] * abs(sx); y = pos[1] - anc[1] * abs(sy)
    img.alpha_composite(im2, (int(round(x)), int(round(y))))
img.convert('RGB').save(out)
