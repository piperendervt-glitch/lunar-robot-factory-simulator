"""Check the shipping HTML in installed Chrome. Run from the repository root.

    $env:PW_CHANNEL='chrome'
    python tests/sizes33.py

The browser and page Fullscreen API are distinct. Headless Chrome does not
forward F11 or Ctrl+= to the browser chrome on all platforms. Record the
result before using the browser's full-screen window state through CDP.
"""
import argparse
import base64
import json
import os
import struct
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'play' / 'LunarRobotFactorySimulator.html'
OUT = ROOT / 'logs' / '33' / 'sizes'
SIZES = [(1280, 720), (1366, 768), (1920, 1080), (2560, 1440)]
ZOOM = [100, 125, 150]
STATE = """() => ({
  viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
  screen:[screen.width,screen.height],
  api:!!document.fullscreenElement,
  browser:matchMedia('(display-mode: fullscreen)').matches,
  lang:document.documentElement.lang
})"""
INSPECT = """scene => {
 const issues=[],band=[],bounds={}
 const names={
   title:['#home h1','#home p','[data-key=liftoff]','[data-key="homePage:more"]','#home .gear'],
   plan:['#planner h1','#presets button','.planControls button','#planCost>div:nth-child(5)','#planCost>div:last-child','#checkout button'],
   hud:['#stats','#stats button','#clock','#clock button','#tools button','#lesson',
        '#lesson button','#tabs button','#action button'],
   power:['#modal .modal','#modal [data-key=close]','#modal .powerTabs label'],
   advanced:['#modal .modal','#modal .powerAdvanced>summary','#modal [data-key=schedule]'],
   schedule:['#modal .modal','#modal [data-key=close]','#modal [data-key=power]']
 }
 const groups={
   title:['#home','#home article'],plan:['#planner','#planBody','#checkout','.planBill','#planGrid'],
   hud:['#stats','#clock','#tools','#lesson','#tabs','#action'],
   power:['#modal .modal','.energy'],advanced:['#modal .modal','.powerAdvanced'],schedule:['#modal .modal','.circuits']
 }
 const rect=e=>e.getBoundingClientRect()
 for(const selector of groups[scene]){
   const e=document.querySelector(selector)
   if(!e){issues.push('missing '+selector);continue}
   if(e.scrollWidth>e.clientWidth+1)issues.push('horizontal overflow '+selector+' '+(e.scrollWidth-e.clientWidth))
   if(scene==='title'&&e.scrollHeight>e.clientHeight+1)issues.push('vertical overflow '+selector)
 }
 for(const selector of names[scene]){
   const all=document.querySelectorAll(selector)
   if(!all.length)issues.push('missing '+selector)
   for(const e of all){
    const r=rect(e),k=e.dataset.key||selector
    if(!r.width||!r.height){issues.push('hidden '+k);continue}
    bounds[k]=[r.left,r.top,r.right,r.bottom].map(Math.round)
    if(r.left<-.6||r.top<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6)issues.push('outside '+k)
    if(e.matches('button')&&!e.disabled){
     const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
     if(!e.contains(top))issues.push('blocked '+k+' by '+(top?.closest('button')?.dataset.key||top?.id||top?.tagName))
    }
    // Desktop browser chrome is excluded from page screenshots. Separately
    // check the defined safety envelope. Do not inject a simulated banner.
    if(e!==document.querySelector('#modal .modal')&&r.top<72&&r.right>innerWidth/2-220&&r.left<innerWidth/2+220)
     band.push(k)
   }
 }
 if(scene==='hud'){
  const panels=['#stats','#clock','#tools','#lesson','#tabs','#action']
  const definition=document.querySelector('#definition')
  if(definition&&!definition.hidden)panels.push('#definition')
  for(const [i,key] of panels.entries())for(const next of panels.slice(i+1)){
   const a=rect(document.querySelector(key)),b=rect(document.querySelector(next))
   if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
    issues.push('overlap '+key+' '+next)
  }
 }
 let scroll
 if(scene==='plan'){
  const body=document.querySelector('#planBody'),launch=document.querySelector('#checkout button')
  const bubble=document.querySelector('#definition')
  if(!bubble.hidden&&rect(bubble).bottom>rect(document.querySelector('#checkout')).top)
   issues.push('definition overlaps checkout')
  const y=rect(launch).top
  body.scrollTop=body.scrollHeight
  scroll=body.scrollTop
  const r=rect(launch)
  if(Math.abs(y-r.top)>1||r.bottom>innerHeight+.6||!launch.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
   issues.push('launch not pinned')
  if(body.scrollHeight>body.clientHeight+1&&scroll<1)issues.push('plan cannot scroll')
  body.scrollTop=0
 }
 return {issues,band,bounds,scroll}
}"""


