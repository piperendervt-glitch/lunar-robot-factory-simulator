# Assemble the promo: clips from captured frames, captions, music and voice.
# usage: python tools/promo/build.py [--nocaptions]   (after takes.sh has filmed s3..s9 and narration.json has been recorded)
# Clip times are seconds after a mark that takes.sh set in the take; a frame stays on screen until the next one was painted.
import json, bisect, subprocess, os, sys, textwrap, pathlib
from PIL import Image, ImageDraw, ImageFont
ROOT = pathlib.Path(__file__).resolve().parents[2]; P = ROOT / 'logs/promo'; W = P / 'work'; W.mkdir(parents=True, exist_ok=True)   # takes, narration and the result live in logs/promo (not tracked)
FPS = 30
def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: print(' '.join(map(str, cmd))[:400]); print(r.stderr[-1500:]); sys.exit(1)
    return r
takes = {}
def take(d):   # frame times, the first frame's time, and the time of every mark in seconds from the first frame
    if d not in takes:
        j = json.loads((P / d / 'frames.json').read_text()); t = j['t']; marks = {}
        for name, i, _ in j['marks']:
            if name not in ('on', 'off'): marks.setdefault(name, t[min(i, len(t) - 1)] - t[0])
        takes[d] = (t, t[0], marks)
    return takes[d]
