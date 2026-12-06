# 沿径向剖面量管粗：对已拟合圆心/半径的零件，在覆盖角内每 5° 采一条径向线，数同色像素 → 管粗中位数
import sys, json, numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from ringmeas import masks
def prof(img, color, c, r, th):
    m = masks(img)[color]; out = []
    for a in np.radians(np.arange(0, 360, 5)):
        rs = np.arange(max(1, r - th * 1.5), r + th * 1.5, 0.5); xs = (c[0] + rs * np.cos(a)).astype(int); ys = (c[1] + rs * np.sin(a)).astype(int)
        ok = (xs >= 0) & (xs < img.shape[1]) & (ys >= 0) & (ys < img.shape[0]); v = m[ys[ok], xs[ok]]
        if v.sum() > 4: out.append(v.sum() * 0.5)
    return round(float(np.median(out)), 1) if out else None, len(out)
if __name__ == '__main__':
    d = json.load(open(sys.argv[1])); res = []
    for t, fr in d.items():
        imgs = {k: np.asarray(Image.open(f'/workspace/snap/rc/{k}_{t[1:]}.png').convert('RGB')).astype(int) for k in ['tool', 'ref']}
        for p in fr['pairs']:
            row = {'t': t, 'color': p['color'], 'ref_pos': p['ref']['face_pos']}
            for k in ['tool', 'ref']:
                q = p[k]
                if 'center' in q and q.get('outer_diam_px', 999) < 200:
                    row[k + '_thick'], row[k + '_n'] = prof(imgs[k], p['color'], q['center'], q['centerline_r_px'], q['thickness_px'])
                    row[k + '_OD'] = q['outer_diam_px']; row[k + '_gap'] = q['gap_deg']; row[k + '_gapdir'] = q['gap_center_deg_screen']
            if row.get('tool_thick') and row.get('ref_thick'): res.append(row)
    for r in res: print(r)
    json.dump(res, open(sys.argv[2], 'w'), indent=1)
