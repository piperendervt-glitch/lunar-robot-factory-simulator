"""M1 variant of ../trial.py. Each invocation opens one Chrome page.

python logs/m1/trial.py logs/m1/tour.json --page qa.html
python logs/m1/trial.py logs/m1/landing.json --arrival --page qa-main51.html
python logs/m1/trial.py logs/m1/sizing.json --arrival --only cabin bridge hall
python logs/m1/trial.py logs/m1/check.json --trace --shots logs/m1/vr [--arrival]

The timing run uses the normal game clock, GPU fences and unpaced XR
callbacks for each sample. QA stepping between samples locates each place.
The separate --trace or --shots run draws a frame every 0.2 simulated
seconds (0.1 in doorways). Its GL instrumentation is absent from timings.
"""
import argparse
import base64
import json
import math
from pathlib import Path
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
from entry_landing import pp, ROOT, FAKE, baseline, Smi

HERE = Path(__file__).resolve().parent
POSES = dict(road=(0, -.03), front=(.62, -.22), ahead=(.9, -.1),
             right=(-.6, -.19), neighbor=(1.54, -.19), lap=(1.2, -.9))
ROOMS = ['home', 'control', 'works', 'dome']
LENGTHS = """import {drives} from './src/trial-path.mjs'
import {rideDuration} from './src/future-ride.mjs'
import {flightTime} from './src/arrival-path.mjs'
import {settle} from './src/trial-arrival.mjs'
console.log(JSON.stringify({legs:[rideDuration(),...drives.map(d=>d.duration)],flightTime,settle}))"""

TIMING = """async([secs,probe,mode])=>{
 const S=fakeHeadset,wait=ms=>new Promise(r=>setTimeout(r,ms)),info=lab.trial.view.renderer.info
 const sorted=v=>[...v].sort((x,y)=>x-y),at=(v,p)=>+sorted(v)[Math.min(v.length-1,Math.floor(p*v.length))].toFixed(2)
 const turn=mode==='back'?Math.PI:mode==='left'?Math.PI/2:0,swing=mode==='still'?0:mode==='walk'?.12:1.4
 const motion=(t)=>mode==='still'?{yaw:turn,pitch:0,x:0,y:0,z:0}:
  {yaw:turn+swing*Math.sin(.5*t),pitch:.12*Math.sin(1.1*t),x:.03*Math.sin(t),y:.02*Math.sin(1.7*t),z:0}
 // Use the same swing phase on both pages. Hold the simulated time for
 // settling so even the brief pause on the pad can be measured by itself.
 const t0=performance.now()*.001+3.5
 S.pose=t=>motion(t-t0)
 const savedInputs=S.session.inputSources
 if(mode==='walk')S.hands()
 await wait(3500)
 const rows=[];let calls=0,tris=0,n=0
 const begin=J.status(),distance=T.walk.e.distance
 if(mode==='walk')S.session.inputSources[0].gamepad.axes[3]=-1
 S.log={push(a){rows.push(a);calls+=info.render.calls;tris+=info.render.triangles;n++;if(probe&&window.gpuProbe)gpuProbe.frame()}}
 if(probe&&window.gpuProbe)gpuProbe.start()
 T.follow(null)
 await wait(1000*secs)
 J.follow()
 S.log=null
 if(mode==='walk')S.session.inputSources=savedInputs
 let gpu=null;if(probe&&window.gpuProbe){gpuProbe.stop();gpu=await gpuProbe.result()}
 const end=J.status()
 if(rows.length<8)throw Error('Too few frames: '+rows.length)
 const gaps=rows.slice(1).map((a,i)=>a[0]-rows[i][0]),cpu=rows.map(a=>a[2])
 let best=null
 for(let i=0,j=0;i<gaps.length;i=j){let t=0;j=i;while(j<gaps.length&&t<1500)t+=gaps[j++];if(j-i<8)break
  const w=gaps.slice(i,j),p50=at(w,.5);if(!best||p50<best.p50)best={fps:+(1000*w.length/t).toFixed(1),p50,p95:at(w,.95),page:at(cpu.slice(i,j),.5)}}
 const budget=1000/72,f=T.trial.frame
 return {...best,all:{n,fps:+(1000*gaps.length/(rows.at(-1)[0]-rows[0][0])).toFixed(1),p50:at(gaps,.5),p95:at(gaps,.95),max:at(gaps,1),page:at(cpu,.5),over72:+(100*gaps.filter(x=>x>budget*1.02).length/gaps.length).toFixed(1)},
  calls:Math.round(calls/n),tris:Math.round(tris/n),eye:[S.layer.w,S.layer.h],stage:T.trial.stage,leg:f.leg,run:f.run&&+f.run.toFixed(1),car:f.car&&[+f.car.x.toFixed(0),+f.car.y.toFixed(0)],
  room:T.inside?.door.room||null,metres:T.walk.e.distance-distance,begin,end,...(gpu?{gpu}:{})}}"""


