"""Render the combined stress fixture. Run node tests/perf31.mjs first."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path("logs/perf31")
prefix = sys.argv[1] if len(sys.argv) > 1 else "latest"
qa = Path(os.getenv("QA_HTML", "play/qa.html")).resolve().as_uri()
with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv("PW_CHANNEL", "chrome"),
                                 args=["--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, offline=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(qa + "?manual")
    page.wait_for_function("()=>!!window.lab", timeout=90000)
    page.evaluate("""w=>{
      lab.cmd('close')
      for(const k of Object.keys(lab.w))delete lab.w[k]
      Object.assign(lab.w,w)
      lab.cmd('m:base')
      lab.render(9)
      lab.cmd('gPreset:high')
      lab.cmd('close')
      lab.u.graphics.cap=0
      Object.assign(lab.u,{focus:[16,-39,1.3],az:.54,alt:.615,dist:104,snap:true,mode:'base'})
      lab.adapt(40)
      lab.adapt(40)
    }""", json.loads((root/"base.json").read_bytes()))
    assert not errors, errors
    result = page.evaluate("""n=>{
      const gl=document.querySelector('#surface').getContext('webgl2')
      const gpu=gl.getExtension('WEBGL_debug_renderer_info')
      const pixels=new Uint8Array(4)
      const ms=[],clock=lab.w.t
      let counts
      for(let i=-8;i<n;i++){
        const start=performance.now()
        counts=lab.benchmark(0)
        if(counts.skip)throw Error('capped')
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const elapsed=performance.now()-start
        if(gl.getError())throw Error('readback failed')
        if(i>=0)ms.push(elapsed)
      }
      if(lab.w.t!==clock)throw Error('unexpected clock change')
      ms.sort((a,b)=>a-b)
      return {gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),quality:lab.u.graphics.level,
        calls:counts.calls,triangles:counts.triangles,n,mean:ms.reduce((a,b)=>a+b)/n,
        p50:ms[n>>1],p95:ms[Math.ceil(n*.95)-1],ms}
    }""", int(os.getenv("PERF_FRAMES", "40")))
    assert not errors, errors
    assert result["quality"] == "high" and result["triangles"] > 0
    result["chrome"] = browser.version
    print(result, flush=True)
    (root/(prefix+"-chrome.json")).write_text(json.dumps(result, indent=2), encoding="utf8")
    browser.close()
