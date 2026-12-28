"""Build with node build.mjs --qa, then run python tests/walk90.py."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


def measure(browser, scale):
    # A fresh profile and a fresh copy of the trial for each walk. The
    # developer suit stays rested, unloaded and at its ordinary 1x setting.
    page = browser.new_page(viewport=dict(width=1152, height=900), locale='ja-JP', offline=True)
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script('window.fakeLayers=true;\n' +
                         Path('tests/fake-headset.js').read_text(encoding='utf-8') +
                         '\nObject.assign(fakeHeadset,{width:320,height:340,manual:true})')
    # Count actual Web Audio starts of the short touchdown effect.
    page.add_init_script("""{
      window.bootSounds=0
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(args[2]===.23)bootSounds++
        return start.apply(this,args)
      }
    }""")
    page.goto(Path('play/qa.html').resolve().as_uri() + '#debug')
    sign = 1 if scale > 1 else -1
    for _ in range(round(10 * abs(scale - 1))):
        page.locator(f'[data-debug="vrWalk:stickSpeed:{sign}"]').click()
    page.locator('[data-debug=startVR]').click()
    page.wait_for_function('()=>!!fakeHeadset.step&&!lab.waiting')
    result = page.evaluate("""()=>{
      const S=fakeHeadset, {w,u}=lab, {speed}=w.crew.eva
      // A level test path well away from the landers and rovers.
      const x=67,y=-30,z=0
      Object.assign(w.crew.eva,{x,y,z})
      u.az=0
      for(let i=0;i<6;i++)w.buildings.push({kind:'floor',x,y:y+2*i,z,rot:0,level:0})
      S.hands()
      const axes=S.session.inputSources[0].gamepad.axes
      S.clock=performance.now()
      const step=()=>{S.clock+=1000/60;S.step()}
      for(let i=0;i<6;i++)step()
      // The first step after the wait is cut to 0.25 s, 7.5 ticks. Leave that
      // half, or rounding decides whether the last tick is counted.
      S.clock+=5;step()
      const start=w.t,eye=()=>u.helmet.tracking.eye.y,first=eye()
      let prev=first,landings=0
      const increments=[]
      // The stick is sampled by helmet.draw and used on the following tick.
      // Release after 300 frames, then allow interpolation to finish.
      axes[3]=-1
      for(let i=0;i<300;i++){
        step()
        increments.push(eye()-prev)
        prev=eye()
        landings+=walkBody.pose.landings.length
      }
      const ticks=Math.round((w.t-start)*30)
      axes[3]=0
      for(let i=0;i<6;i++)step()
      const e=w.crew.eva
      return {ticks,developerSpeed:speed,bodyM:e.y-y,eyeM:eye()-first,travelM:e.distance,
        stopped:!e.move.x&&!e.move.y,landings,
        minFrameM:Math.min(...increments.slice(4)),maxFrameM:Math.max(...increments)}
    }""")
    page.wait_for_function('n=>bootSounds>=n', arg=result['landings'], timeout=15000)
    result['footsteps'] = page.evaluate('bootSounds')
    assert result['footsteps'] == result['landings'], result
    if scale == 2:
        # At 30 Hz the undisplayed part of a 3x step can exceed the
        # room-walk threshold. Keep the headset still between releases.
        result['releaseAt3x'] = page.evaluate("""()=>{
          const S=fakeHeadset,{w,u}=lab
          const [left,right]=S.session.inputSources.map(h=>h.gamepad)
          const step=(ticks=1)=>{S.clock+=1000*ticks/30;S.step()}
          const press=b=>{b.pressed=true;step();b.pressed=false;step()}
          step(1.05-u.walkFraction)
          press(right.buttons[5])
          if(w.crew.eva.speed!==3)throw Error('3x not active')
          const distances={}
          for(const mode of ['stick','room','arms','feet']){
            if(mode!=='stick')press(left.buttons[3])
            const s=u.helmet.tracking,from=w.crew.eva.y
            if(s.input.mode!==mode)throw Error('expected '+mode)
            left.axes[3]=1
            for(let i=0;i<4;i++)step()
            left.axes[3]=0
            step()
            const end=w.crew.eva.y
            for(let i=0;i<6;i++)step()
            if(Math.abs(end-w.crew.eva.y)>1e-7||Math.abs(end-s.eye.y)>1e-7)
              throw Error('moved after release in '+mode)
            distances[mode]=from-end
          }
          return distances
        }""")
        for distance in result['releaseAt3x'].values():
            assert abs(distance - 4 * 5.4 / 30) < 1e-6, result
    page.evaluate('fakeHeadset.session.end()')
    page.close()
    print(scale, result, flush=True)
    assert not errors, errors
    assert result['developerSpeed'] == 1 and result['ticks'] == 150 and result['stopped'], result
    for key in ('bodyM', 'eyeM', 'travelM'):
        assert abs(result[key] - 5 * .9 * scale) < 1e-6, result
    for key in ('minFrameM', 'maxFrameM'):
        assert abs(result[key] - .9 * scale / 60) < 1e-6, result
    return dict(scale=scale, **result)


with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--disable-background-networking', '--enable-webgl',
                                       '--ignore-gpu-blocklist', '--enable-gpu'])
    results = [measure(browser, scale) for scale in (.5, 1, 2)]
    browser.close()
    assert 0 < results[0]['landings'] < results[1]['landings'] < results[2]['landings'], results
    out = Path('logs/walk90')
    out.mkdir(parents=True, exist_ok=True)
    (out / 'headset.json').write_text(json.dumps(results, indent=2) + '\n', encoding='utf-8')
    print('PASS 90 - left stick, five seconds at each speed, 60 Hz')
