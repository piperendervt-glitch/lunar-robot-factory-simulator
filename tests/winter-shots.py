"""Local QA captures. Keep the physical save intact on disk."""
import json
import subprocess
import sys
from pathlib import Path

root = Path('logs/winter24')
def shoot(steps):
    subprocess.run([sys.executable,'tests/shot.py',str(root),json.dumps(steps)],check=True)

def surface(save,shot,focus,az,alt,dist):
    camera = dict(focus=focus,az=az,alt=alt,dist=dist,snap=True,mode='base')
    js="""()=>{
    delete lab.w.downlink
    lab.w.realism.earthOnly=false
    lab.cmd('gPreset:high');lab.cmd('close');lab.cmd('m:base')
    if(lab.u.clean)lab.cmd('clean')
    delete lab.u.observe;delete lab.u.outpost
    lab.u.optics.photo=false
    Object.assign(lab.u,%s)
    lab.cmd('clean');lab.adapt(40);lab.adapt(40)
    return [lab.w.t,lab.u.exposure?.ev]
    }"""%json.dumps(camera)
    return dict(world=save,shot=shot,js=js)

if not sys.argv[1:] or 'land' in sys.argv:
    shoot([surface('tower-start','site',[24,-60,0],2.97,.45,299),
           surface('tower-start','tower',[18,-54,6.05],2.48,.18,12.8),
           surface('fuel-start','fuel-cell',[-4.6,-1.68,.73],.06,.08,2.35)])
if not sys.argv[1:] or 'ui' in sys.argv:
    shoot([dict(js="()=>{lab.render(9); lab.cmd('lang');lab.cmd('winter:map')}",shot='sun'),
           dict(js="""()=>document.querySelector('[data-winter="map:psr"]').click()""",shot='ice'),
           dict(world='fuel9-end',js="""async ()=>{
              lab.run(2880)
              if(!lab.w.downlink.report.trial.done)throw Error('Awaiting radio')
              lab.cmd('winter:records')
              const proto=HTMLAnchorElement.prototype,click=proto.click
              let file
              // Capture the local Blob before the browser opens a save dialog.
              try{
                proto.click=function(){file=fetch(this.href).then(r=>r.text())}
                document.querySelector('[data-winter="export"]').click()
              }finally{proto.click=click}
              const text=await file
              if(!text?.includes('LRFS-winter-1')||!text.includes('365.25'))throw Error('export')
              return text.slice(0,200)
           }""",shot='record'),
           dict(world='fuel-start',js="()=>{lab.cmd('winter:plant')}",shot='plant'),
           dict(js="""()=>document.querySelector('[data-winter="tab:task"]').click()""",shot='challenge')])
if 'flight' in sys.argv:
    shoot([dict(world='psr24-start',viewport=[1370,975],js="""()=>{
       lab.cmd('lang')
       const click=k=>document.querySelector('[data-winter="'+k+'"]').click()
       lab.cmd('winter:task');click('start')
       lab.cmd('winter:task');click('warp')
       const w=lab.w,start=w.trial.start
       if(lab.speed!==1000000)throw Error('warp')
       lab.advance(946728000+3000)
       if(lab.speed!==1||!w.trial.done||Math.round(w.t*30)-start!==946728000)throw Error('clock')
       if(w.trial.level!==1||Math.abs(w.trial.lowest-76.5334954644)>1e-6)throw Error('survival')
       lab.cmd('winter:records')
       if(!document.querySelector('[data-winter="export"]').disabled)throw Error('premature report')
       lab.cmd('close');lab.run(120);lab.cmd('winter:records')
       if(document.querySelector('[data-winter="export"]').disabled)throw Error('missing report')
       return [w.trial.level,w.trial.lowest,w.trial.contact,w.trial.missing]
    }""",shot='flight')])
if 'replay' in sys.argv:
    shoot([dict(world='fuel9-end',js="""async ()=>{
        lab.run(2880);lab.cmd('lang');lab.cmd('winter:records')
        const proto=HTMLAnchorElement.prototype,click=proto.click
        let file
        try{
          proto.click=function(){file=fetch(this.href).then(r=>r.blob())}
          document.querySelector('[data-winter="export"]').click()
        }finally{proto.click=click}
        const data=new DataTransfer(),input=document.querySelector('#winterFile')
        data.items.add(new File([await file],'local.md'))
        input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))
        await new Promise(r=>setTimeout(r,500))
        while(document.querySelector('#winterState progress'))await new Promise(r=>setTimeout(r,500))
        const text=document.querySelector('#winterDesk').innerText
        if(!text.includes('一致'))throw Error(text)
        return text.slice(0,280)
    }""",shot='replayed')])
if 'compare' in sys.argv:
    estimate="""async ()=>{
       const click=k=>document.querySelector('[data-winter="'+k+'"]').click()
       lab.cmd('winter:forecast')
       click('annual')
       while(document.querySelector('#winterState progress'))await new Promise(r=>setTimeout(r,500))
       if(!document.querySelector('#winterDesk .winterPlot'))throw Error(document.querySelector('#winterState').innerText)
       return document.querySelector('#winterDesk tbody').innerText
    }"""
    shoot([dict(world='fuel-start',viewport=[1380,1080],js="()=>lab.cmd('lang')"),
           dict(js=estimate),dict(world='psr24-start',js=estimate),
           dict(js="""()=>{
             if(document.querySelectorAll('#winterDesk tbody tr').length!==2)throw Error('Compare')
           }""",shot='compare')])
if 'forecast' in sys.argv:
    shoot([dict(world='fuel-start',js="""()=>{delete lab.w.downlink;lab.render(9);lab.cmd('lang');lab.cmd('winter:forecast')}"""),
           dict(js="""async ()=>{
             const click=k=>document.querySelector('[data-winter="'+k+'"]').click()
             click('annual')
             while(document.querySelector('#winterState progress'))await new Promise(r=>setTimeout(r,500))
             return document.querySelector('#winterDesk').innerText
           }""",shot='year'),
           dict(js="""async ()=>{
             const click=k=>document.querySelector('[data-winter="'+k+'"]').click()
             click('tab:grid');click('grid')
             while(document.querySelector('#winterState progress'))await new Promise(r=>setTimeout(r,500))
             return document.querySelector('#winterDesk').innerText
           }""",shot='region')])
