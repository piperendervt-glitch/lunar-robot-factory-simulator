"""Run node tests/view30-scenes.mjs and node build.mjs --qa first."""
import json, subprocess, sys
from pathlib import Path

out = Path('logs/deep30')
scenes = json.loads((out/'view30-cameras.json').read_bytes())
steps = []
for key in sys.argv[1:] or scenes:
    world, camera, run = scenes[key]
    js = """()=>{
        lab.cmd('gPreset:high');lab.cmd('close');lab.cmd('m:base')
        if(!lab.u.clean)lab.cmd('clean')
        lab.u.optics.photo=false
        %s
        Object.assign(lab.u,%s,{mode:'base',snap:true,fov:82})
        lab.adapt(40);lab.adapt(40)
        return [lab.w.t,lab.u.observe,lab.u.walk?.id]
    }""" % (run,json.dumps(camera))
    steps.append(dict(world=world,js=js,shot=key))
for i in range(0,len(steps),5):
    result=subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(steps[i:i+5])],
                          capture_output=True,text=True,check=True)
    print(result.stdout)
    assert 'no console errors' in result.stdout
