#!/usr/bin/env python3
"""并排对比 + 像素测量。用法: compare.py tool.png ref.png out.png [label]"""
import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def load(p):
    im = Image.open(p).convert('RGB')
    if im.size != (720, 1280): im = im.resize((720, 1280), Image.LANCZOS)
    return im, np.asarray(im).astype(int)

def cube_mask(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (r > 175) & (r - b >= 28) & (g > 150) & (np.abs((r - g) - (g - b)) < 30) & (r - g < 40)

def bbox(m, y0=120, y1=1040):
    mm = m.copy(); mm[:y0] = False; mm[y1:] = False
    rows = np.nonzero(mm.sum(1) > 25)[0]; cols = np.nonzero(mm.sum(0) > 25)[0]
    if not len(rows): return None
    return [int(cols.min()), int(rows.min()), int(cols.max()), int(rows.max())]

def med(a, x, y, r=3):
    return [int(v) for v in np.median(a[y - r:y + r + 1, x - r:x + r + 1].reshape(-1, 3), 0)]

def measure(a):
    m = cube_mask(a); bb = bbox(m)
    out = {'cube_bbox': bb}
    if bb:
        cx, cy = (bb[0] + bb[2]) // 2, (bb[1] + bb[3]) // 2
        out['cube_center_rgb'] = med(a, cx, cy, 6)
        out['cube_lower_rgb'] = med(a, cx, bb[3] - 12, 3)
    out['bg_top'] = med(a, 360, 120); out['bg_left'] = med(a, 20, 640); out['bg_bottom'] = med(a, 360, 1250)
    out['restart_rgb'] = med(a, 40, 30, 2); out['title_dark_px'] = int(((a[15:60, 250:470].sum(2)) < 260).sum())
    # 道具卡橙边
    b = a[1040:1200]; br = (b[..., 0] > 180) & (b[..., 1] > 80) & (b[..., 1] < 150) & (b[..., 2] < 110)
    ys, xs = np.nonzero(br)
    if len(xs):
        L = xs < 360
        if L.any(): out['rocket_card'] = [int(xs[L].min()), int(ys[L].min() + 1040), int(xs[L].max()), int(ys[L].max() + 1040)]
        if (~L).any(): out['hammer_card'] = [int(xs[~L].min()), int(ys[~L].min() + 1040), int(xs[~L].max()), int(ys[~L].max() + 1040)]
    return out

def main():
    tool, ref, outp = sys.argv[1:4]; label = sys.argv[4] if len(sys.argv) > 4 else ''
    ti, ta = load(tool); ri, ra = load(ref)
    mt, mr = measure(ta), measure(ra)
    diff = np.abs(ta - ra).mean()
    G = Image.new('RGB', (1440 + 20, 1280 + 60), 'white'); G.paste(ti, (0, 60)); G.paste(ri, (740, 60))
    d = ImageDraw.Draw(G)
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
    except Exception: f = None
    d.text((10, 15), f'TOOL  {label}', fill='black', font=f); d.text((750, 15), 'REFERENCE', fill='black', font=f)
    for (bb, ox, col) in [(mt.get('cube_bbox'), 0, 'red'), (mr.get('cube_bbox'), 740, 'blue')]:
        if bb: d.rectangle([bb[0] + ox, bb[1] + 60, bb[2] + ox, bb[3] + 60], outline=col, width=2)
    G.save(outp)
    print(json.dumps({'label': label, 'mean_abs_diff': round(float(diff), 2), 'tool': mt, 'ref': mr}))

if __name__ == '__main__': main()
