# Films a take one picture at a time. The page runs on a clock that only this
# script moves (shim.js), so every picture is finished however long it takes:
# the simulation is stepped, the ray tracer averages many samples, the picture
# is read back whole, and only then does the clock move on. Nothing is screen
# recorded, repeated or interpolated.
#
#   python tools/promo/film.py plan <take>     walks through the take quickly and notes when each mark falls
#   python tools/promo/film.py film <take>     films the clips that clips.py asks of the take
#
# Options: --size 3840|1920 (width), --samples N (ray samples a picture), --grid S (traced grid as a part of the picture),
#          --views N (pictures through different parts of the pixel, averaged into each finished one),
#          --only 3,4 (clip numbers), --draft 20 (every twentieth picture, saved as stills)
import argparse, base64, hashlib, json, os, pathlib, subprocess, sys, time
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]; OUT = ROOT / 'logs/promo/film'; OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(HERE))
from clips import CLIPS, FPS, TAKES
FRAME = 1000 / FPS; W, H = 1600, 900
CURSOR = """(()=>{const make=()=>{if(document.getElementById('__cur'))return;const c=document.createElement('div');c.id='__cur';
c.style.cssText='position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-200px,-200px)';
c.innerHTML='<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 1 L2 17 L6.5 13 L9.5 20 L12 19 L9 12 L15 12 Z" fill="#fff" stroke="#111" stroke-width="1.3"/></svg>';
const r=document.createElement('div');r.id='__ring';r.style.cssText='position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid #ffc94a;border-radius:50%;z-index:2147483646;pointer-events:none;opacity:0';
document.documentElement.append(r,c);
addEventListener('mousemove',e=>{c.style.transform='translate('+e.clientX+'px,'+e.clientY+'px)'},true);
addEventListener('mousedown',e=>{const at='translate('+e.clientX+'px,'+e.clientY+'px) scale(';r.animate([{opacity:1,transform:at+'.5)'},{opacity:0,transform:at+'1.4)'}],{duration:450,easing:'ease-out'})},true)};
if(document.documentElement)make();addEventListener('DOMContentLoaded',make)})()"""
STEADY = """async()=>{const S=window.rtLight?.state,g=lab.u.graphics,label=document.querySelector('#viewPreparing');let n=0
 const busy=()=>!label.hidden||g.rayTracing&&S&&!rtLight.failed&&S.compiled&&!S.admitted
 while(busy()&&n<20000){__film.again();await __film.settle();await __film.wait(6);n++}return n}"""


