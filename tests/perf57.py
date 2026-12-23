"""Frame times on developed bases, played live through the simulation worker.
node build.mjs --qa, node tests/perf57-worlds.mjs, then
python tests/perf57.py NAME [--html play/qa.html] [--secs 6] [--quality medium]
Add --stub to leave out the draw calls: the page's own work without a GPU.
"""
import argparse, json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__)
args.add_argument('name')
args.add_argument('--html', default='play/qa.html')
args.add_argument('--worlds', default='logs/perf57')
args.add_argument('--secs', type=float, default=6)
args.add_argument('--quality', default='medium')
args.add_argument('--stub', action='store_true')
args.add_argument('--scenes', nargs='+', default=['arrival', 'arrival+production', 'dig', 'dig+production', 'arrival++100'])
opt = args.parse_args()
STUB = """(()=>{const P=WebGL2RenderingContext.prototype
for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])P[k]=function(){}
})()"""
rows = {}
with sync_playwright() as sw:
    # No vertical sync: frame times are the machine's, not the display's.
    b = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'), headless=not os.getenv('HEADED'), args=[
        '--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'])
    page = b.new_page(viewport=dict(width=1920, height=1080), offline=True, locale='ja-JP')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if opt.stub:
        page.add_init_script(STUB)
    page.goto(Path(opt.html).resolve().as_uri() + '?manual')
    page.wait_for_function('()=>!!window.lab', timeout=90000)
    for scene in opt.scenes:
        world, cmd, speed = (scene.split('+') + ['', ''])[:3]
        page.evaluate("""([w,cmd,speed,quality])=>{lab.cmd('close');for(const k of Object.keys(lab.w))delete lab.w[k];Object.assign(lab.w,w)
          lab.cmd('m:base');lab.render(9);lab.cmd('gPreset:'+quality);lab.cmd('close');lab.u.graphics.cap=0
          Object.assign(lab.u,{snap:true,mode:'base'});lab.adapt(40);lab.adapt(40);lab.cmd('speed:'+(speed||1));if(cmd)lab.cmd(cmd)}""",
          [json.loads((Path(opt.worlds) / (world + '.json')).read_text(encoding='utf8')), cmd, speed, opt.quality])
        # Compile programs, stream textures and store the first save.
        r = page.evaluate("""async secs=>{
          const raf=()=>new Promise(r=>requestAnimationFrame(r)),frame=[],work=[]
          let prev=performance.now(),t0=prev,c0
          for(let measuring=false;;){
           await raf()
           const a=performance.now()
           if(!measuring&&a-t0>3000){measuring=true;t0=a;c0=lab.w.t;frame.length=work.length=0}
           else if(measuring&&a-t0>secs*1000)break
           else frame.push(a-prev)
           lab.benchmark((a-prev)/1000,a);prev=a
           work.push(performance.now()-a)
          }
          const wall=performance.now()-t0,n=frame.length,q=(a,f)=>+[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*f))].toFixed(2)
          const gl=document.querySelector('#surface').getContext('webgl2')
          return {fps:+(n/wall*1000).toFixed(1),frame:{p50:q(frame,.5),p95:q(frame,.95),p99:q(frame,.99),max:q(frame,1)},
           work:{p50:q(work,.5),p95:q(work,.95),p99:q(work,.99),max:q(work,1)},over33:frame.filter(v=>v>33.4).length,
           game:+((lab.w.t-c0)/wall*1000).toFixed(2),cuts:lab.w.terrain.rev,modal:lab.modal,
           gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
        }""", opt.secs)
        assert not errors, errors[:2]
        rows[scene] = r
        print(scene, json.dumps(r), flush=True)
    b.close()
out = Path(opt.worlds) / (opt.name + '.json')
out.write_text(json.dumps(rows, indent=1), encoding='utf8')
