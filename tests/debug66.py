"""node build.mjs and node build.mjs --qa first.
python tests/debug66.py [--soft] [--size 2064x2208] [--timing] [--classic]
"""
import argparse
import base64
import gzip
import json
import math
import os
from pathlib import Path
import runpy
import subprocess
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

out = Path('logs/debug66')
out.mkdir(exist_ok=True, parents=True)
warp_out = Path('logs/debug67')
warp_out.mkdir(exist_ok=True, parents=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--timing', action='store_true')
parser.add_argument('--classic', action='store_true')
parser.add_argument('--soft', action='store_true')
parser.add_argument('--size', default='2064x2208')
parser.add_argument('--secs', type=float, default=13)
options = parser.parse_args()
width, height = map(int, options.size.split('x'))

# Only test input is injected. Aim physically from the tracked controllers
# at a model or a painted key. No action, click or hit is sent to the game.
aim = """([i,key])=>{
 const {T,scene}=rtScene,q=lab.u.helmet.debug.qa(),hand=fakeHeadset.session.inputSources[i]
 let point
 if(key==='rover'){
  scene.traverseVisible(o=>{
   if(!point&&o.userData.selection?.kind==='rover'&&o.userData.selection.id===1&&o.parts?.body)
    point=o.localToWorld(new T.Vector3(0,0,.47))
  })
 }else if(Array.isArray(key)){
  point=new T.Vector3(...key)
 }else{
  if(!q.keys[key])throw Error(key+' missing: '+Object.keys(q.keys))
  point=new T.Vector3(...q.keys[key])
 }
 const p=hand.targetRaySpace.pose
 const d=point.applyMatrix4(new T.Matrix4().fromArray(q.rig).invert()).sub(new T.Vector3(p.x,p.y,p.z)).normalize()
 p.yaw=Math.atan2(-d.x,-d.z);p.pitch=Math.asin(d.y)
}"""

def run(page, folder):
    page.locator('[data-debug=start]').click()
    page.locator('[data-debug=vr]').click()
    page.wait_for_function("()=>!!fakeHeadset.step&&!document.querySelector('#loading:not([hidden])')")
    page.evaluate('''()=>{
      const S=fakeHeadset
      S.hands()
      S.pose=()=>({yaw:0,pitch:-.05,x:.21,y:1.28,z:-.1})
      for(const h of S.session.inputSources){
        const p=h.targetRaySpace.pose;p.x+=.21;p.y+=1.28;p.z-=.1
      }
    }''')

    def step(n=1):
        page.evaluate('''async n=>{for(let i=0;i<n;i++){
          fakeHeadset.step();await new Promise(r=>setTimeout(r,24))}}''', n)

    def picture(name, directory=out):
        for eye in (0, 1):
            data = page.evaluate('i=>{fakeHeadset.step();return fakeHeadset.picture(i)}', eye)
            (directory / f'{name}-{"LR"[eye]}.png').write_bytes(base64.b64decode(data.split(',')[1]))

    def press(i, button=0, hold=False):
        for down in (True, False):
            page.evaluate('([i,b,p])=>{fakeHeadset.session.inputSources[i].gamepad.buttons[b].pressed=p}', [i, button, down])
            step(3 if hold and down else 1)

    def key(label, hand=1, hold=False):
        page.evaluate(aim, [hand, label])
        press(hand, hold=hold)

    step(4)
    press(1, 3)  # hide guide
    press(1, 5)
    assert page.evaluate('()=>lab.w.crew.eva.speed===3&&!lab.w.crew.eva.auto')
    press(1, 5)
    # Hold the initial pose through startup calibration (21 intervals
    # of the simulated 24 ms clock). The later lean must survive until warp.
    step(22)
    initial = page.evaluate('''()=>{const v=lab.u.helmet
      return {count:v.tracking.recenters,anchor:v.anchor}}''')
    assert initial == dict(count=1, anchor=dict(x=.21, y=1.28, z=-.1)), initial
    # Head moves after the anchor has been acquired.
    page.evaluate('()=>{fakeHeadset.pose=()=>({yaw:0,pitch:-.05,x:.26,y:1.24,z:-.13})}')
    step(2)
    page.evaluate(aim, [1, 'rover'])
    step(2)
    picture('aim')
    press(1)
    step()
    assert page.evaluate("()=>!!lab.u.helmet.debug.qa().keys['保存']")
    before = page.evaluate('()=>lab.w.t')
    page.evaluate('()=>{fakeHeadset.session.inputSources[0].gamepad.axes[3]=-1}')
    letters = ['カタカナ', 'ロ', 'ー', 'ハ', '゛', 'ー', 'ひらがな', 'か', '゛', *'ういている', '動きが変']
    for i, char in enumerate(letters):
        key(char, i % 2, hold=char == 'ロ')
    assert page.evaluate('()=>fakeHeadset.pulses') == len(letters)
    assert page.evaluate('()=>lab.w.t') == before
    assert page.evaluate('()=>!lab.w.crew.eva.task')
    page.evaluate('()=>{fakeHeadset.session.inputSources[0].gamepad.axes[3]=0}')
    picture('keyboard')
    with page.expect_response(lambda r: r.request.method == 'POST' and '/debug/tags' in r.url) as posted:
        key('保存')
    assert posted.value.ok, posted.value.text()[:500]
    page.wait_for_function("()=>document.querySelector('#debugPanel output')?.textContent.includes('PC に保存')")
    step(3)
    picture('saved')
    path = folder / '0001'
    tag = json.loads((path / 'tag.json').read_text(encoding='utf-8'))
    assert tag['text'] == 'ローバーがういている動きが変', tag
    assert tag['target']['kind'] == 'rover' and tag['target']['id'] == 1, tag
    assert tag['camera']['vr'] and tag['target']['source'] == 'src/rover-view.mjs'
    world = json.loads(gzip.decompress((path / 'world.json.gz').read_bytes()))
    assert world['v'] == 40 and world['t'] == tag['time']['seconds']
    image = (path / 'view.jpg').read_bytes()
    assert image.startswith(b'\xff\xd8') and image.endswith(b'\xff\xd9')
    (out / 'report.jpg').write_bytes(image)
    assert tag['text'] in (folder / 'REPORT.md').read_text(encoding='utf-8')
    # Select the numbered placard itself. Test the name shortcut and the
    # single confirmation on discarding a modified draft.
    flag = tag['position'].copy()
    flag[2] += 1.15 * max(.12, .06 * math.dist(flag, tag['camera']['position']))
    key(flag)
    step()
    key('ローバー 2')
    key('やめる')
    key('取り消す')
    assert not page.evaluate('()=>lab.u.helmet.debug.blocked')
    assert json.loads((path / 'tag.json').read_text(encoding='utf-8')) == tag
    press(0, 4)
    step()
    picture('list')
    warp_vr(page, tag, step, picture, press, key)
    key('#1')
    key('削除', 0)
    with page.expect_response(lambda r: r.request.method == 'DELETE') as removed:
        key('削除する')
    assert removed.value.ok and not path.exists()
    assert tag['text'] not in (folder / 'REPORT.md').read_text(encoding='utf-8')
    page.wait_for_function('()=>!lab.u.helmet.debug.blocked')
    page.evaluate('()=>fakeHeadset.session.end()')
    page.locator('[data-debug=start]').wait_for()
    page.locator('[data-debug=close]').click()
    assert not page.evaluate("()=>Object.keys(localStorage).some(k=>k.endsWith('.world'))")
    print('PASS 66 · Quest controllers, board, durable tag, list and deletion', flush=True)
    warp_screen(page)
    runpy.run_path('tests/debug-desktop.py')['desktop'](page, folder)


def avatar(page):
    return page.evaluate("""()=>{
      const {w,u}=lab,e=w.crew.eva,v=u.helmet,q=v.debug.qa()
      return {...q.warp,pos:[e.x,e.y,e.z],eye:q.eye,hand:q.hands.left,angle:u.az+(v.yaw||0),
              body:v.body,anchor:v.anchor,distance:e.distance,blocked:v.debug.blocked}
    }""")


def check_facing(state, target):
    x, y, _ = state['pos']
    dx, dy = target[0]-x, target[1]-y
    assert 0 < math.hypot(dx, dy) <= 12.001, state
    assert math.cos(state['angle']-math.atan2(-dx, dy)) > .99999, state


def warp_vr(page, tag, step, picture, press, key):
    def left(down):
        page.evaluate('b=>fakeHeadset.session.inputSources[0].gamepad.buttons[0].pressed=b', down)
        step()

    def point(yaw, pitch):
        page.evaluate("""([yaw,pitch])=>{
          Object.assign(fakeHeadset.session.inputSources[0].targetRaySpace.pose,
                        {x:.14,y:1.0,z:-.66,yaw,pitch})
        }""", [yaw, pitch])

    def finish():
        shades = [avatar(page)['alpha']]
        for _ in range(30):
            if shades[-1] == 1:
                # Read both eyes from the same frame without advancing it.
                assert page.evaluate("""()=>{
                  const {gl,layer:{w,h,framebuffer}}=fakeHeadset
                  const fbo=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
                  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer)
                  const strip=new Uint8Array(8*w)
                  gl.readPixels(0,Math.floor(h/2),2*w,1,gl.RGBA,gl.UNSIGNED_BYTE,strip)
                  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
                  return strip.every((v,i)=>i%4===3||v===0)
                }"""), 'fade did not cover both eyes'
            step()
            state = avatar(page)
            shades.append(state['alpha'])
            if not state['blocked']:
                break
        assert 1 in shades and shades[-1] == 0 and not state['blocked'], shades
        assert math.dist(state['eye'][:2], state['pos'][:2]) < .001, state
        assert abs(state['eye'][2] - state['pos'][2] - 1.57) < .001, state
        return state

    def stationary():
        state = avatar(page)
        assert state['pos'] == start['pos'] and state['distance'] == start['distance'], state
        assert not state['blocked'] and not state['ring'], state

    start = avatar(page)
    key('閉じる', 0, hold=True)
    step(2)
    stationary()
    # Move the tracked head relative to the room anchor, then point at a wall.
    page.evaluate("""()=>{
      fakeHeadset.pose=()=>({yaw:-.39,pitch:-.16,x:.26,y:1.24,z:-.13})
      window.warpWorld=lab.w
    }""")
    point(-.99, -.15)
    left(True)
    bad = avatar(page)
    assert bad['ring'] and not bad['valid'], bad
    picture('wall', warp_out)
    left(False)
    stationary()
    picture('refused', warp_out)

    page.evaluate('()=>{fakeHeadset.pose=()=>({yaw:-.12,pitch:-.16,x:.26,y:1.24,z:-.13})}')
    point(.12, -.22)
    for i, button in [(1, 0), (0, 4)]:
        left(True)
        assert avatar(page)['valid'], avatar(page)
        press(i, button)
        left(False)
        stationary()

    # Use real moving controller poses. Time the input callback and BOTH
    # post-visor draw calls, outside of readPixels and the headset wait.
    left(True)
    step(4)
    timing = page.evaluate("""async ()=>{
      const S=fakeHeadset,d=lab.u.helmet.debug,hand=S.session.inputSources[0].targetRaySpace.pose
      const frame=d.frame,draw=d.draw,times=[]
      let sum=0,eyes=0
      function timed(fn,...args){
        const now=performance.now()
        fn(...args)
        sum+=performance.now()-now
      }
      d.frame=(...args)=>timed(frame,...args)
      d.draw=(...args)=>{timed(draw,...args);eyes++}
      try{
        for(let i=0;i<68;i++){
          hand.yaw=.12+.075*Math.sin(i*.16)
          hand.pitch=-.22+.045*Math.cos(i*.16)
          sum=eyes=0;S.step()
          if(eyes!==2||!d.qa().warp.ring)throw Error('incomplete eye pair')
          if(i>=8)times.push(sum)
          await new Promise(r=>setTimeout(r,20))
        }
      }finally{d.frame=frame;d.draw=draw}
      const ordered=times.slice().sort((a,b)=>a-b)
      return {width:S.layer.w,height:S.layer.h,frames:times.length,
              meanMs:times.reduce((a,b)=>a+b,0)/times.length,
              p95Ms:ordered[Math.ceil(ordered.length*.95)-1],times}
    }""")
    (warp_out / 'timing.json').write_text(json.dumps(timing, indent=2), encoding='utf-8')
    print('Warp JS', {k: v for k, v in timing.items() if k != 'times'}, flush=True)
    point(.35, .55)
    step(2)
    long_arc = avatar(page)
    assert long_arc['valid'] and math.dist(long_arc['ring'][:2], long_arc['start'][:2]) > 30, long_arc
    picture('range', warp_out)
    point(.12, -.22)
    step()
    picture('arc', warp_out)
    assert page.evaluate('()=>rtScene.scene.children.every(o=>!o.userData.debugArm||!o.visible)')
    aimed = avatar(page)
    assert aimed['valid'] and math.dist(aimed['start'], aimed['hand']) < .001, aimed
    assert math.dist(aimed['eye'][:2], aimed['pos'][:2]) > .05, aimed
    left(False)
    landed = finish()
    errors = [math.dist(aimed['ring'], landed['pos'])]
    assert math.cos(landed['angle']-aimed['angle']) > .99999, landed
    assert math.isclose(landed['body'], -.12) and landed['anchor'] == dict(x=.26, y=1.24, z=-.13)
    picture('landed', warp_out)
    assert page.evaluate('()=>rtScene.scene.children.every(o=>!o.userData.debugArm||!o.visible)')
    press(1, 3)
    step()
    assert page.evaluate("""()=>{
      const v=lab.u.helmet
      return v.guide.at.distanceTo(new rtScene.T.Vector3(...v.debug.qa().eye))<.001 &&
        Object.values(v.debug.guide).every(lines=>lines.length===6)
    }""")
    picture('guide', warp_out)
    press(1, 3)

    point(.06, -.46)
    left(True)
    page.evaluate('()=>{fakeHeadset.session.inputSources[0].gamepad.axes[2]=1}')
    step(3)
    turned = avatar(page)
    assert turned['valid'] and turned['pos'] == landed['pos'], turned
    picture('turn', warp_out)
    left(False)
    page.evaluate('()=>{fakeHeadset.session.inputSources[0].gamepad.axes[2]=0}')
    state = finish()
    errors.append(math.dist(turned['ring'], state['pos']))
    assert max(errors) < .05 and state['distance'] == start['distance'], (errors, state)
    assert math.cos(state['angle']-landed['angle']+math.pi/2) > .99999, state
    press(0, 4)
    key('warp#1', 0)
    check_facing(finish(), tag['position'])
    press(0, 4)
    key('場所')
    picture('places', warp_out)
    key('基地の着陸船')
    check_facing(finish(), [0, 0])
    assert page.evaluate('()=>lab.w===warpWorld')
    press(0, 4)
    print('PASS 67 · Quest warp, cancel, turn, tag and places. Ring errors (m)', errors,
          'range (m)', math.dist(long_arc['ring'][:2], long_arc['start'][:2]), flush=True)


def warp_screen(page):
    def button(name):
        return page.locator(f'[data-debug="{name}"]')

    def finish():
        page.wait_for_function('()=>!lab.u.helmet.debug.blocked')
        return avatar(page)

    button('choose').click()
    button('start').click()
    button('list').wait_for()
    assert 'T' in page.locator('.debugHint').inner_text()
    page.mouse.move(345, 537)
    page.keyboard.down('t')
    page.wait_for_function('()=>lab.u.helmet.debug.qa().warp.valid')
    before = avatar(page)
    page.screenshot(path=str(warp_out / 'desktop.png'))
    page.mouse.click(345, 537)
    page.keyboard.up('t')
    state = finish()
    assert math.dist(state['pos'], before['ring']) < .05 and state['distance'] == before['distance']
    assert not page.locator('textarea').count()
    button('list').click()
    button('places').click()
    button('place0').click()
    check_facing(finish(), [0, 0])
    print('PASS 67 · desktop T, click and places', flush=True)



with TemporaryDirectory(prefix='debug66-') as temp, sync_playwright() as sw:
    server = subprocess.Popen(['node', 'serve-vr.mjs', '0', '--debug', '--qa', '--no-open'],
                              stdout=subprocess.PIPE, encoding='utf-8', env=dict(os.environ, LUNAR_DEBUG_DIR=temp))
    try:
        url = server.stdout.readline().strip().split()[-1]
        assert url.startswith('http://127.0.0.1:') and url.endswith('#debug')
        flags = ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader' if options.soft else '--enable-gpu']
        if options.timing:
            flags += ['--disable-gpu-vsync', '--disable-frame-rate-limit']
        browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'), args=flags)
        page = browser.new_page(viewport=dict(width=1060, height=760), locale='ja-JP')
        page.set_default_timeout(45000)
        errors = []

        def log(error):
            errors.append(str(error)[:600])
            print(errors[-1], flush=True)

        page.on('pageerror', log)
        page.on('console', lambda m: log(m.text) if m.type == 'error' or m.text.startswith('Developer mode') else None)
        page.add_init_script(f'window.fakeLayers={str(not options.classic).lower()}')
        page.add_init_script(path='tests/fake-headset.js')
        page.add_init_script(f'Object.assign(fakeHeadset,{{width:{width},height:{height},manual:true,rate:72}})')
        # A picture for a file can take longer than the tracking gap (0.25 s) after
        # which the walk keeps the view and not the head. Count time in pictures.
        page.add_init_script("""{let t
          Object.defineProperty(fakeHeadset,'clock',{get:()=>t=(t??performance.now())+24})}""")
        try:
            if options.timing:
                page.goto(url.replace('#debug', '#moonwalk'))
                result = runpy.run_path('tests/debug-timing.py')['timing'](page, options.secs)
                (out / 'timing.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
            else:
                page.goto(url)
                run(page, Path(temp))
            assert not errors, errors[:4]
        except Exception:
            print(page.locator('body').inner_text()[-500:], flush=True)
            page.screenshot(path=str(out / 'error.png'))
            raise
        finally:
            browser.close()
    finally:
        server.terminate()
        server.wait()
