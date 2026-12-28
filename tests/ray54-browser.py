"""Offline Chrome checks of the ray tracer on the real scene. Run from the repo root.

hits      Distance of every primary ray against the rasterised surface.
fallback  Without WebGPU, photoreal draws exactly what it did before.
history   A cut, a turning camera and a running world leave no undefined pixel,
          and the mission is the same bytes as without ray tracing.
"""
import json
import runpy
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

views = runpy.run_path('tests/photo49-scenes.py')
HITS = """async([w,h])=>{
 const {renderer,scene,cam,T,rayDevice,RayScene,probe,opaque}=rtScene
 scene.updateMatrixWorld(true)
 const device=await rayDevice(),errors=[]
 device.onuncapturederror=e=>errors.push(e.error.message.slice(0,300))
 const rays=new RayScene(device);rays.update(scene)
 const {data}=await probe(device,rays,{camera:cam,sun:[0,0,1],width:w,height:h,kind:'primary',repeat:1})
 const m=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`varying vec3 q;void main(){vec4 p=vec4(position,1.);
  #ifdef USE_INSTANCING
  p=instanceMatrix*p;
  #endif
  p=modelViewMatrix*p;q=p.xyz;gl_Position=projectionMatrix*p;}`,fragmentShader:'varying vec3 q;void main(){gl_FragColor=vec4(length(q),0.,0.,1.);}'})
 const hidden=[];scene.traverseVisible(o=>{if((o.isMesh||o.isSprite||o.isPoints||o.isLine)&&!opaque(o))hidden.push(o)})
 for(const o of hidden)o.layers.disableAll()
 const t=new T.WebGLRenderTarget(w,h,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const bg=scene.background,shadows=renderer.shadowMap.autoUpdate,c=renderer.getClearColor(new T.Color()),a=renderer.getClearAlpha()
 cam.clearViewOffset();scene.background=null;scene.overrideMaterial=m;renderer.shadowMap.autoUpdate=false
 renderer.setRenderTarget(t);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,cam)
 const px=new Float32Array(4*w*h);renderer.readRenderTargetPixels(t,0,0,w,h,px)
 scene.overrideMaterial=null;scene.background=bg;renderer.setClearColor(c,a);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=shadows
 for(const o of hidden)o.layers.enable(0)
 let both=0,far=0,missed=0,extra=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const r=px[4*((h-1-y)*w+x)],d=data[4*(y*w+x)]
  if(r>1380||d>1380)continue
  if(r>0&&d>0){both++;if(Math.abs(r-d)>.01*r)far++}else if(r>0)missed++;else if(d>0)extra++
 }
 device.destroy()
 return {both,far,missed,extra,errors,stats:rays.stats}
}"""
SHOT = """()=>{lab.adapt(0);const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight
 c.getContext('2d').drawImage(document.querySelector('#surface'),0,0,c.width,c.height);return c.toDataURL()}"""
READY = "async()=>{while(!rtLight.state.ready&&!rtLight.failed){lab.adapt(0);await new Promise(requestAnimationFrame)}return rtLight.state.ready}"


def open_page(browser, gpu=True):
    page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=1920, height=1080))
    page.set_default_timeout(180000)
    page.problems = []
    page.on('pageerror', lambda e: page.problems.append(str(e)[:400]))
    if not gpu:
        page.add_init_script("Object.defineProperty(Navigator.prototype,'gpu',{get:()=>undefined})")
    page.goto(Path('play/qa.html').resolve().as_uri() + '?manual')
    page.wait_for_function("()=>!!window.lab && !!performance.getEntriesByName('surface images ready').length")
    return page


def level(page, scene, on):
    page.evaluate("on=>lab.quality('photoreal',{rayTracing:on})", on)
    views['refresh'](page, scene)
    page.evaluate('()=>lab.adapt(0)')


