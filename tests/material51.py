"""Offline Chrome and full-resolution PNG checks. Run from the project root.

diff        Compare logs/tex51/{before,after}* from mine/shots{,0}.py.
timing      Previous build and cumulative costs at the two photo49 cameras.
presets     Compare ordinary presets and the desktop VR preset at the rover.
debug       Capture all four overlays and a slow pan in the starting world.
probe       Measure the first Ultra -> Photoreal switch in both QA builds.
"""
import argparse
import base64
import json
import math
import runpy
import statistics
from pathlib import Path

from PIL import Image, ImageChops, ImageStat


root = Path('logs/tex51')
qa = Path('play/qa.html')
views = runpy.run_path('tests/photo49-scenes.py')
minimum = {'rover': 6, 'lander-near': 4, 'base': 2}


def save(name, data):
    (root / (name + '.json')).write_text(json.dumps(data, indent=2), encoding='utf8')


def difference(before, after):
    with Image.open(before) as a, Image.open(after) as b:
        assert a.size == b.size == (1920, 1080), (before, after, a.size, b.size)
        a, b = a.convert('RGB'), b.convert('RGB')
    # Pillow L is 8-bit display luma (0.299 R + 0.587 G + 0.114 B,
    # rounded before subtraction). Use the full frame, including black sky.
    luma = [s.convert('L') for s in (a, b)]
    stats = [ImageStat.Stat(s) for s in luma]
    rgb = [ImageStat.Stat(s).mean for s in (a, b)]
    r, g, b = ImageChops.difference(a, b).split()
    peak = ImageChops.lighter(r, ImageChops.lighter(g, b))
    return dict(meanAbsLuma=ImageStat.Stat(ImageChops.difference(*luma)).mean[0],
                meanLuma=[s.mean[0] for s in stats], stdLuma=[s.stddev[0] for s in stats],
                rgb=rgb, rgbPct=[100*(y/x-1) for x, y in zip(*rgb)],
                changedPixels=sum(peak.histogram()[1:]), maxChannelDelta=peak.getextrema()[1])


def diff(preview):
    pairs = [('old-toggle', 'before0-nofinish', 'before0'),
             ('new-toggle', 'before0-nofinish' if preview else 'after0-nofinish', 'after0'),
             ('clean', 'before0', 'after0')]
    if not preview:
        pairs += [('base', 'before', 'after'), ('off', 'before0-nofinish', 'after0-nofinish'),
                  ('clean-ultra', 'before0-ultra', 'after0-ultra'), ('base-ultra', 'before-ultra', 'after-ultra')]
    rows, failures = {}, []
    for test, old, new in pairs:
        names = sorted(p.stem for p in (root / old).glob('*.png'))
        assert names and (test != 'new-toggle' or minimum.keys() <= set(names)), old
        for name in names:
            key = test + '/' + name
            rows[key] = s = difference(root / old / (name + '.png'), root / new / (name + '.png'))
            print(key, 'mean |dY| %.4f' % s['meanAbsLuma'], 'mean Y %.3f -> %.3f' % tuple(s['meanLuma']),
                  'std %.3f -> %.3f' % tuple(s['stdLuma']), 'RGB %', [round(x, 3) for x in s['rgbPct']],
                  'changed', s['changedPixels'], 'max', s['maxChannelDelta'])
            if test == 'new-toggle' and s['meanAbsLuma'] < minimum.get(name, 0):
                failures.append((key, 'mean |dY| below minimum'))
            if test in ('clean', 'base') and max(map(abs, s['rgbPct'])) > 3:
                failures.append((key, 'RGB mean drift > 3%'))
            if (test == 'off' or test.endswith('-ultra')) and s['changedPixels']:
                failures.append((key, 'expected identical RGB'))
    save('preview51' if preview else 'diff51', rows)
    assert not failures, failures