def click(page, key):
    page.locator(f'button[data-key="{key}"]:visible').first.click()


def native_f11(browser):
    """Address the headless Chrome window of this isolated run only.

    Playwright's page keyboard dispatches to the renderer and skips the
    browser accelerators. Never send desktop-wide keyboard input.
    """
    if sys.platform != 'win32':
        return False
    import ctypes as ct
    from ctypes import wintypes as wt
    user = ct.windll.user32
    cdp = browser.new_browser_cdp_session()
    processes = cdp.send('SystemInfo.getProcessInfo')['processInfo']
    cdp.detach()
    pid = next(p['id'] for p in processes if p['type'] == 'browser')

    def target(hwnd):
        owner = wt.DWORD()
        user.GetWindowThreadProcessId(hwnd, ct.byref(owner))
        if owner.value != pid or user.IsWindowVisible(hwnd):
            return False
        name = ct.create_unicode_buffer(64)
        user.GetClassNameW(hwnd, name, 64)
        return name.value == 'Chrome_WidgetWin_1'

    windows = []

    @ct.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)
    def collect(hwnd, _):
        if target(hwnd):
            windows.append(hwnd)
        return True

    user.EnumWindows(collect, 0)
    if len(windows) != 1 or not target(windows[0]):
        return False
    # WM_KEYDOWN / WM_KEYUP. VK_F11, scan 0x57, repeat count one.
    hwnd = windows[0]
    if not user.PostMessageW(hwnd, 0x100, 0x7a, 0x00570001):
        return False
    return bool(target(hwnd) and user.PostMessageW(hwnd, 0x101, 0x7a, 0xc0570001))


def review():
    """Use the repository's screenshot driver to inspect each 12-shot sheet."""
    site = OUT / 'index.html'
    site.write_text('''<!doctype html><meta charset="utf-8"><title>33 · Chrome</title>
<style>
 body{margin:0;background:#191c19;color:white;font:13px Arial}
 main{display:grid;grid-template-columns:repeat(auto-fit,minmax(288px,1fr));gap:0;max-width:1280px}
 a{color:white;text-decoration:none;text-align:center}
 img{display:block;width:288px;height:162px;margin:auto}
 nav{display:flex;flex-wrap:wrap;gap:16px;padding:12px 16px}
 nav[hidden]{display:none}
</style><nav></nav><main></main>
<script>
async function sheet(mode,scene){
 const grid=document.querySelector('main')
 grid.replaceChildren()
 const ready=[]
 for(const zoom of [100,125,150])for(const size of ['1280x720','1366x768','1920x1080','2560x1440']){
   const a=document.createElement('a'),pic=new Image()
   a.href=pic.src=mode+'-'+size+'-'+zoom+'-'+scene+'.png'
   a.append(pic,mode+' · '+size+' · '+zoom+'% · '+scene)
   grid.append(a)
   ready.push(pic.decode())
 }
 await Promise.all(ready)
}
for(const mode of ['window','api'])for(const scene of ['title','plan','hud']){
 const a=document.createElement('button')
 a.textContent=mode+' · '+scene
 a.onclick=()=>sheet(mode,scene)
 document.querySelector('nav').append(a)
}
if(location.search.includes('manual'))document.querySelector('nav').hidden=true
else sheet('api','title')
</script>''', encoding='utf8')
    shots = [dict(js=f'() => sheet("{mode}","{scene}")', shot=f'review-{mode}-{scene}')
             for mode in ['window', 'api'] for scene in ['title', 'plan', 'hud']]
    subprocess.run([sys.executable, str(ROOT / 'tests' / 'shot.py'), str(OUT), json.dumps(shots)],
                   check=True, env={**os.environ, 'PW_CHANNEL': 'chrome', 'QA_HTML': str(site)})


