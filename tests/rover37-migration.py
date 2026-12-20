"""Resume real version 31 campaigns in isolated, offline production tabs."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect

url = Path("play/LunarRobotFactorySimulator.html").resolve().as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome",args=["--enable-webgl","--ignore-gpu-blocklist"])
    for old in ["intro-battery/blocked","intro/caught"]:
        source=Path("logs/range36/pass",old+".json").read_text(encoding="utf8")
        base=json.loads(source)
        assert base["v"]==31
        page=browser.new_page(offline=True,locale="ja-JP",viewport={"width":1280,"height":720})
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(url)
        page.evaluate("s=>localStorage.setItem('lrfs31.world',s)",source)
        for attempt in range(2):
            page.reload()
            page.locator('[data-key="resume"]:visible').first.click()
            expect(page.locator("#game")).to_be_visible()
            result=page.evaluate("""s=>{
                const newer=localStorage.getItem('lrfs32.world')
                return {original:localStorage.getItem('lrfs31.world')===s,
                        migrated:localStorage.getItem('lrfs32.migrated31'),
                        format:newer?.[0],size:newer?.length}
            }""",source)
            print(old,attempt,result,flush=True)
            assert result["original"] and result["migrated"]=="true" and result["size"]
            page.locator('#tabs [data-key="fleet"]').click()
            expect(page.locator('#modal [data-section=rover2]')).to_be_visible()
            assert not errors,errors
        page.close()
    browser.close()
print("PASS Chrome 31 to 32, original preserved and resumed twice")
