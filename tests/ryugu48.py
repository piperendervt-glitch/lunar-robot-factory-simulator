"""Offline Chrome, paired captures from the same Earth departure and camera inputs."""
import base64
import json
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import sync_playwright

base = Path('logs/ryugu48')
out = base / sys.argv[1]
out.mkdir(parents=True, exist_ok=True)
worlds = base / 'states'
if not (worlds / 'released.json').exists():
    worlds.mkdir(exist_ok=True)
    subprocess.run(['node', '--input-type=module', '-e', """
import {startWorld} from './src/starts/index.mjs'
import {advanceTicks,command} from './src/sim.mjs'
import {lightAt} from './src/ryugu-world.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const w=await startWorld('direct')
const send=(...orders)=>assert.equal(command(w,'ryugu',['plan',{orders}]),'')
const save=(name,t)=>{
 advanceTicks(w,Math.round((160617600+t-w.t)*30))
 const s=w.ryuguReport.mission.surface
 assert.equal(s.z,0)
 console.log(name,w.t,s.lat,s.lon,s.phase,s.rock,s.raw,Math.asin(lightAt(s,w.t).up)*180/Math.PI)
 writeFileSync('logs/ryugu48/states/'+name+'.json',JSON.stringify(w))
}
send({action:'touch',speed:.02})
save('high',4500)
save('landed',8200)
save('low',10217)
send({action:'grip',id:691},{action:'mine',kg:20})
save('mining',11750)
save('loaded',31500)
assert.ok(w.ryuguReport.mission.surface.raw>0)
send({action:'release'},{action:'drive',speed:-.012,seconds:170})
save('released',34800)
"""], check=True)

