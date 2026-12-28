"""node build.mjs --qa, then python tests/walk86.py. No external service."""
import base64
import math
import os
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

out = Path('logs/walk86')
out.mkdir(parents=True, exist_ok=True)
url = Path('play/qa.html').resolve().as_uri() + '#moonwalk'


def exercise(page):
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script('window.fakeLayers=true')
    page.add_init_script(path='tests/fake-headset.js')
    page.add_init_script('Object.assign(fakeHeadset,{width:1440,height:1500,manual:true})')

    def card():
        page.goto(url)
        page.locator('.vrState.on').wait_for()

    def choose(key):
        # On the card's page of finer settings.
        for k in ('vrDemo:more', key, 'vrDemo:more'):
            page.locator(f'[data-key="{k}"]').click()

    def enter(debug=False):
        if debug:
            page.locator('[data-debug=startVR]').click()
        else:
            page.locator('[data-key="vrDemo:enter"]').click()
        page.wait_for_function('()=>!!fakeHeadset.step&&!lab.waiting')
        page.evaluate("""()=>{
          const S=fakeHeadset
          S.hands()
          S.clock=performance.now()
          window.h={x:0,y:0,z:0,pitch:0,yaw:0}
          S.pose=()=>h
          window.pad=(i,k,d)=>S.session.inputSources[i].gamepad.buttons[k].pressed=d
          window.run=(n,dx=0,dz=0,da=0,swing=false)=>{
           for(let j=0;j<n;j++){
            S.clock+=1000/30
            h.x+=dx/n;h.z+=dz/n;h.yaw+=da/n
            for(const [i,hand] of S.session.inputSources.entries()){
             const q=swing?.2*Math.sin(2*Math.PI*.9*j/30):0
             Object.assign(hand.gripSpace.pose,{x:h.x+(i?.22:-.22),y:h.y-.45,z:h.z-.23+(i?q:-q)})
            }
            S.step()
           }
          }
          run(3)
        }""")
        assert not errors, errors

    def state():
        return page.evaluate("""()=>{
          const {u,w}=lab,e=w.crew.eva,v=u.helmet,s=v.tracking
          return {eye:[s.eye.x,s.eye.y,s.eye.z],body:[e.x,e.y,e.z],az:u.az,dim:s.dim,
            blocked:e.move.blocked,turn:v.gait.turn,pulses:fakeHeadset.pulses,notice:s.notice}
        }""")

    def picture(name):
        pair = page.evaluate('()=>[0,1].map(i=>fakeHeadset.picture(i))')
        for side, data in zip('LR', pair):
            (out / f'{name}-{side}.png').write_bytes(base64.b64decode(data.split(',')[1]))

    def click(side, button):
        page.evaluate('([s,b])=>{pad(s,b,true);run(1);pad(s,b,false);run(1)}', [side, button])

    card()
    choose('vrWalk:room')
    page.screenshot(path=str(out/'card.png'))
    enter()
    start = state()
    picture('guide')
    page.evaluate('run(10,.4)')
    picture('guide-shift')
    # A real object in the rendered eyes. Triangulate the sideways step
    # from the shift of the wall beside the wearer. The display on the
    # visor moves with the head and cannot show it.
    # That wall is the far left corner of the 2 m cell centred at (9, -17).
    depth = page.evaluate("""([x,y])=>{const {u,w}=lab,e=u.helmet.tracking.eye
      if(!w.buildings.some(b=>b.kind==='wall'&&b.x===x+1&&b.y===y-1))return 0
      return Math.cos(u.az)*(y-e.y)-Math.sin(u.az)*(x-e.x)}""", [8, -16])
    assert depth, 'wall moved'
    check_pixels(depth)
    page.evaluate('run(24,1.1);run(5)')
    dist = math.dist(start['eye'][:2], state()['eye'][:2])
    assert abs(dist-1.5) < 1e-7 and math.dist(state()['body'][:2], state()['eye'][:2]) <= .031, state()
    print('Room', dist, 'm', flush=True)
    page.evaluate('run(32,-1.5);run(6)')
    click(0, 3)
    assert '腕' in state()['notice']
    picture('switch')
    initial = state()['eye']
    page.evaluate('run(174,0,0,0,true)')
    arms = state()
    length = math.dist(initial[:2], arms['eye'][:2])
    print('Arms', length, 'm, pulses', arms['pulses'], flush=True)
    assert abs(length-5) < .16 and 8 <= arms['pulses'] <= 11, arms
    click(0, 3)
    assert '足を動かす' in state()['notice']
    click(0, 3)
    assert 'スティック' in state()['notice']
    click(0, 3)
    assert '実際' in state()['notice']
    page.evaluate('fakeHeadset.session.end()')
    page.locator('.vrState.on').wait_for()
    page.reload()
    page.locator('.vrState.on').wait_for()
    page.locator('[data-key="vrDemo:more"]').click()
    assert page.locator('[data-key="vrWalk:room"].sel').count()
    page.locator('[data-key="vrDemo:more"]').click()
    enter()
    click(1, 3)
    # The south lander's foot exclusion circle is centred on (6,-26).
    a = state()
    angle = math.atan2(a['body'][0]-6, -26-a['body'][1])-a['az']
    page.evaluate('a=>{h.yaw=a;run(70,-3.1*Math.sin(a),-3.1*Math.cos(a));run(12)}', angle)
    wall = state()
    picture('wall')
    print('Lander', wall, flush=True)
    assert wall['blocked'] and wall['dim'] > .8, wall
    assert math.dist(wall['body'][:2], [6,-26]) >= 2.905
    assert math.dist(wall['body'][:2], wall['eye'][:2]) <= .350001
    page.evaluate('a=>run(16,.6*Math.sin(a),.6*Math.cos(a))', angle)
    assert state()['dim'] < .1
    page.evaluate('fakeHeadset.session.end()')
    page.locator('.vrState.on').wait_for()
    choose('vrWalk:redirect')
    page.evaluate("""()=>{
      fakeHeadset.bounds=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>({x,y:0,z}))
      fakeHeadset.step=null
    }""")
    enter()
    click(1, 3)
    page.evaluate('run(12,0,-.31)')
    turn = state()
    assert turn['turn'], turn
    picture('turn')
    page.evaluate('run(45,0,0,Math.PI)')
    after = state()
    assert not after.get('turn') and math.cos(after['az']+math.pi-turn['az']) > .999999, after
    assert math.dist(turn['eye'], after['eye']) < 1e-8
    page.evaluate('run(10,0,.24)')
    assert math.dist(state()['eye'][:2], after['eye'][:2]) > .23
    page.evaluate('fakeHeadset.session.end()')
    page.goto('about:blank')
    page.goto(url.replace('#moonwalk','#debug'))
    page.locator('[data-debug="vrWalk:arms"]').click()
    enter(debug=True)
    picture('guide-debug')
    click(0, 3)
    assert '足を動かす' in state()['notice']
    click(0, 3)
    assert 'スティック' in state()['notice']
    click(0, 3)
    page.evaluate('pad(0,3,true);run(34);pad(0,3,false);run(1)')
    assert '中央' in state()['notice']
    click(1, 3)
    page.evaluate('run(12,0,-.3);run(4)')
    assert math.dist(state()['eye'][:2],state()['body'][:2]) < .031
    assert not errors, errors
    print('PASS walk86 - room, arms, left stick, obstruction, bounded-floor and turn')


def check_pixels(depth):
    def wall(name):
        """Left edge of the wall at the right, against the sky."""
        image = np.asarray(Image.open(out / f'{name}-R.png')).astype(int)[:, :, :3]
        edges = []
        for row in range(440, 501, 10):
            dark = np.where(image[row, :1000].max(axis=1) < 6)[0]
            assert len(dark) and image[row, 1000, 0] > 60, 'wall missing'
            edges.append(int(dark[-1]) + 1)
        assert max(edges)-min(edges) <= 2, edges
        return float(np.median(edges)), image.shape[1]
    x, width = wall('guide')
    moved, _ = wall('guide-shift')
    step = (x-moved)*2.22/width*depth
    print('Right eye, wall edge', x, moved, 'depth', depth, 'measured', step, 'm', flush=True)
    assert abs(step-.4) < .04


with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
        args=['--disable-background-networking', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    exercise(browser.new_page(viewport=dict(width=1152,height=900), locale='ja-JP', offline=True))
    browser.close()