# Five bursts of twelve frames, each drained once (mine/timing.py).
measure = """async () => {
    const c=document.querySelector('#surface'), gl=c.getContext('webgl2')
    const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    let stamp=window.stamp51??1e6, info, prev
    const draw=()=>{
        info=lab.benchmark(0,stamp+=lab.u.graphics.cap===30?100/3:100/6)
        if(info.skip)throw Error('pacer')
    }
    const burst=[], interval=[]
    for(let i=0;i<6;i++)draw()
    drain()
    for(let j=0;j<5;j++){
        const start=performance.now()
        for(let i=0;i<12;i++)draw()
        drain()
        burst.push((performance.now()-start)/12)
    }
    for(let i=-12;i<=90;i++){
        await new Promise(requestAnimationFrame)
        const now=performance.now()
        draw()
        if(i>0)interval.push(now-prev)
        prev=now
    }
    // The frame pacer retains its last timestamp across cameras.
    window.stamp51=stamp
    const {calls,triangles}=info
    return {burst,interval,calls,triangles,size:[c.width,c.height]}
}"""


def camera(page, scene, pose):
    page.evaluate("""v=>{Object.assign(lab.u,
        {focus:v[0],az:v[1],alt:v[2],dist:v[3],fov:v[4],snap:true})}""", pose)
    views['refresh'](page, scene)
    page.evaluate('()=>lab.prepareView()')
    page.evaluate('()=>{lab.adapt(40);lab.adapt(40)}')


def unchanged(page):
    status = page.evaluate("""()=>{
        const code=document.querySelector('#surface').getContext('webgl2').getError()
        if(code)return 'WebGL error '+code
        const w=lab.w
        if(w.v!==40)return 'Version '+w.v
        if(JSON.stringify(w)!==initial){
            const old=JSON.parse(initial)
            return 'Save changed '+Object.keys(w).filter(k=>JSON.stringify(w[k])!==JSON.stringify(old[k]))
        }
    }""")
    assert not status, status


def timing(page, baseline, rows, name, presets=False):
    page.evaluate('s=>{window.photo49Landed=s}', (root / 'landed40.json').read_text(encoding='utf8'))
    previous = {}
    features = ['before'] if baseline else ['off', 'panels', 'bevels', 'materials', 'relief', 'filtering']
    if presets:
        features = ['low', 'medium', 'high', 'ultra', 'vr']
    views['setup'](page, name)
    page.evaluate('()=>{window.initial=JSON.stringify(lab.w)}')
    for stage, feature in enumerate(features):
        page.evaluate("""async ([baseline,stage,preset])=>{
            lab.quality(preset||'photoreal',baseline||preset?{}:{photoFinish:stage>0})
            if(!baseline&&!preset)lab.manufacture({debug:0,stage:stage||5})
            await lab.prepareView()
        }""", [baseline, stage, feature if presets else None])
        views['refresh'](page, name)
        target = feature if presets else name
        key = ('before' if baseline else 'after') if presets else feature
        rows[target + '/' + key] = row = page.evaluate(measure)
        row['burstMs'] = statistics.median(row['burst'])
        row['intervalMs'] = statistics.median(row['interval'])
        row['p95Ms'] = sorted(row['interval'])[math.ceil(len(row['interval'])*.95)-1]
        row['incrementMs'] = row['burstMs'] - previous.get(name, row['burstMs'])
        first = rows[target + '/before']
        row['vsBeforeMs'] = row['burstMs'] - first['burstMs']
        previous[name] = row['burstMs']
        print(name, feature, 'burst %.3f (%+.3f) interval %.2f p95 %.2f' %
              (row['burstMs'], row['incrementMs'], row['intervalMs'], row['p95Ms']),
              row['calls'], row['triangles'], row['size'], 'vs before %+.3f' % row['vsBeforeMs'], flush=True)
        unchanged(page)
        assert row['size'] == (first['size'] if presets else [2208, 1242]), row['size']
        assert all(first[k] == row[k] for k in ('calls', 'triangles')), 'draw count changed'
        save('presets51' if presets else 'timing51', rows)


