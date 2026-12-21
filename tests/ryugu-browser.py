"""Offline Chrome UI and rendering checks. Generate fixtures with
node tests/ryugu-campaign.mjs intro, then run node build.mjs --qa.
"""
import json
import math
import os
import subprocess
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright

directory = Path("logs/ryugu40")
qa = Path(os.getenv("QA_HTML", "play/qa.html")).resolve().as_uri()
channel = os.getenv("PW_CHANNEL", "chrome")


def load(name):
    state = json.loads((directory / (name + ".json")).read_bytes())
    if state["v"] in (35, 36, 37, 38, 39):
        upgrade = """import {readFileSync} from 'node:fs'
import {restorePower} from './src/sim.mjs'
console.log(JSON.stringify(restorePower(JSON.parse(readFileSync(0,'utf8')))))"""
        state = json.loads(subprocess.run(
            ["node", "--input-type=module", "-e", upgrade], input=json.dumps(state).encode(),
            stdout=subprocess.PIPE, check=True).stdout)
    assert state["v"] == 40
    page.evaluate("""state => {
      lab.cmd('close')
      for (const key of Object.keys(lab.w)) delete lab.w[key]
      Object.assign(lab.w, state)
      lab.cmd('m:base')
      lab.render(9)
    }""", state)


def key(name):
    scope = "#modal " if page.evaluate("!!lab.modal") else "#game "
    return page.locator(scope + '[data-key="' + name + '"]:visible').first


def click(name):
    if name == "ryugu" and page.locator('#modal [data-section="ryugu"]:not([open])').count():
        page.locator('#modal [data-section="ryugu"] > summary').click()
    key(name).click(timeout=6000)


def layout(name):
    widths = page.evaluate("""() => {
      const box = document.querySelector('#modal .modal')
      if(!box?.querySelector('.ryDesk')) throw Error('Expedition desk not open')
      const elements = [box, ...box.querySelectorAll(
        '.ryDesk,.rySplit,.rySplit section,.ryFields,.ryMetrics,.ryWindows')]
      return elements.filter(e=>e.clientWidth).map(e=>{
        const b=e.getBoundingClientRect()
        return {name:e.className||e.tagName, left:b.left, right:b.right,
                width:e.clientWidth, scroll:e.scrollWidth}
      })
    }""")
    for item in widths:
        assert item["scroll"] <= item["width"] + 1, (name, width, language, item)
        assert item["left"] >= -1 and item["right"] <= width + 1, (name, width, language, item)
    layouts.append(dict(language=language, viewport=width, name=name, modal=widths[0]["width"]))


def choose(day, duration, back=False):
    assert page.locator(".ryWindows button").count() > 1
    click(f"ryPick:{day},{duration},{int(back)}")
    fields = ("backDay", "backDays") if back else ("day", "days")
    for field, value in zip(fields, (day, duration)):
        assert page.locator('.ryFields input[name="' + field + '"]').input_value() == str(value)


def check_desks():
    load("plan")
    click("earth")
    click("ryugu")
    page.locator('#tabs [data-key="ops"]').click()
    assert page.evaluate("lab.modal") == "ops"
    page.locator('#tabs [data-key="earth"]').click()
    assert not page.locator(".ryDesk").count()
    click("ryugu")
    choose(19, 386)
    layout("outbound")
    assert key("ryDo:launch").is_enabled()
    click("ryRoute:driver")
    assert key("ryDo:launch").is_disabled()  # No rail on this test stand.
    assert page.locator(".ryFields input[name=g]").is_visible()
    for summary in page.locator(".ryDesk summary").all():
        summary.click()
    layout("rail and disclosures")
    click("ryRoute:lander")
    click("production")
    click("back")
    layout("back from production")
    assert key("ryDo:launch").is_enabled()
    assert "/ 33 W" in page.locator('[data-section="ryParts"]').inner_text()
    click("ryTab:back")
    assert page.locator('[name="backDay"]').input_value() == ""
    assert "685,711" not in page.locator(".ryDesk").inner_text()
    choose(1032, 440, True)
    layout("return")
    assert "/ 33 W" in page.locator(".ryDesk").inner_text()
    click("ryTab:out")
    click("ryDo:launch")
    assert page.locator("#modal .ryDesk").is_visible()
    assert page.locator('#modal [data-key^="ryWarp:"]').count() >= 2
    assert page.evaluate("lab.w.ryugu?.phase==='preparing' && lab.w.ryugu.out.days===386")
    page.evaluate("lab.cmd('schedule')")
    label = page.locator('#modal .circuits').inner_text()
    assert ("Expedition cryocooler" if language == "en" else "遠征用冷凍機") in label

    load("mine")
    click("ops")
    click("ryugu")
    layout("in progress")
    click("ryView:ryugu")
    assert key("ryAdd:mine").is_enabled()
    page.evaluate("lab.adapt(12)")
    assert page.locator("#stats").is_hidden()
    assert page.evaluate("""lab.u.observe==='ryugu' &&
      lab.u.ryugu.t===lab.w.t && lab.w.ryuguReport.t<lab.w.t &&
      lab.u.ryugu.mission.surface.phase==='mine'""")
    for target in ["ryuguBody", "ryuguSky", "ryugu"]:
        click("ryView:" + target)
        page.evaluate("lab.adapt(12)")
        assert page.evaluate("lab.u.observe") == target
    click("resetCam")
    page.evaluate("lab.render()")
    assert page.locator("#stats").is_visible()
    assert page.evaluate("!lab.u.observe && !lab.u.ryugu")
    load("home")
    click("ops")
    page.locator('#modal [data-section="command"] > summary').click()
    click("winter:task")
    page.locator('#modal [data-section="ryuguCarbon"] > summary').click()
    assert page.evaluate("""() => {
        const panel = document.querySelector('#modal .modal').getBoundingClientRect()
        const tabs = document.querySelector('#tabs').getBoundingClientRect()
        return panel.top >= 0 && panel.bottom <= tabs.top
    }""")
    carbon = page.evaluate("lab.w.ryuguLog.landings[0].carbon.toLocaleString('en-US',{maximumFractionDigits:4})")
    assert carbon + " / 100 kg" in page.locator('#modal [data-section="ryuguCarbon"]').inner_text()
    page.locator('#modal [data-winter="jump:ryugu"]').click()
    layout("landed")
    click("ryHome")
    page.evaluate("lab.adapt(12)")
    assert page.evaluate("lab.u.inspectFocus.x===lab.w.ryuguLog.landings[0].x && !lab.u.observe")


