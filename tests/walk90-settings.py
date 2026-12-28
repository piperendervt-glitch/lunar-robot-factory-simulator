"""After node build.mjs --qa, run python tests/walk90-settings.py."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


out = Path('logs/walk90')
out.mkdir(parents=True, exist_ok=True)
sizes = {'desktop': dict(width=1440, height=900), 'mobile': dict(width=390, height=844)}


def check(browser, locale):
    lang = locale[:2]
    page = browser.new_page(offline=True, locale=locale, viewport=sizes['desktop'])
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    modal = page.locator('#modal')
    advanced = modal.locator('.settingPage')
    speed = modal.locator('.stickSpeed')

    def expand(screen):
        assert modal.get_attribute('data-screen') == screen
        # The first page has none of this. VR is a page of the detailed settings.
        assert not speed.count()
        modal.locator('[data-key=settingsMore]').click()
        assert modal.locator('h2').inner_text().strip() == ('詳細設定' if lang == 'ja' else 'Detailed settings')
        modal.locator('[data-key="settingsMore:vr"]').click()
        assert speed.is_visible()
        if lang == 'ja':
            assert 'スティックで歩く速さ（VR）' in speed.inner_text()

    def value(scale, action=None):
        if action:
            speed.locator(f'[data-key="vrWalk:stickSpeed:{action}"]').click()
            assert page.evaluate("JSON.parse(localStorage['lrfs40.vrWalk']).stickSpeed") == scale
        assert speed.is_visible()
        shown = speed.inner_text()
        assert f'{scale:.1f}×' in shown and f'{scale * .9:.2f}' in shown, shown
        assert ('秒速' if lang == 'ja' else 'm/s') in shown, shown

    def capture(screen):
        for kind, size in sizes.items():
            page.set_viewport_size(size)
            advanced.scroll_into_view_if_needed()
            assert advanced.evaluate("""e=>{
              const m=e.closest('.modal'), box=m.getBoundingClientRect()
              return [m,e,...e.querySelectorAll('button,b')].every(n=>{
                const r=n.getBoundingClientRect()
                return r.left>=box.left-1 && r.right<=box.right+1 && n.scrollWidth<=n.clientWidth+1
              })
            }"""), (screen, locale, kind)
            page.mouse.move(0, 0)
            page.screenshot(path=out / f'{screen}-{lang}-{kind}.png')

    page.goto(Path('play/qa.html').resolve().as_uri() + '?manual')
    page.evaluate('lab.home()')
    page.locator('#home [data-key=startSettings]').click()
    expand('startSettings')
    value(1)
    value(.9, '-1')
    value(1, 'reset')
    capture('startSettings')
    value(1.1, '1')

    # Reload into the QA mission to check browser storage as well as shared state.
    page.set_viewport_size(sizes['desktop'])
    page.reload()
    page.evaluate("lab.render(9);lab.cmd('menu')")
    modal.locator('[data-key=settings]').click()
    expand('settings')
    value(1.1)
    value(1.2, '1')
    capture('settings')
    page.evaluate("lab.cmd('vrWalk')")
    value(1.2)
    value(1.1, '-1')
    page.evaluate("lab.cmd('settings')")
    expand('settings')
    value(1.1)
    value(1, 'reset')
    assert not errors, errors
    page.close()
    print('PASS 90', locale, 'title and mission settings, VR controls, persistence, desktop and mobile', flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--disable-background-networking', '--enable-webgl', '--ignore-gpu-blocklist'])
    for locale in ('ja-JP', 'en-US'):
        check(browser, locale)
    browser.close()
