import assert from 'node:assert/strict'
import {init,advanceTicks,command,restorePower} from '../src/sim.mjs'
import {breakMachine,mappingReport,breakCar} from '../src/mapping.mjs'
import {newWorm,carPoses,towForce,wormMass,wormPack,hanging} from '../src/worm.mjs'
import {carLife,wearInterval} from '../src/mapping-fault.mjs'
import {look,reach,coverage,knownRocks} from '../src/mapping-record.mjs'
import {pillarAwake,suggestPosts,pillarSpec} from '../src/pillar.mjs'
import {roughState} from '../src/rough.mjs'
import {STRIDE,changed,ground} from '../src/terrain.mjs'
import {mappingCargo} from '../src/town-cargo.mjs'

const copy=w=>JSON.parse(JSON.stringify(w))
const send=(w,a)=>assert.equal(command(w,'mapping',[a]),'',JSON.stringify(a))
const check=(x,y,tol=.000001)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
const deg=Math.PI/180
function yard(n=1,s=0,p=0,flat=true){
 const w=init({tier:'heavy',items:{reactor:1,battery:1,rover:1,groundWorm:n,serviceRobot:s,watchPillar:p}})
 if(flat)w.terrain.estimated=true
 for(let j=0;j<n+s+p;j++)send(w,{do:'unpack',kind:j<n?'worm':j<n+s?'tender':'pillar'})
 return w
}
function area(w,x0=30,y0=0,x1=90,y1=40){
 send(w,{do:'area',x0,y0,x1,y1,worms:w.mapping.worms.map(t=>t.id)})
 return w.mapping.areas.at(-1)
}
const run=(w,s,stop)=>advanceTicks(w,Math.round(s*30),undefined,stop)
function survey(w,end=80){
 for(let x=10;x<=end;x+=10)look(w,{x,y:5,height:1.2,detail:.05,rays:72,by:31})
}
function replay(w,seconds){
 // Compare every saved property, including partial moves and scan times.
 const n=Math.round(seconds*30),batch=copy(w)
 let mixed=copy(w),used=0
 advanceTicks(batch,n)
 for(const span of [5,73,3001,8200,9047,34511,50073]){
  if(used+span>=n)break
  used+=advanceTicks(mixed,span)
  mixed=restorePower(copy(mixed))
 }
 advanceTicks(mixed,n-used)
 assert.deepEqual(copy(batch),copy(mixed))
 return batch
}
{
 const w=yard(),t=w.mapping.worms[0]
 const leg={x:t.x+2,y:t.y,seconds:40}
 assert.equal(wearInterval(w,t,leg,()=>{}),undefined)
 w.realism.wear=true
 for(const [d,expect,tol] of [[1090,.401,.07],[270,.119,.05]]){
  let faults=0
  for(let i=0;i<200;i++){
   w.seed=i
   const s=wearInterval(w,t,leg,()=>{})
   if(s.next<=d)faults++
  }
  check(faults/200,expect,tol)
  console.log('PASS distance to first failure within',d,'m',faults,'of 200')
 }
 w.seed=554
 area(w)
 const car=t.cars[3]
 car.metres=carLife(w.seed,car)-1
 const done=replay(w,90)
 assert.ok(done.history.some(e=>e.type==='failure'&&e.id==='worm'+car.id))
 assert.equal(done.mapping.worms[0].phase,'repair')
}
{
 const w=yard(1,0,0,false),t=w.mapping.worms[0]
 area(w,70,60,130,100)
 run(w,3600,()=>t.why==='radio')
 assert.equal(t.phase,'wait')
 const old=t.metres
 run(w,180000,()=>t.phase==='charge')
 assert.ok(t.kwh>0&&t.phase==='charge'&&t.metres>old)
 run(w,35000,()=>t.phase==='resume')
 check(t.kwh,1.48)
 // Model a clear line of sight after a relay is put on the measured strip.
 w.equipment.watchPillar=1
 send(w,{do:'unpack',kind:'pillar'})
 const p=w.mapping.pillars[0]
 send(w,{do:'post',id:p.id,x:80,y:60})
 run(w,4000,()=>t.phase==='survey'&&t.x>95)
 assert.ok(p.mast===1&&t.x>95&&t.phase==='survey')
}