def capture(page, path, az):
    url = page.evaluate("""az=>{
        Object.assign(lab.u,{az,snap:true})
        lab.adapt(0)
        const c=document.createElement('canvas')
        c.width=innerWidth;c.height=innerHeight
        c.getContext('2d').drawImage(document.querySelector('#surface'),0,0,c.width,c.height)
        return c.toDataURL()
    }""", az)
    data = base64.b64decode(url.split(',')[1])
    path.write_bytes(data)
    unchanged(page)
    return data


def debug(page, scene):
    out = root / 'debug'
    out.mkdir(exist_ok=True)
    views['setup'](page, scene)
    page.evaluate("""async()=>{
        window.initial=JSON.stringify(lab.w)
        lab.quality('photoreal',{})
        await lab.prepareView()
    }""")
    poses = json.loads((root / 'mine/views0.json').read_text(encoding='utf8'))
    if scene == 'base':
        # Opposite views of the painted box and cylindrical feed rollers.
        pose = json.loads((root / 'mine/views.json').read_text(encoding='utf8'))['machine-near']
        page.evaluate('()=>lab.manufacture({debug:3})')
        for side, delta in [('front', 0), ('back', math.pi)]:
            angle = pose[1] + delta
            camera(page, scene, [pose[0], angle, *pose[2:]])
            capture(page, out / ('rollers-edges-' + side + '.png'), angle)
        return
    if scene == 'low-sun':
        for name in ('rover', 'lander-near'):
            camera(page, scene, poses[name])
            capture(page, out / (name + '-low-sun.png'), poses[name][1])
        return
    motion = {}
    for name in ('rover', 'lander-near'):
        camera(page, 'day', poses[name])
        az = poses[name][1]
        captures = set()
        for index, label in [(1, 'chart'), (2, 'panels'), (3, 'edges'), (4, 'material'), (0, 'normal')]:
            page.evaluate("""async debug=>{
                lab.manufacture({debug,stage:5})
                await lab.prepareView()
                lab.adapt(40);lab.adapt(40)
            }""", index)
            file = out / (name + '-' + label + '.png')
            pixels = capture(page, file, az)
            print(file, flush=True)
            assert pixels not in captures, 'duplicate QA view'
            captures.add(pixels)
        # The same hardware, time and exposure. Compare the return to the
        # starting view separately from visual inspection during the pan.
        for step in (1, 2, 3, 4, 0):
            target = out / (name + '-pan-' + str(step) + '.png')
            capture(page, target, az + .0005*step)
        motion[name] = s = difference(out / (name + '-normal.png'), out / (name + '-pan-0.png'))
        print(name, 'return', s['changedPixels'], 'pixels, max', s['maxChannelDelta'], flush=True)
    save('motion51', motion)


# Count links on the main canvas only. Querying uniforms during compilation
# can force a synchronous wait, so inspect them after the first presentation.
hook = """{
    const proto=WebGL2RenderingContext.prototype,link=proto.linkProgram,get=proto.getProgramParameter
    const fence=proto.fenceSync
    const starts=new WeakMap(),ends=new WeakMap()
    proto.linkProgram=function(p){
        (this.links51??=[]).push(p)
        starts.set(p,performance.now())
        return link.call(this,p)
    }
    proto.getProgramParameter=function(p,key){
        const value=get.call(this,p,key)
        if(key===0x91B1&&value&&!ends.has(p))ends.set(p,performance.now())
        return value
    }
    proto.fenceSync=function(...args){
        this.fence51=performance.now()
        return fence.apply(this,args)
    }
    proto.times51=function(first,t){
        return this.links51.slice(first).map(p=>[starts.get(p)-t,(ends.get(p)??t)-t])
    }
}"""
switch = """async () => {
    const g=document.querySelector('#surface').getContext('webgl2')
    const raf=()=>new Promise(requestAnimationFrame)
    await raf()
    const first=g.links51.length
    let start=performance.now(),prev=start,worst=0,done,frames=0,shown=false
    document.querySelector('#modal [data-key="gPreset:photoreal"]').click()
    do{
        await raf()
        const now=performance.now()
        worst=Math.max(worst,now-prev)
        prev=now
        if(document.querySelector('#gPreparing')?.getClientRects().length){
            frames=0;shown=true
        }else if(++frames===1)done=now-start
        if(now-start>120000)throw Error('Switch timeout')
    }while(frames<10)
    if(!shown||g.drawingBufferWidth!==2208)throw Error('Photoreal preparation')
    const lastFence=g.fence51-start,links=g.times51(first,start)
    const sampler=new Set()
    for(const k in g)if(/^(UNSIGNED_INT_|INT_)?SAMPLER_/.test(k))sampler.add(g[k])
    const hardware=[]
    for(const p of g.links51.slice(first)){
        if(!g.isProgram(p))continue
        const names={}
        for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
            const u=g.getActiveUniform(p,i)
            if(sampler.has(u.type))names[u.name]=u.size
        }
        if(names.uFinish)hardware.push(names)
    }
    if(!hardware.length)throw Error('No active hardware sampler')
    const total=name=>performance.getEntriesByName(name).reduce((n,e)=>n+e.duration,0)
    const gpu=g.getExtension('WEBGL_debug_renderer_info')
    return {ms:done,worst,linksBefore:first,newLinks:g.links51.length-first,links,lastFence,
        chartsMs:total('surface charts'),mapsMs:total('surface maps'),
        hardwareMax:Math.max(...hardware.map(h=>Object.values(h).reduce((a,b)=>a+b,0))),
        units:g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS),hardware,
        gpu:gpu&&g.getParameter(gpu.UNMASKED_RENDERER_WEBGL)}
}"""


