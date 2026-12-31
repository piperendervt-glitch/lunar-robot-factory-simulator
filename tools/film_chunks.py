"""Frame-accurate Vlog checkpoints. One PNG at a time, one audio encode per take."""
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

RATE = 48000  # All supported frame rates divide the soundtrack sample rate.
TIMESCALE = ['-video_track_timescale', str(RATE), '-movie_timescale', str(RATE)]


def camera_check(path, settings, start, length, quality):
    """Bind checked pictures to their encoded bytes, take and camera settings."""
    digest = hashlib.sha256()
    with path.open('rb') as src:
        for block in iter(lambda: src.read(1024 * 1024), b''):
            digest.update(block)
    return dict(settings=settings, start=start, count=length, sha256=digest.hexdigest(),
                quality={k: quality[k] for k in ('level', 'filmTone', 'aa', 'size')})


def checked_prefix(folder, settings, end):
    """Require an unbroken set of checked chunks before the current run."""
    step = settings.get('chunk', 0) * settings['fps']
    if step <= 0 or not 0 < end <= settings['count'] or end != settings['count'] and end % step:
        raise ValueError('Invalid camera checkpoint boundary.')
    quality = None
    for start in range(0, end, step):
        path = chunk_path(folder, start)
        marker = path.with_suffix('.checked.json')
        if not marker.is_file() or not path.is_file():
            raise ValueError(f'Missing camera verification for {path.name}.')
        saved = json.loads(marker.read_text(encoding='utf8'))
        if quality is None:
            quality = saved['quality']
        if saved != camera_check(path, settings, start, min(step, end-start), quality):
            raise ValueError(f'Camera verification does not match {path.name}.')
    return quality


def verify(opt, path, count, audio=False, decode=True):
    """Check every presentation time, including both sides of each join."""
    fields = 'stream=index,codec_name,codec_type,width,height,nb_read_frames,start_pts,time_base,duration_ts,sample_rate'
    cmd = [opt.ffprobe, '-v', 'error', '-show_entries', fields + ':packet=stream_index,pts,dts,duration', '-of', 'json']
    if decode:
        cmd.append('-count_frames')
    probe = subprocess.run([*cmd, str(path)], capture_output=True, check=True)
    if probe.stderr:
        raise RuntimeError(f'Cannot decode {path.name}: {probe.stderr[:500]!r}')
    data = json.loads(probe.stdout)
    streams = data['streams']
    tick = RATE // opt.fps

    def timing(s):
        return s.get('time_base') == f'1/{RATE}' and s.get('start_pts') == 0 and s.get('duration_ts') == count * tick

    video = next((s for s in streams if s['codec_type'] == 'video'), {})
    if (video.get('codec_name') != 'h264' or not timing(video) or
            f"{video['width']}x{video['height']}" != opt.size or
            (decode and int(video.get('nb_read_frames', 0)) != count)):
        raise RuntimeError(f'Unexpected video track in {path.name}')
    packets = [p for p in data['packets'] if p['stream_index'] == video['index']]
    if len(packets) != count or any(p.get('pts') != i * tick or p.get('dts') != i * tick or
                                    p.get('duration') != tick for i, p in enumerate(packets)):
        raise RuntimeError(f'Unexpected frame times in {path.name}')
    if len(streams) != 1 + int(audio):
        raise RuntimeError(f'Unexpected extra or missing tracks in {path.name}')
    if audio:
        sound = next((s for s in streams if s['codec_type'] == 'audio'), {})
        if sound.get('codec_name') != 'aac' or not timing(sound) or int(sound['sample_rate']) != RATE:
            raise RuntimeError(f'Unexpected soundtrack length or clock in {path.name}')


