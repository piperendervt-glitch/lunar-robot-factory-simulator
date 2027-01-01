// A portable twin-mast gantry. All dimensions in metres, forces in N.
// Consumables are issued by startTown. This module never credits stock.
import {towerParts,towerStages} from './tower-erection.mjs'
import {MOON,footing} from './physics.mjs'
import {ground,stiffness} from './terrain.mjs'
import {ARM} from './yard-build.mjs'
import {deckGround} from './building-space.mjs'
import {architectureQuote,shelter} from './architecture.mjs'
import {LUNAR_IRON,REGOLITH} from './structure.mjs'

export const rigNames={
 bench:['Workbench and locating jig','作業台・位置決め治具'],
 rails:['Guide rails and stops','仮設レール・ストッパー'],
 hoist:['Winch and retaining jaws','巻上機・保持爪'],
 mast:['Raise and insert one pair of posts','昇降支柱を左右1段ずつ継ぎ足す'],
 gantry:['Crosshead and trolley','横桁・走行台車'],
 proof:['Brake and load test','制動・荷重試験'],
 mill:['2 m feed bed and joint cutter','2 m 長尺材加工機']
}
const recipes={
 bench:[{feed:56},30],rails:[{beam:1,feed:16},26],
 hoist:[{jackKit:1},42],mast:[{beam:2,feed:4},38],
 gantry:[{beam:2},46],proof:[{feed:30},42],mill:[{beam:2,feed:36},64]
}
export const nextRig=s=>!s?.bench?'bench':!s.rails?'rails':!s.hoist?'hoist':
 s.mast<3?'mast':!s.gantry?'gantry':!s.proof?'proof':!s.mill?'mill':null
export const stepParts=step=>recipes[step]?.[0]||{}
export const shopReady=w=>w.buildings.some(p=>!p.broken&&p.kind==='door'&&shelter(w,p)?.hangar)

// A 0.1 m wrist allowance, including the gripper. At the bench a sliding
// stop presents one local joint at a time, always from the accessible side.
export function reachCheck(horizontal,height,kg){
 const reach=Math.hypot(horizontal,height-ARM.shoulder)
 const torque=kg*MOON.g*horizontal
 return {reach,torque,ok:reach<=ARM.reach-.1&&torque<=60&&kg<=24}
}
export function stationReach(w,b,p){
 const d=Math.hypot(p.x-b.x,p.y-b.y)
 return reachCheck(Math.max(0,d-.8),b.z+.85-deckGround(p.x,p.y,w),b.grip)
}

// The moving jaws must support the entire raised assembly, even on loss
// of power. Evaluate the jack thrust, column stability, and the loaded
// centre of a simply supported, spliced crosshead independently.
export function rigTest(s,kg){
 const force=kg*MOON.g,span=2.68,height=s.mast
 const thrust=((s.mobile||0)+kg)*MOON.g/2
 const buckling=Math.PI**2*LUNAR_IRON.modulus*1.2e-7/Math.max(1,2*height)**2
 const deflection=force*span**3/(48*LUNAR_IRON.modulus*2e-7)
 const brake=force*.04
 return {kg,force,thrust,buckling,deflection,brake,
  ok:thrust<=260&&thrust*2<=buckling&&deflection<=.002&&brake<=3}
}
// The jack takes the weight first. A separate latch keeps the previous
// sections raised as the jaws return for the next short section.
function smooth(t){
 const f=Math.max(0,Math.min(1,t))
 return f*f*(3-2*f)
}
export function liftPose(step,q,mast){
 if(step==='proof')return {height:1.25*smooth((q-.13)/.31)*smooth((.87-q)/.31),jaw:0,locked:q>=.44&&q<=.56}
 const rise=smooth((q-.08)/.32)
 return {height:mast?rise:0,jaw:rise*(1-smooth((q-.48)/.27)),locked:!!mast&&q>=.4&&q<=.76}
}
// Four 8 kg ceramic pads, each simply supported across 0.5 m. Four
// 6 kg deck sections lock the feet together. Survey with the full bed
// mass before committing the first kg, and check again at each upgrade.
export function benchTest(w,p,kg=308){
 const soil=foundationTest(w,p,kg)
 const depth=.025,width=8/(REGOLITH.density*.5*depth)
 const force=kg*MOON.g/4,stress=force*.5/4/(width*depth**2/6)
 return {kg,force,stress,sink:soil.sink,ok:soil.ok&&2*stress<=REGOLITH.bending}
}
export function rigQuote(w,p){
 const s=w.workshop,step=nextRig(s)
 if(!step)return {err:'complete'}
 if(p.step!=null&&p.step!==step||p.course!=null&&p.course!==(s?.mast||0))return {err:'invalid'}
 const [parts,seconds]=recipes[step]
 const q={step,parts:{...parts},seconds,err:'',grip:step==='hoist'?12:10}
 if(!s){
  const site=architectureQuote(w,{kind:'base',x:p.x,y:p.y})
  q.err=site.err
  q.z=site.pieces[0]?.z
  q.feet=site.pieces[0]?.feet
 }else{
  if(s.x!==p.x||s.y!==p.y)q.err='site'
  if(s.away)q.err='busy'
  q.z=s.z
 }
 if(!q.err){
  q.bearing=benchTest(w,p)
  if(!q.bearing.ok)q.err='grade'
 }
 if(step==='mill'&&!shopReady(w))q.err||='serviceBay'
 if(step==='proof'||step==='mast'){
  q.test=rigTest(s,step==='proof'?parts.feed:0)
  if(!q.test.ok)q.err||='overload'
 }
 return q
}

