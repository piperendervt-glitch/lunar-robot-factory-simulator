"""Offline QA checks using checkpoints from driver-campaign.mjs intro."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path("logs/port29")
qa = Path("play/qa.html").resolve().as_uri()


def checkpoint(stage):
    return json.loads((root / ("intro-" + stage + ".json")).read_text(encoding="utf8"))["w"]


def click(key):
    area = "#modal " if page.evaluate("!!lab.modal") else ""
    page.locator(area + '[data-key="' + key + '"]:visible').first.click(timeout=6000)


def load(stage):
    page.evaluate("""world => {
      lab.cmd("close")
      for(const k of Object.keys(lab.w))delete lab.w[k]
      Object.assign(lab.w,world)
      lab.cmd("m:base")
      lab.render(9)
    }""", checkpoint(stage))


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.environ.get("PW_CHANNEL", "chrome"),
                                 args=["--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 860}, offline=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(qa + "?manual")
    page.wait_for_function("() => !!window.lab")
    old = checkpoint("factory")
    old["v"] = 26
    for key in ("driverHead", "coilKit", "earthCooler"):
        for obj in (old["equipment"], old["plan"]["items"], old["economy"]["prices"]):
            obj.pop(key, None)
    old["economy"]["contracts"].pop("driverTest", None)
    page.evaluate("w => localStorage.setItem('lrfs26.world', JSON.stringify(w))", old)
    page.goto(qa)
    page.locator('[data-key="resume"]').click()
    page.wait_for_function("() => JSON.parse(localStorage.getItem('lrfs39.world'))?.v===39")
    assert page.evaluate("JSON.parse(localStorage.getItem('lrfs26.world')).v") == 26
    assert page.evaluate("JSON.parse(localStorage.getItem('lrfs39.world')).credits") == old["credits"]
    assert page.evaluate("lab.w.economy.contracts.driverTest") == 168
    assert page.evaluate("lab.w.equipment.driverHead") == 0
    print("PASS isolated v26 import retains credits and original data", flush=True)

    page.goto(qa + "?manual")
    page.wait_for_function("() => !!window.lab")
    load("stock")
    page.evaluate("lab.cmd('catalog')")
    click("category:spaceport")
    click("spaceport")
    click("driver")
    click("route:driver")
    page.evaluate("lab.render()")
    assert page.locator(".routeOpts [name=az]").input_value() == "128.000"
    click("routeLay")
    assert page.evaluate("lab.w.driver.job.phase") == "deliver"
    assert page.evaluate("lab.w.lineWork.stored") == 1245
    print("PASS catalog → spaceport → route → construction order", flush=True)

    load("receiver")
    page.evaluate("lab.cmd('catalog')")
    click("driver")
    page.locator('#modal [data-section="shot"] > summary').click()
    page.locator("#shotPlan [name=target]").select_option("surface")
    assert page.locator("#modal svg").count() > 0
    page.set_viewport_size({"width": 360, "height": 760})
    page.evaluate("lab.render()")
    assert page.evaluate("""() => {
      const a=document.querySelector('#modal .modal')
      return a.scrollWidth<=a.clientWidth+1
    }"""), "launch plan overflows a narrow display"
    click("shot:fire")
    assert page.evaluate("lab.w.driver.shot.phase") == "load"
    page.evaluate("lab.advance(30*400)")
    assert page.evaluate("lab.w.driver.net.cargo.feed") == 10
    assert page.evaluate("lab.w.accounts.paid.ballistic.cr") == 312
    page.evaluate("lab.cmd('spaceport')")
    assert page.evaluate("""() => {
      const a=document.querySelector('#modal .modal')
      return a.scrollWidth<=a.clientWidth+1
    }"""), "port overflows a narrow display"
    assert not errors, errors
    print("PASS narrow port and launch dialogs, flight and settlement")
    browser.close()
