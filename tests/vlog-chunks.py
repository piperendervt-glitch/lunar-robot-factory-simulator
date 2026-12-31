"""CPU test of chunk interruption, resume, frame order and audio at both joins."""
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import film
import film_chunks as chunks


def media(opt, *args):
    return subprocess.check_output([opt.ffmpeg, '-v', 'error', *args, 'pipe:1'])


def run(folder, opt, tail):
    opt.size = '64x36'
    options = film.video_options(opt)
    assert options[:4] == ['-c:v', 'libx264', '-crf', '12']
    rate, step = film.RATE, opt.chunk * opt.fps
    count = 2 * step + tail
    cfg = dict(count=count, chunk=opt.chunk, fps=opt.fps, size=opt.size, grid=2)
    quality = dict(size=[64,36], level='photoreal', filmTone=True, aa='grid')
    png = [media(opt, '-f', 'lavfi', '-i', f'color={color}:s={opt.size}', '-frames:v', '1',
                 '-f', 'image2pipe', '-c:v', 'png') for color in ('black', 'white')]
    keep = folder / '00000000.png'
    keep.write_bytes(b'still image must be untouched')
    try:
        with chunks.Chunks(opt, folder, count, options, cfg) as sink:
            for i in range(step + 3):
                sink.add(i, png[i % 2], quality)
            raise KeyboardInterrupt
    except KeyboardInterrupt:
        pass
    assert list(folder.glob('*.mp4')) == [chunks.chunk_path(folder, 0)]
    assert chunks.checked_prefix(folder, cfg, step) == quality
    assert len(list(folder.glob('*.checked.json'))) == 1
    with chunks.Chunks(opt, folder, count, options, cfg) as sink:
        assert sink.next == step
        for i in range(sink.next, count):
            sink.add(i, png[i % 2], quality)
    assert chunks.checked_prefix(folder, cfg, count) == quality
    assert chunks.Chunks(opt, folder, count, options).next == count
    assert keep.read_bytes() == b'still image must be untouched'
    audio = np.zeros(count * rate // opt.fps, '<f4')
    hits = [opt.chunk * rate, 2 * opt.chunk * rate]
    audio[hits] = .8
    track = folder / 'game.f32'
    track.write_bytes(audio.tobytes())
    chunks.join(opt, folder, count, [track])
    video = np.frombuffer(media(opt, '-i', str(opt.out), '-map', '0:v', '-f', 'rawvideo', '-pix_fmt', 'gray'), np.uint8)
    assert np.array_equal(video.reshape(-1, 36, 64)[:, 0, 0] > 128, np.arange(count) % 2)
    sound = np.frombuffer(media(opt, '-i', str(opt.out), '-map', '0:a', '-f', 'f32le'), '<f4')
    for hit in hits:
        assert np.argmax(np.abs(sound[hit-1024:hit+1024])) == 1024
    chunks.join(opt, folder, count, [])
    chunks.verify(opt, opt.out, count)
    # Completed pictures can be reused without running a browser. A
    # missing game track, even with a complete replay, requires a rerun.
    opt.built = opt.verify = True
    cached = dict(frames=100, inputFrames=100)
    film.write(folder / 'replay.json', cached)
    settings = dict(count=count, game=True)
    with patch.object(film, 'sync_playwright', side_effect=RuntimeError('need to replay')) as browser:
        assert film.capture(opt, settings, folder, {}) == cached
        browser.assert_not_called()
        track.write_bytes(b'')
        try:
            film.capture(opt, settings, folder, {})
            raise AssertionError('Accepted an incomplete track')
        except RuntimeError as e:
            assert str(e) == 'need to replay'
        browser.assert_called_once()
    print(f'PASS {opt.fps} fps, {opt.chunk} s chunks, resume, video order, audio sync and silent export')


(film.ROOT / 'logs').mkdir(exist_ok=True)
for fps, step, tail in [(24, 1, 1), (30, 10, 5), (60, 1, 2)]:
    with TemporaryDirectory(dir=film.ROOT / 'logs', prefix='vlog test ') as tmp:
        folder = Path(tmp)
        sys.argv = ['film.py', tmp, str(folder / 'clean.mp4'), '--vlog', '--fps', str(fps), '--chunk', str(step)]
        run(folder, film.arguments(), tail)
