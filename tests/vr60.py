"""The spacewalk in a simulated headset: pictures of each eye, and frame times.
node build.mjs --qa, node tests/vr60-worlds.mjs, then
python tests/vr60.py pictures [--soft] [--size 640x684]
python tests/vr60.py timing [--size 2064x2208] [--secs 6]

--size is the recommended size of one eye. The game draws 80 % of it.
--soft runs both graphics APIs on the CPU, for a container without a GPU.
No tracking, lens correction, video link or real display is involved.
"""
import argparse, base64, json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument('what', choices=['pictures', 'timing'])
args.add_argument('--html', default='play/qa.html')
args.add_argument('--out', default='logs/vr60')
args.add_argument('--size', default='2064x2208')
args.add_argument('--secs', type=float, default=6)
args.add_argument('--soft', action='store_true')
args.add_argument('--scenes', nargs='+', default=['first', 'base'])
args.add_argument('--levels', nargs='+', default=['vr', 'ultra', 'photoreal'], help='a preset, or a changed one such as photoreal:aa=2,reach=8')
args.add_argument('--grid', type=float, help='fixed grid of the rays instead of the automatic one')
args.add_argument('--name', default='timing')
args.add_argument('--look', type=float, nargs=2, default=[.12, 0], help='heading and pitch of the head')
opt = args.parse_args()
width, height = map(int, opt.size.split('x'))
out = Path(opt.out)
# Enter a world outside in the suit, facing the base.
ENTER = """async([w,level,az,changes])=>{
 if(fakeHeadset.session&&!fakeHeadset.session.ended){await fakeHeadset.session.end();rtScene.renderer.setAnimationLoop(null)}
 lab.cmd('close');if(lab.u.observe)lab.cmd('resetCam')
 for(const k of Object.keys(lab.w))delete lab.w[k];Object.assign(lab.w,w)
 lab.cmd('m:base');lab.render(9);lab.quality(level,changes);lab.u.graphics.cap=0
 lab.cmd('helmet');Object.assign(lab.u,{az,alt:-.08})
 lab.adapt(40);lab.adapt(40)
 return [lab.u.observe,!!lab.u.helmet]}"""
READY = "async()=>{while(!rtLight.state.ready&&!rtLight.failed){lab.adapt(0);await new Promise(r=>setTimeout(r,20))}return [rtLight.state.ready,rtLight.state.error]}"
START = """async([mode,grid])=>{
 const S=fakeHeadset;S.manual=mode==='manual';S.times=[];S.steps=[]
 lab.cmd('xr')
 while(!S.session||S.session.ended||!lab.u.helmet||!rtScene.renderer.xr.isPresenting||lab.waiting)await new Promise(r=>setTimeout(r,5))
 rtLight.state.dynamic=!grid
 let before=performance.now()
 rtScene.renderer.setAnimationLoop(()=>{
  const a=performance.now()
  // Entering chooses a grid of its own, so ask again for a fixed one.
  if(grid)rtLight.state.scale=grid
  // Pictures come from a stopped clock with settled exposure.
  if(S.manual)return lab.adapt(.2)
  lab.benchmark(Math.min(.2,(a-before)/1000),a);S.steps.push(performance.now()-a);S.times.push(a);before=a})
 while(!rtScene.renderer.xr.isPresenting)await new Promise(r=>setTimeout(r,5))}"""
rows = {}


def save(page, name):
    for eye in (0, 1):
        data = page.evaluate('e=>fakeHeadset.picture(e)', eye)
        (out / f'{name}-{"LR"[eye]}.png').write_bytes(base64.b64decode(data.split(',')[1]))


