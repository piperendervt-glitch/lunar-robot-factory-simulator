# The short film for X (Twitter): music but no voice, the story told by large lines in the picture. One film per language.
# usage: python tools/promo/short.py [ja|en ...]   (after film.py has filmed every clip of clips.py)
# Limits it keeps to, from help.x.com "How to share and watch videos on X" (read in December 2026): 140 seconds and 512 MB without a paid plan,
# 1920x1200, 40 pictures a second and 25 Mbit/s on the web. Up to 60 seconds a video starts again by itself, so this one stays below that.
import json, pathlib, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from clips import CLIPS, FPS
P = pathlib.Path(__file__).resolve().parents[2] / 'logs/promo'; W = P / 'work/short'; OUT = P / 'x'; W.mkdir(parents=True, exist_ok=True); OUT.mkdir(exist_ok=True)
WIDTH, HEIGHT, RATE = 1920, 1080, 30; STEP = FPS // RATE   # every second picture of the 60 a second that were filmed: evenly spaced, none repeated
AMBER = (255, 201, 74); WHITE = (255, 255, 255); F = 'C:/Windows/Fonts/'
BT = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']
PANEL = 'crop=iw/1.5:ih/1.5:(iw-ow)/2:ih*0.042'; DIALOG = 'crop=iw/1.38:ih/1.38:(iw-ow)/2:ih*0.03'
def lift(px): return f'crop=iw:ih-{2 * px}:0:{2 * px},pad=iw:ih+{2 * px}:0:0:0x04080c'   # move the picture up behind the dark foot, so the foot hides less of it (and the game's top bar is out of the way)
UP = lift(90)
# Each scene is one line of text over one or more shots. A shot is the take, mark and start of a clip in clips.py, then the seconds of that clip
# to begin at and to show, and how it is enlarged.
SCENES = [
 (('自己増殖する', '月面工場'), ('SELF-REPLICATING', 'LUNAR FACTORY'), [('s4 round 0.4', 0.2, 4.0)]),
 ('工場を 1 つ、月へ送る', 'Send one factory to the Moon', [('s3 flight 3.0', 4.6, 0.9, lift(100)), ('s3 flight 8.7', 0.0, 1.2, lift(100)), ('s3 flight 17.8', 0.1, 1.2, lift(100)), ('s3 flight 40.6', 0.2, 1.3, lift(100))]),
 ('月の南極の近くに降ろす', 'Land it near the lunar south pole', [('s3 flightend -7.4', 2.4, 3.2, lift(100))]),
 ('ロボットが砂を掘り、運ぶ', 'Robots dig the soil and haul it', [('s3 digging 0.4', 0.0, 2.0, UP), ('s3 tipping 1.0', 0.0, 2.0, UP)]),
 ('基地を一区画ずつ広げる', 'Extend the base, cell by cell', [('s3 build 0.7', 1.6, 3.0)]),
 ('骨組みは、月の砂を焼き固めて作る', 'Frames are sintered from Moon soil', [('s3 sinter 0.4', 0.4, 3.2, UP)]),
 ('作れる物は、絵で選べる', 'Pick what to build by its picture', [('s5 hover -0.9', 1.0, 3.0, DIALOG)]),
 ('太陽電池、ロープウェイ、マスドライバー', 'Solar arrays, ropeways, a mass driver', [('s4 solar 0.4', 0.0, 2.0, UP), ('s4 rope 0.4', 0.0, 1.8), ('s4 driver 0.4', 0.0, 1.5)]),
 ('月で作った設備が 12 種類そろうと', 'Gather 12 kinds of Moon-built machines', [('s9 set 0.2', 0.2, 3.0, PANEL)]),
 ('独立した工場として動かせる', 'and run them as a separate workshop', [('s9 run 0.0', 0.0, 2.8, PANEL)]),
 ('1 つから 2 つへ、2 つから 4 つへ', 'One becomes two, two become four', [('s9 yard 0.5', 0.0, 4.0, UP)]),
 ('小惑星リュウグウへも渡れる', 'Cross to the asteroid Ryugu', [('s6 body 0.6', 0.6, 2.4, lift(72)), ('s6 close 3.0', 0.0, 2.6, lift(72))]),
 ('どこへ行き、何を作るかは自由', 'Where to go, what to build: your call', [('s3 surface 0.5', 0.6, 3.6, UP)]),
 (None, None, [('s3 title 3.2', 1.0, 4.0, 'gblur=sigma=32')]),
]
TAG = {'ja': '工場自動化シミュレーションゲーム｜開発中', 'en': 'FACTORY AUTOMATION SIM  ·  IN DEVELOPMENT'}
END = {'ja': ('工場自動化シミュレーションゲーム、開発中', '映像はゲームの画面を 1 コマずつ書き出したものです'),
       'en': ('A factory automation game, still in development', 'Game footage, rendered one frame at a time')}
