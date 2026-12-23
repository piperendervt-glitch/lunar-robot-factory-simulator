# The page that shows the finished promo: the video, the text for the video site, the thumbnails and the subtitles.
# usage: python tools/promo/page.py   (after build.py, short.py, describe.py, subtitles.py and thumbnail.py)
# Writes logs/promo/page (index.html, a 1280x720 copy of the video, copies of the two short films for X and the pictures), ready to publish as one page.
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
def seconds(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)], capture_output=True, text=True, check=True).stdout)
X = {lang: P / f'x/LunarRobotFactorySimulator-x-{lang}-1080p30.mp4' for lang in ('ja', 'en')}; short = seconds(X['ja'])
for lang, f in X.items():   # the first picture of a film stands for it until it plays
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-frames:v', '1', '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '3', str(OUT / f'x-{lang}.jpg')], check=True)
srt = {lang: (Y / f'subtitles.{lang}.srt').read_text(encoding='utf-8') for lang in ('ja', 'en')}
page = f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lunar Robot Factory Simulator 紹介動画</title>
<meta name="claude:search" content="Lunar Robot Factory Simulator の紹介動画を再生するページです。動画は {length}、英語の音声と字幕入りで、再生ボタンを押して見ます。その下に、X に投稿する短い動画 2 本（BGM のみで語りなし、日本語と英語）と投稿文、動画サイト用の題名と説明文、サムネイル 2 枚、日本語と英語の字幕があり、ボタンで文をコピーできます。暗い背景の 1 列のページです。">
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
<video src="promo.mp4" controls playsinline preload="metadata" poster="thumbnail-en.jpg"></video>
<p>{length}。英語の音声と、画面に焼き込んだ英語の字幕入り（このページの動画は 1280×720・60 fps。動画サイトに上げる元の動画は 3840×2160・60 fps）。全画面にするには、動画の右下のボタンを押してください。</p>

<h2>X に投稿する短い動画（BGM のみ、語りなし）</h2>
<p>{short:.0f} 秒。BGM は紹介動画と同じ 3 曲です。語りは入れていません。音を消して見ても伝わるように、短い文を画面に大きく出しています。60 秒以内なので、X では自動で繰り返し再生されます。画面の中のゲームの文字は、どちらも英語です。</p>
<div class="two">
<figure><video src="x-ja.mp4" controls playsinline loop preload="none" poster="x-ja.jpg"></video><figcaption>日本語の文</figcaption></figure>
<figure><video src="x-en.mp4" controls playsinline loop preload="none" poster="x-en.jpg"></video><figcaption>英語の文</figcaption></figure>
</div>
<div style="height:14px"></div>
<div class="two">
{box('post-ja', '投稿文の案（日本語）', (P / 'x/post.ja.txt').read_text(encoding='utf-8').strip(), 8)}
{box('post-en', '投稿文の案（英語）', (P / 'x/post.en.txt').read_text(encoding='utf-8').strip(), 8)}
</div>
<p>投稿するファイルは、このパソコンの <code>{html.escape(str(P / 'x'))}</code> にあります（1920×1080・30 fps、1 本 約 {X['ja'].stat().st_size / 1e6:.0f} MB）。このページの動画は、それを少し小さく圧縮したものです。</p>

<h2>前の版から変えた点</h2>
<ul>
<li>工場を増やす場面（1:21 から）を、作り直した新しい画面で撮り直しました。仕組みの絵から始まり、工場を分ける、仕事を頼む、作り足す計画を立てる、増える速さを見る、の順です。字が読めるように、画面を前より大きく写しています。体験版が加わった題名の画面も撮り直しました。語り、字幕、音楽、長さは変えていません。</li>
<li>そのほかの場面は、前回撮り直した映像のままです。前回変えた点は次の通りです。</li>
<li>全部の場面を、レイトレーシングを入れた写実の描画モードで撮り直しました。月面の場面では、太陽の影、照り返し、映り込みを光線で計算しています。打ち上げから月へ向かう場面と、リュウグウの場面は、ゲーム側がまだ対応していないので、今までの描き方です。</li>
<li>1 フレームずつ撮影しました。ゲームの時計を 1/60 秒だけ進め、月面の場面では光線を 16 回分（メニューの後ろに薄く見える基地は 8 回分）足し合わせてから、1 枚を書き出します。画面の録画、同じ絵の使い回し、間の補間はしていません。1 枚に 1〜3 秒かけているので、実際に遊ぶ時の速さや画質と同じではありません。</li>
<li>3840×2160・60 fps になりました（前の版は 1920×1080・30 fps）。輪郭は、同じ瞬間を 8 回描いて平均し、滑らかにしています（建設メニュー、計画画面、軌道図の場面を除く）。</li>
<li>採掘、砂の積み下ろし、骨組みの焼き固めは、機体に寄る動くカメラに変えました。発展した基地の太陽電池、索道、マスドライバーを回り込む場面も足しました。</li>
<li>語り、音楽、構成、長さ、題名、控えめな言い方は、前の版と同じです。</li>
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
<p>このパソコンの <code>{html.escape(str(P))}</code> にあります。</p>
<ul>
<li><code>LunarRobotFactorySimulator-promo-en-4K60.mp4</code>　英語の字幕を画面に焼き込んだ動画（3840×2160・60 fps）。動画サイトにはこれを上げてください。</li>
<li><code>LunarRobotFactorySimulator-promo-en-1080p60.mp4</code>　同じ動画の 1920×1080・60 fps 版</li>
<li><code>LunarRobotFactorySimulator-promo-en-nocaptions-4K60.mp4</code>、<code>…-nocaptions-1080p60.mp4</code>　字幕なしの動画。下の字幕ファイルと組にして使います。</li>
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
for lang, f in X.items():
    to = OUT / f'x-{lang}.mp4'
    if to.exists() and to.stat().st_mtime > f.stat().st_mtime: continue
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-c:a', 'copy', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '21', '-maxrate', '4M', '-bufsize', '6M', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(to)], check=True)
    print(to.name, to.stat().st_size)
src = P / 'LunarRobotFactorySimulator-promo-en-1080p60.mp4'
if not (OUT / 'promo.mp4').exists() or (OUT / 'promo.mp4').stat().st_mtime < src.stat().st_mtime:
    rate = int(31e6 * 8 / total / 1000) - 128   # one file of a page may hold 32 MiB
    for n in (1, 2):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-profile:v', 'high', '-b:v', f'{rate}k', '-preset', 'slow', '-pass', str(n), '-passlogfile', str(P / 'work/page'),
                        '-pix_fmt', 'yuv420p', *(['-an', '-f', 'null', '-'] if n == 1 else ['-movflags', '+faststart', '-c:a', 'aac', '-b:a', '128k', str(OUT / 'promo.mp4')])], check=True)
print('page', (OUT / 'index.html').stat().st_size, 'video', (OUT / 'promo.mp4').stat().st_size, length)
