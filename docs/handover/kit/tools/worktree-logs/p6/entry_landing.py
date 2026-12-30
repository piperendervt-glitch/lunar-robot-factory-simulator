"""Shuttle variant of ../entry.py. List page names in the order to open.

python logs/m1/entry_landing.py qa-main51.html qa.html
Click to entered / ready uses the two waits in the original. Additional
milestones are elapsed seconds from the DOM click, and can overlap.
"""
import json
import os
from pathlib import Path
import statistics
import subprocess
import sys
import threading
import time

import psutil
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
os.environ['PP_WORK'] = ROOT.name
sys.path.insert(0, str(ROOT.parent))
import pp

FAKE = ROOT / 'tests/fake-headset.js'
SMI = ['nvidia-smi', '--query-gpu=utilization.gpu', '--format=csv,noheader,nounits']


def baseline():
    return max(float(s) for s in subprocess.check_output(SMI, text=True).splitlines())


class Smi:
    """Median GPU utilization during a timed portion of a visit."""
    def __enter__(self):
        self.samples = []
        self.process = subprocess.Popen(SMI + ['-lms', '200'], stdout=subprocess.PIPE, text=True)

        def read():
            for s in self.process.stdout:
                if s.strip().isdigit():
                    self.samples.append(int(s))
        self.reader = threading.Thread(target=read, daemon=True)
        self.reader.start()
        return self

    def __exit__(self, *args):
        self.process.terminate()
        self.process.wait()
        self.reader.join()
        self.process.stdout.close()

    @property
    def value(self):
        return statistics.median(self.samples) if self.samples else None


MILESTONES = r"""()=>{
 const gl=WebGL2RenderingContext.prototype,marks=window.m1Entry={links:0,indexBytes:0}
 let press
 const elapsed=()=>+(0.001*(performance.now()-press)).toFixed(3)
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-key="trial:vr"]'))marks.press=press=performance.now()
 },true)
 const observe=(k,f)=>{
  const method=gl[k]
  gl[k]=function(...args){
   const ret=method.apply(this,args)
   if(press)f.call(this,ret,...args)
   return ret
  }
 }
 observe('linkProgram',()=>{
  marks.links++
  marks.firstLink??=elapsed()
  marks.lastLink=elapsed()
 })
 observe('getProgramParameter',(ret,p,k)=>{if(ret&&k===0x91b1)marks.lastKHR=elapsed()})
 observe('bufferData',function(ret,target,array){
  if(target!==this.ELEMENT_ARRAY_BUFFER)return
  marks.firstIndex??=elapsed()
  marks.lastIndex=elapsed()
  marks.indexBytes+=array.byteLength??array
 })
 const watch=setInterval(()=>{
  if(!press)return
  if(fakeHeadset.frames)marks.firstXR??=elapsed()
  if(lab.trial.view)marks.view??=elapsed()
  if(lab.trial.inside?.door.room==='cabin')marks.seated??=elapsed()
  if(lab.trial.entered&&lab.trial.ready)clearInterval(watch)
 },25)
}"""


def measure(page):
    idle = baseline()
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', headless=True, args=pp.ARGS)
        p = b.new_page(viewport=dict(width=1600, height=850), locale='ja-JP')
        p.set_default_timeout(400000)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)[:300]))
        p.add_init_script('window.fakeLayers=true')
        p.add_init_script(path=str(FAKE))
        p.add_init_script('Object.assign(fakeHeadset,{width:2064,height:2208,rate:0})')
        p.goto((ROOT / 'play' / page).as_uri() + '#arrival', wait_until='commit')
        pp.boost()
        button = p.locator('[data-key="trial:vr"]')
        button.wait_for()
        p.evaluate(MILESTONES)
        p.wait_for_timeout(1500)
        with Smi() as smi:
            psutil.cpu_percent(interval=None)
            t0 = time.perf_counter()
            button.click()
            p.wait_for_function('()=>lab.trial.entered')
            t1 = time.perf_counter()
            p.wait_for_function('()=>lab.trial.entered&&lab.trial.ready')
            t2 = time.perf_counter()
            load = psutil.cpu_percent(interval=None)
        stats = p.evaluate("""()=>{
          const T=lab.trial,i=T.view.renderer.info,gl=fakeHeadset.gl
          return {programs:i.programs.length,geometries:i.memory.geometries,
           gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
           landing:!!T.trial.frame.arrival,room:T.inside?.door.room,guide:!!T.u.helmet.guide,marks:m1Entry,
           scanSeconds:performance.getEntriesByName('scan materials ready').map(m=>(m.startTime-m1Entry.press)/1000)}
        }""")
        print(json.dumps(dict(page=page, entered=round(t1-t0, 3), ready=round(t2-t0, 3),
                              pc=load, gpuBefore=idle, otherWork=idle>30, gpuBusy=smi.value,
                              errors=errors, **stats)), flush=True)
        b.close()
        assert stats['landing'] and stats.get('room') == 'cabin' and not errors, stats


if __name__ == '__main__':
    for page in sys.argv[1:]:
        measure(page)
