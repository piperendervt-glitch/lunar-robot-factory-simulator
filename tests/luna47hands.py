"""Chrome, offline release. Only mouse and keyboard actions. Read back public UI and saves."""
import json
from pathlib import Path
from playwright.sync_api import expect


def run(p, screenshot, lang, flat):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(45000)
    key = p.keyboard.press
    lab = p.locator('#luna')
    case = lab.locator('#lu-case')
    dlg = lab.locator('dialog')
    live = lab.locator('#lu-live')
    def click(cmd):
        p.locator(f'[data-key="{cmd}"]:visible').first.click()
    def btn(name):
        lab.locator(f'[data-lu="{name}"]:visible').click()
    def shot(name):
        p.wait_for_timeout(250)
        screenshot(lang+'-'+name)
        print(lang, name, 'errors', errors, flush=True)
        assert not errors, errors
    def opened():
        expect(lab).to_have_attribute('data-ready','2d' if flat else '3d',timeout=45000)
        expect(case).to_contain_text('#1756')
        for value in ('0.333 %','1.649 %'):
            expect(lab.locator('#lu-result')).to_contain_text(value)
        assert lab.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    def world():
        return p.evaluate("localStorage.getItem('lrfs40.world')")
    def to_control(selector):
        for _ in range(40):
            if lab.locator(selector+':focus').count():
                return
            key('Tab')
        raise AssertionError('No keyboard access to '+selector)
    def setting(name):
        return dlg.locator('[name="'+name+'"]')

    try:
        # This run works the single controls, so windows open on that side.
        p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        p.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri(), timeout=90000)
        assert not world()
        if not flat:
            shot('entrance')
        click('luna')
        opened()
        shot('flat' if flat else 'title-lab')
        if flat:
            btn('rock')
            expect(case).to_contain_text('#139')
            lab.locator('#lu-view canvas').nth(1).click()
            expect(dlg).to_be_visible()
            key('Escape')
            btn('close')
            return
        btn('info')
        expect(dlg).to_contain_text('FDTD')
        shot('explanation')
        key('Escape')
        if lang=='ja':
            # The centre of the first plate in the standard 1600 × 900 view.
            p.mouse.move(410,415)
            p.mouse.click(410,415)
            expect(dlg).to_have_attribute('data-pane','edit')
            expect(setting('layer')).to_have_value('1')
            key('Escape')
        btn('close')
        assert not world()
        click('liftoff')
        click('skip')
        p.locator('#firstSteps').wait_for()
        key('Space')
        click('production')
        p.locator('[data-section="processes"] > summary').click()
        p.locator('[data-key=luna]').scroll_into_view_if_needed()
        shot('production')
        before = world()
        assert json.loads(before)['v']==40
        elapsed = p.locator('#elapsed').inner_text()
        click('luna')
        opened()
        if lang=='ja':
            btn('info')
            key('Escape')
        key('ArrowRight')
        expect(case).to_contain_text('#218')
        key('ArrowRight')
        expect(case).to_contain_text('#1785')
        btn('next')
        expect(case).to_contain_text('#1559')
        btn('choose')
        p.keyboard.type('139')
        to_control('[name=class]')
        key('End')
        key('ArrowUp')
        expect(setting('class')).to_have_value('type2')
        to_control('[name=match]')
        key('End')
        key('ArrowUp')
        miss = dlg.locator('[data-lu=pick-6]')
        expect(miss).to_be_visible()
        shot('filter')
        miss.click()
        expect(case).to_contain_text('#139')
        expect(lab.locator('.lu-verdict .lu-error')).to_have_text('見逃し' if lang=='ja' else 'Miss')
        shot('miss')
        if lang=='en':
            p.mouse.move(8,735)
            p.mouse.wheel(0,600)
            shot('terrain')
            p.mouse.wheel(0,-600)
            p.wait_for_timeout(200)
        area = lab.locator('#lu-view canvas').first.bounding_box()
        x,y = area['x']+area['width']/2, area['y']+area['height']/2
        p.mouse.move(x,y)
        p.mouse.down(button='middle')
        p.mouse.move(x+30,y+28,steps=5)
        p.mouse.up(button='middle')
        p.mouse.wheel(0,-115)
        lab.locator('#lu-view button').last.click()
        shot('phase')
        for k in ('front','top','home'):
            btn(k)
        btn('settings')
        assert dlg.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        to_control('[name=mode]')
        was = live.inner_text()
        key('ArrowDown')
        expect(setting('mode')).to_have_value('boost5')
        assert was!=live.inner_text()
        to_control('[name=seed]')
        key('ArrowDown')
        expect(setting('seed')).to_have_value('12')
        to_control('[name=boost]')
        key('Space')
        expect(setting('boost')).not_to_be_checked()
        to_control('[name=plate1]')
        key('Space')
        expect(setting('plate1')).not_to_be_checked()
        shot('settings')
        key('Escape')
        btn('edit')
        original = live.inner_text()
        to_control('[name=phase]')
        key('Home')
        key('Tab')
        key('Space')
        assert original!=live.inner_text()
        expect(lab.locator('#lu-change')).to_contain_text('変更あり' if lang=='ja' else 'Edited')
        shot('cell')
        btn('undo')
        assert original==live.inner_text()
        key('Escape')
        btn('stats')
        expect(dlg.locator('#lu-summary')).to_be_visible(timeout=30000)
        shot('all')
        key('Escape')
        btn('settings')
        to_control('[name=quant]')
        key('End')
        expect(setting('quant')).to_have_value('32')
        key('Tab')
        key('End')
        expect(setting('count')).to_have_value('8')
        expect(setting('plate7')).to_be_checked()
        dlg.locator('summary').click()
        expect(setting('gap8')).to_be_visible()
        btn('reset')
        expect(setting('count')).to_have_value('3')
        expect(setting('quant')).to_have_value('0')
        key('Escape')
        btn('stats')
        key('Escape')
        expect(dlg).not_to_be_visible()
        btn('stats')
        summary=dlg.locator('#lu-summary')
        expect(summary).to_contain_text('91 / 103',timeout=30000)
        expect(summary).to_contain_text('12 / 79')
        expect(summary).to_contain_text('24 / 24')
        shot('baseline')
        key('Escape')
        assert world()==before
        assert p.locator('#elapsed').inner_text()==elapsed
        btn('close')
        expect(p.locator('#modal')).to_be_hidden()
        assert world()==before
        shot('surface')
        assert world()==before
        print(lang,'unchanged save bytes',len(before.encode()),'page errors',len(errors),flush=True)
        # No manual pause this time. The production catalogue and lab should
        # suspend time on their own, then let it run again on close.
        key('Space')
        p.wait_for_timeout(1400)
        key('c')
        click('category:production')
        p.wait_for_timeout(300)
        frozen=p.locator('#elapsed').inner_text()
        saved=world()
        click('luna')
        opened()
        btn('rock')
        expect(case).to_contain_text('#139')
        p.wait_for_timeout(3400)
        assert frozen==p.locator('#elapsed').inner_text()
        assert saved==world()
        btn('close')
        p.wait_for_function("s=>document.querySelector('#elapsed').innerText!==s",arg=frozen,timeout=10000)
        print(lang,'automatic pause and resume verified',flush=True)
        assert not errors,errors
    except Exception:
        shot('failed')
        raise
