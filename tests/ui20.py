"""Exercise the surface console through keys, clicks and touch. Use lab for clock and observation only."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

url = Path("play/qa.html").resolve().as_uri() + "?manual"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("PW_CHANNEL","chrome"), args=["--enable-webgl", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width":1280,"height":720},has_touch=True,locale="en-US")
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
    screen("menu")
    press("Escape")
    press("q")
    assert ev("lab.u.mode==='build'")
    press("x")
    assert ev("lab.u.dir===2")
    click("chain")
    click("catalog")
    assert page.locator('.categories button:not([data-key="category:spaceport"])').count()==9
    assert page.locator('.categories button[data-key="category:spaceport"]').count()==1
    for group in ["structure","production","communications","maintenance","observation","architecture","living","spaceport","logistics","power"]:
        click("category:"+group)
        assert page.locator(".kitCards button").count()
        if group=="spaceport":
            assert control("spaceport",".kitCards").is_visible()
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
    page.locator("#modal .powerAdvanced > summary").click()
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
    assert "X -2.7" in page.locator("#inspect").inner_text()
    view_distance=ev("lab.u.dist")
    press("Escape")
    assert ev("!lab.u.selected&&lab.u.dist") == view_distance
    press("Home")
    assert ev("!lab.u.inspectFocus&&lab.u.dist===21")
    press("j")
    assert ev("document.documentElement.lang==='ja'")
    press("/")
    page.locator("#query").fill("回収車 01")
    assert control("inspect:rover:0","#results").is_visible(), page.locator("#results").inner_text()
    press("Enter")
    assert ev("lab.u.selected.kind==='rover'")
    press("Escape")
    assert ev("JSON.stringify(lab.w)") == original, "browsing, rebinding and preview changed the world"
    click("menu")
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
            if panel == "settings":
                control("menu").tap()
            control(panel).tap()
            screen(panel)
            clipped=ev("""()=>{const root=document.querySelector('#modal .modal'),r=root.getBoundingClientRect()
                return [...root.querySelectorAll('button,input,select')].filter(el=>el.offsetWidth&&
                    (el.getBoundingClientRect().right>r.right+1||el.getBoundingClientRect().left<r.left-1)).map(el=>el.outerHTML.slice(0,80))}""")
            assert not clipped,(width,panel,clipped)
            control("close").tap()
        assert not errors,errors
    click("menu")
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
    # Dispatch sends the selected site's coordinates, with no auto-dig.
    assert ev("""()=>{const p=lab.w.rovers[0].goal,a=lab.w.sites.find(s=>s.id===1)
                     return p.id===-2&&p.x===a.x&&p.y===a.y}""")
    ev("lab.run(100)")
    assert ev("!lab.w.rovers[0].goal&&!lab.w.rovers[0].load")
    press("g")
    def go(point):
        click("pointForm","#action")
        click("point:"+point)
        ev("lab.run(90)")
        assert ev("!lab.w.rovers[0].goal")
    go("A")
    press("e")
    ev("lab.run(2)")
    assert ev("lab.w.rovers[0].lift===1")
    go("B")
    assert ev("lab.w.rovers[0].load===200")
    press("e")
    ev("lab.run(2)")
    go("H")
    click("tool:align","#action")
    ev("lab.run(30)")
    click("tool:dump","#action")
    ev("lab.run(30)")
    assert ev("lab.w.raw===200&&!lab.w.rovers[0].load")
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
    press("g")
    click("sieveOn","#action")
    ev("()=>{for(let i=0;i<10;i++)lab.run(430)}")
    press("i")
    page.locator("#modal .powerTabs [value=day]").click()
    # Each of the three traces is drawn separately for past and forecast.
    for channel in ("gen","used","store"):
        traces=page.locator(".energy-chart path.energy-"+channel)
        assert traces.count()==2
        for line in traces.all():
            # A constant value yields a visible line with a zero-height box.
            assert line.evaluate("""p=>p.ownerSVGElement.getBoundingClientRect().width>0&&
                getComputedStyle(p).stroke!=='none'&&p.getTotalLength()>0"""), line.get_attribute("d")
    click("close")
    click("notices")
    assert "42.00 Cr" in page.locator(".noticeRows").inner_text()
    click("jump:equipment:sieve")
    assert ev("lab.u.selected.id==='sieve'")
    assert ev("lab.u.inspectFocus.x===-2.7")
    press("Escape")
    # Repeat keeps the chosen face, height and new anchor. It must never
    # spend the remaining feed or start another job until the player confirms.
    press("q")
    press("1")
    assert ev("lab.u.k===''&&lab.u.shape==='frame'")
    click("chain")
    assert ev("lab.u.chain && lab.u.dir===0 && lab.w.feed===100")
    for number in (1,2):
        # Site and debris IDs share the cell ID counter.
        assert ev("lab.u.sel") == ev(f"lab.w.cells[{number-1}].id")
        assert ev("lab.w.jobs.length") == 0
        press("b")
        assert ev("lab.w.jobs.length") == 0
        click("builderStart:0")
        assert ev("lab.w.jobs.length") == 1
        # The first firing and joint can each return the clock to normal speed.
        ev("""()=>{const end=lab.w.t+7000
            for(let i=0;i<3&&lab.w.jobs.length&&lab.w.t<end;i++)lab.run(end-lab.w.t)}""")
        assert ev("lab.w.cells.length") == number+1, ev("[lab.w.jobs,lab.w.t,lab.w.feed,lab.w.cells]")
        assert ev("lab.w.cells.at(-1).x") == number
        assert ev("lab.u.sel===lab.w.cells.at(-1).id && lab.u.dir===0 && lab.u.h===1")
        assert ev("lab.w.feed") == 100-30*number
    click("cancelBuild","#desk")
    assert ev("lab.w.jobs.length===0 && lab.u.mode==='base'")
    assert not errors,errors
    print("PASS keys, touch, camera, hotbar, search, device preferences, dispatch, history, event navigation and manual repeat")
    browser.close()
