// Geometry fixtures only. Verify the tour, the terrain mask and construction
// on received snapshots without starting a new motion or changing the world.
import assert from 'node:assert/strict'
import {Scene,Vector3,Raycaster} from 'three'
import {walkStep} from '../src/town-walk.mjs'
import {townView} from '../src/town-view.mjs'
import {quarter} from '../src/building-space.mjs'
import {openTrench,outerFace,rise} from '../src/underground-view.mjs'
import {init,ground} from '../src/sim.mjs'
import {habitatQuote,finishHabitat} from '../src/habitat.mjs'
import {architectureQuote} from '../src/architecture.mjs'
import {townBlocked} from '../src/town-space.mjs'
import {stepSite} from '../src/eva-walk.mjs'

const scene=new Scene(),draw=townView(scene)
const range=(x,y,z,dx,dy,dz)=>{
 scene.updateMatrixWorld(true)
 const ray=new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz))
 return ray.intersectObject(scene,true).find(hit=>hit.object.visible)?.distance??Infinity
}
const size=()=>{
 let max=-Infinity,count=0
 scene.updateMatrixWorld(true)
 scene.traverseVisible(o=>{
  const g=o.geometry
  if(!g)return
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
   assert.ok(Number.isFinite(v.x+v.y+v.z))
   max=Math.max(max,v.z)
  }
  count+=Math.min(p.count,g.drawRange.count)
 })
 return {max,count}
}
const a={kind:'pod',x:0,y:0,z:0,rot:0,id:8,doors:[],inflate:0}
const w={habitats:[a],buildings:[]}
draw(w)
const folded=size()
assert.ok(folded.max<.66)
a.inflate=1
draw(w)
const cloth=size()
assert.ok(cloth.max>2.7&&cloth.count>folded.count)
// A side lobe bulges between adjacent webbing straps.
const dx=Math.cos(.689),dy=Math.sin(.689)
const shellAt=z=>range(2*dx,2*dy,z,-dx,-dy,0)
const radii=Array.from({length:17},(_,i)=>shellAt(.4+i*.042))
assert.ok(radii.every(r=>r<1.06))
assert.ok(Math.max(...radii)-Math.min(...radii)>.008)
a.shell='iron';a.proof=1;a.pressure=71
draw(w)
assert.notEqual(size().count,cloth.count)
assert.ok(range(0,0,1.35,1,0,0)<1)

for(let rot=0;rot<4;rot++){
 const [dx,dy]=quarter(1,0,rot)
 const p={...a,x:-2*dx,y:-2*dy,rot,z:-5,surface:0,depth:2.2,method:'adit',support:true,doors:[{to:9,open:true}]}
 const lock={...p,kind:'lock',id:9,x:0,y:0,rot:(rot+2)%4,doors:[{to:p.id,open:true}]}
 assert.equal(outerFace(lock,[p,lock]),rot)
 lock.entryFace=rot
 assert.equal(outerFace(lock,[]),rot)
 w.habitats=[p,lock]
 const saved=JSON.stringify(w)
 draw(w)
 const h=lock.z+1.477
 assert.ok(range(0,0,h,-dx,-dy,0)>2.5)
 assert.ok(range(0,0,h,0,0,1)>rise(lock))
 assert.ok(range(0,0,h+rise(lock),dx,dy,0)<1)
 const eye={id:p.id},az=(rot-1)*Math.PI/2
 const go=(n,sign=1)=>{for(let i=0;i<n;i++)walkStep(w,eye,az,.1,0,sign)}
 go(40)
 assert.ok(eye.z>lock.z&&eye.z<lock.z+rise(lock))
 go(40)
 assert.equal(eye.id,lock.id)
 assert.equal(eye.z,lock.z+rise(lock))
 assert.ok(Math.hypot(eye.x,eye.y)<.64)
 go(80,-1)
 assert.equal(eye.id,p.id)
 assert.equal(eye.z,p.z)
 assert.equal(JSON.stringify(w),saved)
 const visitor={id:lock.id,surface:true}
 walkStep(w,visitor,az,0)
 assert.equal(visitor.z,lock.z+rise(lock))
 lock.doors[0].open=p.doors[0].open=false
 lock.outer=true
 draw(w)
 assert.ok(range(0,0,h,-dx,-dy,0)<1)
 assert.ok(range(0,0,h+rise(lock),dx,dy,0)>1)
 for(let i=0;i<90;i++)walkStep(w,visitor,az,.1,0,-1)
 assert.equal(visitor.id,lock.id)
 assert.equal(visitor.z,lock.z)
}

