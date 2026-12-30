"""Master S04 cabin effects locally. No network, key access or in-game generation.
python -B tools/audiogen/trial/landing.py TAKES OUTPUT [--archive]
The archive option remasters alternate project takes. It uses a different input
layout and does not create an installation receipt.
"""
import argparse
from pathlib import Path
import subprocess
import numpy as np
from shuttle_touchdown import SR, samples, gain, peak, rms, load, fade


def loop(x):
    # Overlap two consecutive excerpts. The tail then precedes the first
    # sample exactly, including its slope. A second copy accommodates old
    # takes shorter than 8.4 s by first bridging their internal splice.
    n, k = samples(8), samples(.4)
    f = np.linspace(0, np.pi / 2, k)[:, None]
    if len(x) < n + k:
        if len(x) < n * .75:
            raise ValueError('Short rumble')
        x = np.concatenate([x[:-k], x[-k:]*np.cos(f) + x[:k]*np.sin(f), x[k:]])
    return np.concatenate([x[n:n+k]*np.cos(f) + x[:k]*np.sin(f), x[k:n]])


def cut(x, duration, attack, release):
    onset = np.flatnonzero(np.max(abs(x), axis=1) > peak(x)*gain(-24))[0]
    start = max(0, onset - samples(.008))
    n = samples(duration)
    clip = fade(x[start:start+n], attack, release)
    if len(clip) < samples(.32):
        raise ValueError('Short sound')
    return np.pad(clip, ((0, n-len(clip)), (0, 0)))


def slower(path, scale, filters):
    return load(path, f'aresample={SR},asetrate={round(SR*scale)},aresample={SR},'+filters)


def prepare(folder, archive):
    low = 'highpass=f=38,equalizer=f=115:t=q:w=0.9:g=4,lowpass=f=360,lowpass=f=700'
    thud = 'highpass=f=40,lowpass=f=1150,lowpass=f=1750'
    metal = 'highpass=f=110,lowpass=f=2400,lowpass=f=3300'
    if archive:
        body = slower(folder/'engine-b.mp3', .82, low)
        foot = slower(folder/'touchdown-c.mp3', .81, thud)
        # Exclude the unrelated second impact. Opposite feet load in succession.
        foot = cut(foot[samples(.014):samples(.925)], 1.3, .002, .20)
        lag = samples(.046)
        foot = foot*[1., .74] + np.pad(foot[:-lag], ((lag, 0), (0, 0)))*[.39, .63]
        strut = cut(slower(folder/'touchdown-b.mp3', .68, metal)[samples(.17):], 2.6, .09, .42)
        catch = load(folder/'gear-d.mp3', metal)
        tick = fade(catch[samples(.61):samples(.99)], .006, .12)
        s = samples(.49)
        strut[s:s+len(tick)] += tick * (.52*peak(strut)/peak(tick))
    else:
        body = load(folder/'shuttle-rumble.mp3', low)
        foot = cut(load(folder/'shuttle-touchdown.mp3', thud), 1.3, .002, .24)
        strut = cut(load(folder/'shuttle-strut.mp3', metal), 2.6, .018, .35)
    return loop(body), foot, strut


def encode(x, path, target, ceiling):
    if not np.isfinite(x).all() or rms(x) < 1e-6:
        raise ValueError('Invalid take')
    x *= min(gain(target)/rms(x), gain(ceiling-.5)/peak(x))
    for _ in range(3):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
                        '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libvorbis',
                        '-q:a', '6', str(path)], input=x.astype('<f4').tobytes(), check=True)
        y = load(path)
        if peak(y) <= gain(ceiling) and rms(y) <= gain(target+.5):
            print(f'{path.name}  {len(y)/SR:.3f}s  RMS {20*np.log10(rms(y)):.1f}  peak {20*np.log10(peak(y)):.1f} dBFS')
            return y
        x *= min(gain(target)/rms(y), gain(ceiling-.5)/peak(y))
    raise ValueError('Decoded clip exceeds ceiling')


def audition(body, foot, strut, path):
    # Include the actual encoded loop seam at t=2 s, contact at 5 s.
    t = np.arange(samples(8))/SR - 5
    env = .66 + .34*np.clip((t+5)/5, 0, 1)
    env *= np.exp(-np.maximum(t, 0)/.08)
    y = body[(np.arange(len(t))-samples(2)) % len(body)]*env[:, None]
    for x, at, level in [(foot, 5, 1.1), (strut, 5.08, 1.)]:
        s = samples(at)
        y[s:s+len(x)] += level*x
    y = fade(y, .2, .1)
    if peak(y) >= .99:
        raise ValueError('Combined effect clips')
    print(f'Combined peak {20*np.log10(peak(y)):.1f} dBFS')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
                    '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', str(path)],
                   input=y.astype('<f4').tobytes(), check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('takes', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('--archive', action='store_true')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    tracks = prepare(args.takes, args.archive)
    specs = [('rumble', -25, -10), ('touchdown', -23, -7), ('strut', -28, -11)]
    clips = [encode(x, args.out/f'shuttle-{id}.ogg', level, cap)
             for x, (id, level, cap) in zip(tracks, specs)]
    audition(*clips, args.out/'preview.wav')
