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
        page.on('console',lambda m:errors.append(m.text[:1000]) if 'GL_INVALID_' in m.text else None)
        return page
    page=new_page()
    page.goto(url+'?manual')
    page.evaluate('()=>lab.render(9)')
    assert page.evaluate("lab.worker")
    before=page.evaluate("JSON.stringify(lab.w)")
    page.evaluate("()=>lab.cmd('graphics')")
    # Twenty-one base controls, including film colour, plus ten photographic options.
    assert page.locator('[data-graphics]').count()==31
    tone=page.locator('[data-graphics="filmTone"]')
    assert not tone.is_checked()
    tone.check()
    assert page.evaluate("lab.u.graphics.filmTone && JSON.parse(localStorage.getItem('lrfs40.graphics')).filmTone")
    for width in [320,800]:
        page.set_viewport_size(dict(width=width,height=500))
        assert page.locator('.modal').evaluate('m=>m.scrollWidth<=m.clientWidth+1')
    for level in ['low','medium','high','ultra','photoreal','ultra','photoreal','vr','low','high']:
        page.locator(f'[data-key="gPreset:{level}"]').click()
        page.evaluate('()=>lab.adapt()')
        assert page.evaluate('lab.u.graphics.preset')==level
        assert tone.is_checked()
        assert page.evaluate('JSON.stringify(lab.w)')==before
        dust=page.locator('[data-graphics="weathering"]')
        if level=='vr':
            assert dust.count()==0
        else:
            assert dust.is_enabled()==dust.is_checked()==(level=='photoreal')
        if level=='photoreal':
            assert page.evaluate("JSON.parse(localStorage.getItem('lrfs40.graphics')).level")==level
            assert page.evaluate('lab.w.v===40')
            page.evaluate('()=>{for(let i=1;i<=31;i++)lab.benchmark(0,100*i)}')
            assert page.locator('#graphicsAlert').is_visible()
            assert page.evaluate("lab.u.graphics.level==='photoreal'&&lab.u.renderScale===lab.u.graphics.scale")
            page.locator('[data-graphics="photoFinish"]').uncheck()
            page.evaluate('()=>lab.adapt()')
            assert page.evaluate("lab.u.graphics.preset==='custom'&&!lab.u.graphics.photoFinish")
            assert dust.is_checked()
            assert page.evaluate("JSON.parse(localStorage.getItem('lrfs40.graphics')).weathering===true")
            dust.uncheck()
            assert page.evaluate("JSON.parse(localStorage.getItem('lrfs40.graphics')).weathering===false")
            assert page.evaluate('JSON.stringify(lab.w)')==before
    page.locator('[data-graphics="aa"]').select_option('2')
    page.locator('[data-graphics="adaptive"]').check()
    page.locator('[data-graphics="grain"]').check()
    page.locator('[data-graphics="dof"]').check()
    page.locator('[data-graphics="stats"]').check()
    page.locator('[data-graphics="scale"]').press('End')
    page.evaluate("()=>{lab.u.optics.photo=true;lab.adapt()}")
    assert page.evaluate("document.querySelector('#surface').width")==1600
    saved=page.evaluate("JSON.parse(localStorage.getItem('lrfs40.graphics'))")
    assert saved['preset']=='custom' and saved['scale']==200 and saved['dof'] and saved['grain']
    assert page.evaluate('JSON.stringify(lab.w)')==before
    page.reload()
    assert page.evaluate("lab.u.graphics")==saved
    assert saved['filmTone']
    page.evaluate("()=>lab.cmd('graphics')")
    tone.uncheck()
    assert not page.evaluate("lab.u.graphics.filmTone || JSON.parse(localStorage.getItem('lrfs40.graphics')).filmTone")
    # Compare actual render passes at fixed world ticks, including scores and soil.
    states=[]
    for quality in ['low','medium','high','ultra','photoreal']:
        page.reload()
        states.append(page.evaluate("""level=>{
          lab.render(9);lab.cmd('gPreset:'+level);lab.cmd('close');lab.cmd('m:drive');lab.cmd('collect')
          for(const n of [1,30,72,91,180,227]){lab.advance(n);lab.adapt()}
          return JSON.stringify(lab.w)
        }""",quality))
    assert len(set(states))==1
    # A cached high-quality program needs its array sampler again after
    # switching through the single-map path. An invalid draw can make
    # the whole ground disappear, even when the setting is saved intact.
    page.reload()
    page.wait_for_function("()=>performance.getEntriesByName('soil tiles ready').length")
    levels=page.evaluate("""async ()=>{
      const {u}=lab,gl=document.querySelector('#surface').getContext('webgl2')
      lab.render(9);lab.cmd('close');lab.cmd('m:base')
      Object.assign(u,{focus:[7,-39,2],dist:4,alt:1.23,az:.54,snap:true})
      const samples=[]
      for(const level of ['high','low','high']){
        lab.quality(level,{})
        await lab.prepareView()
        lab.adapt(40);lab.adapt(40)
        const pixels=new Uint8Array(128*128*4)
        gl.readPixels((gl.drawingBufferWidth-128)/2,(gl.drawingBufferHeight-128)/2,
          128,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError()!==gl.NO_ERROR)throw Error('invalid ground draw at '+level)
        let lit=0
        for(let i=1;i<pixels.length;i+=4)if(pixels[i]>10)lit++
        samples.push(lit)
      }
      return samples
    }""")
    assert min(levels[0],levels[2])>128*128*.5, levels
    page.reload()
    async_save=page.evaluate("""async ()=>{
      lab.render(9);lab.cmd('m:drive');lab.cmd('collect')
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
    previews=page.evaluate("""async ()=>{
    lab.w.realism.structure=true
    lab.cmd('m:build');lab.render(9)
    lab.benchmark(.2)
    const gl=document.querySelector('#surface').getContext('webgl2')
    const busy=!!gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
    lab.cmd('shapes')
    const imgs=[...document.querySelectorAll('#shapeList img')]
    for(let i=0;i<300&&imgs.some(img=>!img.src);i++)await new Promise(requestAnimationFrame)
    await Promise.all(imgs.map(img=>img.decode()))
    lab.adapt()
    return [busy,imgs.length,new Set(imgs.map(img=>img.src)).size,gl.getError()]
}""")
    assert previews==[False,8,8,0], previews
    page.close()
    # First launch and re-test in the actual animation loop.
    page=new_page()
    page.goto(url)
    page.locator('#home [data-key="graphics"]').click()
    page.locator('[data-key="gPreset:cinematic"]').click()
    page.reload()
    assert page.evaluate('lab.u.graphics.cinematic')
    page.locator('#home [data-key="graphics"]').click()
    page.locator('[data-key="gPreset:auto"]').click()
    page.reload()
    assert page.evaluate("lab.u.graphics.preset==='auto' && !lab.u.graphics.cinematic")
    page.locator('[data-key="liftoff"]').click()
    page.locator('[data-key="skip"]').click()
    page.wait_for_function("()=>JSON.parse(localStorage.getItem('lrfs40.graphics'))?.preset==='auto'&&!JSON.parse(localStorage.getItem('lrfs40.graphics')).measure")
    page.evaluate("()=>{lab.cmd('gPreset:low');lab.cmd('gPreset:auto')}")
    page.wait_for_function("()=>JSON.parse(localStorage.getItem('lrfs40.graphics')).preset==='auto'&&!JSON.parse(localStorage.getItem('lrfs40.graphics')).measure")
    page.close()
    page=new_page()
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
     HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.startsWith('webgl')?null:get.call(this,type,...args)
     }""")
    page.goto(url+'?manual')
    page.evaluate("""()=>{lab.launch(1);lab.render(9);lab.cmd('m:drive');lab.cmd('collect');lab.run(5);
      lab.cmd('m:drive');lab.adapt();lab.cmd('m:build');lab.adapt();lab.cmd('look:zenith');lab.adapt()}""")
    assert page.evaluate("lab.w.t===5 && lab.u.graphics.level==='low'")
    assert 'WebGL' in page.locator('#graphicsAlert').inner_text()
    browser.close()
assert not errors, errors[:3]
print('PASS graphic controls, remeasurement, v40 save equality across five qualities and Blob worker, no-WebGL map')
