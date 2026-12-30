"""Sheets that put the pictures of an earlier state beside the same places now, to look through fast.
python pairsheet.py <before dir> <after dir> <out prefix> [per sheet=6] [names...]
Each cell is the left eye at 1651 x 1766, shown at 560 wide; before on the left, after on the right."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
a, b, out = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
per = int(sys.argv[4]) if len(sys.argv) > 4 else 6
want = sys.argv[5:]
font = ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc', 20)
names = sorted(p.name for p in b.glob('*-L.png'))
if want: names = [n for n in names if n[:-6] in want]
W = 560
def cell(p):
    if not p.exists(): return Image.new('RGB', (W, 599), (40, 0, 0))
    im = Image.open(p).convert('RGB')
    return im.resize((W, round(im.size[1] * W / im.size[0])), Image.LANCZOS)
cols = 3
for s in range(0, len(names), per):
    part = names[s:s + per]
    rows = -(-len(part) // cols)
    h = 599 + 30
    sheet = Image.new('RGB', (cols * (2 * W + 12), rows * h), (16, 20, 26))
    d = ImageDraw.Draw(sheet)
    for i, n in enumerate(part):
        x, y = (i % cols) * (2 * W + 12), (i // cols) * h
        d.text((x + 6, y + 3), n[:-6] + '   前 / 後', font=font, fill=(235, 235, 235))
        sheet.paste(cell(a / n), (x, y + 30)); sheet.paste(cell(b / n), (x + W + 2, y + 30))
    f = f'{out}-{s // per + 1}.jpg'
    sheet.save(f, quality=88); print(f, sheet.size, part)