# section, take, mark, from, to (seconds after the mark), seconds on screen, zoom[, name for the voice list]
# zoom: 0 the whole view, 1 a slow push in, 2 the same blurred (behind a text card), 3 the middle of the view (a dialog) enlarged 1.2 times,
#       4 the same for a panel that hangs from the top of the view
CLIPS = [
 ('A', 's3', 'title', 0.1, 3.1, 3.0, 1),
 ('B', 's3', 'flight', 3.0, 8.6, 5.6, 0), ('B', 's3', 'flight', 8.6, 11.4, 2.6, 0), ('B', 's3', 'flight', 17.8, 19.4, 1.5, 0), ('B', 's3', 'flight', 40.6, 42.4, 1.7, 0),
 ('B', 's3', 'flight', 50.6, 52.3, 1.6, 0), ('B', 's3', 'flight', 63.0, 64.7, 1.6, 0), ('B', 's3', 'flight', 73.6, 75.2, 1.6, 0), ('B', 's3', 'flightend', -7.4, -0.5, 6.9, 0, 'touchdown'),
 ('C', 's3', 'surface', 0.5, 11.9, 8.6, 0), ('C', 's3', 'select', -1.0, 2.2, 2.8, 0, 'select'), ('C', 's3', 'dig', -0.1, 8.3, 3.2, 0), ('C', 's3', 'unload', 0.2, 8.5, 3.2, 0),
 ('C', 's3', 'sieve', 0.5, 5.7, 3.2, 0, 'sieve'), ('C', 's3', 'build', 0.7, 10.7, 5.2, 0), ('C', 's3', 'sinter', 1.1, 13.1, 4.0, 0),
 ('I', 's5', 'hover', -0.9, 3.4, 4.3, 0), ('I', 's5', 'search', 0.0, 4.4, 2.6, 0), ('I', 's5', 'filter', 0.5, 7.3, 3.6, 0),
 ('D', 's5', 'power', 1.4, 4.8, 3.4, 0), ('D', 's5', 'logistics', 1.3, 4.7, 3.4, 0), ('D', 's5', 'spaceport', 1.5, 4.2, 2.7, 0), ('D', 's4', 'base', 1.0, 10.6, 4.4, 0),
 ('S', 's9', 'set', 0.2, 3.2, 3.4, 4), ('S', 's9', 'run', 0.0, 4.5, 3.6, 4), ('S', 's9', 'order', 0.2, 3.4, 2.6, 4), ('S', 's9', 'plan', 0.2, 4.8, 3.0, 4),
 ('S', 's9', 'yard', 1.2, 13.2, 4.0, 0), ('S', 's9', 'gauges', 0.2, 6.6, 5.8, 4),
 ('E', 's8', 'desk', 1.7, 5.7, 4.0, 0), ('E', 's6', 'body', 0.6, 7.8, 4.2, 0), ('E', 's6', 'close', 3.0, 9.6, 2.6, 0),
 ('F', 's3', 'dig', 4.8, 8.3, 3.4, 0), ('F', 's7', 'realism', 1.4, 7.2, 2.8, 0), ('F', 's7', 'details', 0.9, 6.8, 6.6, 0),
 ('G', 's7', 'winter', 0.1, 1.5, 1.3, 3), ('G', 's7', 'night', 1.2, 3.4, 1.7, 3), ('G', 's7', 'atlas', 1.2, 3.4, 2.0, 3), ('G', 's7', 'storage', 1.2, 4.8, 4.0, 3),
 ('H', 's3', 'title', 0.1, 3.1, 7.0, 2),
]
starts = []; T = 0.0; files = []; NAMED = {}
for n, (sec, d, mark, a, b, out, zoom, *name) in enumerate(CLIPS):
    t, t0, marks = take(d); a += marks[mark]; b += marks[mark]; speed = (b - a) / out
    i0 = max(0, bisect.bisect_right(t, t0 + a) - 1); i1 = bisect.bisect_left(t, t0 + b)
    lst = W / f'c{n:02d}.txt'; lines = ['ffconcat version 1.0']
    for i in range(i0, i1):
        s = max(t[i], t0 + a); e = min(t[i + 1] if i + 1 < len(t) else t0 + b, t0 + b)
        if e <= s: continue
        lines += [f"file '{(P / d / f'f{i:06d}.jpg').as_posix()}'", f'duration {(e - s) / speed:.6f}']
    lines.append(lines[-2]); lst.write_text('\n'.join(lines))
    frames = round(out * FPS)
    first = n == 0 or CLIPS[n - 1][0] != sec; last = n == len(CLIPS) - 1 or CLIPS[n + 1][0] != sec
    vf = f'fps={FPS}'
    if zoom == 2: vf += ',gblur=sigma=16'
    if zoom in (3, 4): vf += ',crop=iw/1.2:ih/1.2:(iw-ow)/2:' + ('(ih-oh)/2' if zoom == 3 else 'ih/30') + ',scale=1920:1080:flags=lanczos'
    elif zoom: vf += f",scale=w='2*trunc(960*(1.0+0.035*t/{out}))':h='2*trunc(540*(1.0+0.035*t/{out}))':eval=frame:flags=lanczos,crop=1920:1080"
    else: vf += ',scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080'
    vf += ',setsar=1'   # the screencast is 1920x1079; without this the scaled clip is flagged as having non-square pixels
    if first: vf += ',fade=t=in:st=0:d=' + ('0.8' if n == 0 else '0.25')
    if last: vf += f",fade=t=out:st={out - (1.6 if n == len(CLIPS) - 1 else 0.25):.3f}:d={1.6 if n == len(CLIPS) - 1 else 0.25}"
    vf += ',format=yuv420p'
    import hashlib
    filmed = os.path.getmtime(P / d / 'frames.json')
    f = W / ('k' + hashlib.sha1(repr((3, d, filmed, a, b, out, vf)).encode()).hexdigest()[:14] + '.mp4')   # cached by what the clip contains
    if not f.exists():
        # The still taken when recording starts or stops is one pixel larger than the screencast frames.
        # Without -reinit_filter 0 that change of size restarts the filters and the clip comes out short.
        run(['ffmpeg', '-v', 'error', '-y', '-reinit_filter', '0', '-f', 'concat', '-safe', '0', '-i', str(lst), '-vf', vf, '-frames:v', str(frames), '-r', str(FPS),
             '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-color_range', 'tv', str(f)])
    got = int(run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', str(f)]).stdout.strip().strip(','))
    if got != frames: print(f'clip {n:02d} has {got} frames, expected {frames}'); sys.exit(1)   # a short clip would put every later scene ahead of its voice
    starts.append((sec, T)); files.append(f)
    if name: NAMED[name[0]] = T
    T += frames / FPS
    print(f'clip {n:02d} {sec} {d} {mark} {a:.1f}-{b:.1f} x{speed:.2f} -> {frames / FPS:.2f}s at {starts[-1][1]:.2f}', flush=True)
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
F1 = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 36); F2 = ImageFont.truetype('C:/Windows/Fonts/seguisb.ttf', 36)
def caption(text, name):
    label = 'Earth Control'; pad = 26; maxw = 1240
    d = ImageDraw.Draw(Image.new('RGBA', (10, 10)))
    lw = d.textlength(label + '  ', font=F2); words = text.split(); rows = []; cur = ''
    for w in words:
        trial = (cur + ' ' + w).strip()
        if d.textlength(trial, font=F1) + (lw if not rows else 0) > maxw and cur: rows.append(cur); cur = w
        else: cur = trial
    rows.append(cur)
    width = int(max(d.textlength(r, font=F1) + (lw if k == 0 else 0) for k, r in enumerate(rows))) + pad * 2 + 6
    height = 50 * len(rows) + pad * 2 - 8
    im = Image.new('RGBA', (width, height), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, width, height], fill=(9, 20, 28, 226)); d.rectangle([0, 0, 5, height], fill=(152, 216, 160, 255))
    y = pad - 6
    for k, r in enumerate(rows):
        x = pad + 6
        if k == 0: d.text((x, y), label, font=F2, fill=(170, 226, 176, 255)); x += lw
        d.text((x, y), r, font=F1, fill=(240, 244, 246, 255)); y += 50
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
        overlays.append((W / name, (1920 - w) // 2, 1080 - 96 - h, a, b)); k += 1
(W / 'cues.json').write_text(json.dumps(CUES, ensure_ascii=False, indent=1), encoding='utf-8')
# ---- text cards
def card(lines, name, width=1920, height=1080, shade=0):
    im = Image.new('RGBA', (width, height), (4, 8, 12, shade)); d = ImageDraw.Draw(im); y = lines[0][3] if len(lines[0]) > 3 else 0
    for text, size, color, *rest in lines:
        if rest: y = rest[0]
        font = ImageFont.truetype('C:/Windows/Fonts/' + ('seguisb.ttf' if size >= 40 else 'segoeui.ttf'), size)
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
    fade = 0.5 if f.name == 'end.png' else 0.18
    fc.append(f"[{i + 1}:v]format=rgba,loop=loop=-1:size=1,fps={FPS},fade=t=in:st={a:.3f}:d={fade}:alpha=1,fade=t=out:st={b - 0.18:.3f}:d=0.18:alpha=1[o{i}]") if f.name != 'end.png' else \
    fc.append(f"[{i + 1}:v]format=rgba,loop=loop=-1:size=1,fps={FPS},fade=t=in:st={a:.3f}:d={fade}:alpha=1[o{i}]")
    fc.append(f"[{cur}][o{i}]overlay={x}:{y}:enable='between(t,{a:.3f},{b:.3f})':shortest=0[v{i}]"); cur = f'v{i}'
fc.append(f"[{cur}]fade=t=out:st={TOTAL - 1.2:.3f}:d=1.2,format=yuv420p[vout]")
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
out = P / ('LunarRobotFactorySimulator-promo-en-nocaptions.mp4' if NOCAP else 'LunarRobotFactorySimulator-promo-en.mp4')
cmd += ['-filter_complex_script', str(W / 'filter.txt'), '-map', '[vout]', '-map', '[aout]', '-t', f'{TOTAL:.3f}', '-r', str(FPS),
        '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k', str(out)]
run(cmd)
(W / 'timeline.json').write_text(json.dumps({'sections': S, 'total': TOTAL, 'vo': [(str(f.name), s, c, t) for f, s, c, t in VO], 'overlays': [(f.name, x, y, a, b) for f, x, y, a, b in overlays]}, indent=1))
print('wrote', out, os.path.getsize(out))
