"""After node build.mjs --qa, run python -B tests/vr-visit-pace.py arrival or visit.

Measures unpaced callback intervals on the PC. The synthetic headset has
asymmetric views and a GPU fence, but no headset compositor or Link encoder.
Use --only to repeat a subset and --right to mirror the previous leftward sweep.
For the room checks use visit --only control sill dome glass. The glass
sweep begins facing the side of the greenhouse, 1.5 radians to the right.
Only the transitions use QA time jumps.
"""
import argparse
import json
import math
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
JOURNEY = ROOT/'docs/handover/kit/tools/worktree-logs/p6/journey.js'
SECONDS = 5
BUDGET = 1000 / 72

SAMPLE = """async ([seconds,turn,direction])=>{
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const start=performance.now()/1000+3.5
 S.pose=now=>{
  const t=now-start
  return {yaw:turn+direction*1.4*Math.sin(.5*t),pitch:.12*Math.sin(1.1*t),
          x:.03*Math.sin(t),y:.02*Math.sin(1.7*t),z:0}
 }
 await wait(3500)
 const before=J.status(),times=[],startScenes=__xrFrames.scene
 S.log={push:frame=>times.push(frame[0])}
 try{
  T.follow(null)
  await wait(1000*seconds)
 }finally{
  J.follow()
  S.log=null
 }
 return {before,after:J.status(),times,scenes:__xrFrames.scene-startScenes}
}"""


def route(page, name, only, right):
    visited = set()

    def go(script):
        page.evaluate('async()=>{'+script+'}')

    def measure(key, angle=0):
        if only and key not in only:
            return
        # Leave a margin inside the 4.5 s interval before the hatch opens.
        sample = page.evaluate(SAMPLE, [3.5 if key == 'landed' else SECONDS, angle, -1 if right else 1])
        a, b, times = (sample[k] for k in ('before', 'after', 'times'))
        assert sample['scenes'] == len(times), (key, sample['scenes'], len(times))
        for state in (a, b):
            assert state['gl'] == 0 and state['target'] == [1651, 1766, 4], (key, state)
        for field in ('stage', 'room', 'leg', 'landed'):
            assert a.get(field) == b.get(field), (key, field)
        gaps = sorted(t-s for s, t in zip(times, times[1:]))
        assert len(gaps) >= 8, key
        visited.add(key)
        print(json.dumps(dict(
            point=key, sweep='right' if right else 'left', frames=len(times), target=b['target'],
            fps=round(1000*len(gaps)/(times[-1]-times[0]), 1),
            p50_ms=round(gaps[len(gaps)//2], 2),
            p95_ms=round(gaps[math.ceil(.95*len(gaps))-1], 2),
            max_ms=round(gaps[-1], 2),
            over_budget=sum(dt > BUDGET for dt in gaps),
        )), flush=True)

    if name == 'arrival':
        for t, label in [(3, 'high'), (68, 'descent'), (114, 'approach'), (120.25, 'landed')]:
            go(f'await J.flight({t})')
            measure(label)
        go('await J.dock()')
        for y, label in [(19.6, 'bridge'), (47, 'hall'), (76.6, 'tube')]:
            go(f'await J.local(0,{y})')
            measure(label)
        go('await J.pass(J.exit("tube"),"home")')
        measure('home')
        # HOME coordinates already belong to its local room.
        go('await J.put({x:0,y:5.6,z:0,yaw:Math.PI/2})')
        measure('gate')
        go('await J.pass(T.inside.door,null)')
        measure('west', 1.02)
    else:
        go('T.u.helmet.guide=null;await J.run(.7);await J.open()')
        measure('foot')
        for leg, times in enumerate([[50, 155, 295], [102.25, 127], [116, 166.88], [92]]):
            go(f'await J.board({leg})')
            for t in times:
                go(f'T.quiet({t}-J.F.run);await J.neutral()')
                measure(f'leg{leg}-{t}')
            go('await J.stop()')
            measure(f'stop{leg}')
            go('await J.leave()')
        for room in ('home', 'control', 'works', 'dome'):
            extra = {'control': 'sill', 'dome': 'glass'}.get(room)
            if not only or room in only or extra in only:
                go(f'await J.enter("{room}")')
                if room == 'dome':
                    # Even when the outside LOD switches during entry, the interior
                    # must replace this house's own outdoor beds exactly once.
                    assert page.evaluate("""()=>T.view.scene.getObjectByName('glasshouses')
                        .userData.visitGeometry().every(g=>g.drawRange.start>0 ||
                            g.drawRange.count<g.attributes.position.count)""")
                measure(room)
                if extra == 'sill' and (not only or extra in only):
                    go('await J.put({x:0,y:-4.05,z:0,yaw:-Math.PI/2})')
                    measure('sill')
                if extra == 'glass':
                    measure('glass', -1.5)
                go('await J.pass(T.inside.door,null)')
    assert not only or set(only) == visited, set(only or []) - visited


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('route', choices=['arrival', 'visit'])
    parser.add_argument('--only', nargs='+')
    parser.add_argument('--right', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'), headless=True,
                                     args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'])
        try:
            errors = []
            page = browser.new_page(viewport=dict(width=1600, height=850), locale='ja-JP')
            page.set_default_timeout(180000)
            page.on('pageerror', lambda e: errors.append(str(e)[:500]))
            page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
            page.add_init_script('window.fakeLayers=true;' + (ROOT/'tests/fake-headset.js').read_text('utf8') +
                                 '\nObject.assign(fakeHeadset,{width:2064,height:2208,rate:0})')
            page.goto((ROOT/'play/qa.html').as_uri()+'#'+args.route, wait_until='commit')
            button = page.locator('[data-key="trial:vr"]')
            button.wait_for()
            page.evaluate('()=>lab.trial.follow({dt:0,due:()=>true})')
            button.click()
            page.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
            page.evaluate(JOURNEY.read_text('utf8'), False)
            route(page, args.route, args.only, args.right)
            assert not errors, errors[:2]
        finally:
            browser.close()


if __name__ == '__main__':
    main()
