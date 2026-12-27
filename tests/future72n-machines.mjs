import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {heavyView} from '../src/heavy-view.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {excavationFinish} from '../src/future-digger.mjs'
import {shiftFinish} from '../src/future-machine-finish.mjs'
import {glazing} from '../src/future-rover.mjs'
import {carrier,paver,sinterHead} from '../src/future-machines.mjs'
import {carrierSpec,paverSpec,headSpec} from '../src/future-machine-spec.mjs'
import {rideState} from '../src/future-ride.mjs'
import {plan} from '../src/future-plan.mjs'

const near=(x,y,eps=1e-5)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y)
const scene=new T.Group(),metal=new T.MeshStandardMaterial()
const draw=heavyView({scene,metal,looseSoil:metal.clone(),support:(x,y,z)=>z,fieldFinish:shiftFinish})
scene.addEventListener('childadded',({child})=>{
 const s=child.name.match(/^heavy-1-(arm|wheel|chassis|upper)\d$/)
 if(s)excavationFinish(child.geometry,s[1])
})
// Directly query the 64-degree field of view at the outdoor assembly
// mark. At 22 m an 89 mm tooth spans about 3.5 native image pixels.
const f=rideState(plan.car,3).advance(12),{x,y,yaw:a}=f.heavy
const m=initializeChassis({kind:'excavator',id:1,x,y,a})
const before=JSON.stringify(m)
const frame={heavy:[m],sun:{vis:1}}
const camera=new T.Vector3(...f.rear)
const terrain=()=>f.heavy.z
draw(frame,camera,terrain,2,0,null,[],Math.tan(32*Math.PI/180)*Math.sqrt(3))
const part=s=>scene.getObjectByName('heavy-1-'+s+'2').geometry
const wheel=part('wheel'),drum=part('drum'),arm=part('arm')
const journal=[2.45,-1.60]
function circle(g,axis,r,n){
 const p=g.attributes.position,azimuth=new Set()
 for(let i=0;i<p.count;i++){
  const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)]
  const [u,v,w]=g===arm?[x-journal[0],z-journal[1],y]:[x,y,z]
  if(Math.abs(w-axis)>1e-5||Math.abs(Math.hypot(u,v)-r)>1e-5)continue
  const k=n*Math.atan2(v,u)/(2*Math.PI)
  near(k,Math.round(k),.00002)
  azimuth.add((Math.round(k)+n)%n)
 }
 assert.equal(azimuth.size,n)
}
// 0.347 + 0.038 - 0.011 = 0.374 m at the outer shoulder.
circle(wheel,.374,1.067,48)
circle(wheel,.385,1.056,48)
// The outer cap on the 271 mm bearing is recessed by 12 mm.
circle(arm,2.149,.271,48)
circle(arm,2.161,.259,48)
circle(drum,1.739,.807,64)
circle(drum,1.750,.796,64)
near(1.067*(1-Math.cos(Math.PI/48)),.002285,.000001)
near(.807*(1-Math.cos(Math.PI/64)),.000972,.000001)

// Integrate the piecewise linear coverage across actual triangles,
// including the backs of the teeth and all fastener shoulders.
function areaMean(g){
 const {position:p,dust,weather,finish}=g.attributes
 const tri=new T.Triangle()
 let sum=0,total=0
 for(let i=0;i<p.count;i+=3){
  tri.a.fromBufferAttribute(p,i)
  tri.b.fromBufferAttribute(p,i+1)
  tri.c.fromBufferAttribute(p,i+2)
  const area=tri.getArea()
  for(let k=i;k<i+3;k++){
   assert.ok(finish.getX(k)&64)
   near(weather.getX(k),dust.getX(k),.5001/65535+.0000001)
   sum+=area*dust.getX(k)/3
  }
  total+=area
 }
 return sum/total
}
const coverage=[wheel,drum,part('chassis'),part('motor')].map(areaMean)
console.log('projected deposit on tyre, drum, chassis and actuator',coverage)
// 72x replaces the blanket 80% on the rotating tools by retained
// mass, surface orientation, sheltered pockets, rotational shedding
// and swept contact. This rig has no separate hull-visibility mask.
near(coverage[0],.27,.02)
near(coverage[1],.40,.03)
near(coverage[2],.39,.03)
assert.ok(coverage[3]<.125)
// The two fixed stringers are 2.118 m tall. Compare their feet with
// the landing, excluding the boot-cleared centre and trapped deposits.
const stair=part('upper').attributes
const bands=[[],[]]
for(let i=0;i<stair.position.count;i++){
 const [x,y,z]=new T.Vector3().fromBufferAttribute(stair.position,i).toArray()
 if(Math.abs(x)<.365||Math.abs(x)>.417||Math.abs(y)<1.65)continue
 if(z<.5)bands[0].push(stair.dust.getX(i))
 if(z>2.24&&z<2.47)bands[1].push(stair.dust.getX(i))
}
const [lower,upper]=bands.map(a=>a.reduce((sum,x)=>sum+x,0)/a.length)
console.log('lower and upper step supports',lower,upper)
assert.ok(lower>.70&&upper<.20)
const {position:p,surf,dust,weather}=drum.attributes
let teeth=0,pockets=0
for(let i=0;i<p.count;i++){
 const r=Math.hypot(p.getX(i),p.getY(i))
 if(r>.925){
  teeth++
  near(weather.getZ(i),1)
  near(surf.getY(i),.22)
  assert.ok(dust.getX(i)<=.281)
 }else if(r<.69&&Math.abs(p.getZ(i))<1.6){
  pockets++
  assert.ok(dust.getX(i)>.85)
 }
}
assert.ok(teeth>100&&pockets>100)
assert.equal(JSON.stringify(m),before)

const panes=glazing({mesh:f=>new T.Mesh(pack(f))},plan.rovers,()=>0)
const {material,geometry}=panes
near(1-material.opacity,.18)
const absorption=[.502,.596,.715]
material.color.toArray().forEach((r,i)=>near(material.opacity*(1-r),absorption[i]))
const normal=geometry.attributes.normal
const reflected=i=>new T.Vector3(-1,0,0).reflect(new T.Vector3().fromBufferAttribute(normal,i)).z
// At normal camera height, the centre sees black sky and the lower
// polished margin sees the soil. The two halves turn with the cabin.
near(reflected(18),2*.297/(1+.297**2))
const slope=.042/.052-.297
near(reflected(6),-2*slope/(1+slope**2))
assert.equal(panes.count,plan.rovers.length)
// The covered sensor on a straddle carrier has a solid receiver.
// The deck, blade and parked sintering heads keep dry deposits.
for(const [model,build] of [[carrierSpec,()=>carrier()],[paverSpec,()=>paver()],[headSpec,()=>sinterHead()]]){
 const g=pack(build),{position:p,finish,surf,dust,color}=g.attributes
 const initial=p.array.slice()
 shiftFinish(g,'body',model)
 assert.deepEqual(p.array,initial)
 let sensors=0,base=0
 for(let i=0;i<p.count;i++){
  const code=finish.getX(i)&31
  if(code===9){
   near(color.getX(i),.318)
   near(color.getY(i),.224)
   near(color.getZ(i),.105)
   near(surf.getX(i),1)
   sensors++
  }
  if(code===6||code===11)assert.equal(finish.getY(i),0)
  if(p.getZ(i)<.12&&code!==7&&dust.getX(i)>.35)base++
 }
 assert.equal(!!sensors,model===carrierSpec)
 assert.ok(base>0)
}
console.log('PASS ride3 precision, edge cuts, dry wear and gold return')
