"""node build.mjs --qa, then python tests/vr-entry.py [entries|failure].
Use --release for the four launchers in the normal game. This is a function
check with small fake targets, separate from full-size picture and time runs.
"""
import argparse
import os
from contextlib import contextmanager
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
fake = (root / 'tests/fake-headset.js').read_text(encoding='utf8')
walk = '[data-key="vrDemo:enter"]'
trial = '[data-key="trial:vr"]'
entries = dict(moonwalk=walk, visit=trial, arrival=trial, debug='[data-debug=startVR]',
               toolbar='[data-debug=vr]',
               future='[data-key="future:vr"]', game='[data-key="xr"]')

# Read both halves of the actual XR framebuffer independently. Capture from
# the callback because a long preparation can finish between two polls.
observe = """
const H=window.H=fakeHeadset
Object.assign(H,{width:480,height:512,rate:30,pixels:{},marks:{}})
const info=console.info
console.info=(tag,name,...rest)=>{
 if(String(tag).startsWith('[XR +')){
  if(name==='request'){H.marks={};H.pixels={}}
  H.marks[name]=(H.marks[name]||0)+1
 }
 info(tag,name,...rest)
}
H.observe=()=>{
 const key=H.marks.scene?'scene':H.marks.sign?'sign':null
 if(!key||H.pixels[key])return
 const {gl,layer:{framebuffer,w,h}}=H
 const old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),bytes=new Uint8Array(4*w*h)
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer)
 const ranges=[0,1].map(i=>{
  gl.readPixels(w*i,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  let lo=765,hi=0
  for(let j=0;j<bytes.length;j+=4){
   const a=bytes[j]+bytes[j+1]+bytes[j+2]
   lo=Math.min(lo,a);hi=Math.max(hi,a)
  }
  return hi-lo
 })
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old)
 if(ranges.every(x=>x>0))H.pixels[key]=ranges
}
"""

@contextmanager
def page(browser, route, layers=True, init='', release=False):
    url = root / 'play' / ('LunarRobotFactorySimulator.html' if release else 'qa.html')
    p = browser.new_page(viewport={'width': 1600, 'height': 900}, locale='ja-JP')
    p.set_default_timeout(240000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)[:400]))
    p.add_init_script('window.fakeLayers=' + str(layers).lower() + ';\n' + fake +
                      '\n;(()=>{\n' + observe + '\n' + init + '\n})()')
    print('opening', route, 'layers', layers, url.name, flush=True)
    try:
        p.goto(url.as_uri() + '#' + dict(game='moonwalk', future='', toolbar='debug').get(route, route), wait_until='commit')
        if route == 'toolbar':
            p.locator('[data-debug=start]').click()
            p.locator(entries['toolbar']).wait_for()
            p.locator('#loading').wait_for(state='hidden')
        elif route == 'future':
            p.wait_for_function('()=>!!window.lab&&!!document.querySelector("#home")')
            p.evaluate("()=>lab.cmd('future')")
        elif route == 'game':
            p.locator('[data-key="vrDemo:flat"]').click()
            p.wait_for_function('()=>!lab.modal')
        yield p
        assert not errors, errors
        assert p.evaluate('()=>!H.overlap&&!H.afterEnd&&H.maxPending<=1')
    except Exception:
        print('errors', errors[:3], p.evaluate("""()=>({marks:H.marks,pixels:H.pixels,
          requests:H.requests,pending:H.maxPending,stats:window.__xrFrames,
          visibility:H.session?.visibilityState,initialVisibility:H.initialVisibility,
          localRequests:H.localRequests,ended:H.session?.ended,waiting:H.session?.waiting.size,
          bases:H.bases,projections:H.projections,overlap:H.overlap,afterEnd:H.afterEnd,
          text:document.body.innerText.slice(-500)})"""), flush=True)
        raise
    finally:
        p.close()


def start(p, route):
    if route == 'game':
        p.evaluate("()=>lab.cmd('xr')")
    else:
        p.locator(entries[route]).click()


def normal(browser, route, layers, release):
    with page(browser, route, layers, release=release) as p:
        start(p, route)
        p.wait_for_function('()=>!!H.pixels.scene')
        result = p.evaluate("""()=>({marks:H.marks,pixels:H.pixels,bases:H.bases,
          projections:H.projections,requests:H.requests,
          layer:H.session.renderState.baseLayer===H.layer,local:!!H.local,
          intact:window.XRWebGLBinding!==undefined})""")
        print(route, layers, result, flush=True)
        assert result['requests'] == [dict(mode='immersive-vr', optionalFeatures=['bounded-floor'])]
        assert result['bases'] == 1 and result['projections'] == 0
        assert result['local'] and result['layer'] and result['intact'] == layers
        assert not {'missing', 'exception', 'failed'}.intersection(result['marks'])
        # A prepared PC scene can go straight to the headset. The four
        # initial launchers must show the preparation sign in both eyes.
        if route in ('moonwalk', 'visit', 'arrival', 'debug') or 'sign' in result['marks']:
            assert 'sign' in result['pixels']
        count = p.evaluate('async()=>{await H.session.end();return H.frames}')
        p.wait_for_timeout(200)
        assert p.evaluate('()=>H.frames') == count


