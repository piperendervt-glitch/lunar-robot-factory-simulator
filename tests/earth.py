"""The Earth test yard in a real browser: opens from the title, drives, records,
changes its weather and leaves the mission alone. Set PW_CHANNEL=chrome and SHOTS=folder."""
import os,sys,json,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent
page_url=(root/'play'/'qa.html').as_uri()+'?manual'
shots=os.environ.get('SHOTS')
cases=[('ja',1440,810,False),('en',1024,640,False),('ja',390,780,True),('en',844,390,True)]
if len(sys.argv)>1:cases=[cases[int(i)] for i in sys.argv[1:]]
def box(p,q):return p.evaluate("q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}",q)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.environ.get('PW_CHANNEL'),args=['--use-angle=d3d11','--ignore-gpu-blocklist'])
    for lang,w,h,touch in cases:
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,accept_downloads=True,locale='ja-JP' if lang=='ja' else 'en-US')
        p=c.new_page();bad=[]
        p.on('pageerror',lambda e:bad.append(str(e)));p.on('console',lambda m:bad.append(m.text) if m.type=='error' else None)
        p.add_init_script("""localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')""")
        p.goto(page_url);p.wait_for_function('window.lab');p.evaluate('lab.home()')
        if p.evaluate('document.documentElement.lang')!=lang:p.evaluate("lab.cmd('lang')")
        store=p.evaluate('JSON.stringify(Object.entries(localStorage).sort())')
        p.locator('[data-key="homePage:more"]').click()
        p.locator('[data-key=testyard]').click()
        p.wait_for_function('globalThis.yardLab',timeout=60000);p.wait_for_function("document.getElementById('loading').hidden")
        tag=f'{lang}-{w}'
        def shot(n):
            if shots:p.screenshot(path=f'{shots}/{tag}-{n}.jpg',type='jpeg',quality=85)
        def do(k):p.evaluate('k=>yardLab.act(k)',k)
        p.wait_for_timeout(600);shot('open')
        # Nothing hangs over the edge, and no words are cut.
        assert p.evaluate("document.querySelector('#testyard').scrollWidth<=innerWidth"),tag
        cut=p.evaluate("[...document.querySelectorAll('#testyard button,#testyard .eyMain b')].filter(n=>n.offsetParent&&(n.scrollWidth>n.clientWidth+1||n.getBoundingClientRect().right>innerWidth+1)).map(n=>n.textContent)");assert not cut,(tag,cut)
        # The keys drive it, and it stops when they are let go.
        if not touch:
            p.locator('canvas.eyView').focus();p.keyboard.down('w');p.wait_for_timeout(1500);p.keyboard.up('w')
            x=p.evaluate('yardLab.rover.pos[0]');assert x>.5,(tag,x)
            p.wait_for_timeout(800);assert abs(p.evaluate('yardLab.rover.vel[0]'))<.05
            yaw=p.evaluate('yardLab.view.look.yaw');p.mouse.move(w*.4,h*.5);p.mouse.down();p.mouse.move(w*.4+80,h*.5);p.mouse.up();assert p.evaluate('yardLab.view.look.yaw')!=yaw
            p.keyboard.press('r');x=p.evaluate('yardLab.rover.pos[0]');assert abs(x)<.01,(tag,x,p.evaluate('yardLab.rover.t'))
        else:
            do('panel') if p.evaluate("!document.querySelector('.eySide').hidden") else None
            l,t,r,d=box(p,'.eyStick');assert r<=w and d<=h
            p.evaluate("""()=>{const n=document.querySelector('.eyStick'),r=n.getBoundingClientRect();n.setPointerCapture=()=>{};n.dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,clientX:r.left+r.width/2,clientY:r.top+4,bubbles:true}))}""")
            p.wait_for_timeout(1300);assert p.evaluate('yardLab.rover.pos[0]')>.4,tag
            p.evaluate("document.querySelector('.eyStick').dispatchEvent(new PointerEvent('pointerup',{pointerId:1}))")
        if p.evaluate("document.querySelector('.eySide').hidden"):do('panel')
        for t in ['sky','rover','log']:
            do('tab:'+t);p.wait_for_timeout(150);shot('tab-'+t)
            side=p.evaluate("(()=>{const n=document.querySelector('.eyPage:not([hidden])');return n.scrollWidth-n.clientWidth})()");assert side<=0,(tag,t,side)
        # A timed run on sand, twice: the same to the last digit.
        ways=[]
        for _ in range(2):
            p.evaluate("()=>{const s=document.querySelector('#testyard select');s.value='sand';s.dispatchEvent(new Event('change',{bubbles:true}))}")
            p.evaluate('yardLab.freeze();yardLab.env={...yardLab.env,hour:10,wet:0}');do('run');p.evaluate('yardLab.pass(7.5)');ways.append(p.evaluate('yardLab.result.way'))
        assert ways[0]>1 and abs(ways[0]-ways[1])<.02,(tag,ways)
        if p.evaluate("document.querySelector('.eySide').hidden"):do('panel')
        do('tab:log');p.wait_for_timeout(100);shot('result')
        with p.expect_download() as got:p.locator('[data-ey=save]').click()
        text=pathlib.Path(got.value.path()).read_text(encoding='utf-8-sig');lines=text.strip().splitlines()
        assert lines[0].startswith('# weather') and lines[2].startswith('time_s') and len(lines)>330,(tag,len(lines))
        assert len({len(l.split(',')) for l in lines[2:]})==1
        # The rover keeps the values it was given, and only those.
        p.evaluate("()=>{const s=document.querySelector('[data-set=\"p.mass\"]');s.value=4;s.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert p.evaluate("JSON.parse(localStorage.getItem('lrfs-earth-yard')).rover.mass")==4
        for k in ['rain','snow','gale']:
            do('weather:'+k);p.wait_for_timeout(700);p.evaluate('yardLab.pass(1)');shot(k)
        do('on:moon');p.wait_for_timeout(500);p.evaluate('yardLab.pass(1)');shot('moon');assert p.evaluate('yardLab.rover.wind.every(v=>v===0)')
        do('on:earth')
        p.keyboard.press('Escape');p.wait_for_function("!document.getElementById('testyard')")
        assert p.evaluate("!!document.getElementById('home')&&!document.getElementById('home').inert")
        after=p.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k])=>k!=='lrfs-earth-yard').sort())");assert after==store,(tag,'storage')
        # Once more, and the base still opens afterwards.
        p.locator('[data-key="homePage:more"]').click()
        p.locator('[data-key=testyard]').click();p.wait_for_function('globalThis.yardLab',timeout=60000);assert p.evaluate("yardLab.rover.p.mass")==4
        p.evaluate("yardLab.leave()");p.evaluate("lab.cmd('startBase:advanced')");p.wait_for_function("!document.getElementById('home')",timeout=60000)
        assert not bad,(tag,bad[:3]);print(tag,'ok');c.close()
    b.close()
print('Earth test yard: opens, drives, records and closes in both languages')
