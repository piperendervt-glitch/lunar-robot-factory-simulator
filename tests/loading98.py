"""Every wait has a loading screen. node build.mjs, then

python tests/loading98.py [picture folder]   about 80 s

Chrome starts with an empty profile, so that every program has to be linked.
A wait counts as told when the screen names the place, says what is being done
and is really on top. What moves on it must be moved by the browser, not by
the page, which is busy.
"""
import sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
READ = """()=>{const e=document.querySelector('#loading'),t=q=>e.querySelector(q).innerText.trim(),r=e.getBoundingClientRect()
 return {on:!e.hidden&&!e.classList.contains('done'),how:['over','corner'].find(c=>e.classList.contains(c))||'full',
  title:t('h2'),step:t('.step'),bar:+/[\\d.]+/.exec(e.querySelector('.bar i').style.transform||'0')[0],
  top:e.contains(document.elementFromPoint(innerWidth*.6,innerHeight*.5)),
  moving:e.getAnimations({subtree:true}).filter(a=>a.playState==='running').flatMap(a=>a.effect.getKeyframes().flatMap(k=>Object.keys(k))).filter(k=>!['offset','easing','composite','computedOffset'].includes(k))}}"""


def visit(case):
    name, steps, title = case
    with sync_playwright() as p, tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        b = p.chromium.launch_persistent_context(profile, channel='chrome', headless=True, locale='ja-JP',
                                                 args=['--enable-webgl', '--ignore-gpu-blocklist'], viewport={'width': 1280, 'height': 720})
        q = b.new_page()
        q.set_default_timeout(90000)
        errors = []
        q.on('pageerror', lambda e: errors.append(str(e)))
        q.goto((root / 'play/LunarRobotFactorySimulator.html').as_uri(), wait_until='commit')
        if name == 'open':
            # Before the game itself has been read.
            q.wait_for_selector('#loading h2:not(:empty)', state='attached')
            first = q.evaluate("()=>[document.querySelector('#home')===null,document.querySelector('#loading h2').textContent,document.querySelector('#loading .step').textContent]")
            assert first[1:] == ['月面ロボット工場シミュレーター', 'ゲームを読み込んでいます'], first
            q.wait_for_selector('#home')
            q.wait_for_function("()=>{const e=document.querySelector('#loading');return e.hidden||e.matches('.corner,.done')}")
            assert q.evaluate("()=>document.elementFromPoint(200,360).closest('#home')!==null"), 'the title is still covered'
        else:
            q.wait_for_selector('#home')
            for s in steps:
                q.locator(f'[data-key="{s}"]:visible').first.click()
                if s == 'liftoff':
                    q.wait_for_function("()=>document.querySelector('#loading').hidden&&!!document.querySelector('[data-key=skip]')")
            q.wait_for_function("()=>{const e=document.querySelector('#loading');return !e.hidden&&!e.matches('.corner,.done')&&e.querySelector('h2').textContent}")
            seen = q.evaluate(READ)
            assert seen['on'] and seen['top'] and seen['title'] == title, seen
            assert seen['moving'] and set(seen['moving']) <= {'transform', 'opacity'}, seen
            if out:
                q.wait_for_timeout(1200)
                q.screenshot(path=str(out / f'loading-{name}.png'))
            clock = "()=>document.querySelector('#elapsed b')?.textContent"
            bars, steps_seen, times = [], set(), set()
            while True:
                s = q.evaluate(READ)
                if not s['on']:
                    break
                bars.append(s['bar'])
                steps_seen.add(s['step'])
                times.add(q.evaluate(clock))
                q.wait_for_timeout(150)
            assert bars == sorted(bars), bars
            assert '光と影を準備しています' in steps_seen, steps_seen
            assert len(times) == 1, f'the base went on behind the screen: {times}'
            q.wait_for_function("()=>document.querySelector('#loading').hidden")
            if out:
                q.screenshot(path=str(out / f'loading-{name}-after.png'))
        assert not errors, errors
        b.close()
    return name


cases = [('open', [], ''), ('base', ['homePage:more', 'startBase:advanced'], '発展した基地'), ('landing', ['liftoff', 'skip'], '着陸地点'),
         ('visit', ['homePage:visit', 'trial', 'trial:flat'], '約 13 年後の基地')]
with ThreadPoolExecutor(2) as pool:
    print('PASS a loading screen for:', ', '.join(pool.map(visit, cases)))
