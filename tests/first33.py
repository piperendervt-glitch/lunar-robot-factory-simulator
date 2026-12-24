"""Measure the launch-to-feed path in a real-time, non-QA Chrome session."""
import time, re, os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    b = p.chromium.launch(channel=os.environ.get("PW_CHANNEL","chrome"),args=['--enable-webgl','--ignore-gpu-blocklist'])
    for warp in (True,False):
        page = b.new_page(locale="ja-JP",viewport={"width":1280,"height":720})
        page.set_default_timeout(60000)
        # This run works the single controls, so windows open on that side.
        page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        page.goto(Path("play/LunarRobotFactorySimulator.html").resolve().as_uri())
        n=0
        lesson=page.locator('#lesson h2')
        def press(key, instruction='',scope='#hud'):
            global n
            if instruction:
                expect(lesson).to_contain_text(instruction,timeout=60000)
            print(n+1,key,lesson.inner_text() if instruction else '',flush=True)
            page.locator(f'{scope} [data-key="{key}"]:visible').first.click()
            n+=1
        start=time.monotonic()
        press('liftoff')
        press('skip')
        expect(lesson).to_contain_text('ドラッグ')
        landed=time.monotonic()
        page.mouse.move(431,312)
        page.mouse.down()
        page.mouse.move(436,330,steps=4)
        page.mouse.up()
        n+=1
        press('inspect:rover:0','回収車','#markers')
        press('helm','運転','#inspect')
        press('point:A','A','#markers')
        press('tool:down','具を下ろす')
        press('point:B','B','#markers')
        press('tool:up','具を上げる')
        press('point:H','運ぶ','#markers')
        press('tool:align','向きを合わせる')
        press('tool:dump','荷を空ける')
        press('sieveOn','ふるいを起動')
        switched=time.monotonic()
        if warp:
            press('speed:1000','1,000')
            expect(lesson).to_contain_text('建設',timeout=60000)
        else:
            # A whole kg can be read on the HUD. Check actual mass from the autosave.
            page.wait_for_function("JSON.parse(localStorage.getItem('lrfs30.world')).feed>=1")
        end=time.monotonic()
        print(dict(speed=1000 if warp else 1,actions=n,launch_s=end-start,landed_s=end-landed,
                   sieve_s=end-switched,feed_in_last_save=page.evaluate("JSON.parse(localStorage['lrfs30.world']).feed")),flush=True)
        page.close()
    b.close()
