import assert from 'node:assert/strict'
import {init,command,advanceTicks,restorePower,step,target,nextKit,frameMass} from '../src/sim.mjs'
import {bill,defaultDesign} from '../src/machines.mjs'
import {controllers,gearbox} from '../src/drives.mjs'
import {machineInterval,machineTick,machineSpeed,roverActive} from '../src/machine-duty.mjs'
import {configure,rates} from '../src/power.mjs'

const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
const make=(kind,control='chip',surface='solid')=>bill(kind,{...defaultDesign,control,surface})
const factory=items=>init({tier:'heavy',items:{battery:1,reactor:1,...items},
 realism:{wear:true,life:true,radiation:true,battery:true}})

// Charging, lighting or waiting to reach the dock does not load the
// traction controller. Neither does having a completed design in stock.
assert.equal(machineSpeed(undefined),1)
for(const r of [{},{lights:{head:true}},{recharging:true,goal:{}},{waitDock:{},service:'reactor'}])
 assert.equal(roverActive(r),false)
for(const r of [{v:.1},{dig:1},{goal:{}},{loading:{}},{hold:1}])assert.ok(roverActive(r))
{
 const s={}
 machineInterval({metal:{proven:{}}},s,()=>assert.fail('no machines'))
 assert.deepEqual(s,{})
}

// A cold tool has zero throughput. A real breaker interruption loses
// that start. Replaying a partial thermal interval must neither reset
// the hot plate nor duplicate its watt-seconds, dose or running hours.
{
 const w=factory({mre:1,lathe:1,extruder:1,starter:1})
 const c=w.cells[0],m=make('lLathe','B')
 c.k=m.id;c.machine=m;w.metal.proven[m.id]=m.local
 w.metal.stock.rod=2.2
 assert.equal(command(w,'metal',['hardware']),'')
 assert.equal(machineSpeed(m),0)
 advanceTicks(w,30*31)
 close(m.warm,31*m.watts);close(m.used,0)
 configure(w,'cell0',1,'off')
 const dose=m.dose
 advanceTicks(w,30*5)
 assert.ok(m.dose>dose);close(m.warm,0);close(m.used,0)
 configure(w,'cell0',1,'all')
 const ticks=30*100
 const slow=restorePower(copy(w))
 for(let i=0;i<ticks;i++)step(slow)
 const split=restorePower(copy(w))
 advanceTicks(split,311)
 assert.ok(split.span?.machines)
 const resumed=restorePower(copy(split))
 advanceTicks(resumed,ticks-311)
 advanceTicks(w,ticks)
 assert.deepEqual(copy(w),copy(slow))
 assert.deepEqual(copy(w),copy(resumed))
 close(m.warm,controllers.B.warmJ)
 close(m.used,(ticks-Math.ceil(controllers.B.warmJ*30/m.watts))/(30*3600))
 assert.equal(machineSpeed(m),m.speed)
 assert.ok(m.wear>m.shaftWear&&m.controlWear===m.wear)
}

// Battery operation must start the C rack before moving and must
// debit the control circuit in addition to the vehicle's auxiliaries.
{
 const w=factory({rover:1}),r=w.rovers[0],m=make('lRover','C')
 r.spec={...r.spec,mount:'none'}
 r.machine=m;w.metal.proven[m.id]=m.local
 assert.ok(target(w,0))
 const {x,y,kwh}=r
 assert.equal(rates(w).rovers[0],0)
 advanceTicks(w,30*100)
 assert.equal(r.x,x);assert.equal(r.y,y)
 close(m.warm,100*m.watts);close(m.used,0)
 assert.ok((kwh-r.kwh)*3.6e6>=m.warm)
 advanceTicks(w,30*15)
 assert.ok(Math.hypot(r.x-x,r.y-y)>0&&m.used>0)
}

