// Read-only rendering fixtures. Put kits at their seats and supply gas
// for the cameras. This is separate from the standard-manifest runs.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,advanceTicks,command} from '../src/sim.mjs'
import {habitatQuote,finishHabitat,habitatCommand} from '../src/habitat.mjs'
import {townQuote} from '../src/town.mjs'

const dir='logs/deep30/'
mkdirSync(dir,{recursive:true})
const save=(key,v)=>writeFileSync(dir+key+'.json',JSON.stringify(v))
function kit(){
 const w=init()
 w.free=true;w.oxygen=30;w.equipment.earthWater=2
 return w
}
function room(w,p){
 const q=habitatQuote(w,{mode:'oxygen',...p})
 assert.equal(q.err,'')
 return finishHabitat(w,q)
}
const run=(w,until)=>{
 advanceTicks(w,30*500000,undefined,until)
 assert.ok(until(),JSON.stringify(w.habitats))
}
const act=(w,h,k,value)=>assert.equal(habitatCommand(w,h.id,k,value),'')
const site={x:-9,y:-25,kind:'pod',window:true}
const iron={...site,mm:2,shell:'iron',insulated:true}
const fabric=kit(),pod=room(fabric,site)
save('cloth-packed',fabric)
act(fabric,pod,'start')
run(fabric,()=>pod.inflate===1)
save('cloth-open',fabric)

// Start with the parts at the dock. Use the construction scheduler for
// every load, the tool drive, and each truckload of excavated regolith.
function order(p){
 const w=kit()
 w.equipment.ebm=1
 for(const [k,n] of Object.entries(townQuote(w,p).parts)){
  if(k==='feed')w.feed+=n
  else if(Object.hasOwn(w.metal.stock,k))w.metal.stock[k]+=n
  else w.equipment[k]+=n
 }
 assert.equal(command(w,'town',[p]),'')
 return w
}
const phase=(w,key,f)=>{
 run(w,()=>w.lineWork?.phase===key&&w.lineWork.q>=f||!w.lineWork||w.rovers[0].stalled)
 assert.equal(w.lineWork?.phase,key)
 assert.ok(w.lineWork.q>=f)
}
const pressure=order({...iron,mode:'oxygen'})
phase(pressure,'weld',.137)
save('iron-weld',pressure)
run(pressure,()=>!pressure.lineWork)
const h=pressure.habitats.at(-1)
act(pressure,h,'start')
run(pressure,()=>h.tested)
act(pressure,h,'proof')
run(pressure,()=>h.hold>=300)
save('iron-proof',pressure)
run(pressure,()=>h.proven)
save('iron-proven',pressure)

const cut=order({...iron,method:'cut',depth:2,use:'store'})
phase(cut,'excavate',.18)
save('cut-dig',cut)
phase(cut,'weld',.145)
save('cut-weld',cut)
phase(cut,'backfill',.38)
save('cut-fill',cut)

const adit=kit(),base={method:'adit',depth:2,support:true,shell:'iron',mm:2,y:-28}
const lock=room(adit,{...base,x:5,kind:'lock'})
const tunnel=room(adit,{...base,x:3,kind:'tunnel'})
const living=room(adit,{...base,x:1,kind:'pod'})
room(adit,{...base,x:-1,kind:'pod',use:'shop'})
for(const h of [lock,tunnel,living]){
 const door=h.doors.at(-1)
 act(adit,h,'open',door.to)
 run(adit,()=>door.open)
}
save('adit-town',adit)
const focus=(p,h)=>[p.x,p.y,p.z+h]
const view=(key,focus,az,alt,dist,run='')=>[key,{focus,az,alt,dist},run]
const views={
 'cloth-packed':view('cloth-packed',focus(pod,.33),2.285,.38,4.65),
 'cloth-open':view('cloth-open',focus(pod,1.25),2.285,.313,6.36),
 'iron-weld':view('iron-weld',focus(h,1.42),2.09,.395,6.96),
 'iron-proof':view('iron-proof',focus(h,1.3),1.956,.203,6.17),
 'iron-dial':view('iron-proof',focus(h,2.062),1.797,.152,2.37),
 'cut-dig':view('cut-dig',focus(h,-.14),2.13,.847,6.25),
 'cut-weld':view('cut-weld',focus(h,-.57),2.13,1.302,6.67),
 'cut-fill':view('cut-fill',focus(h,-.31),2.13,.94,6.73),
 'adit-portal':view('adit-town',[lock.x,lock.y,lock.surface+.944],2.088,.269,5.55),
 'adit-shaft':view('adit-town',null,-1.65,1.129,2,`lab.cmd('walk:'+lab.w.habitats[0].id+':surface');
    dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
    for(let k=0;k<10;k++)lab.adapt(.2)
    dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))`),
 'adit-inside':view('adit-town',null,1.532,.105,2,"lab.cmd('walk:'+lab.w.habitats[0].id);")
}
save('view30-cameras',views)
save('view30-perf',Object.fromEntries(['cloth-open','iron-proof','adit-portal','adit-inside'].map(k=>[k,views[k]])))
