# Assemble the promo: the clips film.py made, captions, music and voice.
# usage: python tools/promo/build.py [--nocaptions]   (after film.py has filmed every clip of clips.py and narration.json has been recorded)
# Writes the 3840x2160 film at 60 pictures a second and a 1920x1080 copy of it. Every picture is one that film.py finished on its own:
# none is repeated, left out or interpolated here.
import hashlib, json, subprocess, os, sys, textwrap, pathlib
from PIL import Image, ImageDraw, ImageFont
ROOT = pathlib.Path(__file__).resolve().parents[2]; P = ROOT / 'logs/promo'; W = P / 'work'; W.mkdir(parents=True, exist_ok=True)   # takes, narration and the result live in logs/promo (not tracked)
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from clips import CLIPS, FPS
WIDTH, HEIGHT = 3840, 2160; K = WIDTH // 1920   # sizes below are for a 1920x1080 picture
BT = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']
def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: print(' '.join(map(str, cmd))[:400]); print(r.stderr[-1500:]); sys.exit(1)
    return r
starts = []; T = 0.0; files = []; NAMED = {}
for n, (sec, d, mark, _, out, speed, zoom, *name) in enumerate(CLIPS):
    src = P / f'film/clip{n:02d}.mkv'; frames = round(out * FPS)
    first = n == 0 or CLIPS[n - 1][0] != sec; last = n == len(CLIPS) - 1 or CLIPS[n + 1][0] != sec
    vf = [f'settb=1/{FPS},setpts=N']
    if zoom == 2: vf.append(f'gblur=sigma={16 * K}')
    if zoom in (3, 4): vf.append('crop=iw/1.2:ih/1.2:(iw-ow)/2:' + ('(ih-oh)/2' if zoom == 3 else 'ih/30') + f',scale={WIDTH}:{HEIGHT}:flags=lanczos')
    elif zoom == 5: vf.append(f'crop=iw/1.5:ih/1.5:(iw-ow)/2:ih*0.042,scale={WIDTH}:{HEIGHT}:flags=lanczos')   # one panel
    elif zoom:   # a slow push in, without rounding the frame to whole pixels
        m = f'(0.5-0.5/(1+0.035*on/{frames}))'
        vf.append('perspective=' + ':'.join(f"{k}='{v}'" for k, v in (('x0', f'W*{m}'), ('y0', f'H*{m}'), ('x1', f'W*(1-{m})'), ('y1', f'H*{m}'), ('x2', f'W*{m}'), ('y2', f'H*(1-{m})'), ('x3', f'W*(1-{m})'), ('y3', f'H*(1-{m})'))) + ':interpolation=cubic:sense=source:eval=frame')
    if first: vf.append('fade=t=in:st=0:d=' + ('0.8' if n == 0 else '0.25'))
    if last: vf.append(f"fade=t=out:st={out - (1.6 if n == len(CLIPS) - 1 else 0.25):.3f}:d={1.6 if n == len(CLIPS) - 1 else 0.25}")
    vf = ','.join(vf + ['setsar=1', 'format=yuv420p'])
    f = W / ('c' + hashlib.sha1(repr((5, n, os.path.getmtime(src), vf)).encode()).hexdigest()[:14] + '.mp4')   # cached by what the clip contains
    if not f.exists():
        run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-vf', vf, '-r', str(FPS), '-c:v', 'libx264', '-crf', '10', '-preset', 'veryfast', '-g', '60', *BT, str(f)])
    got = int(run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', str(f)]).stdout.strip().strip(','))
    if got != frames: print(f'clip {n:02d} has {got} frames, expected {frames}'); sys.exit(1)   # a short clip would put every later scene ahead of its voice
    starts.append((sec, T)); files.append(f)
    if name: NAMED[name[0]] = T
    T += frames / FPS
    print(f'clip {n:02d} {sec} {d} {mark} x{speed:.2f} {frames} pictures at {starts[-1][1]:.2f}', flush=True)
TOTAL = T; print('total', TOTAL)
S = {}
for sec, t in starts: S.setdefault(sec, t)
(W / 'all.txt').write_text('\n'.join(f"file '{f.as_posix()}'" for f in files))
run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(W / 'all.txt'), '-c', 'copy', str(W / 'silent.mp4')])
# ---- voice lines: file, start, text, optional cut
V = ROOT / 'src/audio/voice/en'; N = P / 'voice'
VO = [
 (V / 'opening-01.ogg', S['B'] + 0.2, None, "Earth Control here. We’re about to launch the first flight of the Lunar Robot Factory project."),
 (V / 'opening-06.ogg', NAMED['touchdown'] + 1.0, None, "Touchdown confirmed. We’re receiving a signal from the surface. Welcome to the Moon."),
 (V / 'guide-welcome.ogg', S['C'] + 0.2, 8.1, "Earth Control here. We have your signal from the surface. From here on, the choices are yours: where to go and what to build."),
 (V / 'guide-first.ogg', NAMED['select'] + 0.2, None, "Unsure where to start? Select a mining rover and right-click the ground to dig. Right-click the hopper to unload the soil for the sieve."),
 (N / 'promo-01.wav', NAMED['sieve'] + 0.3, None, "Sieve the soil. Sinter the fine grains into parts.|Then extend the base, one cell at a time, with what the Moon gives you."),
 (N / 'promo-07.wav', S['I'] + 0.3, None, "Every part you can make has its own picture, drawn from its own model.|Search by name. See what you can build right now, and what is still missing."),
 (N / 'promo-02.wav', S['D'] + 0.3, None, "Solar arrays, mirrors and heat stores.|Roads, rail, ropeways and pipelines.|A spaceport, and a mass driver.|Land one factory, then build the machines that build the next one."),
 (N / 'promo-08.wav', S['S'] + 0.3, None, "Twelve kinds of Moon-built machines make one set.|Gather a full set, and run it as a separate workshop.|Give each workshop its own orders, or write a production plan to keep the stock filled.|One workshop becomes two, and two become four.|The gauges show how long each doubling took, and what each workshop is waiting for."),
 (N / 'promo-03.wav', S['E'] + 0.5, None, "Then look further out. Choose your route on the orbit chart, cross to the asteroid Ryugu, and bring its carbon home."),
 (N / 'promo-09.wav', S['F'] + 0.3, None, "Power, heat and wheel grip all matter here.|Choose how demanding you want it.|Start on the intro setting, then switch on wear, radio outages and radiation when you want more to manage."),
 (N / 'promo-10.wav', S['G'] + 0.3, None, "And plan ahead for the long polar night.|Check the sunlight map, then decide how much storage and how many towers your base will need."),
 (N / 'promo-11.wav', S['H'] + 1.1, None, "~Lunar Robot Factory Simulator. A factory automation game, still in development."),   # ~ = spoken, shown on the closing card instead of a caption
]
def dur(f): return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)]).stdout)
# ---- captions
F1 = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 36 * K); F2 = ImageFont.truetype('C:/Windows/Fonts/seguisb.ttf', 36 * K)
def caption(text, name):
    label = 'Earth Control'; pad = 26 * K; maxw = 1240 * K
    d = ImageDraw.Draw(Image.new('RGBA', (10, 10)))
    lw = d.textlength(label + '  ', font=F2); words = text.split(); rows = []; cur = ''
    for w in words:
        trial = (cur + ' ' + w).strip()
        if d.textlength(trial, font=F1) + (lw if not rows else 0) > maxw and cur: rows.append(cur); cur = w
        else: cur = trial
    rows.append(cur)
    width = int(max(d.textlength(r, font=F1) + (lw if k == 0 else 0) for k, r in enumerate(rows))) + pad * 2 + 6 * K
    height = 50 * K * len(rows) + pad * 2 - 8 * K
    im = Image.new('RGBA', (width, height), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, width, height], fill=(9, 20, 28, 226)); d.rectangle([0, 0, 5 * K, height], fill=(152, 216, 160, 255))
    y = pad - 6 * K
    for k, r in enumerate(rows):
        x = pad + 6 * K
        if k == 0: d.text((x, y), label, font=F2, fill=(170, 226, 176, 255)); x += lw
        d.text((x, y), r, font=F1, fill=(240, 244, 246, 255)); y += 50 * K
    im.save(W / name); return width, height
