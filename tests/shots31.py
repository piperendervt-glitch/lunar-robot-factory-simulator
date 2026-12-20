"""Run after the matching through31 milestones and QA build."""
import json, subprocess, sys
from pathlib import Path

out = Path('logs/pass31')
steps = []
for name, focus, az, alt, dist in [
    ('factory', [-2, 0, 2.7], .5, .6, 23),
    ('tie', [-1, -5, 1], -.6, .7, 30),
    ('mirror', [-1, -3, 1], .65, .68, 26),
    ('closure', [0, -6, 0], -.4, .76, 32),
    ('logistics', [4, -9, 0], .1, 1.03, 38),
    ('hangar', [4, -9, 0], -.27, .78, 38),
    ('ready', [0, -11, 0], -.35, .88, 46),
    ('arrival', [0, -10, 0], .12, .85, 37),
    ('sealed', [0, -16, 0], -.24, .94, 57),
    ('ballistic', [0, -26, 0], -.28, .97, 75),
    ('buried', [0, -12, 0], .35, 1.03, 42),
    ('under', [0, -14, 0], -.42, .84, 55),
]:
    if not (out / 'intro' / (name+'.json')).exists():
        continue
    camera = dict(focus=focus, az=az, alt=alt, dist=dist, mode='base', snap=True)
    steps.append(dict(world='intro/'+name, js="""()=>{
      lab.cmd('gPreset:high'); lab.cmd('close');lab.cmd('m:base')
      if(!lab.u.clean)lab.cmd('clean')
      lab.u.optics.photo=false
      Object.assign(lab.u,%s)
      lab.adapt(40);lab.adapt(40)
      return [lab.w.t,lab.w.sun.vis,lab.w.credits]
    }"""%json.dumps(camera),shot=name))
steps += [
    dict(world='../deep30/iron-proof',js="""()=>{
      const h=lab.w.habitats[0]
      Object.assign(lab.u,{focus:[h.x,h.y,h.z+1.12],az:1.8,alt:.125,dist:3.8,mode:'base',snap:true,fov:82})
      lab.adapt(40);lab.adapt(40)
    }""",shot='door'),
    dict(viewport=[1920,1080],world='../deep30/intro-buried',js="""()=>{
      if(lab.u.clean)lab.cmd('clean')
      lab.cmd('lang');lab.cmd('close')
      lab.cmd('rooms:'+lab.w.habitats.at(-1).id);lab.render();lab.adapt(10)
      document.querySelector('.deepSection').scrollIntoView({block:'start'})
    }""",shot='dose'),
    dict(world='intro/ready',js="""()=>{
      lab.cmd('m:base');lab.render();lab.adapt(10)
    }"""),
]
for width,height in [(1280,720),(1920,1080),(390,844)]:
    for key in ['ops','catalog','winter:task','goals','guide']:
        steps.append(dict(viewport=[width,height],js="""()=>{
          lab.cmd('close');lab.cmd('%s');lab.render()
          const modal=document.querySelector('#modal .modal')
          if('%s'==='guide'){
            const group=Array.from(modal.querySelectorAll('details')).find(d=>d.firstChild.textContent.includes('宇宙港'))
            group.open=true;group.scrollIntoView({block:'center'})
            if(innerWidth===390)modal.scrollTop-=12
          }
          const bad=[...modal.querySelectorAll('button,small,h2,h3,summary,p,label')].filter(e=>
            e.clientWidth>0&&(e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1))
          const close=modal.querySelector('button[data-key="close"]').getBoundingClientRect()
          if(innerWidth===390 && (close.top<0||close.bottom>innerHeight))throw Error('Close out of view')
          if(modal.scrollWidth>modal.clientWidth+1||bad.length)throw Error('Overflow in '+modal.innerText.slice(0,60))
          return [innerWidth,modal.scrollWidth-modal.clientWidth,bad.map(e=>e.innerText.slice(0,30))]
        }"""%(key,key),shot=key.split(':')[0]+'-'+str(width)))
if '--ui' in sys.argv:
    steps = steps[-16:]
    steps[0]['js'] = "()=>{lab.cmd('lang');lab.cmd('close');lab.cmd('m:base');lab.render();lab.adapt(10)}"