def hits(browser):
    page = open_page(browser)
    for scene in ('rover', 'base-close'):
        views['setup'](page, scene)
        level(page, scene, False)
        r = page.evaluate(HITS, [1920, 1080])
        print(scene, {k: v for k, v in r.items() if k != 'stats'}, flush=True)
        assert not r['errors'] and r['both'] > 1.5e6
        # Outlines may fall on either side of a pixel centre.
        assert r['far'] + r['missed'] + r['extra'] < 2e-4 * r['both']
    assert not page.problems, page.problems
    page.close()
    print('PASS 54 · ray hits match the rasterised surfaces of a clean and a developed base')


def settled(page, on):
    # A resting view averages frames that each look through another point of the
    # pixel, so a picture depends on how many frames came before it. Start the
    # average again, draw a fixed number, and repeat until late images are in.
    # The folds, soil tiles and rock scans are made by workers and arrive late.
    # A change of level asks for some of them again, so wait for a quiet spell
    # and start the average with one frame of another antialiasing instead.
    level(page, 'rover', on)
    page.evaluate("()=>{window.asked=performance.now()}")
    page.wait_for_function("""()=>{lab.adapt(0)
     const marks=['folds ready','soil tiles ready','scan materials ready','rock scans ready'].map(name=>performance.getEntriesByName(name).at(-1))
     return marks.every(Boolean)&&performance.now()-Math.max(asked,...marks.map(m=>m.startTime))>2500}""", polling=200)
    last = None
    for _ in range(6):
        page.evaluate("on=>{lab.quality('photoreal',{rayTracing:on,aa:4});lab.adapt(0)}", on)
        level(page, 'rover', on)
        page.evaluate('()=>{for(let i=0;i<4;i++)lab.adapt(40)}')
        now = page.evaluate(SHOT)
        if now == last:
            return now
        last = now
    raise AssertionError('The same view never gave the same picture twice')


def fallback(browser):
    pictures = []
    for on in (False, True):
        page = open_page(browser, gpu=False)
        views['setup'](page, 'rover')
        level(page, 'rover', on)
        page.wait_for_timeout(500)
        page.evaluate('()=>lab.prepareView()')
        assert not page.evaluate('()=>rtLight.state.ready')
        pictures.append(settled(page, on))
        assert not page.problems, page.problems
        page.close()
    assert pictures[0] == pictures[1]
    print('PASS 54 · without WebGPU the picture is identical to the option switched off')


def history(browser):
    page = open_page(browser)
    worlds = []
    for on in (False, True):
        views['setup'](page, 'base')
        level(page, 'base', on)
        if on:
            assert page.evaluate(READY)
        initial = page.evaluate('()=>JSON.stringify(lab.w)')
        r = page.evaluate("""async()=>{
          const dark=()=>{const c=document.querySelector('#surface'),k=document.createElement('canvas');k.width=192;k.height=108
           const x=k.getContext('2d');x.drawImage(c,0,0,192,108);const d=x.getImageData(0,0,192,108).data;let n=0;for(let i=0;i<d.length;i+=4)n+=d[i]+d[i+1]+d[i+2]<6;return n/(192*108)}
          const az=lab.u.az,out=[];let worst=0
          for(let i=0;i<24;i++){lab.u.az=az+.03*i;lab.u.snap=true;lab.adapt(0);worst=Math.max(worst,dark())
            // The drawing buffer is only valid until the next task.
            if(i%4===3)await new Promise(r=>setTimeout(r))}
          lab.u.az=az;lab.adapt(0);const cut=dark()
          return {worst,cut}}""")
        print('ray tracing' if on else 'previous', r, flush=True)
        # The far view of the base has no sky: black pixels mean a lost frame.
        assert r['worst'] < .08 and r['cut'] < .08
        assert page.evaluate('()=>JSON.stringify(lab.w)') == initial
        worlds.append(json.loads(initial)['t'])
    assert worlds[0] == worlds[1]
    assert not page.problems, page.problems
    page.close()
    print('PASS 54 · turning, cutting and accumulating leave the picture whole and the mission unchanged')


if __name__ == '__main__':
    chosen = sys.argv[1:] or ['hits', 'fallback', 'history']
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
        for name in chosen:
            globals()[name](chrome)
        chrome.close()
