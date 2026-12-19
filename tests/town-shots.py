"""Run node tests/town-scenes.mjs and node build.mjs --qa before capture."""
import json, subprocess, sys
from pathlib import Path

out = Path('logs/town27')
steps = []

def scene(name, focus, az, alt, dist, use=None, extra=''):
    camera = dict(az=az, alt=alt, dist=dist, mode='base', snap=True, focus=focus)
    js = """()=>{
      lab.cmd('gPreset:high');lab.cmd('close');lab.cmd('m:base')
      if(!lab.u.clean)lab.cmd('clean')
      lab.u.optics.photo=false
      Object.assign(lab.u,%s)
      %s
      lab.adapt(40);lab.adapt(40)
      return [lab.w.t,lab.u.exposure?.ev]
    }""" % (json.dumps(camera),extra)
    if len(sys.argv)==1 or name in sys.argv[1:]:
        steps.append(dict(world=use or name, js=js, shot=name))

scene('hangar',[8,-14,1.65],1.975,.267,8.24)
scene('store',[8,-14,1.72],1.319,.18,7.71)
scene('tower',[6.3,-14,6.25],2.258,.136,23.42)
scene('folded',[-9,-25,1.93],2.285,.38,4.86)
scene('inflated',[-9,-25,2.81],2.285,.29,5.99)
scene('linked',[-5,-25,2.64],2.81,.46,10.49)
scene('inside',None,-1.535,.111,2,extra="""
    const id=lab.w.habitats[0].id
    lab.cmd('walk:'+id)
    Object.assign(lab.u,{az:-1.535,alt:.111,fov:84})
""")
if len(sys.argv)==1 or 'tour' in sys.argv:
    for world in ['inside','reported-tour']:
        steps.append(dict(world=world,js="""()=>{
         if(lab.u.clean)lab.cmd('clean')
         const [first,tunnel]=lab.w.habitats
         lab.cmd('rooms:'+first.id)
         const entry=document.querySelector('[data-key="walk:'+first.id+'"]')
         if(!entry || entry.disabled)throw Error('Walk unavailable')
         entry.click()
         lab.adapt(.1)
         if(lab.u.walk.id!==first.id)throw Error('Missing start')
         dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
         for(let i=0;i<8;i++)lab.adapt(.2)
         dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
         if(lab.u.walk.id!==tunnel.id)throw Error('Could not enter tunnel')
         lab.cmd('resetCam')
         lab.adapt(.1)
         if(lab.u.walk||lab.u.observe)throw Error('Could not leave')
         return 'entry, open hatch, exit OK'
        }"""))
for i in range(0,len(steps),6):
    result=subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(steps[i:i+6])],
                          capture_output=True,text=True,check=True)
    print(result.stdout)
    assert 'no console errors' in result.stdout

