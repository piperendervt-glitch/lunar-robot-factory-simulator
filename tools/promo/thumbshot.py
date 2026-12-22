# Stills for the video thumbnail: the developed base with every screen element hidden.
# usage: python tools/promo/thumbshot.py <game html> <profile dir> <out dir> [resume] <camera steps and stills...>
# Only the look of the page is changed (elements are hidden); the world itself is untouched.
import asyncio, sys, pathlib
from playwright.async_api import async_playwright
sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # button labels hold characters the Windows console code page lacks
GAME, PROF, OUT = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2], pathlib.Path(sys.argv[3]); OUT.mkdir(parents=True, exist_ok=True)
HIDE = """()=>{const cs=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height),c=cs[0],keep=new Set();
for(let e=c;e;e=e.parentElement)keep.add(e);let n=0;
for(const e of document.querySelectorAll('body *'))if(!keep.has(e)){e.style.setProperty('visibility','hidden','important');n++}
return [cs.length,c.width,c.height,n]}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch_persistent_context(PROF, channel='chrome', headless=True, no_viewport=True,
            args=['--mute-audio', '--force-device-scale-factor=1', '--window-size=2576,1535', '--hide-scrollbars'])   # a 2560x1440 view
        p = b.pages[0] if b.pages else await b.new_page()
        p.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await p.goto(GAME.as_uri()); await p.wait_for_timeout(5000)
        async def press(text):
            try:
                loc = p.locator('button:visible', has_text=text).first; await loc.scroll_into_view_if_needed(timeout=6000); await loc.click(timeout=6000); return True
            except Exception as e: print('no button', text); return False
        print('buttons:', ' | '.join(t.strip()[:30] for t in await p.locator('button:visible').all_inner_texts())[:300])
        ops = sys.argv[4:]
        if ops and ops[0] == 'resume':     # the profile's own save (for example the yard of four workshops left by take s9)
            ops = ops[1:]; await p.locator('[data-key="resume"]:visible').first.click()
        else:
            if not await press('Ready for Ryugu'): await press('送り出しの準備が整った基地から')
            await p.wait_for_timeout(2000)
            if not await press('Start here'): await press('ここから始める')
        await p.wait_for_timeout(22000)
        print('hidden', await p.evaluate(HIDE), 'view', await p.evaluate('[innerWidth,innerHeight,devicePixelRatio]'))
        vw, vh = await p.evaluate('[innerWidth,innerHeight]'); cx, cy = vw / 2, vh / 2
        n = 0
        for op in ops:                   # z<wheel>x<times>   r<dx>,<dy> (middle-drag: turn and tilt)   p<dx>,<dy> (left-drag: move)   s:<name> (save a still)
            if op[0] == 's':
                await p.wait_for_timeout(1200); await p.evaluate(HIDE); await p.screenshot(path=str(OUT / f'{n:02d}-{op[2:]}.png')); n += 1
            elif op[0] == 'z':
                d, _, k = op[1:].partition('x'); await p.mouse.move(cx, cy - 20)
                for _ in range(int(k or 1)): await p.mouse.wheel(0, float(d)); await p.wait_for_timeout(80)
            else:
                dx, dy = map(float, op[1:].split(',')); button = 'middle' if op[0] == 'r' else 'left'
                await p.mouse.move(cx, cy); await p.mouse.down(button=button)
                for i in range(1, 31): await p.mouse.move(cx + dx * i / 30, cy + dy * i / 30); await p.wait_for_timeout(12)
                await p.mouse.up(button=button)
        await b.close()
asyncio.run(main())
