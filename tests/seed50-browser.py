"""Offline Chrome only. Build QA, run seed50-through --save and seed50-pace --worlds first."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path('logs/seed50')
url = Path('play/qa.html').resolve().as_uri() + '?manual'
errors = []

def read(name):
    return json.loads((root / (name + '.json')).read_text(encoding='utf8'))

def start(browser, locale):
    page = browser.new_page(offline=True, locale=locale, viewport=dict(width=1440, height=1000))
    page.set_default_timeout(20000)
    page.on('pageerror', lambda e: (errors.append(str(e)), print('Page error', e, flush=True)))
    page.goto(url, timeout=90000)
    page.evaluate("()=>{lab.render(9);lab.quality('low',{});lab.adapt(0)}")
    return page

def load(page, w):
    page.evaluate("""world=>{
        lab.cmd('close')
        const v=lab.w
        for(const key of Object.keys(v))delete v[key]
        Object.assign(v,world)
        lab.adapt(0)
    }""", w)

def screens(browser, lang):
    page = start(browser, 'ja-JP' if lang=='ja' else 'en-US')
    def click(key):
        page.locator('[data-key="'+key+'"]:visible').first.click()
    def show(key):
        box=page.locator('details[data-section="'+key+'"]').first
        if not box.evaluate('b=>b.open'):
            box.locator(':scope > summary').click()
    def capture(name, selector):
        page.mouse.move(10,10)
        page.locator(selector).first.evaluate("e=>e.scrollIntoView({block:'start'})")
        page.wait_for_timeout(350)
        assert page.locator('.modal').evaluate('m=>m.scrollWidth<=m.clientWidth+1'), name
        page.screenshot(path=str(root / (lang+'-'+name+'.png')))
        print(lang, name, flush=True)
    page.evaluate('()=>lab.home()')
    click('homePage:more')
    click('startBase:advanced')
    page.wait_for_function('lab.w?.t>866*86400')
    page.evaluate("()=>{lab.adapt(0);lab.cmd('production')}")
    show('seed')
    show('connect')
    capture('equipment','[data-section=seed]')
    click('metals:11:lSieve')
    for part in ['lSieve','lFurnace','lArm','lExtruder','lBench']:
        assert page.locator('#recipe-'+part).count()
    capture('bills','#recipe-lSieve')
    show('seed')
    for recipe, target in [('lBench',2),('mold',6)]:
        page.locator('#plan-recipe-0').select_option(recipe)
        page.locator('#plan-target-0').fill(str(target))
        click('productionPlan:add:0')
    click('productionPlan:up:0:1')
    assert page.evaluate('lab.w.productionPlan.rows')==[dict(recipe='mold',target=6),dict(recipe='lBench',target=2)]
    capture('plan','#station-0')
    click('productionPlan:select:0:0')
    page.locator('#plan-target-0').fill('7')
    click('productionPlan:edit:0')
    click('productionPlan:pause:0')
    click('productionPlan:remove:0:1')
    assert page.evaluate('lab.w.productionPlan.paused&&lab.w.productionPlan.rows.length===1&&lab.w.productionPlan.rows[0].target===7')
    load(page, read('through-factory2')['w'])
    page.evaluate("()=>lab.cmd('production')")
    show('seed')
    other=page.evaluate('lab.w.factories[0].id')
    for i in [0,other]:
        # An order redraws the panel. It must stay where the player was reading.
        page.locator('#station-'+str(i)).evaluate("e=>e.scrollIntoView({block:'start'})")
        page.locator('#batch-'+str(i)).select_option('mold')
        before=page.locator('.modal').evaluate('m=>m.scrollTop')
        click('factory:once:'+str(i))
        assert before>300 and page.locator('.modal').evaluate('m=>m.scrollTop')==before, (i,before)
    page.evaluate("()=>{lab.cmd('close');lab.advance(30*240);lab.adapt(0);lab.cmd('production')}")
    show('seed')
    assert page.evaluate("[lab.w,...lab.w.factories].every(f=>f.metal.job?.id==='mold'&&f.metal.job.p>0)")
    assert page.evaluate("[...document.querySelectorAll('.seedStation select[id^=batch]')].every(sc=>sc.disabled&&sc.value==='mold')")
    capture('parallel','#station-0')
    load(page, read('through-factory4')['w'])
    page.evaluate("()=>lab.cmd('production')")
    show('growth')
    assert '75.526' in page.locator('.growthPanel').inner_text()
    capture('growth','[data-section=growth]')
    for width in [360,800]:
        page.set_viewport_size(dict(width=width,height=740))
        show('seed')
        show('connect')
        assert page.locator('.modal').evaluate('m=>m.scrollWidth<=m.clientWidth+1'), width
        assert page.evaluate("""()=>[...document.querySelectorAll('#seedDesk,.growthPanel,.seedPlan,.seedStation')].every(e=>e.scrollWidth<=e.clientWidth+1)"""), width
    assert not errors,errors
    page.close()

# Submit the remaining ticks at 10,000x to the normal embedded Worker.
# Include requestAnimationFrame, drawing, serialisation and response latency.
benchmark="""async ticks=>{
    const frame=()=>new Promise(requestAnimationFrame)
    if(!lab.worker||lab.busy)throw Error('Worker not ready')
    lab.cmd('speed:10000')
    await frame()
    let frames=0,used=0
    const t=lab.w.t,start=performance.now()
    while(used<ticks){
        lab.benchmark(lab.busy?0:(ticks-used+.0001)/(30*10000))
        frames++
        await frame()
        used=Math.round((lab.w.t-t)*30)
        if(performance.now()-start>30000)throw Error(JSON.stringify({used,speed:lab.speed,modal:lab.modal}))
    }
    const ms=performance.now()-start
    if(used!==ticks||lab.busy||!lab.worker||lab.w.tip)throw Error('bad replay '+used)
    return {ms,frames,speed:used/30*1000/ms,y:lab.w.rovers[0].y}
}"""

def pace(browser):
    page=start(browser,'ja-JP')
    page.set_viewport_size(dict(width=1280,height=720))
    data=[]
    for case in read('pace-worlds'):
        w=case.pop('w')
        runs=[]
        for i in range(3):
            load(page, w)
            sample=page.evaluate(benchmark, case['ticks'])
            assert sample['y']<w['rovers'][0]['y']-20
            runs.append(sample)
        result={**case,**sorted(runs,key=lambda x:x['ms'])[1], 'runs':runs}
        data.append(result)
        print(case,round(result['speed'],2),'x',flush=True)
        (root/'pace-chrome.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
    assert not errors,errors
    page.close()

with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome',args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    if '--pace' not in sys.argv:
        for language in ['ja','en']:
            screens(chrome,language)
    if '--screens' not in sys.argv:
        pace(chrome)
    chrome.close()
print('PASS seed factories in offline Chrome')
