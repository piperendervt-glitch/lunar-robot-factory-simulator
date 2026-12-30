"""Master S04 seat-transmitted landing sound from the project's ElevenLabs takes.

Run in the project root with Python, numpy and ffmpeg on PATH.
  python tools/audiogen/trial/shuttle_touchdown.py logs/arrival-v2/takes
  python tools/audiogen/trial/shuttle_touchdown.py --take path/to/dedicated.mp3

The second form exports a preview beside the take, never over the game's clip.
Use --install with --take only after auditioning the preview.
"""
import argparse
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile
import numpy as np

SR = 44100
OUT = Path("src/audio/trial/shuttle-touchdown.ogg")


def samples(t):
    return round(t * SR)


def load(path, filters="anull"):
    if not path.is_file():
        raise FileNotFoundError(path.name)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(path),
                          "-af", filters, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         stdout=subprocess.PIPE, check=True).stdout
    x = np.frombuffer(raw, dtype="<f4").reshape(-1, 2).astype(float)
    if not x.size or not np.isfinite(x).all() or np.max(np.abs(x)) < 1e-6:
        raise ValueError("Missing or invalid signal")
    return x


def fade(x, attack, release):
    x = x.copy()
    for seconds, side in ((attack, x), (release, x[::-1])):
        n = min(samples(seconds), len(x) // 2)
        side[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    return x


def peak(x):
    return np.max(np.abs(x))


def rms(x):
    return np.sqrt(np.mean(x * x))


def gain(db):
    return 10 ** (db / 20)


def mix(folder):
    # All three cuts are from previously generated effects, never the
    # finished cargo lander effect. Remove the second impact at 0.8 s.
    contact = load(folder / "touchdown-c.mp3", "highpass=f=42,lowpass=f=420,lowpass=f=560")
    bearing = load(folder / "touchdown-b.mp3", "highpass=f=85,lowpass=f=750,lowpass=f=950")
    clasp = load(folder / "gear-d.mp3", "highpass=f=170,lowpass=f=1450,lowpass=f=1600")
    result = np.zeros((samples(.98), 2))

    def add(source, a, b, at, level, attack, release, balance):
        if samples(b) > len(source):
            raise ValueError("Take is shorter than the selected cut")
        x = fade(source[samples(a):samples(b)], attack, release)
        if peak(x) < 1e-6:
            raise ValueError("Empty cut")
        i = samples(at)
        result[i:i + len(x)] += x * (gain(level) / peak(x)) * np.array(balance)

    # The paired footfalls travel through opposite seat rails. Keep both
    # original channel polarities, with a quieter arrival 23 ms later.
    add(contact, .012, .48, 0, 0, .002, .16, (1, .62))
    add(contact, .012, .43, .023, -4, .003, .14, (.55, 1))
    add(bearing, .14, 1.08, .029, -13, .10, .36, (1, 1))
    # The 0.64 s transient in gear-d meets the end of the 0.60 s stroke.
    add(clasp, .610, .79, .570, -16, .005, .09, (.82, 1))
    return result


def dedicated(path):
    x = load(path, "highpass=f=42,lowpass=f=1250,lowpass=f=1600")
    onset = np.flatnonzero(np.max(np.abs(x), axis=1) > peak(x) * gain(-32))[0]
    start = max(0, onset - samples(.008))
    return fade(x[start:start + samples(1.2)], .003, .16)


def master(x, out):
    # Leave room for the announcement, the cabin loop and the in-game
    # gain of 1.1. Check the decoded Vorbis, including codec overshoot.
    x *= min(gain(-30) / rms(x), gain(-11) / peak(x))
    out.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=out.parent, suffix=".ogg", delete=False) as temp:
        scratch = Path(temp.name)
    try:
        for _ in range(3):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR),
                            "-ac", "2", "-i", "-", "-c:a", "libvorbis", "-q:a", "5", str(scratch)],
                           input=x.astype("<f4").tobytes(), check=True)
            y = load(scratch)
            if peak(y) <= gain(-10) and rms(y) <= gain(-29):
                scratch.replace(out)
                print(f"{out.name}: {len(y)/SR:.3f} s, RMS {20*np.log10(rms(y)):.1f} dBFS, "
                      f"peak {20*np.log10(peak(y)):.1f} dBFS")
                return
            x *= min(gain(-30) / rms(y), gain(-11) / peak(y))
        raise ValueError("Decoded signal exceeds ceiling")
    finally:
        scratch.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, nargs="?")
    parser.add_argument("--take", type=Path)
    parser.add_argument("--install", action="store_true")
    args = parser.parse_args()
    if bool(args.take) == bool(args.folder) or (args.install and not args.take):
        parser.error("Choose a folder of alternate takes or --take FILE [--install]")
    if args.take:
        master(dedicated(args.take), OUT if args.install else args.take.with_suffix(".preview.ogg"))
    else:
        master(mix(args.folder), OUT)
