"""Rendering and input checks, independent of the hands-only expedition.
Use a recorded expedition from tests/ryugu-campaign.mjs and the QA build.
"""
import json
import math
import os
import subprocess
import sys
from pathlib import Path
from statistics import median
from playwright.sync_api import sync_playwright

out = Path(os.getenv("RYUGU_LOG", "logs/ryugu40"))
qa = Path(os.getenv("QA_HTML", "play/qa.html")).resolve().as_uri()
channel = os.getenv("PW_CHANNEL", "chrome")

if "--shots" in sys.argv:
    steps = [
        {
            "world": "landed",
            "js": "()=>{if(document.documentElement.lang!=='ja')lab.cmd('lang');lab.cmd('ryView:ryuguMap');lab.render(9);lab.cmd('ryView:ryugu');lab.render(9);return lab.u.exposure}",
            "shot": "view-night"
        },
        {
            "js": "()=>{lab.cmd('ryView:ryuguMap');lab.adapt(12)}",
            "shot": "view-map"
        },
        {
            "js": "()=>{lab.cmd('ryView:ryuguBody');lab.adapt(12)}",
            "shot": "view-globe"
        },
        {
            "drag": [401, 395, 144, 450],
            "js": "()=>{lab.adapt(1)}",
            "shot": "view-rotate"
        },
        {
            "js": "()=>{lab.cmd('ryView:ryuguSky');lab.adapt(12)}",
            "shot": "view-sky"
        },
        {
            "world": "heat",
            "js": "()=>{lab.cmd('ryView:ryugu');lab.adapt(12)}",
            "shot": "view-oven"
        },
        {
            "viewport": [390, 844],
            "js": "()=>{lab.cmd('ryView:ryuguMap');lab.adapt(12)}",
            "shot": "view-small"
        },
        {
            "viewport": [1280, 720],
            "world": "fixed",
            "js": "()=>{lab.cmd('ryView:ryugu');lab.adapt(12)}"
        },
        {
            "click": '#ryWork [data-key="ryAdd:mine"]',
            "js": "()=>lab.adapt(.2)"
        },
        {
            "click": '#ryWork [data-key="rySend"]',
            "js": "()=>{lab.advance(1000*30);lab.adapt(12);const s=lab.u.ryugu.mission.surface;return [s.phase,s.progress,s.raw]}",
            "shot": "view-cut"
        },
        {
            "js": "()=>{lab.advance(100*30);lab.adapt(12);const s=lab.u.ryugu.mission.surface;return [s.phase,s.progress,s.raw]}",
            "shot": "view-load"
        }
    ]
    subprocess.run([sys.executable, 'tests/shot.py', str(out), json.dumps(steps)], check=True,
                   env=dict(os.environ, PW_CHANNEL=channel, PYTHONIOENCODING='utf-8'))
    sys.exit()


def paint():
    page.evaluate("lab.adapt(.1)")


def key(name):
    page.locator(f'#game [data-key="{name}"]:visible').first.click(timeout=4000)
    paint()


