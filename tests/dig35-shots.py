"""Capture one cut and a hopper drop. Only the camera is set by QA."""
import json
import os
from pathlib import Path
import subprocess
import sys

out = Path('logs/35/dig')
out.mkdir(parents=True, exist_ok=True)

def shot(name, operation, focus=(-1.1, -5.15, .36), distance=4.6, azimuth=-1.0, altitude=.65):
    camera = dict(pan=None, focus=focus, dist=distance, az=azimuth, alt=altitude)
    js = """()=>{%s
        Object.assign(lab.u, %s)
        lab.render(9)
        const r=lab.w.rovers[0]
        return [lab.w.t,r.x,r.y,r.cutDepth,r.load,r.overflowKg,r.tipping?.air.length,lab.w.raw]
    }""" % (operation, json.dumps(camera))
    return dict(js=js, shot=name, wait=1200)

steps = [
    shot('before', "lab.render(9);lab.cmd('helm');lab.cmd('clean');"),
    shot('cut', "lab.cmd('collect');lab.advance(235);"),
    shot('full', 'lab.advance(160);'),
    shot('drop', "lab.cmd('unload');lab.advance(358);", (-2.7, -1.9, 1.04), 4.35, -1.15, .34),
    shot('after', 'lab.advance(100);'),
    shot('hopper', '', (-2.7, -1.8, 1.25), 3.1, -.75, .49),
    shot('sun-before', """lab.cmd('pointForm')
        document.getElementById('to-x').value=-1
        document.getElementById('to-y').value=-7
        lab.cmd('point:xy')
        lab.advance(410)
        if(!lab.u.clean)lab.cmd('clean')
    """, (-.32,-8.3,.42), 4.8),
    shot('sun-cut', "lab.cmd('collect');lab.advance(252);", (-.32,-8.3,.42), 4.8),
    shot('sun-after', "lab.advance(360);lab.cmd('unload');lab.advance(840);", (-.32,-8.3,.42), 4.8),
]
subprocess.run([sys.executable, 'tests/shot.py', str(out), json.dumps(steps)],
               env={**os.environ, 'PW_CHANNEL':'chrome'}, check=True)
