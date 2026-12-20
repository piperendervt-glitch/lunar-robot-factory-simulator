"""Run python tests/quota31.py after building the production HTML and the two campaigns."""
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
GAME = (ROOT / os.getenv('QA_HTML', 'play/LunarRobotFactorySimulator.html')).as_uri()
SAVES = ('all/realistic/division', 'near/realistic/unloaded700')


def check(browser, name):
    source = (ROOT / 'logs/pass31' / (name + '.json')).read_text(encoding='utf-8')
    w = json.loads(source)
    assert w['v'] in (29,30) and w['realism']['preset'] == 'realistic'
    # Elapsed days, balance and save confirmation are checked in English.
    context = browser.new_context(locale='en-US', viewport={'width': 1280, 'height': 720})
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(error.stack or str(error)))
        # Inject one load only. The browser enforces its real quota on every
        # write, and a reload reads solely from the normal storage slot.
        page.add_init_script("""(() => {
            const key = 'lrfs37.world'
            const {getItem, setItem} = Storage.prototype
            const probe = window.storageProbe = {injected:0, quota:0, writes:0}
            if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
                Storage.prototype.getItem = function(k) {
                    if (this === localStorage && k === 'lrfs'+""" + str(w['v']) + """+'.world') {
                        Storage.prototype.getItem = getItem
                        probe.injected++
                        return """ + json.dumps(source, ensure_ascii=False) + """
                    }
                    return getItem.call(this, k)
                }
            }
            Storage.prototype.setItem = function(k, value) {
                try {
                    setItem.call(this, k, value)
                    if (this === localStorage && k === key) probe.writes++
                } catch (e) {
                    if (k === key && e.name === 'QuotaExceededError') probe.quota++
                    throw e
                }
            }
        })()""")
        page.goto(GAME)
        for attempt in range(2):
            if attempt:
                page.reload()
            page.locator('[data-key="resume"]').click()
            page.locator('#elapsed b').wait_for()
            elapsed = page.locator('#elapsed b').inner_text()
            assert elapsed.startswith(f"{int(w['t'] // 86400):,}d "), elapsed
            stats = page.locator('#stats').text_content()
            # During a radio outage the Earth HUD still shows the last report.
            balances = (w['credits'], w['downlink']['report']['credits'])
            assert any(f"Funds{int(c):,}" in stats for c in balances), (balances, stats)
            page.locator('#hud [data-key="menu"]:visible').first.click()
            page.locator('#modal [data-key="settings"]').click()
            page.locator('#modal details[data-section="save"] > summary').click()
            page.locator('#modal [data-key="save"]').click()
            notice = page.locator('#toast').text_content()
            probe = page.evaluate("""() => {
                const data = localStorage.getItem('lrfs37.world')
                return {...storageProbe, size:data?.length || 0, packed:data?.startsWith('~')}
            }""")
            print(name, 'reload' if attempt else 'initial', elapsed, len(source), probe,
                  notice, flush=True)
            assert probe['injected'] == 1 - attempt
            assert not errors, errors
            assert notice == 'Mission saved' and probe['writes'] and probe['size'], probe
            assert probe['quota'] and probe['packed'] and probe['size'] < len(source), probe
    finally:
        context.close()


if __name__ == '__main__':
    with sync_playwright() as sw:
        browser = sw.chromium.launch(channel='chrome', args=['--enable-webgl', '--ignore-gpu-blocklist'])
        failed = []
        for name in sys.argv[1:] or SAVES:
            try:
                check(browser, name)
            except AssertionError as error:
                failed.append((name, str(error)))
        browser.close()
        assert not failed, failed
