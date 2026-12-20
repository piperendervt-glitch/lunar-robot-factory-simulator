"""Run the launch in real time, then time the first two construction previews."""
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

game = Path(os.getenv('QA_HTML', 'play/qa.html')).resolve().as_uri()
out = Path(os.getenv('FLIGHT_LOG_DIR','logs/35/flight'))
out.mkdir(exist_ok=True, parents=True)
names = {base64.b64encode(p.read_bytes()[:72]).decode(): p.stem
         for p in Path('src/audio/voice').glob('opening-*.ogg')}
start = """(()=>{
 const names=""" + json.dumps(names) + """
 const Native=window.Audio
 window.calls=[]
 window.Audio=function(src){
  const a=new Native(src),id=names[src.split(',')[1].slice(0,96)]
  if(id){
   const play=a.play
   a.play=function(){
    const {time,phase,altitude,speed,engine}=lab.u.flight
    const record={id,time,phase,altitude,speed,engine,request:performance.now(),
     caption:document.querySelector('#subtitles').textContent}
    calls.push(record)
    a.addEventListener('playing',()=>record.playing=performance.now(),{once:true})
    a.addEventListener('ended',()=>record.ended=performance.now(),{once:true})
    return play.call(this)
   }
  }
  return a
 }
})()"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    errors = []
    page = browser.new_page(offline=True, locale='ja-JP', viewport={'width': 1280, 'height': 720})
    page.on('pageerror', lambda e: errors.append(str(e)))
    report = {'browser': browser.version}
    if not os.getenv('BUILD_ONLY'):
        page.add_init_script(start)
        page.goto(game)
        page.locator('[data-key=liftoff]').first.click()
        page.wait_for_selector('#flightChart')
        page.wait_for_selector('#flightChart .approach', timeout=160000)
        page.wait_for_selector('#briefing', timeout=60000)
        calls = report['calls'] = page.evaluate('calls')
        assert [c['id'] for c in calls] == [f'opening-{n:02d}' for n in range(1, 7)], calls
        assert [c['phase'] for c in calls] == ['pad','ignition','tli','approach','deorbit','deploy']
        assert all(c.get('ended') and c['caption'] for c in calls), calls
        assert calls[1]['altitude'] >= 20 and calls[1]['engine'] == 1
        assert calls[2]['engine'] == 2
        assert calls[4]['altitude'] < 100000
        assert calls[5]['altitude'] == calls[5]['speed'] == 0
        assert page.evaluate('lab.w.t') == 0
    page.close()
    page = browser.new_page(offline=True, locale='ja-JP', viewport={'width':1280,'height':720})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(game + '?manual')
    page.wait_for_function('()=>!!window.lab')
    page.wait_for_timeout(1500)
    page.evaluate("""()=>{
      // Manual QA renders read the meter synchronously. Separate that
      // GPU wait from the shader compiler wait when comparing captures.
      window.programs=[]
      window.meter=[]
      const gl=WebGL2RenderingContext.prototype
      for(const [method,times] of [['getProgramInfoLog',programs],['readPixels',meter]]){
        const query=gl[method]
        gl[method]=function(...args){
          const t=performance.now(),result=query.apply(this,args)
          times.push(performance.now()-t)
          return result
        }
      }
      lab.render(9)
      lab.w.feed=40
      lab.cmd('m:drive')
      lab.render()
    }""")
    report['draws'] = []
    for action in ['m:drive', 'm:build', 'm:base', 'm:build']:
        page.wait_for_timeout(250)
        report['draws'].append(page.evaluate("""key=>{
          programs.length=meter.length=0
          const t=performance.now()
          lab.cmd(key)
          const panel=performance.now()
          lab.render()
          return {key,ui:panel-t,draw:performance.now()-panel,programs,meter}
        }""", action))
    assert not errors, errors
    assert page.evaluate("lab.u.mode==='build' && !!lab.u.preview?.dest")
    data = json.dumps(report, ensure_ascii=False, indent=2)
    (out/('build.json' if os.getenv('BUILD_ONLY') else 'playback.json')).write_text(data, encoding='utf8')
    print(data)
    browser.close()
