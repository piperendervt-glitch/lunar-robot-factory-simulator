"""Invoke tests/shot.py with actual campaign snapshots and the ordinary construction controls."""
import json
import subprocess
import sys
from pathlib import Path

folder = Path('logs/lines26')
folder.mkdir(parents=True, exist_ok=True)
for source, dest in [('tower','planning'),('autoTon','operating')]:
    w = json.loads(Path('logs/logistics26/intro-'+source+'.json').read_text(encoding='utf-8'))['w']
    (folder/(dest+'.json')).write_text(json.dumps(w), encoding='utf-8')

steps=[
    dict(world='planning',js="""()=>{
      if(!document.documentElement.lang.startsWith('ja')&&!document.querySelector('#tabs').innerText.includes('基地')) lab.cmd('lang')
      lab.cmd('category:logistics')
      document.querySelector('[data-key="route:rope"]').click()
      Object.assign(lab.u,{alt:1.17,az:0,dist:35,focus:[15,-6,0]})
      for (const p of ['dock',[5.5,-11],[22,-13]]){
        if(p==='dock')lab.cmd('routePoint:dock')
        else {
          document.querySelector('#routeX').value=p[0]
          document.querySelector('#routeY').value=p[1]
          lab.cmd('routePoint:coords')
        }
      }
      document.querySelector('.routeOpts input[name="core"]').click()
      lab.adapt()
      return [lab.u.lineDraft,lab.u.linePreview.err]
    }""",shot='drawing'),
    dict(js="""()=>{lab.cmd('routeLay');lab.adapt();return lab.w.lineWork}""",shot='quoted'),
    dict(world='operating',js="""()=>{delete lab.u.focus;lab.cmd('fleet');return document.querySelector('#modal').innerText.slice(0,500)}""",shot='logistics-map'),
    dict(js="""()=>{document.querySelector('#modal .fleetRows').scrollIntoView({block:'start'})}""",shot='dispatch'),
    dict(js="""()=>{lab.cmd('production');document.querySelector('#modal .fleetRows').scrollIntoView({block:'center'})}""",shot='flows'),
    dict(js="""()=>{lab.cmd('power');document.querySelector('.powerAdvanced > summary').click();document.querySelector('[data-key^="grid:"]').scrollIntoView({block:'center'})}""",shot='grid'),
    dict(js="""()=>{lab.cmd('schedule');lab.adapt()}""",shot='shifts'),
    dict(js="""()=>{lab.cmd('close');lab.cmd('locate:line:'+lab.w.lines[1].id);lab.adapt()}""",shot='selection')
]
p=subprocess.run([sys.executable,'tests/shot.py',str(folder),json.dumps(steps)],capture_output=True,text=True)
print(p.stdout,p.stderr)
assert p.returncode==0 and 'no console errors' in p.stdout