def check_terms(browser, report):
    # A clean direct launch bypasses the planner. Both terms first appear in
    # the same frame, above the clock on this short screen.
    page = browser.new_page(viewport=dict(width=853, height=480), locale='ja-JP')
    page.set_default_timeout(30000)
    page.on('pageerror', lambda exc: report['errors'].append(str(exc)))
    page.route('https://**/*', lambda route: route.abort())
    page.route('http://**/*', lambda route: route.abort())
    # This run works the single controls, so windows open on that side.
    page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    page.goto(APP.resolve().as_uri())
    for key in ['startSettings', 'graphics', 'full', 'close', 'liftoff', 'skip', 'pause']:
        click(page, key)
    definition = page.locator('#definition')
    report['terms'] = []
    for word in ['レゴリス', '焼結材']:
        page.wait_for_function("""word=>{
          const d=document.querySelector('#definition')
          return !d.hidden&&d.textContent.startsWith(word)
        }""", arg=word, timeout=10000)
        issues = page.evaluate(INSPECT, 'hud')['issues']
        report['errors'].extend(issues)
        report['terms'].append(dict(word=word, bounds=definition.bounding_box()))
    page.keyboard.press('h')
    assert definition.is_hidden(), 'Definition remained over clean view'
    page.keyboard.press('h')
    page.locator('#stats abbr').first.hover()
    assert definition.is_visible(), 'A previously seen term cannot be read'
    click(page, 'power')
    assert definition.is_hidden(), 'Definition remained over power panel'
    page.context.close()


