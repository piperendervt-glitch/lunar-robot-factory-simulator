"""Offline replay. Python 3, Playwright, Chrome, NumPy, Node, ffmpeg.
python tools/film.py recordings/DATE-TIME visit.mp4 --size 1920x1080 --fps 30 --start 8 --end 38
python tools/film.py recordings/DATE-TIME clean.mp4 --vlog --grid 2 --verify --chunk 10
"""
import argparse
import base64
from contextlib import nullcontext
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
import wave

import numpy as np
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / 'play' / 'film.html'
RATE = 48000


def arguments():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('recording', type=Path)
    ap.add_argument('out', type=Path)
    ap.add_argument('--size', choices=['1920x1080', '3840x2160'], default='1920x1080')
    ap.add_argument('--fps', type=int, choices=[24, 30, 60], default=30)
    ap.add_argument('--start', type=float, default=0, help='seconds from first tracked picture')
    ap.add_argument('--end', type=float, help='seconds from first tracked picture, exclusive')
    ap.add_argument('--fov', type=float, default=96, help='horizontal degrees, 40 to 125')
    ap.add_argument('--grid', type=int, default=1, help='sub-pixel samples per axis, 1 to 16')
    ap.add_argument('--position-ms', type=float, default=24)
    ap.add_argument('--rotation-ms', type=float, default=35)
    ap.add_argument('--raw', action='store_true', help='no head smoothing')
    ap.add_argument('--vlog', action='store_true',
                    help='tracked camera without HUD, fog, microphone, announcements or music. Keep ambient and mechanical effects.')
    ap.add_argument('--no-hud', action='store_true')
    ap.add_argument('--no-fog', action='store_true')
    ap.add_argument('--helmet', action='store_true', help='show the inside rim of the helmet')
    ap.add_argument('--no-game', action='store_true', help='omit game audio')
    ap.add_argument('--ffmpeg', default='ffmpeg', help='path to ffmpeg if not on PATH')
    ap.add_argument('--ffprobe', help='path to ffprobe for Vlog checkpoints')
    ap.add_argument('--chunk', type=int, metavar='SECONDS',
                    help='stream frames to resumable libx264 sections in Vlog mode')
    ap.add_argument('--codec', choices=['libx264', 'h264_nvenc', 'mpeg4'])
    ap.add_argument('--stills', action='store_true', help='also capture QA test-shot marks')
    ap.add_argument('--verify', action='store_true', help='replay to the very end and check all events')
    ap.add_argument('--built', action='store_true', help='reuse play/film.html built with node build.mjs --film')
    args = ap.parse_args()
    if not 40 <= args.fov <= 125 or not 1 <= args.grid <= 16:
        ap.error('invalid fov or grid')
    if not all(0 <= v <= 250 for v in (args.position_ms, args.rotation_ms)):
        ap.error('smoothing must be 0 to 250 milliseconds')
    if args.out.suffix.lower() != '.mp4':
        ap.error('output must be an mp4 file')
    exe = shutil.which(args.ffmpeg)
    if not exe:
        ap.error('ffmpeg was not found. Set PATH or use --ffmpeg with the path to the executable.')
    args.ffmpeg = exe
    if args.chunk is not None:
        if args.chunk < 1 or args.codec not in (None, 'libx264'):
            ap.error('--chunk requires positive whole seconds and libx264')
        args.codec = 'libx264'
        probe = Path(exe).with_name('ffprobe' + Path(exe).suffix)
        args.ffprobe = shutil.which(args.ffprobe or (str(probe) if probe.exists() else 'ffprobe'))
        if not args.ffprobe:
            ap.error('ffprobe was not found. Use --ffprobe with the path to the executable.')
        if b'libx264' not in subprocess.check_output([exe, '-hide_banner', '-encoders']).split():
            ap.error('--chunk requires ffmpeg with the libx264 encoder')
    return args


