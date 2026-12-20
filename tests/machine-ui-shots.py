"""Inspect the Intro run through the same controls the player uses."""
import json
import subprocess
import sys
from pathlib import Path

folder=Path('logs/machine23')
shots=[]
def panel(world,shot,run,height=850,width=1320):
    shots.append(dict(world=world,shot=shot,viewport=[width,height],js="""()=>{
      if(document.documentElement.lang!=='ja')lab.cmd('lang')
      const m=document.querySelector('#modal')
      const click=key=>{
        const button=document.querySelector('#'+(lab.modal?'modal':'game')+' [data-key="'+key+'"]')
        if(!button||button.disabled)throw Error('Missing control '+key)
        button.click()
      }
      const check=()=>{
        const root=m.firstElementChild,b=root.getBoundingClientRect()
        const clipped=[...root.querySelectorAll('button,select,input')].filter(e=>e.offsetWidth&&
           (e.getBoundingClientRect().right>b.right+1||e.getBoundingClientRect().left<b.left-1))
        if(clipped.length)throw Error('Clipped controls '+clipped.map(e=>e.dataset.key))
        if(/undefined|NaN|Infinity/.test(m.innerText))throw Error(m.innerText)
      }
      %s
      check()
      return [lab.modal,m.innerText.length,lab.w.t]
    }""" % run))

panel('rover','bill',"""
    const i=lab.w.rovers.findIndex(r=>r.machine?.id==='lRover')
    lab.cmd('inspect:rover:'+i)
    lab.render()
    click('bill:rover:'+i)
    if(!m.innerText.includes('月産回収車')||!m.innerText.includes('航法カメラ'))throw Error('Missing collector bill')
""",1060)
for world,shot in [('furnace','unlocks-estimate'),('intro-complete','unlocks'),('intro-closure','unlocks-closure')]:
    panel(world,shot,"""
        lab.cmd('goals')
        document.getElementById('machineRoad').scrollIntoView({block:'start'})
        if(!m.innerText.includes(lab.w.metal.doubled==null?'倍加時間・予測':'倍加時間・実測'))throw Error('Incorrect doubling indicator')
    """,727)
panel('furnace','factory-bill',"""
    const c=lab.w.cells.find(c=>c.k==='lMre')
    lab.cmd('inspect:cell:'+c.id)
    lab.render()
    click('bill:cell:'+c.id)
    if(!m.innerText.includes('電極一式'))throw Error('Missing electrode')
""",1000)
panel('furnace','machine-planning',"""
    lab.cmd('category:production')
    click('metals:10')
    click('design:surface:mixed')
    click('design:bearing:slide')
    click('design:control:C')
    if(lab.w.metal.design.control!=='C'||lab.w.metal.design.surface!=='mixed'||lab.w.metal.design.bearing!=='slide')throw Error('Design')
    click('bill:plan:lRover')
    if(!m.innerText.includes('0.1425 g'))throw Error('Imported coating')
""",1180)
for world,shot,tab,height in [('rack','triode-flow',9,1130),('motor','drive-flow',8,1260)]:
    panel(world,shot,"""
        lab.cmd('metals:%d')
        document.querySelector('#metalFlow h3').scrollIntoView({block:'start'})
    """ % tab,height)
for width,height in [(320,600),(390,844),(844,390),(1280,720)]:
    panel('furnace',None,"""
        lab.cmd('textSize:130')
        for(const tab of [8,9,10,11]){
            lab.cmd('metals:'+tab)
            check()
        }
        click('bill:plan:lMre')
        check()
        click('item:electrode')
        if(!document.getElementById('vitamins').open)throw Error('Unopened cargo')
        check()
        lab.cmd('fleet')
        const i=lab.w.rovers.findIndex(r=>r.machine?.id==='lRover')
        click('exchange:rover:'+i)
        if(!document.getElementById('driveService').open||!m.querySelector('#driveService select'))throw Error('Service controls')
        check()
        lab.cmd('textSize:100')
        lab.cmd('goals')
    """,height,width)

subprocess.run([sys.executable,'tests/shot.py',str(folder),json.dumps(shots)],check=True)
