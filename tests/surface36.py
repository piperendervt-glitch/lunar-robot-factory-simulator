"""Chrome camera comparisons with tests/shot.py. No fabricated payloads or terrain."""
import json
import os
from pathlib import Path
import subprocess
import sys

out = Path('logs/surface36')
out.mkdir(parents=True, exist_ok=True)
old = '--old' in sys.argv


def step(name, code, check='true', wait=650):
    js = """()=>{
        %s
        lab.adapt()
        const {x,y,cutDepth,load,overflowKg,spilled}=lab.w.rovers[0]
        const dz=lab.w.terrain.dz,heights=Object.values(dz)
        const raw=lab.w.raw
        if(!(%s))throw new Error('Unexpected load or terrain in %s')
        return {x,y,cutDepth,load,overflowKg,spilled,raw,low:Math.min(0,...heights),
          high:Math.max(0,...heights),probe:dz[-11-52*524288]||0}
    }""" % (code, check, name)
    return dict(js=js, shot=('old-' if old else '')+name, wait=wait)


def capture(steps):
    env = {**os.environ, 'PW_CHANNEL': 'chrome'}
    if old:
        env['QA_HTML'] = 'logs/before36/qa.html'
    subprocess.run([sys.executable, 'tests/shot.py', str(out), json.dumps(steps)], env=env, check=True)


start = """
lab.render(9)
lab.cmd('helm')
lab.adapt()
if(document.documentElement.lang!=='ja')lab.cmd('lang')
const {x:X,y:Y,z:Z}=lab.u.subject
window.originalView=[X,Y,Z]
lab.u.focus=window.originalView
"""
close = "Object.assign(lab.u,{az:-1,alt:.65,dist:4.6,focus:[-1.1,-5.15,.36]})"
steps = [
    step('before', start, 'load===0&&!heights.length'),
    step('working', "lab.cmd('collect');lab.advance(235)", 'cutDepth>0&&load>0&&load<200'),
    step('scoop', "lab.cmd('clean');"+close),
    step('feed', "lab.advance(3)", 'cutDepth>0&&load>110'),
    step('full', "lab.advance(197)", 'load===200&&overflowKg>0'),
    step('trench', "lab.cmd('unload');lab.advance(650)", 'raw===200&&!load'),
    step('after', """lab.cmd('clean')
        Object.assign(lab.u,{az:.4,alt:.7,dist:9,focus:window.originalView})"""),
    step('base-map', "lab.atlas.toggle(true);document.querySelector('[data-atlas=\"0\"]').click()", wait=1400),
]
if not old:
    steps.append(step('earthwork-map', "document.querySelector('[data-atlas=soil]').click()", wait=1400))
    steps.append(step('depth', """
        lab.atlas.focus({x:-1.1,y:-5.2},10)
        lab.adapt()
        const c=document.querySelector('#mini canvas'),b=c.getBoundingClientRect()
        c.dispatchEvent(new PointerEvent('pointermove',{clientX:b.x+b.width/2,clientY:b.y+b.height/2}))
        if(!document.querySelector('#mini output').textContent.includes('12.3 cm'))
          throw new Error(document.querySelector('#mini output').textContent)
        """, '!lab.w.rovers[0].goal', wait=1500))
capture(steps)


def drive(y):
    return """lab.cmd('pointForm')
        document.getElementById('to-x').value=-1
        document.getElementById('to-y').value=%s
        lab.cmd('point:xy')
        lab.advance(1800)
    """ % y


capture([
    step('lane', start+"""lab.cmd('clean')
        Object.assign(lab.u,{az:-1,alt:.76,dist:9,focus:[-1,-6.8,.16]})"""),
    step('ridges', "lab.cmd('tool:down');lab.advance(90);"+drive(-8), 'load===200&&overflowKg>20'),
    step('spill', """lab.cmd('tool:up');lab.advance(100)
        lab.cmd('tool:dump');lab.advance(350)
        """+drive(-11), '!load&&spilled>199&&!raw'),
])
