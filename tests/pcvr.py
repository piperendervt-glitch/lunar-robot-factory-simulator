"""Exercise the seated stereo preview without a headset, after node build.mjs --qa."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv("PW_CHANNEL", "msedge"),
                                 args=["--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(Path("play/qa.html").resolve().as_uri() + "?manual")
    page.wait_for_function("()=>!!window.lab")
    result = page.evaluate("""()=>{
        lab.plan()
        for(const id of ['level:realistic','launch'])document.querySelector('[data-key="'+id+'"]').click()
        lab.render(9)
        lab.cmd('gPreset:vr')
        lab.cmd('close')
        lab.cmd('pilot')
        lab.cmd('pilotApply')
        lab.run(3)
        lab.cmd('viewMode:C')
        lab.cmd('stereo')
        dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
        lab.run(6)
        lab.render()
        const canvas=Array.from(document.querySelectorAll('canvas')).find(c=>c.width===1280&&c.height===720)
        const gl=canvas.getContext('webgl2')
        const rgb=new Uint8Array(1280*720*4)
        gl.readPixels(0,0,1280,720,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
        const left=new Set(),right=new Set()
        let different=0
        for(let y=0;y<720;y+=4)for(let x=0;x<640;x+=4){
           const i=4*(1280*y+x)
           left.add(rgb[i])
           right.add(rgb[i+4*640])
           if(rgb[i]!==rgb[i+4*640])different++
        }
        // Timing is CPU-side work and submission, not a headset refresh rate.
        const values=[]
        let t=performance.now()
        for(let i=0;i<252;i++){
           const start=performance.now()
           lab.benchmark(1/72,t+=1000/72)
           if(i>=36)values.push(performance.now()-start)
        }
        values.sort((x,y)=>x-y)
        return {left:left.size,right:right.size,different,n:values.length,
          ms50:values[107],ms95:values[205],peak:values.at(-1),simulated:lab.w.t,
          mode:lab.u.remote.mode,stereo:lab.u.remote.stereo,frames:lab.u.remote.obs.fps,
          preset:lab.u.graphics.preset,residuals:lab.w.teleop.errors.length}
    }""")
    browser.close()
    assert not errors, errors
    assert result["left"] > 8 and result["right"] > 8 and result["different"] > 10, result
    assert result["mode"] == "C" and result["stereo"] and result["preset"] == "vr", result
    assert result["frames"] == 10 and result["residuals"] > 0, result
    assert abs(result["simulated"] - 12.5) <= 1 / 30 + 1e-8, result
    print("PASS distinct stereo views, 10 Hz observations at a simulated 72 Hz display cadence", result)