// A lunar conveyor, lunar winder and imported assembly station can
// still deliver the original 60 kg kit. The same spindle cannot wind
// two motors at the same time. Reserve the legacy material only once.
{
 const w=init({tier:'heavy',items:{battery:1,reactor:1,mre:1,lathe:1,extruder:1,starter:1,parts:1},
  realism:{wear:true,life:true}})
 const add=(x,y,k,control)=>{
  const c={id:w.uid++,x,y,z:1.18,h:1,k,cost:frameMass(1)}
  if(k!=='fab'){
   c.machine=make(k,control)
   w.metal.proven[k]=c.machine.local
  }
  w.cells.push(c)
  return c
 }
 const belt=add(1,0,'lBelt'),coil=add(0,1,'lCoil','C')
 add(0,-1,'fab')
 assert.equal(nextKit(w),undefined)
 const spindle='cell'+coil.id
 const windLoad=()=>rates(w).loads.find(l=>l.id===spindle)
 w.feed=60.5;w.metal.stock.fiber=.5;w.metal.stock.aluminium=1
 assert.equal(command(w,'metal',['winding']),'')
 assert.equal(command(w,'assemble',[true]),'')
 close(windLoad().kw,1+controllers.C.input/1000)
 advanceTicks(w,3000)
 close(w.progress,0);close(w.feed,60);close(w.spares,230)
 advanceTicks(w,3000)
 assert.ok(w.progress>0)
 close(w.feed,0);close(w.spares,110)
 close(rates(w).lineKw,3.5*Math.min(belt.machine.speed,coil.machine.speed))
 advanceTicks(w,30000,undefined,()=>w.metal.job?.stage==='wind')
 assert.equal(w.metal.job.stage,'wind')
 const progress=w.progress,used=coil.machine.used
 close(rates(w).lineKw,0)
 configure(w,spindle,1,'off')
 advanceTicks(w,9000)
 close(w.metal.job.p,0);close(w.progress,progress);close(coil.machine.warm,0)
 configure(w,spindle,1,'all')
 advanceTicks(w,3000)
 close(w.metal.job.p,0);close(w.progress,progress)
 advanceTicks(w,8000*30,undefined,()=>!w.metal.job)
 close(w.metal.stock.winding,1);close(w.progress,progress)
 assert.ok(coil.machine.used>used&&rates(w).lineKw>0)
 advanceTicks(w,30000*30,undefined,()=>w.rovers.length)
 assert.equal(w.rovers.length,1);close(w.rovers[0].local,60)
 close(w.spares,110);close(w.progress,0)
 assert.ok(!w.assembly&&!w.tip&&belt.machine.wear>0&&coil.machine.wear>0)
}

// Run the builder circuit to each scheduled wear boundary. Disable
// wear for an introductory repeat with the same powered hours.
for(const wear of [true,false]){
 const m=make('lBuilder','chip','bare')
 const w={t:0,events:[],lost:[],rovers:[],cells:[],realism:{wear},metal:{builders:{0:m},proven:{lBuilder:m.local}}}
 const sample=(seconds,kw=.3005)=>{
  const s={rates:{loads:[{id:'builder0',kw,fraction:.5}]}}
  let dt=seconds
  machineInterval(w,s,t=>{dt=Math.min(dt,t)})
  w.t+=dt
  machineTick(w,s,dt,true)
  return dt
 }
 sample(3600,0)
 close(m.used,0);close(m.wear,0)
 const duration=7200*gearbox('bare').hours
 if(wear){
  close(sample(duration),.8*duration)
  close(sample(duration),.2*duration)
  close(m.wear,1);close(machineSpeed(m),0)
  sample(120)
  assert.deepEqual(w.events,['wearWarning','failure'])
  assert.equal(w.history[1].id,'builder0')
  assert.equal(w.history[1].detail,'drive')
 }else{
  sample(duration*2)
  close(m.wear,0);close(machineSpeed(m),m.speed)
 }
}
{
 // Equal explicit exposure with no moving parts. Limit only the
 // controller, leaving every shaft's wear gauge at zero.
 const chip=make('lMre'),tubes=make('lGlass','C')
 const w={t:0,coreDose:2,events:[],realism:{radiation:true},rovers:[],
  cells:[{id:41,machine:chip},{id:42,machine:tubes}],metal:{proven:{lMre:chip.local,lGlass:tubes.local}}}
 for(const [seconds,boundary] of [[2880,.8],[720,1]]){
  const s={rates:{loads:[]},dose:{coreRate:100}}
  let dt=Infinity
  machineInterval(w,s,t=>{dt=Math.min(dt,t)})
  close(dt,seconds)
  w.t+=dt;w.coreDose+=seconds/36
  machineTick(w,s,dt,true)
  close(chip.wear,boundary);close(tubes.wear,boundary/100)
  close(chip.shaftWear,0);close(tubes.shaftWear,0)
 }
 assert.deepEqual(w.events,['wearWarning','failure'])
 assert.equal(w.history[1].id,'cell41');assert.equal(w.history[1].detail,'board')
 assert.equal(machineSpeed(chip),0)
}
console.log('PASS machine cold start, battery work, interrupted tool replay, drive and controller failure')
