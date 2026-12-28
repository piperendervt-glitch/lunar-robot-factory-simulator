"""Leave work windows open while the base runs, with the mouse and the keyboard, in offline Chrome.
Build QA first. usage: python tests/live57.py [ja|en|pages]"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('logs/live57'); out.mkdir(parents=True, exist_ok=True)
url = Path('play/qa.html').resolve().as_uri()
STOPPED = {'ja': '一時停止', 'en': 'PAUSED'}


def play(browser, lang, size):
    errors = []
    page = browser.new_page(offline=True, locale='ja-JP' if lang == 'ja' else 'en-US', viewport=dict(width=size[0], height=size[1]))
    page.set_default_timeout(20000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(url, timeout=60000)
    value = page.evaluate
    click = lambda key, scope='': page.locator(f'{scope} [data-key="{key}"]:visible').first.click()
    time = lambda: value('lab.w.t')
    stopped = lambda: STOPPED[lang] in page.locator('#elapsed').inner_text()
    refreshed = lambda: page.wait_for_function('at=>lab.shown.at>at', arg=value('lab.shown.at'))

    def runs(ms=700):
        before = time(); page.wait_for_timeout(ms)
        return time() > before

    def halted():
        # The clock stops at once. Its label follows at the next readout.
        page.wait_for_function("text=>document.querySelector('#elapsed').innerText.includes(text)", arg=STOPPED[lang], timeout=5000)
        return stopped() and not runs()

    # The choice is on when nobody has touched it. It is with the launch details.
    click('homePage:more')
    click('planFlight')
    click('details')
    box = page.locator('#liveWindows')
    assert box.is_checked()
    box.uncheck(); assert value("localStorage.getItem('lrfs40.liveWindows')") == 'false'
    box.check(); assert value("localStorage.getItem('lrfs40.liveWindows')") == 'true'
    page.locator('#liveWindows').scroll_into_view_if_needed()
    page.screenshot(path=str(out / f'{lang}-{size[0]}-details.png'))
    click('home', '.planControls')

    click('homePage:more')
    click('startBase:advanced')
    page.wait_for_function('lab.w?.t>866*86400')
    if stopped(): page.keyboard.press('Space')
    page.wait_for_function('t=>lab.w.t>t', arg=time())

    # Work windows leave the clock running, and its buttons stay in reach.
    click('production')
    assert runs() and not stopped()
    clock, window = page.locator('#clock').bounding_box(), page.locator('#modal .modal').bounding_box()
    assert clock['y'] + clock['height'] <= window['y'], (clock, window)
    click('speed:100', '#clock')
    assert value('lab.speed') == 100 and page.locator('#modal').is_visible()
    page.keyboard.press('Space'); page.wait_for_timeout(300)
    assert stopped() and not runs()
    page.keyboard.press('Space'); assert runs() and not stopped()
    page.keyboard.press('BracketLeft'); assert value('lab.speed') == 10
    page.keyboard.press('BracketRight'); assert value('lab.speed') == 100

    # A refresh keeps the open sections, the place on the page, the focus and
    # every choice that has not been sent.
    page.locator('[data-section=seed]>summary').click()
    select = page.locator('#seedDesk select[id^=batch-]').first
    current = select.input_value()
    other = select.evaluate('(e,now)=>[...e.options].map(o=>o.value).find(v=>v!==now)', current)
    select.select_option(other)
    offer = page.locator('#seedDesk output[id^=order-]').first.inner_text()
    amount = page.locator('#seedDesk input[type=number]:visible').first
    amount.fill('7'); amount.press('Enter')
    button = page.locator('#seedDesk [data-key^="factory:once:"]').first
    button.focus(); value("window.kept=document.activeElement")
    scroll = value("(()=>{const e=document.querySelector('#modal .modal');e.scrollTop=e.scrollTop+140;return e.scrollTop})()")
    heading = page.locator('#modal .modal').inner_text()
    for _ in range(2): refreshed()
    assert page.locator('#modal .modal').inner_text() != heading, 'the figures moved on'
    assert select.input_value() == other and amount.input_value() == '7'
    assert page.locator('#seedDesk output[id^=order-]').first.inner_text() == offer and offer
    assert value('document.activeElement===window.kept&&window.kept.isConnected')
    assert value("document.querySelector('[data-section=seed]').open")
    assert abs(value("document.querySelector('#modal .modal').scrollTop") - scroll) < 40
    # Typing is never interrupted.
    amount.click(); amount.press('End'); page.keyboard.type('5'); refreshed()
    assert amount.input_value() == '75' and value("document.activeElement.type") == 'number'
    page.keyboard.press('Enter')

    # Start a job here and watch it go on without closing the page.
    page.keyboard.press('BracketLeft')
    button.click()
    width = "parseFloat(document.querySelector('#seedDesk .seedLevel i')?.style.width||-1)"
    page.wait_for_function(width + '>=0')
    before = value(width); page.wait_for_function('n=>' + width + '>n', arg=before)
    page.screenshot(path=str(out / f'{lang}-{size[0]}-production.png'))
    assert not page.get_by_text('時間は止まっています' if lang == 'ja' else 'Time stands still').count()

    # Settings and questions stop it, and it goes on afterwards.
    click('close', '#modal'); click('menu')
    assert halted()
    click('settings', '#modal'); assert stopped() and not runs()
    page.screenshot(path=str(out / f'{lang}-{size[0]}-settings.png'))
    click('liveWindows', '#modal')
    click('close', '#modal'); assert runs()

    # With the choice off, every window stops the clock as it used to.
    for key in ('production', 'fleet'):
        click(key, '#tabs'); assert halted(), key
    page.keyboard.press('Space'); assert stopped() and not runs()
    page.keyboard.press('Escape')
    if page.locator('#modal').is_visible(): page.keyboard.press('Escape')
    assert runs()
    page.reload(timeout=60000)
    assert value("localStorage.getItem('lrfs40.liveWindows')") == 'false'
    assert not errors, errors
    page.close()


# Everything a script or the player adds to a page is left out.
CONTENT = '''()=>{
 const page=document.querySelector('#modal').cloneNode(true)
 for(const e of page.querySelectorAll('*'))for(const {name} of [...e.attributes])if(['open','src','aria-describedby'].includes(name))e.removeAttribute(name)
 return page.innerHTML
}'''


def pages(browser):
    """A page that followed the base reads exactly like the same page opened afresh."""
    errors = []
    page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=1600, height=900))
    page.set_default_timeout(20000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(url, timeout=60000)
    page.locator('[data-key="homePage:more"]').first.click()
    page.locator('[data-key="startBase:advanced"]').first.click()
    page.wait_for_function('lab.w?.t>866*86400')
    page.keyboard.press('Space')
    # Give the pages something to follow: a job, a rover on its way and a flight.
    page.evaluate("lab.cmd('production')")
    page.locator('[data-section=seed]>summary').click()
    page.locator('#seedDesk [data-key^="factory:once:"]').first.click()
    for key in ('production', 'fleet', 'schedule', 'ops', 'earth', 'notices', 'guide', 'contracts', 'port', 'industry', 'ledger', 'spaceport', 'pods',
                'polar', 'station:health', 'station:history', 'fission', 'driver', 'people', 'safety', 'inquiry', 'suits', 'teachMenu', 'catalog', 'sky'):
        page.evaluate("key=>{lab.cmd('close');lab.cmd('speed:100');lab.cmd(key)}", key)
        name = page.evaluate("document.querySelector('#modal').dataset.screen")
        assert name, key
        page.wait_for_function('at=>lab.shown.at>at', arg=page.evaluate('lab.shown.at'))
        page.wait_for_timeout(200)
        page.evaluate("lab.cmd('pause')")
        page.wait_for_function('lab.shown.t===lab.w.t')
        followed = page.evaluate(CONTENT)
        page.evaluate("key=>{lab.cmd('close');lab.cmd(key)}", key)
        fresh = page.evaluate(CONTENT)
        if followed != fresh:
            at = next((i for i, (a, b) in enumerate(zip(followed, fresh)) if a != b), min(len(followed), len(fresh)))
            raise AssertionError((key, followed[max(0, at - 160):at + 160], fresh[max(0, at - 160):at + 160]))
        print(key, len(fresh), flush=True)
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'), args=['--mute-audio'] + (['--disable-webgl', '--disable-gpu'] if os.getenv('FLAT') else ['--enable-webgl', '--ignore-gpu-blocklist']))
    langs = sys.argv[1:] or ['ja', 'en', 'pages']
    for lang in langs:
        if lang == 'pages': pages(browser)
        else: play(browser, lang, (1600, 900) if lang == 'ja' else (1000, 700))
        print(lang, 'ok')
    browser.close()
