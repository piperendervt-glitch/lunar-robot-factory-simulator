"""A pretend Quest 3 (2064 x 2208 per eye asked for, WebXR Layers) on the real GPU: frame times and what each pass costs.
usage: python vr.py moonwalk|visit <out.json> [--secs 8] [--rate 0|72]
moonwalk: the spacewalk trial, both pictures. visit: the base 13 years on, just outside the airlock.
Real tracking, lenses and the video link are not covered.
"""
import argparse, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent))
import pp

ap = argparse.ArgumentParser()
ap.add_argument('what'); ap.add_argument('out'); ap.add_argument('--secs', type=float, default=8); ap.add_argument('--rate', type=float, default=0); ap.add_argument('--profile', action='store_true'); ap.add_argument('--exp', action='store_true')
opt = ap.parse_args()
if opt.profile: pp.QA = pp.WORK / 'play/qa-names.html'
FAKE = pp.WORK / 'tests/fake-headset.js'

TIMING = """async([secs,probe])=>{
 const S=fakeHeadset,wait=ms=>new Promise(r=>setTimeout(r,ms)),info=rtScene.renderer.info
 const sorted=v=>[...v].sort((x,y)=>x-y),at=(v,p)=>+sorted(v)[Math.min(v.length-1,Math.floor(p*v.length))].toFixed(2)
 S.pose=t=>({yaw:1.4*Math.sin(.5*t),pitch:.12*Math.sin(1.1*t),x:.03*Math.sin(t),y:.02*Math.sin(1.7*t),z:0})
 const rows=[];let calls=0,n=0
 S.log={push(a){rows.push(a);calls+=info.render.calls;n++;if(probe&&window.gpuProbe)gpuProbe.frame()}}
 await wait(4000);rows.length=0;calls=n=0;if(probe&&window.gpuProbe)gpuProbe.start()
 await wait(1000*secs)
 S.log=null
 let gpu=null;if(probe&&window.gpuProbe){gpuProbe.stop();gpu=await gpuProbe.result()}
 const gaps=rows.slice(1).map((a,i)=>a[0]-rows[i][0]),cpu=rows.map(a=>a[2])
 // The quietest 1.5 s: other work shares this PC.
 let best=null
 for(let i=0,j=0;i<gaps.length;i=j){let t=0;j=i;while(j<gaps.length&&t<1500)t+=gaps[j++];if(j-i<8)break
  const w=gaps.slice(i,j),p50=at(w,.5);if(!best||p50<best.p50)best={fps:+(1000*w.length/t).toFixed(1),p50,p95:at(w,.95),page:at(cpu.slice(i,j),.5)}}
 const budget=1000/72
 return {...best,all:{fps:+(1000*gaps.length/(rows.at(-1)[0]-rows[0][0])).toFixed(1),p50:at(gaps,.5),p95:at(gaps,.95),max:at(gaps,1),over72:+(100*gaps.filter(x=>x>budget*1.02).length/gaps.length).toFixed(1)},
  calls:Math.round(calls/n),eye:[S.layer.w,S.layer.h],...(gpu?{gpu}:{})}}"""


def show(key, r):
    g = r.get('gpu') or {}
    ps = g.get('passes', {})
    top = ', '.join(f"{k} {v[0]}({v[1]})" for k, v in list(ps.items())[:7])
    print(f"{key:22} eye {r['eye']} fps {r['fps']} p50 {r['p50']} p95 {r['p95']} page {r['page']} calls {r['calls']} | whole run fps {r['all']['fps']} p95 {r['all']['p95']} over 13.9 ms {r['all']['over72']}% pc {r.get('pcLoad')}%\n    passes ms(calls): {top}", flush=True)


