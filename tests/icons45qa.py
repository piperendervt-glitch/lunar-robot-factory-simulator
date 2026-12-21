"""QA in offline Chrome via tests/shot.py. The normal HTML has no lab entry."""
import json


def run(page, out, errors):
    page.set_default_timeout(45000)
    session = page.context.new_cdp_session(page)
    def heap():
        session.send('HeapProfiler.collectGarbage')
        return session.send('Runtime.getHeapUsage')['usedSize']

    page.evaluate('lab.render(9)')
    assert page.evaluate('lab.iconStats.count===0')
    page.evaluate('window.snapshot45=JSON.stringify(lab.w)')
    # Include layout for the buttons but wait separately for off-screen images.
    def timed(cmd):
        return page.evaluate("""cmd=>{
          const start=performance.now()
          lab.cmd(cmd)
          const height=document.querySelector('#modal .modal').scrollHeight
          return performance.now()-start
        }""", cmd)

    def images():
        # Chrome retains layout boxes for folded content. Open each bill
        # after measuring the switch and check every drawing in it too.
        page.locator('#modal details').evaluate_all('folds=>{for(const d of folds)d.open=true}')
        page.wait_for_function("""()=>!lab.iconStats.waiting&&
         [...document.querySelectorAll('#modal img[data-icon]')].every(el=>
         !el.getClientRects().length||el.complete&&el.naturalWidth>0)""")

    page.evaluate('lab.cmd("close")')
    baseline = heap()
    times = {'catalog': timed('catalog')}
    images()
    keys = {}
    for key in ('structure', 'production', 'power', 'logistics', 'spaceport', 'architecture',
                'living', 'communications', 'maintenance', 'observation'):
        times[key] = timed('category:'+key)
        images()
        keys[key] = page.locator('.pickProduct').count()
        assert keys[key], key
    assert max(times.values()) <= 100, times
    print('Open and switch, ms', times, flush=True)
    count = page.evaluate('lab.iconStats.count')
    page.evaluate('lab.cmd("category:power")')
    images()
    assert count == page.evaluate('lab.iconStats.count'), 'Repeated render'
    page.keyboard.press('Escape')
    assert page.evaluate('snapshot45===JSON.stringify(lab.w)'), 'Menus changed saved data'
    after = heap()
    catalog = page.evaluate('lab.iconStats')
    print('Catalogue', catalog, flush=True)

    # Start the sheet cold. CSS does not determine the tested alpha mask.
    page.reload()
    page.wait_for_function('typeof lab!=="undefined"')
    page.evaluate('lab.render(9)')
    page.set_viewport_size({'width':2520, 'height':2850})
    page.wait_for_timeout(600)
    start = heap()
    results = []
    for lang in ['ja', 'en']:
        info = page.evaluate('jp=>lab.iconSheet(jp)', lang == 'ja')
        print(lang, info, flush=True)
        results.append(info)
        assert not info['blank'] and not info['duplicates'] and not info['edge'], info
        assert page.locator('#iconSheet b').evaluate_all(
            'labels=>labels.every(el=>el.textContent.length&&el.clientHeight<=53)'), 'sheet label overflow'
        page.screenshot(path=out/('sheet-'+lang+'.png'))
    page.evaluate('document.querySelector("#iconSheet").remove()')
    end = heap()
    report = {'browser':page.context.browser.version, 'openMs':times, 'buttons':keys,
              'catalogue':catalog, 'catalogHeapDelta':after-baseline,
              'sheetHeapDelta':end-start, 'sheets':results}
    print('JS heap after GC, bytes', after-baseline, end-start, flush=True)
    (out/'measurements.json').write_text(json.dumps(report, indent=2),encoding='utf8')

    # Open every hidden submenu and check all sizes with extra-large text.
    page.set_viewport_size({'width':390, 'height':844})
    page.evaluate('lab.cmd("settings");lab.cmd("textSize:130");lab.cmd("close")')
    for cmd in ['category:'+k for k in keys]+['metals:'+str(i) for i in range(15)]+['supply','fleet','assemblyDesign']:
        page.evaluate("""cmd=>{
          lab.cmd(cmd)
          for(const d of document.querySelectorAll('#modal details'))d.open=true
        }""", cmd)
        images()
        widths = page.locator('#modal .modal').evaluate('m=>[m.clientWidth,m.scrollWidth]')
        assert widths[1]<=widths[0]+1,(cmd,widths)
        if cmd=='supply':
            for label in page.locator('#manifest label[for^=qty-]').all():
                assert label.locator('img').get_attribute('data-icon')=='cargo:'+label.get_attribute('for')[4:]
        if cmd in ['metals:10','supply','assemblyDesign']:
            page.locator({'metals:10':'#recipe-lRover','supply':'#manifest','assemblyDesign':'#roverEditor'}[cmd]).evaluate(
                "e=>e.scrollIntoView({block:'start'})")
            page.screenshot(path=out/('large-'+cmd.replace(':','-')+'.png'))
    touch_check(page, out, errors, session, images)
    print('PASS nonempty and distinct pixels, transparent margins, cache reuse, save identity, compact UI',flush=True)


def touch_check(page, out, errors, session, images):
    # Long-press the drawing itself on a touch-enabled narrow viewport.
    # No order and no change of menu on release.
    page.evaluate('lab.cmd("category:structure")')
    images()
    frame = page.locator('.pickProduct[data-key="shape:frame"]')
    frame.scroll_into_view_if_needed()
    session.send('Emulation.setTouchEmulationEnabled', {'enabled': True})
    rect = frame.locator('img').bounding_box()
    touch = {'x':rect['x']+rect['width']/2,'y':rect['y']+rect['height']/2}
    before = page.evaluate('JSON.stringify(lab.w)')
    session.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[touch]})
    page.locator('#productDetail:visible img[src]').wait_for(timeout=5000)
    session.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    page.wait_for_timeout(350)
    assert frame.is_visible() and page.locator('#productDetail').is_visible()
    page.screenshot(path=out/'touch.png')
    assert before == page.evaluate('JSON.stringify(lab.w)')
    session.send('Emulation.setTouchEmulationEnabled', {'enabled': False})
    # Follow both kinds of missing part without placing an order.
    for selector,screen in [('item:', 'supply'),('metals:', 'production')]:
        page.evaluate('lab.cmd("category:production");lab.cmd("filterCatalog:short")')
        images()
        page.locator('.productBill .short[data-key^="'+selector+'"]').first.click()
        page.wait_for_function('s=>document.querySelector("#modal").dataset.screen===s', arg=screen, timeout=5000)
        assert before == page.evaluate('JSON.stringify(lab.w)')
    assert not errors, errors
    print('PASS long press and shortage links',flush=True)


def map_only(page, out, errors):
    page.evaluate('lab.render(9)')
    assert page.locator('#graphicsAlert').is_visible()
    page.keyboard.press('c')
    page.locator('[data-key="category:production"]').click()
    assert page.locator('#modal .pickProduct').count()
    assert not page.locator('#modal img').count()
    page.screenshot(path=out/'map-only.png')
    page.locator('#modal .pickProduct[data-key="kit:coil"]').click()
    assert page.locator('#buildSummary').is_visible()
    assert not page.locator('#buildSummary img, #quick img').count()
    page.keyboard.press('p')
    assert page.locator('.prod-stages').first.is_visible()
    assert not page.locator('#modal img').count()
    assert all('Using surface map' in message for message in errors), errors
    print('PASS map-only construction, selection and production without image frames', flush=True)