POST = {
 'ja': '自己増殖する月面工場を作る、工場自動化シミュレーションゲームを開発中です。\n\n月の南極の近くに工場を 1 つ降ろし、ロボットで砂を掘り、焼き固めて部品にします。設備が一式そろうと次の工場として動かせて、1 つから 2 つ、4 つへと増えていきます。\n\n#ゲーム開発 #月面基地',
 'en': "I'm making a factory automation game about a self-replicating lunar factory.\n\nLand one factory near the Moon's south pole. Robots dig the soil and sinter it into parts. One workshop becomes two, and two become four.\n\n#gamedev #indiedev"}
def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: print(' '.join(map(str, cmd))[:400]); print(r.stderr[-1500:]); sys.exit(1)
    return r.stdout
def font(lang, size, weight=900):
    if lang == 'ja': f = ImageFont.truetype(F + 'NotoSansJP-VF.ttf', size); f.set_variation_by_axes([weight]); return f
    return ImageFont.truetype(F + ('seguibl.ttf' if weight == 900 else 'segoeuib.ttf' if weight >= 600 else 'segoeui.ttf'), size)
def layer(shade):   # a dark foot that also covers the bottom row of the game's own screen
    im = Image.new('RGBA', (WIDTH, HEIGHT), (4, 8, 12, 0)); a = Image.new('L', (1, HEIGHT))
    for y in range(HEIGHT): a.putpixel((0, y), shade(y))
    im.putalpha(a.resize((WIDTH, HEIGHT))); return im
def write(im, xy, s, f, fill, spread=8):
    glow = Image.new('L', im.size, 0); ImageDraw.Draw(glow).text(xy, s, font=f, fill=255, stroke_width=spread)
    im.alpha_composite(Image.merge('RGBA', [Image.new('L', im.size, 0)] * 3 + [glow.filter(ImageFilter.GaussianBlur(8))])); ImageDraw.Draw(im).text(xy, s, font=f, fill=fill)
def line(lang, s, name):
    im = Image.new('RGBA', (WIDTH, HEIGHT), (4, 8, 12, 0)); f = font(lang, 78); d = ImageDraw.Draw(im)
    b = d.textbbox((0, 0), s, font=f); assert b[2] < WIDTH - 220, (lang, s, 'too wide', b[2])
    mid = 890   # high enough to stay clear of a running time drawn bottom left by the player
    y = mid - (b[1] + b[3]) / 2; d.rectangle([90, mid - 46, 100, mid + 46], fill=AMBER); write(im, (130, y), s, f, WHITE); im.save(W / name)
def head(lang, rows, name):   # the first picture: people see it before the film plays
    im = layer(lambda y: int(235 * max(0, (y - 460) / (HEIGHT - 460)) ** 0.8)); d = ImageDraw.Draw(im); size = 170 if lang == 'ja' else 150; f = font(lang, size)
    b1, b2 = (d.textbbox((0, 0), r, font=f) for r in rows); y2 = HEIGHT - 110 - b2[3]; y1 = y2 + b2[1] - int(size * .16) - b1[3]
    write(im, (90, y1), rows[0], f, WHITE, 12); write(im, (90, y2), rows[1], f, AMBER, 12)
    ft = font(lang, 46, 700); t = d.textbbox((0, 0), TAG[lang], font=ft); top = y1 + b1[1] - 44 - (t[3] - t[1]) - 30
    d.rectangle([90, top, 90 + t[2] - t[0] + 50, top + t[3] - t[1] + 30], fill=(9, 20, 28, 255)); d.rectangle([90, top, 98, top + t[3] - t[1] + 30], fill=AMBER)
    d.text((90 + 28 - t[0], top + 15 - t[1]), TAG[lang], font=ft, fill=(236, 242, 246)); im.save(W / name)
