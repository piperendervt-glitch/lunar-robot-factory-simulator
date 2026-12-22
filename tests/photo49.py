"""Offline Chrome only. Run against play/qa.html, once per build."""
import base64
import hashlib
import io
import json
import math
import runpy
import statistics
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

views = runpy.run_path('tests/photo49-scenes.py')
root = Path('logs/photo49')
mode = sys.argv[1] if len(sys.argv) > 1 else 'final'
out = root / mode
out.mkdir(parents=True, exist_ok=True)
legacy = mode in ('before', 'after', 'repeat')
scenes = sys.argv[2:] or (['day', 'base', 'ryugu-close', 'launch'] if legacy else views['SCENES'])
# Disable weathering in the reference as well, then measure it last.
switches = ['solarDisc', 'indirectAO', 'screenBounce', 'particulate', 'photoFinish',
            'specularAA', 'localSky', 'microRelief', 'weathering']

# Finish the queue at each boundary, so this includes the GPU, unlike the
# submission timer. The one-pixel readback cost is amortised over the burst.
measure = """async ([n,frames])=>{
 const canvas=document.querySelector('#surface'),gl=canvas.getContext('webgl2')
 const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
 const raf=()=>new Promise(requestAnimationFrame)
 let stamp=1e6,info
 const draw=()=>{
   info=lab.benchmark(0,stamp+=lab.u.graphics.cap===30?100/3:100/6)
   if(info.skip)throw Error('pacer')
 }
 const burst=[],interval=[],submit=[]
 for(let i=0;i<6;i++)draw()
 drain()
 for(let j=0;j<3;j++){
   const start=performance.now()
   for(let i=0;i<n;i++){draw();submit.push(info.draw)}
   drain()
   burst.push((performance.now()-start)/n)
 }
 if(frames){
   let prev
   for(let i=-12;i<=frames;i++){
     await raf()
     const now=performance.now()
     draw()
     if(i>0)interval.push(now-prev)
     prev=now
   }
 }
 const error=gl.getError()
 if(error)throw Error('WebGL '+error)
 const {calls,triangles}=info
 return {burst,submit,interval,calls,triangles,size:[canvas.width,canvas.height]}
}"""

def summary(values):
    return [round(statistics.median(values), 3),
            round(sorted(values)[math.ceil(len(values)*.95)-1], 3)]

def snapshot(page, scene):
    if scene == 'catalog':
        page.wait_for_function('()=>lab.iconStats.waiting===0 && [...document.querySelectorAll("#shapeList img")].every(i=>i.naturalWidth)')
        data = page.screenshot()
    else:
        url = page.evaluate("""()=>{
         lab.adapt(0)
         const c=document.createElement('canvas')
         c.width=innerWidth;c.height=innerHeight
         c.getContext('2d').drawImage(document.querySelector('#surface'),0,0,c.width,c.height)
         return c.toDataURL()
        }""")
        data = base64.b64decode(url.split(',')[1])
    return Image.open(io.BytesIO(data)).convert('RGB')

def save_pair(a, b, path, size):
    w, h = size
    sheet = Image.new('RGB', (2*w, h))
    for i, item in enumerate((a, b)):
        sheet.paste(item.resize(size, Image.Resampling.LANCZOS), (w*i, 0))
    sheet.save(path, quality=95, subsampling=0)