def show(key, r):
    passes = (r.get('gpu') or {}).get('passes', {})
    top = ', '.join(f"{k} {v[0]}" for k, v in list(passes.items())[:5])
    a = r['all']
    print(f"{key:16} n {a['n']} p50 {a['p50']:5} p95 {a['p95']:5} page {a['page']:5} "
          f"gpu {r['gpuBusy']}% pc {r['pcLoad']}% | {r['stage']} leg {r['leg']} run {r['run']} "
          f"room {r['room']} {r['end'].get('target')} | {top}", flush=True)


def run(p, opt, errors, idle):
    manual = bool(opt.trace or opt.shots)
    lengths = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', LENGTHS], cwd=ROOT))
    start = time.monotonic()
    p.add_init_script("window.fakeLayers=true;\n" + FAKE.read_text(encoding='utf8') +
                      "\nObject.assign(fakeHeadset,{width:2064,height:2208,rate:0})")
    p.goto((ROOT/'play'/opt.page).as_uri() + ('#arrival' if opt.arrival else '#visit'), wait_until='commit')
    pp.boost()
    button = p.locator('[data-key="trial:vr"]')
    button.wait_for()
    if manual:
        p.evaluate((HERE/'monitor.js').read_text(encoding='utf8'))
        if getattr(opt,'units',False):
            p.evaluate((HERE/'units.js').read_text(encoding='utf8'))
    p.evaluate("()=>lab.trial.follow({dt:0,due:()=>true})")
    button.click()
    p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
    assert p.evaluate('()=>!!lab.trial.trial.frame.arrival') == opt.arrival
    entry = p.evaluate((HERE/'journey.js').read_text(encoding='utf8'), manual)
    if manual:
        assert p.evaluate('()=>!!window.hooked'), 'geometry observer unavailable'
    device = p.evaluate("""()=>{const gl=S.gl
      return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
       rate:S.rate,eye:[S.layer.w,S.layer.h],browser:navigator.userAgent}
    }""")
    print('entry', entry, device, flush=True)
    rows = {'_meta':dict(page=opt.page, arrival=opt.arrival, lengths=lengths,
                         gpuBefore=idle, otherWork=idle>30, entry=entry, errors=errors, **device)}
    probe = False if manual else p.evaluate('(' + pp.PROBE + ')(T.view.renderer)')
    if opt.shots:
        opt.shots.mkdir(parents=True, exist_ok=True)

    def save():
        if manual:
            rows['_trace'] = p.evaluate("""()=>({counts,changes,hud:m1Hud,checkpoints:J.checkpoints,
                                                passes:J.passLog,end:J.status()})""")
        opt.out.write_text(json.dumps(rows, indent=1, ensure_ascii=False), encoding='utf8')

    def wanted(*groups):
        return not opt.only or any(key in opt.only for key in groups)

    def go(name, code):
        p.evaluate('n=>{window.phase=n}', name)
        p.evaluate('async()=>{' + code + '}')

    def place(key, mode='swing', secs=None, pose=None, eyes=(0,)):
        p.evaluate('n=>{window.phase=n}', key)
        if manual:
            angles = pose or (math.pi if mode == 'back' else 0, -.03)
            d = p.evaluate('a=>{J.pose(a);return J.status()}', angles)
            label = key+'-'+'LR'[eyes[0]] if eyes==(1,) or key.endswith(('-TL','-TR','-BL','-BR')) else key
            rows[label] = dict(angles=angles, **d)
            if opt.shots:
                for i in eyes:
                    png = p.evaluate('i=>S.picture(i)', i)
                    (opt.shots/(key+'-'+'LR'[i]+'.png')).write_bytes(base64.b64decode(png.split(',')[1]))
            elif getattr(opt,'units',False) and key in ('cabin-down','bridge','board0'):
                png = p.evaluate('()=>S.picture(0)')
                opt.out.with_suffix('.'+key+'-L.png').write_bytes(base64.b64decode(png.split(',')[1]))
            print(key, d['stage'], d['leg'], d['run'], d['room'], d.get('arrival'), d['programs'],
                  d['geometries'], d['counts'], flush=True)
        else:
            with Smi() as smi:
                r = pp.timed(p, TIMING, [secs or opt.secs, bool(probe), mode])
            r.update(gpuBefore=idle, otherWork=idle>30, gpuBusy=smi.value)
            rows[key] = r
            show(key, r)
            if any(r['begin'].get(k) != r['end'].get(k) for k in ('stage','room','leg','landed')):
                raise RuntimeError('Crossed a boundary while sampling '+key)
        save()

    def riders(leg):
        if not opt.shots:
            return
        for label, angles in POSES.items():
            place(f'leg{leg}-{label}', pose=angles, eyes=(0,1))
        for rider, person in enumerate(('driver','neighbor')):
            for corner in ['TL','TR','BL','BR']:
                for eye in (0,1):
                    angles = p.evaluate('a=>J.aim(...a)', [rider,eye,corner])
                    place(f'leg{leg}-{person}-{corner}', pose=angles, eyes=(eye,))

    def rooms(names):
        for room in names:
            go(room+'-enter', "await J.enter('"+room+"')")
            place(room)
            if opt.shots or opt.room_views:
                place(room+'-in', 'back')
                if not manual:
                    place(room+'-left', 'left')
            go(room+'-exit', 'await J.pass(T.inside.door,null)')

    def tour():
        if manual:
            go('lock-list', 'await J.run(.9)')
            if opt.shots:
                place('lock-list')
            go('lock', 'T.u.helmet.guide=null;await J.run(.7)')
        if wanted('lock'):
            place('lock')
        if not manual and wanted('exit'):
            go('open', "T.trial.skip('lock');await J.run(.6)")
            place('exit')
            place('exit-still','still')
        go('walk', 'await J.open()')
        if wanted('foot'):
            place('foot')
            if not manual:
                place('foot-still', 'still')
        if not manual and wanted('foot','foot-walk'):
            place('foot-walk','walk')
            if rows['foot-walk']['metres'] < .1:
                raise RuntimeError('Walk did not advance')
        if wanted('ride','stop','tour','alight'):
            for leg, duration in enumerate(lengths['legs']):
                if leg and not wanted('tour'):
                    break
                go(f'board{leg}', f'await J.board({leg})')
                if manual:
                    place(f'board{leg}')
                times = [50, 155, int(duration)-max(12,math.ceil(opt.secs+3))] if leg == 0 else [round(duration/2)]
                if leg or wanted('ride'):
                    for t in times:
                        key = f'leg{leg}-{t}'
                        go(key, f'await J.ride({t})')
                        place(key)
                        if leg == 0 and t == 50 or leg == 1:
                            riders(leg)
                go(f'stop{leg}', 'await J.stop()')
                if leg == 0 and wanted('stop'):
                    place('stop')
                    place('stop-back','back')
                if leg in (1,2) or leg == 3 and manual:
                    place(['','stop-pad','stop-works','stop-return'][leg])
                go(f'leave{leg}', 'await J.leave()')
                if not manual and leg==0 and wanted('alight'):
                    go('lookout', 'const c=J.F.car;await J.put({x:c.x+3.4,y:c.y,z:c.z,yaw:0})')
                    place('alight')
                    place('alight-walk','walk')
                if manual:
                    place(f'leave{leg}')
                    if leg == 0:
                        go('lookout','const c=J.F.car;await J.put({x:c.x+3.4,y:c.y,z:c.z,yaw:0})')
                        place('lookout')
        if wanted('rooms'):
            rooms(opt.rooms)

    def arrival():
        flight = lengths['flightTime']
        if wanted('cabin'):
            go('descent','await J.flight(3)')
            place('cabin-high',pose=(0,-.36))
            if manual:
                place('cabin-inside','back')
                go('downward','await J.flight(12);J.pose([0,-.9]);await J.run(1)')
                place('cabin-lap',pose=(0,-.9))
                go('descent-mid',f'await J.flight({flight*.52})')
                place('cabin-mid',pose=(0,-.37))
            go('approach',f'await J.flight({flight-(1.3 if manual else opt.secs+.6)})')
            place('cabin-low',pose=(0,-.28))
            go('touchdown',f'await J.flight({flight+.25})')
            place('cabin-down',secs=min(opt.secs,lengths['settle']-1))
        if not wanted('bridge','hall','outside','home10','rooms'):
            return
        go('dock','await J.dock()')
        if manual:
            place('bridge-list')
            go('bridge-walk','await J.walk(11)')
        if wanted('bridge'):
            go('bridge','await J.local(0,19.6)')
            place('bridge')
            if opt.shots:
                place('bridge-window',pose=(1.57,-.17))
        if wanted('hall'):
            go('hall','await J.local(0,47)')
            place('hall')
            if opt.shots:
                place('hall-back','back')
        if not wanted('outside','home10','rooms'):
            return
        go('exit-terminal',"""await J.local(6.6,59.4,-Math.PI/2)
           const {x,y,z}=T.walk.e
           await J.pass(J.exit('lock'),null,{x,y,z})""")
        if wanted('outside'):
            place('outside')
            if opt.shots:
                go('terminal','await J.outside()')
                place('terminal')
        if manual:
            go('back-inside','await J.outside();await J.pass(T.arrivalDoor,"bridge")')
            place('hall-return')
            go('tube','await J.local(0,76.6)')
            place('tube')
            go('tube-home','await J.pass(J.exit("tube"),"home")')
            place('home-tube')
            go('home-out','await J.pass(T.inside.door,null)')
        if wanted('home10','outside'):
            go('home10','const o=J.home10.out;await J.put({...o,y:o.y-2,yaw:o.yaw+Math.PI})')
            place('home10')
        if manual or opt.only and 'rooms' in opt.only:
            rooms(opt.rooms)
        if manual:
            go('return-terminal','await J.outside();await J.pass(T.arrivalDoor,"bridge")')
            go('return-cabin','await J.pass(J.exit("hatch"),"cabin")')
            place('cabin-return')
            go('from-cabin','await J.pass(J.exit("hatch"),"bridge")')
            place('hatch')
            go('final-cabin','await J.pass(J.exit("hatch"),"cabin")')
            place('cabin-final')

    try:
        if opt.arrival:
            arrival()
        else:
            tour()
    finally:
        save()
        if manual and getattr(opt,'units',False):
            result = p.evaluate("()=>p6Units.result()")
            opt.out.with_suffix('.units.json').write_text(json.dumps(result,indent=1,ensure_ascii=False),encoding='utf8')
            print('texture warnings',result['warnings'],'limits',result['limits'],flush=True)
        print('events', rows.get('_trace',{}).get('counts'), 'errors', errors[:5],
              'seconds', round(time.monotonic()-start,1), flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out', type=Path)
    ap.add_argument('--page', default='qa.html')
    ap.add_argument('--secs', type=float, default=8)
    ap.add_argument('--arrival', action='store_true')
    ap.add_argument('--trace', action='store_true')
    ap.add_argument('--units', action='store_true',help='save linked texture units by material during a trace')
    ap.add_argument('--shots', type=Path, help='folder for headset PNG images, also implies --trace')
    ap.add_argument('--only', nargs='+', help='lock foot foot-walk ride stop tour rooms / cabin bridge hall outside home10 rooms')
    ap.add_argument('--rooms', nargs='+', default=ROOMS)
    ap.add_argument('--room-views', action='store_true', help='time backward and leftward views too')
    opt = ap.parse_args()
    idle = baseline()
    print('GPU before launch',idle,'%', 'other work' if idle>30 else '',flush=True)
    with sync_playwright() as pw:
        b,p,errors = pp.launch(pw,size=(1600,850))
        try:
            p.set_default_timeout(400000)
            p.on('console', lambda m: errors.append(m.text[:500]) if m.type=='error' else None)
            run(p,opt,errors,idle)
        finally:
            b.close()


if __name__ == '__main__':
    main()
