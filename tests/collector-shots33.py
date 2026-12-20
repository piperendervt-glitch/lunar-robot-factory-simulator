"""Repeat the 33 field-detail shots using player commands in the QA build.
Run from the project root after node build.mjs --qa. No inventory, vehicle
position, terrain, power or time is injected. The camera uses QA focus.
"""
import json
import os
from pathlib import Path
import subprocess
import sys


def record(steps):
    out = Path('logs/33')
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run([sys.executable, 'tests/shot.py', str(out), json.dumps(steps)],
                   env={**os.environ, 'PW_CHANNEL': 'chrome'}, check=True)


if __name__ == '__main__':
    # One real cut, turn and centered drop from the right of the truck.
    record([
        dict(js="""()=>{lab.render(9);
                 lab.cmd('helm');
                 lab.cmd('clean');
                 lab.cmd('point:A');
                 lab.advance(160);
                 lab.cmd('tool:down');
                 lab.advance(30);
                 lab.cmd('point:B');
                 lab.advance(215);
                 Object.assign(lab.u,{focus:[-1,-6,.42],dist:3.9,az:-.96,alt:.33});
                 lab.u.pan=null;
                 lab.render(9);
                 return lab.w.rovers[0].load}""",
             wait=5200, shot='cut-close'),
        dict(js="""()=>{lab.advance(350);
                 lab.cmd('tool:up');
                 lab.advance(40);
                 lab.cmd('point:H');
                 lab.advance(144);
                 const r=lab.w.rovers[0];
                 Object.assign(lab.u,{focus:[r.x,r.y,.46],dist:4.3,az:2,alt:.41});
                 lab.render(9);
                 return [r.x,r.y,r.load]}""",
             shot='carry-close'),
        dict(js="""()=>{lab.advance(250);
                 lab.cmd('tool:align');
                 lab.advance(92);
                 lab.cmd('tool:dump');
                 lab.advance(65);
                 Object.assign(lab.u,{focus:[-2.7,-1.9,.97],dist:4.6,az:-1.18,alt:.25});
                 lab.render(9);
                 const r=lab.w.rovers[0];
                 return [r.x,r.y,r.load,r.tipping?.air.length,lab.w.raw]}""",
             shot='drop-close'),
        dict(js="""()=>{Object.assign(lab.u,{focus:[-2.7,-1.5,1.34],dist:2,az:-1.33,alt:.15});
                 lab.render(9)}""",
             shot='drop-detail'),
    ])
    # Repeat with the target shifted laterally and compare the forecast.
    record([
        dict(js="""()=>{lab.render(9);
                 lab.cmd('helm');
                 lab.cmd('skipLesson');
                 lab.cmd('point:A');
                 lab.advance(160);
                 lab.cmd('tool:down');
                 lab.advance(30);
                 lab.cmd('point:B');
                 lab.advance(565);
                 Object.assign(lab.u,{focus:[-1,-6,.42],dist:3.9,az:-.96,alt:.33});
                 lab.u.pan=null;
                 lab.render(9);
                 return lab.w.rovers[0].load}""",
             wait=5200),
        dict(js="""()=>{lab.cmd('tool:up');
                 lab.advance(40);
                 lab.cmd('pointForm');
                 document.getElementById('to-x').value=-3.12;
                 document.getElementById('to-y').value=-2.38;
                 lab.cmd('point:xy');
                 lab.advance(415);
                 lab.cmd('tool:align');
                 lab.advance(90);
                 const r=lab.w.rovers[0];
                 Object.assign(lab.u,{focus:[-3.1,-1.96,.99],dist:5.55,az:-1.16,alt:.27});
                 lab.render(9);
                 return [r.x,r.y,r.load,r.tipping?.air.length,lab.w.raw,r.spilled]}""",
             shot='spill-forecast'),
        dict(js="""()=>{lab.cmd('tool:dump');
                 lab.advance(76);
                 lab.render(9);
                 const r=lab.w.rovers[0];
                 return [r.x,r.y,r.load,r.tipping?.air.length,lab.w.raw,r.spilled]}""",
             shot='spill-air'),
        dict(js="""()=>{lab.advance(70);
                 Object.assign(lab.u,{focus:[-3.2,-2.15,.55],dist:4.5,az:-1.27,alt:.3});
                 lab.render(9);
                 const r=lab.w.rovers[0];
                 return [r.x,r.y,r.load,r.tipping?.air.length,lab.w.raw,r.spilled]}""",
             shot='spill-ground'),
    ])
    # Original comparison framing, ridge and high views of the ring join.
    record([
        dict(js="""()=>{Object.assign(lab.u,{pan:null,focus:[-3.44,-1.42,2.48],alt:.19,dist:42});
                 lab.render(9)}""",
             wait=12300, shot='terrain-after'),
        dict(js="""()=>{lab.cmd('clean');
                 lab.render(9)}""",
             shot='terrain-surface'),
        dict(js="""()=>{Object.assign(lab.u,{focus:[31,-13,.3],dist:48,az:.84,alt:.146});
                 lab.render(9)}""",
             shot='terrain-ridge'),
        dict(js="""()=>{Object.assign(lab.u,{focus:[0,0,0],dist:1480,az:2.35,alt:.79});
                 lab.render(9)}""",
             shot='terrain-wide'),
        dict(js="""()=>{Object.assign(lab.u,{focus:[0,0,0],dist:4100,az:0,alt:1.37});
                 lab.render(9)}""",
             shot='terrain-orbit'),
    ])
