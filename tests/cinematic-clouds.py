"""Check the opening cloud banks on consecutive frames after node build.mjs --qa."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

game = Path(os.getenv('QA_HTML', 'play/qa.html')).resolve().as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist','--mute-audio'])
    page = browser.new_page(offline=True,locale='ja-JP',viewport=dict(width=1900,height=898))
    page.set_default_timeout(120000)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text[:300]) if m.type=='error' or 'GL_INVALID' in m.text else None)
    page.goto(game+'?manual&easy')
    results = page.evaluate("""()=>{
      lab.cmd('close')
      lab.quality('cinematic',{})
      const gl=document.querySelector('#surface').getContext('webgl2')
      const w=630,h=436,frames=39
      // Right of the launcher, below the limb. Only the 3D canvas,
      // without captions, hot exhaust or the moving flight readout.
      function sequence(start){
        lab.launch(start)
        for(let i=0;i<9;i++)lab.adapt(1)
        const first=lab.u.flight.altitude
        const ring=Array.from({length:3},()=>new Uint8Array(4*w*h))
        let change=0,detail=0,peak=0
        for(let f=0;f<frames;f++){
          lab.launch(start+f/60)
          const a=ring[f%3],b=ring[(f+2)%3],c=ring[(f+1)%3]
          gl.readPixels(1180,gl.drawingBufferHeight-802,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
          if(gl.getError()||gl.isContextLost())throw Error('Invalid frame')
          if(f<2)continue
          // Compare temporal second differences with spatial variation.
          // Blurring away cloud detail must not pass the stability check.
          let delta=0,edge=0
          for(let y=0;y<h;y+=2)for(let x=0;x<w-4;x+=2){
            const k=4*(w*y+x)+1
            delta+=Math.abs(a[k]-2*b[k]+c[k])
            edge+=Math.abs(b[k]-b[k+16])
          }
          const pixels=(w-4)*h/4
          peak=Math.max(peak,delta/pixels)
          change+=delta/pixels
          detail+=edge/pixels
        }
        return {first,change:change/(frames-2),detail:detail/(frames-2),peak}
      }
      return [sequence(15.51),sequence(16.54)]
    }""")
    print(results, flush=True)
    browser.close()
    assert not errors, errors[:2]
    assert 18000 < results[0]['first'] < 19000 and 30000 < results[1]['first'] < 31000
    # Regression bounds in 8-bit green levels, for each 39-frame window.
    # Previous means were 12.4 and 9.9 on the moving grid. Allow
    # some device variance around the new 8.0 and 3.1 measurements.
    for sample, mean_limit, peak_limit, detail_floor in zip(
            results, (10, 6), (12, 8), (4, 1.7)):
        assert sample['change'] < mean_limit and sample['peak'] < peak_limit, sample
        assert sample['detail'] > detail_floor, sample
