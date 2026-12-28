"""Check native Chrome playback to completion during rapid selections."""
from pathlib import Path
import base64
import json
from playwright.sync_api import sync_playwright

clips = {base64.b64encode(p.read_bytes()[:72]).decode(): p.stem
         for p in Path('src/audio/voice').glob('*.ogg')}
with sync_playwright() as sw:
    browser = sw.chromium.launch(channel='chrome', args=['--enable-webgl','--ignore-gpu-blocklist'])
    page = browser.new_page(locale='ja-JP', offline=True, viewport=dict(width=1600,height=900))
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(60000)
    # First-use explanations are an option now. This test is about their queue.
    monitor="""{
       localStorage.setItem('lrfs40.guideMode','"all"')
       const Native=window.Audio, ids="""+json.dumps(clips)+"""
       const active=new Set()
       window.calls=[]
       window.Audio=function(src){
         const a=new Native(src),id=ids[src.split(',')[1].slice(0,96)]
         if(id){
           for(const event of ['playing','ended','error','pause'])a.addEventListener(event,()=>{
             if(event==='playing')active.add(id)
             else active.delete(id)
             calls.push({id,event,time:Math.round(performance.now()),count:active.size})
           })
         }
         return a
       }
    }"""
    page.add_init_script(monitor)
    page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri())
    def click(key):
        print('click',key,flush=True)
        page.locator('[data-key="'+key+'"]:visible').first.click()
    press=page.keyboard.press
    click('liftoff')
    click('skip')
    assert page.locator('#firstSteps').is_visible()
    for obj in ['hopper','sieve','furnace','builder0','hopper']:
        click('machine:'+obj)
    press('i')
    press('Escape')
    press('m')
    press('Escape')
    press('1')
    click('details35')
    click('teachMenu')
    press('Escape')
    press('e')
    # The player digs before “Unsure where to start?” gets its turn, so that
    # line is dropped (review56).
    expected=['opening-06','ask-welcome']
    expected+=['guide-'+s for s in ('hopper','sieve','kiln','builder','electric','map','rover','route','bucket')]
    try:
        page.wait_for_function("calls.some(e=>e.id==='guide-bucket'&&e.event==='ended')",timeout=160000)
    finally:
        calls=page.evaluate("calls")
        print(json.dumps(calls,indent=2))
    assert not errors,errors
    assert all(e['count']<=1 and e['event']!='error' for e in calls)
    assert [e['id'] for e in calls if e['event']=='ended']==expected
    assert not any(e['id'] in ('event-spill','event-supply','event-teach','lesson-done') for e in calls)
    print('PASS',expected)
    page.close()

    # Standard mode sends commands over a delayed link. Pause right
    # after transmission, then close the page with explanations pending.
    page = browser.new_page(locale='ja-JP', offline=True, viewport=dict(width=1600,height=900))
    page.set_default_timeout(60000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script(monitor)
    page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri())
    for k in ['homePage:more','planFlight','level:standard','launch','skip']:
        click(k)
    click('machine:hopper')
    for k in ['1','e','Space']:
        page.keyboard.press(k)
    operator=page.evaluate("JSON.parse(localStorage.getItem('lrfs40.world')).operator")
    pending=operator['pending']
    print('Saved',pending)
    assert 'guide-hopper' in pending and 'guide-delay' in pending,pending
    page.reload()
    click('resume')
    page.wait_for_function("calls.some(e=>e.id==='guide-delay'&&e.event==='ended')",timeout=120000)
    ended=page.evaluate("calls.filter(e=>e.event==='ended').map(e=>e.id)")
    audible=[id for id in pending[:pending.index('guide-delay')+1] if id in clips.values()]
    assert ended[:len(audible)]==audible,ended
    assert not set(ended).intersection(operator['spoken']),operator
    assert page.evaluate("calls.every(e=>e.count<=1&&e.event!=='error')")
    assert not errors,errors
    print('PASS resumed queue through first delayed operation',ended)
    browser.close()