class Film:
    def __init__(self, page, a):
        self.p, self.a, self.t, self.mouse = page, a, 0.0, (W / 2, H / 2)
        self.cdp = page.context.new_cdp_session(page)
        # Set from this session, or the pictures come back at the size of the view instead of the screen.
        self.cdp.send('Emulation.setDeviceMetricsOverride', dict(width=W, height=H, deviceScaleFactor=a.size / W, mobile=False))
        self.marks = {}; self.queue = []; self.fine = None; self.still = False

    # ---- clock
    def quality(self, fine):
        if self.a.mode == 'plan' or fine == self.fine: return
        self.fine = fine
        self.p.evaluate("""([scale,grid,samples])=>{lab.u.renderScale=scale;if(window.rtLight)Object.assign(rtLight.state,{dynamic:false,timed:false,scale:grid,history:samples,samples:12})}""",
                        [100 * self.a.size / W, self.a.grid, max(64, 4 * self.a.samples)] if fine else [60, .36, 60])
        if fine: self.p.evaluate(STEADY)

    def run(self, ms):
        target = self.t + ms
        while self.t < target - 1e-6:
            shot = self.queue[0] if self.queue else None
            due = shot[0] if shot else 1e12
            near = self.still or due - self.t < 45 * FRAME
            self.quality(near)
            step = min(FRAME if near or self.a.mode == 'film' and self.a.exact else 2 * FRAME, target - self.t, max(1e-3, due - self.t))
            if not self.p.evaluate("async ms=>{if(window.rtLight)rtLight.state.again=null;__film.step(ms);return __film.settle()}", step): print('NOT SETTLED at', self.t, flush=True)
            self.t += step
            while self.queue and self.queue[0][0] <= self.t + 1e-6: self.capture(self.queue.pop(0))

    def capture(self, shot):
        _, clip, i, n = shot
        T0 = time.time()
        rays = self.p.evaluate("([views,samples])=>__film.expose(views,samples)", [self.a.views, self.a.samples])
        T1 = time.time(); data = base64.b64decode(self.cdp.send('Page.captureScreenshot', {'format': 'png', 'optimizeForSpeed': True, 'clip': {'x': 0, 'y': 0, 'width': W, 'height': H, 'scale': 1}})['data'])
        T2 = time.time(); clip.add(i, n, data, rays)
        if self.a.draft: print(f'  picture {i} views and rays {rays} trace {T1 - T0:.2f} read {T2 - T1:.2f} since last {T0 - getattr(self, "last", T0):.2f} size {len(data) >> 10} KB', flush=True); self.last = time.time()

    # ---- pointer
    def move(self, x, y, ms=420):
        x0, y0 = self.mouse; n = max(1, round(ms / FRAME))
        if abs(x - x0) + abs(y - y0) < 1: n = 1
        for i in range(1, n + 1):
            k = i / n; k = k * k * (3 - 2 * k)
            self.p.mouse.move(x0 + (x - x0) * k, y0 + (y - y0) * k); self.run(FRAME)
        self.mouse = (x, y)

    def click(self, x, y, button='left', count=1):
        self.move(x, y); self.run(120)
        for c in range(1, count + 1):
            self.p.mouse.down(button=button, click_count=c); self.run(60); self.p.mouse.up(button=button, click_count=c)
            if c < count: self.run(70)
        self.run(FRAME)

    def find(self, loc, wait=15000):
        end, tries = self.t + wait, 0
        while True:
            try:
                if loc.count() and loc.is_visible(): break
            except Exception: pass
            if self.t > end: self.p.screenshot(path=str(OUT / 'not-seen.png')); raise RuntimeError('not seen: ' + str(loc))
            # Unpacking a saved base takes real time. Give it that before the clock moves.
            tries += 1
            if tries <= 60: self.p.evaluate("async()=>{__film.again();await __film.settle();await __film.wait(50)}")
            else: self.run(100)
        far = loc.evaluate("e=>__film.glide(e)")
        if far: self.run(700)
        b = loc.bounding_box(); return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2

    def drag(self, x1, y1, x2, y2, ms=900, button='left', alt=False):
        self.move(x1, y1, 300)
        if alt: self.p.keyboard.down('Alt')
        self.p.mouse.down(button=button); self.move(x2, y2, ms); self.p.mouse.up(button=button)
        if alt: self.p.keyboard.up('Alt')

    # ---- the steps of a take, as in takes.py
    def do(self, s):
        p = self.p; cmd, _, a = s.partition(':')
        if cmd == 'mark': self.marks[a] = self.t
        elif cmd == 'wait': self.run(int(a))
        elif cmd == 'cursor': p.evaluate("v=>{for(const id of ['__cur','__ring'])document.getElementById(id).style.display=v?'':'none'}", a == 'on')
        elif cmd == 'subs': p.evaluate("v=>{let e=document.getElementById('__subs');if(!e){e=document.createElement('style');e.id='__subs';document.head.append(e)}e.textContent=v?'':'#transmission,#subtitles{opacity:0!important}'}", a == 'on')
        elif cmd in ('click', 'rclick'): self.click(*map(float, a.split(',')), button='right' if cmd == 'rclick' else 'left')
        elif cmd == 'move': self.move(*map(float, a.split(',')))
        elif cmd in ('btn', 'xbtn', 'sum', 'txt', 'dkey'):
            loc = {'btn': lambda: p.locator('button:visible', has_text=a), 'xbtn': lambda: p.get_by_role('button', name=a, exact=True), 'sum': lambda: p.locator('summary:visible', has_text=a),
                   'txt': lambda: p.get_by_text(a, exact=False), 'dkey': lambda: p.locator('[data-key="' + a + '"]:visible')}[cmd]().first
            self.click(*self.find(loc))
        elif cmd == 'pick':
            sel, _, v = a.rpartition('='); loc = p.locator(sel).first; self.move(*self.find(loc)); self.run(250); loc.select_option(v); self.run(FRAME)
        elif cmd == 'fill':
            sel, _, v = a.rpartition('='); self.click(*self.find(p.locator(sel).first), count=3); self.do('type:' + v)
        elif cmd == 'type':
            for c in a: p.keyboard.type(c); self.run(150)
        elif cmd == 'into':
            p.locator(a).first.evaluate("e=>__film.glide(e,'start',800)"); self.run(900)
        elif cmd == 'key': p.keyboard.press(a); self.run(FRAME)
        elif cmd == 'hold': k, ms = a.split(','); p.keyboard.down(k); self.run(int(ms)); p.keyboard.up(k)
        elif cmd in ('drag', 'mdrag', 'adrag'): self.drag(*map(float, a.split(',')), button='middle' if cmd == 'mdrag' else 'left', alt=cmd == 'adrag')
        elif cmd == 'wheel':
            x, y, d, n = (list(map(float, a.split(','))) + [1])[:4]; self.move(x, y, 200)
            for _ in range(int(n)): p.mouse.wheel(0, d); self.run(60)
        elif cmd == 'waitbtn':
            text, _, ms = a.rpartition(','); self.until(lambda: p.locator('button:visible', has_text=text).count() > 0, int(ms), text)
        elif cmd == 'until': ms, _, js = a.partition(','); self.until(lambda: p.evaluate('()=>!!(' + js + ')'), int(ms), js)
        elif cmd == 'load':
            slot = OUT / 'slot.json'; subprocess.run(['node', str(HERE / 'slot.mjs'), str(ROOT / a), str(slot)], check=True); slot = json.loads(slot.read_text(encoding='utf-8'))
            p.evaluate("([v,d])=>localStorage.setItem('lrfs'+v+'.world',d)", [slot['v'], slot['data']]); p.reload(); self.begin()
        elif cmd == 'eval': print('EVAL', str(p.evaluate(a))[:1500], flush=True)
        elif cmd == 'steady': p.evaluate(STEADY)
        elif cmd == 'cam':   # cam:x,y,z,az,alt,dist,fov>x,y,z,az,alt,dist,fov,ms: a camera path (one pose alone sets it)
            path = [list(map(float, q.split(','))) for q in a.split('>')]; ms = path[-1].pop() if len(path) > 1 else 0; n = max(1, round(ms / FRAME))
            for i in range(n + 1):
                k = i / n; k = k + self.a.ease * (k * k * (3 - 2 * k) - k)
                v = [x + (y - x) * k for x, y in zip(path[0], path[-1])]
                p.evaluate("v=>{Object.assign(lab.u,{focus:[v[0],v[1],v[2]],az:v[3],alt:v[4],dist:v[5],fov:v[6],snap:true})}", v)
                if i < n: self.run(FRAME)
        elif cmd == 'follow':   # follow:rover,height,az,alt,dist,fov>az,alt,dist,fov,ms: a camera path around a moving rover
            head, _, tail = a.partition('>'); r, z, *one = map(float, head.split(',')); *two, ms = map(float, tail.split(',')); n = max(1, round(ms / FRAME))
            for i in range(n + 1):
                v = [int(r), z] + [x + (y - x) * i / n for x, y in zip(one, two)]
                p.evaluate("v=>{const r=lab.w.rovers[v[0]];window.__aim??=[r.x,r.y];__aim[0]+=(r.x-__aim[0])*.12;__aim[1]+=(r.y-__aim[1])*.12;Object.assign(lab.u,{focus:[__aim[0],__aim[1],v[1]],az:v[2],alt:v[3],dist:v[4],fov:v[5],snap:true})}", v)
                if i < n: self.run(FRAME)
            p.evaluate("()=>{delete window.__aim}")
        elif cmd == 'camsave': p.evaluate("()=>{const u=lab.u;window.__pose=['focus','pan','az','alt','dist','fov'].map(k=>[k,u[k]&&typeof u[k]==='object'?JSON.parse(JSON.stringify(u[k])):u[k]])}")
        elif cmd == 'camback': p.evaluate("()=>{for(const [k,v] of __pose)if(v===undefined)delete lab.u[k];else lab.u[k]=v;lab.u.snap=true}"); self.run(FRAME)
        elif cmd == 'still':
            self.still = True; self.run(45 * FRAME); self.still = False; data = []
            class Keep:
                def add(self, i, n, d, rays): data.append((d, rays))
            self.capture((0, Keep(), 0, 1)); (OUT / (self.a.take + '-' + a + '.png')).write_bytes(data[0][0]); print('still', a, 'rays', data[0][1], flush=True)
        elif cmd == 'shot': p.screenshot(path=str(OUT / (self.a.take + '-' + a + '.png')))
        else: raise SystemExit('unknown step ' + s)

    def until(self, test, ms, what):
        end = self.t + ms
        while not test():
            if self.t > end: print('NOT REACHED', what[:70], flush=True); return
            self.run(100)

    def begin(self):   # the page loads on real time, then stands still
        self.p.wait_for_function("()=>!!window.lab && !!performance.getEntriesByName('surface images ready').length", timeout=120000)
        time.sleep(3)
        self.p.evaluate("()=>__film.hold()"); self.p.evaluate("()=>{__film.step(1);return __film.settle()}"); self.p.evaluate(STEADY)
        self.fine = None


