"""UI evidence. Run the Intro and Realistic town campaigns and QA build first."""
from pathlib import Path
import json, subprocess, sys
out = Path('logs/town27')
for name in ['ready','stock','plate']:
    w=json.loads((out/('intro-'+name+'.json')).read_text(encoding='utf8'))['w']
    (out/('ui-'+name+'.json')).write_text(json.dumps(w),encoding='utf8')
steps=[]
real=json.loads((out/'realistic-ready.json').read_text(encoding='utf8'))['w']
(out/'ui-real.json').write_text(json.dumps(real),encoding='utf8')
def shot(name,world,script):
    steps.append(dict(world=world,shot=name,js="""()=>{
      lab.cmd('gPreset:high');lab.cmd('close')
      if(!document.getElementById('tabs').innerText.includes('基地'))lab.cmd('lang')
      lab.u.optics.photo=false;lab.u.snap=true
      %s
      lab.adapt(30);lab.adapt(30)
      const p=document.getElementById('inspect')
      if(['section','pressures'].includes('%s'))p.scrollTop=p.scrollHeight
      if(/undefined|NaN/.test(document.body.innerText))throw Error('invalid value')
      return [lab.modal,p.scrollHeight,p.clientWidth,p.scrollWidth]
    }"""%(script,name)))
shot('build','ui-stock',"""lab.cmd('catalog')
 const click=key=>document.querySelector('[data-key="'+key+'"]').click()
 click('category:architecture');click('town:hangar')
 const set=(key,val)=>{
   const field=document.querySelector('#inspect [name="'+key+'"]')
   field.value=val
   field.dispatchEvent(new Event('change',{bubbles:true}))
 }
 click('townTurn')
 if(lab.u.town.rot!==1)throw Error('rotation')
 click('register');click('bindSlot:5');click('m:base');lab.cmd('slot:5')
 if(lab.u.town.kind!=='hangar')throw Error('toolbar')
 set('x',6);set('y',-17);set('nx',2)
 if(document.querySelector('[data-key=townLay]').disabled)throw Error('no estimate')
 Object.assign(lab.u,{dist:15,alt:.53,az:.32,inspectFocus:{x:8,y:-16,z:1}})""")
shot('checklist','ui-ready',"""lab.cmd('rooms:0')
 Object.assign(lab.u,{dist:15,alt:.54,az:.45,inspectFocus:{x:-5,y:-21,z:1}})""")
shot('section','ui-ready',"""lab.cmd('rooms:'+lab.w.habitats[0].id)
 Object.assign(lab.u,{dist:8,alt:.24,az:-.43,inspectFocus:{x:-9,y:-21,z:1.2}})""")
shot('chips','ui-ready',"lab.cmd('ops')")
shot('pressure','ui-plate',"""lab.cmd('category:living')
 document.querySelector('[data-key="town:pod"]').click()
 Object.assign(lab.u.town,{x:-10,y:-21,mode:'oxygen',window:true,patch:true})
 Object.assign(lab.u,{dist:9,alt:.4,az:-.4,inspectFocus:{x:-8,y:-21,z:1.2}})""")
steps.append(dict(js="""()=>{
 document.querySelector('[data-key=townLay]').click()
 if(lab.w.lineWork?.plan.kind!=='pod')throw Error('place room')
}"""))
steps.append(dict(world='ui-ready',js="""()=>{
 const first=lab.w.habitats[0]
 lab.cmd('rooms:'+first.id)
 const hatch=[...document.querySelectorAll('[data-hab]')].find(el=>JSON.parse(el.dataset.hab)[1]==='open')
 hatch.click()
 if(first.motor?.to!==first.doors[0].to)throw Error('open command')
 lab.cmd('ops')
 document.querySelector('.stock27 [name=processor]').value=1
 document.querySelector('[data-key="transfer:retrieve"]').click()
 if(lab.w.lineWork?.plan.kind!=='retrieve')throw Error('retrieve')
 return 'hatch and reserve orders OK'
}"""))
shot('pressures','ui-plate',"""lab.cmd('town:pod')
 Object.assign(lab.u.town,{x:-10,y:-21,mode:'oxygen',window:true,patch:true})
 Object.assign(lab.u,{dist:12,alt:.4,az:-.4,inspectFocus:{x:-8,y:-21,z:1.2}})""")
shot('chips-real','ui-real',"lab.cmd('ops')")
shot('section-real','ui-real',"""lab.cmd('rooms:'+lab.w.habitats[0].id)
 Object.assign(lab.u,{dist:10,alt:.31,az:-.43,inspectFocus:{x:-9,y:-21,z:1.2}})
 lab.adapt(1)
 document.getElementById('inspect').scrollTop=10000""")
for step in [steps[:3],steps[3:7],steps[7:]]:
    result=subprocess.run([sys.executable,'tests/shot.py',str(out),json.dumps(step)],capture_output=True,text=True)
    print(result.stdout,result.stderr)
    assert result.returncode==0 and 'no console errors' in result.stdout
