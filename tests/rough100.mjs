import assert from 'node:assert/strict'
import {init,advanceTicks,step,target,command,restorePower} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {features,levels,realism} from '../src/realism.mjs'
import {roughState,roughHeight,roughSoil,cratersNear,rocksNear} from '../src/rough.mjs'
import {rockContact,rocksAt,ground,terrainDelta,impactGround,excavate,looseSoil,STRIDE,SCALE} from '../src/terrain.mjs'
import {earthwork,moveEarth} from '../src/earthworks.mjs'
import {slabPlan} from '../src/slabs.mjs'
import {SOIL,MOON,wheel,terrainLight,horizon} from '../src/physics.mjs'
import {localLine} from '../src/radio.mjs'
import {vehicleMass} from '../src/rover.mjs'
import {initializeChassis,EXCAVATOR,travel,rolling,heavyCollision,creep} from '../src/heavy.mjs'
import {actuate} from '../src/actuation.mjs'
import {look} from '../src/mapping-record.mjs'
import {restoreMapping} from '../src/mapping.mjs'
import {routeKnown} from '../src/atlas-route.mjs'

const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b+' ± '+tol)
const copy=w=>JSON.parse(JSON.stringify(w))
const start=(preset='intro')=>init({...presets.standard,seed:554,realism:{rough:true,preset}})
const rad=Math.PI/180,area=400**2,ha=area/1e4
const inside=p=>Math.abs(p.x-500)<200&&Math.abs(p.y)<200
const cover=list=>list.reduce((s,p)=>s+Math.PI*p.d*p.d/4,0)/area
const count=(list,d)=>list.filter(p=>p.d>=d).length/ha
const expected=[190.6,28.9,5.8,1398.4,236.6,63.5,10.2]
function checkCounts(row,fields){
 expected.forEach((n,i)=>{
  const tol=i===2||i===6?3*Math.sqrt(n/(ha*fields)):.03*n
  close(row[i],n,tol)
 })
}
function sample(seed){
 const rough=roughState(seed),r=Math.sqrt(area/2)
 const all=cratersNear(rough,500,0,r+30),pits=all.filter(inside)
 const stones=rocksNear(rough,500,0,r).filter(inside)
 const near=all.filter(p=>p.depth>=.12*p.d)
 const ejecta=(x,y)=>near.some(p=>{
  const q=((x-p.x)**2+(y-p.y)**2)/(p.d*p.d)
  return q>=.25&&q<2.25
 })
 let age=0,loose=0,ring=0
 for(const p of pits){
  const k=p.depth/p.d
  assert.ok(p.d>=2&&p.d<=20&&k>=.02&&k<=.18)
  age+=Math.log(k/.02)/Math.log(9)
 }
 close(age/pits.length,.5,.025)
 for(const p of stones){
  assert.ok(p.d>=.15&&p.d<=3&&p.h===.6*p.d&&Number.isFinite(p.a))
  if(ejecta(p.x,p.y))ring++
 }
 // Use an independent area raster so overlapping fresh rims count once.
 let belt=0
 for(let x=300;x<700;x++)for(let y=-200;y<200;y++){
  const s=roughSoil(rough,x,y)
  assert.ok(s.f>=.3&&s.f<=1.5&&s.phi>=30*rad&&s.phi<=37*rad&&s.c>=0&&s.c<=350)
  if(s.f===.3){
   assert.equal(s.phi,30*rad)
   assert.equal(s.c,0)
   loose++
  }
  if(!(x%3||y%3)&&ejecta(x,y))belt++
 }
 const fraction=belt/(134*133)
 close(ring*(1-fraction)/((stones.length-ring)*fraction),3,.25)
 close(loose/area,.2,.03)
 return [...[2,5,10].map(d=>count(pits,d)),...[.15,.3,.5,1].map(d=>count(stones,d)),
  cover(pits),cover(stones),loose/area]
}
// The first three fixtures exercise individual tolerances. Also check a
// consecutive series as a population: a single 16 ha field at D >= 5 m
// has a Poisson standard deviation of 4.65%, larger than the 3% target.
for(const seeds of [[554,555,560],[1,2,3]]){
 const rows=seeds.map(sample)
 if(seeds[0]===554)for(const row of rows)checkCounts(row,1)
 const avg=rows[0].map((_,i)=>rows.reduce((s,a)=>s+a[i],0)/rows.length)
 checkCounts(avg,rows.length)
 close(avg[7],Math.PI/4*2*.077*Math.log(10),.03*.279)
 close(avg[8],.0092,.03*.0092)
 console.log('PASS 16 ha each',seeds,'craters/ha, rocks/ha, area fractions',avg)
}