import re
overlays = []  # file, x, y, t0, t1
k = 0
NOCAP = '--nocaptions' in sys.argv   # leave the captions out of the picture (for players that show subtitle files)
CUES = []       # start, end, text of every spoken line, for subtitles.py
def pauses(f):
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', str(f), '-af', 'silencedetect=noise=-32dB:d=0.18', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    a = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', r)]; b = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', r)]
    return [(x + y) / 2 for x, y in zip(a, b)]
for f, start, cut, text in VO:
    if not text: continue
    burn = not text.startswith('~') and not NOCAP; text = text.lstrip('~')
    L = cut or dur(f); parts = [p.strip() for p in re.split(r'(?<=[.?!])\s+', text) if p.strip()]
    groups = []
    for p in parts:   # keep short sentences together so each caption stays up long enough to read
        if groups and len(groups[-1]) + len(p) < 95: groups[-1] += ' ' + p
        else: groups.append(p)
    if '|' in text: groups = [g.strip() for g in text.split('|')]   # split chosen by hand
    total = sum(len(g) for g in groups); gaps = pauses(f); edges = [0.0]; acc = 0
    for g in groups[:-1]:
        acc += len(g); guess = L * acc / total; near = [p for p in gaps if abs(p - guess) < 1.3 and p > edges[-1] + 0.8]
        edges.append(min(near, key=lambda p: abs(p - guess)) if near else guess)
    edges.append(L)
    for i, g in enumerate(groups):
        a, b = start + edges[i], start + edges[i + 1] + (0.3 if i == len(groups) - 1 else 0)
        CUES.append((round(a, 3), round(b, 3), g)); print('caption %.2f-%.2f %s' % (a, b, g))
        if not burn: continue
        name = f'cap{k:02d}.png'; w, h = caption(g, name)
        overlays.append((W / name, (WIDTH - w) // 2, HEIGHT - 96 * K - h, a, b)); k += 1
(W / 'cues.json').write_text(json.dumps(CUES, ensure_ascii=False, indent=1), encoding='utf-8')
# ---- text cards
def card(lines, name, width=WIDTH, height=HEIGHT, shade=0):
    im = Image.new('RGBA', (width, height), (4, 8, 12, shade)); d = ImageDraw.Draw(im); y = 0
    for text, size, color, *rest in lines:
        size *= K
        if rest: y = rest[0] * K
        font = ImageFont.truetype('C:/Windows/Fonts/' + ('seguisb.ttf' if size >= 40 * K else 'segoeui.ttf'), size)
        w = d.textlength(text, font=font); d.text(((width - w) / 2, y), text, font=font, fill=color); y += int(size * 1.5)
    im.save(W / name)
card([('A self-replicating', 84, (255, 255, 255, 255), 330), ('lunar factory', 84, (255, 214, 120, 255)),
      ('Lunar Robot Factory Simulator', 44, (236, 242, 246, 255), 640), ('Factory automation sim  ·  in development', 30, (190, 204, 212, 255), 716)],
     'end.png', shade=120)
overlays.append((W / 'end.png', 0, 0, S['H'] + 0.5, TOTAL))
# ---- render
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', str(W / 'silent.mp4')]
for f, *_ in overlays: cmd += ['-i', str(f)]
A = ROOT / 'src/audio'
cmd += ['-i', str(A / 'flight.ogg'), '-i', str(A / 'surface.ogg'), '-i', str(A / 'title.ogg')]
for f, *_ in VO: cmd += ['-i', str(f)]
fc = []; cur = '0:v'
for i, (f, x, y, a, b) in enumerate(overlays):
    fade = 0.5 if f.name == 'end.png' else 0.18; first = round(a * FPS); count = min(round(b * FPS), round(TOTAL * FPS)) - first   # only the pictures it is needed for
    leave = '' if f.name == 'end.png' else f',fade=t=out:st={count / FPS - 0.18:.3f}:d=0.18:alpha=1'
    fc.append(f"[{i + 1}:v]format=rgba,loop=loop={count - 1}:size=1,setpts=N/{FPS}/TB,fps={FPS},fade=t=in:st=0:d={fade}:alpha=1{leave},scale=out_color_matrix=bt709:out_range=tv,format=yuva420p,setpts=PTS+{first / FPS:.6f}/TB[o{i}]")
    fc.append(f"[{cur}][o{i}]overlay={x}:{y}:eof_action=pass[v{i}]"); cur = f'v{i}'
fc.append(f"[{cur}]fade=t=out:st={TOTAL - 1.2:.3f}:d=1.2,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[vout]")
nm = len(overlays) + 1
# Music: the game's own three themes, each where it belongs. Every track starts with a little silence, so skip it.
def music(idx, skip, a, b, fin, fout, label):
    L = b - a
    fc.append(f"[{idx}:a]aformat=channel_layouts=stereo:sample_rates=48000,atrim={skip:.3f}:{skip + L:.3f},asetpts=PTS-STARTPTS,afade=t=in:st=0:d={fin},afade=t=out:st={L - fout:.3f}:d={fout},adelay={int(a * 1000)}:all=1[{label}]")
music(nm, 1.9, 0.0, S['C'] + 0.9, 0.6, 2.0, 'm1')              # flight theme: title card to touchdown
music(nm + 1, 0.7, S['C'] - 0.1, S['G'] + 0.7, 1.5, 2.5, 'm2')   # surface theme: working, building, planning
music(nm + 2, 2.0, S['G'] - 1.8, TOTAL - 0.2, 2.0, 2.5, 'm3')    # title theme: the polar night and the closing card
fc.append(f"[m1][m2][m3]amix=inputs=3:normalize=0:duration=longest,volume=0.85,apad=whole_dur={TOTAL:.3f}[music]")
NV = nm + 3
vs = []
for i, (f, start, cut, text) in enumerate(VO):
    trim = f"atrim=0:{cut:.3f},afade=t=out:st={cut - 0.12:.3f}:d=0.12," if cut else ''
    fc.append(f"[{NV + i}:a]aformat=channel_layouts=stereo:sample_rates=48000,{trim}adelay={int(start * 1000)}:all=1[s{i}]"); vs.append(f'[s{i}]')
fc.append(''.join(vs) + f"amix=inputs={len(VO)}:normalize=0:duration=longest,volume=1.5,apad=whole_dur={TOTAL:.3f},asplit=2[vo][key]")
fc.append("[music][key]sidechaincompress=threshold=0.03:ratio=3:attack=80:release=900[duck]")
fc.append(f"[duck][vo]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.8:level=0:attack=4:release=60,atrim=0:{TOTAL:.3f},afade=t=out:st={TOTAL - 1.5:.3f}:d=1.5[aout]")
(W / 'filter.txt').write_text(';\n'.join(fc), encoding='utf-8')
stem = 'LunarRobotFactorySimulator-promo-en' + ('-nocaptions' if NOCAP else '')
out = P / f'{stem}-4K60.mp4'; small = P / f'{stem}-1080p60.mp4'
cmd += ['-filter_complex_script', str(W / 'filter.txt'), '-map', '[vout]', '-map', '[aout]', '-t', f'{TOTAL:.3f}', '-r', str(FPS),
        '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-maxrate', '88M', '-bufsize', '140M', '-g', '120', '-profile:v', 'high', '-level:v', '5.2', *BT, '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', str(out)]
run(cmd)
run(['ffmpeg', '-v', 'error', '-y', '-i', str(out), '-vf', 'scale=1920:1080:flags=lanczos+accurate_rnd', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-g', '120', '-profile:v', 'high', '-level:v', '4.2', *BT,
     '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', str(small)])
def audit(f, width):   # the right size and rate, every picture present and evenly spaced
    v = json.loads(run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', str(f)]).stdout)['streams'][0]; count = round(TOTAL * FPS)
    assert [v.get('color_' + k) for k in ('primaries', 'transfer', 'space', 'range')] == ['bt709'] * 3 + ['tv'], v
    assert (v['width'], v['height'], v['avg_frame_rate'], int(v['nb_frames'])) == (width, width * 9 // 16, f'{FPS}/1', count), v
    t = sorted(map(float, run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', str(f)]).stdout.replace(',', '').split()))
    assert len(t) == count and max(abs(x - i / FPS) for i, x in enumerate(t)) < 2e-5
    print('checked', f.name, count, 'pictures', f.stat().st_size, 'bytes', flush=True)
audit(out, WIDTH); audit(small, 1920)
(W / 'timeline.json').write_text(json.dumps({'sections': S, 'total': TOTAL, 'vo': [(str(f.name), s, c, t) for f, s, c, t in VO], 'overlays': [(f.name, x, y, a, b) for f, x, y, a, b in overlays]}, indent=1))
print('wrote', out.name, 'and', small.name)
