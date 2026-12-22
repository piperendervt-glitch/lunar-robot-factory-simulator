"""Convert the fixed-camera results into a local comparison sheet and tables."""
import json
import math
import runpy
from pathlib import Path
from PIL import Image, ImageChops

root = Path('logs/photo49')
names = dict(zip(runpy.run_path('tests/photo49-scenes.py')['SCENES'],
                 '着陸地点 低い太陽 夜の灯火 地球照 基地全景 基地近景 ローバー 機体カメラ 打ち上げ 飛行中 リュウグウ全景 リュウグウ近景 岩の近景 建設一覧'.split(), strict=True))
features = '太陽影 間接遮蔽 照り返し 粒状面 材質 鏡面 周囲 微細起伏'.split()

def load(mode, scene):
    return json.loads((root/mode/(scene+'.json')).read_bytes())['rows']

# Archived task 49 captures have eight switches. New captures must include
# the ninth step before their settings can match the full Photoreal preset.
last = 'microRelief'
if 'weathering' in load('final','day')['photoreal']['settings']:
    features.append('砂と摩耗')
    last = 'weathering'

def table(head):
    return ['| '+' | '.join(head)+' |', '|---|'+'---:|'*(len(head)-1)]

def row(cells):
    return '| '+' | '.join(cells)+' |'

def frame(entry):
    return ' / '.join(f'{x:.1f}' for x in entry['intervalMs'])

frames = table(['画角と比較画像','最高 ms','写実 ms','最高 連続描画','写実 連続描画','最高 → 写実の描画回数'])
deltas = table(['画角','最高','にじみ切','115%','基準', *features])
old = table(['画角・設定','回数 前 → 後','三角形 前 → 後','連続描画 前 → 後 → 再測定','間隔 前','間隔 後','間隔 再測定','RGB一致'])
budget = table(['画角','135% 間隔','115% 間隔','135% 連続描画','115% 連続描画'])
motion = table(['追従した画角','設定','運動中の間隔','復帰時の RGB 平均絶対差','最大差'])
regressions = []
sheet = []
for scene, name in names.items():
    a, b = load('final',scene).values()
    steps = load('steps',scene)
    assert len(steps)==1+len(features) and (steps[last]['settings']|{'preset':'photoreal'})==b['settings']
    for entry in (a,b):
        assert len(entry['interval'])==90
    frames.append(row([f'[{name}](../logs/photo49/final/{scene}.jpg)',frame(a),frame(b),
                       f"{a['burstMs'][0]:.2f}",f"{b['burstMs'][0]:.2f}",f"{a['calls']} → {b['calls']}"]))
    optics = load('optics',scene)
    prev = optics['ultra']['burstMs'][0]
    cells = [name, f'{prev:.2f}']
    links = []
    for key, label in [('bloomOff','にじみ切'),('scale','115%')]:
        value = optics[key]['burstMs'][0]
        path = f'optics/{scene}-{key}.jpg'
        assert (root/path).exists()
        cells.append(f'[{value-prev:+.2f}](../logs/photo49/{path})')
        links.append(f'<a href="{path}">{label} {value-prev:+.2f}</a>')
        prev = value
    assert optics['scale']['settings']==steps['reference']['settings']
    prev = steps['reference']['burstMs'][0]
    cells.append(f'{prev:.2f}')
    for label, (k,entry) in zip(features,list(steps.items())[1:],strict=True):
        path = f'steps/{scene}-{k}.jpg'
        assert (root/path).exists()
        value = entry['burstMs'][0]
        cells.append(f'[{value-prev:+.2f}](../logs/photo49/{path})')
        links.append(f'<a href="{path}">{label} {value-prev:+.2f}</a>')
        prev = value
    deltas.append(row(cells))
    if scene in ('base','base-close','ryugu-close','launch'):
        high, normal = load('budget',scene).values()
        assert (high['settings'] | {'scale':115, 'preset':'photoreal'}) == normal['settings']
        budget.append(row([f'[{name}](../logs/photo49/budget/{scene}.jpg)', frame(high), frame(normal),
                           f"{high['burstMs'][0]:.2f}", f"{normal['burstMs'][0]:.2f}"]))
    if scene in ('rover','ryugu-close'):
        movement = json.loads((root/'optics'/(scene+'-motion.json')).read_bytes())
        for k, label in [('ultra','最高'),('photoreal','写実')]:
            m = movement[k]
            motion.append(row([f'[{name}](../logs/photo49/optics/{scene}-return-{k}.jpg)', label,
                               frame({'intervalMs':m['ms']}), ' / '.join(f'{v:.4f}' for v in m['difference']),
                               str(max(hi for lo,hi in m['peak']))]))
    sheet.append(f'''<section id="{scene}"><h2>{name}</h2>
      <p>左　<a href="final/{scene}-ultra.png">最高</a>　{frame(a)} ms　　
      右　<a href="final/{scene}-photoreal.png">写実</a>　{frame(b)} ms</p>
      <a href="final/{scene}.jpg"><img loading="lazy" width="3840" height="1080" src="final/{scene}.jpg" alt="{name}の比較"></a>
      <p class="links">{' '.join(links)}</p></section>''')
    if (root/'before'/(scene+'.json')).exists():
        for key, baseline in load('before',scene).items():
            current = load('after',scene)[key]
            repeated = load('repeat',scene)[key]
            for field in ['calls','triangles','size','rgb']:
                if not baseline[field]==current[field]==repeated[field]:
                    regressions.append((scene,key,field))
            cells = [name+' '+key]
            for metric in ['calls','triangles']:
                cells.append(f'{baseline[metric]:,} → {current[metric]:,}')
            cells.extend([' → '.join(f"{x['burstMs'][0]:.2f}" for x in [baseline,current,repeated]),
                          frame(baseline), frame(current),frame(repeated),
                          '一致' if baseline['rgb']==current['rgb']==repeated['rgb'] else '差あり'])
            old.append(row(cells))