def read_times(moves):
    digest = hashlib.sha256()
    first = last = None
    with moves.open('rb') as f:
        line = f.readline()
        head = json.loads(line)
        digest.update(line)
        for line in f:
            digest.update(line)
            if line.startswith(b'["f",'):
                try:
                    when = json.loads(line)[1]
                except (ValueError, IndexError):
                    continue  # A torn final line.
                if first is None:
                    first = when
                if last is not None and when < last:
                    raise ValueError('recorded clock went backwards')
                last = when
    if first is None:
        raise ValueError('no recorded pictures')
    return head, (last - first) / 1000, digest.hexdigest()


def microphone(src, dst, anchors, start, count):
    """Inverse of clockOf.at, which is piecewise linear between anchors.
    Outside the recorded range it extrapolates at exactly the sample rate.
    Read one second at a time, with silence outside the microphone file.
    """
    if not src.exists() or not anchors:
        print('No synchronized microphone track', flush=True)
        return False
    with wave.open(str(src)) as w, dst.open('wb') as out:
        if (w.getframerate(), w.getsampwidth(), w.getnchannels()) != (RATE, 3, 1):
            raise ValueError('expected the 48 kHz, 24-bit mono visit microphone')
        x, y = np.array(anchors, dtype=float).T
        n = w.getnframes()
        first = min(-1, -x[0] - 1)
        last = max(n, x[-1]) + 1
        y = np.r_[y[0] + (first - x[0]) / 48, y, y[-1] + (last - x[-1]) / 48]
        x = np.r_[first, x, last]
        if (np.diff(y) < 0).any():
            raise ValueError('invalid microphone anchors')
        for i in range(0, count, RATE):
            t = start * 1000 + np.arange(i, min(count, i + RATE)) / 48
            pos = np.interp(t, y, x)
            a, b = max(0, math.floor(pos[0])), min(n, math.floor(pos[-1]) + 2)
            if b <= a:
                out.write(bytes(4 * len(t)))
                continue
            w.setpos(a)
            p = np.frombuffer(w.readframes(b - a), np.uint8).reshape(-1, 3).astype(np.int32)
            v = ((p[:, 2] << 24) | (p[:, 1] << 16) | (p[:, 0] << 8)) / 2147483648.
            out.write(np.interp(pos, np.arange(a, b), v, left=0, right=0).astype('<f4').tobytes())
    return True


def write(path, obj):
    temp = path.with_suffix('.json.part')
    temp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding='utf8')
    temp.replace(path)


def video_options(opt):
    settings = {'libx264': ['-crf', '12', '-preset', 'veryfast'],
                'h264_nvenc': ['-rc', 'vbr', '-cq', '13', '-b:v', '0'],
                'mpeg4': ['-q:v', '2']}
    if opt.codec is None:
        listing = subprocess.check_output([opt.ffmpeg, '-hide_banner', '-encoders']).split()
        opt.codec = next((name for name in settings if name.encode() in listing), None)
        if not opt.codec:
            raise RuntimeError('ffmpeg must have libx264, h264_nvenc or mpeg4')
    return ['-c:v', opt.codec, *settings[opt.codec],
            '-vf', 'scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
            '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']


def encode(opt, folder, tracks):
    cmd = [opt.ffmpeg, '-nostdin', '-y', '-v', 'warning', '-framerate', str(opt.fps),
           '-i', str(folder / '%08d.png')]
    for track in tracks:
        cmd.extend(['-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', str(track)])
    if len(tracks) == 2:
        cmd.extend(['-filter_complex', '[1:a][2:a]amix=inputs=2:normalize=0,alimiter=level=0:latency=1[a]',
                    '-map', '0:v', '-map', '[a]'])
    if tracks:
        cmd.extend(['-c:a', 'aac', '-b:a', '192k'])
    cmd.extend([*video_options(opt), '-movflags', '+faststart', str(folder / 'film.mp4')])
    subprocess.run(cmd, check=True)
    (folder / 'film.mp4').replace(opt.out)


