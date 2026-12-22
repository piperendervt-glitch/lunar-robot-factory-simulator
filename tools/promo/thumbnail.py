# Thumbnails for the video page, in English and Japanese, from one picture of the film (film.py).
# usage: python tools/promo/thumbnail.py <still.png> <out dir>
import sys, pathlib
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter
SRC, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
W, H = 1920, 1080; AMBER = (255, 201, 74); WHITE = (255, 255, 255)
F = 'C:/Windows/Fonts/'
def font(lang, size, heavy=True):
    if lang == 'ja':
        try:
            f = ImageFont.truetype(F + 'NotoSansJP-VF.ttf', size); f.set_variation_by_axes([900 if heavy else 700]); return f
        except Exception: return ImageFont.truetype(F + 'YuGothB.ttc', size)
    return ImageFont.truetype(F + ('seguibl.ttf' if heavy else 'segoeuib.ttf'), size)
def base():
    im = Image.open(SRC).convert('RGB').resize((W, H), Image.LANCZOS)
    im = ImageEnhance.Brightness(im).enhance(1.12); im = ImageEnhance.Contrast(im).enhance(1.08); im = ImageEnhance.Color(im).enhance(1.15)
    shade = Image.new('L', (1, H))                                   # darken the ground under the headline
    for y in range(H): shade.putpixel((0, y), int(235 * max(0, (y - 520) / (H - 520)) ** 1.15))
    im.paste(Image.new('RGB', (W, H), (4, 8, 12)), (0, 0), shade.resize((W, H)))
    return im
def text(im, xy, s, f, fill, spread=10):
    glow = Image.new('L', im.size, 0); ImageDraw.Draw(glow).text(xy, s, font=f, fill=255, stroke_width=spread)
    im.paste(Image.new('RGB', im.size, (0, 0, 0)), (0, 0), glow.filter(ImageFilter.GaussianBlur(8)).point(lambda v: min(255, int(v * 1.5))))
    ImageDraw.Draw(im).text(xy, s, font=f, fill=fill, stroke_width=3, stroke_fill=(0, 0, 0))
def make(lang, tag, line1, line2, size):
    im = base(); d = ImageDraw.Draw(im); f = font(lang, size)
    b1 = d.textbbox((0, 0), line1, font=f, stroke_width=3); b2 = d.textbbox((0, 0), line2, font=f, stroke_width=3)
    gap = int(size * 0.16); x = 70; y2 = H - 78 - b2[3]; y1 = y2 + b2[1] - gap - b1[3]
    assert max(b1[2], b2[2]) + x < W - 250, (lang, 'headline too wide', b1[2], b2[2])   # the page puts the running time bottom right
    text(im, (x, y1), line1, f, WHITE); text(im, (x, y2), line2, f, AMBER)
    ft = font(lang, 44, heavy=False); tb = d.textbbox((0, 0), tag, font=ft); pad = 22; ty = y1 + b1[1] - 44 - (tb[3] - tb[1]) - 2 * 14
    box = [x, ty, x + (tb[2] - tb[0]) + 2 * pad, ty + (tb[3] - tb[1]) + 2 * 14]
    ImageDraw.Draw(im).rectangle(box, fill=(9, 20, 28)); ImageDraw.Draw(im).rectangle([box[0], box[1], box[0] + 7, box[3]], fill=AMBER)
    ImageDraw.Draw(im).text((x + pad + 4 - tb[0], ty + 14 - tb[1]), tag, font=ft, fill=(236, 242, 246))
    out = OUT / f'thumbnail-{lang}.jpg'; q = 92
    while True:
        im.save(out, quality=q, subsampling=0 if q > 85 else 2, optimize=True)
        if out.stat().st_size < 1_900_000 or q <= 70: break
        q -= 4
    print(out.name, im.size, out.stat().st_size, 'bytes, quality', q)
make('en', 'FACTORY AUTOMATION SIM  ·  IN DEVELOPMENT', 'SELF-REPLICATING', 'LUNAR FACTORY', 150)
make('ja', '工場自動化シミュレーションゲーム｜開発中', '自己増殖する', '月面工場', 190)