const plan={...a,method:'cut',surface:5,depth:2.2,rot:1,use:'store'}
const job={town:true,bays:[{x:0,y:0,staged:180}],phase:'muck',dig:{kg:400},excavated:200,q:0,plan}
w.habitats=[]
w.lineWork=job
assert.equal(openTrench(job).bottom,2.45)
assert.equal(openTrench({...job,plan:{...plan,method:'adit'}}),undefined)
assert.equal(openTrench({...job,phase:'handover'}),undefined)
job.phase='resumeDig'
assert.equal(openTrench(job).bottom,2.45)
job.excavated=400
job.phase='assemble';job.q=.4
draw(w)
assert.ok(size().count>0)
job.phase='weld';job.q=.6;job.siteKW=1
draw(w)
assert.ok(size().max>5)
const powered=size().count
job.siteKW=0
draw(w)
assert.ok(size().count<powered)
job.phase='backfill'
assert.ok(openTrench(job).bottom>plan.z+2.8)
draw(w)
job.bays=[]
assert.equal(openTrench(job),undefined)
w.habitats=[plan]
draw(w)
const empty=size().count
w.chipStore={x:0,y:0,vault:[{key:'processor'}]}
draw(w)
assert.ok(size().count>empty)
draw(null)
assert.equal(size().count,0)

{
 const base=init(),x=5,y=-28
 const p={kind:'lock',x,y,shell:'iron',method:'adit',depth:2,support:true}
 const lock=habitatQuote(base,p),surface=habitatQuote(base,{kind:'pod',x,y,shell:'iron'})
 assert.equal(lock.err,'')
 assert.equal(lock.entryFace,0)
 assert.equal(surface.err,'')
 const foot={z:ground(x,y,base)}
 assert.ok(stepSite(base,foot,x,y))
 base.crew.eva={phase:'outside',x,y}
 assert.equal(habitatQuote(base,p).err,'site')
 base.crew.eva=null
 for(const plan of [lock,surface]){
  base.lineWork={plan,town:true,phase:plan.method?'excavate':'weld',bays:[{x,y}]}
  assert.ok(townBlocked(base,x,y))
  assert.ok(!townBlocked(base,x+2,y,.7))
  assert.equal(stepSite(base,foot,x,y),null)
 }
 base.lineWork=null
 const h=finishHabitat(base,lock)
 const other={x:x+2,y,kind:'tunnel',rot:1}
 assert.equal(habitatQuote(base,other).err,'portal')
 assert.equal(architectureQuote(base,{x:x+2,y,kind:'hangar'}).err,'site')
 assert.equal(architectureQuote(base,{x,y,kind:'shield'}).err,'taken')
 assert.equal(habitatQuote(base,{...p,x:x-2,kind:'tunnel'}).err,'')
 const reverse=init(),tunnel=habitatQuote(reverse,other)
 assert.equal(tunnel.err,'')
 finishHabitat(reverse,tunnel)
 assert.equal(habitatQuote(reverse,p).err,'portal')
 // A puncture in the shell is not a stairwell cut-out in a building floor.
 h.hole=true
 const eye={id:h.id}
 for(let i=0;i<10;i++)walkStep(base,eye,-Math.PI/2,.1,0,1)
 assert.equal(eye.y,h.y)
 assert.ok(eye.z>h.z)
}
