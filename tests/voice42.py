"""Check changing language during narration in offline Chrome.
The clock advances for captions. Native audio still plays to completion.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as sw:
    browser = sw.chromium.launch(channel='chrome', args=['--enable-webgl','--ignore-gpu-blocklist'])
    page = browser.new_page(locale='ja-JP', offline=True, viewport=dict(width=1600,height=900))
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(60000)
    page.add_init_script("""
    localStorage.setItem('lrfs40.guideMode','"all"')
    {const now=performance.now.bind(performance);window.delta=0;performance.now=()=>now()+window.delta;}
    """)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    page.evaluate("lab.home()")
    def click(key):
        page.locator('[data-key="'+key+'"]:visible').first.click()
    for key in ['liftoff','skip']:
        click(key)
    def shot(js,previous=None):
        page.evaluate(js)
        if previous:
            page.wait_for_function("old=>{lab.run(0);return document.querySelector('#transmission').innerText!==old}",arg=previous[2],polling=100)
        result=page.evaluate("()=>{lab.run(0);return [document.documentElement.lang,lab.w.operator.spoken,document.querySelector('#transmission').innerText]}")
        print(result,flush=True)
        return result
    opening=shot('')
    switched=shot("lab.cmd('lang')")
    welcome=shot("window.delta+=60000",switched)
    first=shot("window.delta+=60000",welcome)
    hopper=shot("lab.cmd('machine:hopper');window.delta+=60000",first)
    sieve=shot("lab.cmd('lang');lab.cmd('machine:sieve');window.delta+=60000")
    assert opening[0]=='ja' and switched[0]=='en' and switched[2]!=opening[2]
    assert opening[1] in (['opening-06'],['opening-01','opening-06'])
    assert switched[1]==opening[1]
    expected=opening[1][:]
    for entry,clip in [(welcome,'ask-welcome'),(first,'guide-first'),(hopper,'guide-hopper')]:
        if Path('src/audio/voice/en',clip+'.ogg').exists():
            expected.append(clip)
        assert entry[1]==expected
    assert 'hopper' in first[2].lower() and 'hopper' in hopper[2].lower()
    assert sieve[0]=='ja' and sieve[1]==expected+['guide-sieve']
    assert not errors,errors
    browser.close()
