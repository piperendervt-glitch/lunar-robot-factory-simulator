# The page that shows the finished promo: the video, the text for the video site, the thumbnails and the subtitles.
# usage: python tools/promo/page.py   (after build.py, describe.py, subtitles.py and thumbnail.py)
# Writes logs/promo/page (index.html, a 1280x720 copy of the video and the two thumbnails), ready to publish as one page.
import html, json, pathlib, subprocess
from PIL import Image
P = pathlib.Path(__file__).resolve().parents[2] / 'logs/promo'; Y = P / 'youtube'; OUT = P / 'page'; OUT.mkdir(exist_ok=True)
total = json.loads((P / 'work/timeline.json').read_text())['total']
length = f'{int(total // 60)} 分 {round(total % 60)} 秒'
for lang in ('ja', 'en'):
    Image.open(Y / f'thumbnail-{lang}.jpg').convert('RGB').resize((1280, 720), Image.LANCZOS).save(OUT / f'thumbnail-{lang}.jpg', quality=86, optimize=True)
def part(lang, key):
    text = (Y / f'title-description.{lang}.txt').read_text(encoding='utf-8')
    a = text.index(f'[{key}]') + len(key) + 2; b = text.find('\n[', a)
    return text[a:b if b > 0 else None].strip()
def box(ident, label, text, rows):
    return (f'<div class="box"><div class="bar"><b>{label}</b><button type="button" data-copy="{ident}">コピー</button></div>'
            f'<textarea id="{ident}" readonly rows="{rows}">{html.escape(text)}</textarea></div>')
