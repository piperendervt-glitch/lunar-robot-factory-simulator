"""Chrome, QA clock only. All commands and choices go through visible controls."""
from pathlib import Path
import sys,subprocess,json,os
out=Path(os.getenv('QA_FIELD_DIR','logs/33'))
out.mkdir(exist_ok=True,parents=True)
steps=[]
def snap(label, extra=''):
    steps.append(dict(js="""()=>{"""+extra+""";lab.render()
    const v=lab.w.rovers[0]
    return [document.querySelector('#lesson').innerText,lab.w.t,v.x,v.y,v.load,v.lift,lab.w.raw,lab.w.feed,lab.w.delivered]}""",shot=label))
def click(name,scope=''):
    steps.append(dict(click=scope+' [data-key="'+name+'"]:visible',js='lab.render()'))
def lesson(n,word,extra=''):
    snap('lesson-%02d'%n,extra+""";lab.render()
    if(lab.lesson.step+1!=="""+str(n)+"""||!document.querySelector('#lesson').innerText.includes('"""+word+"""'))throw Error(document.querySelector('#lesson').innerText+' @ '+lab.w.t)""")
    # Use a real minute once, so the timed glossary cards expire too.
    # Exercise the remaining thresholds with the HUD clock alone.
    if n==1:
        steps.append(dict(wait=60050))
    steps.append(dict(js="()=>checkIdleHint()",shot='hint-%02d'%n if n in (1,14,17) else None))
def wait(until,max_s=90):
    steps.append(dict(js="""()=>{const start=lab.w.t;const v=lab.w.rovers[0];let n=0
    while(!("""+until+""")&&n++<"""+str(max_s*10)+""")lab.run(.1)
    if(!("""+until+"""))throw Error('No progress '+JSON.stringify([lab.w.t,v.x,v.y,v.load,v.goal,v.lift,v.stalled]))
    lab.render()}"""))
steps.append(dict(js="""()=>{
 if(document.documentElement.lang!=='ja')lab.cmd('lang')
 lab.home()
 const now=performance.now.bind(performance)
 let offset=0
 performance.now=()=>now()+offset
 window.checkIdleHint=()=>{
  const t=lab.w.t, step=lab.lesson.step
  if(document.querySelector('#lesson .stepHint'))throw Error('Premature hint '+step)
  if(step!==0)offset+=60001
  lab.render()
  const text=document.querySelector('#lesson .stepHint')?.innerText
  if(!text||t!==lab.w.t||lab.lesson.step!==step)throw Error('Idle hint '+step)
  if(step===0&&!document.querySelector('#definition').hidden)throw Error('First glossary still on screen')
  return [step+1,text]
 }
}""",shot='launch'))
click('liftoff')
steps.append(dict(shot='flight'))
click('skip')
lesson(1,'ドラッグ')
steps.append(dict(drag=[431,312,436,330]))
lesson(2,'回収車')
click('inspect:rover:0','#markers')
lesson(3,'運転')
click('helm','#inspect')
lesson(4,'A')
click('teachMenu','#action')
click('teach:record')
click('point:A','#markers')
wait('!v.goal')
lesson(5,'下ろす')
click('tool:down')
wait('v.lift===1')
lesson(6,'B')
click('point:B','#markers')
wait('v.load>30')
snap('dig')
wait('v.load>=60')
snap('loaded','if(!lab.w.rovers[0].goal||lab.lesson.step!==5||!document.querySelector("#lesson h2").innerText.includes("停止"))throw Error("Lift instruction before stopping")')
wait('!v.goal')
lesson(7,'上げる')
click('tool:up')
wait('v.lift===0')
lesson(8,'運ぶ')
click('point:H','#markers')
snap('carry','lab.run(2)')
wait('!v.goal')
lesson(9,'合わせる')
click('tool:align')
wait('!v.aligning')
lesson(10,'空ける')
click('tool:dump')
snap('tip','lab.run(2)')
wait('!v.tipping')
lesson(11,'ふるい')
click('teachMenu','#action')
steps.append(dict(shot='teach'))
click('teach:finish')
click('sieveOn')
lesson(12,'1,000')
click('speed:1000')
lesson(13,'建設','lab.run(1201)')
steps.append(dict(js="""()=>{window.cameraPose=()=>{const u=lab.u
  return JSON.stringify([u.az,u.alt,u.dist,u.pan,u.subject])}
  window.beforePlacement=cameraPose()}"""))
click('m:build')
lesson(14,'接合面',"""if(cameraPose()!==beforePlacement)throw Error('Build changed the camera')""")
# Accepting the highlighted face should reach the assignment step even
# when the player does not click the same face again. Cancel without ordering.
click('place')
steps.append(dict(js="""()=>{if(lab.modal!=='assignBuilder'||lab.lesson.step!==14||lab.w.jobs.length)
 throw Error('Default face confirmation did not reach the builder choice')}"""))
click('close','#modal')
click('d:0')
lesson(15,'位置を確定')
click('place')
steps.append(dict(shot='assign',js="""()=>{if(lab.w.jobs.length||cameraPose()!==beforePlacement)
 throw Error('Selection must not move the camera or start a job')}"""))
click('builderStart:0')
lesson(16,'電力')
click('power','#stats')
steps.append(dict(shot='energy',js="""()=>{
 if(document.querySelector('#modal .powerAdvanced')||
    !document.querySelector('#modal .energy-focus')?.innerText.includes('焼結炉')||
    document.querySelectorAll('#modal .powerTabs input').length!==3)throw Error('Expected three views and a focused furnace')
}"""))
click('close')
lesson(17,'1,000')
click('speed:1000')
snap('joined','for(let i=0;i<8&&lab.w.cells.length<2;i++)lab.run(6000)')
click('m:drive')
steps.append(dict(js="""()=>{lab.render()
 for(const key of ['A','B'])if(document.querySelector('#game [data-key="point:'+key+'"]'))throw Error("Practice point left on screen")
 if(!document.querySelector('#mini [data-key="point:H"]'))throw Error("Missing hopper")
}"""))
click('teachMenu','#action')
steps.append(dict(shot='replay'))
click('teach:play0')
snap('replaying','lab.run(12)')
steps.append(dict(js="""()=>{if(lab.lesson.step!==17||!lab.w.teaching.run||lab.w.cells.length<2)throw Error('Incomplete')
return [lab.w.cells.length,lab.w.teaching.run.pc]}"""))
# Cancelling a placement must not focus the lander, even when panned.
steps.append(dict(js="""()=>{lab.u.pan={x:2.3,y:1.7,z:0}
 lab.render();window.beforePlacement=cameraPose()}"""))
click('m:build')
click('cancelBuild')
steps.append(dict(js="""()=>{if(cameraPose()!==beforePlacement)
 throw Error('Cancellation changed the camera');return 'PASS camera pose'}"""))
env=dict(os.environ,PYTHONUTF8='1',PW_CHANNEL='chrome')
subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(steps)],check=True,env=env)
