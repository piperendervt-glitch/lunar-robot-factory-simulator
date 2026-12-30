import assert from 'node:assert/strict'
import {Mesh,Scene,Vector2,Vector4,BufferAttribute} from 'three'
import {N,terrainMesh,drawnHeight,fitTourSurface} from '../src/ground-grid.mjs'
import {groundPatch} from '../src/vr-ground-patch.mjs'
import {futureGround,plan} from '../src/future-plan.mjs'
import {descentAt} from '../src/arrival-path.mjs'
import {rideState} from '../src/future-ride.mjs'

const {mesh,xy}=terrainMesh(true),p=mesh.attributes.position
const land=new Mesh(mesh),origin=new Vector2(),eye=new Vector4()
new Scene().add(land)
const disturbed=new BufferAttribute(new Float32Array(p.count),1)
mesh.setAttribute('disturbed',disturbed)
const patch=groundPatch(land,origin,mesh.index.clone(),eye)
const {position:fine,xrCurve:curve}=patch.mesh.geometry.attributes
const mid=(N-1)/2,c=mid*(N+1)
const rms=a=>Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length)
const p95=a=>a.sort((a,b)=>a-b)[Math.floor(a.length*.95)]
function survey(x,y){
 const raw=new Float32Array(N*N),z=new BufferAttribute(new Float32Array(N*N*3),3)
 for(let i=0;i<raw.length;i++){
  raw[i]=futureGround(x+xy[2*i],y+xy[2*i+1])
  z.setXYZ(i,x+xy[2*i],y+xy[2*i+1],raw[i])
 }
 const base=raw.slice()
 fitTourSurface(base,z)
 for(let i=0;i<base.length;i++){
  const radius=Math.max(Math.abs(xy[2*i]),Math.abs(xy[2*i+1]))
  assert.equal(base[i],z.getZ(i))
  if(radius<=13||radius===48)assert.equal(base[i],raw[i])
  assert.ok(Math.abs(base[i]-raw[i])<.00802)
 }
 return (u,v)=>[drawnHeight({getZ:i=>raw[i]},u,v,true),drawnHeight(z,u,v,true)]
}
const ride=rideState(plan.car)
ride.advance(9)
ride.sit()
const arrival=[0,20,40,60,80,100,120].map(descentAt)
const visit=[plan.airlock,...[20,30,30,30,30,30].map(dt=>{
 const [x,y]=ride.advance(dt).rear
 return {x,y}
})]
let seed=123456789
const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
for(const [route,sites] of Object.entries({arrival,visit})){
 const values=[[],[],[],[]],feet=[[],[]]
 for(const site of sites){
  const x=10*Math.round(site.x/10),y=10*Math.round(site.y/10)
  const a=survey(x,y),b=survey(x+10,y)
  for(let k=0;k<3000;k++){
   const r=13+35*random(),t=(2*random()-1)*r
   const [u,v]=[[t,r],[r,-t],[-t,-r],[-r,t]][k%4]
   const z=futureGround(x+u,y+v),old=a(u,v),next=b(u-10,v)
   for(let i=0;i<2;i++){
    values[i].push(Math.abs(old[i]-z))
    if(Math.max(Math.abs(u-10),Math.abs(v))<48)values[i+2].push(Math.abs(old[i]-next[i]))
   }
  }
  origin.set(x,y)
  eye.set(x,y,futureGround(x,y)+1.6,1)
  for(let j=-20;j<=20;j++)for(let i=-20;i<=20;i++){
   const u=x+i/10,v=y-j/10
   p.setXYZ(c+i+j*N,u,v,futureGround(u,v))
  }
  p.needsUpdate=true
  patch.update()
  for(let j=-20;j<=20;j++)for(let i=-20;i<=20;i++){
   if(!(j%2||i%2)||i*i+j*j>400)continue
   const k=(fine.count-1)/2+i+j*81,h=fine.getZ(k),dz=curve.getX(k)
   const z=futureGround(x+i/20,y-j/20)
   assert.ok(Math.abs(dz)<.002001)
   feet[0].push(Math.abs(h-z))
   feet[1].push(Math.abs(h+dz-z))
  }
 }
 for(const metric of [rms,p95]){
  assert.ok(metric(values[1])<metric(values[0]))
  assert.ok(metric(values[3])<metric(values[2]))
  assert.ok(metric(feet[1])<metric(feet[0]))
  const mm=m=>(metric(m)*1000).toFixed(4)
  console.log(route,metric.name,'13–48 m, handoff and fine midpoints (mm)',values.map(mm),feet.map(mm))
 }
}
// A smooth quadratic has an exact cubic midpoint. Verify the +XY
// diagonal, track edits, patch travel and the perimeter explicitly.
for(let j=-25;j<=25;j++)for(let i=-25;i<=25;i++){
 p.setXYZ(c+i+j*N,i/10,-j/10,.001*(i-j)**2)
}
p.needsUpdate=true
origin.set(0,0)
eye.set(0,0,1.6,1)
patch.update()
const centre=(fine.count-1)/2,k=centre+84
assert.ok(Math.abs(curve.getX(k)+.001)<1e-8)
for(let j=0;j<81;j++)for(let i=0;i<81;i++){
 if(i===0||j===0||i===80||j===80||!(i%2||j%2))assert.equal(curve.getX(i+81*j),0)
}
const version=curve.version
eye.x=.24
patch.update()
assert.equal(curve.version,version)
eye.x=.26
patch.update()
assert.ok(Math.abs(curve.getX(k-10)+.001)<1e-8)
disturbed.setX(c+2,.04)
p.setZ(c+2,.044)
p.needsUpdate=true
patch.update()
assert.equal(curve.getX(k-10),0)
console.log('PASS near survey fit, handoff and fine curvature')
