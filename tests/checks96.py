"""The system tests in Chrome, done as their guide says: press the button in the
gold ring until the step is ticked off, and do by hand what has no button.
Needs the debug saves of this computer in private/debug-saves/saves.
usage: node serve-vr.mjs 8131 --checks --no-open     in another window
       python tests/checks96.py [desk] [test ...]    all without a headset"""
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ADDRESS = os.environ.get('CHECKS', 'http://127.0.0.1:8131/')
out = Path('logs/checks96'); out.mkdir(parents=True, exist_ok=True)
TESTS = {t['id']: t for t in json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import('./src/checks-list.mjs').then(m=>console.log(JSON.stringify(m.tests)))"], encoding='utf8'))}
# A slow software picture must not hold up the buttons. window.__draw shows it.
NO_DRAW = '''window.__draw=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements','clear','blitFramebuffer']){
 const G=WebGL2RenderingContext.prototype,o=G[k];G[k]=function(...a){if(window.__draw)return o.apply(this,a)}}'''


class Game:
    def __init__(self, sw, lang='ja-JP'):
        self.browser = sw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome') or None,
            args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        self.page = p = self.browser.new_context(viewport=dict(width=1280, height=720), locale=lang).new_page()
        self.errors = []
        p.set_default_timeout(15000); p.set_default_navigation_timeout(60000)
        p.on('pageerror', lambda e: self.errors.append(str(e)[:300]))
        p.on('console', lambda m: m.type == 'error' and self.errors.append(m.text[:300]))
        p.add_init_script(NO_DRAW + '''
          localStorage.getItem('lrfs40.graphics')||localStorage.setItem('lrfs40.graphics',JSON.stringify({preset:'low',level:'low'}))
          localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')''')
        p.goto(ADDRESS + '#checks'); p.locator('#modal[data-screen=checks]').wait_for(timeout=90000)

    def wait(self, s): self.page.wait_for_timeout(1000 * s)
    def ev(self, js, *a): return self.page.evaluate(js, *a)
    def key(self, k): self.page.keyboard.press(k); self.wait(.4)
    def hold(self, k, s): self.page.keyboard.down(k); self.wait(s); self.page.keyboard.up(k)
    def modal(self): return self.page.locator('#modal').inner_text() if self.page.locator('#modal').is_visible() else ''
    def body(self): return self.page.locator('body').inner_text()

    def click(self, key, button='left'):
        e = self.page.locator(f'[data-key="{key}"]:visible').first
        e.scroll_into_view_if_needed(); e.click(button=button); self.wait(.4)

    def named(self, name): self.page.get_by_role('button', name=re.compile(name)).locator('visible=true').first.click(); self.wait(.4)
    def sand(self): self.page.mouse.click(600, 560, button='right')

    def close(self):
        for _ in range(5):
            if not self.modal(): return
            self.key('Escape')

    def until(self, pattern, seconds=80):
        end = time.time() + seconds
        while time.time() < end:
            m = re.search(pattern, self.body())
            if m: return m.group(0)
            self.wait(.5)
        raise TimeoutError(pattern + ' :: ' + self.body()[-600:])

    def loaded(self): self.page.wait_for_function("()=>document.querySelector('#loading')?.hidden??true", timeout=90000); self.wait(.8)
    def base(self): self.page.wait_for_function("()=>!document.querySelector('#home')&&!document.querySelector('#game').hidden", timeout=90000); self.loaded()
    def ticks(self): return self.ev("()=>[...document.querySelectorAll('.checkSteps button')].map(b=>Number(b.ariaChecked==='true')).join('')")
    def ring(self): return self.ev("()=>{const r=document.querySelector('.checkRing')?.getBoundingClientRect();return r&&[r.x+r.width/2,r.y+Math.min(r.height/2,30)]}")

    def field(self, key, value):
        e = self.page.locator(f'[data-key="{key}"]:visible,#{key}:visible,[name="{key}"]:visible').first
        e.fill(str(value)); e.press('Tab'); self.wait(.4)

    def recipe(self, line, name):
        e = self.page.locator(f'#modal #batch-{line}').first
        e.select_option(label=next(o for o in e.locator('option').all_inner_texts() if o.startswith(name))); self.wait(.4)

    def begin(self, id):
        if not self.page.locator('#modal[data-screen=checks]').is_visible(): self.click('check:list')
        self.click('check:open:' + id); self.click('check:start:' + id)
        if TESTS[id]['scene'] in ('title', 'moonwalk'): self.loaded()
        else: self.base()

    def follow(self, id):
        self.begin(id)
        for i, step in enumerate(TESTS[id]['steps']):
            if i in HAND.get(id, {}): HAND[id][i](self)
            if step['keys'] and step['keys'][-1]:
                for _ in range(24):
                    if self.ticks()[i] == '1': break
                    at = self.ring()
                    # The buttons of the clock lie behind some windows.
                    if not at and step['keys'][-1].startswith('speed') and self.modal(): self.close()
                    elif at: self.page.mouse.click(*at); self.wait(.4); self.loaded()
                    self.wait(.3)
                assert self.ticks()[i] == '1', f'{id} step {i + 1}: {step["keys"]} :: {self.modal()[:400]}'
            elif self.ticks()[i] != '1': self.click(f'check:tick:{i}')


def esc(g): g.key('Escape'); g.key('Escape')
def pause(g, s, then=True): g.wait(s); g.click('speed:1')
def shortcut(k):
    def press(g):
        g.key(k); g.wait(.6)
        if k == 'v': g.key('Home')
        elif k == 'h': g.key('h')
        else: g.key('Escape'); g.close()
    return press


# What the steps ask for besides buttons, by test and step (from 0). It runs
# before the ring is followed.
HAND = {
    '01': {1: lambda g: (g.wait(2), g.named('スキップ')), 2: lambda g: g.base()},
    '02': {1: lambda g: (g.click('level:standard'), g.named('^打ち上げ'), g.loaded()), 2: lambda g: (g.wait(2), g.named('スキップ'), g.wait(2))},
    '03': {0: lambda g: (g.click('machine:rover0'), g.sand(), g.click('speed:10'), pause(g, 4)),
           4: lambda g: (g.page.reload(), g.wait(2), g.click('resume'), g.base())},
    '04': {0: lambda g: g.key('j'), 1: lambda g: g.key('j')},
    '05': {i: shortcut(k) for i, k in enumerate(['m', 'k', '/', 'n', 'y', 'v', 'h'])},
    '06': {i: lambda g: (g.base(), g.close(), g.click('menu'), g.click('title'), g.wait(1.5)) for i in (1, 2, 3)},
    '07': {1: lambda g: g.sand(), 2: lambda g: (g.until('積載 200'), g.click('speed:1'), g.click('machine:hopper', 'right'), g.click('speed:10'), g.until(r'砂 (19\d|200) kg'), g.click('speed:1'))},
    '08': {0: lambda g: g.key('q'), 2: esc},
    '14': {0: lambda g: g.key('t'), 1: lambda g: g.hold('w', 3), 2: lambda g: g.key('Escape')},
    '18': {0: lambda g: g.key('c'), 1: lambda g: (g.close(), g.key('r')), 3: esc},
    '19': {0: lambda g: g.key('l')},
    '20': {0: lambda g: g.key('c'), 1: lambda g: (g.field('x', 10), g.field('y', -18)), 3: esc},
    '24': {2: lambda g: g.hold('w', 2)},
    '25': {2: lambda g: (g.close(), g.click('speed:100'), pause(g, 12)), 4: lambda g: pause(g, 5),
           5: lambda g: (g.hold('w', 2), g.key('Escape')), 6: lambda g: (g.close(), g.click('speed:10'), pause(g, 12))},
    '27': {1: lambda g: g.close(), 2: lambda g: pause(g, 28)},
    '29': {1: lambda g: (g.page.locator('#modal select').first.select_option(label='弾道輸送'), g.wait(1)), 2: lambda g: g.field('g', 4.3)},
    '30': {1: lambda g: (g.field('kg', 5), g.field('g', 260))},
    '31': {0: lambda g: g.key('p'), 2: lambda g: (g.recipe(0, '砂型'), g.click('factory:once:0'), g.recipe(166, 'ボルト')), 3: lambda g: g.close()},
    '32': {1: lambda g: g.page.locator('#modal article').filter(has_text='いちばん早く戻る遠征').locator('button').first.click()},
    '33': {2: lambda g: g.close()},
    '36': {2: lambda g: (g.base(), g.hold('w', 2)), 3: lambda g: g.key('Escape')},
    '37': {1: lambda g: (g.wait(2), g.page.locator('button', has_text='›').locator('visible=true').last.click()), 2: lambda g: (g.named('^位相$'), g.named('^強さ$')), 3: lambda g: g.named('^閉じる')},
}
# What must be there in the end.
END = {'01': '238 Cr', '07': '280 Cr', '10': '✓ 電力を増やす', '11': '✓ ローバーを1台増やす', '12': '✓ 太陽電池の膜 4枚', '15': '✓ 鉄の板 6 kg', '16': '✓ 金属の梁',
       '17': '✓ 日陰の氷を取りに行く', '21': '✓ よその探査機を迎えて稼ぐ', '22': '人が住める部屋ができました', '23': '✓ 住む人を2人迎える', '26': '✓ 全員を地球へ帰す', '28': '✓ 試し撃ちをする', '35': '✓ この遠征を最後まで任せる'}


def desk(sw):
    """The list, a reload in the middle, a result, and the mission of the player."""
    g = Game(sw); p = g.page
    mission = "()=>[localStorage.getItem('lrfs40.world'),Object.keys(sessionStorage).filter(k=>k.startsWith('lrfs')).sort().join()]"
    # The player's own mission: a landing saved in the usual way.
    g.key('Escape'); p.goto(ADDRESS + '#'); p.reload(); g.wait(2)
    g.click('liftoff'); g.loaded(); g.wait(1); g.named('スキップ'); g.base(); g.click('menu'); g.click('store'); g.wait(.5)
    own = g.ev(mission); assert own[0] and own[1] == '', own[1]
    g.click('title'); g.wait(1); assert p.locator('#home [data-key=resume]').count()
    g.click('homePage:more'); g.click('check:list')
    g.begin('09'); assert '最初の材料がそろった基地' not in g.body()
    g.click('check:tick:0'); g.click('menu'); g.click('store'); g.click('title'); g.wait(1)
    assert g.ticks() == '10' and p.locator('#home [data-key=resume]').count()
    now = g.ev(mission); assert now[0] == own[0] and 'lrfs40.world' in now[1], 'the mission of a test stays in the tab'
    p.reload(); g.wait(2); assert g.ticks() == '10'
    g.click('resume'); g.base(); assert '770' in p.locator('#game').inner_text()
    p.locator('#checkGuide textarea').fill('メモ'); g.key('w'); g.click('check:result:hold'); g.wait(.6)
    kept = g.ev("()=>fetch('/checks/').then(r=>r.json()).then(o=>o.results['09'])")
    assert kept['verdict'] == 'hold' and kept['memo'] == 'メモw' and kept['steps'] == [1] and '日' in kept['clock'], kept
    # In English only the texts of the tests stay Japanese.
    p.locator('#checkGuide textarea').blur(); g.key('j'); g.wait(.6)
    foot = p.locator('.checkFoot').inner_text(); assert 'Pass' in foot and not re.search('[ぁ-んァ-ヶ一-龠]', foot), foot
    g.key('j')
    g.click('check:leave'); g.wait(1)
    assert not p.locator('#checkGuide').count() and p.locator('#modal[data-screen=checks]').is_visible()
    assert g.ev(mission) == own; g.key('Escape'); g.click('resume'); g.base(); assert '238 Cr' in g.body()
    g.ev("()=>fetch('/checks/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:'09',verdict:''})})")
    return g


wanted = sys.argv[1:] or ['desk', *(k for k, t in TESTS.items() if not t['headset'])]
failed = []
with sync_playwright() as sw:
    for id in wanted:
        start, g = time.time(), None
        try:
            if id == 'desk': g = desk(sw)
            else:
                g = Game(sw); g.follow(id)
                if id in END: g.until(END[id])
            assert not g.errors, g.errors
            print('OK', id, round(time.time() - start), flush=True)
        except Exception as e:
            failed.append(id); print('FAIL', id, str(e)[:900], flush=True)
        if g: g.browser.close()
sys.exit(bool(failed) and 'failed: ' + ' '.join(failed))
