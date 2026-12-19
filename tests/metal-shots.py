"""Run node tests/metal-scenes.mjs, build the QA page, then run this file."""
import json
import subprocess
import sys


def shot(world,focus,az,alt,dist):
    camera=dict(focus=focus, az=az, alt=alt, dist=dist, snap=True)
    return dict(world=world, shot=world, js="""()=>{
      lab.cmd('gPreset:ultra')
      if(!lab.u.clean)lab.cmd('clean')
      lab.u.optics.photo=false
      Object.assign(lab.u,%s)
      lab.adapt(40);lab.adapt(40)
      return [lab.w.t,lab.w.metal.job?.stage,lab.u.exposure?.ev]
    }"""%json.dumps(camera))


steps=[
    shot('furnace',[-4.15,-1.93,2.055],.19,.25,2.06),
    shot('cast',[-3.91,-1.96,2.035],.075,.22,1.56),
    shot('print',[-5.63,-1.93,2.02],.36,.32,1.27),
    shot('beam',[.77,0,.65],2.51,.46,3.19),
    shot('wheel',[3.23,-3.97,.49],2.61,.21,3.18),
]
for world,name,cmd,anchor in [('unlocks','unlocks','goals','metalRoad'),('furnace','metal-flow','metals:0','metalFlow')]:
    steps.append(dict(world=world,shot=name,viewport=[1440,1540 if name=='unlocks' else 960],js="""()=>{
        if(document.documentElement.lang!=='ja')lab.cmd('lang')
        lab.cmd('%s')
        if('%s'==='metalFlow')document.getElementById('metalFlow').scrollIntoView({block:'start'})
    }"""%(cmd,anchor)))
if len(sys.argv)>1:
    steps=[s for s in steps if s['shot'] in sys.argv[1:]]
subprocess.run([sys.executable,'tests/shot.py','logs/metal21',json.dumps(steps)],check=True)
