"""Exercise the surface console through keys, clicks and touch. Use lab for clock and observation only."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

url = Path("play/qa.html").resolve().as_uri() + "?manual"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("PW_CHANNEL","msedge"), args=["--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width":1280,"height":720},has_touch=True)
    errors = []
    page.set_default_timeout(6000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(url)
    ev = page.evaluate
    keyboard = page.keyboard
    press = keyboard.press
    def control(action, scope=None):
        if scope is None:
            scope = "#modal" if ev("!!lab.modal") else "#hud"
        return page.locator(f'{scope} [data-key="{action}"]:visible').first
    def click(action, scope=None):
        control(action,scope).click()
        assert not errors, (action,errors)
    def screen(name):
        assert ev("lab.modal") == name, (name,ev("lab.modal"),errors)
    def start():
        ev("lab.render(9)")
        assert not errors, errors
    start()
    original=ev("JSON.stringify(lab.w)")
    keyboard.down("w")
    ev("lab.render()")
    keyboard.up("w")
    assert ev("Math.hypot(lab.u.pan.x,lab.u.pan.y)>0")
    press("Escape")
    press("q")
    assert ev("lab.u.mode==='build'")
    press("x")
    assert ev("lab.u.dir===2")
    click("chain")
    click("catalog")
    assert page.locator(".categories button").count()==9
    for group in ["structure","production","communications","maintenance","observation","logistics","power"]:
        click("category:"+group)
        assert page.locator(".kitCards button").count()
    click("kit:film")
    press("Shift+2")
    press("1")
    assert ev("lab.u.k===''")
    press("2")
    assert ev("lab.u.k==='film'")
    click("register")
    click("bindSlot:5")
    press("Escape")
    assert ev("lab.u.mode==='base'")
    press("o")
    click("guide")
    click("keys")
    click("rebind:production")
    press("3")
    assert page.locator("#keyError").inner_text()
    press("z")
    for parent in ("guide","goals",""):
        press("Escape")
        screen(parent)
    press("z")
    screen("production")
    assert page.locator(".prod-step").count()==5
    click("power")
    click("schedule")
    press("Escape")
    screen("power")
    press("Escape")
    screen("production")
    press("Escape")
    press("/")
    page.locator("#query").fill("sieve")
    click("inspect:equipment:sieve","#results")
    assert page.locator("#inspect .prod-detail").is_visible()
    assert ev("lab.u.inspectFocus.x===-2.7")
    press("Escape")
    assert ev("!lab.u.inspectFocus&&lab.u.dist===19.5")
    press("j")
    press("/")
    page.locator("#query").fill("回収車 01")
    press("Enter")
    assert ev("lab.u.selected.kind==='rover'")
    press("Escape")
    assert ev("JSON.stringify(lab.w)") == original, "browsing, rebinding and preview changed the world"
    click("settings")
    click("textSize:130")
    assert ev("parseFloat(getComputedStyle(document.documentElement).fontSize)>20")
    click("close")
    page.reload()
    start()
    press("2")
    assert ev("lab.u.k==='film'")
    press("Escape")
    press("z")
    screen("production")
    click("close")
    assert ev("document.documentElement.lang==='ja'")
    for width,height in [(320,600),(390,844),(844,390),(1280,720)]:
        page.set_viewport_size({"width":width,"height":height})
        ev("lab.render()")
        for panel in ("production","fleet","search","notices","earth","settings","power","ops"):
            control(panel).tap()
            screen(panel)
            clipped=ev("""()=>{const root=document.querySelector('#modal .modal'),r=root.getBoundingClientRect()
                return [...root.querySelectorAll('button,input,select')].filter(el=>el.offsetWidth&&
                    (el.getBoundingClientRect().right>r.right+1||el.getBoundingClientRect().left<r.left-1)).map(el=>el.outerHTML.slice(0,80))}""")
            assert not clipped,(width,panel,clipped)
            control("close").tap()
        assert not errors,errors
    click("settings")
    click("textSize:100")
    click("keys")
    click("defaults")
    click("close")
    click("fleet")
    click("planTask")
    page.locator("#assignment").select_option("dock")
    click("planTask")
    click("raise:1")
    assert ev("!lab.w.rovers[0].goal")
    click("drop:0")
    click("issue:0")
    assert ev("lab.w.rovers[0].goal.id===1")
    ev("lab.run(100)")
    press("n")
    click("jump:rover:0")
    assert ev("lab.u.selected.kind==='rover' && !!lab.u.inspectFocus")
    # An update while a finger or mouse is down must preserve the control.
    target=control("fleet","#inspect").bounding_box()
    page.mouse.move(target["x"]+10,target["y"]+10)
    page.mouse.down()
    ev("lab.run(1)")
    page.mouse.up()
    screen("fleet")
    click("close")
    press("Escape")
    press("e")
    ev("lab.run(4300)")
    press("i")
    assert page.locator(".prod-plot polyline").count()==3
    click("close")
    click("notices")
    assert "42.00 Cr" in page.locator(".noticeRows").inner_text()
    click("jump:equipment:sieve")
    assert ev("lab.u.selected.id==='sieve'")
    press("Escape")
    # Repeat keeps the chosen face, height and new anchor. It must never
    # spend the remaining feed or start another job until the player confirms.
    press("q")
    click("chain")
    assert ev("lab.u.chain && lab.u.dir===0 && lab.w.feed===100")
    for number in (1,2):
        # Site and debris IDs share the cell ID counter.
        assert ev("lab.u.sel") == ev(f"lab.w.cells[{number-1}].id")
        assert ev("lab.w.jobs.length") == 0
        press("b")
        assert ev("lab.w.jobs.length") == 1
        ev("lab.run(7000)")
        assert ev("lab.w.cells.length") == number+1
        assert ev("lab.w.cells.at(-1).x") == number
        assert ev("lab.u.sel===lab.w.cells.at(-1).id && lab.u.dir===0 && lab.u.h===1")
        assert ev("lab.w.feed") == 100-30*number
    click("m:base","#desk")
    assert ev("lab.w.jobs.length===0 && lab.u.mode==='base'")
    assert not errors,errors
    print("PASS keys, touch, camera, hotbar, search, device preferences, dispatch, history, event navigation and manual repeat")
    browser.close()
