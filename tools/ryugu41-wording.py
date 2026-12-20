"""Refresh the bilingual inventory after the marker in docs/ryugu41-wording.md."""
import html
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
DOC = ROOT / "docs" / "ryugu41-wording.md"
MARKER = "<!-- ryugu41-wording -->"
FILES = {
    "departure": "トップ画面と出発点",
    "game": "出発点の確認、月面の操作、時間と知らせ",
    "ryugu-ui": "案内、行き方、往路と復路、遠征の状況と実行できない理由",
    "ryugu-charts": "軌道、日程、月の着地点の図",
    "manifest": "地球の打ち上げ機の大きさ",
    "ryugu-craft-ui": "機体の構成と持ち帰れる量の予測",
    "town-cargo": "地球から手配する機材",
    "port-ui": "宇宙港での積み込み",
    "ryugu-clock": "予定の時刻まで進める操作",
    "ryugu-desk": "地表での作業、送信前の予測、送信した計画、報告、知らせ",
    "ryugu-atlas": "地図、行き先、凡例とマウスの操作",
    "ryugu-view": "近景、全景と空の札",
    "ryugu-pods": "月で運ぶ密閉容器、倉庫と中身の内訳",
    "atlas": "月面の地図",
    "station-panel": "月で受信した指示の記録",
    "energy": "給電",
    "economy-ui": "収支",
    "contracts": "地球の契約",
    "winter-ui": "年間の取り組み",
}
# In shared screens, include the common controls reached on this trip,
# without bringing the rest of base operations into the Ryugu inventory.
SHARED = {
    "game": (r"Ryugu|ryugu|sealed pod|expedition|運搬の指示|運搬を指示|現在のミッション|"
             r"続きから|いまの記録|選んだ時点|新しく打ち上げ|基地の保存を読み込めません|基地の倉庫|地球との窓口|"
             r"再生・一時停止|^倍率$|^計算上限$|空白キーで停止|スペースキーで停止|^残り目安$|"
             r"に一時停止しました|^積込$|^走行$|^荷下ろし$|^充電$|基地」で視点を戻します|立ち往生した採掘ローバーを再始動|"
             r"指示を実行できません|採掘ローバー 01|^知らせ$|^月面の案内$|^案内$|^運営$|^早送り"),
    "manifest": r"^(?:小型|中型|大型|特大型)$",
    "town-cargo": r"リュウグウ|岩をつかむ爪|密閉容器|射出用の補強台|制御用チップ|計算チップ",
    "port-ui": r"リュウグウ",
    "atlas": r"密閉容器",
    "station-panel": r"密閉容器|リュウグウ|指示を実行できず|指示受信|指示の受信記録|出来事の記録|送信待ちの指示",
    "energy": r"遠征",
    "economy-ui": r"リュウグウ",
    "contracts": r"リュウグウ|岩をつかんで|試料を載せて",
    "winter-ui": r"リュウグウ|月面に届いた炭素|密閉容器|遠征計画",
}
JP = re.compile(r"[\u3041-\u30ff\u3400-\u9fff]")
STRING = r"'(?:\\.|[^'\\\n])*'"
PAIR = re.compile(f"({STRING})\\s*([,:])\\s*({STRING})")
WORDS = re.compile(STRING)
TOKEN = re.compile(STRING + r'|"(?:\\.|[^"\\\n])*"|[()\[\]{},]')
TAG = re.compile(r"</?[a-zA-Z][^>]*>")


def arguments(source, start):
    """Return the two argument expressions of D(...), keeping nested commas."""
    depth, comma = 0, None
    for token in TOKEN.finditer(source, start):
        char = token.group()
        if char in ("(", "[", "{"):
            depth += 1
        elif char in (")", "]", "}"):
            if not depth:
                if comma:
                    return source[start:comma], source[comma + 1:token.start()], token.end()
                return None
            depth -= 1
        elif char == "," and not depth:
            comma = token.start()
    return None