rows = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True, args=pp.ARGS)
    p = b.new_page(viewport=dict(width=1600, height=850), locale='ja-JP'); p.set_default_timeout(240000)
    errors = []; p.on('pageerror', lambda e: errors.append(str(e)[:300]))
    p.add_init_script('window.fakeLayers=true'); p.add_init_script(path=str(FAKE))
    p.add_init_script(f'Object.assign(fakeHeadset,{{width:2064,height:2208,rate:{opt.rate}}})')
    p.goto(pp.QA.as_uri() + '#' + opt.what, wait_until='commit'); pp.boost()
    if opt.what == 'moonwalk':
        p.locator('.vrState.on').wait_for()
        for picture in ('smooth', 'fine'):
            p.evaluate("k=>document.querySelector(`[data-key=\"vrDemo:${k}\"]`).click()", picture)
            p.wait_for_timeout(9000)
            p.locator('[data-key="vrDemo:enter"]').click()
            p.wait_for_function('()=>window.rtScene&&rtScene.renderer.info.render.calls>300&&!document.querySelector("#loading:not([hidden])")')
            p.wait_for_timeout(8000)
            probe = p.evaluate('(' + pp.PROBE + ')(rtScene.renderer)')
            r = pp.timed(p, TIMING, [opt.secs, bool(probe)]); rows[picture] = r; show('moonwalk/' + picture, r)
            if opt.exp:
                # Which things stand still: the same place two seconds apart. Then only the others go into the shadow maps.
                print(p.evaluate("""async()=>{const {scene}=rtScene,snap=new Map(),list=()=>{const a=[];scene.traverseVisible(o=>{if(o.isMesh&&o.material&&o.geometry&&o.castShadow)a.push(o)});return a}
                 for(const o of list())snap.set(o,o.matrixWorld.clone());await new Promise(r=>setTimeout(r,2000))
                 const all=list(),still=all.filter(o=>{const w=snap.get(o);return w&&w.equals(o.matrixWorld)&&!o.material.userData?.soil});window.exp={still}
                 const v=new Map();scene.traverse(o=>{for(const m of [].concat(o.material||[]))v.set(m,m.version)});await new Promise(r=>setTimeout(r,1000))
                 let changed=0;const names={};for(const [m,was] of v)if(m.version!==was){changed++;const k=m.name||m.type;names[k]=(names[k]||0)+m.version-was}
                 return {casters:all.length,still:still.length,materials:v.size,materialsRebuiltInOneSecond:changed,names}}"""), flush=True)
                for phase in ('movers', 'frozen', 'normal'):
                    p.evaluate("k=>{rtScene.renderer.shadowMap.autoUpdate=k!=='frozen';for(const o of exp.still)o.castShadow=k!=='movers'}", phase)
                    p.wait_for_timeout(1500)
                    r = pp.timed(p, TIMING, [opt.secs, bool(probe)]); rows[picture + '/' + phase] = r; show('moonwalk/' + picture + '/' + phase, r)
            p.evaluate('()=>fakeHeadset.session.end()'); p.locator('.vrCard').wait_for()
    else:
        p.locator('[data-key="trial:vr"]').wait_for(); p.locator('[data-key="trial:vr"]').click()
        p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready'); p.wait_for_timeout(6000)
        probe = p.evaluate('(' + pp.PROBE + ')(lab.trial.view.renderer)')
        same = p.evaluate('()=>lab.trial.view.renderer===rtScene.renderer')
        r = pp.timed(p, TIMING, [opt.secs, bool(probe)]); rows['lock'] = r; show('visit/airlock', r)
        p.evaluate("async()=>{const T=lab.trial;T.trial.skip('lock');const t=performance.now();while(T.trial.stage!=='foot'&&performance.now()-t<120000)await new Promise(r=>setTimeout(r,200));return T.trial.stage}")
        p.wait_for_timeout(8000)
        print('stage', p.evaluate('()=>lab.trial.trial.stage'), 'same renderer', same, 'graphics', p.evaluate('()=>{const g=lab.trial.u.graphics;return [g.level,g.preset,g.scale,g.aa,g.shadow,g.density,g.tourVR]}'), flush=True)
        if opt.profile:
            summarize = pp.summarize
            cdp = p.context.new_cdp_session(p); cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval', {'interval': 250}); cdp.send('Profiler.start')
            r = pp.timed(p, TIMING, [opt.secs, False]); profile = cdp.send('Profiler.stop')['profile']
            total, top, incl = summarize(profile); frames = max(1, round((opt.secs + 4) * r['all']['fps']))
            print(f"profile: {total:.0f} ms over about {frames} frames; self ms per frame")
            for k, v in top[:40]: print(f"  {v/frames:7.3f}  {v/total*100:5.1f}%  {k}")
            keys = sorted(((k, v) for k, v in incl.items() if v / frames > .25 and k not in ('(root)',)), key=lambda kv: -kv[1])[:60]
            print('inclusive ms per frame: ' + '  '.join(f"{k} {v/frames:.2f}" for k, v in keys))
            rows['foot-profile'] = {'self': top, 'frames': frames}
        r = pp.timed(p, TIMING, [opt.secs, bool(probe)]); rows['foot'] = r; show('visit/outside', r)
    print('errors', errors[:3]); b.close()
Path(opt.out).write_text(json.dumps(rows, indent=1, ensure_ascii=False), encoding='utf8')
