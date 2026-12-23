# Puts the filmed stretches of all scenes together, lays the sounds the game asked for under them, and writes the
# finished video of one language.
#
#   python tools/gameplay/build.py --lang ja                  logs/gameplay/ja/film.mp4 (as filmed) and film-1080.mp4
#   python tools/gameplay/build.py --lang ja --dry            only the sound, from the .try files of "play.py try"
#
# Every sound is one the game played, at the moment and loudness it chose. Only the music is laid anew: it runs on
# over the joins, as it would for somebody who plays on, and is lowered under the voice as the game does it.
import argparse, base64, json, pathlib, subprocess, sys
import numpy as np
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]; OUT = ROOT / 'logs/gameplay'
SCENES = ['first', 'night', 'seed', 'base', 'ryugu']
SOFT = {'ascent', 'cruise', 'sample'}      # time passes within a scene: a dissolve. Everything else dips to black.
FPS, RATE = 60, 48000


def decode(url):
    raw = base64.b64decode(url.split(',', 1)[1])
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), 'pipe:1'], input=raw, capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.float32).reshape(-1, 2)


def played(sound):
    """The log as a list of sounds: when each starts and ends, and how its level moves."""
    out, live, pending = [], {}, {}      # pending: a looped effect sets its level just before it starts
    for t, i, op, *a in sound['events']:
        s = live.get(i)
        if op == 'play':
            if s and s['end'] is None: s['end'] = t
            f = sound['files'][a[0]]; s = live[i] = dict(file=a[0], loop=a[1], at=a[2], start=t, end=None if a[1] else t + 1000 * (f['seconds'] - a[2]), level=[(t, a[3], 0)], music=a[1] and a[3] > 0)
            if s['loop'] and not s['music'] and i in pending: s['level'] = [(t, 0, 0)] + pending.pop(i)
            out.append(s)
        elif op == 'stop' and s: s['end'] = min(t + 1000 * max(0, a[0]), s['end'] or 1e15)
        elif op == 'level' and s: s['level'].append((t, a[0], .03))
        elif op == 'fade':
            if s and (s['end'] is None or s['end'] > t): s['level'].append((t, a[0], max(.01, a[1])))
            else: pending.setdefault(i, []).append((t, a[0], max(.01, a[1])))
    return out


def curve(level, t0, n):
    """Level over n samples from page time t0 (ms). Each change is an approach with its own time constant."""
    g = np.zeros(n, np.float32); v = 0.; ev = sorted(level, key=lambda e: e[0])
    for k, (t, goal, tc) in enumerate(ev):
        a = (t - t0) * RATE / 1000; b = (ev[k + 1][0] - t0) * RATE / 1000 if k + 1 < len(ev) else n
        ia, ib = int(np.clip(round(a), 0, n)), int(np.clip(round(b), 0, n)); dt = lambda i: max(0., (i - a) / RATE)
        if tc and ib > ia: g[ia:ib] = goal + (v - goal) * np.exp(-(np.arange(ia, ib, dtype=np.float32) - a) / RATE / tc)
        elif ib > ia: g[ia:ib] = goal
        v = goal + (v - goal) * np.exp(-dt(b) / tc) if tc else goal
    return g


