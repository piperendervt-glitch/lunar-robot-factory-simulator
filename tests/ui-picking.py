"""Play through surface selection in the QA build, with and without WebGL.

Run from the repository root after node build.mjs --qa. The QA clock stays
still between explicit advances. Use real clicks for all in-game interactions.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


URL = Path('play/qa.html').resolve().as_uri() + '?manual'
errors = []


def exercise(browser, flat):
    page = browser.new_page(viewport=dict(width=1280, height=720))
    page.set_default_timeout(10000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text[:400]) if msg.type == 'error' else None)
    if flat:
        # The same public fallback players get on a device without WebGL 2.
        page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
            HTMLCanvasElement.prototype.getContext=function(type,...args){
                return type.startsWith('webgl')?null:get.call(this,type,...args)
            }""")
    page.goto(URL)
    page.evaluate('()=>lab.render(9)')
    page.keyboard.press('j')
    assert page.locator('#graphicsAlert').is_visible() == flat, errors

    def button(key, parent='#hud'):
        return page.locator(f'{parent} [data-key="{key}"]:visible').first

    def close_selection():
        page.keyboard.press('Escape')
        assert page.locator('#inspect').is_hidden()
        assert page.evaluate('!lab.u.selected && !lab.modal')

    def select(x, y, kind, identity, label, right=False):
        # Never count a floating HUD marker as a click on the actual object.
        el = page.evaluate('([x,y])=>document.elementFromPoint(x,y).id', [x, y])
        assert el == 'surface', (kind, identity, x, y, el)
        page.mouse.click(x, y, button='right' if right else 'left')
        active = page.evaluate('lab.u.selected')
        assert active and (active['kind'], active.get('id')) == (kind, identity), (
            kind, identity, x, y, active, errors)
        heading = page.locator('#inspect h2')
        assert heading.is_visible() and label in heading.inner_text(), (active, label, errors)
        assert not errors, errors

    for earth in [False, True]:
        if earth:
            page.evaluate('()=>lab.plan()')
            button('level:realistic').click()
            button('launch').click()
            button('skip').click()
            page.evaluate('()=>lab.adapt()')
            assert page.locator('#earthReadout').is_visible()
        # Use independent, fixed screen points in the initial camera view.
        if flat:
            rover, hull, cell, pit, furnace = (668, 450), (583, 274), (754, 342), (760, 500), (662, 304)
        elif earth:
            rover, hull, cell, pit, furnace = (639, 344), (537, 249), (734, 273), (766, 373), (620, 247)
        else:
            rover, hull, cell, pit, furnace = (727, 530), (564, 381), (836, 451), (897, 583), (685, 378)
        print('Picking', 'map' if flat else '3D', 'reported' if earth else 'local', flush=True)
        before = page.evaluate('JSON.stringify(lab.w)')
        select(*rover, 'rover', 0, '回収車 01')
        assert button('pilot', '#inspect').is_visible()
        assert button('collect', '#inspect').is_visible()
        close_selection()
        select(*hull, 'base', 'base', '基地着陸船', right=True)
        button('earth', '#inspect').click()
        assert button('supply', '#modal').is_visible()
        page.keyboard.press('Escape')
        close_selection()
        select(*furnace, 'equipment', 'furnace', '焼結炉')
        close_selection()
        builder = (723, 298) if flat else (698, 252) if earth else (781, 382)
        select(*builder, 'builder', 1, '結合機 B')
        assert button('anchor:0:1', '#inspect').is_visible()
        close_selection()
        select(*cell, 'cell', 0, '#0')
        assert button('anchor:0', '#inspect').is_visible()
        close_selection()
        select(*pit, 'site', 1, '採掘点 #1')
        assert button('rock:1', '#inspect').is_visible()
        assert page.evaluate('JSON.stringify(lab.w)') == before
        button('rock:1', '#inspect').click()
        if earth:
            assert page.evaluate("lab.w.radio.queue.some(c=>c.cmd==='target' && c.rover===0)")
            assert page.evaluate('!lab.w.rovers[0].goal')
        else:
            assert page.evaluate('lab.w.rovers[0].goal?.id') == 1
        if page.locator('#inspect').is_visible():
            close_selection()
        assert not errors, errors
    if not flat:
        # Deploy a real reactor and book a flight through the player controls.
        print('Picking deployed reactor, HV line and landed supply craft', flush=True)
        page.reload()
        page.evaluate('()=>lab.plan()')
        for key in ['preset:minimum', 'rocket:heavy', 'plus:rover', 'plus:reactor',
                    'plus:battery', 'plus:cable', 'details']:
            button(key).click()
        page.locator('[data-feature="remote"]').check()
        button('launch').click()
        button('skip').click()
        button('ops', '#tabs').click()
        button('fission', '#modal').click()
        page.locator('#fissionForm [name="x"]').fill('-3')
        page.locator('#fissionForm [name="y"]').fill('-12')
        button('fissionJob:deploy', '#modal').click()
        page.evaluate('()=>{lab.run(1200);lab.adapt()}')
        assert page.evaluate('lab.w.fission.ready'), errors
        button('ops', '#tabs').click()
        button('fission', '#modal').click()
        button('watchReactor', '#modal').click()
        page.evaluate('()=>lab.adapt()')
        select(704, 215, 'fission', 'fission', '核分裂電源')
        close_selection()
        select(800, 489, 'cable', 'fission', '高圧送電線')
        close_selection()
        button('m:base', '#tabs').click()
        button('earth', '#tabs').click()
        button('supply', '#modal').click()
        button('plus:core', '#modal').click()
        button('order', '#modal').click()
        page.evaluate('()=>{lab.run(lab.w.order.left+2);lab.adapt()}')
        assert page.evaluate('lab.w.landers.length') == 1, errors
        button('earth', '#tabs').click()
        button('supply', '#modal').click()
        button('lander:0', '#modal').click()
        page.evaluate('()=>lab.adapt()')
        select(478, 346, 'lander', 0, '着陸機 01')
        close_selection()
    page.close()


with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
        args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    exercise(browser, False)
    exercise(browser, True)
    browser.close()
assert not errors, errors
print('PASS 3D and 2D object selection, context menu, reporting and read-only inspection')
