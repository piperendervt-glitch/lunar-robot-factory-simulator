"""Mix post-recorded dialogue with the verified effects stem. No microphone input."""
import json
from pathlib import Path
import subprocess
import tempfile
import math
from types import SimpleNamespace
import numpy as np
from film_chunks import verify

RATE = 48000


def video(path):
    result = subprocess.check_output([
        'ffprobe', '-v','error','-select_streams','v:0','-show_entries',
        'stream=width,height,nb_frames,avg_frame_rate,duration,has_b_frames,codec_name,time_base',
        '-of','json',str(path)])
    return json.loads(result)['streams'][0]


def speech(path, role):
    data = subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(path),
                                    '-map','0:a:0','-ac','1','-ar',str(RATE),'-f','f32le','-'])
    x = np.frombuffer(data,dtype='<f4')
    if x.size < RATE*.12 or not np.all(np.isfinite(x)):
        raise ValueError(f'Broken voice take: {path.name}')
    # Remove leading/trailing codec padding, but keep pauses within a line.
    hop = RATE//50
    power = np.mean(np.square(np.pad(x,(0,(-x.size)%hop)).reshape(-1,hop)),axis=1)
    live = np.flatnonzero(power > max(1e-6,float(power.max())*.001))
    if not live.size:
        raise ValueError(f'Silent voice take: {path.name}')
    x = x[max(0,live[0]-3)*hop:(live[-1]+7)*hop].copy()
    target = -19 if role=='player' else -20
    gain = min(10**(target/20)/math.sqrt(float(power[live].mean())),.83/np.abs(x).max())
    x *= gain
    fade = np.linspace(0,1,240)
    x[:240] *= fade
    x[-240:] *= fade[::-1]
    return x


def edit(lines, folder, samples):
    # Preserve the voices' natural pace. A longer take may use an adjacent
    # pause, never the next exchange or a cut into another room.
    result = []
    pos = 0
    while pos < len(lines):
        first = lines[pos]
        end = pos+1
        while end<len(lines) and lines[end]['group']==first['group']:
            end += 1
        block = lines[pos:end]
        limit = min([samples]+[round(l['until']*RATE) for l in block])
        if end < len(lines):
            limit = min(limit,round((lines[end]['at']-.25)*RATE))
        sounds = [speech(folder/'voices'/(l['id']+'.mp3'),l['role']) for l in block]
        gap = round(.18*RATE)
        latest = limit - sum(map(len,sounds)) - gap*(len(block)-1)
        if latest < round(first['at']*RATE):
            raise ValueError('Dialogue is too long for '+first['group']+
                             '. Shorten this exchange in script.json. Nothing was cut.')
        cursor = round(first['at']*RATE)
        for line,x in zip(block,sounds):
            # Keep a short reply close to its question, even if TTS spoke
            # faster than the initial estimate. Preserve explicit long pauses.
            want = round(line['at']*RATE)
            if line is not first and want-cursor < 2*RATE:
                want = min(want,cursor+round(.52*RATE))
            start = min(max(cursor,want),latest)
            result.append((line,start,x))
            cursor = start+len(x)+gap
            latest += len(x)+gap
        pos = end
    return result


def blocks(effects, clips, size=RATE*4):
    # Recompute both ramps at chunk boundaries. No clicks and no drift.
    for start in range(0,len(effects),size):
        raw = effects[start:start+size]
        stop = start+len(raw)
        level = np.ones(len(raw),np.float32)
        talk = np.zeros_like(level)
        for _,at,x in clips:
            end = at+len(x)
            a,b = max(start,at-7200),min(stop,end+18240)
            if b<=a:
                continue
            envelope = np.interp(np.arange(a,b),[at-7200,at,end,end+18240],[1,.36,.36,1])
            sl = slice(a-start,b-start)
            level[sl] = np.minimum(level[sl],envelope)
            p,q = max(start,at),min(stop,end)
            if q>p:
                talk[p-start:q-start] += x[p-at:q-at]
        audio = raw*level + talk
        if not np.isfinite(audio).all():
            raise ValueError('Non-finite audio in the effects stem')
        yield audio.astype('<f4',copy=False)


def mix(folder, config, lines):
    samples = config['count']*RATE//config['fps']
    stem = folder/'clean.frames'/'game.f32'
    if stem.stat().st_size != samples*4:
        raise ValueError('Effects stem has the wrong length')
    clips = edit(lines,folder,samples)
    movie, out = folder/'clean.mp4', folder/'vlog.mp4'
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        dest = Path(tmp)/'vlog.mp4'
        cmd = ['ffmpeg','-nostdin','-v','error','-i',str(movie),'-f','f32le','-ar',str(RATE),
               '-ac','1','-i','pipe:0','-map','0:v:0','-map','1:a:0','-c:v','copy',
               '-af','alimiter=limit=0.89:level=0:latency=1','-c:a','aac','-b:a','192k',
               '-video_track_timescale',str(RATE),'-movie_timescale',str(RATE),
               '-movflags','+faststart',str(dest)]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            effects = np.memmap(stem,mode='r',dtype='<f4')
            try:
                for audio in blocks(effects,clips):
                    proc.stdin.write(audio.tobytes())
            finally:
                del effects
            proc.stdin.close()
            if proc.wait():
                raise RuntimeError('Movie mux failed')
        if video(movie)!=video(dest):
            raise ValueError('Picture stream mismatch')
        verify(SimpleNamespace(ffprobe='ffprobe', fps=config['fps'], size=config['size']),
               dest,config['count'],audio=True,decode=False)
        timing = [dict(line,actual=round(at/RATE,4),end=round((at+len(x))/RATE,4)) for line,at,x in clips]
        report = Path(tmp)/'timing.json'
        report.write_text(json.dumps(timing,ensure_ascii=False,indent=2),'utf8')
        dest.replace(out)
        report.replace(folder/'timing.json')
    print(out)