def capture(opt, settings, folder, head):
    moves = opt.recording / 'moves.jsonl'
    count = settings['count']
    chunks = None
    if opt.chunk:
        from film_chunks import Chunks
        chunks = Chunks(opt, folder, count, video_options(opt), settings if opt.verify else None)
        resume = chunks.next
    else:
        resume = 0
        while resume < count and (folder / f'{resume:08d}.png').exists():
            resume += 1
    previous = folder / 'replay.json'
    track = folder / 'game.f32'
    audio_bytes = count * RATE // opt.fps * 4 if settings['game'] else 0
    if resume == count and previous.exists() and (not audio_bytes or track.exists() and track.stat().st_size == audio_bytes):
        result = json.loads(previous.read_text(encoding='utf8'))
        if not opt.verify or result['frames'] == result['inputFrames']:
            return result
    if not opt.built:
        subprocess.run(['node', 'build.mjs', '--film'], cwd=ROOT, check=True)
    width, height = map(int, opt.size.split('x'))
    with chunks or nullcontext(), sync_playwright() as pw, (folder / 'game.f32.part').open('wb') as game:
        browser = pw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'),
                                     args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
        try:
            page = browser.new_page(locale='ja-JP' if head.get('ja') else 'en-US',
                                    viewport=dict(width=width, height=height), offline=True)
            page.set_default_timeout(360000)
            errors = []
            def report(e):
                errors.append(e.stack or str(e))
                print('Page error', errors[-1][:1200], flush=True)

            page.on('pageerror', report)
            page.on('console', lambda m: print(m.text[:1200], flush=True) if m.type == 'error' or
                    (m.type == 'warning' and 'Error:' in m.text) else None)
            last_shot = None
            def save_image(index, data, quality=None):
                nonlocal last_shot
                if errors:
                    raise RuntimeError(errors[:5])
                if isinstance(index, int) and 0 <= index < count:
                    name = f'{index:08d}.png'
                    if (index + 1) % 30 == 0 or index == resume:
                        print(f'{index+1}/{count}   {(time.monotonic()-began)/(index+1-resume):.3f} s/frame', flush=True)
                    if chunks:
                        png = base64.b64decode(data, validate=True)
                        chunks.add(index, png, quality)
                        if opt.stills:
                            last_shot = (index, png)
                        return
                elif isinstance(index, str) and re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]{0,60}', index):
                    name = index + '-film.png'
                else:
                    raise ValueError('invalid shot identifier')
                temp = folder / (name + '.part')
                if isinstance(data, int) and 0 <= data < count:
                    if chunks:
                        if not last_shot or last_shot[0] != data:
                            raise ValueError('Missing test shot')
                        temp.write_bytes(last_shot[1])
                    else:
                        temp.write_bytes((folder / f'{data:08d}.png').read_bytes())
                else:
                    temp.write_bytes(base64.b64decode(data, validate=True))
                temp.replace(folder / name)

            page.expose_function('saveImage', save_image)
            page.expose_function('saveSound', lambda data: game.write(base64.b64decode(data, validate=True)))
            script = 'window.fakeLayers=true;window.filmDay=' + json.dumps(head.get('utc')) + ';\n'
            if opt.vlog:
                # The offline renderer needs saved poses and no capture
                # devices, including for simulated breathing.
                script += "Object.defineProperty(navigator,'mediaDevices',{value:undefined});\n"
            script += (ROOT / 'tests/fake-headset.js').read_text(encoding='utf8')
            page.add_init_script(script + '\nfakeHeadset.manual=true;')
            page.goto(PAGE.as_uri() + ('#arrival' if head.get('visit') == 'arrival' else '#visit'))
            button = page.locator('[data-key="trial:vr"]')
            button.wait_for()
            page.add_script_tag(path=str(ROOT / 'tests/play-replay.js'))
            with moves.open(encoding='utf8') as source:
                while batch := source.readlines(2**21):
                    page.evaluate('s=>film.append(s)', ''.join(batch))
            flags = dict(settings, resume=resume, verify=opt.verify)
            info = page.evaluate('s=>film.start(s)', flags)
            write(folder / 'clock.json', info.pop('clock'))
            if opt.vlog and not info.get('cleanPlate'):
                raise RuntimeError('Rebuild film.html for --vlog before recording.')
            button.click()
            page.wait_for_function("""()=>lab.trial.entered && lab.trial.ready ||
                /開始できません|Could not enter/.test(document.querySelector('#trialPreparing')?.textContent)""")
            if not page.evaluate('()=>lab.trial.entered'):
                raise RuntimeError('Could not enter replay')
            print('entered', info, 'resume', resume, flush=True)
            began = time.monotonic()
            result = page.evaluate('s=>film.run(s)', flags)
            if errors:
                raise RuntimeError(errors[:5])
            result.update(inputFrames=info['frames'], torn=info['torn'])
            if game.tell() != audio_bytes or (chunks and chunks.next != count):
                raise RuntimeError('Incomplete replay output')
            game.close()
            (folder / 'game.f32.part').replace(folder / 'game.f32')
            write(previous, result)
            return result
        finally:
            browser.close()


