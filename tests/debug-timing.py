"""Compare the walkthrough, both pointers and an open keyboard at one quality."""
import ast
import json
from pathlib import Path


# Read just the two script literals. Importing vr63.py would launch its own
# browser and handle the command line belonging to debug66.py.
def _scripts():
    source = Path(__file__).with_name('vr63.py').read_text(encoding='utf-8')
    return {target.id: ast.literal_eval(node.value)
            for node in ast.parse(source).body if isinstance(node, ast.Assign)
            for target in node.targets if isinstance(target, ast.Name)
            and target.id in ('STEP', 'TIMING')}


def timing(page, secs):
    scripts, results = _scripts(), {}
    debug = page.url.partition('#')[0] + '#debug'
    keys = '()=>Object.keys(lab.u.helmet.debug.qa().keys).length'
    for mode in ('demo', 'lasers', 'keyboard'):
        if mode == 'demo':
            page.locator('.vrState.on').wait_for()
            for key in ('more', 'smooth', 'more'):
                page.locator(f'[data-key="vrDemo:{key}"]').click()
            enter = '[data-key="vrDemo:enter"]'
        else:
            # Start at the same time of day, with the same moving equipment,
            # on both passes. Discard the uncommitted request on navigation.
            if page.url != debug:
                page.goto(debug)
            page.reload()
            page.locator('[data-debug=start]').click()
            enter = '[data-debug=vr]'
        page.locator(enter).wait_for()
        page.wait_for_timeout(9000)  # Same monitor warm-up as vr63.py.
        page.evaluate('()=>{fakeHeadset.manual=true}')
        page.locator(enter).click()
        page.wait_for_function("()=>!!fakeHeadset.step&&!document.querySelector('#loading:not([hidden])')")
        page.evaluate('()=>{fakeHeadset.hands()}')
        page.evaluate(scripts['STEP'], 4)
        if mode == 'keyboard':
            page.evaluate('()=>{fakeHeadset.session.inputSources[1].gamepad.buttons[0].pressed=true}')
            page.evaluate(scripts['STEP'], 1)
            page.evaluate('()=>{fakeHeadset.session.inputSources[1].gamepad.buttons[0].pressed=false}')
            page.evaluate(scripts['STEP'], 3)
        if mode != 'demo':
            assert bool(page.evaluate(keys)) == (mode == 'keyboard'), mode
            # Count only the added pick + overlay work. Keep the frame
            # measurement and the headset beat from vr63.py unchanged.
            page.evaluate("""()=>{
              const debug=lab.u.helmet.debug,draw=debug.draw
              window.overlays=[]
              debug.draw=(...args)=>{
               const t=performance.now()
               draw(...args)
               overlays.push(performance.now()-t)
              }
            }""")
        page.evaluate('()=>{fakeHeadset.manual=false;fakeHeadset.step()}')
        results[mode] = []
        for run in range(2):
            sample = page.evaluate(scripts['TIMING'], secs)
            if mode != 'demo':
                sample['overlayMsPerFrame'] = page.evaluate("""()=>{
                  const values=overlays.splice(0)
                  return +(2*values.reduce((a,b)=>a+b,0)/values.length).toFixed(3)
                }""")
            results[mode].append(sample)
            print(mode, run + 1, json.dumps(sample), flush=True)
        if mode != 'demo':
            assert bool(page.evaluate(keys)) == (mode == 'keyboard'), mode
        page.evaluate('()=>fakeHeadset.session.end()')
    return results
