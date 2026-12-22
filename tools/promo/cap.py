# Promo capture: drives the English game with real mouse and keyboard input
# and saves the frames Chrome paints, with their timestamps.
# usage: python tools/promo/cap.py <outdir> <profile-or-> step step ...   (see takes.sh)
# Build the game first (node build.mjs). Sound is muted while filming; voice and music are added in build.py.
import sys, pathlib, os, re, asyncio, base64, json, time
from playwright.async_api import async_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
prof = sys.argv[2]
steps = sys.argv[3:]
W, H, DSF = 1600, 900, 1.2
CURSOR = """(()=>{const make=()=>{if(document.getElementById('__cur'))return;const c=document.createElement('div');c.id='__cur';
c.style.cssText='position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-200px,-200px)';
c.innerHTML='<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 1 L2 17 L6.5 13 L9.5 20 L12 19 L9 12 L15 12 Z" fill="#fff" stroke="#111" stroke-width="1.3"/></svg>';
const r=document.createElement('div');r.id='__ring';r.style.cssText='position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid #ffc94a;border-radius:50%;z-index:2147483646;pointer-events:none;opacity:0;transition:opacity .35s,transform .35s';
document.documentElement.append(r,c);
addEventListener('mousemove',e=>{c.style.transform='translate('+e.clientX+'px,'+e.clientY+'px)'},true);
addEventListener('mousedown',e=>{r.style.transition='none';r.style.opacity=1;r.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) scale(.5)';requestAnimationFrame(()=>{r.style.transition='opacity .45s,transform .45s';r.style.opacity=0;r.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) scale(1.4)'})},true)};
if(document.documentElement)make();addEventListener('DOMContentLoaded',make)})()"""
async def main():
    async with async_playwright() as pw:
        args = ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--force-device-scale-factor=1.2', '--window-size=1616,995', '--hide-scrollbars']
        if prof != '-':
            b = await pw.chromium.launch_persistent_context(prof, channel='chrome', headless=True, no_viewport=True, args=args)
            p = b.pages[0] if b.pages else await b.new_page(); ctx = b
        else:
            br = await pw.chromium.launch(channel='chrome', headless=True, args=args)
            ctx = await br.new_context(no_viewport=True)
            p = await ctx.new_page()
        errs = []
        p.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        p.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await p.add_init_script(CURSOR)
        cdp = await ctx.new_cdp_session(p)
        frames = []; rec = {'on': False}; marks = []
        def on_frame(ev):
            async def ack():
                try: await cdp.send('Page.screencastFrameAck', {'sessionId': ev['sessionId']})
                except Exception: pass
            asyncio.ensure_future(ack())
            if not rec['on']: return
            i = len(frames)
            (out / f'f{i:06d}.jpg').write_bytes(base64.b64decode(ev['data']))
            frames.append(ev['metadata']['timestamp'])
        cdp.on('Page.screencastFrame', on_frame)
        game = os.environ.get('CAP_HTML')   # another build of the game, to compare
        await p.goto(pathlib.Path(game).resolve().as_uri() if game else (pathlib.Path(__file__).resolve().parents[2] / 'play/LunarRobotFactorySimulator.html').as_uri())
        await p.wait_for_timeout(4000)
        caps = []
        async def watch():
            last = None
            while True:
                try:
                    t = await p.evaluate("()=>{const e=document.querySelector('#transmission'),f=document.querySelector('#subtitles');return (e&&!e.hidden?e.textContent.trim():'')||(f?f.textContent.trim():'')}")
                except Exception: return
                if t != last: caps.append((time.time(), t)); last = t
                await asyncio.sleep(.12)
        watcher = asyncio.ensure_future(watch())
        await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 93, 'maxWidth': 1920, 'maxHeight': 1080, 'everyNthFrame': 1})
        for s in steps:
            cmd, _, a = s.partition(':')
            if cmd == 'rec':
                async def seed():
                    r = await cdp.send('Page.captureScreenshot', {'format': 'jpeg', 'quality': 93})
                    i = len(frames); (out / f'f{i:06d}.jpg').write_bytes(base64.b64decode(r['data'])); frames.append(time.time())
                if a == 'on': await seed(); rec['on'] = True
                else: rec['on'] = False; await seed()
                marks.append((a, len(frames), time.time()))
            elif cmd == 'mark': marks.append((a, len(frames), time.time()))
            elif cmd == 'cursor':
                await p.evaluate("v=>{for(const id of ['__cur','__ring']){const e=document.getElementById(id);if(e)e.style.display=v?'':'none'}}", a == 'on')
            elif cmd == 'subs':
                await p.evaluate("v=>{let e=document.getElementById('__subs');if(!e){e=document.createElement('style');e.id='__subs';document.head.append(e)}e.textContent=v?'':'#transmission,#subtitles{opacity:0!important}'}", a == 'on')
            elif cmd == 'wait': await p.wait_for_timeout(int(a))
            elif cmd in ('click', 'rclick'):
                x, y = map(float, a.split(','))
                await p.mouse.move(x, y, steps=18); await p.wait_for_timeout(180)
                await p.mouse.click(x, y, button='right' if cmd == 'rclick' else 'left')
            elif cmd == 'move':
                x, y = map(float, a.split(',')); await p.mouse.move(x, y, steps=24)
            elif cmd in ('btn', 'sum', 'txt', 'xbtn'):
                sel = {'btn': 'button:visible', 'sum': 'summary:visible'}.get(cmd)
                try:
                    loc = p.get_by_role('button', name=a, exact=True).first if cmd == 'xbtn' else p.locator(sel, has_text=a).first if sel else p.get_by_text(a, exact=False).first
                    await loc.scroll_into_view_if_needed(timeout=15000); await p.wait_for_timeout(250)
                    box = await loc.bounding_box(timeout=15000)
                    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                    await p.mouse.move(x, y, steps=18); await p.wait_for_timeout(180)
                    await p.mouse.click(x, y)
                except Exception as e: print('NO', cmd, a, str(e)[:80], flush=True)
            elif cmd == 'dkey':   # a button by its data-key, pressed with the mouse
                try:
                    loc = p.locator('[data-key="' + a + '"]:visible').first
                    await loc.scroll_into_view_if_needed(timeout=15000); await p.wait_for_timeout(250)
                    box = await loc.bounding_box(timeout=15000)
                    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                    await p.mouse.move(x, y, steps=18); await p.wait_for_timeout(180)
                    await p.mouse.click(x, y)
                except Exception as e: print('NO', cmd, a, str(e)[:80], flush=True)
            elif cmd == 'pick':   # pick:<css>=<value>: choose an option (headless Chrome paints no drop-down list)
                sel, _, v = a.rpartition('=')
                try:
                    loc = p.locator(sel).first
                    await loc.scroll_into_view_if_needed(timeout=15000); box = await loc.bounding_box(timeout=15000)
                    await p.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, steps=18); await p.wait_for_timeout(250)
                    await loc.select_option(v)
                except Exception as e: print('NO', cmd, a, str(e)[:80], flush=True)
            elif cmd == 'fill':   # fill:<css>=<text>: click a field and type over what is in it
                sel, _, v = a.rpartition('=')
                try:
                    loc = p.locator(sel).first
                    await loc.scroll_into_view_if_needed(timeout=15000); box = await loc.bounding_box(timeout=15000)
                    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                    await p.mouse.move(x, y, steps=18); await p.mouse.click(x, y, click_count=3); await p.keyboard.type(v, delay=150)
                except Exception as e: print('NO', cmd, a, str(e)[:80], flush=True)
            elif cmd == 'into':   # into:<css>: scroll so that the element is at the top of its panel
                try: await p.locator(a).first.evaluate("e=>e.scrollIntoView({block:'start',behavior:'smooth'})")
                except Exception as e: print('NO', cmd, a, str(e)[:80], flush=True)
            elif cmd == 'load':   # load:<save.json>: put a saved world in the page's storage, as a player's own save would be, and reload
                world = json.loads(pathlib.Path(a).read_text(encoding='utf-8'))
                world = world.get('w', world)
                # A large base can fill the storage of a profile that still holds saves of older versions: drop those and try again.
                gone = await p.evaluate("""w=>{const k='lrfs'+w.v+'.world',s=JSON.stringify(w),gone=[]
                  try{localStorage.setItem(k,s)}catch(e){
                    for(const o of Object.keys(localStorage))if(/^lrfs\\d+\\.world$/.test(o)&&o!==k){localStorage.removeItem(o);gone.push(o)}
                    localStorage.setItem(k,s)}
                  return gone}""", world)
                if gone: print('REMOVED OLD SAVES', gone, flush=True)
                await p.reload(); await p.wait_for_timeout(4000)
            elif cmd == 'until':   # until:<ms>,<js expression>: wait until the expression is true
                ms, _, js = a.partition(',')
                try: await p.wait_for_function(js, timeout=int(ms), polling=250)
                except Exception: print('NOT REACHED', js[:60], flush=True)
            elif cmd == 'eval':
                try: print('EVAL:', str(await p.evaluate(a))[:int(os.environ.get('CAP_N', 1800))], flush=True)
                except Exception as e: print('NO', cmd, str(e)[:120], flush=True)
            elif cmd == 'key': await p.keyboard.press(a)
            elif cmd == 'type': await p.keyboard.type(a, delay=150)
            elif cmd == 'dbl':
                x, y = map(float, a.split(',')); await p.mouse.move(x, y, steps=18); await p.wait_for_timeout(150); await p.mouse.dblclick(x, y)
            elif cmd == 'waitbtn':
                txt, _, ms = a.rpartition(',')
                try: await p.locator('button:visible', has_text=txt).first.wait_for(timeout=int(ms))
                except Exception: print('NOT SEEN', txt, flush=True)
            elif cmd == 'hold':
                k, ms = a.split(','); await p.keyboard.down(k); await p.wait_for_timeout(int(ms)); await p.keyboard.up(k)
            elif cmd in ('drag', 'mdrag', 'adrag'):
                x1, y1, x2, y2, ms = (list(map(float, a.split(','))) + [900])[:5]
                await p.mouse.move(x1, y1, steps=12)
                if cmd == 'adrag': await p.keyboard.down('Alt')
                await p.mouse.down(button='middle' if cmd == 'mdrag' else 'left')
                n = max(8, int(ms / 16))
                for i in range(1, n + 1):
                    t = i / n; t = t * t * (3 - 2 * t)
                    await p.mouse.move(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t); await p.wait_for_timeout(14)
                await p.mouse.up(button='middle' if cmd == 'mdrag' else 'left')
                if cmd == 'adrag': await p.keyboard.up('Alt')
            elif cmd == 'wheel':
                x, y, d, n = (list(map(float, a.split(','))) + [1])[:4]
                await p.mouse.move(x, y, steps=10)
                for _ in range(int(n)): await p.mouse.wheel(0, d); await p.wait_for_timeout(60)
            elif cmd == 'shot': await p.screenshot(path=str(out / (a + '.png')))
            elif cmd == 'texts':
                print('BUTTONS:', ' | '.join(t.strip().replace('\n', ' ')[:44] for t in await p.locator('button:visible').all_inner_texts() if t.strip())[:int(os.environ.get('CAP_N', 1800))], flush=True)
            elif cmd == 'page':
                print('PAGE:', ' '.join((await p.evaluate("()=>document.body.innerText")).split())[:int(a or 1500)], flush=True)
        await cdp.send('Page.stopScreencast')
        watcher.cancel()
        (out / 'frames.json').write_text(json.dumps({'t': frames, 'marks': marks, 'caps': caps}))
        if frames: print('FRAMES', len(frames), 'seconds %.1f' % (frames[-1] - frames[0]), 'fps %.1f' % (len(frames) / max(.01, frames[-1] - frames[0])), flush=True)
        print('ERRORS', len(errs), errs[:3], flush=True)
        await ctx.close()
asyncio.run(main())