for(const [n,...box] of [[1,-95,-70,-35,-30],[3,35,-70,135,30]]){
 const w=yard(n,0,0,false),m=w.mapping
 w.terrain.rough=roughState(554)
 const a=area(w,...box)
 let nearest=Infinity,grade=false
 run(w,15000,()=>{
  for(const t of m.worms){
   if(t.why==='grade')grade=true
   const list=knownRocks(w,t.x,t.y,10).filter(r=>r.h>=.09)
   for(const p of carPoses(t))for(const r of list)nearest=Math.min(nearest,Math.hypot(p.x-r.x,p.y-r.y)-r.d/2)
  }
  return !!a.t||m.worms.every(t=>t.phase==='wait'||t.phase==='blocked'&&!t.retry)
 })
 assert.ok(!grade&&a.t&&a.known>=.95&&nearest>=.38-1e-6)
 console.log('PASS local step detour',n,'trains',a.known,'covered',nearest.toFixed(3),'m clearance')
}
{
 const w=yard(2),m=w.mapping,t=m.worms[0],a=area(w)
 run(w,1000)
 const before=m.worms.reduce((s,t)=>s+t.kwh+t.used,0)
 assert.equal(breakCar(w,t.id,0),'')
 run(w,5000,()=>m.worms.length===1)
 const q=m.worms[0]
 assert.equal(m.worms.length,1)
 assert.ok(q.cars.length===19&&m.left.length===1&&m.left[0].lead)
 check(m.left[0].kwh,.4)
 check(q.kwh+q.used+t.used+m.left[0].kwh,before)
 run(w,8000,()=>!!a.t)
 assert.ok(a.t&&a.known>=.95&&a.lanes.every(l=>l.done))
}
{
 const w=yard(),t=w.mapping.worms[0]
 assert.equal(breakCar(w,t.id,0),'')
 run(w,60)
 assert.equal(t.why,'lead')
}

function ramp(w,x0,x1,angle){
 for(let i=250;i<=750;i++)for(let j=-100;j<=200;j++){
  const dz=(Math.max(x0,Math.min(x1,i/10))-x0)*Math.tan(angle*deg)
  w.terrain.dz[i+STRIDE*j]=dz-ground(i/10,j/10)
 }
 changed(w.terrain,50,5,40)
}

{
 for(const [angle,f] of [[0,4],[17.5,6.3],[35,8.1]])check(towForce(angle*deg),f,.02*f)
 const w=yard(1,0,0,false),t=w.mapping.worms[0]
 Object.assign(t,newWorm(t.id,42,5))
 ramp(w,35,42,20)
 survey(w)
 assert.equal(breakCar(w,t.id,3),'')
 assert.equal(t.phase,'tow')
 run(w,3000,()=>t.phase==='repair')
 assert.ok(t.x>=45.2&&t.leg.seconds===238)
 run(w,238)
 assert.equal(t.cars.length,9)
}
for(const [n,k,length,mass,pack] of [[10,4,7.2,57.15,1.48],[20,9,15.2,108.65,2.68],[30,14,23.2,160.15,3.88]]){
 const w=yard(1,0,0,false),t=w.mapping.worms[0]
 Object.assign(t,newWorm(t.id,42,5))
 while(t.cars.length<n)t.cars.push({id:'extra'+t.cars.length,fault:''})
 t.kwh=wormPack(t)
 check(wormMass(n),mass)
 check(t.kwh,pack)
 check(hanging(n),k)
 check(mappingReport(w).worms[0].length,length)
 if(n===30)continue
 // 3.8 m of run on a 40 degree incline = 4.96 m on the slope.
 ramp(w,46,49.8,40)
 for(const y of [-5,5,15])for(let x=34;x<=72;x+=8)look(w,{x,y,height:3,detail:.1,rays:160,by:20})
 const a=area(w,42,0,62,20)
 run(w,10000,()=>t.x>=52||t.lane!==0)
 assert.ok(n===10?t.x<46&&a.missed===1:t.x>=52&&!a.missed)
}

