"""Run after the Intro machine campaign, machine-scenes and the QA build."""
import json
import subprocess
import sys


def view(shot, world, focus, az, alt, dist):
    camera = dict(focus=focus, az=az, alt=alt, dist=dist, snap=True)
    return dict(shot=shot, world=world, js="""()=>{
        lab.cmd('gPreset:ultra')
        if(!lab.u.clean)lab.cmd('clean')
        lab.u.optics.photo=false
        Object.assign(lab.u,%s)
        lab.adapt(40);lab.adapt(40)
        return [lab.w.t,lab.w.sun.vis,lab.w.metal.job?.stage,lab.u.exposure?.ev]
    }""" % json.dumps(camera))


steps = [
    view('motor', 'inspection', [-8.884, -1.12, 1.145], .31, .17, .635),
    view('rack-day', 'rack-day', [-10.74, -1.08, 2.60], -.27, .08, 1.32),
    view('rack-night', 'rack-night', [-10.74, -1.08, 2.60], -.27, .08, 1.32),
    view('rack-full', 'rack-full', [-10.25, -1.08, 1.51], -.39, .09, 5.33),
    view('pair', 'pair', [-3.12, -4.84, .435], 1.07, .34, 4.35),
    view('furnace', 'furnace', [1, 1, 1.50], 1.19, .49, 2.41),
]
if len(sys.argv) > 1:
    steps = [s for s in steps if s['shot'] in sys.argv[1:]]
subprocess.run([sys.executable, 'tests/shot.py', 'logs/machine23', json.dumps(steps)], check=True)
