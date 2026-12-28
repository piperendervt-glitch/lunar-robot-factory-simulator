"""Production Chrome. No injected scripts, state access or clock edits."""
from pathlib import Path
from playwright.sync_api import expect


def run(p, screenshot):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(60000)
    panel = p.locator('#ryWork')

    def click(name):
        button = p.locator(f'[data-key="{name}"]:visible').first
        print(name, button.inner_text(), flush=True)
        button.click()

    def shot(name, wait=900):
        p.wait_for_timeout(wait)
        screenshot(name)
        assert not errors, errors

    try:
        p.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri(), timeout=90000)
        click('homePage:more')
        click('startBase:direct')
        expect(p.locator('#modal')).to_contain_text('上空で待機中', timeout=90000)
        click('ryView:ryuguBody')
        panel.wait_for()
        shot('globe', 8500)
        p.mouse.move(625, 480)
        p.mouse.wheel(0, -500)
        shot('globe-near')
        p.mouse.wheel(0, 500)
        p.mouse.down(button='middle')
        p.mouse.move(901, 556, steps=10)
        p.mouse.up(button='middle')
        shot('rotate')
        click('ryView:ryugu')
        shot('close', 2100)
        p.keyboard.press('KeyM')
        shot('map')
        x, y = (1600 - panel.bounding_box()['width']) / 2, 480
        p.mouse.dblclick(x, y)
        p.wait_for_timeout(650)
        # Centre on the craft, then select ground 1.5° to its east.
        # The chart scales the initial 360° field by 44 on focus.
        scale = (2*x - 36)/360*44
        p.mouse.click(x + round(1.5*scale), y)
        menu = p.locator('#ryTarget')
        expect(menu).to_be_visible(timeout=30000)
        print(menu.inner_text(), flush=True)
        shot('target')
        # On the low arc the craft slides beyond the reach of #691.
        click('ryJet:1')
        click('ryAdd:grip-691')
        click('ryAdd:mine')
        click('ryPlan')
        expect(panel).to_contain_text('18.00 / 0.000 kg')
        shot('plan')
        click('rySend')
        panel.locator('[data-key^="ryWarp:"]').last.click()
        expect(panel.locator('[data-reported="true"]')).to_have_count(3, timeout=90000)
        print(panel.inner_text(), flush=True)
        expect(panel).to_contain_text('18.00 / 0.000 kg')
        expect(panel.locator('.ryRead')).to_contain_text('岩をつかんでいます')
        expect(panel.locator('.ryRead')).to_contain_text('-1.005° / 1.158° · 0.00 m')
        click('ryLog')
        expect(panel).to_contain_text('跳ね返り 2 回')
        shot('report')
        click('ryView:ryugu')
        shot('dug', 8000)
        p.mouse.move(610, 475)
        p.mouse.down(button='middle')
        p.mouse.move(402, 531, steps=9)
        p.mouse.up(button='middle')
        shot('claw')
        print('PASS direct arrival, globe, map, jet, rock 691, dig, page errors', len(errors))
    except Exception:
        screenshot('check')
        print('Visible HUD', p.locator('body').inner_text()[-1250:], errors, flush=True)
        raise
