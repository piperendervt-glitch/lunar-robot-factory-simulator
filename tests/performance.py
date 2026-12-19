"""From repo root, node build.mjs --qa then python tests/performance.py before --shots --rates.
For the presets use python tests/performance.py final --quality low medium high ultra.
"""
import argparse, json, math, os, statistics, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path('logs/visual17')
root.mkdir(parents=True, exist_ok=True)
args = argparse.ArgumentParser(description=__doc__)
args.add_argument('name')
args.add_argument('--shots', action='store_true')
args.add_argument('--rates', action='store_true')
args.add_argument('--haul', action='store_true', help='Use the live 500 m reactor haul for all five playback rates')
args.add_argument('--quality', nargs='+', default=['default'])
args.add_argument('--count', type=int, default=60)
opt = args.parse_args()
cache = root/'worlds.json'
if not cache.exists() or not cache.stat().st_size:
    cache.write_bytes(subprocess.check_output(['node','tests/visual-worlds.mjs']))
worlds = json.loads(cache.read_bytes())
if opt.haul:
    worlds['haul']=json.loads(subprocess.check_output(['node','tests/visual-worlds.mjs','--haul']))
for key,w in worlds.items():
    (root/(key+'.json')).write_text(json.dumps(w), encoding='utf8')

scenes = [
    ('base','base',dict(az=.4,alt=.28,dist=19.5)),
    ('rover','drive',dict(mode='drive',az=2.15,alt=.265,dist=3.5)),
    ('reactor','remote',dict(outpost=dict(x=-300,y=-400),az=.86,alt=.24,dist=21)),
    ('ice','base',dict(outpost=dict(x=28,y=-42),az=-2.35,alt=.32,dist=12)),
    ('warp','base',dict(az=.4,alt=.28,dist=19.5))]
if opt.rates:
    scenes += [(str(s)+'x','base',scenes[0][2]) for s in (1,10,100,10000)]
if opt.haul:
    scenes = [(str(s)+'x','haul',scenes[0][2]) for s in (1,10,100,1000,10000)]

def setup(scene, quality):
    name,world,opts=scene
    rate = 1000 if name=='warp' else int(name[:-1]) if name.endswith('x') else 1
    return f"""()=>{{
      lab.cmd('close');lab.cmd('m:base')
      if ('{quality}'!=='default') lab.cmd('gPreset:{quality}')
      lab.cmd('close');lab.cmd('speed:{rate}')
      Object.assign(lab.u,{json.dumps(opts)},{{snap:true}})
      lab.render(9);lab.adapt(40)
    }}"""

measure = """async count=>{
 const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 let rows=[],previous=await raf(),t,started,physics=0,record
 for(let i=-15;i<=count;){
   const now=await raf(),clock=performance.now()
   const tick=lab.benchmark((now-previous)/1000,now)
   previous=now
   physics+=tick.physics
   if(tick.skip)continue
   if(i===0)t=lab.w.t
   if(i>0)rows.push({...record,physics,ms:clock-started})
   started=clock;record=tick;physics=0;i++
 }
 return {rows,seconds:lab.w.t-t,rate:lab.speed,worker:lab.worker,preset:lab.u.graphics?.level}
}"""
with sync_playwright() as sw:
    browser=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','msedge'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    page=browser.new_page(viewport=dict(width=1280,height=720))
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    page.wait_for_function("()=>performance.getEntriesByName('surface images ready').length>0")
    gpu=page.evaluate("""()=>{
      const gl=document.querySelector('#surface').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    lines=[gpu+' · Edge '+browser.version+' · 1280×720 · n='+str(opt.count),'',
           '|Preset|Scene|p50 ms|p95 ms|Calls|Triangles|Physics ms|Draw ms|Speed ×|',
           '|---|---|---:|---:|---:|---:|---:|---:|---:|']
    print(lines[0].replace('·','/'),flush=True)
    raw={}
    for quality in opt.quality:
        for scene in scenes:
            name,key,_=scene
            page.evaluate("w=>{lab.cmd('close');for(const k of Object.keys(lab.w))delete lab.w[k];Object.assign(lab.w,w);lab.render(9)}",worlds[key])
            page.evaluate(setup(scene,quality))
            result=page.evaluate(measure,opt.count)
            assert not errors,errors[:2]
            assert quality=='default' or result['preset']==quality
            assert result.get('worker') is not False
            raw[quality+'-'+name]=result
            rows=result['rows']
            frames=sorted(row['ms'] for row in rows)
            median=lambda k:statistics.median(row[k] for row in rows)
            mean=lambda k:statistics.mean(row[k] for row in rows)
            p95=frames[math.ceil(.95*len(frames))-1]
            speed=result['seconds']*1000/sum(frames)
            line=f"|{quality}|{name}|{median('ms'):.2f}|{p95:.2f}|{median('calls'):g}|{median('triangles'):.0f}|{mean('physics'):.3f}|{mean('draw'):.3f}|{speed:.2f}|"
            lines.append(line)
            print(line,flush=True)
    (root/(opt.name+'.md')).write_text('\n'.join(lines)+'\n',encoding='utf8')
    (root/(opt.name+'.json')).write_text(json.dumps(raw),encoding='utf8')
    browser.close()
if opt.shots:
    for q in opt.quality:
        steps=[]
        for scene in scenes[:5]:
            label='-'.join([opt.name,q,scene[0]])
            # Same world tick even if the achieved display rates differ.
            advance='lab.run(1000);' if scene[0]=='warp' else ''
            steps.append(dict(world=scene[1],js=f"()=>{{({setup(scene,q)})();{advance}lab.cmd('clean');lab.adapt(40);return lab.w.t}}",shot=label))
            steps.append(dict(js="()=>{if(lab.u.clean)lab.cmd('clean')}"))
        subprocess.run([sys.executable,'tests/shot.py',str(root),json.dumps(steps)],check=True)