def close(lang, name):
    im = Image.new('RGBA', (WIDTH, HEIGHT), (4, 8, 12, 150)); d = ImageDraw.Draw(im); rows = SCENES[0][0 if lang == 'ja' else 1]
    for s, f, y, fill in ((rows[0], font(lang, 130 if lang == 'ja' else 118), 270, WHITE), (rows[1], font(lang, 130 if lang == 'ja' else 118), 430, AMBER), ('Lunar Robot Factory Simulator', font('en', 60, 700), 650, WHITE),
                          (END[lang][0], font(lang, 48, 700), 750, (214, 224, 230)), (END[lang][1], font(lang, 36, 500), 900, (176, 190, 199))):
        d.text(((WIDTH - d.textlength(s, font=f)) / 2, y), s, font=f, fill=fill)
    im.save(W / name)
# ---- the pictures, the same for both languages
INDEX = {f'{d} {mark} {start}': n for n, (_, d, mark, start, *_) in enumerate(CLIPS)}
shots = []; spans = []; at = 0
for _, _, group in SCENES:
    begin = at
    for key, start, secs, *how in group:
        n = INDEX[key]; a = round(start * FPS); count = round(secs * RATE); have = round(CLIPS[n][4] * FPS)
        assert a + (count - 1) * STEP < have, (key, 'is only', have, 'pictures long')
        shots.append((n, a, count, how[0] if how else None)); at += count
    spans.append((begin, at))
TOTAL = at; assert TOTAL <= 60 * RATE, TOTAL
base = W / 'base.mkv'; graph = []; inputs = []
for i, (n, a, count, how) in enumerate(shots):
    inputs += ['-i', str(P / f'film/clip{n:02d}.mkv')]
    graph.append(f"[{i}:v]select='between(n,{a},{a + (count - 1) * STEP})*not(mod(n-{a},{STEP}))',setpts=N/{RATE}/TB,{how + ',' if how else ''}scale={WIDTH}:{HEIGHT}:flags=lanczos+accurate_rnd,setsar=1,fps={RATE},format=yuv420p[s{i}]")
graph.append(''.join(f'[s{i}]' for i in range(len(shots))) + f'concat=n={len(shots)}:v=1:a=0[v]')
if not base.exists() or (W / 'base.txt').read_text(encoding='utf-8') != '\n'.join(graph) or base.stat().st_mtime < max((P / f'film/clip{n:02d}.mkv').stat().st_mtime for n, *_ in shots):
    run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', ';'.join(graph), '-map', '[v]', '-r', str(RATE), '-c:v', 'libx264', '-crf', '8', '-preset', 'veryfast', *BT, str(base)])
    (W / 'base.txt').write_text('\n'.join(graph), encoding='utf-8')
