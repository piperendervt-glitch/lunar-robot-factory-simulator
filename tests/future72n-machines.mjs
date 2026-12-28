import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {heavyView} from '../src/heavy-view.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {shiftFinish,plantFinish} from '../src/future-machine-finish.mjs'
import {glazing} from '../src/future-rover.mjs'
import {carrier,paver,sinterHead} from '../src/future-machines.mjs'
import {carrierSpec,paverSpec,headSpec} from '../src/future-machine-spec.mjs'
import {rideState} from '../src/future-ride.mjs'
import {plan} from '../src/future-plan.mjs'

const near=(x,y,eps=1e-5)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y)
const scene=new T.Group(),metal=new T.MeshStandardMaterial()
const draw=heavyView({scene,metal,looseSoil:metal.clone(),support:(x,y,z)=>z,fieldFinish:plantFinish})
// Directly query the 64-degree field of view across the convoy. At 22 m an 89 mm tooth spans about 3.5 native image pixels.
const f=rideState(plan.car,3).advance(12),{x,y,yaw:a}=f.heavy
const m=initializeChassis({kind:'excavator',id:1,x,y,a})
const before=JSON.stringify(m)
const frame={heavy:[m],sun:{vis:1}}
const camera=new T.Vector3(x+18*Math.cos(a+.9),y+18*Math.sin(a+.9),f.heavy.z+2.2)
const terrain=()=>f.heavy.z
draw(frame,camera,terrain,2,0,null,[],Math.tan(32*Math.PI/180)*Math.sqrt(3))
const part=s=>scene.getObjectByName('heavy-1-'+s+'2').geometry
const wheel=part('wheel'),drum=part('drum'),arm=part('arm')
// A round edge seen at close range is a regular polygon. Its sagitta
// stays below 2.5 mm on the skin of the wheel and the end of the drum.
function circle(g,axis,r,n){
 const p=g.attributes.position,azimuth=new Set()
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getZ(i)-axis)>1e-5||Math.abs(Math.hypot(p.getX(i),p.getY(i))-r)>1e-5)continue
  const k=n*Math.atan2(p.getY(i),p.getX(i))/(2*Math.PI)
  near(k,Math.round(k),.00002)
  azimuth.add((Math.round(k)+n)%n)
 }
 assert.equal(azimuth.size,n)
 assert.ok(r*(1-Math.cos(Math.PI/n))<.0025)
}
circle(wheel,.37,1.024,60)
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
// The tread and the drum work in soil, the belly is sprayed by both and the
// rams hang above most of it.
assert.ok(coverage[0]>.1&&coverage[0]<.45,'tread')
assert.ok(coverage[1]>.4&&coverage[1]<.9,'drum')
assert.ok(coverage[2]>.25&&coverage[2]<.7,'belly')
assert.ok(coverage[3]<.125,'rams')
const {position:p,dust,weather}=drum.attributes
let teeth=0,pockets=0
for(let i=0;i<p.count;i++){
 const r=Math.hypot(p.getX(i),p.getY(i))
 if(r>.905){
  teeth++
  near(weather.getZ(i),1)
  assert.ok(dust.getX(i)<=.281)
 }else if(r>.5&&r<.78&&Math.abs(p.getZ(i))<1.6){
  pockets++
  assert.ok(dust.getX(i)>.4)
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
// The covered cameras on the carrier and the paver have a solid receiver.
// The deck, blade and parked sintering heads keep dry deposits.
for(const [model,build,cover] of [[carrierSpec,()=>carrier(),plantFinish],[paverSpec,()=>paver(),plantFinish],[headSpec,()=>sinterHead(),shiftFinish]]){
 const g=pack(build),{position:p,finish,surf,dust,color}=g.attributes
 const initial=p.array.slice()
 cover(g,'body',model)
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
  if(code===6||code===11||code===17)if(!(model.D&&finish.getY(i)))assert.equal(finish.getY(i),0)
  if(p.getZ(i)<.12&&code!==7&&dust.getX(i)>.35)base++
 }
 assert.equal(!!sensors,model!==headSpec)
 assert.ok(base>0)
}
console.log('PASS ride3 precision, edge cuts, dry wear and gold return')
