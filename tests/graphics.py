"""Exercise controls and the embedded Worker on file://. Run after node build.mjs --qa."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url=Path('play/qa.html').resolve().as_uri()
errors=[]
with sync_playwright() as sw:
    browser=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    def new_page():
        page=browser.new_page(viewport=dict(width=800,height=500))
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:1000]) if m.type=='error' else None)
        return page
    page=new_page()
    page.goto(url+'?manual')
    page.evaluate('()=>lab.render(9)')
    assert page.evaluate("lab.worker")
    before=page.evaluate("JSON.stringify(lab.w)")
    page.evaluate("()=>lab.cmd('graphics')")
    assert page.locator('[data-graphics]').count()==20
    for width in [320,800]:
        page.set_viewport_size(dict(width=width,height=500))
        assert page.locator('.modal').evaluate('m=>m.scrollWidth<=m.clientWidth+1')
    for level in ['low','medium','high','ultra','vr','low','high']:
        page.locator(f'[data-key="gPreset:{level}"]').click()
        page.evaluate('()=>lab.adapt()')
        assert page.evaluate('lab.u.graphics.preset')==level
        assert page.evaluate('JSON.stringify(lab.w)')==before
    page.locator('[data-graphics="aa"]').select_option('2')
    page.locator('[data-graphics="adaptive"]').check()
    page.locator('[data-graphics="grain"]').check()
    page.locator('[data-graphics="dof"]').check()
    page.locator('[data-graphics="stats"]').check()
    page.locator('[data-graphics="scale"]').press('End')
    page.evaluate("()=>{lab.u.optics.photo=true;lab.adapt()}")
    assert page.evaluate("document.querySelector('#surface').width")==1600
    saved=page.evaluate("JSON.parse(localStorage.getItem('lrfs30.graphics'))")
    assert saved['preset']=='custom' and saved['scale']==200 and saved['dof'] and saved['grain']
    assert page.evaluate('JSON.stringify(lab.w)')==before
    page.reload()
    assert page.evaluate("lab.u.graphics")==saved
    # Compare actual render passes at fixed world ticks, including scores and soil.
    states=[]
    for quality in ['low','medium','high','ultra']:
        page.reload()
        states.append(page.evaluate("""level=>{
          lab.render(9);lab.cmd('gPreset:'+level);lab.cmd('close');lab.cmd('m:drive');lab.cmd('tool:down');lab.cmd('point:B')
          for(const n of [1,30,72,91,180,227]){lab.advance(n);lab.adapt()}
          return JSON.stringify(lab.w)
        }""",quality))
    assert len(set(states))==1
    page.reload()
    async_save=page.evaluate("""async ()=>{
      lab.render(9);lab.cmd('m:drive');lab.cmd('tool:down');lab.cmd('point:B')
      for(const n of [1,30,72,91,180,227]){
        lab.benchmark((n+.00001)/30)
        while(lab.busy)await new Promise(r=>setTimeout(r,1))
      }
      if(!lab.worker)throw Error('Worker fallback')
      return JSON.stringify(lab.w)
    }""")
    assert async_save==states[0]
    # Open the eight product previews before the asynchronous meter's
    # fence can resolve. All eight used to read the same empty pixels.
    page.reload()
    previews=page.evaluate("""()=>{
    lab.w.realism.structure=true
    lab.cmd('m:build');lab.render(9)
    lab.benchmark(.2)
    const gl=document.querySelector('#surface').getContext('webgl2')
    const busy=!!gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
    lab.cmd('shapes')
    const imgs=[...document.querySelectorAll('#shapeList img')]
    return [busy,imgs.length,new Set(imgs.map(img=>img.src)).size,gl.getError()]
}""")
    assert previews==[False,8,8,0], previews
    page.close()
    # First launch and re-test in the actual animation loop.
    page=new_page()
    page.goto(url)
    page.locator('[data-key="liftoff"]').click()
    page.locator('[data-key="skip"]').click()
    page.wait_for_function("()=>JSON.parse(localStorage.getItem('lrfs30.graphics'))?.preset==='auto'")
    page.evaluate("()=>{lab.cmd('gPreset:low');lab.cmd('gPreset:auto')}")
    page.wait_for_function("()=>JSON.parse(localStorage.getItem('lrfs30.graphics')).preset==='auto'")
    page.close()
    page=new_page()
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
     HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.startsWith('webgl')?null:get.call(this,type,...args)
     }""")
    page.goto(url+'?manual')
    page.evaluate("""()=>{lab.launch(1);lab.render(9);lab.cmd('m:drive');lab.cmd('tool:down');lab.cmd('point:B');lab.run(5);
      lab.cmd('m:drive');lab.adapt();lab.cmd('m:build');lab.adapt();lab.cmd('look:zenith');lab.adapt()}""")
    assert page.evaluate("lab.w.t===5 && lab.u.graphics.level==='low'")
    assert 'WebGL' in page.locator('#graphicsAlert').inner_text()
    browser.close()
assert not errors, errors[:3]
print('PASS graphic controls, remeasurement, v19 save equality across four qualities and Blob worker, no-WebGL map')