if '--late' in sys.argv:
    steps = []
    for world, name, az, alt, dist in [
        ('intro/caught', 'return-orbit', .24, .70, 82),
        ('all/intro/caught', 'complete', -.32, .85, 86),
    ]:
        if not (out / (world+'.json')).exists():
            continue
        camera = dict(focus=[0,-23,0], az=az, alt=alt, dist=dist, mode='base', snap=True)
        steps.append(dict(viewport=[1920,1080],world=world,js="""()=>{
          lab.cmd('gPreset:high');lab.cmd('close');lab.cmd('m:base')
          if(!lab.u.clean)lab.cmd('clean')
          lab.u.optics.photo=false
          Object.assign(lab.u,%s)
          lab.adapt(40);lab.adapt(40)
          return [lab.w.t,lab.w.sun.vis,lab.w.credits,Object.keys(lab.w.accounts.paid).length]
        }"""%json.dumps(camera),shot=name))
    for i, stage in enumerate(['ballistic','under']):
        steps.append(dict(viewport=[1280,720],world='intro/'+stage,js="""()=>{
          if(lab.u.clean)lab.cmd('clean')
          if(%d===0)lab.cmd('lang')
          lab.cmd('close')
          const start=[lab.w.t,lab.w.credits,lab.w.crew.missions]
          lab.cmd('guide');lab.render();lab.adapt(10)
          const group=document.querySelector('#modal details.nextOptions')
          const buttons=Array.from(group.querySelectorAll('button'))
          if(buttons.length<1||buttons.length>3)throw Error('suggestions')
          group.querySelector('summary').click()
          if(group.open)throw Error('collapse')
          group.querySelector('summary').click()
          if(!group.open)throw Error('expand')
          if(String(start)!==String([lab.w.t,lab.w.credits,lab.w.crew.missions]))throw Error('state changed')
          return buttons.map(b=>b.innerText)
        }"""%i,shot='next-'+stage))
    steps.append(dict(viewport=[1280,720],world='all/intro/caught',js="""()=>{
      lab.cmd('close');lab.cmd('goals');lab.render();lab.adapt(10)
      const panel=document.querySelector('#modal .modal')
      if(!panel.innerText.includes('全契約を達成')||panel.innerText.includes('残りの達成契約'))throw Error('completion')
      return panel.innerText.slice(0,120)
    }""",shot='complete-goals'))
if '--strength' in sys.argv:
    steps = [dict(world='all/intro/built700', viewport=[1920,1080], js="""()=>{
      lab.cmd('lang');lab.cmd('close');lab.cmd('driver:orbit')
      for(const [name,value] of [['kg',5],['g',260]]){
        const field=document.querySelector('#shotPlan [name='+name+']')
        field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}))
      }
      lab.render();lab.adapt(10)
      const summary=document.querySelector('#modal .driverStrength')
      if(!['97.97','600–700 m','限界超過','支持喪失'].every(s=>summary?.innerText.includes(s)))
        throw Error(summary?.innerText||'forecast not displayed')
      return [lab.w.t,lab.w.credits,summary.innerText]
    }""",shot='forecast-700')]
if '--finish' in sys.argv:
    steps = [dict(js="()=>{lab.cmd('lang');lab.cmd('close')}")]
    for level in ['intro','standard','realistic']:
        world='all/'+level+'/caught'
        assert (out / (world+'.json')).exists(), world
        steps.append(dict(world=world,viewport=[1280,720],js="""()=>{
          lab.cmd('close');lab.cmd('goals');lab.render();lab.adapt(10)
          const panel=document.querySelector('#modal .modal')
          if(!panel.innerText.includes('全契約を達成')||panel.innerText.includes('残りの達成契約')
              ||Object.keys(lab.w.accounts.paid).length!==53||!lab.w.driver.result.caught)throw Error('completion')
          return [lab.w.realism.preset,lab.w.t,lab.w.credits,lab.w.driver.length]
        }""",shot='finish-'+level))
subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(steps)],check=True)
