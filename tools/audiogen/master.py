# Turns the chosen takes into the game's effect files: filter, trim, fade, set the level,
# make loops join on themselves, and write Ogg Vorbis. Prints how each result measures.
# The takes come from: node tools/audiogen/eleven.mjs tools/audiogen/effects.json
# A new generation gives different sounds, so the files in src/audio are the reference.
# usage: python tools/audiogen/master.py <takes dir> <out dir>      (needs ffmpeg and numpy)
import sys, subprocess, pathlib, numpy as np
G = sys.argv[1].rstrip('/\\') + '/'; OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True); SR = 44100
db = lambda v: 20 * np.log10(max(float(v), 1e-9)); amp = lambda d: 10 ** (d / 20)
def load(src, af=None):
    cmd = ['ffmpeg', '-v', 'error', '-i', src] + (['-af', af] if af else []) + ['-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, dtype=np.float32).reshape(-1, 2).astype(np.float64)
def save(x, name):
    x = np.clip(x, -1, 1).astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '4', str(OUT / (name + '.ogg'))], input=x.tobytes(), check=True)
rms = lambda x: np.sqrt((x ** 2).mean())
def ramp(n, up=True):
    r = np.linspace(0, 1, max(n, 1))[:, None]; return r if up else 1 - r
def trim(x, start=None, end=None, fade=.15, floor=-45):
    env = np.abs(x).max(1); pk = env.max()
    if start is None:
        first = np.nonzero(env > pk * amp(floor))[0][0]; a = max(0, first - int(.004 * SR))
    else: a = int(start * SR)
    b = int(end * SR) if end else min(len(x), np.nonzero(env > pk * amp(-55))[0][-1] + int(.03 * SR))
    y = x[a:b].copy(); n = min(int(.003 * SR), len(y)); y[:n] *= ramp(n); m = min(int(fade * SR), len(y)); y[-m:] *= ramp(m, False) ** 2
    return y
def level_out(x, window=.4, limit=2.0):
    k = int(window * SR); e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(k) / k, mode='same')); e[:k // 2] = e[k // 2]; e[-k // 2:] = e[-k // 2 - 1]
    return x * np.clip(e.mean() / np.maximum(e, 1e-6), 1 / limit, limit)[:, None]
def seamless(x, cross, tonal):
    c = int(cross * SR); t = np.linspace(0, 1, c)[:, None]
    if tonal:                                  # end the take where its hum is in step with its own beginning
        head = x[:c].mean(1); best = max(range(0, int(.03 * SR)), key=lambda d: float(np.dot(x[len(x) - d - c:len(x) - d].mean(1), head)))
        x = x[:len(x) - best]
    fin, fout = (t, 1 - t) if tonal else (np.sin(t * np.pi / 2), np.cos(t * np.pi / 2))
    y = x[c:].copy(); y[-c:] = y[-c:] * fout + x[:c] * fin
    return y
def seam_report(y):
    w = int(.01 * SR); two = np.concatenate([y, y]); n = len(y); mono = two.mean(1)
    around = rms(mono[n - w:n + w]); near = rms(np.concatenate([mono[n - 6 * w:n - w], mono[n + w:n + 6 * w]]))
    step = abs(mono[n] - mono[n - 1]); typical = np.abs(np.diff(mono[n - 6 * w:n + 6 * w])).max()
    return 'join: level %+.1f dB against its surroundings, step %.4f (largest nearby %.4f)' % (db(around) - db(near), step, typical)
def finish(name, y, target=None, peak=None, loop=False, ceiling=-1):
    if target is not None: y = y * amp(target) / rms(y)
    if peak is not None: y = y * amp(peak) / np.abs(y).max()
    top = amp(ceiling); knee = top / 2; a = np.abs(y)                               # the level stays, only the tallest spikes are rounded off
    if a.max() > knee: y = np.where(a > knee, np.sign(y) * (knee + (top - knee) * np.tanh((a - knee) / (top - knee))), y)
    save(y, name)
    print('%-11s %5.2f s  rms %6.1f dB  peak %5.1f dB  %s' % (name, len(y) / SR, db(rms(y)), db(np.abs(y).max()), seam_report(y) if loop else ''))
# Loops: source, filters, crossfade, level, tonal join, even out slow swells
for name, src, af, cross, target, tonal, even in [
    ('roar', G + 'roar-b.mp3', 'highpass=f=35,highshelf=f=300:g=12', .6, -18, False, False),
    ('engine', G + 'engine-c.mp3', 'highpass=f=35,highshelf=f=180:g=7', .6, -16, False, False),
    ('traction', G + 'traction-c.mp3', 'highpass=f=60,equalizer=f=1000:t=h:w=160:g=-7,lowpass=f=5000', .5, -25, True, False),
    ('drum', G + 'drum-b.mp3', 'highpass=f=70,lowpass=f=6000', .3, -24, False, False),
    ('kiln', G + 'kiln-b.mp3', 'highpass=f=45', .6, -26, True, False)]:
    x = load(src, af)
    if even: x = level_out(x)
    finish(name, seamless(x, cross, tonal), target=target, loop=True, ceiling=-4 if name == 'drum' else -1)
# Single sounds: source, filters, start, end, fade, peak
for name, src, af, start, end, fade, peak in [
    ('separation', G + 'separation-a.mp3', 'highpass=f=30', None, 1.5, .3, -2),
    ('fairing', G + 'fairing-b.mp3', 'highpass=f=60,lowpass=f=9000', None, 1.0, .3, -4),
    ('release', G + 'release-a.mp3', 'highpass=f=40', None, .95, .25, -2),
    ('gear', G + 'release-b.mp3', 'highpass=f=40,lowpass=f=7000', .165, None, .2, -4),
    ('touchdown', G + 'touchdown-a.mp3', 'highpass=f=30,lowpass=f=6000', .44, 1.7, .35, -4),
    ('received', G + 'received-e.mp3', 'highpass=f=200', None, .5, .2, -6),
    ('warning', G + 'warning-d.mp3', None, None, 1.1, .25, -9),
    ('select', G + 'select.mp3', None, None, None, .05, -1.5)]:
    finish(name, trim(load(src, af), start, end, fade, -14 if name == 'select' else -45), peak=peak)   # a click answers at once
# Attitude jets: two short pulses cut from one burst of gas
x = load(G + 'attitude-c.mp3', 'highpass=f=40,lowpass=f=8000'); x = trim(x, None, .45, .05)
def pulse(seconds, fade):
    p = x[:int(seconds * SR)].copy(); m = int(fade * SR); p[-m:] *= ramp(m, False) ** 2; return p
finish('attitude', np.concatenate([pulse(.14, .03), np.zeros((int(.09 * SR), 2)), pulse(.26, .08)]), peak=-9)
