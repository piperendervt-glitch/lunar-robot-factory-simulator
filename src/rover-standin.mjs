// Stands in for the electronics of a rover nobody has built yet: the motion of
// earth-rover.mjs behind sensors with ordinary faults. Its parts and its ground
// differ from the declared values on purpose, so that there is something to
// find out. The driver's side must never read this module's inside.
import {start,advance,rover as kit} from './earth-rover.mjs'
import {dice,bell} from './rover-link.mjs'
// Factors on the declared values. All chosen by hand, none measured.
export const quirks={
 rover:{rpm:.9,stall:.85,amps:1.12,idle:1.3,inner:1.4},
 ground:Object.fromEntries(['concrete','gravel','grass','timber'].map(k=>[k,{mu:.9,roll:1.6}]).concat(['sand','loam','clay'].map(k=>[k,{mu:.95,stiff:.6,friction:.93,cohesion:.8}])))
}
// Assumed sensors: encoder of 44 counts on the motor behind a 1:45 gearbox,
// a small chip for acceleration and turning, and a 12-bit current meter.
export const sensors={counts:1980,acc:.03,gyro:.1,bias:[.4,-.3,.5],volt:.01,amp:.01}
export const altered=(p=kit)=>({...p,...Object.fromEntries(Object.entries(quirks.rover).map(([k,f])=>[k,p[k]*f]))})
export function standin({p=kit,e,place=[0,0,0],charge=1,seed=7}){
 const roll=dice(seed),n=s=>s*bell(roll),env={...e,tuned:quirks.ground}
 const o=start(altered(p),place,env,{charge}),count=o.wheels.map(()=>0),turns=o.wheels.map(()=>[]);let rpm=[0,0,0,0]
 const D=180/Math.PI
 return {env,truth:o,
  drive(v){o.command=v},
  // Time passes for the machine only here. Encoders are read over 20 ms.
  advance(dt){advance(o,env,dt);o.wheels.forEach((w,i)=>{
   const list=turns[i];count[i]=Math.floor(w.angle/(2*Math.PI)*sensors.counts);list.push([o.t,count[i]])
   while(list.length>2&&o.t-list[1][0]>=.02-1e-9)list.shift()
   const [a,b]=[list[0],list.at(-1)];rpm[i]=b[0]>a[0]?(b[1]-a[1])/sensors.counts/(b[0]-a[0])*60:0})},
  sense(){return {volt:o.volts+n(sensors.volt),amp:Math.max(0,o.amps+n(sensors.amp)),rpm:[...rpm],acc:o.accel.map(v=>v+n(sensors.acc)),gyro:o.spin.map((v,i)=>v*D+sensors.bias[i]+n(sensors.gyro))}}}
}