def edge(x, a, b):
    a, b = min(int(a * RATE), len(x)), min(int(b * RATE), len(x))
    if a: x[:a] *= np.linspace(0, 1, a, dtype=np.float32)[:, None]
    if b: x[-b:] *= np.linspace(1, 0, b, dtype=np.float32)[:, None]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--lang', default='en'); ap.add_argument('--dry', action='store_true'); ap.add_argument('--scenes', default=','.join(SCENES)); ap.add_argument('--loud', type=float, default=-15); ap.add_argument('--encoder', default='h264_nvenc')
    ap.add_argument('--sound', action='store_true', help='write the sound only'); a = ap.parse_args(); folder = OUT / a.lang; tag = '.try' if a.dry else ''
    parts, cache = [], {}
    for scene in a.scenes.split(','):
        info = json.loads((folder / f'{scene}{tag}.json').read_text(encoding='utf-8')); sound = json.loads((folder / f'{scene}{tag}.sound.json').read_text(encoding='utf-8')); plays = played(sound)
        for k, c in enumerate(info['cuts']):
            n = round((c[2] - c[1]) * FPS / 1000); file = folder / f'{scene}.{k:02d}.mkv'
            if not a.dry:
                got = int(json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'json', str(file)], capture_output=True, check=True, text=True).stdout)['streams'][0]['nb_read_packets'])
                if got != n: print(f'{file.name}: {got} pictures, {n} expected'); n = got
            soft = c[0] in SOFT; parts.append(dict(name=f'{scene}.{k:02d} {c[0]}', scene=scene, file=file, n=n, page=c[4], plays=plays, files=sound['files'], over=0 if not parts else 30 if soft else 50, soft=soft))
    at = 0
    for i, p in enumerate(parts): at -= p['over']; p['at'] = at; at += p['n']; print(f"{p['at'] / FPS:7.2f}s {p['n'] / FPS:6.1f}s {p['name']}")
    total = at; print(f'{total / FPS:.1f}s, {total} pictures')
    size = round(total * RATE / FPS); mix = np.zeros((size, 2), np.float32); score = []     # score: when, which music, how loud
    for i, p in enumerate(parts):
        n = round(p['n'] * RATE / FPS); t0, t1 = p['page'], p['page'] + p['n'] * 1000 / FPS; buf, once = np.zeros((n, 2), np.float32), np.zeros((n, 2), np.float32)
        for s in p['plays']:
            end = s['end'] if s['end'] is not None else 1e15
            if end <= t0 or s['start'] >= t1: continue
            long = p['files'][s['file']]['seconds'] > 1.5
            if s['music']: score.append((p, s, max(t0, s['start']), min(t1, end))); continue
            if not s['loop']:
                if s['start'] < t0 - 600: continue                                   # no sentence starts in the middle
                late = max(0, t0 + 350 - s['start']) if long else 0; s = dict(s, start=s['start'] + late, end=end + late, level=[(t + late, v, c) for t, v, c in s['level']]); end += late
            if not s['loop'] and long and end > t1: print(f"  {p['name']}: a sound of {p['files'][s['file']]['seconds']:.1f} s is cut {(end - t1) / 1000:.1f} s short")
            x = load(cache, p['files'][s['file']]['url']); a0 = max(0, round((s['start'] - t0) * RATE / 1000)); b0 = min(n, round((min(end, t1) - t0) * RATE / 1000)); m = b0 - a0
            if m <= 0: continue
            off = round(s['at'] * RATE) + max(0, round((t0 - s['start']) * RATE / 1000)); idx = np.arange(off, off + m)
            y = x[idx % len(x)] if s['loop'] else x[np.minimum(idx, len(x) - 1)] * (idx < len(x))[:, None]
            (buf if s['loop'] else once)[a0:b0] += y * curve(s['level'], t0 + a0 * 1000 / RATE, m)[:, None]
        nxt = parts[i + 1]['over'] / FPS if i + 1 < len(parts) else 1.6
        edge(buf, max(.02, p['over'] / FPS), nxt); edge(once, 0, .12); buf += once; q = round(p['at'] * RATE / FPS); mix[q:q + n] += buf[:max(0, size - q)]
    # Music: one long take for as long as it is the same piece
    runs = []
    for p, s, t, e in score:
        off = p['at'] / FPS * 1000 - p['page']; url = p['files'][s['file']]['url']
        if not runs or runs[-1]['url'] != url: runs.append(dict(url=url, start=t + off, spans=[], at=s['at'] + (t - s['start']) / 1000 if len(runs) == 0 else 0))
        runs[-1]['spans'].append((t + off, e + off, s['level'], off)); runs[-1]['end'] = e + off
    for k, r in enumerate(runs):
        fade = 1200; r0 = r['start'] - fade / 2 if k else 0; r1 = min(total * 1000 / FPS, r['end'] + (fade if k + 1 < len(runs) else 0)); a0 = round(r0 * RATE / 1000); m = min(size - a0, round((r1 - r0) * RATE / 1000)); x = load(cache, r['url'])
        g = np.zeros(m, np.float32); last = 0
        for t, e, level, off in r['spans']:
            u = max(0, round((t - r0) * RATE / 1000)); v = min(m, round((e - r0) * RATE / 1000))
            if v <= u: continue
            g[u:v] = curve(level, t - off, v - u)
            if not last and not k: h = min(v, u + 2 * RATE); g[:h] = np.maximum(g[:h], g[h - 1])      # a browser is silent up to the first click, a film should not be
            else: g[last:u] = g[last - 1] if last else g[min(u + 200, v - 1)]
            last = v      # nothing playing, as in a paused world: go on as before
        g[last:] = g[last - 1]
        w = 2400; g = np.convolve(np.pad(g, (w, w), 'edge'), np.ones(2 * w + 1, np.float32) / (2 * w + 1), 'valid')[:m]     # 50 ms: no clicks
        y = x[(np.arange(m) + (round(r['at'] * RATE) if k else 0)) % len(x)] * g[:, None]; edge(y, fade / 1000 if k else 1.2, fade / 1000 if k + 1 < len(runs) else 2.5); mix[a0:a0 + m] += y; print(f'  music {k}: {r0 / 1000:.1f} to {r1 / 1000:.1f} s')
    raw = folder / f'film{tag}.f32'; mix.tofile(raw); wav = folder / f'film{tag}.wav'; src = ['-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', str(raw)]
    text = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', *src, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; now = float(text.rsplit('I:', 1)[1].split('LUFS')[0]); gain = a.loud - now
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', *src, '-af', f'volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=80:level=disabled,aresample={RATE}', '-c:a', 'pcm_s16le', str(wav)], check=True); raw.unlink(); print(f'sound {now:.1f} LUFS, {gain:+.1f} dB')
    if a.dry or a.sound: return
    chain, label = [f'[{i}:v]settb=1/{FPS},setpts=N[p{i}]' for i in range(len(parts))], '[p0]'
    for i, p in enumerate(parts[1:], 1): chain.append(f"{label}[p{i}]xfade=transition={'fade' if p['soft'] else 'fadeblack'}:duration={p['over'] / FPS:.6f}:offset={p['at'] / FPS:.6f}[x{i}]"); label = f'[x{i}]'
    end = total / FPS; chain.append(f'{label}fade=t=in:st=0:d=0.6,fade=t=out:st={end - 1.6:.3f}:d=1.5,split[f][q];[f]format=yuv420p[full];[q]scale=1920:1080:flags=lanczos,format=yuv420p[hd]')
    color = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']; enc = lambda cq, rate: (['-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', str(cq), '-b:v', '0', '-maxrate', rate, '-bufsize', rate, '-spatial-aq', '1', '-temporal-aq', '1', '-bf', '3'] if a.encoder == 'h264_nvenc' else ['-c:v', 'libx264', '-preset', 'medium', '-crf', str(cq - 2)])
    inputs = [x for p in parts for x in ('-threads', '4', '-i', str(p['file']))]; audio = ['-map', f'{len(parts)}:a', '-c:a', 'aac', '-b:a', '320k']
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-stats', '-y', *inputs, '-i', str(wav), '-filter_complex', ';'.join(chain), '-map', '[full]', *audio, *enc(19, '160M'), '-g', '30', *color, '-r', str(FPS), '-movflags', '+faststart', str(folder / 'film.mp4'),
        '-map', '[hd]', *audio, *enc(21, '24M'), '-g', '60', *color, '-r', str(FPS), '-movflags', '+faststart', str(folder / 'film-1080.mp4')], check=True)


def load(cache, url):
    k = (len(url), url[-300:])
    if k not in cache: cache[k] = decode(url)
    return cache[k]


if __name__ == '__main__': main()
