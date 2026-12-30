"""A short film of what the left eye of the pretend headset is shown, picture by picture at a fixed step,
so that two builds of the page give films that can be laid side by side.
usage: python clip.py <page in work/play> <out.mp4> [--place ride|stop|out|lock|foot|room:<name>] [--from 45] [--secs 10] [--fps 30]
       [--swing 0.35] [--set '<json>'] [--hands rest|move|none]
The head swings slowly left and right (--swing radians, period 8 s) unless --swing 0.
--hands: the pretend controllers. rest = held low at the sides, move = raised in front and lowered again once in 8 s,
none = no controllers (the page then shows what it shows when tracking is lost)."""
import argparse, base64, json, math, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent))
import pp
ap = argparse.ArgumentParser()
ap.add_argument('page'); ap.add_argument('out'); ap.add_argument('--place', default='ride')
ap.add_argument('--from', dest='start', type=float, default=45); ap.add_argument('--secs', type=float, default=10)
ap.add_argument('--fps', type=int, default=30); ap.add_argument('--swing', type=float, default=.35)
ap.add_argument('--pitch', type=float, default=-.03); ap.add_argument('--yaw', type=float, default=0)
ap.add_argument('--set', default=''); ap.add_argument('--width', type=int, default=1100)
ap.add_argument('--hands', default='rest', choices=['rest', 'move', 'none'])
ap.add_argument('--settle', type=float, default=9, help='seconds drawn at the same step before filming starts, so that help lists fade and exposure settles')
opt = ap.parse_args()
FAKE = pp.WORK / 'tests/fake-headset.js'
AHEAD = """async([cond,most])=>{const T=lab.trial,ok=new Function('T','return '+cond);let n=0
 while(!ok(T)&&n<most){T.quiet(.2);if(++n%40===0)await new Promise(r=>setTimeout(r,0))}
 const f=T.trial.frame;return [ok(T),n,T.trial.stage,f.leg,f.run]}"""
# One picture: set the head and the clock, let the page draw once, read the left eye back as JPEG.
SHOT = """async([yaw,pitch,dt,width])=>{const H=fakeHeadset,T=lab.trial
 const pause=()=>new Promise(r=>setTimeout(r,0))
 while(!H.step)await pause()
 T.follow({dt,due:()=>false});H.pose=()=>({yaw,pitch,x:0,y:0,z:0});H.clock=(H.clock??performance.now())+dt*1000
 const go=H.step;H.step=null;go();while(!H.step)await pause()
 const {gl,layer:{w,h,framebuffer}}=H,data=new Uint8ClampedArray(4*w*h),fbo=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
 const c=window.clipCanvas||(window.clipCanvas=document.createElement('canvas')),x=c.getContext('2d');c.width=w;c.height=h
 const image=x.createImageData(w,h)
 for(let y=0;y<h;y++)image.data.set(data.subarray(4*w*(h-1-y),4*w*(h-y)),4*w*y)
 for(let i=3;i<image.data.length;i+=4)image.data[i]=255
 x.putImageData(image,0,0)
 const s=window.clipSmall||(window.clipSmall=document.createElement('canvas'));s.width=width;s.height=Math.round(width*h/w/2)*2
 s.getContext('2d').drawImage(c,0,0,s.width,s.height)
 return s.toDataURL('image/jpeg',.95)}"""
# The right hand as [x, y, z, yaw, pitch] in metres from the head; the left is its mirror.
REST, FRONT = [.27, -.62, -.04, .05, -1.2], [.2, -.3, -.36, .1, -.3]
HANDS = """h=>fakeHeadset.session.inputSources.forEach((s,i)=>{const q={x:(i?1:-1)*h[0],y:h[1],z:h[2],yaw:(i?-1:1)*h[3],pitch:h[4]};s.gripSpace.pose=s.targetRaySpace.pose=q})"""
def hands(t):
    if opt.hands == 'none': return None
    k = 0 if opt.hands == 'rest' else .5 - .5 * math.cos(2 * math.pi * t / 8)
    k = k * k * (3 - 2 * k)
    return [a + (b - a) * k for a, b in zip(REST, FRONT)]
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True, args=pp.ARGS)
    p = b.new_page(viewport=dict(width=1600, height=850), locale='ja-JP'); p.set_default_timeout(400000)
    p.add_init_script('window.fakeLayers=true'); p.add_init_script(path=str(FAKE))
    p.add_init_script('Object.assign(fakeHeadset,{width:2064,height:2208,rate:0})')
    p.goto((pp.WORK / 'play' / opt.page).as_uri() + '#visit', wait_until='commit'); pp.boost()
    p.locator('[data-key="trial:vr"]').wait_for(); p.locator('[data-key="trial:vr"]').click()
    p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready'); p.wait_for_timeout(5000)
    if opt.hands != 'none': p.evaluate('()=>fakeHeadset.hands()'); p.evaluate(HANDS, hands(0))
    if opt.set: print('set', p.evaluate("o=>{Object.assign(lab.trial.u.graphics,o);return JSON.stringify(o)}", json.loads(opt.set)), flush=True)
    ahead = lambda cond, most=4000: p.evaluate(AHEAD, [cond, most])
    place = opt.place
    if place != 'lock':
        p.evaluate("async()=>{const T=lab.trial;T.trial.skip('lock');const t=performance.now();while(T.trial.stage!=='foot'&&performance.now()-t<120000)await new Promise(r=>setTimeout(r,200))}")
        p.wait_for_timeout(3000)
    if place in ('ride', 'stop', 'out'):
        print('board', p.evaluate('()=>lab.trial.trial.board()'), ahead(f"T.trial.stage==='seat'&&T.trial.frame.run>={opt.start}"), flush=True)
        if place != 'ride': p.evaluate("()=>lab.trial.trial.skip('drive')"); print('stop', ahead("T.trial.frame.stopped", 200), flush=True)
        # out: on foot in the open, beside the car at the end of the ride
        if place == 'out': print('leave', p.evaluate('()=>lab.trial.trial.leave()'), ahead("T.trial.stage==='foot'&&!T.trial.busy", 200), flush=True)
    if place.startswith('room:'):
        p.evaluate("name=>lab.trial.enterRoom(name)", place[5:]); p.wait_for_timeout(7000)
    p.wait_for_timeout(2500)
    p.evaluate("()=>{lab.trial.u.helmet.guide=null;fakeHeadset.manual=true}"); p.wait_for_timeout(800)
    n = round(opt.secs * opt.fps); out = Path(opt.out); out.parent.mkdir(parents=True, exist_ok=True)
    enc = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(opt.fps), '-c:v', 'mjpeg', '-i', 'pipe:0',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', str(out)], stdin=subprocess.PIPE)
    for i in range(round(opt.settle * opt.fps)): p.evaluate(SHOT, [opt.yaw, opt.pitch, 1 / opt.fps, 64])
    for i in range(n):
        t = i / opt.fps
        yaw = opt.yaw + opt.swing * math.sin(2 * math.pi * t / 8)
        if opt.hands == 'move': p.evaluate(HANDS, hands(t))
        url = p.evaluate(SHOT, [yaw, opt.pitch, 1 / opt.fps, opt.width])
        enc.stdin.write(base64.b64decode(url.split(',')[1]))
        if i % 60 == 0: print('frame', i, p.evaluate('()=>{const f=lab.trial.trial.frame;return [lab.trial.trial.stage,f.leg,f.run&&+f.run.toFixed(2)]}'), flush=True)
    enc.stdin.close(); enc.wait()
    print('done', out, n, 'frames'); b.close()
