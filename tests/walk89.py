"""Build with node build.mjs --qa, then run python tests/walk89.py."""
import math
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(150000)
    page.add_init_script('window.fakeLayers=true;\n' +
                         Path('tests/fake-headset.js').read_text(encoding='utf-8') +
                         '\nObject.assign(fakeHeadset,{width:720,height:768,manual:true})')
    page.goto(Path('play/qa.html').resolve().as_uri() + '#moonwalk')
    page.locator('.vrState.on').wait_for()
    page.locator('[data-key="vrDemo:more"]').click()
    choice = page.locator('[data-key="vrWalk:feet"]')
    assert choice.inner_text() == '足を動かす'
    choice.click()
    page.locator('[data-key="vrDemo:more"]').click()
    page.locator('[data-key="vrDemo:enter"]').click()
    page.wait_for_function('()=>!!fakeHeadset.step&&!lab.waiting')
    # Only WebXR input changes. Observe the simulation, rendered boots
    # and headset separately, with the head and both sticks stationary.
    page.evaluate("""()=>{
      const S=fakeHeadset
      S.hands()
      S.clock=performance.now()
      const frame=()=>{
        S.clock+=1000/30
        S.step()
        const {w,u}=lab,e=w.crew.eva,p=walkBody.pose
        const xy=q=>[q.x,q.y]
        return {body:xy(e),eye:xy(u.helmet.tracking.eye),az:u.az,
          feet:p.feet.map(f=>[f.x,f.y,f.z,f.yaw]),planted:p.feet.map(f=>f.planted),
          landings:p.landings.map(f=>f.side),pulses:S.pulses,blocked:e.move.blocked}
      }
      for(let i=0;i<5;i++){S.clock+=1000/30;S.step()}
      const board=S.session.inputSources[1].gamepad.buttons[3]
      board.pressed=true;frame()
      board.pressed=false;frame()
      window.takeStep=([side,right,forward])=>{
        const hand=S.session.inputSources[side]
        const pose=hand.gripSpace.pose,{x,z}=pose
        const samples=[frame()]
        function move(down,fraction){
          for(const source of S.session.inputSources)source.gamepad.buttons[0].pressed=down
          pose.x=x+right*fraction
          pose.z=z-forward*fraction
          samples.push(frame())
        }
        move(true,0)
        for(let i=1;i<=12;i++)move(true,i/12)
        // Both triggers stay down. The boot lands as the hand comes to
        // rest, and the hand returns without taking the boot along.
        for(let i=0;i<14;i++)move(true,1)
        for(let i=0;i<=9;i++)move(true,1-i/9)
        for(let i=0;i<100;i++)move(true,0)
        return samples
      }
    }""")

    for label, count, right, forward in [('forward', 6, 0, .20),
                                         ('back', 2, 0, -.15),
                                         ('right', 2, .10, 0)]:
        for index in range(count):
            side = 1 - index % 2
            samples = page.evaluate('args=>takeStep(args)', [side, right, forward])
            assert not errors, errors
            first, last = samples[0], samples[-1]
            if index == 0:
                start = first
            az = first['az']
            delta = (1.3*(right*math.cos(az) - forward*math.sin(az)),
                     1.3*(right*math.sin(az) + forward*math.cos(az)))
            support = first['feet'][1-side]
            for frame in samples:
                assert not frame.get('blocked'), frame
                assert frame['planted'][1-side] and frame['feet'][1-side] == support, frame
            assert any(not f['planted'][side] for f in samples) and all(last['planted']), last
            contacts = [s for f in samples for s in f['landings']]
            assert contacts == [2*side-1], (label, index, contacts)
            assert last['pulses'] - first['pulses'] == 1, (first, last)
            expected = [a+b for a, b in zip(first['feet'][side], delta)]
            assert math.dist(last['feet'][side][:2], expected) < .005, (label, index, first, last)
            # The body follows the weight.
            for key in ('body', 'eye'):
                # The boot that has landed takes 70 % of the weight. To the
                # side, the body goes to the middle of the stance.
                w = .5 if right else .7
                moved = [[a-b for a, b in zip(last['feet'][i][:2], start['feet'][i][:2])] for i in (side, 1-side)]
                target = [a+w*b+(1-w)*c for a, b, c in zip(start[key], *moved)]
                assert math.dist(last[key], target) < .008, (label, index, key, target, last)
        print(label, count, 'steps, body %.4f m, eye %.4f m' %
              tuple(math.dist(start[k], last[k]) for k in ('body', 'eye')), flush=True)
    # Use the complete QA game, including its automatic steps on turns.
    # Check the boots on the rendered pelvis axes, even between landings.
    turn = page.evaluate("""()=>{
      const S=fakeHeadset,[left,right]=S.session.inputSources
      const head=S.pose()
      S.pose=()=>head
      let prev=walkBody.pose,minimum=Infinity,gap,slip=0,speed=0,body=0,steps=0,turns=0
      for(let i=0;i<270;i++){
        const t=Math.min(i,180)/30
        head.yaw=2.7*Math.sin(t)
        right.gamepad.axes[2]=i<180&&i%23===0?Math.sign(Math.cos(t)):0
        for(const [source,side] of [[left,-1],[right,1]]){
          source.gamepad.buttons[0].pressed=i<180&&Math.sin(5*t+side)>-.6
          Object.assign(source.gripSpace.pose,{x:side*.22+Math.sin(17*t),y:-.23+.8*Math.sin(19*t),
            z:-.26+Math.sin(18.8*t*(side>0?1:.93)),yaw:2*Math.sin(5*t)})
        }
        S.clock+=1000/30
        S.step()
        const p=walkBody.pose,[a,b]=p.feet
        if(!a.planted&&!b.planted)throw Error('no support at frame '+i)
        if(lab.u.helmet.tracking.feet?.turning)turns+=p.landings.length
        else steps+=p.landings.length
        gap=(b.x-a.x)*Math.cos(p.yaw)+(b.y-a.y)*Math.sin(p.yaw)
        minimum=Math.min(minimum,gap)
        body=Math.max(body,30*Math.hypot(p.x-prev.x,p.y-prev.y))
        for(const [j,f] of p.feet.entries()){
          const q=prev.feet[j],d=Math.hypot(f.x-q.x,f.y-q.y,f.z-q.z)
          if(f.planted&&q.planted)slip=Math.max(slip,d)
          speed=Math.max(speed,30*d)
        }
        prev=p
      }
      return {minimum,gap,slip,speed,body,steps,turns,planted:prev.feet.every(f=>f.planted)}
    }""")
    assert turn['steps'] and turn['turns'] and turn['planted'], turn
    assert turn['minimum'] > 0 and turn['gap'] >= .18 and turn['slip'] == 0, turn
    assert turn['speed'] <= 1.600001 and turn['body'] <= .800001, turn
    print('PASS 91 - simultaneous head and stick turns', turn, flush=True)
    page.evaluate('fakeHeadset.session.end()')
    assert not errors, errors
    print('PASS 89 - 10 steps with both triggers held, planted support, contacts, body and eyes')

    # Use only the QA file. Open the tag editor without saving a tag.
    page.goto('about:blank')
    page.goto(Path('play/qa.html').resolve().as_uri() + '#debug')
    page.locator('[data-debug="vrWalk:feet"]').click()
    page.locator('[data-debug=startVR]').click()
    page.wait_for_function('()=>!!fakeHeadset.step&&!lab.waiting')
    result = page.evaluate("""()=>{
      const S=fakeHeadset
      S.hands()
      S.clock=performance.now()
      function step(n=1){for(let i=0;i<n;i++){S.clock+=1000/30;S.step()}}
      function button(side,index,down){
        S.session.inputSources[side].gamepad.buttons[index].pressed=down
        step()
      }
      step(5)
      const v=lab.u.helmet,d=v.debug
      button(0,0,true)
      const foot=!!v.tracking.feet?.locks.left&&!d.aiming
      button(0,0,false)
      button(0,1,true);button(0,0,true)
      const aim=d.aiming&&!v.tracking.feet?.active
      button(0,4,true);button(0,0,false);button(0,1,false);button(0,4,false)
      step(16)
      const cancel=!d.aiming
      button(1,1,true);button(1,0,true);button(1,0,false);button(1,1,false)
      step(3)
      const tag=!!d.qa().keys['保存']
      button(0,0,true)
      const board=d.blocked&&!d.aiming&&!v.tracking.feet?.active
      button(0,0,false)
      return {foot,aim,cancel,tag,board}
    }""")
    assert all(result.values()) and not errors, (result, errors)
    page.evaluate('fakeHeadset.session.end()')
    print('PASS 89 - developer triggers', result)


with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--disable-background-networking', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    exercise(browser.new_page(viewport=dict(width=1152, height=900), locale='ja-JP', offline=True))
    browser.close()
