"""Exercise real controls against recorded local runs. No network or shared profile."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", args=["--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("play/qa.html").resolve().as_uri() + "?manual")
    page.wait_for_function("() => !!window.lab")

    def load(name):
        data = json.loads(Path("logs/deep30", name + ".json").read_text(encoding="utf8"))
        page.evaluate("""world => {
          lab.cmd('close')
          const w=lab.w
          for (const k of Object.keys(w)) delete w[k]
          Object.assign(w,world)
          lab.cmd('m:base')
          lab.render(9)
        }""", data)

    def click(command):
        page.locator('[data-key="'+command+'"]:visible').first.click()

    def control(name, value):
        field = page.locator('#inspect .townFields [name="'+name+'"]')
        if isinstance(value, int):
            field.fill(str(value))
            field.press("Tab")
        else:
            field.select_option(value)

    load("intro-parts")
    page.evaluate("lab.cmd('town:iron')")
    control("x", -1)
    control("y", -9)
    control("mode", "oxygen")
    control("mm", "1")
    assert page.locator("#inspect .claims b").count() == 3
    assert page.evaluate("lab.u.town.mm===1 && lab.u.town.x===-1 && lab.u.town.y===-9")
    click("townLay")
    assert page.evaluate("lab.w.lineWork.plan.shell==='iron' && lab.w.lineWork.gun===12")
    print("PASS metal quote, controls and beam reservation", flush=True)

    load("iron-proof")
    page.evaluate("lab.cmd('rooms:5')")
    assert page.locator(".shell30 progress").get_attribute("value") == "300"
    page.evaluate("lab.run(400)")
    assert page.evaluate("lab.w.habitats[0].proven && lab.w.accounts.paid.proof.cr===216")
    load("intro-buried")
    page.evaluate("lab.cmd('rooms:'+lab.w.habitats.at(-1).id)")
    assert page.locator(".deepSection").count() == 1
    page.locator('#inspect [data-section^="room-"] > summary').first.click()
    for state in [False, True]:
        page.locator('.shell30 button[data-hab*="cooling"]').click()
        assert page.evaluate("lab.w.habitats.at(-1).cooling") == state
    print("PASS proof countdown, cross section and pump commands", flush=True)

    load("division-outage")
    page.evaluate("lab.cmd('ops')")
    page.locator('#modal [data-section="division"] > summary').click()
    assert page.locator("#compute30 .layer30 b").count() == 3
    assert "0 Mbit/s" in page.locator("#compute30 summary").inner_text()
    assert page.locator('#compute30 [data-key="offload:route"]').is_disabled()
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.locator("#modal > :first-child").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    page.set_viewport_size({"width": 1280, "height": 800})

    load("adit-town")
    page.evaluate("lab.cmd('rooms:4')")
    page.locator('#inspect [data-section="visit"] > summary').click()
    click("walk:4:surface")
    page.evaluate("lab.render()")
    assert page.evaluate("lab.u.observe==='walk' && lab.u.walk.surface===true")
    assert not errors, errors
    browser.close()
    print("PASS disrupted layers, narrow layout and adit entry")