class Chunks:
    """Only an entire decoded and verified file can become a checkpoint."""

    def __init__(self, opt, folder, count, video_options, settings=None):
        self.opt, self.folder, self.count = opt, folder, count
        self.settings = settings
        self.step = opt.chunk * opt.fps
        self.video_options = video_options
        self.next = 0
        self.encoder = None
        for start in range(0, count, self.step):
            path = chunk_path(folder, start)
            if not path.exists():
                continue
            if self.next != start:
                raise ValueError(f'Gap before {path.name}. Choose another output name.')
            length = min(self.step, count - start)
            verify(opt, path, length)
            self.next += length

    def __enter__(self):
        self.stage = TemporaryDirectory(dir=self.folder, prefix='writing-')
        self.pending = Path(self.stage.name) / 'video.mp4'
        return self

    def __exit__(self, *exc):
        if self.encoder is not None:
            self.encoder.kill()
            self.encoder.wait()
            try:
                self.encoder.stdin.close()
            except OSError:  # Closed pipe after interruption (EINVAL on Windows).
                pass
        self.stage.cleanup()

    def add(self, index, png, quality=None):
        if index != self.next or index >= self.count:
            raise ValueError(f'Expected frame {self.next}, got {index}')
        if self.settings is not None:
            if not quality or quality.get('size') != list(map(int, self.opt.size.split('x'))):
                raise ValueError(f'Missing camera check at frame {index}')
            if self.encoder is None:
                self.quality = quality
            if quality != self.quality:
                raise ValueError(f'Camera settings changed at frame {index}')
        if self.encoder is None:
            self.target = chunk_path(self.folder, index)
            # A final chunk of one or two frames cannot have the same
            # decode delay as a full GOP. Avoid B-frames so no decoder
            # inserts repeats at that boundary when remuxing the take.
            cmd = [self.opt.ffmpeg, '-nostdin', '-n', '-v', 'error', '-f', 'image2pipe',
                   '-framerate', str(self.opt.fps), '-vcodec', 'png', '-i', 'pipe:0', '-an',
                   *self.video_options, '-bf', '0', *TIMESCALE, str(self.pending)]
            self.encoder = subprocess.Popen(cmd, stdin=subprocess.PIPE)
            self.start = index
        self.encoder.stdin.write(png)
        self.next += 1
        if self.next % self.step == 0 or self.next == self.count:
            self.encoder.stdin.close()
            if self.encoder.wait() != 0:
                raise RuntimeError('Cannot encode ' + self.target.name)
            self.encoder = None
            verify(self.opt, self.pending, self.next - self.start)
            if self.target.exists():
                raise FileExistsError(self.target)
            if self.settings is not None:
                # Publish the check first. An interruption can leave a marker
                # without a movie, but never a reusable movie without its check.
                check = camera_check(self.pending, self.settings, self.start, self.next-self.start, self.quality)
                tmp = self.pending.with_suffix('.checked.json')
                tmp.write_text(json.dumps(check), encoding='utf8')
                tmp.replace(self.target.with_suffix('.checked.json'))
            self.pending.rename(self.target)
            print(f'Checkpoint {self.next}/{self.count}  {self.target.name}', flush=True)


def chunk_path(folder, start):
    return folder / f'chunk-{start:08d}.mp4'


def join(opt, folder, count, tracks):
    # All joins are at integer seconds. Only the final chunk may be
    # shorter. Encode the uninterrupted 48 kHz track once to avoid
    # adding AAC priming or padding at the boundaries.
    with TemporaryDirectory(dir=folder, prefix='joining-') as stage:
        stage = Path(stage)
        video = stage / 'film.mp4'
        manifest = stage / 'take.ffconcat'
        paths = [chunk_path(folder, i) for i in range(0, count, opt.chunk * opt.fps)]
        manifest.write_text('ffconcat version 1.0\n' + ''.join(f"file '../{p.name}'\n" for p in paths), encoding='ascii')
        cmd = [opt.ffmpeg, '-nostdin', '-n', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(manifest)]
        if tracks:
            if len(tracks) != 1 or tracks[0] != folder / 'game.f32' or tracks[0].stat().st_size != count * RATE // opt.fps * 4:
                raise ValueError('Expected one continuous effects track')
            cmd += ['-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', str(tracks[0])]
        cmd += ['-map', '0:v:0', '-c:v', 'copy', *TIMESCALE]
        if tracks:
            cmd += ['-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k']
        cmd += ['-movflags', '+faststart', str(video)]
        subprocess.run(cmd, check=True)
        verify(opt, video, count, audio=bool(tracks), decode=False)
        video.replace(opt.out)