flat = '--flat' in sys.argv
with sync_playwright() as pw:
    args = ['--disable-webgl'] if flat else ['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu','--enable-precise-memory-info']
    browser = pw.chromium.launch(channel='chrome', args=args)
    page = browser.new_page(offline=True, viewport=dict(width=1440,height=900),locale='ja-JP')
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual',timeout=90000)
    page.wait_for_function("()=>!!window.lab",timeout=90000)
    session = page.context.new_cdp_session(page)

    def memory():
        session.send('HeapProfiler.collectGarbage')
        return session.send('Runtime.getHeapUsage')

    def load(name):
        page.evaluate("""w=>{
          if(lab.u.clean)lab.cmd('clean')
          lab.cmd('close')
          for(const k of Object.keys(lab.w))delete lab.w[k]
          Object.assign(lab.w,w)
          lab.cmd('m:base')
          lab.render(9)
          lab.cmd('ryView:ryuguMap')
          lab.adapt(.2)
        }""",json.loads((worlds / (name+'.json')).read_bytes()))
        if not flat:
            page.evaluate("""()=>{lab.cmd('ryView:ryugu');lab.adapt(12);lab.cmd('clean')}""")

    def shot(name, az=0, alt=0, fov=42):
        details = page.evaluate("""([az,alt,fov])=>{
          Object.assign(lab.u,{az,alt,fov})
          lab.adapt(12)
          lab.adapt(12)
          let s=lab.u.ryugu.mission.surface
          return [lab.u.observe,lab.u.ryugu.t,s.phase,s.rock,s.raw,s.pits,lab.u.graphics.level]
        }""",[az,alt,fov])
        print(name,details,flush=True)
        page.screenshot(path=out / (name+'.png'))
        assert not errors, errors

    def pan():
        # The stationary measurement is still tests/ryugu-views40.py.
        # Also move the target 18 pixels per frame with the left button down.
        page.set_viewport_size(dict(width=1280,height=720))
        load('landed')
        page.evaluate("""()=>{
          lab.cmd('clean')
          lab.cmd('speed:1')
          lab.u.graphics.cap=0
          lab.adapt(12)
          document.querySelector('#surface').addEventListener('pointerdown',
            e=>window.dragId=e.pointerId,{capture:true,once:true})
        }""")
        page.mouse.move(410,350)
        page.mouse.down()
        samples = page.evaluate("""async()=>{
          const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
          const canvas=document.querySelector('#surface'),rows=[]
          let last=await raf(),before
          for(let i=-24;i<=120;i++){
            const time=await raf(),now=performance.now()
            if(i>0)canvas.dispatchEvent(new PointerEvent('pointermove',{
              clientX:410-18*i,clientY:350,pointerId:dragId,buttons:1,pointerType:'mouse'
            }))
            const info=lab.benchmark((time-last)/1000,time)
            if(info.skip)throw Error('Skipped frame')
            if(i>0)rows.push({interval:now-before,submit:info.draw,triangles:info.triangles})
            before=now
            last=time
          }
          return rows
        }""")
        page.mouse.up()
        assert len(set(s['triangles'] for s in samples))>3
        for metric in ('interval','submit'):
            times = sorted(s[metric] for s in samples)
            print('pan',metric,(times[59]+times[60])/2,times[113],max(times))
        (out/'pan.json').write_text(json.dumps(samples,indent=2))
        assert not errors, errors

    def hop():
        # Replay an actual command, including signal delay. No position edits.
        subprocess.run(['node', '--input-type=module', '-e', """
import {advanceTicks,command} from './src/sim.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const w=JSON.parse(readFileSync('logs/ryugu48/states/landed.json'))
const orders=[{action:'hop',east:.035,north:-.016,up:.06}]
assert.equal(command(w,'ryugu',['plan',{orders}]),'')
for(let i=0;i<180 && w.ryuguReport.mission.surface.phase!=='hop';i++)advanceTicks(w,10*30)
const s=w.ryuguReport.mission.surface
console.log('first hop report',s.phase,s.lat,s.lon,s.z,s.t,w.t)
assert.equal(s.phase,'hop')
writeFileSync('logs/ryugu48/states/hop.json',JSON.stringify(w))
"""], check=True)
        page.set_viewport_size(dict(width=1280,height=720))
        load('hop')
        samples = page.evaluate("""async()=>{
          lab.u.graphics.cap=0
          const rows=[],raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
          let before
          for(let i=-24;i<=120;i++){
            const time=await raf(),now=performance.now()
            // Warm up synchronous simulation as well as drawing. Keep the
            // first call in the log to separate cold start from travel.
            lab.advance(90)
            const advance=performance.now()-now
            const info=lab.benchmark(0,time)
            if(info.skip)throw Error('Skipped frame')
            const {lat,lon,z,phase}=lab.u.ryugu.mission.surface
            rows.push({i,advance,interval:before==null?null:now-before,submit:info.draw,lat,lon,z,phase,t:lab.w.t})
            before=now
          }
          return rows
        }""")
        (out/'hop.json').write_text(json.dumps(samples,indent=2))
        print('first two warmup calls', samples[:2])
        samples = [s for s in samples if s['i']>0]
        print('hop', samples[0], samples[-1])
        for metric in ('interval','submit','advance'):
            times = sorted(s[metric] for s in samples)
            print('hop',metric,(times[59]+times[60])/2,times[113],max(times))
        assert len({(round(s['lon']),round(s['lat'])) for s in samples})>1
        assert not errors, errors

    def pairs():
        # Use the original PNGs in two columns. Keep the full-resolution
        # captures in their own directories for inspecting contact and grain.
        sheet = browser.new_page(offline=True, viewport=dict(width=1256,height=1750))
        root = out/'comparison.html'
        sections = []
        for title, names in [('sides',['side0','side1','side2','side3']),
                             ('terrain',['ground','face','cleavage']),
                             ('sun',['low','high','rock']),
                             ('operation',['grip','feet','mining','globe'])]:
            images = ''.join(f'<a href="{path}"><img src="{path}" alt="{name}"></a>'
                             for name in names for path in [f'../initial/{name}.png',f'{name}.png'])
            sections.append(f'<section id="{title}"><div>変更前</div><div>変更後</div>{images}</section>')
        root.write_text('<!doctype html><meta charset="UTF-8"><title>リュウグウの地表</title>'
                        '<style>body{background:#101419;color:white;margin:0}'
                        'section{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px;'
                        'font:bold 18px sans-serif;text-align:center}img{display:block;width:100%}</style>'
                        +''.join(sections),encoding='utf-8')
        sheet.goto(root.resolve().as_uri())
        sheet.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
        for title in ['sides','terrain','sun','operation']:
            sheet.locator('#'+title).screenshot(path=out / ('pair-'+title+'.png'))
        sheet.close()

    def qualities():
        load('landed')
        for quality in ('low','medium','ultra'):
            page.evaluate("""q=>{
                lab.cmd('gPreset:'+q)
                lab.cmd('close')
                if(!lab.u.clean)lab.cmd('clean')
            }""", quality)
            shot('quality-'+quality,0,-.21)
            assert not page.locator('#modal').is_visible()
            assert page.evaluate('lab.u.graphics.level') == quality
            # After disabling the shadow pass a stale shader used to turn the
            # entire foreground black. Sample below the horizon, off the HUD.
            png = (out/('quality-'+quality+'.png')).read_bytes()
            visible = page.evaluate("""async data=>{
                const image = new Image()
                image.src = 'data:image/png;base64,'+data
                await image.decode()
                const ctx = document.createElement('canvas').getContext('2d')
                ctx.drawImage(image,0,600,1440,300,0,0,144,30)
                const pixels = ctx.getImageData(0,0,144,30).data
                let lit = 0
                for(let i=1;i<pixels.length;i+=4)if(pixels[i]>15)lit++
                return lit/(144*30)
            }""", base64.b64encode(png).decode())
            print(quality, 'foreground fraction above 15/255', visible)
            assert visible > .35
        page.evaluate("lab.cmd('gPreset:high')")

    if '--hop' in sys.argv:
        page.evaluate("lab.cmd('gPreset:high')")
        hop()
    elif '--presets' in sys.argv:
        qualities()
    elif '--motion' in sys.argv:
        page.evaluate("lab.cmd('gPreset:high')")
        pairs()
        pan()
    elif flat:
        page.evaluate("()=>{lab.render(9);lab.cmd('close');lab.cmd('m:base');lab.adapt(1)}")
        assert page.locator('#graphicsAlert').is_visible()
        page.screenshot(path=out/'map-only.png')
        page.keyboard.press('c')
        page.locator('[data-key="category:production"]').click(timeout=5000)
        assert page.locator('#modal .pickProduct').count()
        page.keyboard.press('Escape')
        load('landed')
        page.evaluate("lab.adapt(12)")
        page.screenshot(path=out/'flat-ryugu.png')
        print('WebGL disabled', page.evaluate('lab.u.observe'),errors)
        assert all('Using surface map' in e for e in errors), errors
    else:
        page.evaluate("lab.cmd('gPreset:high')")
        before = memory()
        load('landed')
        for i in range(4):
            shot('side'+str(i), i*1.570796326795,-.21)
        shot('ground',2.8,-.62)
        shot('rock',3.55,-.49,34)
        usage = dict(start=before,local=memory())
        (out/'memory.json').write_text(json.dumps(usage,indent=2))
        print(usage)
        for name in ['high','low']:
            load(name)
            shot(name,0,-.14)
        load('loaded')
        shot('grip',2.75,-.31,52)
        shot('grip-reverse',5.32,-.24,54)
        shot('feet',-.22,-.59,19)
        shot('pit',1.85,.51,21)
        load('mining')
        shot('mining',2.25,-.22,30)
        load('landed')
        page.evaluate("lab.cmd('clean')")
        shot('find',0,-.21,42)
        page.mouse.dblclick(395,222)
        page.evaluate("lab.cmd('clean')")
        shot('face',.2,-.34,36)
        shot('cleavage',-1.3,-.46,39)
        shot('shoulder',.73,-.04,42)
        shot('near',.6,.48,33)
        load('landed')
        page.evaluate("lab.cmd('ryView:ryuguBody')")
        shot('globe')
        page.evaluate("lab.cmd('ryView:ryuguMap')")
        shot('map')
        if '--quality' in sys.argv:
            qualities()
            load('landed')
            page.evaluate("lab.cmd('clean')")
            shot('target',0,-.21)
            page.mouse.move(395,222)
            shot('hover',0,-.21)
            load('released')
            shot('released',.55,.35,35)
            load('loaded')
            shot('contact',2.4,-.26,56)
            shot('load',1.1,.23,49)
            pairs()
            pan()
    browser.close()