// At full slip the remaining drawbar pull has to carry the uphill weight.
function limit(soil){
 let lo=0,hi=Math.PI/2
 for(let i=0;i<50;i++){
  const a=(lo+hi)/2,W=180*MOON.g*Math.cos(a)/6
  const q=wheel(W,1,.32,.144,soil)
  if(q.H-q.Rc>W*Math.tan(a))lo=a
  else hi=a
 }
 return lo/rad
}
{
 const weak={...SOIL,kc:.3*SOIL.kc,kphi:.3*SOIL.kphi,c:0,phi:30*rad}
 close(limit(weak),14.37,.005)
 close(limit(SOIL),20.60,.005)
 assert.ok(limit(weak)<limit(SOIL))
 for(const [k,a] of [[.04,9.1],[.1,21.8],[.18,35.8]])close(Math.atan(4*k)/rad,a,.06)
 console.log('PASS 180 kg grade limits (deg), loose and standard',limit(weak),limit(SOIL))
}

assert.equal(features.rough.extra,true)
for(const preset of Object.keys(levels)){
 assert.equal(realism(preset).rough,false)
 assert.equal(realism(preset,{rough:true}).rough,true)
}
{
 const w=init(),explicit=init({...presets.standard,realism:{rough:false}})
 assert.equal(w.v,40)
 assert.equal(w.realism.rough,false)
 assert.ok(!('rough' in w.terrain))
 assert.deepEqual(explicit,w)
 const legacy=copy(w)
 delete legacy.realism.rough
 assert.deepEqual(copy(restorePower(copy(legacy))),copy(w))
 for(const a of [legacy,w,explicit])advanceTicks(a,30*86400)
 assert.deepEqual(explicit,w)
 delete w.realism.rough
 assert.deepEqual(copy(w),copy(legacy))
 assert.equal(roughHeight(null,1,1),0)
 assert.deepEqual(roughSoil(null,1,1),{f:1,c:170,phi:SOIL.phi})
 assert.deepEqual(rocksNear(null,1,1,5),[])
 assert.deepEqual(cratersNear(null,1,1,5),[])
 console.log('PASS default, explicit off and legacy worlds through one day')
}
{
 const w=start(),r=w.terrain.rough,state=copy(r)
 assert.equal(r.seed,w.seed)
 assert.ok(r.keep.some(p=>!p.x&&!p.y&&p.r===60))
 for(const p of r.keep){
  assert.equal(roughHeight(r,p.x,p.y),0)
  assert.equal(roughSoil(r,p.x,p.y).f,1)
  assert.deepEqual(rocksNear(r,p.x,p.y,p.r),[])
 }
 const read=(a,x,y)=>[roughHeight(a,x,y),roughSoil(a,x,y),cratersNear(a,x,y,12),rocksNear(a,x,y,12)]
 const points=[[-120.2,-83.4],[68,3],[300,2],[500,-25],[-12500,0],[8,3000]]
 const data=points.map(p=>read(r,...p))
 for(let i=0;i<18000;i++)roughHeight(r,4*i,17)
 for(const a of [r,structuredClone(r),restorePower(copy(w)).terrain.rough]){
  for(let i=points.length-1;i>=0;i--)assert.deepEqual(read(a,...points[i]),data[i])
 }
 assert.deepEqual(r,state)
 assert.notDeepEqual(read(roughState(r.seed+1),...points[0]),data[0])
}
{
 const w=start(),off=init(),r=w.terrain.rough
 // An eastward section free of other bowls exposes the analytic profile.
 const pits=cratersNear(r,200,0,120)
 const p=pits.find(p=>p.x>110&&p.d>4&&p.depth>.08*p.d&&pits.every(q=>p===q||
  Math.hypot(Math.max(0,q.x-p.x-p.d,p.x-q.x),q.y-p.y)>q.d))
 const {x,y,d,depth}=p,z=ground(x,y)
 const h=u=>roughHeight(r,x+u*d,y)
 close(h(0),-depth)
 close(h(.25),-.75*depth)
 close(h(.5),0)
 close(h(.58),.16*depth)
 assert.ok(h(.58)<=.03*d)
 close(h(1),0)
 close((h(.500001)-h(.499999))/(.000002*d),4*depth/d,1e-5)
 for(const gap of [0,5,10,15,20]){
  const a=roughState(r.seed,[{x:x-10-gap,y,r:10}]),t=gap/20
  close(roughHeight(a,x,y),-depth*t*t*(3-2*t))
 }
 close(ground(x,y,w),z-depth)
 assert.equal(terrainDelta(x,y,w),0)
 const a={x,y,z:z+.03},b={x:x+d,y,z:ground(x+d,y)+.03}
 assert.ok(localLine(off,a,b)&&!localLine(w,a,b))
 const sun={el:.08,az:Math.PI/2},eye=z-depth+.1
 assert.ok(horizon(x,y,eye,sun.az,w)>sun.el)
 assert.equal(terrainLight(sun,x,y,eye,w),0)
 assert.equal(terrainLight(sun,x,y,z+.1,off),1)
 const slab=slabPlan({x,y,width:6},w)
 w.terrain.slabs=[{...slab,stage:'done'}]
 close(ground(x,y,w),slab.z)
 close(terrainDelta(x,y,w),slab.z-z+depth)
 delete w.terrain.slabs
 for(const v of [off,w])impactGround(v,{x,y,radius:1,depth:.2,escaped:.1})
 assert.notEqual(terrainDelta(x,y,w),terrainDelta(x,y,off))
 close(ground(x,y,w),ground(x,y,copy(w)))
 console.log('PASS crater profile, fade, line of sight, sunlight, grading and impact replay')
}
{
 const w=start(),t=w.terrain
 const p=rocksAt(w,150,0,50).find(p=>p.h>.15)
 const {x,y}=p,at=()=>rocksAt(w,x,y,.01)
 assert.deepEqual(at(),[p])
 const k=Math.round(x*SCALE)+STRIDE*Math.round(y*SCALE)
 t.road={[k]:1}
 assert.deepEqual(at(),[])
 delete t.road
 w.lines=[{kind:'road',built:2,points:[{x:x-1,y,s:0},{x:x+1,y,s:2}]}]
 assert.deepEqual(at(),[])
 w.lines=[]
 const slab=slabPlan({x,y,width:4},w)
 t.slabs=[slab]
 assert.deepEqual(at(),[p])
 slab.shown=3
 assert.deepEqual(at(),[])
 delete t.slabs
 const e=earthwork({x,y,width:3,height:3,depth:.1})
 moveEarth(w,e,e.total)
 assert.deepEqual(at(),[])
 delete t.works
 assert.deepEqual(at(),[p])
 excavate(w,p,1,.4)
 assert.deepEqual(at(),[])
 assert.deepEqual(rocksNear(t.rough,x,y,.01),[p])
}
{
 const x=300,y=2,soft=looseSoil(start(),x,y)
 assert.equal(soft.kc,SOIL.kc*.3)
 assert.equal(soft.kphi,SOIL.kphi*.3)
 for(const f of [0,.005,7]){
  const w=start(),r=w.rovers[0]
  Object.assign(r,{x,y,a:0})
  if(f===7)w.lines=[{kind:'road',built:4,points:[{x:x-2,y,s:0},{x:x+2,y,s:4}]}]
  else if(f)w.terrain.passes={[2*x+STRIDE*2*y]:1}
  const soil=f?{...SOIL,kc:SOIL.kc*(1+f),kphi:SOIL.kphi*(1+f)}:soft
  const th=Math.atan((ground(x+.3,y,w)-ground(x-.3,y,w))/.6)
  const load=vehicleMass(r)*MOON.g*Math.cos(th)/6
  step(w,[1,0])
  close(r.sink,wheel(load,0,.32,.144,soil).z)
 }
 const m=EXCAVATOR,w=start()
 const t=initializeChassis({kind:'excavator',id:60,x:x-m.axle,y:y-m.track})
 const z=u=>(ground(t.x+u,t.y+m.track,w)+ground(t.x+u,t.y-m.track,w))/2
 const grade=(z(m.axle)-z(-m.axle))/(2*m.axle)
 travel(w,t,.5,0,1/30)
 close(t.sink,rolling(m.mass,grade,1,m,soft).z)
 console.log('PASS cleared rocks, wheel sinkage, compacted tracks and paving')
}
{
 const w=start(),r=w.rovers[0],stones=rocksAt(w,200,0,120)
 const low=stones.find(p=>p.d<.22&&stones.every(q=>q===p||Math.hypot(q.x-p.x,q.y-p.y)>q.d/2+1))
 Object.assign(r,{x:low.x-.9,y:low.y,a:0})
 advanceTicks(w,90,[1,0],()=>r.x>low.x+.5)
 assert.ok(r.x>low.x+.5&&!r.stalled)
 const p=stones.find(p=>p.h>.45*.32&&p.h<.4&&!rockContact(w,p.x-4,p.y,p.x-1,p.y,.578,.32)&&
  Math.abs(ground(p.x,p.y,w)-ground(p.x-4,p.y,w))<.05)
 const a=start(),v=a.rovers[0]
 Object.assign(v,{x:p.x-3,y:p.y,a:0})
 advanceTicks(a,220,[1,0])
 const gap=p.x-v.x-.578-p.d/2
 assert.ok(v.stalled&&gap>0&&gap<.05)
 assert.equal(v.v,0)
 assert.deepEqual(a.history.filter(e=>e.type==='stalled').map(e=>e.detail),['rock'])
 advanceTicks(a,180,[-1,0])
 assert.ok(!v.stalled&&v.x<p.x-2)
 // A manual recovery must keep the pending delivery for an explicit retry.
 const rescue=start(),truck=rescue.rovers[0],goal={id:-2,x:1,y:10}
 Object.assign(truck,{x:p.x-1,y:p.y,a:0,stalled:goal})
 advanceTicks(rescue,120,[1,0])
 assert.deepEqual(truck.stalled,goal)
 assert.equal(rescue.history.at(-1).detail,'rock')
 const remote=start()
 Object.assign(remote.rovers[0],{x:p.x-1,y:p.y,a:0})
 assert.equal(actuate(remote,{kind:'rover',drive:1,reflex:{force:40}}),'')
 advanceTicks(remote,180)
 assert.equal(remote.pilot.stopped,'force')
 assert.equal(remote.history.at(-1).detail,'rock')
 const b=start(),rock=stones.find(p=>p.h>.45*EXCAVATOR.D)
 const t=initializeChassis({kind:'excavator',id:60,x:rock.x-rock.d/2-6,y:rock.y})
 b.heavy.push(t)
 function drive(throttle){
  assert.equal(command(b,'heavy',[{id:t.id,work:'drive',throttle}]),'')
  advanceTicks(b,240)
 }
 drive(1)
 assert.equal(t.phase,'blocked')
 assert.equal(t.wait,'rock')
 assert.equal(t.v,0)
 assert.ok(!t.fault)
 const clearance=rock.x-rock.d/2-t.x-5.08
 assert.ok(clearance>0&&clearance<.5/30)
 const stop=t.x
 drive(-1)
 assert.ok(t.x<stop-2&&!t.fault)
 // Both endpoint poses clear the rock. The drum clips it during the turn.
 const arm=5.08+rock.d/2-.0005
 const turn=initializeChassis({kind:'excavator',id:60,
  x:rock.x-arm*Math.cos(.015),y:rock.y-arm*Math.sin(.015)})
 const c=start()
 for(const a of [0,.09])assert.ok(!heavyCollision(c,turn,turn.x,turn.y,a))
 assert.ok(!creep(c,turn,0,0,.09))
 assert.equal(turn.wait,'rock')
 assert.ok(creep(c,turn,0,0,-.09))
 console.log('PASS rock contact and reverse, gaps (m)',gap,clearance)
}
{
 const w=start(),t=initializeChassis({kind:'excavator',id:60,x:38,y:36})
 w.heavy.push(t)
 const p={id:t.id,work:'go',x:t.x+150,y:t.y}
 // Low rocks on this traverse would stop the smaller rover.
 assert.ok(rockContact(w,t.x,t.y,p.x,p.y,.578,.32))
 assert.equal(command(w,'heavy',[p]),'')
 const batch=copy(w)
 const ticks=advanceTicks(w,450*30,undefined,()=>t.phase!=='go')
 assert.ok(t.phase==='ready'&&!t.fault&&Math.hypot(p.x-t.x,p.y-t.y)<.055)
 const used=advanceTicks(batch,4211)
 const loaded=restorePower(copy(batch))
 advanceTicks(loaded,ticks-used)
 assert.deepEqual(copy(loaded),copy(w))
 console.log('PASS excavator 150 m over low rocks, resumed mid-trip',ticks/30,'s')
}
for(const preset of ['intro','standard']){
 const w=fieldLaunch(start(preset)),r=w.rovers[0],p={x:r.x,y:r.y-150}
 assert.ok(rockContact(w,r.x,r.y,p.x,p.y,.578,.32))
 // The no-stop trip requires a surveyed strip. The companion known100
 // test starts without a map and checks the stop, scan and detour.
 for(let i=0;i<=150;i+=5)for(const dx of [-5,5])
  look(w,{x:r.x+dx,y:r.y-i,height:1.2,detail:.05,rays:72,by:1})
 restoreMapping(w)
 assert.ok(target(w,0,'point',null,p))
 assert.equal(routeKnown(w,[r,...r.path,p]).unknown,0)
 let prev=r
 for(const q of r.path){
  const dx=q.x-prev.x,dy=q.y-prev.y,d=Math.hypot(dx,dy),n=Math.ceil(d/.5)
  assert.ok(!rockContact(w,prev.x,prev.y,q.x,q.y,.578,.32))
  let z=ground(prev.x,prev.y,w)
  for(let i=1;i<=n;i++){
   const h=ground(prev.x+dx*i/n,prev.y+dy*i/n,w)
   assert.ok(Math.abs(h-z)<=.2*d/n+1e-9)
   z=h
  }
  prev=q
 }
 const batch=copy(w)
 let ticks=0
 while(r.goal&&ticks<42000){
  step(w)
  ticks++
  for(const b of rocksAt(w,r.x,r.y,2.1))if(b.h>.45*.32)
   assert.ok(Math.hypot(b.x-r.x,b.y-r.y)>.578+b.d/2)
 }
 assert.ok(!r.goal&&!r.stalled&&Math.hypot(p.x-r.x,p.y-r.y)<.08)
 assert.ok(!w.history.some(e=>e.type==='stalled'))
 if(preset==='intro'){
  let mixed=copy(batch),left=ticks
  for(const n of [10,100,2543,101,1001]){
   left-=advanceTicks(mixed,n)
   mixed=restorePower(copy(mixed))
  }
  advanceTicks(mixed,left)
  advanceTicks(batch,ticks)
  assert.deepEqual(copy(w),copy(batch))
  assert.deepEqual(copy(w),copy(mixed))
 }
 console.log('PASS 150 m,',preset,ticks/30,'s')
}

// Average over new and repeated rays separately. Only the former have
// to sample every height. Timing is diagnostic on shared hardware.
{
 const w=start(),off=init(),r=w.terrain.rough
 let sum=0
 function time(n,f){
  const t=performance.now()
  for(let i=0;i<n;i++)sum+=f(i)
  return 1000*(performance.now()-t)/n
 }
 for(const state of [null,r]){
  const height=i=>roughHeight(state,100+i%400,100+Math.floor(i/400)%400)
  time(160000,height)
  console.log('roughHeight (us, 1 m grid)',!!state,time(800000,height))
 }
 for(const x of [200,3000])for(const a of [off,w]){
  const ray=i=>terrainLight({el:.04,az:i*.02},x+.5*i,200,1,a)
  time(40,i=>ray(i+200))
  const first=time(160,ray),cached=time(80000,i=>ray(i%160))
  console.log('terrainLight (us, new/cached)',x,a.realism.rough,first,cached)
 }
 assert.ok(Number.isFinite(sum))
}
