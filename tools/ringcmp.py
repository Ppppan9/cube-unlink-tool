# 逐帧对比工具/参考的环与扣子 2D 几何：python3 tools/ringcmp.py out.json t1 t2 ...（图在 /workspace/snap/rc/{tool,ref}_t.png）
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage
from skimage.morphology import remove_small_objects
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from ringmeas import masks, comp_stats

def cube_box(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (r > 225) & (g > 200) & (b > 170) & (r - b > 12) & (r - b < 70)
    m[:200] = False; m[1080:] = False
    m = ndimage.binary_opening(m, iterations=3); lab, n = ndimage.label(m)
    if not n: return None
    i = np.argmax(np.bincount(lab.ravel())[1:]) + 1; ys, xs = np.nonzero(lab == i)
    return [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]

def measure(path):
    img = np.asarray(Image.open(path).convert('RGB')).astype(int); cb = cube_box(img)
    x0, y0, x1, y1 = cb; cw = x1 - x0; a = img[y0:y1, x0:x1]; out = []
    for k, m in masks(a).items():
        m = ndimage.binary_closing(m, iterations=3); m = ndimage.binary_opening(m, iterations=1); m = remove_small_objects(m, max_size=180)
        lab, n = ndimage.label(m)
        for i in range(1, n + 1):
            c = lab == i
            if c.sum() < 180: continue
            d = comp_stats(c, x0, y0, cw, a); d['color'] = k
            bx = d['bbox']; d['face_pos'] = [round(((bx[0] + bx[2]) / 2 - x0) / cw, 3), round(((bx[1] + bx[3]) / 2 - y0) / (y1 - y0), 3)]
            out.append(d)
    return {'cube_bbox': cb, 'cube_w': cw, 'parts': out}

def match(T, R):
    pairs = []; used = set()
    for r in sorted(R['parts'], key=lambda d: -d['area']):
        best = None; bd = 1e9
        for j, t in enumerate(T['parts']):
            if j in used or t['color'] != r['color']: continue
            dd = np.hypot(t['face_pos'][0] - r['face_pos'][0], t['face_pos'][1] - r['face_pos'][1])
            if dd < bd and dd < 0.25: bd = dd; best = j
        if best is not None: used.add(best); pairs.append((T['parts'][best], r))
    return pairs

KEYS = ['thickness_px', 'outer_diam_px', 'gap_deg', 'arc_cover_deg', 'arm_len_px', 'area', 'highlight_frac']
if __name__ == '__main__':
    out = {}
    for t in sys.argv[2:]:
        T = measure(f'/workspace/snap/rc/tool_{t}.png'); R = measure(f'/workspace/snap/rc/ref_{t}.png'); rows = []
        print(f'== t{t} cube tool {T["cube_bbox"]} ref {R["cube_bbox"]}')
        for tp, rp in match(T, R):
            row = {'color': rp['color'], 'ref': rp, 'tool': tp, 'delta': {}}
            for k in KEYS + ['face_pos']:
                if k in tp and k in rp:
                    if k == 'face_pos': row['delta'][k] = [round(tp[k][0] - rp[k][0], 3), round(tp[k][1] - rp[k][1], 3)]
                    elif rp[k]: row['delta'][k] = {'tool': tp[k], 'ref': rp[k], 'diff': round(tp[k] - rp[k], 2), 'pct': round(100 * (tp[k] - rp[k]) / rp[k], 1)}
            rows.append(row)
            dd = row['delta']
            print(' %-6s pos ref%s Δ%s | thick %s→%s | OD %s→%s | gap %s→%s | arm %s→%s' % (rp['color'], rp['face_pos'], dd.get('face_pos'),
                  rp.get('thickness_px'), tp.get('thickness_px'), rp.get('outer_diam_px'), tp.get('outer_diam_px'), rp.get('gap_deg'), tp.get('gap_deg'), rp.get('arm_len_px'), tp.get('arm_len_px')))
        out[f't{t}'] = {'tool_cube': T['cube_bbox'], 'ref_cube': R['cube_bbox'], 'pairs': rows,
                        'unmatched_ref': [p for p in R['parts'] if not any(p is r for _, r in match(T, R))]}
    json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
