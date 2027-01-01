"""Top view and bracket mounting references. Matplotlib plus a Japanese font."""
from matplotlib import use
use("Agg")
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
from matplotlib.patches import Rectangle, Circle
from pathlib import Path
from plates import parts, DECK, BRACKET, MEGA, PI, PERF, OUT, SIGNS

font = Path("C:/Windows/Fonts/meiryo.ttc")
jp = FontProperties(fname=font) if font.exists() else FontProperties(family="Noto Sans CJK JP")
ink, pale, sea, rust = "#143149", "#e5edf0", "#097362", "#a84110"


def note(ax, x, y, s, size=12, color=ink, **kw):
    ax.text(x, y, s, fontproperties=jp, fontsize=size, color=color, ha="center", va="center", **kw)


def profile(ax, shape):
    ax.fill(*shape.exterior.xy, edgecolor=ink, facecolor=pale, lw=1.5)
    for cut in shape.interiors:
        ax.fill(*cut.xy, facecolor="white", edgecolor="#8da0aa", lw=.7)


def dots(ax, centres, color):
    for x, y in centres:
        ax.add_patch(Circle((x, y), 2.8, facecolor="white", edgecolor=color, lw=1.6))
        ax.plot([x], [y], ".", color=color, ms=3)


def dim(ax, a, b, label, offset=5):
    ax.annotate("", b, a, arrowprops={"arrowstyle": "|-|", "color": ink, "shrinkA": 0, "shrinkB": 0})
    vertical = a[0] == b[0]
    note(ax, (a[0]+b[0])/2+(offset if vertical else 0), (a[1]+b[1])/2+(0 if vertical else offset),
         label, 11, rotation=90 if vertical else 0)


def draw():
    fig = plt.figure(figsize=(14, 12), dpi=140)
    fig.text(.05, .944, "試作 01    /    車体の組み付け", fontproperties=jp, size=25, color=ink)
    fig.text(.95, .946, "上から見た図    +Y が前    単位 mm    縮尺は図ごとに異なります",
             fontproperties=jp, size=12, ha="right", color=ink)
    geometry = parts()
    left, right = [fig.add_axes([x, .38, .46, .51]) for x in (.022, .518)]
    for ax, name in zip((left, right), ("01-Base", "02-Deck")):
        ax.axis("off")
        ax.set_aspect("equal")
        ax.set(xlim=(-109, 109), ylim=(-112, 112))
        profile(ax, geometry[name][0])
        note(ax, 0, 100, "▲ 前", 13, sea)
        dots(ax, DECK, sea)
    for s in SIGNS:
        for f in SIGNS:
            left.add_patch(Rectangle((90*s-5, 55*f-40), 10, 80, facecolor=ink))
            left.add_patch(Rectangle((45*s-34.5, 55*f-12.5), 69, 25, edgecolor=rust,
                                     facecolor="#d96e29", alpha=.18))
            left.plot([0, 90*s], [55*f]*2, "--", color=rust, lw=.9)
    dots(left, BRACKET, rust)
    dim(left, (-90, -100), (90, -100), "180", -5)
    dim(left, (100, -55), (100, 55), "110", 5)
    note(left, 0, 0, "下面にモーターを固定", 12, rust, bbox=dict(facecolor="white", edgecolor="none", pad=4))
    for x, y, w, h, label, color in [(-66, -23.6, 53.34, 101.6, "Mega\n2560", ink),
                                    (10, -9, 56, 85, "Pi 4B", sea), (-50, -78.5, 100, 50, "100 × 50\n駆動基板", rust)]:
        right.add_patch(Rectangle((x, y), w, h, facecolor=color, edgecolor=color, alpha=.15))
        note(right, x+w/2, y+h/2, label, 14, color)
    for x in (-39, 38):
        note(right, x, 66, "USB ↑", 11)
    for pt in [MEGA, PI, PERF]:
        dots(right, pt, rust)
    dim(right, (-80, -94), (80, -94), "160", -5)
    dim(right, (91, -82), (91, 82), "164", 5)
    for x, heading, body in [
        (.25, "01    主板   160 × 156 × 4", "橙は金具の取付穴、緑は上下をつなぐ支柱。\nモーターの線は各軸にある内側の角穴を通します。"),
        (.75, "02    上板   160 × 164 × 3.2", "橙は基板用の絶縁支柱、緑は主板側の支柱。\n中央の長穴は配線用です。右外側に電源線を逃がします。")]:
        fig.text(x, .36, heading, fontproperties=jp, color=ink, ha="center", size=16)
        fig.text(x, .308, body, fontproperties=jp, color=ink, ha="center", size=12, linespacing=1.6)
    detail = fig.add_axes([.03, .02, .41, .257])
    detail.axis("off")
    detail.set_aspect("equal")
    detail.set(xlim=(-32, 40), ylim=(-24, 25))
    profile(detail, geometry["00-Fit"][0])
    centres = [(x-53, y-55) for x, y in BRACKET if x > 0 and y > 0]
    for x, y in centres:
        detail.add_patch(Circle((x, y), 1.9, fill=False, edgecolor=rust, lw=1.5))
    detail.plot([28.5, 28.5], [-12.5, 12.5], "-", color=rust, lw=2)
    dim(detail, (-12.75, 20), (12.65, 20), "25.4", 2.7)
    dim(detail, (31.5, -10.85), (31.5, 10.85), "21.7", 2.7)
    note(detail, -17, 4.5, "φ3.0    φ3.4", 10)
    note(detail, 10, 0, "車輪側 →", 12, rust)
    fig.text(.48, .228, "00    最初に印刷する合わせ片   54 × 34 × 4", fontproperties=jp, size=17, color=ink)
    fig.text(.48, .185, "右前輪を想定し、４個の取付穴を主板から切り出した形です。", fontproperties=jp, size=12, color=ink)
    fig.text(.48, .063, "1    小穴が並ぶ側を車体の内側へ向けます。\n"
             "2    金具の外面（橙の線）を右端から 1.5 mm 出します。\n"
             "3    金具の切欠きは車輪側から２番目と６番目を使います。\n"
             "4    ねじ頭、金具、車輪が干渉しないか無通電で確認します。",
             fontproperties=jp, size=12, linespacing=1.8, color=ink)
    fig.savefig(OUT / "Mounting.png")
    plt.close(fig)


if __name__ == "__main__":
    draw()
