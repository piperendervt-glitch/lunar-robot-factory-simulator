"""Real animation loop, offline Chrome. Run after node build.mjs --qa."""
from pathlib import Path
from playwright.sync_api import sync_playwright

url = Path('play/qa.html').resolve().as_uri()
errors = []

# Start before dispatch. Keep sampling past dismissal so that a synchronous
# first draw, even one immediately after hiding the message, counts too.
measure = """async selector=>{
 const raf=()=>new Promise(requestAnimationFrame)
 const message=()=>{
   const label=document.querySelector('#gPreparing')
   return label?.getClientRects().length?label.innerText:''
 }
 const button=document.querySelector(selector)
 await raf()
 const canvas=document.querySelector('#surface'),width=canvas.width
 let start=performance.now(),prev=start,worst=0,done,frames=0
 button.click()
 let shown=''
 do{
   await raf()
   const now=performance.now()
   worst=Math.max(worst,now-prev)
   prev=now
   const text=message()
   if(text){
     if(canvas.width!==width)throw Error('Changed resolution before the new frame was ready')
     shown=text
     frames=0
   }else if(++frames===1)done=now-start
   if(now-start>120000)throw Error('Graphics never finished')
 }while(frames<10)
 return {shown,ms:Math.round(done),gap:Math.round(worst)}
}"""


def open_graphics(page):
    for key in ('menu', 'settings', 'graphics'):
        page.locator(f'[data-key="{key}"]:visible').first.click()


def check(page, preset, width):
    assert page.evaluate("""([preset,width])=>{
        const gl=document.querySelector('#surface').getContext('webgl2')
        return lab.modal==='graphics' && lab.u.graphics.preset===preset &&
            JSON.parse(localStorage.getItem('lrfs40.graphics')).preset===preset &&
            gl.drawingBufferWidth===width && !gl.getError() &&
            JSON.stringify(lab.w)===initial && localStorage.getItem('lrfs40.world')===save
    }""", [preset, width]), preset
    assert not page.locator('#gPreparing').is_visible()
    assert not errors, errors


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    for fallback in (False, True):
        page = browser.new_page(offline=True, locale='en-US' if fallback else 'ja-JP',
                                viewport=dict(width=1280, height=720))
        page.set_default_timeout(120000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda m: errors.append(m.text[:1000])
                if m.type == 'error' or 'INVALID_' in m.text else None)
        if fallback:
            page.add_init_script("""const proto=WebGL2RenderingContext.prototype,get=proto.getExtension
                proto.getExtension=function(k){
                  return k==='KHR_parallel_shader_compile'?null:get.call(this,k)
                }""")
        page.goto(url)
        page.locator('#home [data-key="homePage:more"]').click()
        page.locator('#home [data-key="startBase:advanced"]').click()
        page.wait_for_function("()=>lab.w?.v===40 && JSON.parse(localStorage.getItem('lrfs40.graphics'))?.preset==='auto'")
        open_graphics(page)
        page.evaluate("""()=>{
            window.initial=JSON.stringify(lab.w)
            window.save=localStorage.getItem('lrfs40.world')
            if(!save)throw Error('Missing base save')
        }""")
        page.locator('#modal [data-key="gPreset:ultra"]').click()
        page.wait_for_function("()=>document.querySelector('#surface').width===1728")
        check(page, 'ultra', 1728)
        for preset in (['photoreal'] if fallback else ['photoreal', 'ultra', 'photoreal', 'custom']):
            selector = '[data-graphics="photoFinish"]' if preset == 'custom' else f'[data-key="gPreset:{preset}"]'
            result = page.evaluate(measure, '#modal '+selector)
            print('sync' if fallback else 'parallel', preset, result['ms'], 'ms, max gap', result['gap'], 'ms', flush=True)
            if fallback:
                assert 'Preparing the photoreal view' in result['shown'], result
            else:
                assert ('基地の表示' if preset == 'ultra' else '写実の表示')+'を準備しています' in result['shown'], result
                assert result['gap'] < 2000, result
            check(page, preset, 1728 if preset == 'ultra' else 1280)
        if not fallback:
            assert page.evaluate("!lab.u.graphics.photoFinish")
            # Hold a fresh shader's completion signal, even on a warm driver.
            # Exercise real menu interactions while the request is outstanding.
            page.evaluate("""()=>{
                const gl=document.querySelector('#surface').getContext('webgl2')
                const ext=gl.getExtension('KHR_parallel_shader_compile')
                const get=gl.getProgramParameter
                gl.getProgramParameter=function(program,key){
                  if(key===ext.COMPLETION_STATUS_KHR){window.polling=true;return false}
                  return get.call(this,program,key)
                }
                window.release=()=>{gl.getProgramParameter=get}
            }""")
            page.locator('[data-graphics="specularAA"]').uncheck()
            page.wait_for_function("()=>window.polling", timeout=15000)
            assert page.locator('#gPreparing').is_visible()
            page.locator('#modal [data-key="close"]').click()
            # The loading screen takes over from the window, and leads back to it.
            page.locator('#loading.over button').click()
            assert page.locator('#gPreparing').is_visible()
            page.locator('#modal [data-key="gPreset:ultra"]').click()
            page.evaluate('release()')
            page.locator('#gPreparing').wait_for(state='hidden')
            page.evaluate('async()=>{for(let i=0;i<30;i++)await new Promise(requestAnimationFrame)}')
            check(page, 'ultra', 1728)
        page.close()
    browser.close()
    assert not errors, errors
print('PASS photoreal switches, cancellation, synchronous fallback and v40 save equality')
