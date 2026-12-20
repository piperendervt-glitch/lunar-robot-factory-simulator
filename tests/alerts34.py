"""Isolate the UI receiver. Supply samples to QA at a single simulation tick."""
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path('src/audio')
lines = {x['id']:x['text'] for x in json.loads((root/'voice-script.json').read_text(encoding='utf8'))['lines']}
events = ['event-power-low','event-night','event-supply','event-spill']
names = {base64.b64encode((root/'voice'/(k+'.ogg')).read_bytes()[:72]).decode():k for k in events}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),args=['--enable-webgl','--ignore-gpu-blocklist'])
    p=b.new_page(offline=True,locale='ja-JP')
    errors=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.add_init_script("""{
        const native=Audio, header="""+json.dumps(names)+"""
        window.heard=[]
        window.Audio=function(src){
            const a=new native(src), id=header[src.split(',')[1].slice(0,96)]
            if(id)a.addEventListener('playing',()=>heard.push(id))
            return a
        }
        const now=performance.now.bind(performance)
        window.delta=0
        performance.now=()=>now()+window.delta
    }""")
    p.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    p.evaluate('lab.home()')
    def click(k):
        p.locator('[data-key="'+k+'"]:visible').first.click()
    click('liftoff')
    click('skip')
    expect(p.locator('.stepHint')).to_have_count(0)
    p.evaluate('delta+=60001;lab.run(0)')
    expect(p.locator('.stepHint')).to_be_visible()
    p.set_viewport_size(dict(width=844,height=390))
    p.locator('#lesson h2').hover()
    p.mouse.wheel(0,120)
    p.wait_for_function("document.querySelector('#lesson').scrollTop>0")
    p.evaluate('lab.run(0)')
    expect(p.locator('.stepHint')).to_be_visible()
    p.locator('#lesson .stepHint').click()
    p.evaluate('lab.run(0)')
    expect(p.locator('.stepHint')).to_be_visible()
    p.set_viewport_size(dict(width=1280,height=720))
    click('repeatVoice')
    expect(p.locator('.stepHint')).to_have_count(0)
    click('skipLesson')
    # A single packet and an immediate repeat. No simulated advance or
    # inventory changes persist beyond this test page.
    p.evaluate("""()=>{
        const w=lab.w
        w.events.push('power')
        w.sun.vis=.96
        w.rovers[0].spilled=12
        w.landers.push({})
        lab.advance(0)
        w.landers.pop()
        w.events.push('power')
        lab.run(0)
    }""")
    for k in events:
        p.wait_for_function("id=>{lab.run(0);return heard.includes(id)}",arg=k,polling=120)
        expect(p.locator('#transmission')).to_contain_text(lines[k])
    assert p.evaluate('heard')==events
    click('notices')
    history=p.locator('.noticeRows').inner_text()
    for k in events:
        assert history.count(lines[k])==1,(k,history)
    assert not errors,errors
    print('PASS idle hint, replay reset, native alarm queue, duplicate suppression and notice text')
    b.close()
