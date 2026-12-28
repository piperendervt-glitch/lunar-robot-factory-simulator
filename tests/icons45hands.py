"""Play the normal offline release in Chrome using only clicks, hover and keys.

Invoked by shot.py [{"hands":"icons45"}]. Each language gets a fresh profile.
"""
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect


CATEGORIES = ('structure', 'production', 'power', 'logistics', 'spaceport',
              'architecture', 'living', 'communications', 'maintenance', 'observation')


def run(p, screenshot, lang, inspection=False):
    start = monotonic()
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(30000)
    ja = lang == 'ja'
    modal = p.locator('#modal')
    key = p.keyboard.press
    frame = p.locator('#catalogResults .pickProduct[data-key="shape:frame"]')

    def log(*entry):
        print(lang, round(monotonic()-start, 2), *entry, flush=True)

    def click(k, root='#modal'):
        b = p.locator(f'{root} button[data-key="{k}"]:visible').first
        b.click()
        log('click', k)

    def expand(section, root='#modal'):
        selector = f'{root} details[data-section="{section}"]'
        if not p.locator(selector+'[open]').count():
            p.locator(selector+' > summary').click()

    def rendered():
        # Pending images use visibility:hidden until decoded. Only unopened
        # folds are intentionally deferred by the renderer.
        expect(p.locator('img.objectIcon:not([src]):not(details:not([open]) *)')).to_have_count(0, timeout=60000)
        expect(p.locator('img.objectIcon:visible:not([alt]), img.objectIcon:visible[alt=""]')).to_have_count(0)

    def fits(selector):
        # Measure actual rendered boxes, including items below the scroll fold.
        items = p.locator(selector+':visible')
        assert items.count(), selector
        for element in items.all():
            box = element.bounding_box()
            assert box and box['x'] >= -1 and box['x']+box['width'] <= p.viewport_size['width']+1, (selector, box)

    def shot(name):
        rendered()
        p.wait_for_timeout(200)
        screenshot(lang+'-'+name)
        log('shot', name)
        assert not errors, errors

    def catalog():
        key('c')
        expect(modal).to_have_attribute('data-screen', 'catalog')
        for category in CATEGORIES:
            click('category:'+category)
            p.mouse.move(2, 2)
            rendered()
            expect(p.locator('#catalogResults .pickProduct img[src]').first).to_be_visible()
            fits('#catalogResults .pickProduct')
            shot('cat-'+category)
        for value, attribute in (('stocked', 'stocked'), ('short', 'missing')):
            click('filterCatalog:'+value)
            results = p.locator('#catalogResults .product')
            assert results.count() > 0, value
            expect(p.locator(f'#catalogResults .product:not([data-{attribute}="true"])')).to_have_count(0)
            log('filter', value, results.count())
            shot('filter-'+value)
        click('filterCatalog:all')
        p.locator('#catalogQuery').click()
        p.keyboard.type('フレーム' if ja else 'frame')
        expect(frame).to_be_visible()
        rendered()
        frame.hover()
        expect(p.locator('#productDetail img[data-icon="shape:frame"][src]')).to_be_visible()
        fits('#productDetail')
        shot('search')
        # Starting at the search box, visit the first result via the keyboard.
        p.mouse.move(2, 2)
        for _ in range(20):
            key('Tab')
            if p.locator('#catalogResults .pickProduct:focus').count():
                break
        expect(frame).to_be_focused()
        key('ArrowRight')
        key('ArrowLeft')
        expect(frame).to_be_focused()
        if ja:
            frame.click()
        else:
            key('Enter')
        expect(modal).to_be_hidden()

    def completed(text, name=None):
        # Use the game's displayed acknowledgements. A forecast is insufficient.
        for _ in range(4):
            key(']')
        notice = p.locator('#workSummary .workCount')
        expect(notice).to_be_visible(timeout=120000)
        notice.click()
        expect(p.locator('#workList')).to_contain_text(text, timeout=120000)
        for _ in range(4):
            key('[')
        log('confirmed', text)
        if name:
            shot(name)
        click('workClear', '#workList')

    def build():
        selected = p.locator('#buildSummary img[data-icon="shape:frame"]')
        expect(selected).to_be_visible()
        key('Shift+6')
        expect(p.locator('#quick [data-key="slot:5"] img[data-icon="shape:frame"]')).to_have_count(1)
        key('2')
        expect(p.locator('#buildSummary img[data-icon="kit:belt"]')).to_be_visible()
        key('6')
        expect(selected).to_be_visible()
        key('r')
        expect(p.locator('#action [data-key="place"]')).to_be_enabled()
        shot('preview-assigned')
        key('b')
        completed('継手を固定' if ja else 'Dovetail locked', 'built')
        key('Escape')

    def open_recipe(tab, part):
        key('p')
        expand('processes')
        click('metals:'+str(0 if tab == 1 else tab), '#modal [data-section="processes"]')
        if tab == 1:
            expand('branch', '#metalFlow')
            click('metals:1', '#metalFlow [data-section="branch"]')
        expand('make', '#metalFlow')
        recipe = p.locator('#recipe-'+part)
        recipe.locator('.recipeHead').hover()
        # A tall recipe can have its header in view and its output below
        # the fold. Roll the wheel to show both with the manufacturing button.
        top = p.locator('#modal .modal').bounding_box()['y']+(15 if ja else 68)
        p.mouse.wheel(0, round(recipe.bounding_box()['y']-top))
        p.wait_for_timeout(130)
        p.mouse.move(2, 2)
        rendered()
        expect(recipe.locator('.recipeHead img[src]')).to_be_visible()
        return recipe

    def manufacture():
        key('p')
        expect(p.locator('.prod-stages img').first).to_be_visible()
        shot('flow')
        expand('factory')
        click('assemblyDesign')
        images = []
        for preset in ('ice', 'haul'):
            p.locator(f'#roverEditor button[data-fit="{preset}"]').click()
            rendered()
            preview = p.locator('#roverEditor .roverTotals img[src]')
            expect(preview).to_be_visible(timeout=30000)
            images.append(preview.get_attribute('src'))
        assert images[0] and images[1] and images[0] != images[1]
        shot('design')
        click('close')
        # The developed base has stock for these precursors but no spare motor.
        for tab, part in [(8, 'rollCore'), (8, 'winding'), (8, 'motor'), (1, 'mold'),
                          (8, 'gearsSolid'), (8, 'hardware'), (10, 'lBelt')]:
            recipe = open_recipe(tab, part)
            order = recipe.locator(f'button[data-key="metal:{part}"]')
            expect(order).to_be_enabled()
            if part in ('motor', 'lBelt'):
                fits('#recipe-'+part)
                expect(recipe.locator('.recipeInput img[src]').first).to_be_visible()
                expect(recipe.locator('.recipeOutput img[src]').first).to_be_visible()
                shot('recipe-'+part)
            click('metal:'+part, '#recipe-'+part)
            expect(modal).to_be_hidden()
            completed('材料加工が完了しました' if ja else 'Process complete')
        recipe = open_recipe(10, 'lBelt')
        stock = recipe.locator('button[data-key="bill:stock:lBelt"]')
        expect(stock).to_contain_text('× 2')
        stock.click()
        expect(modal).to_have_attribute('data-screen', 'bill')
        shot('conveyor')
        click('close')

    def freight():
        key('u')
        click('supply')
        expand('cargo')
        click('plus:feed', '#manifest')
        expect(p.locator('#qty-feed')).to_have_value('1')
        rendered()
        expect(p.locator('label[for="qty-feed"] img[src]')).to_be_visible()
        fits('#manifest > .spread')
        shot('cargo')
        click('close')

    def large_text():
        click('menu', '#tools')
        click('settings')
        expand('sound')
        click('textSize:130')
        click('close')
        key('c')
        click('category:production')
        p.mouse.move(2, 2)
        rendered()
        fits('#catalogQuery')
        fits('.categories button')
        fits('#catalogResults .product')
        fits('#catalogResults .pickProduct')
        shot('type130')

    try:
        # This run works the single controls, so windows open on that side.
        p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        p.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri(), timeout=90000)
        expect(p.locator('html')).to_have_attribute('lang', lang)
        click('homePage:more', '#home')
        click('startBase:advanced', '#home')
        expect(p.locator('#elapsed')).to_contain_text('866', timeout=90000)
        if not inspection:
            catalog()
            build()
            manufacture()
            freight()
        key('l')
        expect(modal).to_have_attribute('data-screen', 'fleet')
        if not inspection:
            shot('fleet')
        for kind in (['builder'] if inspection else ['builder','rover']):
            expand(kind+'0')
            click('inspect:'+kind+':0')
            if kind=='rover':
                click('details35', '#action')
            head=p.locator('#inspect h2 img[src]')
            expect(head).to_be_visible()
            assert head.get_attribute('data-icon') in ('cargo:'+kind,'metal:l'+kind.capitalize())
            # On a phone the existing transient radio caption covers the
            # description. Read the heading and the detail after it fades.
            if not ja:
                # Allow the guide to start, then require a quiet interval.
                p.wait_for_timeout(950)
                p.locator('#transmission').wait_for(state='hidden', timeout=45000)
                p.wait_for_timeout(600)
                p.locator('#transmission').wait_for(state='hidden', timeout=45000)
            shot('inspect-'+kind)
            if inspection:
                log('PASS builder inspection')
                return
            click('deselect', '#inspect')
            if kind=='builder':
                key('l')
        key('Home')
        large_text()
        log('PASS')
    except Exception:
        if not p.is_closed():
            log('page errors', errors)
            log(modal.inner_text()[:700] if modal.is_visible() else p.locator('#game').inner_text()[:700])
            screenshot(lang+'-check')
        raise
