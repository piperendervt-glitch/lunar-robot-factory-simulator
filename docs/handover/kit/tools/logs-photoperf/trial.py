"""The VR trial of the base 13 years on, place by place, in a pretend Quest 3 on the real GPU.
usage: python trial.py <out.json> [--secs 8] [--only lock foot ride stop tour rooms] [--profile <place>]
Places: the lock, on foot outside it (head swinging and still), two points of the ride, the stop (forward and looking back),
points of the guided tour, and the four kinds of room. Every row carries the load of the rest of the PC and how busy the GPU was.
Real tracking, lenses and the video link are not covered.
"""
import argparse, base64, json, subprocess, statistics, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent))
import pp

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('--secs', type=float, default=8)
ap.add_argument('--only', nargs='*', default=['lock', 'foot', 'ride', 'stop', 'tour', 'rooms'])
ap.add_argument('--profile', default=''); ap.add_argument('--names', action='store_true')
ap.add_argument('--shots', default='', help='folder: save what the left eye is shown at each place instead of timing')
ap.add_argument('--flat', nargs='*', default=None, help='levels: walk on the screen and save a picture per level at each place (needs --shots)')
ap.add_argument('--size', nargs=2, type=int, default=[2064, 2208])
ap.add_argument('--set', default='', help='JSON: graphics fields changed on the QA page for a try-out, e.g. {"aa":4}')
ap.add_argument('--page', default='', help='another page in work/play, e.g. qa-main.html, to compare builds')
ap.add_argument('--rate', type=int, default=0, help='pace the pretend headset at this many Hz once inside (0: as fast as the PC can)')
ap.add_argument('--tag', default=''); ap.add_argument('--rooms', nargs='*', default=['home', 'control', 'works', 'dome'])
ap.add_argument('--at', nargs='*', type=int, default=[40, 100, 160, 220, 280, 340], help='seconds into the guided tour')
opt = ap.parse_args()
ap_page = opt.page
if opt.profile or opt.names: pp.QA = pp.WORK / 'play/qa-names.html'
if ap_page: pp.QA = pp.WORK / 'play' / ap_page
FAKE = pp.WORK / 'tests/fake-headset.js'


class Smi:
    """GPU busy share while a phase runs, from nvidia-smi (the whole card, every program on it)."""
    def __enter__(self):
        self.v = []
        try:
            self.p = subprocess.Popen(['nvidia-smi', '--query-gpu=utilization.gpu', '--format=csv,noheader,nounits', '-lms', '200'], stdout=subprocess.PIPE, text=True)
            threading.Thread(target=lambda: [self.v.append(float(l)) for l in self.p.stdout if l.strip().replace('.', '').isdigit()], daemon=True).start()
        except OSError:
            self.p = None
        return self
    def __exit__(self, *a):
        if self.p: self.p.terminate()
    def value(self):
        return round(statistics.median(self.v), 0) if self.v else None


TIMING = """async([secs,probe,mode])=>{
 const S=fakeHeadset,wait=ms=>new Promise(r=>setTimeout(r,ms)),info=lab.trial.view.renderer.info
 const sorted=v=>[...v].sort((x,y)=>x-y),at=(v,p)=>+sorted(v)[Math.min(v.length-1,Math.floor(p*v.length))].toFixed(2)
 const turn=mode==='back'?Math.PI:mode==='left'?Math.PI/2:0,swing=mode==='still'?.02:1.4
 S.pose=t=>({yaw:turn+swing*Math.sin(.5*t),pitch:.12*Math.sin(1.1*t),x:.03*Math.sin(t),y:.02*Math.sin(1.7*t),z:0})
 const rows=[];let calls=0,tris=0,n=0
 S.log={push(a){rows.push(a);calls+=info.render.calls;tris+=info.render.triangles;n++;if(probe&&window.gpuProbe)gpuProbe.frame()}}
 await wait(3500);rows.length=0;calls=tris=n=0;if(probe&&window.gpuProbe)gpuProbe.start()
 await wait(1000*secs)
 S.log=null
 let gpu=null;if(probe&&window.gpuProbe){gpuProbe.stop();gpu=await gpuProbe.result()}
 const gaps=rows.slice(1).map((a,i)=>a[0]-rows[i][0]),cpu=rows.map(a=>a[2])
 let best=null
 for(let i=0,j=0;i<gaps.length;i=j){let t=0;j=i;while(j<gaps.length&&t<1500)t+=gaps[j++];if(j-i<8)break
  const w=gaps.slice(i,j),p50=at(w,.5);if(!best||p50<best.p50)best={fps:+(1000*w.length/t).toFixed(1),p50,p95:at(w,.95),page:at(cpu.slice(i,j),.5)}}
 const budget=1000/72,T=lab.trial,f=T.trial.frame
 return {...best,all:{fps:+(1000*gaps.length/(rows.at(-1)[0]-rows[0][0])).toFixed(1),p50:at(gaps,.5),p95:at(gaps,.95),max:at(gaps,1),page:at(cpu,.5),over72:+(100*gaps.filter(x=>x>budget*1.02).length/gaps.length).toFixed(1)},
  calls:Math.round(calls/n),tris:Math.round(tris/n),eye:[S.layer.w,S.layer.h],stage:T.trial.stage,leg:f.leg,run:f.run&&+f.run.toFixed(1),car:f.car&&[+f.car.x.toFixed(0),+f.car.y.toFixed(0)],
  room:T.inside?.door.room||null,...(gpu?{gpu}:{})}}"""

