"""After the Intro campaign (--record), capture the player-facing QA panels."""
import json
import subprocess
import sys
from pathlib import Path

shots = []
for world, action, focus, name, height in [
    ('intro-mirror', 'goals', 'glassRoad', 'unlocks', 793),
    ('intro-power', 'metals:7', 'metalFlow', 'production', 1390),
    ('relay', 'power', '', 'outlook', 1710),
]:
    shots.append(dict(world=world, shot=name, viewport=[1320, height], js="""()=>{
        if(document.documentElement.lang!=='ja')lab.cmd('lang')
        lab.cmd('%s')
        document.getElementById('%s')?.scrollIntoView({block:'start'})
        const m=document.getElementById('modal')
        if(/undefined|NaN|Infinity/.test(m.innerText))throw Error(m.innerText)
        return [m.scrollWidth,m.clientWidth,lab.w.t]
    }""" % (action,focus)))
shots.append(dict(world='intro-mirror', js="""()=>{
    const mirror=lab.w.cells.find(c=>c.k==='reflector')
    lab.cmd('power')
    for (const aim of ['furnace','ice']){
        lab.cmd('aim:'+mirror.id+':'+aim)
        if(mirror.aim!==aim)throw Error('Aim control')
    }
    for (const state of ['on','off']){
        lab.cmd('lunarOnly:'+state)
        if(lab.w.lunarOnly!==(state==='on'))throw Error('Source breaker')
    }
    for(const category of ['power','structure','production']){
        lab.cmd('category:'+category)
        const m=document.getElementById('modal')
        const controls={power:'kit:pv',structure:'member:brace',production:'metals:7'}
        if(!m.innerHTML.includes(controls[category]))throw Error(category+' catalog')
        if(/undefined|NaN|Infinity/.test(m.innerText))throw Error(m.innerText)
    }
    return 'aim, breaker and construction catalogs passed'
}"""))
if Path('logs/glass22/realistic-power.json').exists():
    shots.append(dict(world='realistic-power', js="""()=>{
        if(document.documentElement.lang!=='ja')lab.cmd('lang')
        lab.cmd('power')
        document.querySelector('.powerAdvanced > summary').click()
        const m=document.getElementById('modal')
        if(m.innerText.includes('月産の発電'))throw Error('Unreported lunar generation leaked to Earth')
        return 'outage only shows the last received layout'
    }"""))
if Path('logs/glass22/realistic-radio-power.json').exists():
    shots.append(dict(world='realistic-radio-power', js="""()=>{
        if(document.documentElement.lang!=='ja')lab.cmd('lang')
        lab.cmd('power')
        document.querySelector('.powerAdvanced > summary').click()
        const m=document.getElementById('modal')
        if(!m.innerText.includes('再接続の指示も受信できません'))throw Error('Missing radio warning')
        return 'radio power forecast passed'
    }"""))
subprocess.run([sys.executable,'tests/shot.py','logs/glass22',json.dumps(shots)],check=True)