export function finishRig(w,j,b){
 const s=w.workshop??={x:b.x,y:b.y,z:b.z,feet:b.feet,mast:0,local:0,mobile:0,kg:0,log:[]}
 const step=j.plan.step
 if(b.bearing)s.bearing=b.bearing
 if(step==='mast')s.mast++
 else s[step]=true
 // 8 kg of the import are the metrology and cutting head retained at
 // the bench. The other 40 kg travel with the modular crane.
 if(step==='hoist')s.mobile=40
 if(step==='mast'||step==='gantry')s.mobile+=b.kg
 if(step==='proof'){
  s.test=rigTest(s,b.kg)
  s.proof=s.test.ok
  s.rating=s.proof?b.kg/1.25:0
 }
 s.local+=j.local;s.kg+=b.kg
 s.log.push({id:j.id,step,course:s.mast,t:w.t,kg:b.kg})
 w.rev++
}

// Three short sections per post. Panels leave the kiln separately. Covers
// are scooped in batches, not lifted with the complete roof slab.
export function batches(p,longBed){
 const cover=p.parts.tailings||0,net=p.kg-cover
 // The handles on glazing and metal cladding split the load further
 // when the default crate would exceed the lifting certificate.
 const count=Math.max(Math.ceil(net/24),p.panels||({post:3,beam:longBed?1:2,wall:4,roof:4,door:4,
  base:4,pile:4,floor:4,brace:2,ramp:4,stairs:4}[p.kind]||1))
 const kg=net/count
 return {count,kg,length:p.panels?.5:p.kind==='beam'&&longBed?2:1,cover}
}
export const certified=s=>!!(s?.bench&&s.rails&&s.hoist&&s.mast===3&&s.gantry&&
 s.proof&&s.test?.ok&&s.rating===24&&s.mobile===132)
export function packMembers(b,room,longBed){
 const loads=[]
 let current
 function pack(kg,length,earth=0){
  if(!current||current.kg+kg>room+1e-8||current.volume+kg/1500>.25){
   current={kg:0,earth:0,volume:0,length:0};loads.push(current)
  }
  if(length===2)current.beams=(current.beams||0)+1
  current.length=Math.max(length,current.length)
  current.kg+=kg;current.earth+=earth;current.volume+=kg/1500
 }
 b.grip=0;b.count=0;b.sections=0
 for(const p of b.pieces){
  if(p.kind==='crane'){
   p.stages=towerStages
   b.count+=p.stages;b.sections+=towerParts.length;b.grip=Math.max(b.grip,10)
   for(const [i,kg] of towerParts.entries()){
    // Dry-fit the four boom segments as two matched pairs at the mill.
    // Unpin them again for the short skids on the delivery rover.
    pack(kg,i<12||i>=28?.5:1,i===9?kg:0)
    if(i===13||i===15)current.pairs=(current.pairs||0)+1
   }
   continue
  }
  const batch=batches(p,longBed)
  p.batch=batch
  const {count,kg,length,cover}=batch
  b.count+=p.panels||1
  b.sections+=count
  b.grip=Math.max(b.grip,kg,Math.min(cover,10))
  for(let i=0;i<count;i++)pack(kg,length)
  for(let left=cover;left>0;left-=10)pack(Math.min(left,10),.3)
 }
 return loads
}

export function foundationTest(w,b,kg){
 const heights=[]
 let sink=0
 for(const dx of [-1,1])for(const dy of [-1,1]){
  const x=b.x+dx,y=b.y+dy
  heights.push(ground(x,y,w))
  sink=Math.max(sink,kg*MOON.g/(4*footing(.18)*stiffness(x,y,w,.18,.36)))
 }
 return {sink,ok:sink<=.06&&Math.max(...heights)-Math.min(...heights)<=.4}
}

