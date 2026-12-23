# A player at the game: moves the mouse, clicks, turns the wheel and types the
# way a hand does, and films what the screen shows. It uses the picture by
# picture camera of tools/promo/film.py, so the page runs on a clock that only
# this script moves. The player has no other way into the game than mouse and
# keys. What it reads from the page is where things are on the screen, and
# whether the event it is waiting for has happened.
import json, math, pathlib, random, sys, time
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'tools/promo'))
import film
from film import Film, FRAME, W, H, STEADY
OUT = ROOT / 'logs/gameplay'
# The pointers Windows shows over a page. Headless Chrome paints none.
POINTER = """(()=>{const pics={
arrow:[1,1,'<path d="M1.5 1 L1.5 17.2 L5.4 13.6 L8.1 19.6 L10.7 18.5 L8 12.6 L13.2 12.3 Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/>'],
hand:[7,1,'<path d="M6 2.6c0-2 2.9-2 2.9 0v5.6c.3-1.3 2.6-1.2 2.7.2 .5-1.1 2.6-.9 2.6.5 .5-.9 2.3-.6 2.3.8v4.6c0 3.4-1.7 5.6-5.2 5.6-3 0-4.2-1.1-5.4-3.2L2.700 12c-.8-1.400 1-2.600 2-1.500L6 12Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/>'],
grab:[10,10,'<path d="M4.500 11.500 L3.200 9.500c-.8-1.400 1-2.300 1.900-1.200L6.300 9.800V5c0-1.700 2.200-1.700 2.300 0V4c0-1.700 2.400-1.700 2.400 0v.8c.1-1.600 2.400-1.500 2.400.1V6.500c.2-1.300 2.200-1.200 2.200.3v6c0 3.400-1.900 5.200-5 5.200-2.700 0-4-1-5.100-3.200Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/>'],
grabbing:[10,10,'<path d="M4.500 12.200 L4.400 9.600c0-1.500 1.800-1.500 1.900-.2V8.300c.1-1.600 2.200-1.600 2.300-.1V7.800c.2-1.500 2.300-1.500 2.400 0V8c.2-1.400 2.300-1.300 2.400.2V8.900c.3-1.100 2.200-1 2.200.4v3.500c0 3.400-1.900 5.200-5 5.200-2.700 0-4.600-1.300-5.700-3.700Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/>'],
crosshair:[11,11,'<path d="M11 1v20M1 11h20" stroke="#000" stroke-width="3"/><path d="M11 1.500v19M1.500 11h19" stroke="#fff" stroke-width="1.200"/>'],
text:[11,11,'<path d="M8 2h2q1 0 1 1v16q0 1-1 1H8m6-18h-2q-1 0-1 1v16q0 1 1 1h2" fill="none" stroke="#000" stroke-width="2.600"/><path d="M8 2h2q1 0 1 1v16q0 1-1 1H8m6-18h-2q-1 0-1 1v16q0 1 1 1h2" fill="none" stroke="#fff" stroke-width="1"/>']}
let node,shown='',x=-99,y=-99
const make=()=>{if(node)return;node=document.createElement('div');node.id='__cur';node.style.cssText='position:fixed;left:0;top:0;width:24px;height:24px;z-index:2147483647;pointer-events:none';document.documentElement.append(node)}
window.__pointer=()=>{make();const e=document.elementFromPoint(x,y);let c=e?getComputedStyle(e).cursor:'default'
 if(c==='auto')c=e&&(e.tagName==='INPUT'&&/text|number|search/.test(e.type)||e.tagName==='TEXTAREA')?'text':'default'
 const k=c==='pointer'||c==='help'?'hand':c==='grab'||c==='grabbing'||c==='crosshair'||c==='text'?c:'arrow'
 if(k!==shown){shown=k;node.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24">'+pics[k][2]+'</svg>'}
 node.style.transform='translate('+(x-pics[k][0])+'px,'+(y-pics[k][1])+'px)'}
addEventListener('mousemove',e=>{x=e.clientX;y=e.clientY},true)
if(document.documentElement)make();else addEventListener('DOMContentLoaded',make)})()"""


