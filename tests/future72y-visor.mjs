import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {plan} from '../src/future-plan.mjs'
import {rideState} from '../src/future-ride.mjs'

const v=(...xyz)=>new T.Vector3(...xyz)
const coach=car(carSpec,{mesh:draw=>new T.Mesh(pack(draw))})
const riders=['EVA','passenger'].map(name=>coach.root.getObjectByName(name))
const [driver,passenger]=riders
const shader={...T.ShaderLib.standard,uniforms:{}}
for(const rider of riders){
 const [coat,film]=rider.children
 assert.equal(coat.material.defines.SEATED_FOIL,undefined)
 assert.equal(film.material.defines.SEATED_FOIL,1)
}
passenger.children[1].material.onBeforeCompile(shader)
const fragment=shader.fragmentShader,u=shader.uniforms
assert.ok(fragment.includes('reflect(-normalize(vViewPosition),nonPerturbedNormal)'))
assert.ok(fragment.includes('textureLod(tourFlux,soilUV('))
assert.ok(fragment.includes('visorGold(eyeCos)'))
assert.ok(fragment.includes('abs(cabinPoint.x)-lockBounds.x'))
assert.equal(driver.children[1].material.userData.optical.enclosure.uniforms.mirrorLead,u.mirrorLead)

// Independent thin-film calculation. n, k from Phys. Rev. B 6, 4370.
const mul=([a,b],[c,d])=>[a*c-b*d,b*c+a*d]
const add=([a,b],[c,d])=>[a+c,b+d]
const square=([a,b])=>a*a+b*b
function div(a,b){
 const r=square(b)
 return mul(a,[b[0]/r,-b[1]/r])
}
const fresnel=(u,v)=>div(add(u,[-v[0],-v[1]]),add(u,v))
function reflectance(mu,[wave,n,k]){
 const z=mul([n,k],[n,k]),s=1-mu*mu,polymer=1.58**2
 const [x,y]=add(z,[-s,0]),q=Math.hypot(x,y)
 const b=[Math.sqrt((q+x)/2),Math.sqrt((q-x)/2)]
 const a=[mu,0],c=[Math.sqrt(polymer-s),0]
 const phase=4*Math.PI*35/wave,loss=Math.exp(-phase*b[1])
 const step=[loss*Math.cos(phase*b[0]),loss*Math.sin(phase*b[0])]
 function channel(m,t){
  const outer=fresnel(a,m),inner=mul(step,fresnel(m,t))
  return square(div(add(outer,inner),add([1,0],mul(outer,inner))))
 }
 return (channel(b,c)+channel(div(b,z),div(c,[polymer,0])))/2
}
const samples=[[616.8,.21,3.272],[548.6,.43,2.455],[450.9,1.38,1.914]]
const gold=fragment.slice(fragment.indexOf('vec3 visorGold('),fragment.indexOf('vec4 visorLand('))
const rows=[...gold.matchAll(/vec3 [a-f]=vec3\(([^)]+)\);/g)]
assert.equal(rows.length,6)
for(const [i,mu] of [1,.75,.5,.25,.125,.06].entries()){
 const values=rows[i][1].split(',').map(Number)
 for(const [j,sample] of samples.entries())
  assert.ok(Math.abs(values[j]-reflectance(mu,sample))<.000006)
}

// A turn at 24 Hz. The lead pose is written after the cabin update.
// Both films must see that pose and the articulated lever in this draw.
const ride=rideState(carSpec),lead=new T.Group()
ride.advance(4.5)
ride.sit()
function place(o,p){
 o.position.copy(p)
 o.rotation.set(p.roll,-p.pitch,p.yaw,'ZYX')
 o.updateMatrixWorld(true)
}
// Solve the reflection point on the smooth passenger foil. At the
// specular point the surface gradient bisects the two directions.
function reflected(target){
 const helmet=passenger.children[0].skeleton.getBoneByName('helmet')
 const shell=passenger.matrix.clone().multiply(helmet.matrixWorld)
  .multiply(new T.Matrix4().makeTranslation(0,-.094,.007))
 const local=shell.clone().invert(),rear=v(...carSpec.seats[2])
 const eye=rear.clone().applyMatrix4(local),object=target.clone().applyMatrix4(local)
 const radii=v(.173,.198,.193),point=v(),toward=q=>q.clone().sub(point).normalize()
 for(let i=0;i<40;i++){
  const normal=toward(eye).add(toward(object)).normalize()
  point.lerp(normal.multiply(radii).normalize().multiply(radii),.5)
 }
 const n=point.clone().divide(radii).divide(radii).normalize()
 assert.ok(toward(eye).negate().reflect(n).distanceTo(toward(object))<1e-8)
 const angle=Math.atan2(point.z/.193,point.y/.198)
 assert.ok(angle<.667&&angle>-.703-.095*(point.x/.173)**2)
 return point.applyMatrix4(shell).sub(rear).normalize()
}
function pose(f){
 const frame=ride.advance(f/24-ride.frame.time)
 coach.roll(frame.car.s,frame.car.steer,frame.car)
 coach.cabin(plan.airlock,frame.door,lead.matrixWorld)
 place(coach.root,frame.car)
 place(lead,frame.lead)
 const cargo=v(-1.87,0,1.14).applyMatrix4(u.mirrorLead.value)
  .applyMatrix4(u.mirrorCar.value.clone().invert())
 const ray=cargo.clone().sub(v(...carSpec.seats[3])).normalize()
 const tips=Array.from({length:4},(_,j)=>{
  const seat=j>>1,s=j%2?1:-1,hand=v(-.044*s,0,-.084)
  const expected=riders[seat].children[0].skeleton.getBoneByName('hand'+s)
  const actual=hand.clone().applyMatrix4(u.mirrorPalm.value[j]).applyMatrix4(u.mirrorSeat.value[seat])
  const world=hand.applyMatrix4(expected.matrixWorld).applyMatrix4(riders[seat].matrixWorld)
  assert.ok(actual.clone().applyMatrix4(u.mirrorCar.value).distanceTo(world)<1e-8)
  return actual
 })
 return [ray,...tips,reflected(cargo),reflected(tips[1]),reflected(v(1.65,0,1.25))]
}
const sequence=Array.from({length:48},(_,i)=>pose(4440+i))
const travel=sequence.slice(1).map((q,i)=>q.map((p,j)=>p.distanceTo(sequence[i][j])))
const turn=Math.max(...travel.map(d=>d[0])),hand=Math.max(...travel.flatMap(d=>d.slice(1,5)))
assert.ok(turn>1e-5&&turn<.03)
assert.ok(hand>1e-6&&hand<.01)
const focal=540/Math.tan(Math.PI/6)
const drift=focal*Math.max(...travel.flatMap(d=>d.slice(5)))
const second=focal*Math.max(...sequence.slice(2).flatMap((row,i)=>row.slice(5).map((p,k)=>
 p.clone().addScaledVector(sequence[i+1][k+5],-2).add(sequence[i][k+5]).length())))
assert.ok(drift<.5&&second<.05)
const replay=pose(4440)
for(const [i,q] of sequence[0].entries())assert.ok(q.distanceTo(replay[i])<1e-8)
console.log('PASS 72y seated foil, spectral film, convoy and grip transforms',{turn,hand,drift,second})
