"""Chrome menu, load safety, repeat launch and audio controls on file://."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                              args=['--enable-webgl','--ignore-gpu-blocklist'])
    page=browser.new_page(offline=True,locale='ja-JP',viewport={'width':1280,'height':720})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(10000)
    page.add_init_script('''{
        window.sounds=[]
        const A=Audio
        window.Audio=function(s){const a=new A(s);sounds.push(a);return a}
        window.close=()=>{window.tried=true}
        const store=Storage.prototype.setItem
        Storage.prototype.setItem=function(k,v){
            if(window.noSave&&k.endsWith('.world'))throw new DOMException('test','QuotaExceededError')
            return store.call(this,k,v)
        }
    }''')
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    ev=page.evaluate
    def click(key):
        scope='#modal' if ev('!!lab.modal') else '#hud'
        page.locator(f'{scope} [data-key="{key}"]:visible').first.click()
        assert not errors,(key,errors)
    def esc(screen):
        page.keyboard.press('Escape')
        assert ev('lab.modal')==screen,(screen,ev('lab.modal'))
    def run(s):
        return ev('s=>{lab.run(s);return lab.w.t}',s)
    def saved():
        return ev("JSON.parse(localStorage['lrfs30.world']).t")
    ev('lab.home()')
    click('startSettings')
    click('settingsMore')
    click('shortOpening')
    click('close')
    click('liftoff')
    assert ev('lab.u.launch')==0
    esc('menu')
    assert page.locator('[data-key=load]').is_disabled()
    click('settings')
    click('lang')
    expect(page.locator('#mix')).to_contain_text('Japanese')
    click('lang')
    esc('menu')
    click('store')
    assert saved()==0
    assert page.locator('[data-key=load]').is_enabled()
    click('continue')
    click('skip')
    ev("lab.render()")
    expect(page.locator('.radioLine')).to_contain_text('格納庫')
    voice="sounds.filter(a=>a.src.length>80000&&!a.loop)"
    page.wait_for_function(voice+".some(a=>!a.paused)")
    click('repeatVoice')
    assert ev(voice+'.length')==2
    assert ev(voice+'[0].paused')
    click('menu')
    click('guide')
    esc('menu')
    click('settings')
    page.locator('#modal [data-section="sound"] > summary').click()
    for key,value in [('music',53),('effects',27),('voice',0)]:
        page.locator(f'[data-mix={key}]').fill(str(value))
    assert ev("JSON.parse(localStorage['lrfs30.mix'])")==dict(music=.53,effects=.27,voice=0)
    esc('menu')
    click('continue')
    click('repeatVoice')
    assert ev(voice+'.length')==2
    assert ev(voice+'.every(a=>a.paused)')
    run(1)
    esc('menu')
    assert run(20)==1
    click('store')
    assert saved()==1
    click('continue')
    assert run(.5)==1.5
    esc('menu')
    click('load')
    assert ev('lab.modal')=='confirm-load'
    esc('menu')
    click('load')
    click('confirm:load')
    assert ev('lab.w.t')==1
    run(.5)
    run(.5)
    before=saved()
    click('menu')
    click('title')
    click('discard')
    assert saved()==before
    click('resume')
    assert ev('lab.w.t')==before
    click('menu')
    click('store')
    click('title')
    click('liftoff')
    click('confirmLaunch')
    assert ev('lab.u.launch')==3.5
    ev('lab.film(19.25)')
    expect(page.locator('#briefing')).to_be_visible()
    click('menu')
    assert run(20)==0
    esc('')
    expect(page.locator('#briefing')).to_be_visible()
    click('begin')
    run(1)
    run(.5)
    esc('menu')
    click('quit')
    assert ev('lab.modal')=='confirm-quit'
    ev('window.noSave=true')
    click('confirm:quit')
    expect(page.locator('#menuStatus')).to_contain_text('保存できません')
    assert not ev('window.tried')
    ev('window.noSave=false')
    esc('menu')
    click('settings')
    click('graphics')
    click('full')
    page.wait_for_function('!!document.fullscreenElement')
    esc('settings')
    esc('menu')
    click('quit')
    click('confirm:quit')
    page.wait_for_function('!document.fullscreenElement&&window.tried')
    expect(page.locator('#exitNotice')).to_have_text('保存しました。このタブを閉じて終了できます')
    assert saved()==1.5
    click('resume')
    assert ev('lab.w.t')==1.5
    # Verify the other browser branch with an actual script-opened tab.
    # The close stub was registered only in the original page.
    with page.expect_popup(timeout=30000) as opened:
        ev("()=>{window.open(location.href)}")
    popup=opened.value
    popup.on('pageerror',lambda e:errors.append(str(e)))
    popup.wait_for_function('!!window.lab')
    popup.evaluate("lab.home()")
    popup.locator('#home [data-key=resume]').click()
    popup.keyboard.press('Escape')
    popup.locator('#modal [data-key=store]').click()
    with popup.expect_event('close',timeout=10000):
        popup.locator('#modal [data-key=quit]').click()
    assert popup.is_closed() and saved()==1.5
    assert not errors,errors
    print('PASS menu actions, escape order, quota failure, discard and resume, fullscreen exit, popup close, short repeat, replay and voice mute')
    browser.close()
