"""Render after the intro campaign and node build.mjs --qa."""
import json
import subprocess
import sys


def shot(name, focus, az, alt, dist, world=None, clean=True, quality='ultra'):
    camera = dict(focus=focus, az=az, alt=alt, dist=dist, snap=True)
    return dict(world=world or name, shot=name, js="""()=>{
      lab.cmd('gPreset:%s')
      if(lab.u.clean!==%s)lab.cmd('clean')
      lab.u.optics.photo=false
      Object.assign(lab.u,%s)
      lab.adapt(40);lab.adapt(40)
      return [lab.w.t,lab.w.metal.job?.stage,lab.u.exposure?.ev]
    }""" % (quality, json.dumps(clean), json.dumps(camera)))


steps = [
    shot('glass', [-7.393, -1.999, 2.055], -.169, .184, 1.38, 'pour'),
    shot('fiber', [-7.03, -2.118, 2.07], .19, .08, .98),
    shot('coat', [-8.12, -1.982, 2.05], -.22, .05, 1.37),
    shot('power', [4.79, 1.82, 1.99], -.13, .33, 10.11),
    shot('reflector', [5, -1, 2.36], .97, .11, 6.46, 'relay'),
    shot('ice', [28, -42, -2.10], 1.51, .43, 5.5, 'mining'),
]
if len(sys.argv)>1:
    steps = [s for s in steps if s['shot'] in sys.argv[1:]]
subprocess.run([sys.executable, 'tests/shot.py', 'logs/glass22', json.dumps(steps)], check=True)
