"""python tests/hardware-performance.py before|after [high|low|...] after hardware-worlds.mjs.
Measure the current QA build. No use of RAF or the game frame cap in the throughput pass.
"""
import json, math, os, runpy, statistics, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

fixture = runpy.run_path(str(Path(__file__).with_name('hardware-shots.py')))
root, scenes, setup = (fixture[k] for k in ['root','scenes','setup'])
cases = ['base','rover','reactor','ice','warp','builder','supply','stone']
if os.getenv('HW_CASES'):
    # Optional camera fixtures use the same warm-up, clock and GPU queries.
    cases = json.loads((root/os.environ['HW_CASES']).read_bytes())
    scenes.update(cases)
prefix, quality = sys.argv[1], (sys.argv[2:] or ['high'])[0]
test = """async ({rate,n})=>{
  const gl=document.querySelector('#surface').getContext('webgl2')
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const raf=()=>new Promise(r=>requestAnimationFrame(r))
  const clock=lab.w.t, rows=[], queries=[]
  const cap=lab.u.graphics.cap
  lab.u.graphics.cap=0
  let last,t,begin,now
  // Static world, one complete draw per call. The final synchronous pixel
  // read forces completion even where privacy settings disable GPU timers.
  function drain(){
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    if(gl.getError())throw Error('WebGL readback')
  }
  for(let i=0;i<15;i++)lab.benchmark(0)
  drain()
  if(ext)gl.getParameter(ext.GPU_DISJOINT_EXT)
  begin=performance.now()
  for(let i=0;i<n;i++){
    if(ext){
      const q=gl.createQuery()
      queries.push(q);gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
    }
    const tick=lab.benchmark(0)
    if(tick.skip)throw Error('cap')
    if(ext)gl.endQuery(ext.TIME_ELAPSED_EXT)
  }
  drain()
  const elapsed=performance.now()-begin
  if(lab.w.t!==clock)throw Error('Changed static world')
  let gpu=[]
  if(ext){
    for(let i=0;i<30&&!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE);i++)await raf()
    if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&queries.every(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)))
      gpu=queries.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
    queries.forEach(q=>gl.deleteQuery(q))
  }
  lab.u.graphics.cap=cap
  lab.cmd('speed:'+rate)
  last=await raf()
  let prev
  for(let i=-15;i<=n;){
    now=await raf()
    const start=performance.now()
    const tick=lab.benchmark((now-last)/1000,now)
    last=now
    if(tick.skip)continue
    if(i===0)t=lab.w.t
    if(i>0)rows.push({...prev,ms:start-begin})
    prev=tick;begin=start;i++
  }
  while(lab.busy)await raf()
  for(const l of lab.w.lines||[])for(const cart of l.carts){
    if(!Number.isFinite(cart.s)||!Number.isFinite(l.tare))throw Error('Invalid cart state')
  }
  return {clock,rate,rows,elapsed,gpu,ext:!!ext,seconds:lab.w.t-t,level:lab.u.graphics.level}
}"""

with sync_playwright() as sw:
    b=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    page=b.new_page(viewport={'width':1280,'height':720})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto(Path(os.getenv('QA_HTML','play/qa.html')).resolve().as_uri()+'?manual')
    page.wait_for_function("()=>performance.getEntriesByName('surface images ready').length>0")
    gpu=page.evaluate("""()=>{
      const gl=document.querySelector('#surface').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }""")
    n=int(os.getenv('HW_FRAMES','60'))
    lines=[f'{gpu} / Edge {b.version} / 1280x720 / {quality} / n={n}','',
           '|Scene|p50 ms|p95 ms|Calls|Triangles|Uncapped fps|GPU p50 ms|',
           '|---|---:|---:|---:|---:|---:|---:|']
    print(lines[0],flush=True)
    raw={}
    for name in cases:
        w=json.loads((root/(scenes[name][0]+'.json')).read_bytes())
        page.evaluate("""w=>{
         lab.cmd('close')
         for(const k of Object.keys(lab.w))delete lab.w[k]
         Object.assign(lab.w,w);lab.cmd('m:base');lab.render(9)
        }""",w)
        page.evaluate(setup(name,quality))
        result=page.evaluate(test,dict(n=n,rate=1000 if name=='warp' else 1))
        assert not errors,errors[:2]
        assert result['level']==quality
        raw[name]=result
        rows=result['rows']
        frames=sorted(row['ms'] for row in rows)
        median=lambda k:statistics.median(row[k] for row in rows)
        p95=frames[math.ceil(.95*len(frames))-1]
        direct=f"{statistics.median(result['gpu']):.3f}" if result['gpu'] else '-'
        line=f"|{name}|{median('ms'):.2f}|{p95:.2f}|{median('calls'):g}|{median('triangles'):.0f}|{1000*n/result['elapsed']:.1f}|{direct}|"
        lines.append(line)
        print(line,flush=True)
    file=root/(prefix+'-'+quality)
    file.with_suffix('.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
    file.with_suffix('.json').write_text(json.dumps(raw),encoding='utf8')
    b.close()
