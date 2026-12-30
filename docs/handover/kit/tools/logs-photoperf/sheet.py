"""Labelled comparison sheets for the study. sheet(cells, columns, width, out): cells are (path, crop box or None, label)."""
from PIL import Image, ImageDraw, ImageFont
FONT = 'C:/Windows/Fonts/meiryob.ttc'

def sheet(cells, columns, width, out, bar=44, gap=6, quality=88):
    font = ImageFont.truetype(FONT, int(bar * .55))
    tiles = []
    for path, box, label in cells:
        im = Image.open(path).convert('RGB')
        if box: im = im.crop(box)
        h = round(im.height * width / im.width)
        im = im.resize((width, h), Image.LANCZOS)
        tile = Image.new('RGB', (width, h + bar), (24, 24, 24))
        tile.paste(im, (0, bar))
        ImageDraw.Draw(tile).text((10, bar * .16), label, font=font, fill=(240, 240, 240))
        tiles.append(tile)
    rows = [tiles[i:i + columns] for i in range(0, len(tiles), columns)]
    heights = [max(t.height for t in r) for r in rows]
    W = columns * width + (columns - 1) * gap
    H = sum(heights) + (len(rows) - 1) * gap
    page = Image.new('RGB', (W, H), (255, 255, 255))
    y = 0
    for r, h in zip(rows, heights):
        for i, t in enumerate(r): page.paste(t, (i * (width + gap), y))
        y += h + gap
    page.save(out, quality=quality)
    print(out, page.size)
