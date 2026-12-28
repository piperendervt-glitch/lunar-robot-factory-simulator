"""The challenge mode under the page's own clock, with its worker, in Chrome.
Build QA first. usage: python tests/challenge-live.py"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=800, height=500))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(60000)
    page.add_init_script('''localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')''')
    page.goto(Path('play/qa.html').resolve().as_uri() + '?easy')
    value = page.evaluate
    press = lambda key: page.locator(f'[data-key="{key}"]:visible').first.click()
    value("lab.quality('low',{scale:30})")
    press('challenges'); press('challenge:open:dig'); press('challenge:start:dig')
    # The loading screen stands in between, then the sheet with the clock held.
    page.wait_for_function("lab.modal==='challengeInfo'&&!document.querySelector('#loading:not([hidden])')")
    t = value('lab.w.t'); page.wait_for_timeout(1500)
    assert value('lab.w.t') == t, 'the clock ran behind the sheet'
    press('close')
    page.wait_for_function('t=>lab.w.t>t+1&&lab.worker', arg=t)
    # A visitor who closes the page finds the run in the list again.
    value("lab.cmd('menu')"); press('challenge:leave')
    page.wait_for_timeout(500); page.reload()
    value("lab.quality('low',{scale:30})")
    press('challenges'); press('challenge:resume')
    page.wait_for_function("lab.modal==='challengeInfo'&&!document.querySelector('#loading:not([hidden])')")
    assert value('lab.w.t') > t
    press('close'); value("lab.cmd('speed:10000')")
    page.wait_for_function("lab.modal==='challengeResult'")
    end = value('({c:lab.w.challenge,t:lab.w.t,speed:lab.speed})')
    assert end['c']['lost']['why'] == 'time' and end['t'] - end['c']['end'] < 1, end
    page.wait_for_timeout(700)
    assert value('lab.w.t') == end['t'], 'the clock ran on'
    page.screenshot(path='logs/challenge/live.jpg')
    assert not errors, errors
    browser.close()
print('Challenge mode under the live clock ok')
