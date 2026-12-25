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
    page.wait_for_function('()=>!!fakeHeadset.step')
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

    def picture(name):
        for eye in (0, 1):
            data = page.evaluate('i=>{fakeHeadset.step();return fakeHeadset.picture(i)}', eye)
            (out / f'{name}-{"LR"[eye]}.png').write_bytes(base64.b64decode(data.split(',')[1]))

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
    runpy.run_path('tests/debug-desktop.py')['desktop'](page, folder)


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
