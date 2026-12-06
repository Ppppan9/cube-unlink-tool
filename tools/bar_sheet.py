# before / after / ref 三行运动对照：python3 tools/bar_sheet.py beforeDir afterDir x,y,w,h t0,step,n out.png
import sys
from PIL import Image, ImageDraw
bd, ad, crop, ts, out = sys.argv[1:6]
x, y, w, h = map(int, crop.split(',')); t0, st, n = ts.split(','); t0, st, n = float(t0), float(st), int(n)
W = 150; H = int(h * W / w); S = Image.new('RGB', (60 + W * n, 16 + H * 3), 'white'); D = ImageDraw.Draw(S)
for r, lab in enumerate(['before', 'after', 'ref']): D.text((2, 16 + H * r + H // 2), lab, fill='black')
for i in range(n):
    D.text((60 + W * i + 2, 2), f'{t0 + st * i:.2f}', fill='black')
    for r, f in enumerate([f'{bd}/tool_{i}.png', f'{ad}/tool_{i}.png', f'{ad}/ref_{i}.png']):
        S.paste(Image.open(f).convert('RGB').crop((x, y, x + w, y + h)).resize((W, H)), (60 + W * i, 16 + H * r))
S.save(out); print(out, S.size)