srt = {lang: (Y / f'subtitles.{lang}.srt').read_text(encoding='utf-8') for lang in ('ja', 'en')}
page = f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lunar Robot Factory Simulator 紹介動画</title>
<meta name="claude:search" content="Lunar Robot Factory Simulator の紹介動画を再生するページです。動画は {length}、英語の音声と字幕入りで、再生ボタンを押して見ます。その下に、動画サイト用の題名と説明文、サムネイル 2 枚、日本語と英語の字幕があり、ボタンで文をコピーできます。暗い背景の 1 列のページです。">
<style>
html,body{{margin:0;background:#0b1014;color:#e8eef2;font-family:system-ui,sans-serif}}
main{{max-width:1100px;margin:0 auto;padding:16px}}
h1{{font-size:1.15rem;font-weight:600;margin:4px 0 12px}}
h2{{font-size:1rem;font-weight:600;margin:28px 0 8px;color:#ffd678}}
video,img{{width:100%;height:auto;background:#000;border-radius:6px;display:block}}
p,li{{color:#b6c2ca;font-size:.92rem;line-height:1.7;overflow-wrap:anywhere}}
code{{color:#e8eef2;font-size:.85rem}}
ul{{padding-left:1.2rem;margin:6px 0}}
.two{{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}}
.two>*{{min-width:0}}
.box{{background:#121a21;border:1px solid #24313b;border-radius:6px;padding:10px}}
.bar{{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:.9rem}}
button{{background:#ffc94a;color:#14100a;border:0;border-radius:4px;padding:6px 14px;font-weight:600;font-size:.85rem;cursor:pointer}}
textarea{{width:100%;box-sizing:border-box;background:#0b1014;color:#e8eef2;border:1px solid #24313b;border-radius:4px;padding:8px;font:.85rem/1.55 system-ui,sans-serif;resize:vertical}}
figure{{margin:0}} figcaption{{color:#8d9aa3;font-size:.8rem;margin-top:4px}}
</style>
</head>
<body>
<main>
<h1>Lunar Robot Factory Simulator 紹介動画</h1>
<video src="promo.mp4" controls playsinline preload="metadata" poster="thumbnail-ja.jpg"></video>
<p>{length}。英語の音声と、画面に焼き込んだ英語の字幕入り（このページの動画は 1280×720。動画サイトに上げる元の動画は 1920×1080）。全画面にするには、動画の右下のボタンを押してください。</p>

<h2>前の版から変えた点</h2>
<ul>
<li>紹介のしかたを「開発中の工場自動化シミュレーションゲーム」に変えました。現実にどれだけ近いかを言う文、リポジトリのリンク、「無料」、遊び方の案内、アイデア募集は、動画にも説明文にも入れていません。</li>
<li>種工場の場面を足しました。月で作った 12 種類の設備を独立した工場として動かし、注文と生産計画を出し、工場が増えていく様子と計器を見せます。</li>
<li>全場面を写実の描画モードで撮り直しました。</li>
<li>設定の場面は「難しさを自分で選べる」という言い方にし、冬の計画の場面は「長い夜に前もって備える」にしました。</li>
<li>パネルや計画画面は 1.2 倍に拡大して、スマートフォンでも字が読めるようにしました。</li>
</ul>

<h2>動画サイト用の題名と説明文</h2>
<div class="two">
<div>{box('title-ja', '題名（日本語）', part('ja', 'Title'), 2)}<div style="height:10px"></div>{box('desc-ja', '説明文（日本語）', part('ja', 'Description'), 22)}</div>
<div>{box('title-en', '題名（英語）', part('en', 'Title'), 2)}<div style="height:10px"></div>{box('desc-en', '説明文（英語）', part('en', 'Description'), 22)}</div>
</div>

<h2>サムネイル</h2>
<div class="two">
<figure><img src="thumbnail-ja.jpg" alt="日本語のサムネイル。4 つの工場が並ぶ月面基地の上に「自己増殖する月面工場」の見出し"><figcaption>日本語（元の画像は 1920×1080）</figcaption></figure>
<figure><img src="thumbnail-en.jpg" alt="英語のサムネイル。同じ基地の上に SELF-REPLICATING LUNAR FACTORY の見出し"><figcaption>英語（元の画像は 1920×1080）</figcaption></figure>
</div>

<h2>動画サイトに上げるファイル</h2>
<p>このパソコンの <code>C:\\dev\\lunar-robot-factory-simulator\\logs\\promo</code> にあります。</p>
<ul>
<li><code>LunarRobotFactorySimulator-promo-en.mp4</code>　英語の字幕を画面に焼き込んだ動画（1920×1080）</li>
<li><code>LunarRobotFactorySimulator-promo-en-nocaptions.mp4</code>　字幕なしの動画（1920×1080）。下の字幕ファイルと組にして使います。</li>
<li><code>youtube\\thumbnail-ja.jpg</code>、<code>youtube\\thumbnail-en.jpg</code>　サムネイル（1920×1080）</li>
<li><code>youtube\\subtitles.ja.srt</code>、<code>youtube\\subtitles.en.srt</code>　字幕</li>
<li><code>youtube\\title-description.ja.txt</code>、<code>youtube\\title-description.en.txt</code>　題名と説明文</li>
</ul>

<h2>字幕</h2>
<p>字幕なしの動画に付ける字幕です。文と時刻は動画の語りに合わせてあります。</p>
<div class="two">
{box('srt-ja', '日本語の字幕（SRT）', srt['ja'], 12)}
{box('srt-en', '英語の字幕（SRT）', srt['en'], 12)}
</div>
</main>
<script>
document.addEventListener('click', async e => {{
  const b = e.target.closest('[data-copy]'); if (!b) return
  const field = document.getElementById(b.dataset.copy)
  try {{ await navigator.clipboard.writeText(field.value); b.textContent = 'コピーしました' }}
  catch (_) {{ field.focus(); field.select(); b.textContent = '選択しました。Ctrl+C でコピー' }}
  setTimeout(() => {{ b.textContent = 'コピー' }}, 2200)
}})
</script>
</body>
</html>
'''
(OUT / 'index.html').write_text(page, encoding='utf-8', newline='\n')
src = P / 'LunarRobotFactorySimulator-promo-en.mp4'
if not (OUT / 'promo.mp4').exists() or (OUT / 'promo.mp4').stat().st_mtime < src.stat().st_mtime:
  subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '23', '-preset', 'slow',
                  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '128k', str(OUT / 'promo.mp4')], check=True)
print('page', (OUT / 'index.html').stat().st_size, 'video', (OUT / 'promo.mp4').stat().st_size, length)
