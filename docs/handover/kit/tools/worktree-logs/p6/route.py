"""P6 E only. Run from work with PP_WORK=work, e.g.
  python -B logs/p6/route.py qa-m51.html qa-main51.html
Uses the local M1 copy for travel, load sampling, and headset configuration.
No page is edited. One browser, one tab at a time.
"""
from pathlib import Path
import argparse
import base64
import json
import os
import sys
import time
import psutil
os.environ['PP_WORK'] = 'work4'
sys.dont_write_bytecode = True
import trial

HERE = Path(__file__).resolve().parent
POINTS = ['leg0-50', 'leg0-155', 'leg0-295', 'stop', 'stop-back', 'stop-pad', 'leg2-172']
class Finished(Exception):
    pass

def study(filename, args):
    idle = trial.baseline()
    print(filename, 'before', idle, '% gpu,', psutil.cpu_percent(.25), '% cpu', flush=True)
    out = HERE / ('route-' + filename[3:-5] + ('-aligned' if args.aligned else '') + args.tag + '.json')
    targets=['ride','stop','tour']
    options = argparse.Namespace(page=filename, only=targets, trace=False,
                                 shots=None, arrival=False, out=out, secs=args.secs)
    code = (HERE/'route.js').read_text(encoding='utf8')
    code = code.replace('/*RECEIVERS*/', (HERE/'route-receivers.js').read_text(encoding='utf8'))
    # Retain the original path, clock and final second of M1 stepping.
    # The accelerated pass seeks between poses in one call to quiet().
    trial.pp.PROBE = '''()=>{
        const ride=J.ride
        J.ride=async t=>{T.quiet(Math.max(0,t-J.F.run-1));await ride(t)}
        return false
    }''' if args.aligned else '()=>false'
    def timed(p, js, params):
        key = p.evaluate('()=>phase')
        if key not in POINTS or args.only and key not in args.only:
            return dict(begin={},end={},skip=True)
        before = trial.baseline()
        with trial.Smi() as gpu:
            psutil.cpu_percent(None)
            run = p.evaluate(code, ['replay', key, args.pairs, args.aligned])
            run.update(pc=psutil.cpu_percent(None))
        run['gpu'] = gpu.value
        if args.aligned:
            picture=p.evaluate("""async()=>{
             const a=new Image()
             a.src=S.picture(0)
             await a.decode()
             const canvas=document.createElement('canvas')
             canvas.width=660;canvas.height=706
             const g=canvas.getContext('2d')
             g.imageSmoothingQuality='high'
             g.drawImage(a,0,0,660,706)
             return canvas.toDataURL('image/jpeg',.91).split(',')[1]
            }""")
            folder=HERE/'route-pose'
            folder.mkdir(exist_ok=True)
            (folder/(filename[3:-5]+'-'+key+args.tag+'.jpg')).write_bytes(base64.b64decode(picture))
        with trial.Smi() as gpu:
            psutil.cpu_percent(None)
            live = p.evaluate(code, ['live', key, args.secs, args.aligned])
            live.update(pc=psutil.cpu_percent(None))
        live['gpu'] = gpu.value
        print(time.strftime('%H:%M:%S'),key,'live',live['summary'],live['pc'],live['gpu'],flush=True)
        if args.aligned:
            print('axis offsets in degrees',run['begin']['errorDeg'],live['begin']['errorDeg'],
                  live['end']['errorDeg'],'casts',run['profile']['projected'],flush=True)
        run.update(live=live, gpuPre=before, pcLoad=live['pc'])
        return run
    def show(key, r):
        if not r.get('skip'):
            print(time.strftime('%H:%M:%S'), key, 'fixed',r['fixed'],'GL',r['end']['gl'],
                  'new programs',r['end']['programs']-r['begin']['programs'],flush=True)
        if key==(args.only or POINTS)[-1]:
            raise Finished()
    trial.pp.timed = timed
    trial.show = show
    with trial.sync_playwright() as pw:
        b,p,errors = trial.pp.launch(pw,size=(1600,850))
        try:
            p.on('console', lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
            p.set_default_timeout(400000)
            trial.run(p,options,errors,idle)
        except Finished:
            pass
        finally:
            b.close()
    data = json.loads(out.read_text(encoding='utf8'))
    assert not errors, errors[:3]
    for k in args.only or POINTS:
        assert data[k]['end']['gl']==0 and data[k]['begin']['gl']==0, k

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('pages',nargs='+',choices=['qa-main51.html','qa-m51.html'])
    ap.add_argument('--tag',default='')
    ap.add_argument('--only',nargs='+',choices=POINTS)
    ap.add_argument('--secs',type=float,default=6)
    ap.add_argument('--pairs',type=int,default=8)
    ap.add_argument('--aligned',action='store_true',help='centre the probe on the vehicle at every stop')
    args=ap.parse_args()
    for page in args.pages:
        study(page,args)
