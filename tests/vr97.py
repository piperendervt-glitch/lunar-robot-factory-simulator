"""Putting the headset on must not stop the page. node build.mjs --qa, then

python tests/vr97.py moonwalk   the spacewalk trial, about 40 s
python tests/vr97.py visit      the visit to the projected base, about 70 s

Chrome starts with an empty profile, so that no program is linked beforehand,
and VR is entered as soon as the card is there. While the programs are linked
the headset must show the sign, and no single step may hold the page for long.
Chrome calls a page unresponsive after some 15 s. The pretend headset leaves
out the real one's own load on the computer, hence the margin.
"""
import sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

what = sys.argv[1]
most = 4000
key, done = {'moonwalk': ('vrDemo:enter', '()=>rtScene.renderer.info.render.calls>300'),
             'visit': ('trial:vr', '()=>lab.trial.entered')}[what]
root = Path(__file__).resolve().parent.parent
with sync_playwright() as p, tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
    b = p.chromium.launch_persistent_context(profile, channel='chrome', headless=True,
                                             args=['--enable-webgl', '--ignore-gpu-blocklist'], viewport={'width': 1600, 'height': 850})
    q = b.new_page()
    q.set_default_timeout(120000)
    errors = []
    q.on('pageerror', lambda e: errors.append(str(e)))
    q.add_init_script("""window.fakeLayers=true;window.held=[]
      new PerformanceObserver(l=>{for(const e of l.getEntries())held.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})""")
    q.add_init_script(path=str(root / 'tests/fake-headset.js'))
    q.add_init_script('Object.assign(fakeHeadset,{width:2064,height:2208,rate:72})')
    q.goto((root / 'play/qa.html').as_uri() + '#' + what, wait_until='commit')
    enter = q.locator(f'[data-key="{key}"]')
    enter.wait_for()
    start = q.evaluate('()=>{held.length=0;return performance.now()}')
    enter.click()
    # The sign: pictures arrive long before the base can be drawn.
    q.wait_for_timeout(5000)
    early, ready = q.evaluate('()=>fakeHeadset.frames'), q.evaluate(done)
    q.wait_for_function(done)
    took = q.evaluate('()=>performance.now()') - start
    q.wait_for_timeout(15000 if what == 'moonwalk' else 8000)
    held = q.evaluate('()=>held')
    longest = max([d for _, d in held], default=0)
    print(f'{what}: base in the headset after {took / 1000:.0f} s, {early} pictures in the first 5 s, longest hold {longest} ms')
    assert not errors, errors
    assert ready or early > 30, 'nothing to see in the headset while the base is prepared'
    assert longest < most, held
    b.close()
