import assert from 'node:assert/strict'
import {init,restorePower,command,advanceTicks,outlook,roverContact,order,shippingQuote} from '../src/sim.mjs'
import {MOON,SOIL,wheel} from '../src/physics.mjs'
import {DISCHARGE_EFF} from '../src/rover.mjs'
import {WORM,PILLAR} from '../src/mapping-spec.mjs'
import {reach,shadow,cellAt,look,feel,coverage,tileCells,knownRocks} from '../src/mapping-record.mjs'
import {lanePlan,mappedRoute} from '../src/mapping-route.mjs'
import {wormGrip,wormWatts,carPoses,newWorm} from '../src/worm.mjs'
import {pillarGrip,pillarSleep,pillarSolar,pillarAwake,suggestPosts} from '../src/pillar.mjs'
import {STRIDE,changed,ground} from '../src/terrain.mjs'
import {roughState,rocksNear} from '../src/rough.mjs'
import {localNetwork} from '../src/radio.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {heavyContact} from '../src/heavy-space.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {breakCar,mappingReport,mappingLoads,restoreMapping} from '../src/mapping.mjs'

{
 const check=(x,y,tol=y*.01)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=tol,x+' differs from '+y+' by more than '+tol)
 const deg=Math.PI/180
 assert.equal(MOON.g,1.624)
 check(reach(1.2,.05),10.954)
 check(reach(3,.1),24.495)
 check(reach(5,.1),31.623)
 for(const [h,m] of [[.5,15],[1.2,3.33],[3,1.11]])check(shadow(h,.3,10),m)
 for(const [x1,y1,n,lengths] of [
  [100,100,1,[1090]],[60,40,1,[270]],[100,100,3,[490,360,360]],[200,200,5,[950,950,950,950,950]]
 ]){
  const plan=lanePlan({x0:0,y0:0,x1,y1},n,10)
  assert.deepEqual(plan.metres,lengths)
  assert.equal(plan.count,y1/10)
 }

 // A detached axle has no hose load. Each coupled follower carries one hose.
 for(const [mass,n,model,mm,pull,resistance] of [
  [5,2,WORM,3.17,3.23,.672],[10.8,4,WORM,3.33,7.05,1.490],[75,3,PILLAR,9.76,64.2,14.27]
 ]){
  const q=wheel(mass*MOON.g/n,1,model.D,model.b)
  check(q.z*1000,mm)
  check(n*q.H,pull)
  check(n*q.Rc,resistance)
 }
 const train=(angle,soil)=>Array.from({length:10},(_,i)=>({
  mass:i?WORM.tail+WORM.hose:WORM.mass,n:i?2:4,grade:angle*deg,soil
 }))
 const loose={f:.3,phi:30*deg,c:0}
 for(const [soil,values,limit] of [[SOIL,[14.1,31.5,53.1,63.5,81.7],17.5],[loose,[21.1,41.6,71.5,88.3],13.1]]){
  values.forEach((percent,i)=>check(wormGrip(train([0,5,10,12,15][i],soil)),percent/100,.005))
  let low=0,high=35
  for(let i=0;i<16;i++){
   const mid=(low+high)/2
   if(wormGrip(train(mid,soil))==null)high=mid
   else low=mid
  }
  check(low,limit)
 }
 for(const [a,p] of [[0,10.4],[5,20.1],[10,32.6],[12,38.9]])check(pillarGrip(a*deg),p/100,.005)
 const flat=train(0,SOIL),slip=wormGrip(flat)
 const drag=flat.reduce((sum,{mass,n})=>sum+n*wheel(mass*MOON.g/n,slip,WORM.D,WORM.b).Rc,0)
 const watts=wormWatts(100,10,false,drag,slip)
 check(watts,33.3)
 check(wormWatts(100,10,true,drag,slip),40.4)
 const seconds=1090/WORM.speed
 check(seconds,21800)
 check(watts*seconds/(3.6e6*DISCHARGE_EFF),.212)
 check(WORM.bypass/WORM.speed+2*WORM.detach,238)
 check(pillarSleep(100),7.62)
 check(pillarSleep(100)*14*24/(1000*DISCHARGE_EFF),2.69)
 check(pillarSolar(1),218)
}
{
 const w={t:75,terrain:{estimated:true}}
 const eye={x:-10,y:-5,height:3,detail:.1,rays:160,by:300}
 assert.equal(cellAt(w,-10,-5),null)
 assert.equal(w.mapping,undefined)
 const first=look(w,eye)
 assert.ok(first.seen>1800)
 assert.deepEqual(first.changed,[])
 assert.equal(coverage(w,{x0:-20,y0:-15,x1:0,y1:5}),1)
 assert.equal(cellAt(w,15,-5),null)
 assert.deepEqual(cellAt(w,-10,-5),{z:0,rock:0,slip:null,firm:null,by:300,t:60})
 feel(w,-10,-5,{slip:.74,firm:.4,by:42})
 assert.deepEqual(cellAt(w,-10,-5),{z:0,rock:0,slip:.74,firm:.4,by:42,t:60})
 // A 26 cm obstruction at 15 m hides the next 1.42 m. The shadow keeps
 // its old timestamp even though the illuminated cells get a fresh one.
 w.mapping.left.push({id:17,x:5,y:-5,a:0})
 w.t=121
 const {changed}=look(w,eye)
 assert.equal(changed.length,1)
 assert.equal(changed[0].was.rock,0)
 assert.equal(changed[0].now.rock,.26)
 assert.equal(knownRocks(w,5,-5,1)[0].h,.26)
 assert.equal(cellAt(w,6,-5).t,60)
 assert.equal(cellAt(w,7,-5).t,120)
 assert.deepEqual(cellAt(w,-10,-5),{z:0,rock:0,slip:.74,firm:.4,by:300,t:120})
 const saved=JSON.parse(JSON.stringify(w))
 for(const [key,str] of Object.entries(w.mapping.tiles)){
  assert.equal(str.length,3072)
  assert.equal(atob(str).length,2304)
  assert.equal(tileCells(w,key).length,256)
  assert.deepEqual(tileCells(w,key),tileCells(saved,key))
 }
 assert.deepEqual(look(saved,eye),look(w,eye))
 assert.deepEqual(saved,w)
}

