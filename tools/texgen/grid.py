"""Make labelled local test fixtures in logs/texgen/grid, never in src/tex."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont
from pixels import plate


root = Path("logs/texgen")
views = json.loads((root / "views.json").read_text())
font = ImageFont.load_default(size=48)
for name in sys.argv[1:] or views:
    for direction, camera in views[name].items():
        size = camera["size"]
        with Image.open(root / name / direction / "white.png") as src:
            image = src.convert("RGBA")
        alpha = image.getchannel("A")
        pen = ImageDraw.Draw(image)
        pitch = size // 12
        for i in range(12):
            pen.line((i*pitch, 0, i*pitch, size), "#e01555", width=8 if i % 3 == 0 else 4)
            pen.line((0, i*pitch, size, i*pitch), "#008ccc", width=8 if i % 3 == 0 else 4)
            for j in range(12):
                pos = ((i + .5)*pitch, (j + .5)*pitch)
                code = direction[0].upper() + chr(65 + j) + format(i, "X")
                pen.text(pos, code, anchor="mm", fill="#061747", font=font,
                         stroke_width=2, stroke_fill="#ffdc27")
        image.putalpha(alpha)
        out = root / "grid" / name
        out.mkdir(parents=True, exist_ok=True)
        image.save(out / (direction + ".png"))
        plate(image, out / (direction + ".jpg"))
    print("grid", name)
