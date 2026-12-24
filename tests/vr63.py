"""The VR spacewalk trial as a player meets it, in a simulated headset.
After node build.mjs:
python tests/vr63.py [--layers] [--soft] [--size 640x684] [--picture smooth|fine]

python tests/vr63.py --timing [--size 2064x2208] [--secs 6]
for frame times of every picture on a real graphics card.

--layers is a browser with WebXR Layers (Chrome 147 and later).
Real tracking, lenses, the video link and comfort are not covered.
"""
import argparse, base64, json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument('--html', default='play/LunarRobotFactorySimulator.html')
args.add_argument('--out', default='logs/vr63')
args.add_argument('--size', default='640x684')
args.add_argument('--picture', default='smooth')
args.add_argument('--timing', action='store_true')
args.add_argument('--secs', type=float, default=6)
args.add_argument('--layers', action='store_true')
args.add_argument('--soft', action='store_true')
opt = args.parse_args()
width, height = map(int, opt.size.split('x'))
out = Path(opt.out)
out.mkdir(parents=True, exist_ok=True)
tag = opt.picture + ('-layers' if opt.layers else '')
PADS = """()=>{
 const pad=()=>({axes:[0,0,0,0],buttons:Array.from({length:7},()=>({pressed:false}))})
 window.pads={left:pad(),right:pad()}
 fakeHeadset.session.inputSources=['left','right'].map(handedness=>({handedness,gamepad:pads[handedness]}))}"""
STEP = "async n=>{for(let i=0;i<n;i++){fakeHeadset.step();await new Promise(r=>setTimeout(r,60))}}"

# The page runs by itself, the head sways, and a new frame starts at once.
TIMING = """async secs=>{
 const S=fakeHeadset,wait=ms=>new Promise(r=>setTimeout(r,ms)),times=[]
 const q=(a,f)=>+[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*f))].toFixed(1)
 S.pose=t=>{times.push(performance.now());return {yaw:1.4*Math.sin(.5*t),pitch:.12*Math.sin(1.1*t),x:.03*Math.sin(t),y:.02*Math.sin(1.7*t),z:0}}
 const start=performance.now()
 while(times.length<4)await wait(5)
 const entering=times.slice(1,4).map((t,i)=>Math.round(t-times[i]))
 await wait(3000);times.length=0
 await wait(1000*secs)
 const gaps=times.slice(1).map((t,i)=>t-times[i]),gl=S.gl
 return {fps:+(1000*gaps.length/(times.at(-1)-times[0])).toFixed(1),p50:q(gaps,.5),p95:q(gaps,.95),max:q(gaps,1),over:+(100*gaps.filter(x=>x>13.9).length/gaps.length).toFixed(0),entering,
  eye:[S.layer.w,S.layer.h],gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}}"""

def timing(page):
    page.locator('.vrState.on').wait_for()
    for picture in ('smooth', 'fine', 'traced'):
        page.evaluate("k=>document.querySelector(`[data-key=\"vrDemo:${k}\"]`).click()", picture)
        # New programs and the trees of the rays are made on the monitor first.
        page.wait_for_timeout(9000)
        page.evaluate("()=>{fakeHeadset.manual=false;document.querySelector('[data-key=\"vrDemo:enter\"]').click()}")
        print(picture, json.dumps(page.evaluate(TIMING, opt.secs)), flush=True)
        page.evaluate("()=>fakeHeadset.session.end()")
        page.locator('.vrCard').wait_for()


with sync_playwright() as sw:
    flags = ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader' if opt.soft else '--enable-gpu']
    if opt.timing:
        flags += ['--disable-gpu-vsync', '--disable-frame-rate-limit']
    b = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'), args=flags)
    page = b.new_page(viewport=dict(width=900, height=640), locale='ja-JP')
    page.set_default_timeout(170000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:400]))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' or m.text.startswith('VR') else None)
    page.add_init_script(f'window.fakeLayers={str(opt.layers).lower()}')
    page.add_init_script(path='tests/fake-headset.js')
    page.add_init_script(f"Object.assign(fakeHeadset,{{width:{width},height:{height},manual:true}})")
    page.goto(Path(opt.html).resolve().as_uri() + '#moonwalk')
    if opt.timing:
        timing(page)
        assert not errors, errors[:4]
        b.close()
        raise SystemExit
    page.locator('.vrState.on').wait_for()
    card = page.locator('.vrCard').inner_text()
    assert 'VR で入る' in card and '準備ができています' in card, card
    page.screenshot(path=str(out / f'{tag}-card.jpg'), type='jpeg', quality=85)
    page.evaluate("k=>document.querySelector(`[data-key=\"vrDemo:${k}\"]`).click()", opt.picture)
    saves = page.evaluate("()=>Object.keys(localStorage).filter(k=>k.endsWith('.world'))")
    assert not saves, saves
    # Looking 1.2 rad to the side in the room: the view must begin straight ahead.
    page.evaluate("()=>{fakeHeadset.pose=()=>({yaw:1.2,pitch:-.05,x:.4,y:1.2,z:-.3})}")
    page.evaluate("()=>document.querySelector('[data-key=\"vrDemo:enter\"]').click()")
    page.wait_for_function('()=>!!fakeHeadset.step')
    page.evaluate(PADS)

    def picture(name):
        for eye in (0, 1):
            data = page.evaluate('e=>{fakeHeadset.step();return fakeHeadset.picture(e)}', eye)
            (out / f'{tag}-{name}-{"LR"[eye]}.png').write_bytes(base64.b64decode(data.split(',')[1]))

    page.evaluate(STEP, 5)
    assert page.locator('#modal').is_hidden()
    picture('start')
    # Turn towards Earth, 150 degrees to the right, and put the board away.
    page.evaluate("()=>{pads.right.buttons[3].pressed=true}")
    page.evaluate(STEP, 1)
    page.evaluate("()=>{pads.right.buttons[3].pressed=false;fakeHeadset.pose=()=>({yaw:1.2-2.38,pitch:.03,x:.4,y:1.2,z:-.3})}")
    page.evaluate(STEP, 3)
    picture('earth')
    page.evaluate("()=>fakeHeadset.session.end()")
    page.locator('.vrCard').wait_for()
    assert '時間は止まっています' in page.locator('.vrCard').inner_text()
    assert not errors, errors[:4]
    b.close()
print('PASS 63 · the spacewalk trial opens, enters VR, turns and comes back', tag)
