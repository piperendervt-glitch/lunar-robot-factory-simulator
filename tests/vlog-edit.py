"""Local end-to-end mix with non-speech impulses; never uses an account or microphone."""
from pathlib import Path
import json
import sys
import tempfile
import subprocess
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from vlog_story import scan, script
from vlog_mix import RATE, edit, blocks, mix
from vlog_review import review
from vlog import choose, validate, verified
from film_chunks import camera_check, chunk_path


def fails(call):
    try:
        call()
    except ValueError:
        return
    raise AssertionError('Expected a rejection')


def make(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False),'utf8')


def moviehash(path):
    return subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(path),
            '-map','0:v:0','-c:v','copy','-f','hash','-hash','sha256','-'])


with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    folder=root/'20261201-123400'
    folder.mkdir()
    log=folder/'moves.jsonl'
    head={'v':1,'visit':'tour','vlog':True,'voice':None}
    pose=[0,0,0,0,0,0,1]
    def f(t):
        return ['f',500+t*1000,.01,pose,0,0,[]]
    events=[head,f(0),['e',650,'trial',{'type':'say','id':'tour-domes'}],f(30),
            ['e',750,'room','dome'], f(64),['e',810,'door-out','dome'],f(89),
            ['e',812,'room','home'],f(100),['e',820,'door-out','home'],f(101),f(170),['e',830,'end',None]]
    def write(items):
        log.write_text(''.join(json.dumps(i)+'\n' for i in items),'utf8')
    write(events)
    assert choose(None,root)==folder
    take=scan(log)
    assert take['seconds']==170 and take['events'][0][0]==30
    full=script(take,0,170)
    groups={s['group'] for s in full['lines']}
    assert groups=={'opening','tour-domes','dome','closing'},groups
    assert not any(l['group']=='opening' for l in script(take,11,145)['lines'])
    write(events[:-1])
    fails(lambda:scan(log))
    write([head,['a',0,99],*events[1:]])
    fails(lambda:scan(log))
    write([{**head,'vlog':False},*events[1:]])
    fails(lambda:scan(log))
    write(events)
    out=root/'post'
    parts=out/'clean.frames'
    parts.mkdir(parents=True)
    (out/'voices').mkdir()
    length=7
    cfg=dict(count=length*30,fps=30,grid=2,start=0,record=take['digest'],size='320x180',vlog=True,
             position=0,rotation=0,game=True,hud=False,helmet=False,fog=False)
    make(parts/'settings.json',cfg)
    r=dict(eventMismatch=None,frames=take['frames'],off=0,torn=0,sound={'effectsOnly':True},
           quality=dict(level='photoreal',filmTone=True,aa='grid'),checked=length*30)
    make(parts/'replay.json',r)
    doc=script(take,0,length)
    validate(doc,take,cfg)
    fails(lambda:validate({**doc,'seconds':8},take,cfg))
    base=np.zeros(length*RATE,'<f4')
    base[50::100]=.025
    base.tofile(parts/'game.f32')
    # The input video's original soundtrack must never be muxed.
    subprocess.run(['ffmpeg','-nostdin','-v','error','-f','lavfi','-i','color=size=320x180:rate=30',
                    '-f','lavfi','-i','anullsrc=r=48000:cl=mono','-c:v','libx264','-bf','0','-t',str(length),
                    '-c:a','aac','-video_track_timescale','48000','-movie_timescale','48000',str(out/'clean.mp4')],check=True)
    assert verified(out,take)==cfg
    # The first two seconds predate a restart. Pre-roll checks cannot
    # compensate for a missing, stale or corrupt section.
    resumed = dict(cfg, chunk=2)
    make(parts/'settings.json',resumed)
    tail = dict(r, rendered=150, checked=167)
    make(parts/'replay.json',tail)
    fails(lambda:verified(out,take))
    make(parts/'replay.json',dict(tail,checked=211))
    fails(lambda:verified(out,take))
    first = chunk_path(parts,0)
    first.write_bytes(b'test section')
    marker = first.with_suffix('.checked.json')
    quality = dict(r['quality'],size=[320,180])
    make(marker,camera_check(first,resumed,0,60,quality))
    make(parts/'replay.json',tail)
    assert verified(out,take)==resumed
    make(parts/'replay.json',dict(tail,checked=149))
    fails(lambda:verified(out,take))
    make(parts/'replay.json',dict(tail,rendered=151))
    fails(lambda:verified(out,take))
    make(parts/'replay.json',tail)
    make(parts/'settings.json',dict(resumed,grid=3))
    fails(lambda:verified(out,take))
    make(parts/'settings.json',resumed)
    first.write_bytes(b'changed')
    fails(lambda:verified(out,take))
    make(parts/'settings.json',cfg)
    make(parts/'replay.json',{**r,'quality':{'level':'low'}})
    fails(lambda:verified(out,take))
    make(parts/'replay.json',{**r,'checked':0})
    fails(lambda:verified(out,take))
    make(parts/'replay.json',{**r,'sound':{}})
    fails(lambda:verified(out,take))
    noise=np.random.default_rng(3).normal(0,.07,int(.88*RATE)).astype('<f4')
    lines=doc['lines']
    assert len(lines)==2
    review(out,[{**lines[0],'text':'</button><script>oops()</script>'},lines[1]])
    preview=(out/'review.html').read_text('utf8')
    assert 'src="clean.mp4"' in preview and '&lt;script&gt;' in preview and '<script>oops' not in preview
    for i,line in enumerate(lines):
        subprocess.run(['ffmpeg','-nostdin','-v','error','-f','f32le','-ar','48000','-ac','1','-i','pipe:0',
                       '-c:a','libmp3lame',str(out/'voices'/(line['id']+'.mp3'))],input=noise.tobytes(),check=True)
    clips=edit(lines,out,len(base))
    assert clips[0][1]+len(clips[0][2])<clips[1][1] and clips[1][1]+len(clips[1][2])<=len(base)
    fails(lambda:edit([{**l,'until':1} for l in lines],out,len(base)))
    a=np.concatenate(list(blocks(base,clips)))
    b=np.concatenate(list(blocks(base,clips,10007)))
    assert np.array_equal(a,b) and abs(a).max()<=1
    mix(out,cfg,lines)
    assert moviehash(out/'vlog.mp4')==moviehash(out/'clean.mp4')
    decoded=np.frombuffer(subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(out/'vlog.mp4'),
              '-map','0:a:0','-f','f32le','-']),dtype='<f4')
    for _,pos,x in clips:
        assert np.abs(decoded[pos:pos+len(x)]).mean()>.015
    assert np.abs(decoded[:RATE//2]).mean()<.01
    actual=json.loads((out/'timing.json').read_text('utf8'))
    assert len(actual)==2
    review(out,actual,True)
    assert 'src="vlog.mp4"' in (out/'final.html').read_text('utf8')
    print('PASS Vlog recording selection, event clock, conversation, mix, decoded timing and identical H264')
