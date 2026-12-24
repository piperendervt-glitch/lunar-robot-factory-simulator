"""Production run. Only visible text and controls, a mouse and a keyboard."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(os.getenv('HANDS_LOG_DIR','logs/hands36'))
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as sw:
    browser = sw.chromium.launch(channel="chrome", args=["--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(locale="ja-JP", offline=True, viewport={"width": 1600, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # This run works the single controls, so windows open on that side.
    page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    page.goto(Path("play/LunarRobotFactorySimulator.html").resolve().as_uri())
    page.set_default_timeout(25000)

    def shot(name):
        page.wait_for_timeout(250)
        page.screenshot(path=out/(name+".png"))
        print(name, " ".join(page.locator("#game").inner_text().split())[:400], flush=True)

    def click(key):
        b = page.locator('[data-key="'+key+'"]:visible').first
        print("Click", key, b.inner_text(), flush=True)
        b.click()

    def press(key):
        print("Key", key, flush=True)
        page.keyboard.press(key)

    try:
        click("liftoff")
        click("skip")
        click("close")
        shot("01-land")
        press("1")
        shot("02-before")
        press("e")
        page.wait_for_timeout(5000)
        shot("03-cut")
        expect(page.locator("#action")).to_contain_text("200.0 / 200 kg", timeout=75000)
        expect(page.locator('[data-key="unload"]:visible').first).to_be_enabled(timeout=15000)
        shot("04-full")
        press("z")
        expect(page.locator("#stats")).to_contain_text("砂 200 kg", timeout=75000)
        shot("05-delivered")
        press("Home")
        page.wait_for_timeout(1300)
        click("machine:sieve")
        click("supplySwitch:sieve")
        shot("06-sieve")
        press("q")
        shot("07-material")
        click("speed:1000")
        expect(page.locator("#buildSummary")).to_contain_text("クリックで設置", timeout=90000)
        press("Space")
        shot("08-ready")
        # Centre of the green frame in the unchanged 1600 x 900 base view.
        x, y = 1118, 435
        page.mouse.move(x,y)
        shot("09-preview")
        print("Click", x, y, flush=True)
        page.mouse.click(x,y)
        expect(page.locator("#action")).to_contain_text("焼結中")
        shot("10-firing")
        click("speed:1000")
        expect(page.locator("#stats")).to_contain_text("砂 0 kg", timeout=90000)
        expect(page.locator("#eta")).not_to_contain_text("ふるい", timeout=30000)
        if page.locator('[data-key="speed:1"].sel:visible').count():
            shot("10b-sorted")
            click("speed:1000")
        expect(page.locator("#eta")).to_contain_text("設置", timeout=100000)
        shot("11-carry")
        expect(page.locator("#toast")).to_contain_text("54.00 Cr", timeout=60000)
        expect(page.locator("#buildSummary")).to_contain_text("取り付け完了")
        expect(page.locator('[data-key="place"]:visible')).to_be_disabled()
        shot("12-joined")
        press("Escape")
        shot("13-finished")
        assert not errors, errors
        print("PASS landing, cut, unload, sieve, click, firing and attachment")
    except Exception:
        shot("check")
        print(errors)
        raise
    finally:
        browser.close()