def main():
    opt = arguments()
    head, duration, digest = read_times(opt.recording / 'moves.jsonl')
    # A motion-only recording stays motion-only even if the user omits
    # --vlog or an unrelated track later appears in its directory.
    if head.get('vlog') or opt.vlog:
        opt.vlog = opt.raw = opt.no_hud = opt.no_fog = True
        opt.helmet = False
    end = duration if opt.end is None else opt.end
    if not 0 <= opt.start < end:
        raise ValueError('expected 0 <= start < end')
    count = math.ceil((end - opt.start) * opt.fps - 1e-7)
    if count < 1 or opt.start + (count - 1) / opt.fps > duration + 1e-8:
        raise ValueError(f'last tracked picture is at {duration:.6f} s')
    settings = dict(record=digest, size=opt.size, fps=opt.fps, start=opt.start, count=count,
                    grid=opt.grid, fov=opt.fov, hud=not opt.no_hud, helmet=opt.helmet, fog=not opt.no_fog,
                    position=0 if opt.raw else opt.position_ms, rotation=0 if opt.raw else opt.rotation_ms,
                    game=not opt.no_game, stills=opt.stills)
    # A previous take may contain a HUD, guide or microphone track.
    # Never reuse those frames or its cached game mix on a clean take.
    if opt.vlog:
        settings['vlog'] = True
    if opt.chunk:
        if not opt.vlog:
            raise ValueError('--chunk requires --vlog or a motion-only Vlog recording')
        settings['chunk'] = opt.chunk
    folder = opt.out.with_suffix('.frames')
    folder.mkdir(exist_ok=True, parents=True)
    stamp = folder / 'settings.json'
    if stamp.exists():
        if json.loads(stamp.read_text(encoding='utf8')) != settings:
            raise ValueError('recording or camera changed. Choose another output name.')
    elif any(folder.iterdir()):
        raise ValueError('frame directory already in use. Choose another output name.')
    else:
        write(stamp, settings)
    result = capture(opt, settings, folder, head)
    print({k: v for k, v in result.items() if k != 'events'}, flush=True)
    if result['eventMismatch'] or result['off'] > .0001:
        raise RuntimeError('replay diverged, see ' + str(folder / 'replay.json'))
    if opt.vlog and not opt.no_game and not (result.get('sound') or {}).get('effectsOnly'):
        raise RuntimeError('No verified effects-only mix. Choose another output name and rebuild.')
    tracks = []
    if not opt.vlog:
        anchors = json.loads((folder / 'clock.json').read_text(encoding='utf8'))
        if microphone(opt.recording / 'voice.wav', folder / 'voice.f32', anchors, opt.start, count * RATE // opt.fps):
            tracks.append(folder / 'voice.f32')
    if not opt.no_game:
        tracks.append(folder / 'game.f32')
    if opt.chunk:
        from film_chunks import join
        join(opt, folder, count, tracks)
    else:
        encode(opt, folder, tracks)


if __name__ == '__main__':
    main()
