"""Offline shipped UI. Use the keyboard, mouse and real Chrome touch events."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("PW_CHANNEL", "chrome"),
                                 args=["--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu"])
    p = browser.new_page(locale="ja", offline=True, has_touch=True, viewport=dict(width=1280, height=820))
    p.set_default_timeout(120000)
    errors = []
    p.on("pageerror", lambda e: (errors.append(str(e)), print(e, flush=True)))
    # This run works the single controls, so windows open on that side.
    p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    p.goto(Path("play/LunarRobotFactorySimulator.html").resolve().as_uri())

    def btn(key):
        print("click", key, flush=True)
        p.locator('[data-key="' + key + '"]:visible').first.click()

    def drag(x, y, button="left", alt=False):
        if alt:
            p.keyboard.down("Alt")
        p.mouse.move(x, y)
        p.mouse.down(button=button)
        p.mouse.move(x+43, y+25, steps=3)
        p.mouse.up(button=button)
        if alt:
            p.keyboard.up("Alt")

    def xy(selector, u=.5, v=.5):
        a = p.locator(selector)
        a.scroll_into_view_if_needed()
        rect = a.bounding_box()
        return rect["x"]+1+(rect["width"]-2)*u, rect["y"]+1+(rect["height"]-2)*v

    def field(name):
        return p.locator('input[name="' + name + '"]').first.input_value()

    def image(selector):
        return p.locator(selector).evaluate("canvas=>canvas.toDataURL()")

    def chart(selector):
        x, y = xy(selector, .32, .44)
        before = image(selector)
        for action in [lambda: drag(x, y), lambda: drag(x, y, "middle"),
                       lambda: drag(x, y, alt=True), lambda: p.keyboard.press("Alt+ArrowRight"),
                       lambda: p.keyboard.press("w"), lambda: p.mouse.wheel(0, -200)]:
            action()
            p.wait_for_timeout(120)
            after = image(selector)
            assert before != after, selector
            before = after
        p.mouse.click(x, y, button="right")

    btn("homePage:more")
    btn("startBase:ready")
    p.wait_for_selector("#elapsed b")
    p.keyboard.press("u")
    btn("supply")
    p.locator('#modal [data-section="class"] > summary').click()
    p.locator('#modal [data-section="stage"] > summary').click()
    btn("tier:medium")
    btn("stage:moon")
    aim = p.locator("#aimMap [data-terrain]")
    x, y = xy("#aimMap", .42, .44)
    fields = p.locator("#aim-x"), p.locator("#aim-y")
    initial = [i.input_value() for i in fields]
    before = aim.get_attribute("transform")
    for action in [lambda: drag(x, y), lambda: drag(x, y, "middle"),
                   lambda: drag(x, y, alt=True), lambda: p.keyboard.press("Alt+ArrowDown"),
                   lambda: p.mouse.wheel(0, -180)]:
        action()
        p.wait_for_timeout(140)
        after = aim.get_attribute("transform")
        assert after != before, (before, after)
        before = after
    p.mouse.click(x, y, button="right")
    assert [i.input_value() for i in fields] == initial
    p.locator("[data-aim-reset]").click()
    p.mouse.click(*xy("#aimMap", .25, .75))
    assert [i.input_value() for i in fields] != initial
    btn("close")
    print("PASS upper-stage map and impact targeting", flush=True)
    p.keyboard.press("k")
    p.locator("[data-section=ryGuide] > summary").click()
    btn("ryugu")
    p.mouse.click(*xy("#ryDates", (42+57*418/180)/480, (10+111*211/300)/256))
    btn("ryRoute:earth")
    assert p.locator('[data-key="ryTier:small"].sel').count()
    btn("ryPreset:heavy")
    assert p.locator('[data-key="ryTier:medium"].sel').count()
    btn("ryTier:small")
    assert p.locator('[data-key="ryDo:launch"]').is_disabled()
    btn("ryTier:auto")
    assert p.locator('[data-key="ryTier:medium"].sel').count()
    chart("#ryOrbit")
    assert (field("day"), field("days")) == ("1494", "369")
    btn("ryDo:launch")
    assert p.locator(".ryDesk").inner_text().count("出発準備中") == 1
    print("PASS Earth launch price, manual override, alternate preset, orbit gestures and status", flush=True)
    p.reload()
    btn("homePage:more")
    btn("startBase:direct")
    btn("confirmLaunch")
    p.locator(".ryDesk").wait_for()
    btn("ryTab:back")
    # Direct now arrives on day 1859. The date axis starts five days earlier.
    p.mouse.click(*xy("#ryDates", (42+(1887-1854)*418/180)/480, (10+130*211/220)/256))
    assert (field("backDay"), field("backDays")) == ("1887", "250")
    site = field("x"), field("y")
    chart("#rySite")
    assert (field("x"), field("y")) == site
    p.locator("[data-site-reset]").click()
    p.mouse.click(*xy("#rySite"))
    assert (field("x"), field("y")) == ("-12", "-25")
    print("PASS Moon landing chart and input coordinates", flush=True)
    btn("ryTab:status")
    assert p.locator(".ryDesk").inner_text().count("上空で待機中") == 1
    devtools = p.context.new_cdp_session(p)

    def touch(event, *points):
        devtools.send("Input.dispatchTouchEvent", {
            "type": "touch"+event, "touchPoints": [
                dict(id=i+1, x=x, y=y, radiusX=3, radiusY=3) for i, (x, y) in enumerate(points)]})

    for view in ["ryugu", "ryuguBody", "ryuguMap"]:
        btn("ryView:"+view)
        p.locator("#ryWork").wait_for()
        p.wait_for_timeout(650)
        drag(300, 310)
        drag(315, 290, "middle")
        drag(310, 300, alt=True)
        p.keyboard.press("Alt+ArrowRight")
        p.mouse.wheel(0, -160)
        touch("Start", (280, 300), (450, 305))
        touch("Move", (270, 279), (460, 337))
        touch("End")
        p.wait_for_timeout(450)
        assert not p.locator("#ryTarget").is_visible()
        assert p.locator("#ryWork li").count() == 0
        assert not errors, errors
    btn("ryView:ryuguMap")
    p.wait_for_timeout(400)
    x = (1280 - p.locator("#ryWork").bounding_box()["width"]) / 2
    p.mouse.dblclick(x, 410)
    p.wait_for_timeout(500)
    p.mouse.click(x+80, 391)
    p.locator("#ryTarget").wait_for()
    p.keyboard.press("Escape")
    p.mouse.click(x-30, 428, button="right")
    p.keyboard.down("Shift")
    p.mouse.click(x+100, 444, button="right")
    p.keyboard.up("Shift")
    touch("Start", (x-50, 397))
    p.wait_for_timeout(690)
    touch("End")
    assert p.locator("#ryWork li").count() == 3
    assert not errors, errors
    print("PASS Ryugu close, overview, map, gestures, menu, Esc, two draft orders and long press", flush=True)
    browser.close()
