"""Operate the offline release with Chrome's mouse and keyboard only.

Read the HUD and media events. No lab, world, commands or storage access.
"""
import base64
import json
import os
from pathlib import Path
import re
import sys
from time import monotonic

from playwright.sync_api import expect, sync_playwright

out = Path(os.getenv("HANDS_LOG_DIR", "logs/hands38"))
out.mkdir(parents=True, exist_ok=True)
take = base64.b64encode(Path("src/audio/voice/battery-01.ogg").read_bytes()).decode()
# Observe the exact recorded take passed through to the native media player.
monitor = """{
    const Native = window.Audio, src01 = 'data:audio/ogg;base64,' + """ + json.dumps(take) + """;
    window.batteryMedia = [];
    window.Audio = function(src) {
        const player = new Native(src);
        if (src === src01) for (const event of ['playing','pause','ended','error']) {
            player.addEventListener(event, () => {
                batteryMedia.push({event, volume:player.volume, muted:player.muted,
                    at:player.currentTime, duration:player.duration});
            });
        }
        return player;
    };
}"""


def exercise(browser, branch):
    assert branch in ("on", "off", "cold")
    p = browser.new_page(locale="ja-JP", offline=True, viewport={"width": 1600, "height": 900})
    p.set_default_timeout(45000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_init_script(monitor)
    log = (out/(branch+".txt")).open("w", encoding="utf-8")
    start = monotonic()

    def record(*args):
        msg = f"{monotonic() - start:7.2f}s " + " ".join(str(v) for v in args)
        print(msg, file=log, flush=True)
        print(msg, flush=True)

    def label(selector):
        return " ".join(p.locator(selector).inner_text().split())

    def button(k):
        return p.locator('button[data-key="'+k+'"]:visible').first

    def click(k):
        target = button(k)
        record("btn:"+k, target.inner_text().strip())
        target.click()

    def key(k):
        record("key:"+k)
        p.keyboard.press(k)

    def shot(name):
        path = out/(branch+"-"+name+".png")
        p.screenshot(path=path)
        record("shot:"+path.name)
        record("body:", label("#hud"))

    def wait_level(percent, seconds=90):
        until = monotonic()+seconds
        while monotonic() < until:
            reading = label("#action")
            value = re.search(r"電池 (\d+)%", reading)
            if value and int(value[1]) <= percent:
                record("body:", label("#elapsed"), reading)
                return
            p.wait_for_timeout(125)
        raise AssertionError(f"Waiting for {percent}%: {reading}")

    def elapsed():
        day, hour, minute, second = map(int, re.findall(r"\d+", label("#elapsed")))
        return day*86400 + hour*3600 + minute*60 + second

    def until_time(target, seconds=100):
        limit = monotonic()+seconds
        while monotonic() < limit:
            if elapsed() >= target:
                return
            p.wait_for_timeout(75)
        raise AssertionError(f"Time did not reach {target}")

    def cold_soak():
        empty = elapsed()
        click("speed:10000")
        limit = monotonic()+300
        seen = 0
        while monotonic() < limit:
            p.wait_for_timeout(250)
            info = label("#inspect")
            now = elapsed()
            if "低温で電池の容量が半減" in info:
                click("speed:1")
                expect(p.locator("#inspect")).to_contain_text("0 / 0.6 kWh")
                shot("06c-damage")
                record("Hours after depletion", (now-empty)/3600)
                return
            if now-empty > 190*3600:
                break
            if now-empty > (seen+1)*48*3600:
                seen += 1
                record("body:", label("#elapsed"), info)
                if seen == 2:
                    shot("06b-cooling")
            if p.locator('button[data-key="speed:1"].sel:visible').count():
                record("body:", label("#hud"))
                click("speed:10000")
        raise AssertionError("Cold damage not seen")

    try:
        record("Chrome", browser.version, "auto", branch)
        # This run works the single controls, so windows open on that side.
        p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        p.goto(Path("play/LunarRobotFactorySimulator.html").resolve().as_uri())
        for k in ("startSettings", "graphics", "gPreset:low", "close"):
            click(k)
        for k in ("homePage:more", "planFlight", "minus:furnace", "plus:rover", "launch", "skip", "close"):
            click(k)
        key("1")
        expect(p.locator("#action")).to_contain_text("採掘ローバー 01")
        click("details35")
        expect(button("autoCharge:0")).to_contain_text("入")
        if branch != "on":
            click("autoCharge:0")
            expect(button("autoCharge:0")).to_contain_text("切")
        shot("01-start")
        click("details35")
        key("m")
        place = p.locator("button[data-atlas]").filter(has_text="永久影の氷")
        record("btn:永久影の氷（仮定）")
        place.click()
        canvas = p.locator("#mini canvas")
        p.wait_for_timeout(500)
        box = canvas.bounding_box()
        x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
        record(f"move:{x},{y}")
        p.mouse.move(x, y)
        info = p.locator(".atlasPlot output")
        expect(info).to_contain_text("X 168.0 m")
        expect(info).to_contain_text("Y -244.0 m")
        expect(info).to_contain_text("往復できます")
        expect(info).to_contain_text("永久影の中で休眠")
        shot("02-map")
        record(f"click:{x},{y}")
        p.mouse.click(x, y)
        key("Escape")
        expect(p.locator("#action")).to_contain_text("走行中")
        click("speed:100")
        expect(p.locator("#action")).to_contain_text("停車中", timeout=100000)
        click("speed:1")
        arrived = elapsed()
        click("details35")
        expect(p.locator("#inspect")).to_contain_text("発電 0 W")
        expect(p.locator("#inspect")).to_contain_text("78 K")
        expect(p.locator("#inspect")).to_contain_text("待機 8 W")
        shot("03-arrived")
        click("speed:10000")
        until_time(arrived+13*3600)
        click("speed:1000")
        until_time(arrived+15.5*3600)
        click("speed:1")
        shot("04-standby")
        wait_level(60, 2)
        if branch == "off":
            key("2")
            click("details35")
            expect(p.locator("#action")).to_contain_text("採掘ローバー 02")
            expect(p.locator("#action")).to_contain_text("電池 100%")
            expect(p.locator("#inspect")).to_contain_text(re.compile(r"発電 [1-9]\d+ W"))
            expect(p.locator("#inspect")).to_contain_text("減りません")
            shot("04b-sun")
            key("1")
            click("details35")
            expect(p.locator("#inspect")).to_contain_text("発電 0 W")
        click("speed:10000")
        wait_level(28)
        click("speed:1000")
        wait_level(21)
        click("speed:100")
        expect(p.locator("#transmission")).to_contain_text("採掘ローバー 01 の電池が残り 20%", timeout=120000)
        click("speed:1")
        if branch == "on":
            # Recenter after the 100x drive so the rover is visible as it turns.
            key("1")
            click("details35")
        expect(p.locator("#transmission")).to_be_visible()
        shot("05-warning")
        p.wait_for_function("batteryMedia.some(v => v.event === 'ended')")
        media = p.evaluate("batteryMedia")
        record("battery-01.ogg", json.dumps(media))
        assert sum(v["event"] == "playing" and v["volume"] > 0 and not v["muted"] for v in media) == 1
        assert any(v["event"] == "ended" and v["at"] == v["duration"] > 0 for v in media)
        assert all(v["event"] != "error" for v in media)
        expect(p.locator("#transmission")).to_be_hidden(timeout=30000)
        if branch == "on":
            expect(p.locator("#action")).to_contain_text("退避中")
            click("speed:100")
            expect(p.locator("#inspect")).to_contain_text("ドックで基地から給電", timeout=90000)
            click("speed:1")
            shot("06-docked")
            click("speed:1000")
            expect(p.locator("#action")).to_contain_text("電池 100%", timeout=90000)
            click("speed:1")
            shot("07-recharged")
        else:
            expect(p.locator("#action")).to_contain_text("停車中")
            click("speed:10000")
            expect(p.locator("#action")).to_contain_text("電池切れ", timeout=120000)
            click("speed:1")
            shot("06-empty")
            if branch == "cold":
                cold_soak()
                expect(button("rescue:0:1:refit")).to_contain_text("3 kg")
                click("rescue:0:1:refit")
                click("speed:100")
                expect(p.locator("#inspect")).to_contain_text("0 / 1.2 kWh", timeout=90000)
                click("speed:1")
                expect(p.locator("#inspect")).not_to_contain_text("低温で電池の容量が半減")
                shot("06d-refit")
            click("rescue:0:1:jump")
            click("speed:100")
            expect(p.locator("#action")).to_contain_text("現地充電中", timeout=120000)
            click("speed:1")
            shot("07-charging")
            click("speed:1000")
            expect(p.locator("#action")).to_contain_text("停車中", timeout=120000)
            click("speed:1")
            shot("08-recovered")
            assert int(re.search(r"電池 (\d+)%", label("#action"))[1]) > 20
            # Drive the support rover clear before sending 01 to the dock.
            key("2")
            click("details35")
            shot("09-support")
            click("pointForm")
            for coord, value in (("x", "0.7"), ("y", "-3.6")):
                record("click:" + coord.upper(), "m")
                p.locator("#to-"+coord).click()
                key("Control+a")
                for c in value:
                    key(c)
            click("point:xy")
            expect(p.locator("#action")).to_contain_text("走行中")
            click("speed:100")
            expect(p.locator("#action")).to_contain_text("停車中", timeout=100000)
            click("speed:1")
            key("1")
            click("details35")
            click("pointForm")
            click("point:dock")
            expect(p.locator("#action")).to_contain_text("走行中")
            if branch == "cold":
                # The departure estimate may fade before the 100x drive finishes.
                expect(p.locator("#toast")).to_contain_text("目的地で給電を受けずに休眠すると")
                shot("09b-forecast")
            click("speed:100")
            expect(p.locator("#inspect")).to_contain_text("ドックで基地から給電", timeout=90000)
            click("speed:1")
            if branch == "cold":
                expect(p.locator("#inspect")).to_contain_text("ドックから給電中は減りません")
            shot("10-home")
        assert not errors, errors
        record("PASS")
    except Exception:
        record("ERRORS", errors)
        shot("check")
        raise
    finally:
        log.close()
        p.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("PW_CHANNEL", "chrome"),
                                 args=["--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu"])
    for branch in sys.argv[1:] or ["on", "off"]:
        exercise(browser, branch)
    browser.close()
