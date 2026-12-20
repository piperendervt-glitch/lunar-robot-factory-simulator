"""Audit both languages on the manual QA page. Open and use the actual controls."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from screens36 import screens

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                                  args=['--enable-webgl','--ignore-gpu-blocklist'])
    errors = []
    for locale in ('ja-JP','en-US'):
        page = browser.new_page(locale=locale,viewport={'width':1280,'height':720})
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(8000)
        page.goto(Path(os.getenv('QA_HTML','play/qa.html')).resolve().as_uri()+'?manual')
        page.wait_for_function('!!window.lab')
        page.evaluate('lab.render(9)')
        counts = {}
        for width,height in [(1280,720),(390,760),(320,600)]:
            page.set_viewport_size({'width':width,'height':height})
            for title,command in screens:
                # The components in the material editor are a subpage.
                # Inspect only the selected topic for that subpage.
                result = page.evaluate("""command=>{
                    lab.cmd('close')
                    lab.cmd('m:base')
                    lab.cmd(command)
                    if(!lab.modal)lab.adapt()
                    const dialog=document.querySelector('#modal .modal')||document.querySelector('#inspect')
                    const root=command.startsWith('metals:')?dialog.querySelector('#metalFlow'):dialog
                    const controls=[...root.querySelectorAll('button,input[type=radio]')]
                     .filter(e=>!e.closest('details:not([open])') && !e.closest('[hidden]') &&
                       e.dataset.key!=='close' && e.dataset.key!=='back'&&e.dataset.key!=='m:base')
                     .filter(e=>e.getClientRects().length)
                     .map(e=>e.type==='radio'?e.value:e.innerText.trim())
                    return {controls,overflow:dialog.scrollWidth-dialog.clientWidth,
                       text:root.innerText.slice(0,400),visible:root.getClientRects().length}
                }""",command)
                counts[title] = len(result['controls'])
                if (not result['visible'] or result['overflow']>1 or len(result['controls'])>3 or
                        any(v in result['text'] for v in ('NaN','undefined','mrad','N·m',' MJ')) or
                        any(not s or s in ('+','−','×','↑') for s in result['controls'])):
                    errors.append((locale,width,title,result))
        print(locale,counts,flush=True)
        page.set_viewport_size({'width':1280,'height':720})
        def expand(key):
            page.locator(f'#modal [data-section="{key}"] > summary').click()
        def click(key):
            page.locator(f'#modal [data-key="{key}"]:visible').first.click()
        page.evaluate("lab.cmd('m:base');lab.cmd('fleet')")
        expand('dispatch')
        click('planTask')
        assert page.locator('[data-key="issue:0"]').is_visible()
        click('drop:0')
        assert page.locator('#assignee').is_visible()
        click('close')
        page.evaluate("lab.cmd('ops')")
        expand('people')
        click('people')
        expand('booking')
        page.locator('#crewPlan [name=days]').fill('12')
        click('back')
        assert page.locator('[data-key="people"]:visible').count()
        click('earth')
        click('supply')
        expand('class')
        click('tier:large')
        expand('cargo')
        click('plus:feed')
        assert '1 kg' in page.locator('#flightSummary').inner_text()
        click('minus:feed')
        assert page.locator('[data-key=order]').is_disabled()
        click('close')
        page.evaluate("lab.cmd('production')")
        expand('processes')
        click('metals:12')
        assert page.locator('#metalFlow').is_visible()
        expand('design')
        assert page.locator('#metalFlow [data-key="notebook:relay"]').is_visible()
        click('notebook:lvdt')
        expand('notebooks')
        page.locator('[data-ex-action="amp"]').click()
        expand('measure')
        assert page.locator('.ex-results').is_visible()
        page.close()
    browser.close()
    assert not errors,errors
    print('PASS bilingual layouts, primary controls and disclosure navigation')