def warning(p):
    panel = p.locator('#xrTrouble')
    panel.wait_for(timeout=30000)
    assert 'ヘッドセットに映像が出ていません' in panel.inner_text()
    for key in ('#xrRetry', '#xrFlat'):
        assert p.locator(key).is_visible()


def no_warning(p):
    assert p.locator('#xrTrouble').count() == 0


def headset_failures(browser):
    with page(browser, 'moonwalk', init='H.delay=7500;H.manual=true') as p:
        # Press twice, then cancel while the request is still outstanding.
        p.locator(walk).evaluate('(button)=>{button.click();button.click()}')
        p.wait_for_timeout(5300)
        assert p.evaluate('()=>H.pending&&H.requests.length===1&&!H.marks.missing')
        no_warning(p)
        p.locator('#loading button').click()
        p.wait_for_function('()=>H.session?.ended')
        assert p.evaluate('()=>!H.frames&&!H.bases')
        p.evaluate("()=>{H.delay=0;H.initialVisibility='hidden'}")
        start(p, 'moonwalk')
        p.wait_for_function('()=>!!H.marks.configured')
        for state in ('hidden', 'visible-blurred'):
            p.evaluate('s=>H.visibility(s)', state)
            p.wait_for_timeout(5200)
            no_warning(p)
        assert p.evaluate('()=>!H.frames&&!H.marks.missing')
        p.evaluate("()=>H.visibility('visible')")
        warning(p)
        assert p.evaluate('()=>!H.frames&&__xrFrames.times.missing-__xrFrames.times.visibility>=5000')
        # A callback alone, one eye or an exception is not recovery.
        p.evaluate("""()=>{H.noPose=true;H.step();H.noPose=false;H.throwPose=1;H.step()}""")
        warning(p)
        assert p.evaluate('()=>__xrFrames.errors.Error===1')
        p.evaluate('()=>{H.manual=false;H.step()}')
        p.wait_for_function('()=>!!H.pixels.scene')
        no_warning(p)
        p.evaluate('()=>{H.oneEye=true}')
        warning(p)
        count = p.evaluate('()=>__xrFrames.scene')
        p.evaluate('()=>{H.oneEye=false;H.noPose=true}')
        p.wait_for_timeout(500)
        assert p.evaluate('()=>__xrFrames.scene') == count
        warning(p)
        p.evaluate('()=>{H.noPose=false}')
        p.locator('#xrTrouble').wait_for(state='detached')
        # Three's getViewerPose throws before the game gets control.
        p.evaluate('()=>{H.throwPose=Infinity;H.endDelay=350}')
        warning(p)
        assert p.evaluate('()=>__xrFrames.errors.Error>2&&H.marks.exception===1')
        p.locator('#xrRetry').evaluate('(b)=>{b.click();b.click()}')
        p.wait_for_function('()=>H.session.ended')
        assert p.evaluate('()=>H.requests.length===2&&!H.session.waiting.size')
        p.evaluate("()=>{H.endDelay=0;H.throwPose=1;H.initialVisibility='visible'}")
        p.locator('#xrRetry').evaluate('(b)=>{b.click();b.click()}')
        p.wait_for_function('()=>H.requests.length===3&&!!H.marks.configured')
        assert p.evaluate("()=>H.session.visibilityState==='visible'")
        p.wait_for_function('()=>!!H.pixels.scene')
        assert p.evaluate('()=>__xrFrames.errors.Error===1&&H.marks.recovered===1')
        no_warning(p)
        p.evaluate('()=>{H.noPose=true}')
        warning(p)
        p.locator('#xrFlat').click()
        p.wait_for_function('()=>H.session.ended&&!lab.modal&&document.querySelector("#loading").hidden')
        no_warning(p)
        p.keyboard.down('w')
        try:
            p.wait_for_function('()=>!!lab.u.helmet.moving', timeout=30000)
        finally:
            p.keyboard.up('w')
        print('connection, visibility, frame recovery, retry and PC controls OK', flush=True)


