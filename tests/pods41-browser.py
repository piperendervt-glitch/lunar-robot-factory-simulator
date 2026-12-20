"""Local QA check after node tests/pods41-campaign.mjs and node build.mjs --qa."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


def click(key):
    page.locator(f'[data-key="{key}"]:visible').first.click(timeout=8000)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("PW_CHANNEL", "chrome"),
                                 args=["--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu"])
    page = browser.new_page(offline=True, viewport={"width": 1280, "height": 720}, locale="en-US")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path(os.getenv("QA_HTML", "play/qa.html")).resolve().as_uri() + "?manual")
    page.wait_for_function("()=>!!window.lab", timeout=90000)
    # Use the migrated v35 flight at the moment it touched down.
    save = json.loads(Path("logs/ryugu41/pod-ground.json").read_bytes())
    page.evaluate("""s=>{
        lab.cmd('close')
        for (const key of Object.keys(lab.w))delete lab.w[key]
        Object.assign(lab.w,s)
        lab.cmd('m:base')
        lab.render(9)
    }""", save)
    click("pods")
    click("ryHome")
    page.evaluate("lab.adapt(12)")
    for mouse in ["left", "right"]:
        page.mouse.click(640, 431, button=mouse)
        assert page.evaluate("lab.modal") == "pods", mouse
        assert page.locator('[data-key="ryTake:1,0"]').is_enabled()
        assert page.evaluate("lab.w.t") == save["t"]
        if mouse == "left":
            click("close")
    click("ryTake:1,0")
    assert page.evaluate("lab.w.rovers[0].goal.pod===1 && !lab.modal")
    assert page.evaluate("lab.u.truck===0 && !lab.u.observe")
    assert page.evaluate("lab.w.t") == save["t"]
    page.evaluate("lab.advance(30*95)")
    page.wait_for_function("()=>!lab.busy")
    page.evaluate("lab.render()")
    assert page.evaluate("lab.w.ryuguLog.landings[0].stored != null")
    click("pods")
    for language, carbon in [("en", "Carbon dioxide"), ("ja", "二酸化炭素")]:
        if language == "ja":
            page.evaluate("()=>{lab.cmd('lang');lab.cmd('close');lab.cmd('pods');lab.render()}")
        for size in [(1280, 720), (390, 844)]:
            page.set_viewport_size({"width": size[0], "height": size[1]})
            panel = page.locator("#modal .podStore")
            assert panel.evaluate("p=>p.scrollWidth<=p.clientWidth+1")
            contents = panel.inner_text()
            assert carbon in contents and "9.395553 kg" in contents and "0.19818 kg" in contents
            assert not page.locator('[data-key="ryTake:1,0"]').count()
    assert not errors, errors
    browser.close()
    print("PASS pod left and right clicks, rover dispatch, sealed warehouse, English and Japanese")