nav = ' '.join(f'<a href="#{k}">{v}</a>' for k,v in names.items())
(root/'index.html').write_text(f'''<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>月面ロボット工場　写実の比較</title>
<style>
body{{margin:2vw;background:#101417;color:#f5f3ed;font:16px/1.6 system-ui}}
img{{width:100%;height:auto;display:block}}a{{color:#97dded;text-decoration-thickness:1px}}
h2{{margin:0}}section{{padding:2rem 0;border-top:1px solid #4b5256}}
nav,.links{{display:flex;gap:1em;flex-wrap:wrap;margin:1rem 0}}p{{margin:.35em 0}}
</style>
<h1>最高と写実の比較</h1><p>Chrome　GeForce RTX 5060 Ti　1920 × 1080</p>
<p>各画角の左が最高、右が写実。フレーム間隔は中央値 / 95%点。画質名から原寸の PNG を開けます。</p>
<p>画像下の各リンクは機能を一つずつ有効にしたときの前後と、連続描画時間の差（ms）です。</p>
<nav>{nav}</nav>{''.join(sheet)}</html>''',encoding='utf8')
doc = Path('docs/photo49.md')
body = doc.read_text(encoding='utf8')
icons = [entry['eightIconsMs'][0] for entry in load('final','catalog').values()]
# Compare the actual DOM text runs, including values, line wraps and the
# footer. The outlines between buttons belong to neither text nor icons.
layout, other = [json.loads((root/'layout'/(k+'.json')).read_bytes()) for k in ('ultra','photoreal')]
assert layout==other and len(layout['images'])==8 and len(layout['text'])>=32
def bounds(rect):
    l,t,r,b = rect
    return math.floor(l),math.floor(t),math.ceil(r),math.ceil(b)
def check_text(difference):
    for text, rect in layout['text']:
        assert not difference.crop(bounds(rect)).getbbox(), ('Catalogue text changed',text,rect)
    # Also check the three broad bands, including the gaps. Only the
    # antialiased 1px border may vary by up to 3/255 between composites.
    for top,bottom in [(160,285),(423,513),(661,822)]:
        band = difference.crop((550,top,1368,bottom))
        for x in range(band.width):
            for y in range(band.height):
                delta = max(band.getpixel((x,y)))
                if not delta:
                    continue
                u,v = 550+x+.5,top+y+.5
                assert delta<=3 and any(min(abs(u-l),abs(u-r))<=1 and t<=v<=b
                                        for l,t,r,b in layout['buttons']), (u,v,delta)
with Image.open(root/'final/interface-ultra.png') as left, Image.open(root/'final/interface-photoreal.png') as right:
    check_text(ImageChops.difference(left,right))
with Image.open(root/'final/catalog-ultra.png') as left, Image.open(root/'final/catalog-photoreal.png') as right:
    difference = ImageChops.difference(left,right)
    check_text(difference)
    for rect in layout['images']:
        assert difference.crop(bounds(rect)).getbbox(), 'Sintered sample unchanged'
    detail = Image.new('RGB',(1640,725))
    for i,picture in enumerate([left,right]):
        detail.paste(picture.crop((550,140,1370,865)),(820*i,0))
    detail.save(root/'catalog-detail.jpg',quality=97)
icon_note = [f'建設一覧の8点を4件ずつ再生成し、非同期読み出しと PNG 作成までを5回測った中央値は最高{icons[0]:.1f} ms、写実{icons[1]:.1f} ms。表示時は画質・設計別のキャッシュを再利用する。この時間は毎フレームの描画時間に足さない。']
for key, lines in [('frames',frames),('deltas',deltas),('legacy',old),('budget',budget),('motion',motion),('icons',icon_note)]:
    left, right = '<!-- '+key+' -->','<!-- /'+key+' -->'
    assert left in body and right in body
    body = body.split(left)[0]+left+'\n'+'\n'.join(lines)+'\n'+right+body.split(right)[1]
doc.write_text(body,encoding='utf8')
assert len(old)==18 and not regressions, regressions
print('PASS 49 14 scenes, 140 staged comparisons, controls and 16 legacy captures')
