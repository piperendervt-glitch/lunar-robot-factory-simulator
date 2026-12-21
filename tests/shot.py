import sys,json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);script=sys.argv[2] if len(sys.argv)>2 else ''
steps=json.loads(script) if script else []
if len(steps)==1 and steps[0].get('hands')=='luna47':
    from luna47hands import run
    out.mkdir(exist_ok=True,parents=True)
    flat=steps[0].get('flat',False)
    with sync_playwright() as sw:
        args=['--disable-webgl'] if flat else ['--enable-webgl','--ignore-gpu-blocklist']
        b=sw.chromium.launch(channel='chrome',args=args)
        try:
            for lang,width,height in [('ja-JP',1600,900),('en-US',390,844)]:
                if steps[0].get('lang',lang[:2])!=lang[:2]:continue
                page=b.new_page(offline=True,viewport={'width':width,'height':height},locale=lang)
                run(page,lambda name:page.screenshot(path=out/(name+'.png'),timeout=60000),lang[:2],flat)
                page.close()
        finally:
            b.close()
    sys.exit()
if len(steps)==1 and steps[0].get('hands') in ('haul44','pace44','starts44','icons45','ryugu46'):
    # Use the unmodified title screen, offline and without the lab or JS hooks.
    if steps[0]['hands']=='haul44':
        from haul44 import run
    elif steps[0]['hands']=='pace44':
        from pace44 import run
    elif steps[0]['hands']=='icons45':
        from icons45hands import run
    elif steps[0]['hands']=='ryugu46':
        from ryugu46hands import run
    else:
        from starts44 import run
    out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as sw:
        b=sw.chromium.launch(channel='chrome',args=['--enable-webgl','--ignore-gpu-blocklist'])
        try:
            if steps[0]['hands']=='icons45':
                for lang,width,height in [('ja-JP',1600,900),('en-US',390,844)]:
                    if steps[0].get('lang',lang[:2])!=lang[:2]:continue
                    page=b.new_page(offline=True,viewport={'width':width,'height':height},locale=lang)
                    run(page,lambda name:page.screenshot(path=out/(name+'.png'),timeout=60000),lang[:2],inspection=steps[0].get('inspection',False))
                    page.close()
            else:
                page=b.new_page(offline=True,viewport={'width':1600,'height':960},locale='ja-JP')
                options={'previous':True} if steps[0].get('previous') else {}
                run(page,lambda name:page.screenshot(path=out/(name+'.png'),timeout=60000),**options)
        finally:
            b.close()
    sys.exit()
with sync_playwright() as sw:
    iconMap=bool(steps and steps[0].get('iconMap'))
    iconQA=bool(steps and steps[0].get('iconQA'))
    args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']
    if iconQA:args.append('--enable-precise-memory-info')
    if iconMap:args=['--disable-webgl']
    b=sw.chromium.launch(channel='chrome' if iconQA or iconMap else os.getenv('PW_CHANNEL','chrome'),args=args)
    page=b.new_page(viewport={'width':1600,'height':900} if iconQA else {'width':1280,'height':720})
    errs=[]
    page.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)[:600]))
    page.on('console',lambda m:errs.append(m.type+' '+m.text[:600]) if m.type in('error','warning') else None)
    page.goto(Path(os.getenv('QA_HTML','play/qa.html')).resolve().as_uri()+'?manual')
    page.wait_for_timeout(1500)
    print(page.evaluate("()=>{const c=document.createElement('canvas').getContext('webgl2');const e=c&&c.getExtension('WEBGL_debug_renderer_info');return e?c.getParameter(e.UNMASKED_RENDERER_WEBGL):'no webgl2'}"))
    if iconMap:
        from icons45qa import map_only
        out.mkdir(exist_ok=True,parents=True)
        map_only(page,out,errs)
    if iconQA:
        from icons45qa import run
        out.mkdir(exist_ok=True,parents=True)
        run(page,out,errs)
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

