"""A4, full-scale alignment templates from the untriangulated profiles."""
from plates import OUT, parts, MEGA, PI, PERF, BRACKET, DECK, SIGNS


def sheet(name, plate, frames, holes):
    lines = ['<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
             '<g font-family="Meiryo,Noto Sans CJK JP,sans-serif" fill="#183249">',
             f'<text x="20" y="23" font-size="7">試作 01   /   {name}   実寸照合用</text>',
             '<text x="20" y="34" font-size="4">A4・倍率 100%・余白調整なし。下の 100 mm 線を実測してから使います。</text>',
             '<text x="105" y="47" text-anchor="middle" font-size="4">▲ 前　上面から見る</text>',
             '<g transform="translate(105,138) scale(1,-1)" fill="none" stroke="#183249" stroke-width=".25">']
    for ring in [plate.exterior, *plate.interiors]:
        points = " ".join(f"{x:.4f},{y:.4f}" for x, y in ring.coords)
        lines.append(f'<polygon points="{points}"/>')
    for x, y, w, h in frames:
        lines.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" stroke="#a74515" stroke-dasharray="2,1"/>')
    for x, y in holes + DECK:
        lines.append(f'<path d="M{x-1},{y}h2 M{x},{y-1}v2" stroke-width=".18"/>')
    legend = ("破線は金具の外形。車輪側から 2 番目と 6 番目の切り欠きで合わせます。"
              if name == "01-Base" else "破線に基板を重ね、4 本の支柱がすべて穴に合うことを確認します。")
    lines.extend(['</g>', f'<text x="20" y="231" font-size="4">{legend}</text>',
                  '<text x="20" y="240" font-size="4">十字はねじの中心です。高さ方向の干渉は合わせ片と実物で確認します。</text>',
                  '<path d="M55,261h100 M55,258v6 M155,258v6" stroke="#183249" stroke-width=".3"/>',
                  '<text x="105" y="271" text-anchor="middle" font-size="4">100 mm</text>', '</g></svg>'])
    (OUT / (name+"-A4.svg")).write_text("\n".join(lines), encoding="utf-8")


def templates():
    shapes = parts()
    frames = [(s*55.5-26, f*55-12.5, 52, 25) for s in SIGNS for f in SIGNS]
    sheet("01-Base", shapes["01-Base"][0], frames, BRACKET)
    frames = [(-66, -23.6, 53.34, 101.6), (10, -9, 56, 85), (-50, -78.5, 100, 50)]
    sheet("02-Deck", shapes["02-Deck"][0], frames, MEGA+PI+PERF)


if __name__ == "__main__":
    templates()
