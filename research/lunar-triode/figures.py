"""Generate static, self-contained SVG charts and a dimensioned section."""
from pathlib import Path
from html import escape
import csv

HERE = Path(__file__).resolve().parent
INK = "#172b40"
MUTED = "#43586d"
BLUE = "#145da0"
GOLD = "#bc5c08"
TEAL = "#047960"
GRID = "#d4dfe5"


class Drawing:
    def __init__(self, w, h, title):
        self.s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="Meiryo, Yu Gothic, sans-serif">',
                  f'<title>{escape(title)}</title>',
                  f'<rect width="{w}" height="{h}" fill="#fff"/>']
        self.label(32, 40, title, 23, bold=True)

    def line(self, x, y, xx, yy, c=MUTED, w=1, dashed=False):
        dash = ' stroke-dasharray="5,5"' if dashed else ''
        self.s.append(f'<path d="M{x} {y}L{xx} {yy}" fill="none" stroke="{c}" stroke-width="{w}"{dash}/>')

    def rect(self, x, y, w, h, c):
        self.s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>')

    def label(self, x, y, text, size=15, c=INK, anchor="start", bold=False):
        weight = 'bold' if bold else 'normal'
        self.s.append(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="{c}">{escape(str(text))}</text>')

    def save(self, name):
        (HERE / (name+".svg")).write_text("\n".join(self.s+["</svg>",""]), encoding="utf-8")


def curve(name, grid, series, limit):
    label = "グリッド電圧 Vg" if grid else "陽極電圧 Va"
    a, b = (-12, 0) if grid else (0, 120)
    plot = Drawing(860, 480, f"陽極電流 Ia と{label}の関係")
    plot.label(32, 73, "Ia  (µA)", 15, MUTED)
    plot.label(360, 464, label+"  (V)", 16, anchor="middle")
    plot.label(827, 41, "CaO 仮定　1,260 K", 16, TEAL, "end")
    def X(x):
        return 78+(x-a)*576/(b-a)
    def Y(y):
        return 406-y*.35
    for j in range(7):
        v = a+(b-a)*j//6
        plot.line(X(v), Y(0), X(v), Y(900), GRID)
        plot.label(X(v), 430, v, anchor="middle")
    for y in range(0, 901, 150):
        plot.line(78, Y(y), 654, Y(y), GRID)
        plot.label(66, Y(y)+5, y, anchor="end")
    plot.line(78, Y(limit), 654, Y(limit), MUTED, 1, True)
    plot.label(680, Y(limit)+4, "放出上限 860 µA", 15, MUTED)
    colors = (BLUE, GOLD, TEAL, "#8639a0", "#a5334e")
    for j, (title, data) in enumerate(series):
        pts = ' '.join(f'{X(x):.2f},{Y(y):.2f}' for x, y in data)
        plot.s.append(f'<polyline points="{pts}" fill="none" stroke="{colors[j]}" stroke-width="3" stroke-linejoin="round"/>')
        dy = 176+j*40
        plot.line(680, dy, 711, dy, colors[j], 3)
        plot.label(720, dy+5, title)
    plot.save(name)


def section():
    p = Drawing(930, 535, "平板三極管の断面　｜　寸法は mm")
    p.label(890, 40, "中心部を拡大", 15, MUTED, "end")
    # 80 px/mm. Cathode at y=365, grid at 293, plate at 93.
    p.rect(42, 61, 640, 32, INK)
    p.label(716, 83, "Fe 陽極　厚さ 0.4", 16)
    p.line(42, 293, 682, 293, MUTED, 1, True)
    for x in (122, 282, 442, 602):
        p.s.append(f'<circle cx="{x}" cy="293" r="12" fill="{BLUE}"/>')
    p.label(716, 298, "Fe 格子　直径 0.30", 16, BLUE)
    for x in (282, 442):
        p.line(x, 245, x, 277)
    p.line(282, 253, 442, 253)
    p.label(362, 240, "ピッチ 2.0", anchor="middle")
    for x, y, yy, tag in ((90, 93, 293, "b = 2.5"), (90, 293, 365, "a = 0.9")):
        p.line(x, y, x, yy)
        for h in (y, yy):
            p.line(x-7, h, x+7, h)
        p.label(x+14, (y+yy)/2+5, tag, 16)
    p.line(82, 365, 202, 365, MUTED, 1, True)
    for x in (240, 362, 484):
        p.line(x, 355, x, 132, TEAL, 2, True)
        p.line(x-6, 144, x, 132, TEAL, 2)
        p.line(x+6, 144, x, 132, TEAL, 2)
    p.label(383, 172, "電子", 15, TEAL)
    for y, h, color, tag, ty in (
        (365, 16, GOLD, "CaO 放出層  0.2", 352),
        (381, 16, "#596f83", "Ti 陰極  0.2", 384),
        (397, 24, "#b6c7d2", "Al₂O₃ 絶縁層  0.3", 416),
        (421, 16, "#a5334e", "Ti ヒーター  0.2", 448)):
        if y == 421:
            for j in range(7):
                p.rect(206+48*j, y, 24, h, color)
        else:
            p.rect(202, y, 320, h, color)
        p.line(522, y+h/2, 600, y+h/2)
        p.line(600, y+h/2, 690, ty-5)
        p.label(716, ty, tag, 16)
    for x in (202, 522):
        p.line(x, 447, x, 478)
    p.line(202, 464, 522, 464)
    p.label(362, 489, "放出面 4.0 × 4.0", 16, anchor="middle")
    p.label(32, 518, "格子線は紙面に垂直。支持柱、端子、遮塵カバーまたはガラス外囲器を省略。", 14, MUTED)
    p.save("section")


def board():
    """Render the placed cell types and one frame of the oscillator calculation."""
    def read(name):
        with (HERE/name).open(encoding="utf-8", newline="") as f:
            return list(csv.DictReader(f))
    kind = {}
    net = (HERE/"cpu_net.txt").read_text(encoding="utf-8").splitlines()
    for line in net[4:]:
        group, name = line.split()[:2]
        kind[name] = group
    key = [("記憶", BLUE), ("演算・選択", TEAL), ("発振・分配", GOLD),
           ("その他", "#8195a6"), ("空き", GRID)]
    p = Drawing(960, 508, "放熱板への配置案と二相クロック")
    p.label(32, 74, "2.0 × 1.8 m　1 マス 1 ゲート", 16, bold=True)
    for r in read("layout.csv"):
        name = r["gate"]
        g = kind.get(name, "clock")
        c = (4 if name == "spare" else 0 if g.startswith("ff_") else
             1 if g in ("adder", "select") else 2 if g == "clock" else 3)
        p.rect(32+int(r["col"])*20, 95+int(r["row"])*23, 18, 21, key[c][1])
    for i, (s, color) in enumerate(key):
        x = (32, 110, 228, 345, 425)[i]
        p.rect(x, 465, 11, 11, color)
        p.label(x+16, 476, s, 14)
    phases = read("clock_phases.csv")
    start = float(phases[0]["start_us"])
    end = float(phases[-1]["start_us"])+float(phases[-1]["duration_us"])
    p.label(501, 74, "両方が H の間に信号が落ち着く", 16, bold=True)
    wave = read("clock.csv")
    def x(t):
        return 508+(t-start)*415/(end-start)
    for a in phases:
        left = x(float(a["start_us"]))
        if a["MH_SH"] == "HH":
            p.rect(left, 110, float(a["duration_us"])*415/(end-start), 287, "#e5f5ed")
    for k, top, c in (("MH", 130, BLUE), ("SH", 290, GOLD)):
        p.label(462, top+52, k, 16, c, bold=True)
        for v in (40, 80):
            y = top+(80-v)*2.1
            p.line(508, y, 923, y, GRID)
            p.label(500, y+5, v, 13, MUTED, "end")
        pts = " ".join(f'{x(t):.1f},{top+(80-float(a[k+"_V"]))*2.1:.1f}'
                       for a in wave for t in [float(a["t_us"])] if start <= t <= end)
        p.s.append(f'<polyline fill="none" stroke="{c}" stroke-width="3" points="{pts}"/>')
    p.label(488, 109, "V", 13, MUTED)
    for i in range(0, 14, 2):
        p.label(x(start+i*1000), 419, i, 14, MUTED, "middle")
    p.label(715, 448, "1 周期の経過時間 (ms)", anchor="middle")
    p.label(715, 477, "MH が L で前段、SH が L で後段に書き込む", 15, anchor="middle")
    p.save("panel")
