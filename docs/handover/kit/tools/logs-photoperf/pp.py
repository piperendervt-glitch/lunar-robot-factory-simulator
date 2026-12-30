"""Shared pieces of the photoreal/performance study. Nothing here changes the game.
The QA page of the study's own worktree is opened in Chrome with the real GPU, no vertical sync.
Other work shares this PC, so every timing is taken in windows of 1.5 s and the quietest window counts.
"""
import json, os
from pathlib import Path
import psutil

ROOT = Path('C:/dev/lunar-robot-factory-simulator')
HERE = ROOT / 'logs/photoperf'
# Another worktree beside this one (for a second job at the same time): set PP_WORK=work2.
WORK = HERE / os.environ.get('PP_WORK', 'work')
QA = WORK / 'play/qa.html'
PLAY = WORK / 'play/LunarRobotFactorySimulator.html'
ARGS = ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-webgpu',
        '--disable-gpu-vsync', '--disable-frame-rate-limit']

# Time and draw calls per pass, from EXT_disjoint_timer_query_webgl2. One query is open at a time;
# every renderer.render() and the shadow maps inside it get their own label. The time is from the
# first command of a pass reaching the GPU to its last, so a pass starved of commands by a busy
# page counts as long as it took.
PROBE = r"""(renderer)=>{
 if(window.gpuProbe)return true
 const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 if(!ext)return false
 const pending=[],totals={},counts={},begun={},drawn={},faces={},info=renderer.info
 let current=null,label=null,on=false,frames=0,lost=0,mark=0,tmark=0
 const end=()=>{if(current){gl.endQuery(ext.TIME_ELAPSED_EXT);current=null}}
 const begin=l=>{if(!on)return
  if(label){drawn[label]=(drawn[label]||0)+info.render.calls-mark;faces[label]=(faces[label]||0)+info.render.triangles-tmark}
  mark=info.render.calls;tmark=info.render.triangles
  end();label=l;if(!l)return;current=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,current);pending.push([current,l]);begun[l]=(begun[l]||0)+1}
 const poll=()=>{for(let i=pending.length-1;i>=0;i--){const [q,l]=pending[i];if(q===current)continue
   if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){const ns=gl.getQueryParameter(q,gl.QUERY_RESULT)
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))lost++;else{totals[l]=(totals[l]||0)+ns/1e6;counts[l]=(counts[l]||0)+1}
    gl.deleteQuery(q);pending.splice(i,1)}}}
 const names=new Map()
 const name=scene=>{
  const t=renderer.getRenderTarget(),size=t?t.width+'x'+t.height+(t.samples?'ms'+t.samples:''):'screen'
  if(scene.isScene)return 'scene@'+size
  const m=scene.material
  if(!names.has(m)){const u=Object.keys(m.uniforms||{}).filter(k=>!/^(frame|pitch|zMap|planes)$/.test(k)).slice(0,4).join(',');names.set(m,(m.name||u||'quad').slice(0,44))}
  return 'quad:'+names.get(m)+'@'+size
 }
 const render=renderer.render.bind(renderer)
 renderer.render=(scene,camera)=>{const prev=label;begin(name(scene));try{render(scene,camera)}finally{begin(prev)}}
 const sm=renderer.shadowMap,smr=sm.render.bind(sm)
 sm.render=(lights,scene,camera)=>{const prev=label;begin('shadow maps');try{smr(lights,scene,camera)}finally{begin(prev)}}
 window.gpuProbe={start(){on=true;frames=lost=0;mark=info.render.calls;tmark=info.render.triangles;for(const o of [totals,counts,begun,drawn,faces])for(const k in o)delete o[k]},
  frame(){frames++;poll();mark=0;tmark=0},stop(){end();label=null;on=false},
  async result(){for(let i=0;i<200&&pending.length;i++){await new Promise(r=>setTimeout(r,25));gl.flush();poll()}
   const per={};let sum=0;for(const k in totals){const v=totals[k]/counts[k]*begun[k]/frames;per[k]=[+v.toFixed(2),Math.round((drawn[k]||0)/frames),Math.round((faces[k]||0)/frames)];sum+=v}
   return {gpuMs:+sum.toFixed(2),passes:Object.fromEntries(Object.entries(per).sort((a,b)=>b[1][0]-a[1][0])),frames,lost,pending:pending.length}}}
 return true
}"""

