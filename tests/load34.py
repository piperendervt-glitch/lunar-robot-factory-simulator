"""Measure local navigation to the title and first contentful paint in Chrome."""
import json
import os
from pathlib import Path
from statistics import median
from playwright.sync_api import sync_playwright

out=Path('logs/34')
out.mkdir(parents=True,exist_ok=True)
paths=[Path('play/LunarRobotFactorySimulator.html'),Path('play/qa.html')]
if (out/'old.html').is_file():
    paths.append(out/'old.html')
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                               args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    report={'chrome':browser.version}
    for path in paths:
        rows=[]
        for _ in range(3):
            page=browser.new_page(locale='ja-JP',offline=True,viewport={'width':1280,'height':720})
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(path.resolve().as_uri())
            page.wait_for_selector('#home [data-key=liftoff]')
            page.wait_for_function("performance.getEntriesByName('first-contentful-paint').length>0")
            rows.append(page.evaluate("""()=>{
                const n=performance.getEntriesByType('navigation')[0]
                return {load_ms:n.loadEventEnd,fcp_ms:performance.getEntriesByName('first-contentful-paint')[0].startTime}
            }"""))
            if path==paths[0]:
                # A second benchmark for players who read the title first.
                page.wait_for_timeout(3000)
                page.evaluate("""()=>{
                    document.querySelector('[data-key=liftoff]').addEventListener('click',()=>window.start=performance.now())
                    const observer=new MutationObserver(()=>{
                        const line=document.querySelector('#subtitles')
                        if(line?.textContent.startsWith('こちら地球管制')){
                            window.firstCall=performance.now()-window.start
                            observer.disconnect()
                        }
                    })
                    observer.observe(document.querySelector('#intro'),{subtree:true,childList:true})
                }""")
                page.locator('[data-key=liftoff]').click()
                page.wait_for_function('window.firstCall>0')
                rows[-1]['click_to_caption_ms']=page.evaluate('firstCall')
            assert not errors,errors
            page.close()
        report[path.name]=dict(bytes=path.stat().st_size,samples=rows,
                               median={k:round(median(r[k] for r in rows),1) for k in rows[0]})
        print(path.name,report[path.name],flush=True)
    (out/'load.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    browser.close()
