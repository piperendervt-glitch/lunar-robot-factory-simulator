"""The challenge mode in offline Chrome: the list, the difficulty, a run that is
lost, one that is won, and the mission that stays untouched. Build QA first.
usage: python tests/challenge.py [ja|en] [width height]"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

args = sys.argv[1:]
lang = args[0] if args else 'ja'
size = [int(a) for a in args[1:3]] or [1440, 810]
out = Path('logs/challenge'); out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    page = browser.new_page(offline=True, locale='ja-JP' if lang == 'ja' else 'en-US', viewport=dict(width=size[0], height=size[1]))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.set_default_timeout(60000)
    page.add_init_script('''localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')''')
    page.goto(Path('play/qa.html').resolve().as_uri() + '?manual')
    value = page.evaluate
    n = [0]

    def press(key):
        page.locator(f'[data-key="{key}"]:visible').first.click()

    def shot(name):
        n[0] += 1
        page.screenshot(path=str(out / f'{lang}-{size[0]}-{n[0]:02d}-{name}.jpg'), type='jpeg', quality=80)

    def fits():
        bad = value('''()=>{const m=document.querySelector('#modal .modal'),b=m.getBoundingClientRect(),list=[]
          if(b.left<-1||b.right>innerWidth+1)list.push('window '+b.left+' '+b.right)
          if(m.scrollWidth>m.clientWidth+1)list.push('scrolls sideways')
          for(const e of m.querySelectorAll('button')){const r=e.getBoundingClientRect()
            if(r.width&&(r.left<b.left-1||r.right>b.right+1||e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1))list.push(e.innerText)}
          return list}''')
        assert not bad, bad

    def screen(name):
        page.wait_for_function("k=>lab.modal===k", arg=name)
        fits()

    def begin():
        screen('challengeInfo')
        assert value('lab.w.t') == value('lab.w.challenge.from'), 'the clock ran behind the sheet'

    value('lab.home()')
    shot('title')
    mission = value("localStorage.getItem('lrfs40.world')")
    press('challenges'); screen('challenges'); shot('list')
    press('challenge:open:ice'); screen('challenge')
    press('challenge:level:realistic')
    press('challenge:pace:tight')
    assert not page.locator('[data-feature]').count(), 'the finer conditions have a page of their own'
    press('challenge:tune'); screen('challengeTune')
    page.locator('[data-feature=failures]').click()
    screen('challengeTune')
    assert not page.locator('[data-feature=failures]').is_checked()
    assert page.locator('[data-feature=remote]').is_disabled()
    page.locator('[data-multiplier=budget]').evaluate("e=>{e.value=2;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
    shot('tune'); fits()
    press('back'); screen('challenge')
    shot('sheet'); fits()
    press('challenge:start:ice'); begin(); shot('brief')
    state = value('({r:lab.w.realism,c:lab.w.challenge})')
    assert state['r']['preset'] == 'realistic' and not state['r']['failures'] and state['r']['multipliers']['budget'] == 2 and state['c']['pace'] == 'tight', state
    press('close')
    value('lab.run(20)'); value('lab.render()'); value('lab.run(0)')
    assert page.locator('#challengeGoal').is_visible()
    shot('goal')
    # Leave in the middle and come back to the same moment.
    value("lab.cmd('menu')"); screen('menu'); shot('pause')
    t = value('lab.w.t')
    press('challenge:leave'); screen('challenges')
    press('challenge:resume'); screen('challengeInfo')
    assert abs(value('lab.w.t') - t) < 40, (value('lab.w.t'), t)
    press('close')
    value("lab.cmd('challenge:again')"); screen('challengeAgain')
    press('challenge:restart'); begin()
    assert value('lab.w.realism.multipliers.budget') == 2 and not value('lab.w.realism.failures')
    # Nobody does anything until the time is up. The clock stops by itself.
    value('''()=>{lab.cmd('close');const c=lab.w.challenge;c.end=c.from+60;lab.run(90)}''')
    screen('challengeResult')
    lost = value('({c:lab.w.challenge,t:lab.w.t})')
    # With what Earth can know on screen, the news comes with the next report.
    assert lost['c']['lost'] == {'t': lost['c']['end'], 'why': 'time'} and lost['t'] - lost['c']['end'] <= 31, lost
    shot('lost')
    press('challenge:leave'); screen('challenges')
    # Solve one by the player's own order.
    press('challenge:open:rescue'); press('challenge:level:intro'); press('challenge:pace:none')
    press('challenge:start:rescue'); begin(); press('close')
    value("lab.cmd('easy:start:mend')"); value("lab.cmd('easy:start:charge')"); value("lab.cmd('close')")
    for _ in range(40):
        value('lab.run(300)')
        if value('lab.modal') == 'challengeResult':
            break
    screen('challengeResult'); shot('won')
    assert value('lab.w.challenge.won'), 'not solved'
    press('challenge:leave'); screen('challenges')
    assert page.locator('[data-key="challenge:open:rescue"] i.on').count() == 1
    assert page.locator('[data-key="challenge:resume"]').count() == 0, 'a finished run is not offered again'
    assert value("localStorage.getItem('lrfs40.world')") == mission, 'the mission was touched'
    page.reload(); value('lab.home()')
    press('challenges'); screen('challenges')
    assert page.locator('[data-key="challenge:open:rescue"] i.on').count() == 1
    assert not errors, errors
    browser.close()
print('Challenge mode in the browser', lang, size, 'ok')
