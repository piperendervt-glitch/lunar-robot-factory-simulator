import sys,json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);script=sys.argv[2] if len(sys.argv)>2 else ''
steps=json.loads(script) if script else []
if len(steps)==1 and steps[0].get('hands') in ('haul44','pace44','starts44'):
    # Use the unmodified title screen, offline and without the lab or JS hooks.
    if steps[0]['hands']=='haul44':
        from haul44 import run
    elif steps[0]['hands']=='pace44':
        from pace44 import run
    else:
        from starts44 import run
    out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as sw:
        b=sw.chromium.launch(channel='chrome',args=['--enable-webgl','--ignore-gpu-blocklist'])
        page=b.new_page(offline=True,viewport={'width':1600,'height':960},locale='ja-JP')
        try:
            options={'previous':True} if steps[0].get('previous') else {}
            run(page,lambda name:page.screenshot(path=out/(name+'.png'),timeout=60000),**options)
        finally:
            b.close()
    sys.exit()
with sync_playwright() as sw:
    b=sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    page=b.new_page(viewport={'width':1280,'height':720})
    errs=[]
    page.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)[:600]))
    page.on('console',lambda m:errs.append(m.type+' '+m.text[:600]) if m.type in('error','warning') else None)
    page.goto(Path(os.getenv('QA_HTML','play/qa.html')).resolve().as_uri()+'?manual')
    page.wait_for_timeout(1500)
    print(page.evaluate("()=>{const c=document.createElement('canvas').getContext('webgl2');const e=c&&c.getExtension('WEBGL_debug_renderer_info');return e?c.getParameter(e.UNMASKED_RENDERER_WEBGL):'no webgl2'}"))
    for i,step in enumerate(steps):
        if step.get('viewport'):
            width, height = step['viewport']
            page.set_viewport_size({'width': width, 'height': height})
        if step.get('world'):
            # Load a state recorded by node tests/economy.mjs --shots.
            state=json.loads((out/(step['world']+'.json')).read_text(encoding='utf8'))
            page.evaluate("""w=>{lab.cmd('close'); const current=lab.w
                for(const k of Object.keys(current))delete current[k]
                Object.assign(current,w); lab.cmd('m:base'); lab.render(9)}""",state)
        if step.get('click'):
            page.locator(step['click']).first.click(timeout=7500)
        if step.get('drag'):
            x,y,u,v=step['drag']
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(u,v,steps=6)
            page.mouse.up()
        if step.get('js'):
            r=page.evaluate(step['js'])
            if r is not None:print('js',i,json.dumps(r,ensure_ascii=False)[:1500],flush=True)
        if step.get('wait'):page.wait_for_timeout(step['wait'])
        if step.get('shot'):page.screenshot(path=str(out/(step['shot']+'.png')))
    print('\n'.join(errs[:12]) or 'no console errors')
    b.close()
    if any(e.startswith('PAGEERROR') for e in errs):raise AssertionError(errs)

