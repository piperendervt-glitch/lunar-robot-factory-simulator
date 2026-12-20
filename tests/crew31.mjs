import assert from 'node:assert/strict'
import {init,advanceTicks,restorePower} from '../src/sim.mjs'
import {finishHabitat,habitatQuote} from '../src/habitat.mjs'
import {gasPressure} from '../src/habitat-physics.mjs'
import {habitatHTML} from '../src/habitat-ui.mjs'
import {residentPanel} from '../src/resident-ui.mjs'
import {divisionHTML} from '../src/compute-ui.mjs'
import {chooseLanding} from '../src/landing-ui.mjs'
import {limits} from '../src/safety-physics.mjs'
import {geometry} from '../src/mesh.mjs'
import {drawHabitat} from '../src/habitat-hardware.mjs'

// Both faces of a closed hatch carry the pressure-scale motif. It must
// clear the joining plane, disappear when open and leave the aperture free.
for(const kind of ['pod','tunnel','lock']){
 const h={kind,x:0,y:0,z:0,rot:0,inflate:1}
 for(const open of [false,true]){
  const mesh=geometry(()=>drawHabitat(h,[open,false,false,false],true))
  const ticks=new Set(),hinges=[]
  for(let i=0;i<mesh.length;i+=6){
   const [x,y,z]=mesh.subarray(i,i+3)
   if(x<.84||Math.abs(y)>.19||z<.88||z>1.138)continue
   assert.ok(!open&&x<1,'decoration crosses an open bay or a docking plane')
   const c=Math.round(mesh[i+3]*255)
   if(z>1.014&&(c===242||c===233))ticks.add(Math.round(y/.061))
   if(z<1.014&&c===233)hinges.push(x)
  }
  if(!open){
   assert.equal(ticks.size,5)
   assert.ok(hinges.some(x=>x>.95)&&hinges.some(x=>x<.90))
  }
 }
}

const w=init()
const point={x:-24,y:-26}
assert.ok(chooseLanding(w,'pin',point))
point.x++
assert.deepEqual(w.landing,{x:-24,y:-26})
assert.ok(chooseLanding(w,'auto'))
assert.equal(w.landing,null)
const plan=habitatQuote(w,{kind:'pod',method:'cut',shell:'glass',depth:2,x:-2,y:-19,mode:'oxygen'})
assert.equal(plan.err,'')
const h=finishHabitat(w,plan)
Object.assign(h,{on:true,refill:true,kelvin:293,tested:true,o:h.targetO,sample:true})
h.pressure=gasPressure(h)
const panel=habitatHTML(w,h.id)
assert.match(panel,/年間限度・365 日.*250 mSv \(125–500\)/)
assert.match(panel,/生涯限度・累積.*600 mSv \(300–1,200\)/)
assert.match(panel,/記憶に基づくゲーム内の仮定/)
assert.match(panel,/フレア 1 回で 20 mSv/)
assert.doesNotMatch(panel,/職業上/)
assert.match(habitatHTML(w,h.id,false),/Annual limit.*Career limit.*from memory/)

// One crew member at the year threshold and a different one at the career
// threshold in the same room. Preserve both dosimeters in the alert list.
const person={room:h.id,home:h.id,health:'well',year:0,fatigue:0,start:0,shift:8}
Object.assign(w.crew,{arrivals:1,food:10,oxygen:10,water:10,recycle:.9,people:[
 {...person,id:1,name:'A',annual:limits.annual,dose:260},
 {...person,id:2,name:'B',annual:1,dose:limits.career}
]})
advanceTicks(w,1801)
assert.ok(w.crew.people.every(p=>p.needsReturn))
const ui={D:(en,ja)=>ja,ja:true,button:()=>'',duration:String}
assert.doesNotMatch(divisionHTML(w,ui),/損傷あり/)
const worn={...w,rovers:w.rovers.map((r,i)=>i?r:{...r,damage:.001})}
assert.match(divisionHTML(worn,ui),/損傷のない採掘ローバーが条件.*採掘ローバー 01・損傷あり/)
const alerts=residentPanel(w,'safety',ui)
assert.match(alerts,/A　年内 250\.00 \/ 生涯 260\.00 mSv/)
assert.match(alerts,/B　年内 1\.00 \/ 生涯 600\.00 mSv/)
assert.equal(w.crew.transfer,null)
assert.equal(h.solar,0)

// A partial thermal interval, including existing warnings, survives a save
// and a change of playback speed with exactly the same clocks and stores.
const saved=restorePower(JSON.parse(JSON.stringify(w)))
advanceTicks(w,8921)
for(const dt of [10,8400,511])advanceTicks(saved,dt)
for(const key of ['crew','habitats','kwh','credits','history'])assert.deepEqual(saved[key],w[key])

await import('./crew31-outlet.mjs')