def preparation(browser):
    # Fail the card first. After failure the preparation is recreated by
    # the user's click, so the next faults necessarily occur after entry.
    init = """
    H.attempts=[]
    window.__xrPrepare=(prepare,pending)=>{
     H.attempts.push(pending)
     const error=new Error('fault-'+H.attempts.length)
     switch(H.attempts.length){
      case 1: case 2: throw error
      case 3: return Promise.reject(error)
      case 4: return new Promise((resolve,reject)=>{H.late=()=>reject(error)})
      default: return prepare()
     }
    }
    """
    with page(browser, 'visit', init=init) as p:
        for i in range(1, 4):
            if i > 1:
                start(p, 'visit')
            p.locator('#trialPreparing').filter(has_text=f'fault-{i}').wait_for()
            p.locator('#loading').wait_for(state='hidden')
            assert p.evaluate('()=>!H.session||H.session.ended')
        assert p.evaluate('()=>H.attempts') == [False, True, True]
        start(p, 'visit')
        p.wait_for_function('()=>!!H.late')
        p.evaluate('()=>H.session.end()')
        p.wait_for_function('()=>!lab.trial.active')
        p.evaluate("()=>{lab.cmd('trial');lab.cmd('trial:vr')}")
        p.wait_for_function('()=>H.attempts.length===5')
        p.evaluate('()=>H.late()')
        p.wait_for_function('()=>lab.trial.entered&&!!H.pixels.scene')
        assert p.evaluate("()=>!H.session.ended&&!document.body.innerText.includes('fault-4')")
        no_warning(p)
        p.evaluate('()=>H.session.end()')
    with page(browser, 'visit', init="""window.__xrPrepare=(prepare,pending)=>{
         if(!pending)return Promise.reject(Error('early-rejection'))
         return prepare()
        }""") as p:
        p.locator('#trialPreparing').filter(has_text='early-rejection').wait_for()
        assert p.evaluate('()=>!H.requests.length')
        start(p, 'visit')
        p.wait_for_function('()=>lab.trial.entered&&!!H.pixels.scene')
        p.evaluate('()=>H.session.end()')
    print('preparation exceptions, rejections, interrupted session and stale callbacks OK', flush=True)


def setup(browser):
    with page(browser, 'moonwalk', init="H.rejectLocal=true") as p:
        start(p, 'moonwalk')
        p.wait_for_function('()=>H.session?.ended&&H.marks.failed')
        assert p.evaluate('()=>!H.bases&&!H.frames')
        # External end and user cancellation each release a pending local
        # request, even though the reference space promise has not settled.
        p.evaluate('()=>{H.rejectLocal=false;H.holdLocal=true;H.stale=[]}')
        for external in (True, False):
            start(p, 'moonwalk')
            p.wait_for_function('()=>!!H.releaseLocal')
            p.evaluate('()=>{H.stale.push(H.releaseLocal);delete H.releaseLocal}')
            if external:
                p.evaluate('()=>H.session.end()')
            else:
                p.evaluate('()=>{H.rejectEnd=1}')
                p.locator('#loading button').click()
                p.locator('#xrEndRetry').wait_for()
                assert p.evaluate('()=>!H.session.ended&&H.requests.length===3')
                p.locator('#xrEndRetry').click()
            p.wait_for_function('()=>H.session.ended&&H.marks.failed')
            assert p.evaluate('()=>!H.bases&&!H.frames')
        p.evaluate('()=>{H.holdLocal=false}')
        start(p, 'moonwalk')
        p.wait_for_function('()=>!!H.marks.configured')
        p.evaluate('()=>H.stale.forEach(resolve=>resolve())')
        p.wait_for_function('()=>!!H.pixels.scene')
        assert p.evaluate('()=>H.localRequests===4&&H.bases===1&&!H.session.ended')
        no_warning(p)
        p.evaluate('()=>{H.manual=true;H.rejectEnd=1}')
        warning(p)
        p.locator('#xrFlat').click()
        p.locator('#xrEndRetry').wait_for()
        assert p.evaluate('()=>!H.session.ended')
        p.locator('#xrEndRetry').click()
        p.wait_for_function('()=>H.session.ended&&!lab.modal&&document.querySelector("#loading").hidden')
        no_warning(p)
    print('reference space rejection, interruption, delayed completion and end retry OK', flush=True)


def direct(browser):
    normal(browser, 'debug', True, False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    checks = {'frames': headset_failures, 'prepare': preparation, 'direct': direct, 'setup': setup}
    parser.add_argument('suite', nargs='?', default='all', choices=['entries', 'failure', 'all', *entries, *checks])
    parser.add_argument('--release', action='store_true')
    args = parser.parse_args()
    if args.release and args.suite not in ('all', 'entries', 'visit', 'moonwalk', 'arrival', 'debug', 'toolbar'):
        parser.error('--release supports the four launchers and the developer toolbar')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                     args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
        if args.suite != 'failure':
            for route in entries:
                if args.suite not in ('all', 'entries', route):
                    continue
                if route in ('future', 'game'):
                    if not args.release:
                        normal(browser, route, True, False)
                else:
                    for layers in (True, False):
                        normal(browser, route, layers, args.release)
        if not args.release:
            for name, check in checks.items():
                if args.suite in ('failure', 'all', name):
                    check(browser)
        browser.close()


if __name__ == '__main__':
    main()
