"""Isolate the UI receiver. Supply samples to QA at a single simulation tick."""
import base64
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path('src/audio')
lines = {x['id']:x['text'] for x in json.loads((root/'voice-script.json').read_text(encoding='utf8'))['lines']}
# --legacy keeps all original checks for a QA build from request 34. In 35
# the open-ended guide replaced step hints and lesson replay. In 36 only
# hazards have a 60 s cooldown and descriptive reports replace directives.
legacy = '--legacy' in sys.argv
hazards = ['event-power-low','event-night']
reports = ['guide-landing','guide-spill']
muted = ['event-supply','event-spill','event-teach','lesson-done']
events = hazards + (muted[:2] if legacy else reports)
if not legacy:
    muted.append('guide-slide')
names = {base64.b64encode((root/'voice'/(k+'.ogg')).read_bytes()[:72]).decode():k for k in events+muted}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),args=['--enable-webgl','--ignore-gpu-blocklist'])
    p=b.new_page(offline=True,locale='ja-JP')
    errors=[]
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.add_init_script("""{
        const native=Audio, header="""+json.dumps(names)+"""
        window.heard=[];window.ended=[]
        window.Audio=function(src){
            const a=new native(src), id=header[src.split(',')[1].slice(0,96)]
            if(id)a.addEventListener('playing',()=>heard.push(id))
            if(id)a.addEventListener('ended',()=>ended.push(id))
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
    if legacy:
        expect(p.locator('.stepHint')).to_have_count(0)
    else:
        click('hideFirst')
        click('hideMouse')
        p.evaluate('lab.run(0)')
        expect(p.locator('#lesson')).to_be_hidden()
    hint=p.locator('.stepHint' if legacy else '#lesson p')
    p.evaluate('delta+=60001;lab.run(0)')
    expect(hint).to_be_visible()
    if not legacy:
        expect(hint).to_contain_text('周辺の地形')
    p.set_viewport_size(dict(width=844,height=390 if legacy else 280))
    p.locator('#lesson h2' if legacy else '#lesson strong').hover()
    p.mouse.wheel(0,120)
    p.wait_for_function("document.querySelector('#lesson').scrollTop>0")
    p.evaluate('lab.run(0)')
    expect(hint).to_be_visible()
    hint.click()
    p.evaluate('lab.run(0)')
    expect(hint).to_be_visible()
    p.set_viewport_size(dict(width=1280,height=720))
    if legacy:
        click('repeatVoice')
        expect(p.locator('.stepHint')).to_have_count(0)
        click('skipLesson')
    else:
        click('unpin')
        p.evaluate('lab.run(0)')
        expect(hint).to_be_hidden()
        p.evaluate('delta+=60001;lab.run(0)')
        expect(hint).to_be_visible()
        click('unpin')
        p.evaluate('lab.run(0)')
        expect(hint).to_be_hidden()
    # A single packet and an immediate repeat. No simulated advance or
    # inventory changes persist beyond this test page.
    p.evaluate("""explore=>{
        const w=lab.w
        window.firstPacket=performance.now()
        w.events.push('power')
        w.sun.vis=.96
        w.rovers[0].spilled=12
        if(explore)w.rovers[0].sliding=true
        w.landers.push({})
        lab.advance(0)
        w.landers.pop()
        w.events.push('power')
        lab.run(0)
    }""",not legacy)
    def listen(expected,start=0):
        for i in range(start,len(expected)):
            p.wait_for_function("n=>{lab.run(0);return heard.length>n}",arg=i,polling=120,timeout=60000)
            assert p.evaluate('heard')==expected[:i+1],p.evaluate('heard')
            expect(p.locator('#transmission')).to_contain_text(lines[expected[i]])
        p.wait_for_function("n=>{lab.run(0);return ended.length>=n}",arg=len(expected),polling=120)
        assert p.evaluate('ended')==expected,p.evaluate('ended')
        assert p.evaluate('heard')==expected,p.evaluate('heard')
    listen(events)
    if not legacy:
        # Only the log repeats the landing and spill. Sliding is always text.
        p.evaluate("""()=>{
            const w=lab.w
            w.sun.vis=1
            w.rovers[0].sliding=false
            lab.run(0)
            w.events.push('power')
            w.sun.vis=.96
            w.rovers[0].sliding=true
            w.rovers[0].spilled+=12
            w.landers.push({})
            lab.advance(0)
            w.landers.pop()
            lab.run(0)
        }""")
        assert p.evaluate('performance.now()-firstPacket')<60000
        p.evaluate('delta+=60001;lab.run(0)')
        assert p.evaluate('heard')==events
    click('notices')
    if not legacy:
        p.locator('details[data-section="older"] > summary').click()
        expect(p.locator('.noticeRows')).to_have_count(2)
    history='\n'.join(p.locator('.noticeRows').all_inner_texts())
    for k in events:
        assert history.count(lines[k])==1,(k,history)
        if not legacy:
            row=p.locator('.noticeRows button').filter(has_text=lines[k])
            assert ('×2' in row.locator('time').inner_text())==(k in reports),(k,history)
    if not legacy:
        assert history.count(lines['guide-slide'])==1,history
        for k in muted[:-1]:
            assert lines[k] not in history,(k,history)
    assert not errors,errors
    print('PASS idle hint, replay reset, native alarm queue, duplicate suppression and notice text' if legacy else
          'PASS free guide idle reset, single native voice, repeated landing and spill notices, slide text')
    b.close()