# Run the visit's own clock ahead without drawing, until the condition holds.
AHEAD = """async([cond,most])=>{const T=lab.trial,ok=new Function('T','return '+cond);let n=0
 while(!ok(T)&&n<most){T.quiet(.2);if(++n%40===0)await new Promise(r=>setTimeout(r,0))}
 const f=T.trial.frame;return [ok(T),n,T.trial.stage,f.leg,f.run]}"""

rows = {}


def show(key, r):
    ps = (r.get('gpu') or {}).get('passes', {})
    top = ', '.join(f"{k} {v[0]}({v[1]}" + (f", {v[2]/1e6:.2f}M" if len(v) > 2 else '') + ")" for k, v in list(ps.items())[:6])
    a = r['all']
    print(f"{key:13} fps {r['fps']:5} whole {a['fps']:5} p50 {a['p50']:5} p95 {a['p95']:5} late {a['over72']:5}% page {a['page']:5} calls {r['calls']:4} tris {r['tris']/1e6:4.2f}M gpu {r.get('gpuBusy')}% pc {r.get('pcLoad')}% | {r['stage']} leg {r['leg']} run {r['run']} car {r['car']} room {r['room']}\n      {top}", flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True, args=pp.ARGS)
    p = b.new_page(viewport=dict(width=1600, height=850), locale='ja-JP'); p.set_default_timeout(300000)
    errors = []; p.on('pageerror', lambda e: errors.append(str(e)[:300]))
    flat = opt.flat is not None
    if flat: p.set_viewport_size(dict(width=1920, height=1080))
    else:
        p.add_init_script('window.fakeLayers=true'); p.add_init_script(path=str(FAKE))
        p.add_init_script(f'Object.assign(fakeHeadset,{{width:{opt.size[0]},height:{opt.size[1]},rate:0}})')
    p.goto(pp.QA.as_uri() + '#visit', wait_until='commit'); pp.boost()
    key = 'trial:flat' if flat else 'trial:vr'
    p.locator(f'[data-key="{key}"]').wait_for(); p.locator(f'[data-key="{key}"]').click()
    p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready'); p.wait_for_timeout(6000)
    probe = None if opt.shots else p.evaluate('(' + pp.PROBE + ')(lab.trial.view.renderer)')
    if opt.rate: p.evaluate('r=>{fakeHeadset.rate=r}', opt.rate); print('paced at', opt.rate, 'Hz', flush=True)
    if opt.set: print('try-out', p.evaluate("o=>{Object.assign(lab.trial.u.graphics,o);return JSON.stringify(o)}", json.loads(opt.set)), flush=True); p.wait_for_timeout(3000)
    print('graphics', p.evaluate('()=>{const g=lab.trial.u.graphics;return JSON.stringify({level:g.level,scale:g.scale,aa:g.aa,shadow:g.shadow,distance:g.distance,soft:g.soft,density:g.density,tourVR:g.tourVR,reach:g.reach})}'), flush=True)

    def measure(key, mode='swing', settle=5000):
        p.wait_for_timeout(settle)
        if opt.shots:
            if mode == 'still': return
            out = Path(opt.shots); out.mkdir(parents=True, exist_ok=True); turn = 3.14159265 if mode == 'back' else 1.5707963 if mode == 'left' else 0
            if opt.flat is None:
                p.evaluate("turn=>{fakeHeadset.pose=()=>({yaw:turn,pitch:-.03,x:0,y:0,z:0})}", turn); p.wait_for_timeout(2500)
                (out / f'{key}{opt.tag}-eye.png').write_bytes(base64.b64decode(p.evaluate('()=>fakeHeadset.picture(0)').split(',')[1]))
                print('shot', key, p.evaluate('()=>{const T=lab.trial,f=T.trial.frame;return JSON.stringify({stage:T.trial.stage,leg:f.leg,run:f.run,car:[f.car.x,f.car.y],room:T.inside?.door.room})}'), flush=True)
            else:
                for level in opt.flat:
                    info = p.evaluate("""async([level,turn])=>{const T=lab.trial,u=T.u;if(window.az0===undefined||window.azKey!==T.trial.stage+T.inside?.door.room){window.az0=u.az;window.azKey=T.trial.stage+T.inside?.door.room}
                      u.az=az0+turn;u.alt=-.03;const r=await T.photo(level,10);return [r.calls,r.triangles,u.graphics.level,u.graphics.aa,u.graphics.shadow,u.graphics.density]}""", [level, turn])
                    png = p.evaluate("()=>{const T=lab.trial;T.view.draw(T.u,.0001);return T.view.renderer.domElement.toDataURL('image/png')}")
                    (out / f'{key}-{level}.png').write_bytes(base64.b64decode(png.split(',')[1])); print('shot', key, level, info, flush=True)
                p.evaluate("()=>{const u=lab.trial.u;u.freeze=u.manual=false}")
            return
        if opt.profile == key:
            cdp = p.context.new_cdp_session(p); cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval', {'interval': 250}); cdp.send('Profiler.start')
            r = pp.timed(p, TIMING, [opt.secs, False, mode]); profile = cdp.send('Profiler.stop')['profile']
            total, top, incl = pp.summarize(profile); frames = max(1, round((opt.secs + 3.5) * r['all']['fps']))
            print(f"profile of {key}: {total:.0f} ms over about {frames} frames; self ms per frame")
            for k, v in top[:36]: print(f"  {v/frames:7.3f}  {v/total*100:5.1f}%  {k}")
            keys = sorted(((k, v) for k, v in incl.items() if v / frames > .2 and k not in ('(root)',)), key=lambda kv: -kv[1])[:70]
            print('inclusive ms per frame: ' + '  '.join(f"{k} {v/frames:.2f}" for k, v in keys), flush=True)
            rows[key + '-profile'] = {'self': top, 'frames': frames, 'inclusive': keys}
        with Smi() as smi:
            r = pp.timed(p, TIMING, [opt.secs, bool(probe), mode]); r['gpuBusy'] = smi.value()
        rows[key] = r; show(key, r)
        Path(opt.out).write_text(json.dumps(rows, indent=1, ensure_ascii=False), encoding='utf8')

    ahead = lambda cond, most=4000: p.evaluate(AHEAD, [cond, most])
    if 'lock' in opt.only: measure('lock', settle=0)
    p.evaluate("async()=>{const T=lab.trial;T.trial.skip('lock');const t=performance.now();while(T.trial.stage!=='foot'&&performance.now()-t<120000)await new Promise(r=>setTimeout(r,200))}")
    p.wait_for_timeout(4000)
    if 'foot' in opt.only:
        measure('foot'); measure('foot-still', 'still', 1000)
    if 'ride' in opt.only or 'stop' in opt.only or 'tour' in opt.only:
        print('board', p.evaluate('()=>lab.trial.trial.board()'), ahead("T.trial.stage==='seat'&&T.trial.frame.run>=45"), flush=True)
        if 'ride' in opt.only:
            measure('ride-50')
            print(ahead("T.trial.frame.run>=150")); measure('ride-155')
        p.evaluate("()=>lab.trial.trial.skip('drive')"); print('stop', ahead("T.trial.frame.stopped", 200), flush=True)
        if 'stop' in opt.only:
            measure('stop'); measure('stop-back', 'back', 1000)
        if 'tour' in opt.only:
            print('leave', p.evaluate('()=>lab.trial.trial.leave()'), ahead("T.trial.stage==='foot'&&!T.trial.busy", 200))
            print('board', p.evaluate('()=>lab.trial.trial.board()'), ahead("T.trial.stage==='seat'&&T.trial.frame.leg===1&&T.trial.frame.run>=0", 400), flush=True)
            for at in opt.at:
                ok = ahead(f"T.trial.frame.leg!==1||T.trial.frame.run>={at}", 1500)
                if p.evaluate('()=>lab.trial.trial.frame.leg') != 1 or p.evaluate('()=>lab.trial.trial.frame.run') < at - 1: print('tour ended before', at, ok); break
                measure(f'tour-{at}'); measure(f'tour-{at}-back', 'back', 500)
            p.evaluate("()=>lab.trial.trial.skip('drive')"); ahead("false", 20)
        print('leave', p.evaluate('()=>lab.trial.trial.leave()'), ahead("T.trial.stage==='foot'&&!T.trial.busy", 200), flush=True)
    if 'rooms' in opt.only:
        for room in opt.rooms:
            try:
                p.evaluate("name=>lab.trial.enterRoom(name)", room); measure(room, settle=6000); measure(room + '-in', 'back', 500); measure(room + '-left', 'left', 500)
                print('out', p.evaluate("()=>lab.trial.go(lab.trial.inside.door)"), ahead("!T.pass&&!T.inside", 400), flush=True)
            except Exception as e:
                print('FAILED', room, str(e)[:300], flush=True)
    print('errors', errors[:3]); b.close()
Path(opt.out).write_text(json.dumps(rows, indent=1, ensure_ascii=False), encoding='utf8')