print('pictures', TOTAL, 'seconds', TOTAL / RATE)
# ---- the music: the game's own three themes, as in the long film, each cut in under the end of the one before. No voice.
def listen(f):   # loudness (LUFS) and true peak (dBFS)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(f), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r)[-1])
END_AT = TOTAL / RATE; work, last = spans[3][0] / RATE, spans[-2][0] / RATE   # the first digging, and the last scene before the closing card
THEMES = [('flight', 2.3, 0.0, work + 1.2, 0.3, 2.2), ('surface', 0.7, work - 1.2, last + 0.9, 0.8, 2.2), ('title', 2.0, last - 1.2, END_AT, 0.8, 1.6)]   # skipped at its start, from, to, fade in, fade out
fc = [f"[{i}:a]aformat=channel_layouts=stereo:sample_rates=48000,atrim={skip}:{skip + b - a:.3f},asetpts=PTS-STARTPTS,afade=t=in:st=0:d={fin},afade=t=out:st={b - a - fout:.3f}:d={fout},adelay={round(a * 1000)}:all=1[m{i}]" for i, (_, skip, a, b, fin, fout) in enumerate(THEMES)]
fc.append(f'[m0][m1][m2]amix=inputs=3:normalize=0:duration=longest,apad=whole_dur={END_AT:.3f},atrim=0:{END_AT:.3f}[a]')
AUDIO = pathlib.Path(__file__).resolve().parents[2] / 'src/audio'
run(['ffmpeg', '-v', 'error', '-y', *[x for name, *_ in THEMES for x in ('-i', str(AUDIO / f'{name}.ogg'))], '-filter_complex', ';'.join(fc), '-map', '[a]', '-c:a', 'pcm_f32le', str(W / 'mix.wav')])
gain = -16 - listen(W / 'mix.wav')[0]
run(['ffmpeg', '-v', 'error', '-y', '-i', str(W / 'mix.wav'), '-af', f'volume={gain:.2f}dB,alimiter=limit=0.8:level=0:attack=4:release=60', '-c:a', 'pcm_s16le', str(W / 'music.wav')])
# ---- the lines, one film per language
def weight(s): return sum(1 if ord(c) <= 4351 or 8192 <= ord(c) <= 8205 or 8208 <= ord(c) <= 8223 or 8242 <= ord(c) <= 8247 else 2 for c in s)   # how X counts a post (280 at most)
for lang in sys.argv[1:] or ['ja', 'en']:
    # (every overlay is made one picture longer than its scene and switched off by picture number, so it ends exactly with the scene)
    # the foot stays while the lines on it change, so the game's bottom row never shows through between two of them
    layer(lambda y: int(238 * min(1, max(0, (y - 715) / 130)) ** 1.2)).save(W / 'foot.png'); inputs = ['-i', str(W / 'foot.png')]
    a, b = spans[1][0], spans[-1][0]; fc = [f"[1:v]format=rgba,loop=loop={b - a}:size=1,setpts=N/{RATE}/TB,fps={RATE},scale=out_color_matrix=bt709:out_range=tv,format=yuva420p,setpts=PTS+{a / RATE:.6f}/TB[foot]", '[0:v][foot]overlay=0:0:eof_action=pass:enable=\'lt(n,' + str(b) + ')\'[f]']; cur = 'f'
    for i, ((ja, en, _), (a, b)) in enumerate(zip(SCENES, spans)):
        s = ja if lang == 'ja' else en; name = f'{lang}{i:02d}.png'; inputs += ['-i', str(W / name)]; n = b - a; (W / name).unlink(missing_ok=True)
        head(lang, s, name) if isinstance(s, tuple) else close(lang, name) if s is None else line(lang, s, name)
        fade = '' if i == 0 else ',fade=t=in:st=0:d=0.2:alpha=1'   # the first picture already carries its headline
        fc.append(f"[{i + 2}:v]format=rgba,loop=loop={n}:size=1,setpts=N/{RATE}/TB,fps={RATE}{fade},scale=out_color_matrix=bt709:out_range=tv,format=yuva420p,setpts=PTS+{a / RATE:.6f}/TB[o{i}]")
        fc.append(f'[{cur}][o{i}]overlay=0:0:eof_action=pass:enable=\'lt(n,{b})\'[v{i}]'); cur = f'v{i}'
    fc.append(f'[{cur}]format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[vout]')
    out = OUT / f'LunarRobotFactorySimulator-x-{lang}-1080p30.mp4'
    run(['ffmpeg', '-v', 'error', '-y', '-i', str(base), *inputs, '-i', str(W / 'music.wav'), '-filter_complex', ';'.join(fc), '-map', '[vout]', '-map', f'{len(SCENES) + 2}:a', '-c:a', 'aac', '-b:a', '192k', '-r', str(RATE), '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-maxrate', '20M', '-bufsize', '20M',
         '-g', '60', '-profile:v', 'high', '-level:v', '4.1', *BT, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out)])
    info = json.loads(run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(out)])); v = info['streams'][0]
    assert [s['codec_type'] for s in info['streams']] == ['video', 'audio'] and abs(float(info['streams'][1]['duration']) - END_AT) < 0.05, info['streams']
    loud, peak = listen(out); assert -17 < loud < -15 and peak < -1, (loud, peak)
    assert (v['width'], v['height'], v['avg_frame_rate'], int(v['nb_frames'])) == (WIDTH, HEIGHT, f'{RATE}/1', TOTAL), v
    t = sorted(map(float, run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', str(out)]).replace(',', '').split()))
    assert len(t) == TOTAL and max(abs(x - i / RATE) for i, x in enumerate(t)) < 1e-4
    assert int(info['format']['size']) < 512e6 and weight(POST[lang]) <= 280, (info['format']['size'], weight(POST[lang]))
    (OUT / f'post.{lang}.txt').write_text(POST[lang] + '\n', encoding='utf-8', newline='\n')
    print('checked', out.name, info['format']['size'], 'bytes', int(info['format']['bit_rate']) // 1000, 'kbit/s', loud, 'LUFS, peak', peak, 'dBFS, post text', weight(POST[lang]), 'of 280')
