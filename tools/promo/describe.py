# Title and description for the video page, in English and Japanese, with chapter times from the last build.
# usage: python tools/promo/describe.py   (after build.py; writes logs/promo/youtube/title-description.<lang>.txt)
# The wording is deliberately modest: a factory automation game in development. No links and no claims about realism.
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]; P = ROOT / 'logs/promo'; OUT = P / 'youtube'; OUT.mkdir(parents=True, exist_ok=True)
S = json.loads((P / 'work/timeline.json').read_text())['sections']
def at(sec):
    t = 0 if sec == 'B' else round(S[sec]); return f'{t // 60}:{t % 60:02d}'
CHAPTERS = [('B', 'Launch and landing', '打ち上げから着陸まで'), ('C', 'First steps on the surface', '月面での最初の作業'),
            ('I', 'A picture for every part', '絵で選ぶ建設一覧'), ('D', 'What you can build', '建てられる物'),
            ('S', 'Seed factories: workshops that build workshops', '種工場：工場が次の工場を作る'), ('E', 'On to the asteroid Ryugu', '小惑星リュウグウへ'),
            ('F', 'Difficulty settings', '難しさの設定'), ('G', 'Planning for the polar night', '月の南極の長い夜に備える')]
EN = '''[Title]
A Self-Replicating Lunar Factory | Factory Automation Sim in Development

[Description]
Lunar Robot Factory Simulator is a factory automation game, still in development.

You land one factory near the Moon's south pole. Your robots dig the soil, sieve it and sinter it into parts. Once a full set of Moon-built machines is ready, it can run as a workshop of its own, so one workshop becomes two, and two become four. There is no fixed path to follow. You decide where to go and what to build.

Chapters
{chapters}

Notes
- All footage comes from the game in development. Things may change.
- It was filmed one picture at a time at the Photoreal graphics level, so it does not show how fast the game runs. Sunlight, bounced light and reflections are ray traced on the Moon's surface, but not during the flight or at Ryugu.
- The views of the developed base and the start of the fourth workshop use saves from trial runs.
- The operator's voice and the music were generated with ElevenLabs.
- Terrain around the landing site is based on NASA LRO / LOLA elevation data. Smaller features, ice grades, the surface of Ryugu, and the masses and power of the machines are simulated or assumed.
- This is an independent project. It is not affiliated with any space agency.

#LunarRobotFactorySimulator #FactoryAutomation #Moon
'''
JA = '''[Title]
自己増殖する月面工場｜工場自動化シミュレーションゲーム開発中

[Description]
Lunar Robot Factory Simulator は、開発中の工場自動化シミュレーションゲームです。

月の南極の近くに工場を 1 つ降ろし、ロボットで砂を掘り、ふるいにかけ、焼き固めて部品にします。月で作った設備が一式そろうと、独立した工場として動かせます。工場は 1 つから 2 つへ、2 つから 4 つへと増えていきます。決められた一本道はありません。どこへ行って何を作るかは、あなたが決めます。

この動画は英語の画面と音声です。字幕で日本語を選べます。ゲーム本体は日本語と英語に対応しています。

目次
{chapters}

補足
・映像はすべて開発中のゲームの画面です。内容は変わる事があります。
・画質「写実」で、1 フレームずつ描いて書き出しました。動作の速さを示すものではありません。月面の場面では、日差し、照り返し、映り込みをレイトレーシングで描いています。打ち上げから月へ向かう場面と、リュウグウの場面では使っていません。
・発展した基地の眺めと、4 つ目の工場が動き出す場面は、試走の保存データを使っています。
・管制官の声と音楽は ElevenLabs で作りました。
・着陸地点の周りの地形は NASA LRO / LOLA の標高データに基づきます。細かい起伏、氷の量、リュウグウの表面、機械の質量や電力は、計算または仮定です。
・独立した制作で、どの宇宙機関とも関係はありません。

#LunarRobotFactorySimulator #工場自動化 #月面基地
'''
for lang, text, col in (('en', EN, 1), ('ja', JA, 2)):
    body = text.format(chapters='\n'.join(f'{at(c[0])} {c[col]}' for c in CHAPTERS))
    assert 'github' not in body.lower() and 'http' not in body.lower() and '無料' not in body and 'free' not in body.lower()
    (OUT / f'title-description.{lang}.txt').write_text(body, encoding='utf-8', newline='\n'); print(lang, len(body), 'characters')