def bench():
    data = page.evaluate("""async () => {
      const gl=document.querySelector('#surface').getContext('webgl2')
      const gpu=gl.getExtension('WEBGL_debug_renderer_info')
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const rows=[]
      lab.u.graphics.cap=0
      let last=await raf(),before,info,start
      for(let i=-24;i<=120;i++){
        const time=await raf(),now=performance.now()
        if(!i)start=lab.w.t
        if(i>0)rows.push({submit:info.draw,interval:now-before})
        info=lab.benchmark((time-last)/1000,time)
        if(info.skip)throw Error('Skipped frame')
        before=now
        last=time
      }
      while(lab.busy)await raf()
      return {view:lab.u.observe,rows,quality:lab.u.graphics.level,
        size:[gl.drawingBufferWidth,gl.drawingBufferHeight],calls:info.calls,
        triangles:info.triangles,simSeconds:lab.w.t-start,
        gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL)}
    }""")
    data['browser'] = channel + ' ' + browser.version
    for metric in ['interval', 'submit']:
        a = [p[metric] for p in data['rows']]
        assert len(a) == 120 and all(math.isfinite(x) and x >= 0 for x in a)
        data[metric] = dict(median=median(a), p95=sorted(a)[113])
    print({k: v for k, v in data.items() if k != 'rows'}, flush=True)
    return data


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=channel, args=[
        "--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, offline=True, locale="ja-JP",
                            has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(qa + "?manual")
    page.wait_for_function("()=>!!window.lab", timeout=90000)
    state = json.loads((out / "landed.json").read_bytes())
    page.evaluate("""state => {
      lab.cmd('gPreset:high')
      lab.cmd('close')
      const w=lab.w
      for(const k of Object.keys(w))delete w[k]
      Object.assign(w,state)
      lab.cmd('m:base')
      lab.render(9)
      lab.cmd('ryView:ryugu')
      lab.adapt(12)
      lab.cmd('speed:1')
    }""", state)
    assert not errors, errors
    timings = []
    for name in ["ryugu", "ryuguBody", "ryuguMap"]:
        key("ryView:" + name)
        assert page.evaluate("lab.u.observe") == name
        timings.append(bench())
        assert not errors, errors
    (out / 'views.json').write_text(json.dumps(timings, indent=2), encoding='utf-8')

    # Chart centre at longitude zero. A double click refocuses the chart,
    # a single click opens the draft menu without dispatching an action.
    x = (1280 - page.locator('#ryWork').bounding_box()['width']) / 2
    page.mouse.dblclick(x, 360)
    paint()
    page.mouse.click(x+92, 341)
    page.wait_for_timeout(280)
    paint()
    assert page.locator('#ryTarget').is_visible()
    assert not page.locator('#ryWork li').count()
    page.keyboard.press("Escape")
    paint()
    assert not page.locator('#ryTarget').is_visible()
    page.mouse.click(x-30, 378, button='right')
    page.keyboard.down("Shift")
    page.mouse.click(x+100, 394, button='right')
    page.keyboard.up("Shift")
    paint()
    assert page.locator('#ryWork li').count() == 2
    assert "#691" in page.locator('#ryWork li').nth(1).inner_text()
    page.mouse.move(x, 366)
    page.mouse.down()
    page.mouse.move(x-115, 330, steps=8)
    page.mouse.up()
    paint()
    assert page.locator('#ryWork li').count() == 2
    page.keyboard.press("KeyM")
    paint()
    assert page.evaluate("lab.u.observe") == "ryugu"
    az = page.evaluate("lab.u.az")
    page.mouse.move(x, 344)
    page.mouse.down(button='middle')
    page.mouse.move(x+70, 335, steps=5)
    page.mouse.up(button='middle')
    paint()
    assert page.evaluate("lab.u.az") != az
    az = page.evaluate("lab.u.az")
    page.keyboard.press("ArrowLeft")
    paint()
    assert page.evaluate("lab.u.az") != az
    # Browser-level touches, with one pointer held still to emulate a
    # context click. This must add exactly one draft entry.
    devtools = page.context.new_cdp_session(page)

    def touch(event, *points):
        devtools.send("Input.dispatchTouchEvent", {
            "type": "touch" + event,
            "touchPoints": [dict(id=i+1, x=a, y=b, radiusX=3, radiusY=3)
                            for i, (a, b) in enumerate(points)]})

    az = page.evaluate("lab.u.az")
    touch('Start', (240, 300))
    touch('Move', (310, 335))
    touch('End')
    paint()
    assert page.evaluate("lab.u.az") == az
    touch('Start', (300, 300), (480, 300))
    touch('Move', (280, 275), (460, 370))
    touch('End')
    paint()
    assert page.evaluate("lab.u.az") != az
    key("ryView:ryuguMap")
    page.mouse.move(310, 335)
    page.mouse.wheel(0, -320)
    page.wait_for_timeout(80)
    paint()
    touch('Start', (330, 300))
    page.wait_for_timeout(620)
    touch('End')
    paint()
    assert page.locator('#ryWork li').count() == 3
    page.keyboard.press("Escape")
    paint()
    assert not page.locator('#ryWork').is_visible()
    assert not errors, errors
    browser.close()
    print("PASS chart focus, menu, right click, Shift, drag, M, middle button, touch, Esc")
