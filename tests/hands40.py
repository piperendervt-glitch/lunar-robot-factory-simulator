"""Operate the production page exclusively with keys and pointer. No lab API or storage edits."""
from pathlib import Path
from time import monotonic
import os, sys, re
from playwright.sync_api import sync_playwright

folder=Path('logs/hands40')
folder.mkdir(parents=True,exist_ok=True)
url=Path('play/LunarRobotFactorySimulator.html').resolve().as_uri()
start=monotonic()
def say(*args):
    print(round(monotonic()-start,2),*args,flush=True)
    with (folder/'actions.txt').open('a',encoding='utf8') as log:
        print(round(monotonic()-start,2),*args,file=log)
def button(name):
    say('button',name)
    p.locator(f'[data-key="{name}"]:visible').first.click()
def edit(name,val):
    say('type', name,val)
    p.locator(f'input[name="{name}"]:visible').first.click()
    p.keyboard.press("Control+a")
    p.keyboard.type(str(val))
    p.keyboard.press("Tab")
def desk():
    button("earth")
    p.locator('#modal [data-section=ryugu]:not([open]) > summary').first.click() if p.locator('#modal [data-section=ryugu]:not([open])').count() else None
    button("ryugu")
def clock():
    text=p.locator("#elapsed b").inner_text()
    d,h,m,s=map(int,re.findall(r'\d+',text.replace(',','')))
    return d*86400+h*3600+m*60+s
def warp():
    say('warp')
    p.locator('[data-key^="ryWarp:"]:visible').first.click()
def go(day):
    next_report=0
    while True:
        t=clock()
        if t>=day*86400:
            button('pause')
            say('stopped',clock()/86400)
            break
        if monotonic()>next_report:
            say('day',t/86400)
            next_report=monotonic()+30
        p.wait_for_timeout(100 if t>day*86400-90000 else 800)
def shot(name):
    p.wait_for_timeout(480)
    p.screenshot(path=folder/(name+'.png'),timeout=60000)
    say(name,' '.join(p.locator('#hud').inner_text().split())[:1600])
def play(steps):
    global p
    for step in steps:
        c,_,a=step.partition(':')
        if c=='btn':button(a)
        elif c=='shot':shot(a)
        elif c=='wait':p.wait_for_timeout(int(a))
        elif c=='desk':desk()
        elif c=='warp':warp()
        elif c=='go':go(float(a))
        elif c=='key':p.keyboard.press(a)
        elif c=='edit':edit(*a.split(','))
        elif c=='tab':
            if a=='new':
                p=opentab()
            else:
                p=pages[int(a)]
                p.bring_to_front()
        elif c in ('double','click','right','move'):
            say(c,a)
            x,y=map(float,a.split(','))
            if c=='double':p.mouse.dblclick(x,y)
            elif c=='move':p.mouse.move(x,y)
            else:p.mouse.click(x,y,button='right' if c=='right' else 'left')
        elif c=='wheel':p.mouse.wheel(0,int(a))
        elif c=='scroll':p.locator(a).first.scroll_into_view_if_needed()
        elif c=='clock':say(clock()/86400)
        else:raise ValueError(step)
with sync_playwright() as sw:
    browser=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),headless=True,
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    context=browser.new_context(locale="ja-JP",viewport={'width':1600,'height':900},offline=True)
    pages=[]
    def opentab():
        page=context.new_page()
        pages.append(page)
        page.on("pageerror",lambda e:say("ERROR",str(e)[:300]))
        page.set_default_timeout(14000)
        # This run works the single controls, so windows open on that side.
        page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        page.goto(url,timeout=90000)
        page.wait_for_selector('#home',timeout=90000)
        return page
    p=opentab()
    if '--interactive' in sys.argv:
        def run(steps):
            say('steps',steps)
            try:play(steps)
            except Exception as e:
                say('FAILED',str(e)[:450])
                shot('inspect')
        run(sys.argv[2:])
        while True:
            line=input('hands> ')
            if line=='quit':break
            run(line.split())
    else:
        play(sys.argv[1:])
    browser.close()