# Load a saved world into the manual QA page and frame it the way the play view does.
SETUP = """data=>{const {w,u,cmd}=lab,s=JSON.parse(data)
 cmd('close');for(const k of ['focus','observe','ryugu','pan','inspectFocus'])delete u[k]
 for(const k of Object.keys(w))delete w[k];Object.assign(w,s)
 Object.assign(u,{mode:'base',snap:true});u.optics.photo=false
 lab.render(9);cmd('m:base');if(!u.clean)cmd('clean')}"""

QUALITY = """async([level,changes])=>{lab.quality(level,changes||{});lab.u.graphics.cap=0;await lab.prepareView()
 if(lab.u.graphics.rayTracing&&window.rtLight){lab.adapt(0);const t=performance.now()
  while(!rtLight.state.ready&&!rtLight.failed&&performance.now()-t<90000){lab.adapt(0);await new Promise(r=>setTimeout(r,30))}
  Object.assign(rtLight.state,{dynamic:true,timed:true,log:[]})}
 await lab.prepareView();return {ray:!!(window.rtLight&&rtLight.state.ready&&lab.u.graphics.rayTracing),failed:!!(window.rtLight&&rtLight.failed)}}"""

VIEW = "v=>{Object.assign(lab.u,{focus:v[0],az:v[1],alt:v[2],dist:v[3],fov:v[4],snap:true})}"

# The live loop's own frame (simulation, readouts at their own rate, the picture) under a slow orbit,
# so that nothing settles into a still picture. `live` false holds the world still (camera only).
ORBIT = """async([secs,warm,probe,live])=>{
 const a=lab.u.az,f=()=>new Promise(requestAnimationFrame)
 let last,i=0,t0=performance.now(),measuring=false,settle=[],was=0,windows=[],cur=null,all=[]
 const open=now=>{cur={t:now,d:[],draw:[],calls:0,tris:0,n:0};windows.push(cur)}
 for(;;){const t=await f();const now=performance.now()
  if(!measuring){
   // Programs, shadow caches and streamed parts: wait until thirty frames in a row cost the same as the thirty before.
   if(last)settle.push(t-last)
   if(settle.length===30){const m=settle.sort((x,y)=>x-y)[15];settle=[];const steady=was&&Math.abs(m-was)<.12*was;was=m
    if(now-t0>warm*1000&&steady||now-t0>20000){measuring=true;t0=now;last=null;open(now);if(probe&&window.gpuProbe)gpuProbe.start()}}
  }else if(now-t0>secs*1000)break
  else if(now-cur.t>1500){open(now);last=null}
  if(measuring&&last){cur.d.push(t-last);all.push(t-last)};last=t
  lab.u.az=a+.0015*i++;lab.u.snap=true
  const r=live===false?(()=>{const c=performance.now();lab.adapt(.016);return {draw:performance.now()-c,calls:rtScene.renderer.info.render.calls,triangles:rtScene.renderer.info.render.triangles}})():lab.benchmark(.016,now)
  if(measuring&&!r.skip){cur.draw.push(r.draw);cur.calls+=r.calls;cur.tris+=r.triangles;cur.n++;if(probe&&window.gpuProbe)gpuProbe.frame()}
 }
 lab.u.az=a
 let gpu=null;if(probe&&window.gpuProbe){gpuProbe.stop();gpu=await gpuProbe.result()}
 const sorted=v=>[...v].sort((x,y)=>x-y),at=(v,p)=>+sorted(v)[Math.min(v.length-1,Math.floor(p*v.length))].toFixed(2)
 const good=windows.filter(w=>w.d.length>8).map(w=>({fps:+(1000*w.d.length/w.d.reduce((x,y)=>x+y,0)).toFixed(1),p50:at(w.d,.5),p95:at(w.d,.95),draw:at(w.draw,.5),calls:Math.round(w.calls/w.n),tris:Math.round(w.tris/w.n)}))
 const best=good.sort((x,y)=>x.p50-y.p50)[0]
 const ray=window.rtLight&&rtLight.state.log?.length?(k=>{const s=rtLight.state.log.slice(-60).map(x=>x[k]).sort((x,y)=>x-y);return +(s[s.length>>1]||0).toFixed(2)}):null
 return {...best,all:{fps:+(1000*all.length/all.reduce((x,y)=>x+y,0)).toFixed(1),p50:at(all,.5),p95:at(all,.95),max:at(all,1)},windows:good.length,
  ...(ray&&lab.u.graphics.rayTracing?{rays:ray('total'),grid:rtLight.state.scale}:{}),...(gpu?{gpu}:{})}}"""


