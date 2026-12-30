"""Point my eyes at places where fine regular texture appeared on the ground between two sets of pictures.
python lattice.py <before dir> <after dir> [out dir]
For every <name>-L.png in both: luminance, high-pass (|image - blur|), mean over 24 px blocks.
A block is flagged when its high-pass energy more than tripled (and rose by 1.2 of 255) while it is not black.
Prints the places by flagged blocks and writes an overlay (after picture, flagged blocks boxed) for each with any."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
a, b = Path(sys.argv[1]), Path(sys.argv[2])
out = Path(sys.argv[3]) if len(sys.argv) > 3 else None
if out: out.mkdir(parents=True, exist_ok=True)
B = 24
def planes(f):
    im = Image.open(f).convert('L')
    x = np.asarray(im, np.float32)
    lo = np.asarray(im.filter(ImageFilter.GaussianBlur(2.5)), np.float32)
    h, w = x.shape
    h, w = h // B * B, w // B * B
    hp = np.abs(x - lo)[:h, :w].reshape(h // B, B, w // B, B).mean((1, 3))
    mean = x[:h, :w].reshape(h // B, B, w // B, B).mean((1, 3))
    return hp, mean
rows = []
for f in sorted(b.glob('*-L.png')):
    g = a / f.name
    if not g.exists(): continue
    hb, mb = planes(g); ha, ma = planes(f)
    if ha.shape != hb.shape: continue
    flag = (ha > 3 * hb + 1.2) & (ma > 3)
    darker = float((mb - ma)[flag].mean()) if flag.any() else 0
    rows.append((int(flag.sum()), f.name[:-6], round(darker, 1), round(float(np.abs(ma - mb).mean()), 2)))
    if out and flag.sum() >= 6:
        im = Image.open(f).convert('RGB'); d = ImageDraw.Draw(im)
        for y, x in zip(*np.nonzero(flag)):
            d.rectangle((x * B, y * B, x * B + B - 1, y * B + B - 1), outline=(255, 60, 60))
        im.resize((im.size[0] // 2, im.size[1] // 2), Image.LANCZOS).save(out / (f.name[:-6] + '.jpg'), quality=85)
for n, name, darker, change in sorted(rows, reverse=True):
    print(f'{n:5d} {name:26s} darker {darker:6.1f}  mean change {change:5.2f}')
