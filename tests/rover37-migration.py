"""Resume real version 31–33 campaigns in isolated, offline production tabs."""
from pathlib import Path
import json, subprocess
from playwright.sync_api import sync_playwright, expect

url = Path("play/LunarRobotFactorySimulator.html").resolve().as_uri()
cases = [
    (31, "range36/pass/intro-battery/blocked"),
    (31, "range36/pass/intro/caught"),
    (32, "rover37/pass/intro/adit0"),
    (32, "rover37/pass/intro/caught"),
    (33, "rover38/service/intro/adit0"),
    (33, "rover38/mission/intro/caught"),
]

# Capture the first successful write, before the running clock can draw power.
# An oversized JSON write can fail. The game retries with a packed string.
watch = """{
    const store=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
        store.call(this,key,value)
        if(key==='lrfs40.world')window.firstSave??=value
    }
}"""
reader = """
import {readFileSync} from 'node:fs'
import {loadMission} from './src/save.mjs'
const data=readFileSync(0,'utf8')
const {world:w,source}=loadMission(key=>key==='lrfs40.world'?data:null)
console.log(JSON.stringify({source,v:w.v,t:w.t,credits:w.credits,span:w.span,paid:w.accounts.paid,
    expedition:w.ryugu??null,kit:w.equipment.surveyPack,reward:w.economy.contracts.ryLaunch,
    rovers:w.rovers.map(({spec,kwh,inside,autoCharge})=>({spec,kwh,inside,autoCharge}))}))
"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome",args=["--enable-webgl","--ignore-gpu-blocklist"])
    for version,old in cases:
        source=Path("logs",old+".json").read_text(encoding="utf8")
        base=json.loads(source)
        assert base["v"]==version
        if old.endswith('/adit0'):
            parked=base["rovers"][0]
            assert not parked.get("goal") and parked["v"]==0 and 0<parked["kwh"]<parked["spec"]["pack"]
        page=browser.new_page(offline=True,locale="ja-JP",viewport={"width":1280,"height":720})
        # Restoring the surveyed terrain and packing an 861-day mission are synchronous.
        page.set_default_timeout(120000)
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.add_init_script(watch)
        # This run works the single controls, so windows open on that side.
        page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        page.goto(url)
        original=[f"lrfs{version}.world",source]
        page.evaluate("([key,s])=>localStorage.setItem(key,s)",original)
        for attempt in range(2):
            page.reload()
            page.locator('[data-key="resume"]:visible').first.click()
            expect(page.locator("#game")).to_be_visible()
            result=page.evaluate("""([key,s])=>{
                const newer=localStorage.getItem('lrfs40.world')
                return {original:localStorage.getItem(key)===s,
                        migrated:localStorage.getItem('lrfs40.migrated39'),
                        format:newer?.[0],size:newer?.length}
            }""",original)
            print(old,attempt,result,flush=True)
            assert result["original"] and result["migrated"]=="true" and result["size"]
            if not attempt:
                data=page.evaluate("window.firstSave")
                saved=json.loads(subprocess.run(["node","--input-type=module","-e",reader],
                    input=data.encode("utf8"),stdout=subprocess.PIPE,check=True).stdout)
                assert saved["source"]==saved["v"]==40 and saved["t"]==base["t"]
                assert saved["kit"]==0 and saved["reward"]==108 and saved["expedition"] is None
                assert saved["paid"]==base["accounts"]["paid"] and saved["credits"]==base["credits"]
                if version==33:
                    assert saved.get("span")==base.get("span")
                assert len(saved["rovers"])==len(base["rovers"])
                for before,after in zip(base["rovers"],saved["rovers"]):
                    assert after["kwh"]==before.get("kwh",1.2) and after["inside"]==before.get("inside",293)
                    assert after["autoCharge"]==before.get("autoCharge",True)
                    if version>=32:
                        assert after["spec"]==before["spec"]
                print("kWh at migration",[r["kwh"] for r in saved["rovers"]],flush=True)
            page.locator('#tabs [data-key="fleet"]').click()
            expect(page.locator('#modal [data-section=rover2]')).to_be_visible()
            assert not errors,errors
        page.close()
    browser.close()
print("PASS Chrome 31, 32 and 33 to 40, original and stored charge preserved, resumed twice")
