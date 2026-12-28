"""Use the visible controls of an offline HTML build. No console or storage edits."""
from pathlib import Path
from time import monotonic
import os
import sys
from playwright.sync_api import sync_playwright, expect
from starts44 import CURRENT

out = Path(os.getenv("SHOT_DIR", "logs/hands40-base"))
out.mkdir(parents=True, exist_ok=True)
ready = "--ready" in sys.argv
start_day, funds = CURRENT["ready" if ready else "advanced"]
source = Path(next((a for a in sys.argv[1:] if not a.startswith("--")), "play/LunarRobotFactorySimulator.html"))
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("PW_CHANNEL", "chrome"),
                                 args=["--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(locale="ja-JP", offline=True, viewport={"width": 1280, "height": 720})
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    start = monotonic()

    def record(*msg):
        print(round(monotonic() - start, 2), *msg, flush=True)

    def button(key):
        return page.locator('button[data-key="' + key + '"]:visible').first

    def click(key):
        b = button(key)
        record(key, b.inner_text())
        b.click()

    def press(key):
        record(key)
        page.keyboard.press(key)

    def shot(name):
        page.wait_for_timeout(350)
        page.screenshot(path=out / (name+".png"))
        record(name, " ".join(page.locator("#hud").inner_text().split())[:1100])

    try:
        record(source)
        page.goto(source.resolve().as_uri())
        click("homePage:more")
        expect(button("startBase:advanced")).to_contain_text("発展した基地から")
        if ready:
            expect(button("startBase:ready")).to_contain_text("送り出しの準備が整った基地から")
            shot("09-choices")
            click("startBase:ready")
            expect(page.locator("#elapsed")).to_contain_text(f"{start_day:,}日", timeout=60000)
            expect(page.locator("#stats")).to_contain_text(f"{funds:,} Cr")
            shot("10-ready")
            click("menu")
            click("store")
            expect(page.locator("#menuStatus")).to_contain_text("保存しました")
            shot("11-ready-saved")
            click("title")
            click("resume")
            expect(page.locator("#elapsed")).to_contain_text(f"{start_day:,}日", timeout=60000)
            expect(page.locator("#stats")).to_contain_text(f"{funds:,} Cr")
            shot("12-ready-resumed")
            assert not errors, errors
            record("PASS departure-ready world, save and resume")
            sys.exit(0)
        shot("01-title")
        click("startSettings")
        click("graphics")
        click("gPreset:low")
        for _ in range(2):
            if not page.locator("#modal:visible").count():
                break
            press("Escape")
        click("homePage:more")
        click("startBase:advanced")
        expect(page.locator("#elapsed")).to_contain_text(f"{start_day:,}日", timeout=30000)
        expect(page.locator("#stats")).to_contain_text(f"{funds:,} Cr")
        shot("02-base")
        press("1")
        press("e")
        click("speed:100")
        expect(page.locator("#action")).to_contain_text("200.0 / 200 kg", timeout=120000)
        shot("03-full")
        press("z")
        click("speed:100")
        expect(page.locator("#action")).to_contain_text("積載 0.0 / 200 kg", timeout=90000)
        shot("04-unload")
        press("Home")
        press("q")
        click("buildDetails")
        for i in range(20):
            if "つなぐ先のフレーム 7" in page.locator("#buildOptions").inner_text():
                break
            click("next")
        else:
            raise AssertionError("frame 7")
        click("d:2")
        click("place")
        expect(page.locator("#action")).to_contain_text("焼結中")
        shot("05-frame")
        click("speed:1000")
        # The lunar controls still return to normal speed after sieving and firing.
        deadline = monotonic()+130
        while monotonic()<deadline:
            if "取り付け完了" in page.locator("#buildSummary").inner_text():
                break
            if page.locator('[data-key="speed:1"].sel:visible').count():
                click("speed:1000")
            page.wait_for_timeout(300)
        expect(page.locator("#buildSummary")).to_contain_text("取り付け完了")
        shot("06-built")
        press("Escape")
        click("menu")
        click("store")
        expect(page.locator("#menuStatus")).to_contain_text("保存しました")
        shot("07-saved")
        click("title")
        click("resume")
        expect(page.locator("#elapsed")).to_contain_text(f"{start_day:,}日", timeout=30000)
        shot("08-resume")
        assert not errors, errors
        record("PASS start, collect, unload, frame, save, resume")
    except Exception:
        shot("check")
        record(errors)
        raise
    finally:
        browser.close()
