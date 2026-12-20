"""Chrome QA. Check drive controls, map choices and the three power views."""
import json
import os
from pathlib import Path
import subprocess
import sys

out = Path('logs/34/surface')
out.mkdir(parents=True, exist_ok=True)
steps = [dict(js="""()=>{
 if(document.documentElement.lang!=='ja')lab.cmd('lang')
 lab.render(9)
 window.audit=()=>{
  lab.render()
  const scope=lab.modal?'#modal':'#game', issues=[]
  for(const el of document.querySelectorAll(scope+' button')){
   const box=el.getBoundingClientRect()
   if(!box.width||!box.height||el.disabled)continue
   if(box.x< -1||box.right>innerWidth+1)issues.push([el.dataset.key,'clipped',box.x,box.right])
   if(!lab.modal&&el.closest('#lesson,#action,#tabs,#tools,#mini')){
    const top=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)
    if(!el.contains(top))issues.push([el.dataset.key,'blocked',top?.id||top?.tagName])
   }
  }
  for(const el of document.querySelectorAll(lab.modal?'#modal .modal,.energy':'#lesson,#action,#tabs')){
   if(el.scrollWidth>el.clientWidth+1)issues.push([el.id,'overflow',el.scrollWidth-el.clientWidth])
  }
  if(issues.length)throw Error(JSON.stringify([lab.modal,innerWidth,innerHeight,issues]))
  return [lab.modal||'drive',innerWidth,innerHeight]
 }
 window.noPracticePoints=()=>{
  for(const scope of ['#markers','#mini','#modal','#action'])for(const key of ['A','B']){
   if(document.querySelector(scope+' [data-key="point:'+key+'"]')) throw Error('Retained '+key+' in '+scope)
  }
  if(!document.querySelector('#mini [data-key="point:H"]'))throw Error('Missing intake')
 }
}"""), dict(drag=[431,312,436,330]), dict(click='#markers [data-key="inspect:rover:0"]'),
         dict(click='#inspect [data-key="helm"]', js='()=>lab.render()')]

for w, h in [(390,844),(320,600),(844,390),(853,480),(1024,600),(1280,720)]:
    steps.extend([
        dict(viewport=[w,h],js='()=>audit()',shot=f'drive-{w}'),
        dict(click='#stats [data-key="power"]',js='()=>audit()',shot=f'now-{w}'),
        dict(click='#modal .powerTabs [value=day]',js='()=>audit()',shot=f'day-{w}'),
        dict(click='#modal .powerTabs [value=wiring]',js='()=>audit()',shot=f'wiring-{w}'),
        dict(click='#modal .powerAdvanced > summary',js='()=>audit()'),
        dict(click='#modal [data-key=schedule]',js='()=>audit()'),
        dict(click='#modal [data-key=close]'),
    ])
steps.extend([
    dict(viewport=[320,600],click='#action [data-key="point:A"]',js='()=>{lab.advance(160);return audit()}',shot='lower-320'),
    dict(click='#action [data-key="tool:down"]',js='()=>{lab.advance(30);return audit()}',shot='cut-320'),
    dict(viewport=[844,390],click='#action [data-key="point:B"]',js='()=>{lab.advance(565);return audit()}',shot='lift-844'),
    dict(viewport=[1280,720],click='#lesson [data-key=skipLesson]',js='()=>{lab.render();noPracticePoints()}',shot='skipped'),
    dict(click='#action [data-key=pointForm]',js='()=>{noPracticePoints();audit()}',shot='point'),
    dict(click='#modal [data-key=close]'),
    dict(js="()=>{lab.cmd('lang');return audit()}",shot='drive-en'),
    dict(click='#stats [data-key="power"]',js='()=>audit()',shot='now-en')
])
subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(steps)],check=True,
               env={**os.environ,'PYTHONUTF8':'1','PW_CHANNEL':'chrome'})