class Clip:
    def __init__(self, n, a):
        self.n, self.a, self.seen, self.repeats, self.plain, self.t0 = n, a, set(), 0, 0, None; self.path = OUT / f'clip{n:02d}.mkv'; self.p = None

    def add(self, i, total, data, rays):
        if self.t0 is None: self.t0 = time.time()
        if self.a.draft:
            (OUT / f'draft-{self.n:02d}-{i:04d}.png').write_bytes(data); return
        if not self.p:
            self.p = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'png', '-i', 'pipe:0',
                '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv444p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-g', '30',
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-fps_mode', 'passthrough', str(self.path.with_suffix('.part.mkv'))], stdin=subprocess.PIPE)
        d = hashlib.sha256(data).hexdigest(); self.repeats += d in self.seen; self.plain += not rays[0]; self.seen.add(d); self.p.stdin.write(data)
        if i % 60 == 59 or i == total - 1: print(f'clip {self.n:02d} picture {i + 1}/{total} views and rays {rays} {(time.time() - self.t0) / (i + 1):.2f} s each', flush=True)
        if i == total - 1:
            self.p.stdin.close(); assert self.p.wait() == 0
            got = int(subprocess.check_output(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', str(self.path.with_suffix('.part.mkv'))]).decode().strip().strip(','))
            assert got == total, (got, total); self.path.with_suffix('.part.mkv').replace(self.path)
            print(f'clip {self.n:02d} done: {total} pictures, {self.repeats} identical to an earlier one, {self.plain} not averaged', flush=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['plan', 'film']); ap.add_argument('take'); ap.add_argument('--size', type=int, default=3840)
    ap.add_argument('--views', type=int, default=8); ap.add_argument('--samples', type=int, default=16); ap.add_argument('--grid', type=float, default=.5); ap.add_argument('--only', default=''); ap.add_argument('--draft', type=int, default=0); ap.add_argument('--exact', action='store_true')
    ap.add_argument('--ease', type=float, default=.6); ap.add_argument('--html', default='play/qa.html'); a = ap.parse_args()
    if a.mode == 'plan': a.size = 800
    plan = OUT / (a.take + '.json'); level = 'low' if a.mode == 'plan' else 'photoreal'
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', headless=True, args=['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--enable-gpu', '--ignore-gpu-blocklist'])
        ctx = b.new_context(viewport=dict(width=W, height=H), device_scale_factor=a.size / W, locale='en-US', offline=True); p = ctx.new_page(); p.set_default_timeout(60000)
        errors = []; p.on('pageerror', lambda e: errors.append(str(e)[:300])); p.on('dialog', lambda d: d.accept())
        p.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
        p.add_init_script("if(!localStorage.getItem('lrfs40.graphics')){localStorage.setItem('lrfs40.graphics',JSON.stringify({preset:'%s',level:'%s'}));localStorage.setItem('lrfs40.ja','false')}" % (level, level))
        p.add_init_script(path=str(HERE / 'shim.js')); p.add_init_script(CURSOR)
        p.goto((ROOT / a.html).as_uri()); f = Film(p, a); f.begin(); t0 = time.time()
        if a.mode == 'film':
            marks = json.loads(plan.read_text())['marks'] if plan.exists() else {}; only = {int(x) for x in a.only.split(',') if x}
            for n, (sec, take, mark, start, out, speed, *_) in enumerate(CLIPS):
                if take != a.take or only and n not in only: continue
                total = round(out * FPS); clip = Clip(n, a); base = marks[mark] + 1000 * start
                f.queue += [(base + i * speed * FRAME, clip, i, total) for i in range(total) if not a.draft or i % a.draft == 0]
            f.queue.sort(key=lambda q: q[0]); clips = len(f.queue)
            for x, y in zip(f.queue, f.queue[1:]): assert y[1] is x[1] or y[2] == 0, f'clips {x[1].n} and {y[1].n} overlap in {a.take}'
        for s in TAKES[a.take]:
            f.do(s)
            if a.mode == 'film' and clips and not f.queue: break
        if a.mode == 'plan': plan.write_text(json.dumps({'marks': f.marks, 'end': f.t}, indent=1)); print('PLAN', a.take, 'ends at %.1f s,' % (f.t / 1000), 'took %.0f s' % (time.time() - t0), {k: round(v / 1000, 2) for k, v in f.marks.items()}, flush=True)
        else:
            off = {k: round(v - marks[k]) for k, v in f.marks.items() if abs(v - marks.get(k, v)) > 50}
            if off: print('MARKS MOVED (ms)', off, flush=True)
            assert not f.queue, 'the take ended before its clips did'
        print('ERRORS', len(errors), errors[:4], flush=True); b.close()


if __name__ == '__main__': main()