def catalogue_layout(page,name):
    target = root/'layout'
    target.mkdir(exist_ok=True)
    data = page.evaluate("""()=>{
        const modal=document.querySelector('#shapeList').closest('.modal')
        const box=r=>[r.left,r.top,r.right,r.bottom]
        const nodes=document.createTreeWalker(modal,NodeFilter.SHOW_TEXT)
        const text=[],range=document.createRange()
        for(let node;node=nodes.nextNode();){
            if(!node.data.trim())continue
            range.selectNodeContents(node)
            for(const r of range.getClientRects())if(r.width && r.height)text.push([node.data,box(r)])
        }
        const boxes=selector=>[...modal.querySelectorAll(selector)].map(n=>box(n.getBoundingClientRect()))
        return {text,buttons:boxes('#shapeList button'),images:boxes('#shapeList img')}
    }""")
    (target/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf8')

def record(page, scene, name, changes, frames):
    if legacy:
        page.evaluate("q=>{lab.cmd('gPreset:'+q);lab.cmd('close')}", name)
    else:
        page.evaluate('([name,g])=>lab.quality(name,g)', [name if name=='ultra' else 'photoreal', changes])
        if mode == 'prepared':
            page.evaluate('()=>lab.prepareView()')
    views['refresh'](page, scene)
    page.evaluate('()=>{lab.adapt(30);lab.adapt(30)}')
    image = snapshot(page, scene)
    if scene=='catalog' and mode=='final':
        catalogue_layout(page,name)
        # Keep the production screenshot above. A separate comparison of
        # the interface needs a common backing under translucent margins.
        page.screenshot(path=out/('interface-'+name+'.png'), animations='disabled',
                        style='#surface { visibility:hidden !important }')
    icons = [page.evaluate('lab.sampleCatalog()') for _ in range(5)] if scene=='catalog' and not legacy else []
    sample = page.evaluate(measure, [12, frames])
    if icons:
        sample['eightIconsMs'] = summary(icons)
    for key in ('burst', 'submit', 'interval'):
        if sample[key]:
            sample[key+'Ms'] = summary(sample[key])
    sample['rgb'] = hashlib.sha256(image.tobytes()).hexdigest()
    sample['settings'] = page.evaluate('lab.u.graphics')
    sample['ev'] = page.evaluate('lab.u.exposure?.ev')
    print(scene, name, sample['calls'], sample['burstMs'], sample.get('intervalMs'), flush=True)
    return image, sample

def sweep(page, scene):
    """Move the observer, then return to the same ray without advancing time."""
    results = {}
    for q in ('ultra','photoreal'):
        page.evaluate('q=>lab.quality(q,{})', q)
        views['refresh'](page, scene)
        origin = snapshot(page, scene)
        dt = page.evaluate("""async()=>{
          const angle=lab.u.az,marks=[]
          for(let i=-12;i<=90;i++){
            await new Promise(requestAnimationFrame)
            if(i>=0)marks.push(performance.now())
            lab.u.az=angle+Math.max(0,i)*.002
            lab.u.snap=true
            lab.benchmark(0,10000+(i+12)*1000/60)
          }
          lab.u.az=angle
          lab.u.snap=true
          return marks.slice(1).map((v,i)=>v-marks[i])
        }""")
        back = snapshot(page, scene)
        delta = ImageChops.difference(origin,back)
        results[q] = dict(ms=summary(dt), difference=ImageStat.Stat(delta).mean, peak=delta.getextrema())
        save_pair(origin,back,out/(scene+'-return-'+q+'.jpg'),(960,540))
    (out/(scene+'-motion.json')).write_text(json.dumps(results,indent=2))

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    errors = []
    page = None
    for scene in scenes:
        if legacy or not page or scene in ('launch','ryugu','catalog'):
            if page:
                page.close()
            page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=1920,height=1080))
            page.on('pageerror', lambda e: errors.append(str(e)))
            def console(event):
                if event.type == 'error':
                    errors.append(event.text[:3000])
                    print(event.text[:3000],flush=True)
                if event.type == 'warning' and 'INVALID_' in event.text:
                    print(event.text[:500],flush=True)
            page.on('console', console)
            page.set_default_timeout(90000)
            page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
            page.wait_for_function("()=>!!window.lab && !!performance.getEntriesByName('surface images ready').length")
        print('View', scene, flush=True)
        gpu = page.evaluate("""()=>{const g=document.querySelector('#surface').getContext('webgl2')
          return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
        views['setup'](page, scene)
        page.evaluate("()=>{window.initial=JSON.stringify(lab.w);if(lab.w.v!==40)throw Error('version')}")
        if mode=='layout':
            assert scene=='catalog'
            for level in ('ultra','photoreal'):
                page.evaluate('q=>lab.quality(q,{})',level)
                views['refresh'](page,scene)
                catalogue_layout(page,level)
                assert page.evaluate("initial===JSON.stringify(lab.w)")
            continue
        rows = {}
        previous = None
        if legacy:
            variants = [(q, {}, 48) for q in ('low','medium','high','ultra')]
        elif mode == 'budget':
            variants = [('nativeUltraScale', dict(scale=135), 90), ('photoreal', {}, 90)]
        elif mode == 'optics':
            g = dict.fromkeys(switches, False)
            variants = [('ultra', {}, 0), ('bloomOff', dict(g,scale=135), 0), ('scale', g, 0)]
        elif mode == 'steps':
            g = dict.fromkeys(switches, False)
            variants = [('reference', g.copy(), 0)]
            for key in switches:
                g[key] = True
                variants.append((key, g.copy(), 0))
        else:
            variants = [('ultra', {}, 90), ('photoreal', {}, 90)]
        for name, changes, frames in variants:
            image, row = record(page, scene, name, changes, frames)
            assert not errors, errors
            assert page.evaluate("initial===JSON.stringify(lab.w)"), (scene, name, 'save changed')
            if mode == 'prepared':
                # Keep the original task 49 captures intact. A different
                # driver or compositor can change individual pixels.
                reference = root / 'final' / f'{scene}-{name}.png'
                if reference.exists():
                    with Image.open(reference) as original:
                        assert original.size == image.size
                        delta = ImageChops.difference(image, original.convert('RGB'))
                    r, g, b = delta.split()
                    peak = ImageChops.lighter(r, ImageChops.lighter(g, b))
                    row['changedPixels'] = sum(peak.histogram()[1:])
                    row['maxChannelDelta'] = peak.getextrema()[1]
                    print('vs 49', row['changedPixels'], 'changed pixels, max', row['maxChannelDelta'])
                else:
                    print('Missing reference', reference)
            if previous is not None:
                diff = ImageChops.difference(image, previous)
                row['difference'] = round(statistics.mean(ImageStat.Stat(diff).mean), 5)
                if not legacy:
                    singles = mode in ('steps','optics')
                    pair = out / (scene+'-'+name+'.jpg' if singles else scene+'.jpg')
                    save_pair(previous, image, pair, (768,432) if singles else image.size)
            if mode not in ('steps','optics'):
                image.save(out / (scene+'-'+name+'.png'), compress_level=2)
            rows[name] = row
            previous = image
            (out / (scene+'.json')).write_text(json.dumps(dict(gpu=gpu, chrome=browser.version, rows=rows), indent=1))
        if mode=='optics' and scene in ('rover','ryugu-close'):
            sweep(page,scene)
            assert page.evaluate("initial===JSON.stringify(lab.w)")
            assert not errors,errors
    browser.close()
    assert not errors, errors