class Player(Film):
    def __init__(self, page, a, take, sink=None):
        super().__init__(page, a)
        self.take, self.sink, self.rolling, self.n = take, sink, False, 0
        self.r = random.Random(take.split('.')[0]); self.cuts = []; self.trace = []

    # ---- clock: whole pictures only, each one filmed while the camera rolls
    def run(self, ms):
        for _ in range(max(1, round(ms / (FRAME if self.a.exact else 2 * FRAME)))): self.tick()

    def tick(self):
        filming = self.rolling and self.sink
        step = FRAME if self.a.exact else 2 * FRAME
        if not self.p.evaluate("async ms=>{if(window.rtLight)rtLight.state.again=null;__film.step(ms);window.__pointer?.();return __film.settle()}", step): print('NOT SETTLED at', self.t, flush=True)
        self.t += step
        if filming: self.sink(self)
        if self.rolling: self.n += 1

    def roll(self, name='', settle=True):   # start filming
        self.quality(True)
        if settle and self.sink and self.a.exact: self.idle(45 * FRAME)
        self.rolling = True; self.cuts.append([name, self.t, None, self.n, self.p.evaluate('()=>performance.now()')]); self.say('ROLL ' + name)

    def cut(self):
        self.rolling = False; self.cuts[-1][2] = self.t; self.say('CUT'); self.quality(False)

    def say(self, what):
        self.trace.append((round(self.t), what)); print(f'{self.t / 1000:7.1f}s {self.n:6d} {what}', flush=True)

    # ---- hand
    def travel(self, x, y, size=30, over=True):
        """Moves the pointer as a hand does: longer for far and small targets, on a slight bow, now and then a little too far."""
        x0, y0 = self.mouse; d = math.hypot(x - x0, y - y0)
        if d < 1.5: return
        r = self.r; ms = (150 + 125 * math.log2(d / max(8, size) + 1)) * r.uniform(.9, 1.3)
        if over and d > 220 and r.random() < .35:
            k = 1 + r.uniform(.015, .04); ox, oy = x0 + (x - x0) * k + r.uniform(-5, 5), y0 + (y - y0) * k + r.uniform(-5, 5)
            self.stroke(min(W - 2, max(1, ox)), min(H - 2, max(1, oy)), ms); self.run(r.uniform(40, 90)); self.stroke(x, y, r.uniform(120, 190))
        else: self.stroke(x, y, ms)

    def stroke(self, x, y, ms, bow=None):
        x0, y0 = self.mouse; dx, dy = x - x0, y - y0; d = math.hypot(dx, dy); n = max(2, round(ms / FRAME)); r = self.r
        bow = r.gauss(0, .045) * d if bow is None else bow; nx, ny = (-dy / d, dx / d) if d else (0, 0); px, py = r.uniform(0, 6), r.uniform(0, 6)
        i = 0
        while i < n:
            i = min(n, i + (1 if self.a.exact else 2)); u = (i / n) ** .86; k = u * u * u * (u * (6 * u - 15) + 10)
            b = bow * math.sin(math.pi * k); s = .35 * math.sin(math.pi * i / n) * min(1, d / 80)
            self.p.mouse.move(x0 + dx * k + nx * b + s * math.sin(i * .71 + px), y0 + dy * k + ny * b + s * math.sin(i * .93 + py)); self.tick()
        self.mouse = (x, y)

    def idle(self, ms):
        """Waits and watches. The hand rests on the mouse and shifts a little now and then."""
        end = self.t + ms; r = self.r
        while self.t < end - FRAME / 2:
            left = end - self.t
            if left > 1100 and r.random() < .5:
                a = r.uniform(0, 6.28); far = r.choice([3, 5, 9, 16]); x, y = self.mouse
                self.stroke(min(W - 20, max(20, x + far * math.cos(a))), min(H - 20, max(20, y + far * math.sin(a))), r.uniform(180, 420))
            self.run(min(max(FRAME, end - self.t), r.uniform(350, 1300)))

    def press(self, button='left', count=1):
        r = self.r
        for c in range(1, count + 1):
            self.p.mouse.down(button=button, click_count=c); self.run(r.uniform(65, 115)); self.p.mouse.up(button=button, click_count=c)
            self.run(r.uniform(60, 110) if c < count else FRAME)

    def tap(self, x, y, button='left', count=1, size=30):
        self.travel(x, y, size); self.run(self.r.uniform(90, 230)); self.press(button, count)

    # ---- finding things on the screen
    def find(self, loc, wait=15000):
        """Waits for something to appear, and scrolls the panel it is in when it is hidden there."""
        end, tries = self.t + wait, 0
        while True:
            try:
                if loc.count() and loc.is_visible(): break
            except Exception: pass
            if self.t > end: self.p.screenshot(path=str(OUT / 'not-seen.png')); raise RuntimeError('not seen: ' + str(loc))
            tries += 1
            if tries <= 60 and not self.rolling: self.p.evaluate("async()=>{__film.again();await __film.settle();await __film.wait(50)}")
            else: self.run(100)
        # Can it be clicked where it is, with a little room around it?
        see = """e=>{const b=e.getBoundingClientRect(),x=b.x+b.width/2,hit=y=>{const h=document.elementFromPoint(x,y);return h&&(e===h||e.contains(h))},y=b.y+b.height/2
          let box=null;for(let n=e.parentElement;n;n=n.parentElement)if(n.scrollHeight>n.clientHeight+1&&/auto|scroll/.test(getComputedStyle(n).overflowY)){box=n.getBoundingClientRect();break}
          return {ok:!!hit(y)&&(!box||b.y>box.y+4&&b.bottom<box.bottom-18),box:box&&[box.x,box.y,box.width,box.height]}}"""
        q = loc.evaluate(see)
        if not q['ok'] and q['box']:
            x, y, w, h = q['box']; mx, my = self.mouse
            if not (x < mx < x + w and y < my < y + h): self.travel(x + w * self.r.uniform(.35, .65), y + h * self.r.uniform(.35, .6), 160, False)
            ms = self.r.uniform(520, 760)
            if loc.evaluate("(e,ms)=>__film.glide(e,'center',ms)", ms): self.run(ms + self.r.uniform(120, 260))
        if not loc.evaluate(see)['ok']: self.say('COVERED ' + str(loc)[:120])
        b = loc.bounding_box(); return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2

    def spot(self, loc):
        """A point inside something on the screen, not always its exact middle."""
        x, y = self.find(loc); b = loc.bounding_box(); g = lambda s: max(-.3, min(.3, self.r.gauss(0, .13))) * s
        return x + g(min(b['width'], 160)), y + g(b['height']), min(b['width'], b['height'])

    def loc(self, what):
        p = self.p; kind, _, v = what.partition('=')
        if kind == 'key': return p.locator(f'[data-key="{v}"]:visible').first
        if kind == 'css': return p.locator(v).first
        if kind == 'text': return p.get_by_text(v, exact=False).locator('visible=true').first
        raise ValueError(what)

    def click(self, what, button='left', count=1): x, y, s = self.spot(self.loc(what)); self.say(f'click {what} at {x:.0f},{y:.0f}'); self.tap(x, y, button, count, s)
    def point(self, what): x, y, s = self.spot(self.loc(what)); self.travel(x, y, s)
    def ground(self, x, y, h=0):
        """Where a place on the Moon is on the screen."""
        q = self.p.evaluate("([x,y,h])=>lab.projection.ground(x,y,h)", [x, y, h]); return q[0], q[1]
    def tapGround(self, x, y, button='right', h=0):
        a, b = self.ground(x, y, h); self.say(f'{button} ground {x},{y} at {a:.0f},{b:.0f}'); assert 0 < a < W and 0 < b < H, 'off screen'; self.tap(a, b, button)
    def key(self, k, wait=0):
        self.say('key ' + k); self.p.keyboard.down(k); self.run(self.r.uniform(60, 110)); self.p.keyboard.up(k); self.run(FRAME)
        if wait: self.idle(wait)
    def hold(self, k, ms):
        for x in k: self.p.keyboard.down(x)
        self.run(ms)
        for x in k: self.p.keyboard.up(x)
    def type(self, text):
        for c in text: self.p.keyboard.type(c); self.run(self.r.uniform(85, 210))
    def pan(self, dx, dy, ms=700, at=None, button='left'):
        """Drags the ground, or with the middle button turns the view."""
        x, y = at or (W / 2 + self.r.uniform(-120, 120) - dx / 2, H / 2 + self.r.uniform(-40, 80) - dy / 2); self.travel(x, y, 90, False)
        self.p.mouse.down(button=button); self.run(50); self.stroke(x + dx, y + dy, ms); self.run(60); self.p.mouse.up(button=button); self.run(FRAME)
    def turn(self, dx, dy=0, ms=900, at=None): self.pan(dx, dy, ms, at, 'middle')
    def wheel(self, amount, at=None, ms=None):
        """Turns the wheel: amount is the whole roll, negative comes closer."""
        if at: self.travel(*at, 90, False)
        n = max(4, round((ms or 120 + abs(amount) * .8) / (FRAME if self.a.exact else 2 * FRAME))); w = [math.sin(math.pi * (i + .5) / n) for i in range(n)]; s = sum(w)
        for q in w: self.p.mouse.wheel(0, amount * q / s); self.tick()
        self.run(60)
    def show(self, what, ms=800):
        """Scrolls a panel until something in it stands near the top."""
        loc = self.loc(what)
        if loc.evaluate("(e,ms)=>__film.glide(e,'start',ms)", ms): self.run(ms + 150)
    def pick(self, css, value):
        """Chooses from a list. The list a browser opens is outside the page, so it cannot be filmed."""
        self.point('css=' + css); self.idle(300); self.loc('css=' + css).select_option(value); self.run(300)
    def fill(self, css, text): self.click('css=' + css, count=3); self.idle(200); self.type(str(text)); self.run(200)
    def until(self, js, ms=60000, idle=False, what=None):
        end = self.t + ms
        while not self.p.evaluate('()=>!!(' + js + ')'):
            if self.t > end: self.say('NOT REACHED ' + (what or js)); self.p.screenshot(path=str(OUT / 'not-reached.png')); raise RuntimeError('not reached: ' + js)
            self.idle(300) if idle else self.run(100)
        self.say('reached ' + (what or js)[:60])
    def hear(self, more=400):
        """Lets Mission Control finish the sentence."""
        self.until('!__speaking()', 30000, True, 'end of the sentence'); self.idle(more)
    def shot(self, name): self.p.screenshot(path=str(OUT / f'{name}.png'))


def open_page(pw, a, lang, level, hold=True):
    b = pw.chromium.launch(**a.launch)
    ctx = b.new_context(viewport=dict(width=W, height=H), device_scale_factor=a.size / W, locale='ja-JP' if lang == 'ja' else 'en-US', offline=True); p = ctx.new_page(); p.set_default_timeout(60000)
    errors = []; p.on('pageerror', lambda e: (errors.append(str(e)[:300]), print('PAGE ERROR', str(e)[:300], flush=True))); p.on('dialog', lambda d: d.accept())
    p.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
    p.add_init_script("if(!localStorage.getItem('lrfs40.graphics')){localStorage.setItem('lrfs40.graphics',JSON.stringify({preset:'%s',level:'%s'}));localStorage.setItem('lrfs40.ja','%s')}" % (level, level, 'true' if lang == 'ja' else 'false'))
    p.add_init_script(path=str(ROOT / 'tools/promo/shim.js')); p.add_init_script(path=str(HERE / 'sound.js')); p.add_init_script(POINTER)
    p.goto((ROOT / a.html).as_uri()); return b, p, errors