def phrase(expression):
    """Render a changing number, date or name in the proper language order."""
    chunks, offset = [], 0
    for word in WORDS.finditer(expression):
        if expression[offset:word.start()].strip(" +\n\t"):
            chunks.append("…")
        chunks.append(word.group()[1:-1].replace("\\'", "'"))
        offset = word.end()
    if expression[offset:].strip(" +\n\t"):
        chunks.append("…")
    content = html.unescape(TAG.sub(" ", "".join(chunks)))
    return content.strip().replace("|", r"\|") or "…"


def inventory(name):
    source = (SRC / (name + ".mjs")).read_text(encoding="utf-8")
    if name == "departure":
        source = source[:source.index("export function displaySettings")]
    covered, found = [], []

    def add(start, end, ja, en):
        covered.append((start, end))
        if name in SHARED and not re.search(SHARED[name], ja + "\n" + en, re.I | re.M):
            return
        if (ja, en) in (("ja", "en"), ("…", "…")):
            return
        found.append((source.count("\n", 0, start) + 1, ja, en))

    def includes(pos):
        return any(a <= pos < b for a, b in covered)

    for call in re.finditer(r"\bD\(", source):
        args = arguments(source, call.end())
        if not args:
            continue
        left, right, end = args
        if not (WORDS.search(left) or WORDS.search(right)):
            continue
        en, ja = phrase(left), phrase(right)
        if name == "ryugu-view":
            en, ja = ja, en
        add(call.start(), end, ja, en)

    # The map legends are two parallel arrays of [label, colour].
    if name == "ryugu-atlas":
        legend = re.search(r"const items=ja\?(.+):\n\s*(.+)", source)
        labels = [re.findall(r"\[(" + STRING + r"),", line) for line in legend.groups()]
        for ja, en in zip(*labels, strict=True):
            add(legend.start(), legend.end(), phrase(ja), phrase(en))

    # Dictionaries, time labels, short forms such as ja?'北':'North'.
    for word in WORDS.finditer(source):
        if includes(word.start()):
            continue
        pair = PAIR.match(source, word.start())
        if not pair or not JP.search(pair.group()):
            continue
        left, sep, right = pair.groups()
        ja, en = (left, right) if sep == ":" else (right, left)
        if JP.search(ja) and not JP.search(en):
            add(pair.start(), pair.end(), phrase(ja), phrase(en))

    if name not in SHARED:
        for word in WORDS.finditer(source):
            if not includes(word.start()) and JP.search(word.group()):
                raise ValueError(f"Missing bilingual pair in {name} for {word.group()}")
    rows = {}
    for line, ja, en in sorted(found, key=lambda row: row[0]):
        rows.setdefault((ja, en), line)
    if not rows:
        raise ValueError(f"No labels in {name}")
    return rows


def render():
    for path in SRC.glob("ryugu*.mjs"):
        if path.stem not in FILES and JP.search(path.read_text(encoding="utf-8")):
            raise ValueError(f"Review new Japanese strings in {path.name}")
    labels = {name: inventory(name) for name in FILES}
    count = sum(map(len, labels.values()))
    output = [f"## 画面と知らせの対訳　{count} 組", ""]
    for name, rows in labels.items():
        output += [f"### {FILES[name]}", "", "|日本語|English|該当行|", "|---|---|---|"]
        for (ja, en), n in rows.items():
            output.append(f"|{ja}|{en}|[{n}](../src/{name}.mjs#L{n})|")
        output.append("")
    return "\n".join(output)


if __name__ == "__main__":
    prefix, marker, old = DOC.read_text(encoding="utf-8").partition(MARKER)
    if not marker:
        raise ValueError(f"Missing {MARKER}")
    section = "\n\n" + render()
    if "--check" in sys.argv:
        if section != old:
            sys.exit("Run python tools/ryugu41-wording.py to update the inventory.")
    else:
        DOC.write_text(prefix + MARKER + section, encoding="utf-8", newline="\n")