{
 const w=yard(1,1),m=w.mapping,t=m.worms[0],r=m.tenders[0]
 w.spares=10
 area(w)
 run(w,1000)
 assert.equal(breakCar(w,t.id,3),'')
 run(w,238)
 assert.equal(t.cars.length,9)
 assert.equal(m.left.length,1)
 const id=m.left[0].id
 const other=replay(w,2200)
 run(w,2200,()=>t.cars.length===10)
 assert.equal(other.mapping.worms[0].cars.at(-1).id,id)
 assert.ok(!r.rack.length&&!m.left.length&&t.cars.at(-1).id===id)
 check(r.parts,8)
 assert.ok(r.used>0&&r.metres>0)
}
{
 const w=yard(1,2),m=w.mapping,t=m.worms[0]
 w.spares=20
 area(w)
 run(w,600)
 assert.equal(breakCar(w,t.id,0),'')
 run(w,10000,()=>!t.cars[0].fault)
 assert.equal(t.cars[0].fault,'')
 assert.equal(t.phase,'survey')
 check(m.tenders.reduce((sum,t)=>sum+t.parts,0)+w.spares,18)
 const first=m.tenders[0]
 assert.equal(breakMachine(w,first.id,'wheel'),'')
 run(w,5000,()=>!first.fault)
 assert.equal(first.fault,'')
}
{
 const w=yard(1,1),m=w.mapping,t=m.worms[0],r=m.tenders[0]
 survey(w)
 Object.assign(t,newWorm(t.id,50,5),{kwh:0,phase:'blocked',why:'power',after:'home'})
 run(w,1200,()=>r.phase==='work')
 assert.equal(r.job?.kind,'jump')
 const during=replay(w,3000)
 run(w,3100,()=>!r.job)
 check(t.kwh,.37,1e-5)
 assert.ok(t.phase==='home'&&r.kwh<2.63&&during.mapping.worms[0].kwh>.36)
}
{
 const w=yard(0,1,1),m=w.mapping,p=m.pillars[0],r=m.tenders[0]
 w.spares=10
 survey(w,210)
 send(w,{do:'post',id:p.id,x:208,y:5})
 run(w,2600,()=>p.phase==='watch')
 assert.equal(p.mast,1)
 assert.equal(breakMachine(w,p.id,'wheel'),'')
 const start=w.t
 run(w,6000,()=>!p.fault&&r.phase==='idle')
 assert.ok(!p.fault&&p.phase==='watch'&&r.phase==='idle'&&p.x===208)
 assert.ok(w.t-start>=3600&&w.t-start<=5760)
 check(r.parts,8)
 console.log('PASS pillar repair round trip',(w.t-start).toFixed(2),'s')
}
{
 const w=yard(1,1),m=w.mapping,t=m.worms[0],r=m.tenders[0]
 w.spares=0
 assert.equal(breakCar(w,t.id,0),'')
 run(w,120)
 assert.equal(r.why,'spares')
 assert.equal(mappingReport(w).worms[0].mendWhy,'spares')
 Object.assign(t,newWorm(t.id,100,5))
 w.spares=10
 assert.equal(breakCar(w,t.id,0),'')
 run(w,120)
 assert.equal(r.why,'route')
 const before=copy(w)
 assert.equal(mappingReport(w).worms[0].mendWhy,'route')
 assert.deepEqual(copy(w),before)
}
{
 const w=yard(1,1),m=w.mapping,t=m.worms[0]
 w.equipment.groundCars=2
 for(const n of [2,31,1.5])assert.equal(command(w,'mapping',[{do:'length',id:t.id,n}]),'invalid')
 send(w,{do:'length',id:t.id,n:20})
 run(w,2500)
 const report=mappingReport(w).worms[0]
 assert.equal(report.cars.length,20)
 check(report.mass,108.65)
 check(report.pack,2.68)
 check(report.length,15.2)
 assert.ok(!m.stock.length&&!w.equipment.groundCars)
 send(w,{do:'length',id:t.id,n:3})
 run(w,120)
 assert.equal(t.cars.length,3)
 assert.equal(m.stock.length,17)
}
{
 const w=yard(0,0,1),p=w.mapping.pillars[0]
 survey(w)
 w.spares=2
 send(w,{do:'post',id:p.id,x:45,y:5})
 run(w,700,()=>p.phase==='watch')
 assert.equal(breakMachine(w,p.id,'eye'),'')
 run(w,700,()=>p.phase==='idle')
 assert.ok(Math.hypot(p.x,p.y)<=15&&!p.mast)
 Object.assign(w.rovers[0],{x:p.x,y:p.y+3})
 send(w,{do:'mend',id:p.id})
 run(w,599)
 assert.equal(p.fault,'eye')
 run(w,601,()=>p.phase==='watch')
 assert.ok(p.x===45&&p.y===5&&p.phase==='watch'&&!p.fault)
 assert.equal(w.spares,0)
 assert.equal(breakMachine(w,p.id,'radio'),'')
 assert.ok(!pillarAwake(w,p))
}
{
 const w=yard(0,0,1)
 survey(w)
 const box={x0:10,y0:0,x1:70,y1:20},seen=[]
 for(const [h,kg,price,r,key] of [[1.8,60,40,18.97,'watchPillarShort'],[3,75,50,24.49,'watchPillar'],[5,95,65,31.62,'watchPillarTall']]){
  check(reach(h,.1),r,.01)
  check(pillarSpec(h).mass,kg)
  check(mappingCargo[key][2],price)
  const posts=suggestPosts(w,box,4,h)
  assert.ok(posts.length&&posts.every(p=>p.seen>=Math.PI*reach(h,.1)**2*.05))
  seen.push(posts[0].seen)
 }
 assert.ok(seen[0]<seen[1]&&seen[1]<seen[2])
}

// Seed each fresh axle with 90% of its sampled lifetime consumed. This
// accelerates the wear experiment tenfold without a gameplay multiplier.
for(const s of [0,1]){
 const w=yard(3,s),m=w.mapping
 const a=area(w,30,0,150,120)
 w.spares=20
 w.realism.wear=true
 const used=new Map()
 function age(){
  for(const t of m.worms)for(const c of t.cars)if(!c.fault&&used.get(c.id)!==(c.serial??0)){
   c.metres=carLife(w.seed,c)*.9
   used.set(c.id,c.serial??0)
  }
 }
 age()
 run(w,86400,age)
 const faults=w.history.filter(e=>e.type==='failure'&&e.id.startsWith('worm')).length
 const cars=m.worms.reduce((n,t)=>n+t.cars.filter(c=>!c.fault).length,0)
 const measured=Math.round(coverage(w,a)*120*120)
 assert.ok(faults>0&&measured>0&&cars<=30)
 check(w.t,86400)
 console.log('PASS 24 h accelerated wear, tenders',s,'failures',faults,'cars',cars,'surveyed m²',measured)
}
