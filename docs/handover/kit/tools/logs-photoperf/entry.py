"""How long the VR trial takes from the press of "Enter in VR" until the first place is shown.
usage: python entry.py <page in work/play> [<page> ...]   # each page is opened once, in the order given"""
import sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright
import psutil
sys.path.insert(0, str(Path(__file__).parent))
import pp
FAKE = pp.WORK / 'tests/fake-headset.js'
for page in sys.argv[1:]:
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', headless=True, args=pp.ARGS)
        p = b.new_page(viewport=dict(width=1600, height=850), locale='ja-JP'); p.set_default_timeout(400000)
        p.add_init_script('window.fakeLayers=true'); p.add_init_script(path=str(FAKE))
        p.add_init_script('Object.assign(fakeHeadset,{width:2064,height:2208,rate:0})')
        p.goto((pp.WORK / 'play' / page).as_uri() + '#visit', wait_until='commit'); pp.boost()
        p.locator('[data-key="trial:vr"]').wait_for(); p.wait_for_timeout(1500)
        psutil.cpu_percent(interval=None); t0 = time.time()
        p.locator('[data-key="trial:vr"]').click()
        p.wait_for_function('()=>lab.trial.entered'); t1 = time.time()
        p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready'); t2 = time.time(); load = psutil.cpu_percent(interval=None)
        n = p.evaluate('()=>lab.trial.view.renderer.info.programs.length')
        print(json.dumps(dict(page=page, entered=round(t1 - t0, 1), ready=round(t2 - t0, 1), programs=n, pc=load)), flush=True)
        b.close()