def probe(page):
    page.locator('#home [data-key="homePage:more"]').click()
    page.locator('#home [data-key="startBase:advanced"]').click()
    page.wait_for_function('()=>lab.w?.v===40')
    for key in ('menu', 'settings', 'graphics'):
        page.locator(f'[data-key="{key}"]:visible').first.click()
    page.evaluate('()=>{window.initial=JSON.stringify(lab.w)}')
    page.locator('#modal [data-key="gPreset:ultra"]').click()
    page.wait_for_function("()=>document.querySelector('#surface').width===2592")
    unchanged(page)
    result = page.evaluate(switch)
    unchanged(page)
    return result


def run(pw, action, path, rows=None, scene=None):
    browser = pw.chromium.launch(channel='chrome', args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    try:
        page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=1920, height=1080))
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: (errors.append(m.text[:2000]),print(m.text[:500], flush=True))
                if m.type == 'error' or 'INVALID_' in m.text else None)
        page.set_default_timeout(180000)
        if action == 'probe':
            page.add_init_script(hook)
        page.goto(path.resolve().as_uri() + ('' if action == 'probe' else '?manual'))
        page.wait_for_function("()=>!!window.lab && !!performance.getEntriesByName('surface images ready').length")
        if action in ('timing', 'presets'):
            result = timing(page, path != qa, rows, scene, action == 'presets')
        elif action == 'debug':
            result = debug(page, scene)
        else:
            result = probe(page)
        assert not errors, errors
        print('Chrome', browser.version, 'v40 JSON unchanged', flush=True)
        return result
    finally:
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['diff', 'timing', 'presets', 'debug', 'probe'])
    parser.add_argument('--preview', action='store_true', help='diff only, compare after0 against original off')
    args = parser.parse_args()
    if args.mode == 'diff':
        diff(args.preview)
    else:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            if args.mode in ('probe', 'timing', 'presets'):
                results = {}
                for label, path in [('before', root / 'qa-before.html'), ('after', qa)]:
                    if args.mode == 'presets':
                        run(pw, args.mode, path, results, 'rover')
                    elif args.mode == 'timing':
                        # Set up each world on a fresh canvas. Swapping in a
                        # different mission over active programs is not a
                        # normal camera change, including on the old build.
                        for scene in ('rover', 'base-close'):
                            run(pw, args.mode, path, results, scene)
                    else:
                        record = run(pw, args.mode, path, results)
                        results[label] = record
                        print(label, {k: v for k, v in record.items() if k not in ('hardware','links')}, flush=True)
                        save('probe51', results)
            else:
                for scene in ('day', 'low-sun', 'base'):
                    run(pw, args.mode, qa, scene=scene)