def check_mode(browser, mode, report, args):
    page = browser.new_page(viewport=dict(width=1280, height=720),
                            screen=dict(width=1280, height=720), locale='ja-JP')
    page.set_default_timeout(45000)
    page.on('pageerror', lambda exc: report['errors'].append(str(exc)))
    page.route('https://**/*', lambda route: route.abort())
    page.route('http://**/*', lambda route: route.abort())
    # This run works the single controls, so windows open on that side.
    page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    page.goto(APP.resolve().as_uri())
    page.locator('#home').wait_for()
    cdp = page.context.new_cdp_session(page)
    state = lambda: page.evaluate(STATE)
    win = lambda: cdp.send('Browser.getWindowForTarget')
    if mode == 'window':
        report['before'] = state()
        page.keyboard.press('Control+=')
        page.wait_for_timeout(300)
        report['ctrlPlus'] = state()
        page.keyboard.press('Control+0')
        report['nativeF11'] = native_f11(browser)
        if not report['nativeF11']:
            page.keyboard.press('F11')
        page.wait_for_timeout(1000)
        report['F11'] = dict(**state(), bounds=win()['bounds'])
        if not report['F11']['browser']:
            cdp.send('Browser.setWindowBounds', dict(windowId=win()['windowId'],
                                                    bounds={'windowState': 'fullscreen'}))
        page.wait_for_function("matchMedia('(display-mode: fullscreen)').matches")
        report['fullscreen'] = dict(**state(), bounds=win()['bounds'])
    else:
        for key in ['startSettings', 'graphics', 'full']:
            click(page, key)
        page.wait_for_function('document.fullscreenElement !== null')
        report['api'] = state()
        click(page, 'close')

    def frames(scene):
        for width, height in (SIZES[:1] if args.quick else SIZES):
            for zoom in ([150] if args.quick else ZOOM):
                scale = zoom / 100
                css = [round(width / scale), round(height / scale)]
                cdp.send('Emulation.setDeviceMetricsOverride', dict(
                    width=css[0], height=css[1], screenWidth=css[0], screenHeight=css[1],
                    mobile=False, deviceScaleFactor=scale))
                page.mouse.move(1, css[1] - 2)
                page.evaluate('''() => new Promise(done =>
                    requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))''')
                if scene == 'advanced':
                    page.locator('#modal .powerAdvanced > summary').evaluate("e=>e.scrollIntoView({block:'start'})")
                name = f'{mode}-{width}x{height}-{zoom}-{scene}'
                row = dict(name=name, **state(), **page.evaluate(INSPECT, scene))
                if not row['api' if mode == 'api' else 'browser']:
                    row['issues'].append('fullscreen state lost')
                if row['viewport'] != css or row['dpr'] != scale:
                    row['issues'].append('unexpected CSS size or scale')
                if not args.check_only:
                    # Playwright's page.screenshot restores the context's
                    # initial device metrics during the shot. Capture the
                    # actual emulated surface on the same CDP session.
                    png = base64.b64decode(cdp.send('Page.captureScreenshot', dict(
                        format='png', fromSurface=True, optimizeForSpeed=True))['data'])
                    (OUT / (name + '.png')).write_bytes(png)
                    row['pixels'] = list(struct.unpack('>II', png[16:24]))
                    if any(abs(a-b) > 1 for a, b in zip(row['pixels'], [width, height])):
                        row['issues'].append('unexpected raster size')
                report['rows'].append(row)
                print(name, row['issues'], 'band', row['band'], flush=True)
                write_report()

    frames('title')
    click(page, 'homePage:more')
    click(page, 'planFlight')
    page.locator('#planBody').wait_for()
    frames('plan')
    click(page, 'home')
    click(page, 'liftoff')
    click(page, 'skip')
    page.locator('#lesson').wait_for()
    click(page, 'pause')
    frames('hud')
    if args.panels:
        click(page, 'power')
        frames('power')
        page.locator('#modal .powerAdvanced > summary').click()
        frames('advanced')
        click(page, 'schedule')
        frames('schedule')
    page.context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--quick', action='store_true', help='Only the smallest viewport at 150%')
    parser.add_argument('--check-only', action='store_true', help='Collect measurements without screenshots')
    parser.add_argument('--panels', action='store_true', help='Also check power and shift panels')
    parser.add_argument('--terms', action='store_true', help='Check both explanations, HUD toggle and dialog')
    parser.add_argument('--review', action='store_true', help='Render contact sheets from existing captures')
    parser.add_argument('--mode', choices=('api', 'window', 'both'), default='both')
    args = parser.parse_args()
    if os.getenv('PW_CHANNEL', 'chrome') != 'chrome':
        raise SystemExit('Use PW_CHANNEL=chrome')
    OUT.mkdir(parents=True, exist_ok=True)
    if args.review:
        review()
        raise SystemExit
    report = {'rows': [], 'errors': [], 'build': APP.stat().st_mtime_ns}
    target = OUT / ('probe.json' if args.quick or args.check_only or args.mode != 'both' else 'report.json')

    def write_report():
        target.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')

    with sync_playwright() as sw:
        browser = sw.chromium.launch(channel='chrome', headless=True, args=[
            '--enable-webgl', '--ignore-gpu-blocklist', '--disable-background-networking',
            '--disable-component-update', '--disable-sync', '--host-resolver-rules=MAP * ~NOTFOUND'])
        report['chrome'] = browser.version
        for mode in (['window', 'api'] if args.mode == 'both' else [args.mode]):
            check_mode(browser, mode, report, args)
        if args.terms:
            check_terms(browser, report)
        browser.close()
    if APP.stat().st_mtime_ns != report['build']:
        report['errors'].append('Shipping HTML changed during the run')
    write_report()
    bad = [r['name'] for r in report['rows'] if r['issues'] or r['band']]
    if report['errors'] or bad:
        raise SystemExit(f'Check {target} · {len(bad)} layout warnings · {report["errors"]}')
