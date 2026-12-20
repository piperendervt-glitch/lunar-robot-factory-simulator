"""Optional interactive remote-control checks. Requires node build.mjs --qa.
Uses browser input for every command. The manual QA clock allows identical
samples before and after propagation even with slow rendering."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

def inspect(page, label, ticks=0):
    state=page.evaluate("""ticks=>{
      if(ticks)lab.advance(ticks)
      lab.adapt()
      const w=lab.w,r=w.rovers[0],d=w.downlink?.report,q=w.radio?.queue||w.uplink||[]
      const pose=a=>[a.x,a.y,a.v,a.a].map(x=>+x.toFixed(3))
      return {
        t:+w.t.toFixed(2),rover:pose(r),queue:q.map(c=>[c.cmd,c.due,c.args]),
        at:d&&+d.t.toFixed(2),report:d&&pose(d.rovers[0]),goal:r.goal,
        path:r.path?.length,read:document.querySelector('.pilotRead')?.innerText,
        marker:document.querySelector('.objectPin.destination:not(.prediction)')?.innerText,
        prediction:document.querySelector('.objectPin.prediction:not(.destination)')?.innerText,
        sent:document.querySelector('.objectPin.destination.prediction')?.innerText,
        dest:lab.u.sent?.[0]?.dest,
        cancel:!!document.querySelector('button[data-key="stop"]:not(.objectPin)'),
        line:document.querySelector('.groundPath .track')?.getAttribute('points'),
        toast:document.querySelector('#toast:not([hidden])')?.innerText
      }
    }""",ticks)
    print(label, json.dumps(state,ensure_ascii=False),flush=True)
    return state

def remote(browser,preset):
    print(preset,flush=True)
    errors=[]
    page=browser.new_page(locale='ja-JP',viewport={'width':1280,'height':720})
    page.on('pageerror',lambda e:errors.append(str(e)[:300]))
    page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    page.evaluate("()=>{lab.cmd('close');lab.plan()}")
    def click(cmd):
        page.locator('[data-key="'+cmd+'"]:visible').first.click()
    for cmd in ['level:'+preset,'launch','skip','hideMouse','hideFirst']:
        click(cmd)
    def move_here(x,y):
        before=page.evaluate("()=>lab.w.radio?.queue||lab.w.uplink||[]")
        page.mouse.click(x,y)
        menu=page.locator('#fieldMenu')
        menu.wait_for(timeout=5000)
        assert all(s in menu.inner_text() for s in ('ここへ移動','ここを掘る','取り消し'))
        assert page.evaluate("()=>lab.w.radio?.queue||lab.w.uplink||[]")==before
        click('menuOrder:move')
        assert menu.is_hidden()
    page.keyboard.press('1')
    start=inspect(page,'select')
    # At landing the rover faces south and the overhead view looks north.
    # S gives us travel on the first command rather than a turn in place.
    page.keyboard.down('s')
    early=inspect(page,'hold',28)
    page.keyboard.up('s')
    moving=inspect(page,'motion',32)
    inspect(page,'report',35)
    inspect(page,'brake',90)
    move_here(385,505)
    sent=inspect(page,'target')
    uplink=inspect(page,'uplink',25)
    arrived=inspect(page,'arrived',22)
    result=inspect(page,'received',44)
    if page.locator('[data-key="stop"]:visible').count():
        click('stop')
        inspect(page,'cancel')
        stopped=inspect(page,'stopped',120)
        assert not stopped['goal'] and stopped['rover'][2]==0,stopped
    page.keyboard.press('m')
    page.evaluate("()=>{lab.atlas.focus({x:-1,y:-5},22);lab.adapt()}")
    page.wait_for_timeout(250)
    move_here(665,375)
    if page.evaluate('()=>lab.atlas.open'):
        page.keyboard.press('m')
    map_sent=inspect(page,'map')
    map_wait=inspect(page,'map_wait',25)
    map_result=inspect(page,'map_report',75)
    page.close()
    assert not errors,errors
    assert start['rover']==early['rover'] and early['queue'],early
    assert early['rover']!=moving['rover'],moving
    assert early['rover'][:2]!=moving['rover'][:2],moving
    assert start['prediction'] and moving['prediction']
    def waiting(sample,initial):
        assert '受信確認待ち' in sample['read'] and sample['cancel'],sample
        assert '経路の受信待ち' in (sample.get('sent') or ''),sample
        assert sample['dest']==initial['queue'][0][2][1],sample
        assert sample['dest']['kind']=='move',sample
        for coord in (sample['dest']['x'],sample['dest']['y']):
            assert f'{coord:.2f}' in sample['read'],sample
    for item in (sent,uplink):
        waiting(item,sent)
    if preset=='realistic':
        # Receiver has the order but Earth has yet to hear back.
        assert arrived['goal'] and not arrived['queue']
        waiting(arrived,sent)
    else:
        assert arrived['goal'] and not arrived.get('sent')
    for item in (map_sent,map_wait):
        waiting(item,map_sent)
    for a,b in [(sent,result),(map_sent,map_result)]:
        assert a['queue'] and a['queue'][0][0]=='field'
        assert a['queue'][0][2]==[0,a['dest'],False]
        assert b.get('goal') and b.get('marker') and b.get('line'),b
        assert '受信確認待ち' not in b['read'] and not b.get('sent'),b
        assert '到着まで約' in b['read'] and ' m' in b['marker'],b

with sync_playwright() as sw:
    browser=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    failures=[]
    for level in ('standard','realistic'):
        try:
            remote(browser,level)
        except AssertionError as err:
            failures.append(level)
            print('FAIL',level,str(err))
    browser.close()
    assert not failures,failures
    print('PASS Chrome delayed controls, predictions and left-click move menus on surface and regional map')