const copy=w=>JSON.parse(JSON.stringify(w))
const send=(w,a)=>command(w,'mapping',[a])
function world(n=1,flat=true,p=0){
 const w=init({tier:'heavy',items:{reactor:1,battery:1,rover:1,groundWorm:n,watchPillar:p}})
 assert.ok(!('mapping' in w))
 if(flat)w.terrain.estimated=true
 for(let i=0;i<n+p;i++)assert.equal(send(w,{do:'unpack',kind:i<n?'worm':'pillar'}),'')
 return w
}
function area(w,x0=30,y0=0,a=60,b=40){
 const worms=w.mapping.worms.map(t=>t.id).reverse()
 assert.equal(send(w,{do:'area',x0,y0,x1:x0+a,y1:y0+b,worms}),'')
 return w.mapping.areas.at(-1)
}
function compare(w,ticks){
 const batch=copy(w),slow=copy(w)
 let mixed=copy(w),left=ticks
 advanceTicks(batch,ticks)
 for(let i=0;i<ticks;i++)advanceTicks(slow,1)
 for(const n of [1,7,121,43,320,730,91,35]){
  advanceTicks(mixed,n)
  left-=n
  mixed=restorePower(copy(mixed))
 }
 advanceTicks(mixed,left)
 assert.deepEqual(mixed,batch)
 assert.deepEqual(slow,batch)
 return batch
}
function measure(w,x0,x1){
 for(let x=x0;x<=x1;x+=10)look(w,{x,y:5,height:1.2,detail:.05,rays:72,by:31})
}
{
 const w=init(),a=copy(w)
 assert.ok(!('mapping' in w))
 for(const table of [w.plan.items,w.equipment,w.economy.prices]){
  assert.ok(!('groundWorm' in table)&&!('watchPillar' in table))
 }
 assert.deepEqual(mappingReport(w),{worms:[],pillars:[],areas:[],news:[],left:[]})
 assert.equal(send(w,{do:'unpack',kind:'worm'}),'missing')
 assert.deepEqual(copy(w),a)
 const before=copy(w)
 const loads=[]
 mappingLoads(w,(...args)=>loads.push(args))
 assert.deepEqual(loads,[])
 assert.deepEqual(copy(w),before)
 const restored=restorePower(copy(w))
 assert.deepEqual(copy(restored),a)
 advanceTicks(a,108000)
 advanceTicks(restored,108000)
 assert.deepEqual(a,restored)
 assert.ok(!('mapping' in a))
 const empty=copy(w)
 empty.mapping={}
 restoreMapping(empty)
 advanceTicks(empty,108000)
 delete empty.mapping
 assert.deepEqual(empty,a)
 w.free=true
 w.credits=1000
 const pending=copy(w)
 const q=shippingQuote(w,'small',{groundWorm:1,watchPillar:1})
 assert.equal(q.mass,132)
 assert.equal(q.volume,.58)
 assert.ok(Math.abs(q.goods-.95*(40+50))<1e-8)
 assert.deepEqual(copy(w),pending)
 assert.equal(order(w,'small',{groundWorm:1,watchPillar:1}),'')
 assert.ok(Number.isFinite(w.credits)&&w.credits<1000)
 assert.equal(w.equipment.groundWorm,0)
 assert.equal(w.equipment.watchPillar,0)
}
{
 const w=fieldLaunch(init({tier:'heavy',items:{reactor:1,rover:1,groundWorm:1},realism:{preset:'standard',radio:false}}))
 assert.equal(send(w,{do:'unpack',kind:'worm'}),'')
 assert.ok(!w.mapping&&w.uplink[0].cmd==='mapping')
 advanceTicks(w,w.uplink[0].due)
 assert.equal(w.mapping.worms.length,1)
 assert.equal(w.equipment.groundWorm,0)
}
{
 const w=init({tier:'heavy',items:{groundWorm:1}})
 w.landers.push({x:0,y:0,tier:'giant'})
 for(let i=0;i<8;i++)w.landers.push({x:12*Math.cos(i*Math.PI/4),y:12*Math.sin(i*Math.PI/4),tier:'giant'})
 assert.equal(send(w,{do:'unpack',kind:'worm'}),'space')
 assert.ok(!w.mapping&&w.equipment.groundWorm===1)
}
{
 const w=world(1,true,1),t=w.mapping.worms[0],p=w.mapping.pillars[0]
 assert.ok(carPoses(t).every(q=>Math.hypot(q.x,q.y)<=15&&Math.hypot(q.x-p.x,q.y-p.y)>1))
 assert.ok(roverContact(w,w.rovers[0],t.x,t.y))
 assert.ok(roverContact(w,w.rovers[0],p.x,p.y))
 assert.equal(send(w,{do:'area',x0:10,y0:0,x1:29,y1:20,worms:[1]}),'invalid')
 assert.equal(send(w,{do:'post',id:p.id,x:40,y:6}),'route')
 assert.equal(send(w,{do:'night',id:p.id,mode:'invalid'}),'invalid')
 const a=area(w)
 advanceTicks(w,700)
 assert.ok(t.metres>0&&t.metres<2)
 const known=copy(w.mapping)
 mappingReport(w)
 outlook(w)
 assert.deepEqual(w.mapping,known)
 compare(w,2700)
 assert.equal(send(w,{do:'hold',id:t.id}),'')
 const x=t.x
 advanceTicks(w,90*30)
 assert.equal(t.x,x)
 assert.equal(send(w,{do:'go',id:t.id}),'')
 advanceTicks(w,90*30)
 assert.ok(t.x>x)
 assert.equal(send(w,{do:'drop',id:a.id}),'')
 assert.equal(w.mapping.areas.length,0)
}
{
 const w=world(),t=w.mapping.worms[0],r=w.rovers[0]
 area(w)
 advanceTicks(w,540*30)
 const x=t.x
 assert.ok(t.leg)
 const old={x:r.x,y:r.y}
 Object.assign(r,{x:t.x+1,y:t.y})
 advanceTicks(w,100*30)
 assert.equal(t.phase,'wait')
 assert.equal(t.why,'traffic')
 assert.equal(t.x,x)
 Object.assign(r,old)
 advanceTicks(w,120*30)
 assert.equal(t.phase,'survey')
 assert.ok(t.x>x)
}
{
 const w=world(),t=w.mapping.worms[0]
 const h=initializeChassis({kind:'excavator',id:60,x:t.x+6,y:t.y,a:Math.PI})
 w.heavy.push(h)
 assert.equal(command(w,'heavy',[{id:h.id,work:'drive',throttle:1}]),'')
 advanceTicks(w,5*30)
 assert.ok(h.metres>0&&!h.v)
 assert.ok(!heavyContact(w,t.x,t.y,.33))
}
{
 const w=world(),t=w.mapping.worms[0]
 w.crew.eva={x:t.x+1.5,y:t.y,z:0,phase:'outside',unlimited:true,route:[],move:{x:-1,y:0},distance:0}
 advanceTicks(w,3*30)
 assert.ok(w.crew.eva.x<t.x+1.5&&w.crew.eva.x>=t.x+.79)
}
for(const flat of [true,false]){
 const w=world(1,flat),a=area(w),t=w.mapping.worms[0]
 let start=null,last=0
 advanceTicks(w,8000*30,undefined,()=>{
  assert.ok(t.metres-last<=2+1e-8)
  last=t.metres
  if(!t.entry&&start==null)start=w.t
  return !!a.t
 })
 assert.ok(start>0&&a.t===w.t&&a.lanes.length===4&&a.lanes.every(l=>l.done))
 const h=(a.t-start)/3600
 assert.ok(h>=1.5&&h<=1.8)
 assert.equal(a.known,coverage(w,a))
 assert.ok(a.known>=.95&&t.kwh>1)
 assert.ok(cellAt(w,50,5).slip!=null&&cellAt(w,50,5).firm===1)
 console.log('PASS 60 x 40 m',flat?'flat':'Moon',h.toFixed(4),'h, coverage',a.known)
}
{
 const w=world(3),m=w.mapping,a=area(w,60,-60,100,100)
 assert.deepEqual(a.lanes.map(l=>l.worm),[1,2,3,1,2,3,1,2,3,1])
 let nearest=Infinity
 advanceTicks(w,20000*30,undefined,()=>{
  const line=m.worms.map(carPoses)
  for(let i=1;i<3;i++)for(let j=0;j<i;j++)for(const p of line[i])for(const q of line[j]){
   const d=(p.x-q.x)**2+(p.y-q.y)**2
   if(d<nearest)nearest=d
  }
  return m.worms.every(t=>t.phase==='idle')
 })
 assert.ok(a.t&&a.lanes.every(l=>l.done)&&a.known>=.95)
 assert.ok(m.worms.every(t=>t.phase==='idle'&&t.kwh===1.48))
 assert.ok(nearest>=.66**2)
 console.log('PASS 3 trains, closest approach',Math.sqrt(nearest).toFixed(3),'m')
}
{
 const w=world(1,true,1),m=w.mapping,t=m.worms[0],a=area(w)
 advanceTicks(w,1000*30)
 const expected=carPoses(t)[2],used=t.used,x=t.x
 assert.equal(breakCar(w,t.id,2,'test'),'')
 advanceTicks(w,10*30)
 assert.equal(send(w,{do:'night',id:m.pillars[0].id,mode:'relay'}),'')
 assert.equal(compare(w,240*30).mapping.worms[0].cars.length,9)
 advanceTicks(w,228*30-1)
 assert.equal(t.cars.length,10)
 assert.equal(t.x,x)
 advanceTicks(w,1)
 assert.equal(t.cars.length,9)
 assert.equal(t.phase,'survey')
 assert.equal(m.left.length,1)
 assert.ok(t.used>used&&t.kwh<1.36)
 const wreck=m.left[0]
 assert.equal(wreck.x,expected.x)
 assert.equal(wreck.y,expected.y)
 assert.equal(cellAt(w,wreck.x,wreck.y).rock,.26)
 assert.equal(mappedRoute(w,t,wreck,WORM),null)
 advanceTicks(w,6500*30,undefined,()=>{
  for(const p of carPoses(t))assert.ok(Math.hypot(p.x-wreck.x,p.y-wreck.y)>.44)
  return !!a.t
 })
 assert.ok(a.t&&a.known>=.95)
 assert.equal(breakCar(w,t.id,8,'test'),'')
 advanceTicks(w,60*30)
 assert.equal(t.cars.length,8)
 assert.equal(m.left.length,2)
 assert.equal(breakCar(w,t.id,0,'test'),'')
 assert.equal(t.phase,'blocked')
 assert.equal(t.why,'lead')
}
{
 const w=world(1,false),t=w.mapping.worms[0]
 w.terrain.rough=roughState(100)
 const a=area(w,55,0,40,20)
 let nearest=Infinity,steepest=0
 // Subdivide even between model boundaries to check the whole swept train.
 for(let i=0;i<1200&&!a.t;i++){
  const before=carPoses(t)
  advanceTicks(w,4*30)
  for(const [k,p] of carPoses(t).entries()){
   for(const r of rocksNear(w.terrain.rough,p.x,p.y,2))if(r.h>=.09)
    nearest=Math.min(nearest,Math.hypot(r.x-p.x,r.y-p.y)-r.d/2)
   const q=before[k],d=Math.hypot(p.x-q.x,p.y-q.y)
   if(d>1e-6)steepest=Math.max(steepest,Math.atan2(Math.abs(ground(p.x,p.y,w)-ground(q.x,q.y,w)),d))
  }
 }
 assert.ok(a.t&&a.known>.95)
 assert.ok(nearest>=.38-1e-6&&nearest<1)
 assert.ok(steepest<=35*Math.PI/180)
 console.log('PASS rough terrain, minimum rock clearance',nearest.toFixed(3),'m, peak grade',(steepest*180/Math.PI).toFixed(2),'deg')
}
{
 const w=world(1,false),t=w.mapping.worms[0]
 for(let i=510;i<=520;i++)for(let j=34;j<=66;j++)w.terrain.dz[i+STRIDE*j]=-1.5
 changed(w.terrain,51,5,3)
 area(w)
 advanceTicks(w,1200*30,undefined,()=>t.phase==='blocked')
 assert.ok(t.x>45&&t.x<50.9&&t.phase==='blocked')
 assert.ok(cellAt(w,51,5).z<cellAt(w,50,5).z-1)
}
{
 // The whole train starts on the same incline so the rear cars
 // cannot make up the lead's traction deficit from a level approach.
 const w=world(1,false),t=w.mapping.worms[0]
 Object.assign(t,newWorm(t.id,35,5,0))
 for(let i=220;i<=470;i++)for(let j=-60;j<=160;j++)
  w.terrain.dz[i+STRIDE*j]=(i/10-34)*.26-ground(i/10,j/10)
 changed(w.terrain,35,5,20)
 area(w,55,0,20,20)
 advanceTicks(w,60*30)
 assert.ok(t.leg.walk&&t.leg.slip>.6)
 assert.ok(Math.abs(t.metres-11*(60-1/30)/3600)<1e-8)
}
{
 const w=world(1,false),t=w.mapping.worms[0]
 const a=area(w)
 advanceTicks(w,1200*30)
 t.kwh=.013
 w.span=null
 advanceTicks(w,1800*30,undefined,()=>t.phase==='charge')
 assert.equal(t.phase,'charge')
 assert.ok(t.kwh>0&&Math.hypot(t.x,t.y)<=15)
 const loads=[]
 mappingLoads(w,(...args)=>loads.push(args))
 assert.equal(loads[0][2],.2)
 advanceTicks(w,36000*30,undefined,()=>t.phase==='resume')
 assert.equal(t.kwh,1.48)
 advanceTicks(w,7200*30,undefined,()=>!!a.t)
 assert.ok(a.t&&a.lanes.every(l=>l.done))
}
{
 const w=world(0,false,1),m=w.mapping,p=m.pillars[0]
 const box={x0:20,y0:0,x1:65,y1:20}
 assert.deepEqual(suggestPosts(w,box,3),[])
 assert.equal(mappedRoute(w,p,{x:40,y:6},{...PILLAR,unknown:false}),null)
 measure(w,10,50)
 const before=copy(w)
 const posts=suggestPosts(w,box,2)
 assert.equal(posts.length,2)
 assert.ok(posts.every(q=>q.seen>0&&q.link&&q.grade<=8*Math.PI/180&&cellAt(w,q.x,q.y)))
 assert.deepEqual(copy(w),before)
 const other=copy(w)
 for(let x=61;x<70;x++)for(let y=0;y<20;y++){
  assert.equal(cellAt(w,x,y),null)
  other.terrain.dz[10*x+STRIDE*10*y]=70
 }
 changed(other.terrain,65,10,15)
 assert.deepEqual(suggestPosts(other,box,2),posts)
 assert.equal(send(w,{do:'post',id:p.id,x:40,y:6}),'')
 advanceTicks(w,600*30,undefined,()=>{
  assert.ok(cellAt(w,p.x,p.y))
  return p.phase==='raise'
 })
 assert.equal(p.mast,0)
 const arrival=w.t
 advanceTicks(w,11*30)
 assert.ok(p.mast>0&&p.mast<1)
 const after=compare(w,70*30)
 assert.equal(after.mapping.pillars[0].phase,'watch')
 advanceTicks(w,49*30)
 assert.equal(w.t,arrival+60)
 assert.ok(pillarAwake(w,p))
 assert.equal(p.next,w.t+3600)
 const pit=(x,dz)=>{
  w.terrain.dz[10*x+STRIDE*60]=dz
  changed(w.terrain,x,6,1)
 }
 const old=cellAt(w,43,6),hidden=cellAt(w,47,6)
 pit(43,-.15)
 pit(45,1.5)
 pit(47,-.2)
 advanceTicks(w,3600*30-1)
 assert.deepEqual(cellAt(w,43,6),old)
 advanceTicks(w,1)
 assert.ok(Math.abs(cellAt(w,43,6).z-old.z+.15)<.01)
 assert.deepEqual(cellAt(w,47,6),hidden)
 assert.ok(m.news.some(q=>q.x===43&&q.y===6&&q.t===w.t&&q.by===p.id))
 assert.ok(!m.news.some(q=>q.x===47&&q.y===6))
 assert.equal(send(w,{do:'post',id:p.id,x:33,y:5}),'')
 assert.equal(p.phase,'fold')
 advanceTicks(w,60*30)
 assert.equal(p.mast,0)
 assert.equal(p.x,40)
 advanceTicks(w,180*30)
 assert.equal(p.phase,'watch')
 assert.equal(p.x,33)
 p.kwh=.59
 w.sun={...w.sun,az:null,vis:0}
 w.span=null
 advanceTicks(w,60*30)
 assert.ok(p.returning&&p.mast===0)
 advanceTicks(w,600*30,undefined,()=>p.phase==='charge')
 assert.equal(p.phase,'charge')
 advanceTicks(w,63000*30,undefined,()=>p.phase==='watch')
 assert.ok(p.phase==='watch'&&p.x===33&&p.kwh>2.9)
}
{
 const w=world(1,false,1),t=w.mapping.worms[0],p=w.mapping.pillars[0]
 Object.assign(w.rovers[0],{x:45,y:5})
 for(let i=174;i<=186;i++)for(let j=-42;j<=30;j++)w.terrain.dz[i+STRIDE*j]=4
 changed(w.terrain,18,0,6)
 assert.deepEqual(localNetwork(w),[false])
 area(w,30,0,20,20)
 advanceTicks(w,600*30,undefined,()=>t.phase==='back')
 assert.equal(t.phase,'back')
 const stop=t.x
 advanceTicks(w,60*30,undefined,()=>t.phase==='wait')
 assert.ok(t.x<stop&&t.why==='radio')
 assert.equal(send(w,{do:'hold',id:t.id}),'')
 assert.equal(send(w,{do:'go',id:t.id}),'')
 assert.equal(send(w,{do:'post',id:p.id,x:14,y:11}),'')
 advanceTicks(w,600*30,undefined,()=>p.phase==='watch')
 assert.deepEqual(localNetwork(w),[true])
 advanceTicks(w,300*30)
 assert.ok(t.x>stop&&t.phase==='survey')
 w.sun={vis:0}
 assert.deepEqual(localNetwork(w),[false])
 assert.equal(send(w,{do:'night',id:p.id,mode:'relay'}),'')
 assert.deepEqual(localNetwork(w),[true])
}
{
 const quiet=world(0),busy=world()
 area(busy)
 const time=w=>{
  const start=performance.now()
  advanceTicks(w,108000)
  return performance.now()-start
 }
 const ms=time(busy)-time(quiet)
 assert.ok(busy.mapping.worms[0].metres>170)
 assert.ok(ms<1500,'one hour of survey added '+ms+' ms')
 console.log('PASS mapping100, one simulated hour added',ms.toFixed(1),'ms')
}