with sync_playwright() as sw:
    flags = ['--enable-webgl', '--ignore-gpu-blocklist']
    flags += ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-unsafe-swiftshader', '--enable-features=Vulkan'] if opt.soft else \
        ['--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit']
    b = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'), headless=not os.getenv('HEADED'), args=flags)
    page = b.new_page(viewport=dict(width=640, height=360) if opt.soft else dict(width=1280, height=720), offline=True, locale='ja-JP')
    page.set_default_timeout(600000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:400]))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' or 'Ray tracing' in m.text else None)
    page.add_init_script(path='tests/fake-headset.js')
    page.add_init_script(f'Object.assign(fakeHeadset,{{width:{width},height:{height}}})')
    if opt.soft:
        page.add_init_script(path='tests/soft-gpu.js')
    page.goto(Path(opt.html).resolve().as_uri() + '?manual')
    page.wait_for_function('()=>!!window.lab')
    for scene in opt.scenes:
        world = json.loads((out / (scene + '.json')).read_text(encoding='utf8'))
        for level in opt.levels:
            name = scene + '-' + level.replace(':', '-').replace(',', '-').replace('=', '')
            level, _, rest = level.partition(':')
            changes = {k: int(v) for k, v in (x.split('=') for x in rest.split(',') if x)}
            assert page.evaluate(ENTER, [world, level, opt.look[0], changes]) == ['eva', True]
            if level == 'photoreal':
                ready, error = page.evaluate(READY)
                assert ready, error
                t = page.evaluate("async()=>{const t=performance.now();lab.u.helmet.headset=true;await lab.prepareView();return Math.round(performance.now()-t)}")
                print(name, 'prepared in', t, 'ms', flush=True)
            if opt.what == 'pictures':
                page.evaluate("p=>{fakeHeadset.pose=()=>({yaw:0,pitch:p,x:0,y:0,z:0})}", opt.look[1])
                page.evaluate(START, ['manual', opt.grid or .24])
                page.evaluate("""async n=>{for(let i=0;i<n;i++){fakeHeadset.step();do await new Promise(r=>setTimeout(r,20));while(window.softPending)}}""", 14)
                # Reading back must follow a draw in the same task.
                page.evaluate('()=>fakeHeadset.step()')
                save(page, name)
                print(name, page.evaluate('()=>[rtScene.renderer.xr.isPresenting,rtLight.state.scale,rtLight.state.uniforms.rayMode.value]'), flush=True)
            else:
                page.evaluate("()=>{fakeHeadset.pose=t=>({yaw:.5*Math.sin(1.6*t),pitch:.12*Math.sin(1.1*t),x:.03*Math.sin(t),y:.02*Math.sin(1.7*t),z:0})}")
                page.evaluate(START, ['free', opt.grid])
                rows[name] = r = page.evaluate("""async secs=>{
                  const S=fakeHeadset,wait=ms=>new Promise(r=>setTimeout(r,ms)),q=(a,f)=>+[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*f))]?.toFixed(2)
                  while(S.times.length<3)await wait(5)
                  const first=S.times.slice(0,3).map((t,i)=>+S.steps[i]?.toFixed(0))
                  await wait(4000);S.times.length=S.steps.length=0;if(rtLight.state.log)rtLight.state.log.length=0
                  await wait(secs*1000)
                  const gaps=S.times.slice(1).map((t,i)=>t-S.times[i]),{state}=rtLight,mean=k=>{const a=(state.log||[]).map(x=>x[k]).filter(Number.isFinite);return a.length?+(a.reduce((x,y)=>x+y)/a.length).toFixed(2):null}
                  const gl=S.gl
                  return {fps:+(1000*gaps.length/(S.times.at(-1)-S.times[0])).toFixed(1),frame:{p50:q(gaps,.5),p95:q(gaps,.95),max:q(gaps,1)},cpu:{p50:q(S.steps,.5),p95:q(S.steps,.95)},
                   entering:first,eye:[S.layer.w,S.layer.h],calls:rtScene.renderer.info.render.calls,
                   rays:Object.fromEntries(['visible','temporal','spatial','classify','penumbra','total','raster','edge'].map(k=>[k,mean(k)])),grid:state.scale,trees:+state.cpu?.toFixed(2),samples:(state.log||[]).length,
                   gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
                }""", opt.secs)
                print(name, json.dumps(r), flush=True)
            assert not errors, errors[:3]
    b.close()
if rows:
    (out / (opt.name + '.json')).write_text(json.dumps(rows, indent=1), encoding='utf8')
print('PASS 60 · the simulated headset shows both eyes')