def percentiles(samples):
    return {"median": median(samples), "p95": sorted(samples)[math.ceil(.95 * len(samples)) - 1]}


def benchmark():
    load("mine")
    click("earth")
    click("ryugu")
    click("ryView:ryugu")
    page.evaluate("lab.adapt(12)")
    # Intervals are measured between successive browser callbacks. Draw
    # submission is the CPU interval returned by lab.benchmark and does
    # not wait for GPU completion. One draw per callback, no frame cap.
    result = page.evaluate("""async n => {
      const gl=document.querySelector('#surface').getContext('webgl2')
      const debug=gl.getExtension('WEBGL_debug_renderer_info')
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const rows=[], warmup=24
      lab.u.graphics.cap=0
      lab.cmd('speed:1')
      let previous=await raf(), before, simulationStart, info
      for(let i=-warmup;i<=n;i++){
        const now=await raf(), start=performance.now()
        if(i===0)simulationStart=lab.w.t
        if(i>0)rows.push({submitMs:info.draw, intervalMs:start-before})
        info=lab.benchmark((now-previous)/1000, now)
        if(info.skip||!info.triangles)throw Error('No draw')
        if(lab.u.ryugu?.mission.surface.phase!=='mine')throw Error('Left mining view')
        previous=now
        before=start
      }
      while(lab.busy)await raf()
      return {n,warmup,rows,simulationSeconds:lab.w.t-simulationStart,
        viewport:[innerWidth,innerHeight],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        quality:lab.u.graphics.level,cap:lab.u.graphics.cap,worker:info.worker,
        calls:info.calls,triangles:info.triangles,userAgent:navigator.userAgent,
        hardwareConcurrency:navigator.hardwareConcurrency,
        gpu:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)}
    }""", 120)
    assert result["quality"] == "high" and result["buffer"] == [1280, 720]
    assert result["simulationSeconds"] > 0
    result["browser"] = f"{channel} {browser.version}"
    for metric in ["submitMs", "intervalMs"]:
        samples = [row[metric] for row in result["rows"]]
        assert len(samples) == result["n"] and all(math.isfinite(x) and x >= 0 for x in samples)
        result[metric] = percentiles(samples)
    return result


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=channel, args=[
        "--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, offline=True, locale="en-US")
    errors, layouts = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    for language in ("en", "ja"):
        for width, height in ((390, 844), (1280, 720)):
            # Loading only the world would leave the previous operator's
            # chosen date in the still-open, intentionally unsaved draft.
            page.goto(qa + "?manual")
            page.wait_for_function("()=>!!window.lab", timeout=90000)
            page.evaluate("()=>{lab.cmd('gPreset:high'); lab.cmd('close')}")
            if page.evaluate("document.documentElement.lang") != language:
                page.evaluate("lab.cmd('lang')")
            page.set_viewport_size({"width": width, "height": height})
            check_desks()
            assert page.evaluate("document.documentElement.lang") == language
            assert not errors, errors
            print("PASS", language, width, "Earth and Operations, launch, windows and views", flush=True)
    report = benchmark()
    assert not errors, errors
    browser.close()
    print({k:v for k,v in report.items() if k != "rows"}, flush=True)
    report["layouts"] = layouts
    output = Path("logs/ryugu41")
    output.mkdir(exist_ok=True, parents=True)
    (output / "bench.json").write_text(json.dumps(report, indent=2), encoding="utf8")