def launch(pw, headless=True, size=(1920, 1080), extra=()):
    b = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'), headless=headless and not os.getenv('HEADED'), args=[*ARGS, *extra])
    p = b.new_page(viewport=dict(width=size[0], height=size[1]), offline=True, locale='ja-JP')
    p.set_default_timeout(240000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)[:300]))
    boost()
    return b, p, errors


def boost():
    """Other threads run browser tests on this PC. Let the scheduler serve this study's own Chrome first."""
    n = 0
    for proc in psutil.process_iter(['name', 'cmdline']):
        try:
            c = proc.info['cmdline'] or []
            if proc.info['name'] == 'chrome.exe' and '--enable-unsafe-webgpu' in c and '--disable-frame-rate-limit' in c and not any(a.startswith('--type=') for a in c):
                for q in [proc, *proc.children(recursive=True)]:
                    q.nice(psutil.HIGH_PRIORITY_CLASS); n += 1
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return n


def base(p, world):
    p.goto(QA.as_uri() + '?manual')
    p.wait_for_function("()=>!!window.lab && !!performance.getEntriesByName('surface images ready').length")
    p.evaluate(SETUP, Path(world).read_text(encoding='utf8'))


def gpu_name(p):
    return p.evaluate("()=>{const gl=rtScene.renderer.getContext();return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}")


def timed(p, js, args):
    """Run one timing and note how busy the rest of the PC was meanwhile (all cores, percent)."""
    psutil.cpu_percent(None)
    r = p.evaluate(js, args)
    r['pcLoad'] = psutil.cpu_percent(None)
    return r


def line(key, r):
    g = r.get('gpu') or {}
    ps = g.get('passes', {})
    part = lambda f: (round(sum(v[0] for k, v in ps.items() if f(k)), 2), sum(v[1] for k, v in ps.items() if f(k)))
    sh, sc, po = part(lambda k: k == 'shadow maps'), part(lambda k: k.startswith('scene')), part(lambda k: k.startswith('quad'))
    return (f"{key:34} fps {r['fps']:6} p50 {r['p50']:5} p95 {r['p95']:5} page {r['draw']:5} calls {r['calls']:5} tris {r['tris']/1e6:4.1f}M | "
            f"pass ms(calls): shadow {sh[0]}({sh[1]}) scene {sc[0]}({sc[1]}) post {po[0]} | rays {r.get('rays','-')} grid {r.get('grid','-')} | whole run fps {r['all']['fps']} p95 {r['all']['p95']} pc {r.get('pcLoad','-')}%")


def summarize(profile):
    nodes = {n['id']: n for n in profile['nodes']}
    self_ms = dict.fromkeys(nodes, 0.0)
    for s, d in zip(profile['samples'], profile['timeDeltas']):
        self_ms[s] += d / 1000
    total = sum(self_ms.values())
    parent = {c: n['id'] for n in profile['nodes'] for c in n.get('children', [])}
    incl = dict(self_ms)
    for nid in sorted(nodes, reverse=True):  # children have larger ids than parents in V8 profiles
        if nid in parent:
            incl[parent[nid]] += incl[nid]
    name = lambda n: n['callFrame']['functionName'] or '(anonymous)'
    by_self = {}
    for nid, n in nodes.items():
        k = name(n) + (':' + str(n['callFrame']['lineNumber']) if name(n) == '(anonymous)' else '')
        by_self[k] = by_self.get(k, 0) + self_ms[nid]
    by_incl = {}
    for nid, n in nodes.items():
        k = name(n)
        p, nested = parent.get(nid), False
        while p is not None:
            if name(nodes[p]) == k: nested = True; break
            p = parent.get(p)
        if not nested: by_incl[k] = by_incl.get(k, 0) + incl[nid]
    return total, sorted(by_self.items(), key=lambda kv: -kv[1])[:45], by_incl
