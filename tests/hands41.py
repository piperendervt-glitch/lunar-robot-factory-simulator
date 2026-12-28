"""Production HTML. Use only keys, mouse and visible text (no lab or storage)."""
from pathlib import Path
from time import monotonic
import os,sys,re,traceback
from playwright.sync_api import sync_playwright

base='advanced' if '--advanced' in sys.argv else 'ready'
out=Path(os.getenv('SHOT_DIR','logs/hands41'+('-advanced' if base=='advanced' else '')))
out.mkdir(exist_ok=True,parents=True)
start=monotonic()
def log(*a):
    print(round(monotonic()-start,2),*a,flush=True)
    with (out/'actions.txt').open('a',encoding='utf8') as file:print(round(monotonic()-start,2),*a,file=file)
def hit(selector):
    log('click',selector)
    p.locator(selector+':visible').first.click()
def btn(key):
    hit('[data-key="'+key+'"]')
def edit(key,x):
    hit('input[name="'+key+'"]')
    p.keyboard.press('Control+a')
    p.keyboard.type(str(x))
    p.keyboard.press('Tab')
    p.wait_for_timeout(250)
    log('type',key,x)
def shot(name):
    p.wait_for_timeout(400)
    p.screenshot(path=out/(name+'.png'),timeout=60000)
    log(name,' '.join(p.locator('#hud').inner_text().split())[-2100:])
def clock():
    text=p.locator('#elapsed b').inner_text()
    d,h,m,s=map(int,re.findall(r'\d+',text.replace(',','')))
    return d*86400+h*3600+m*60+s
def warp():
    b=p.locator('#modal [data-key^="ryWarp:"]:visible').last
    label=b.inner_text()
    d,h,m,s=map(int,re.findall(r'\d+',label.replace(',','')))
    stop=d*86400+h*3600+m*60+s
    log('advance',label,stop)
    b.click()
    next_print=0
    while clock()<stop:
        if monotonic()>next_print:
            log('day',clock()/86400)
            next_print=monotonic()+30
        p.wait_for_timeout(450)
    p.wait_for_timeout(700)
    log('reached',clock())
    assert clock()==stop
def canvas(selector,x,y):
    c=p.locator(selector)
    c.scroll_into_view_if_needed()
    b=c.bounding_box()
    xy=(b['x']+1+x*(b['width']-2),b['y']+1+y*(b['height']-2))
    log('canvas',selector,xy)
    p.mouse.click(*xy)
    p.wait_for_timeout(650)
def date(day,days,back=False):
    # This run launches from ready for 369 days, independently of the title's hover starts.
    x0=1858 if back else 1437
    canvas('#ryDates',(42+(day-x0)*418/180)/480,(10+((380 if back else 480)-days)*211/(220 if back else 300))/256)
    for k,v in zip(('backDay','backDays') if back else ('day','days'),(day,days)):
        actual=p.locator('input[name="'+k+'"]').input_value()
        log(k,actual)
        if int(actual)!=v:edit(k,v)
def desk():
    btn('earth')
    if p.locator('#modal [data-section=ryugu]:not([open])').count():
        hit('#modal [data-section=ryugu] > summary')
    hit('#modal [data-key=ryugu]')
def setup():
    shot('01-top')
    btn('homePage:more')
    btn('startBase:'+base)
    p.wait_for_selector('#elapsed b')
    log('press K')
    p.keyboard.press('k')
    hit('#modal [data-section=ryGuide] > summary')
    shot('02-guide')
    btn('ryugu')
    if base=='advanced':
        btn('ryRoute:earth')
        # Day 866 shifts the candidate rows. Keep the original flight dates.
        btn('ryPick:1069,284,0')
        edit('day',1064)
        edit('days',282)
    else:
        date(1494,369)
    shot('03-flight')
    edit('reserve',48)
    shot('04-craft')
    btn('ryDo:launch')
    shot('05-booked')
    assert p.locator('#modal [data-key^="ryWarp:"]').count()>=2
    if base=='advanced':
        p.locator('#modal [data-key^="ryWarp:"]').first.click()
        while clock()<1064*86400-3572:
            log('days',clock()/86400)
            p.wait_for_timeout(4000)
        btn('speed:1000')
        while clock()<1064*86400+10:p.wait_for_timeout(200)
        btn('pause')
        desk()
        shot('06-out')
        assert 'リュウグウへ飛行中' in p.locator('#modal').inner_text()
        return
    warp()
    shot('06-arrival')
def field():
    desk()
    btn('ryView:ryuguMap')
    p.wait_for_timeout(800)
    p.mouse.dblclick(625,450)
    log('double 625 450')
    p.wait_for_timeout(750)
    edit('kg',10)
    shot('07-map')
    p.mouse.click(595,450)
    log('click 595 450')
    shot('08-target')
    btn('ryJet:0')
    p.mouse.click(844,448)
    log('click 844 448')
    shot('09-jump')
    btn('ryJump:0')
    for x,y in [(759,498),(873,451)]:
        log('right click',x,y)
        p.mouse.click(x,y,button='right')
    btn('ryAdd:seal')
    btn('ryAdd:heat')
    p.locator('[data-key=rySend]').scroll_into_view_if_needed()
    shot('10-draft')
    btn('rySend')
    shot('11-sent')
    btn('ryugu')
    warp()
    btn('ryLog')
    shot('12-results')
def home():
    btn('ryugu')
    btn('ryTab:back')
    shot('13-empty')
    date(1887,250,True)
    canvas('#rySite',162/420,170/236)
    shot('14-site')
    btn('ryDo:return')
    shot('15-return')
    warp()
    if p.locator('#game [data-key=ryugu]:visible').count():btn('ryugu')
    else:desk()
    shot('16-landed')
    btn('ryTake:1,0')
    btn('speed:100')
    p.wait_for_timeout(4500)
    btn('pause')
    btn('pods')
    shot('17-stored')
    assert '基地の倉庫' in p.locator('#modal').inner_text()
    assert '二酸化炭素' in p.locator('#modal').inner_text()
with sync_playwright() as sw:
    browser=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    p=browser.new_page(offline=True,viewport={'width':1600,'height':900},locale='ja-JP')
    p.set_default_timeout(40000)
    p.on('pageerror',lambda e:log('PAGE ERROR',str(e)[:540]))
    # This run works the single controls, so windows open on that side.
    p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    p.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri(),timeout=90000)
    p.wait_for_selector('#home')
    try:
        setup()
        if base=='ready':
            field()
            home()
        log('PASS')
    except Exception:
        traceback.print_exc()
        shot('check')
        if '--interactive' not in sys.argv:raise
    if '--interactive' in sys.argv:
        import code
        code.interact(local=globals())
    browser.close()
