"""Where two sets of place pictures differ. python diff.py <dir a> <dir b> [overlay dir] [threshold=8]
Prints, per place, the mean absolute difference and the share of pixels that moved by more than the threshold.
With an overlay dir: for places with more than 0.3 % such pixels, writes picture b at half size with those pixels in red."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
a, b = Path(sys.argv[1]), Path(sys.argv[2])
out = Path(sys.argv[3]) if len(sys.argv) > 3 else None
thr = int(sys.argv[4]) if len(sys.argv) > 4 else 8
if out: out.mkdir(parents=True, exist_ok=True)
rows = []
for f in sorted(b.glob('*-L.png')):
    g = a / f.name
    if not g.exists(): rows.append((-1, f.name[:-6], 0)); continue
    x = np.asarray(Image.open(g).convert('RGB'), np.int16); y = np.asarray(Image.open(f).convert('RGB'), np.int16)
    if x.shape != y.shape: rows.append((-2, f.name[:-6], 0)); continue
    d = np.abs(x - y); m = d.max(2) > thr
    share = m.mean() * 100
    rows.append((share, f.name[:-6], d.mean()))
    if out and share > .3:
        im = y.astype(np.uint8).copy(); im[m] = (255, 40, 40)
        Image.fromarray(im).resize((im.shape[1] // 2, im.shape[0] // 2), Image.LANCZOS).save(out / (f.name[:-6] + '.jpg'), quality=85)
for share, name, mean in sorted(rows, reverse=True):
    print(f'{share:8.3f} %  {name:26s} mean abs {mean:6.3f}')
