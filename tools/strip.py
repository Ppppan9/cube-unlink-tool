import sys
from PIL import Image, ImageDraw
d, n, crop, out, ts = sys.argv[1], int(sys.argv[2]), [int(v) for v in sys.argv[3].split(',')], sys.argv[4], sys.argv[5].split(',')
x, y, w, h = crop; import os; sc = min(1.5, float(os.environ.get('SW', 250)) / w)
cw, ch = int(w * sc), int(h * sc)
cols = min(n, int(os.environ.get('COLS', 8))); rows = (n + cols - 1) // cols
G = Image.new('RGB', (cols * cw, rows * (2 * ch + 16)), 'white'); D = ImageDraw.Draw(G)
for i in range(n):
    c, r = i % cols, i // cols; oy = r * (2 * ch + 16)
    for k, nm in enumerate(['tool', 'ref']):
        im = Image.open(f'{d}/{nm}_{i}.png').convert('RGB')
        if im.size != (720, 1280): im = im.resize((720, 1280))
        G.paste(im.crop((x, y, x + w, y + h)).resize((cw, ch)), (c * cw, oy + 14 + k * ch))
    D.text((c * cw + 3, oy + 1), ts[i], fill='black')
G.save(out); print(out, G.size)
