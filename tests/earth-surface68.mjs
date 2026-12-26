import assert from 'node:assert/strict'
import {DataUtils} from 'three'
import {workingSurface,contactBed,rutDepth,brokenBed,seatOffset} from '../src/earth-surface.mjs'
import {model} from '../src/assemblies.mjs'
import {terrainMesh,drawnHeight,N} from '../src/ground-grid.mjs'
import {terrainState,STRIDE} from '../src/terrain.mjs'
import {rolling,EXCAVATOR as spec} from '../src/heavy.mjs'
import {pressureMap,printing,trackRange,toothDepth} from '../src/track-surface.mjs'
import {rememberTracks,travelRecorder} from '../src/wheel-marks.mjs'
import {earthwork,moveEarth,earthHeight,face,faceAtMass} from '../src/earthworks.mjs'

const {mesh,xy}=terrainMesh(),p=mesh.attributes.position,mid=(N-1)/2
const t={kind:'excavator',ready:true,x:0,y:0,a:0,wheelAngle:0,id:72}
const w={terrain:terrainState(),heavy:[t],rovers:[]}
const cache=pressureMap(trackRange),surface=workingSurface(mesh,cache)
const pressure=w.terrain.pressure
for(let i=0;i<p.count;i++)p.setXYZ(i,xy[2*i],xy[2*i+1],0)
const z=(x,y)=>drawnHeight(p,x,y)
// Bilinear field with nonzero mixed curvature. Check both halves of
// the diagonal, including a wheel behind the grid origin.
const hill=(x,y)=>2*x*y+.06*Math.cos(13*x)
for(let i=0;i<p.count;i++)p.setZ(i,hill(p.getX(i),p.getY(i)))
for(const [x,y] of [[.076,.017],[-.086,-.045],[-.54,.56]])
 assert.ok(Math.abs(seatOffset(x,y,hill)+z(x,y)-hill(x,y))<1e-6)
// Repeated supply pods must still articulate and take wear independently.
const patterns=[],first=model('supply',undefined,0,patterns),second=model('supply',undefined,0,patterns)
first.deploy(5)
assert.notEqual(first.parts.legs[0].rotation.x,second.parts.legs[0].rotation.x)
for(const [i,m] of first.meshes.entries()){
 const a=m.geometry,b=second.meshes[i].geometry
 assert.deepEqual(a.attributes.position.array,b.attributes.position.array)
 for(const key of ['position','dust','finish'])assert.notEqual(a.attributes[key].array,b.attributes[key].array)
 assert.notEqual(a.userData,b.userData)
}
let worst=0
for(const mass of [spec.mass,spec.mass+12000,spec.mass+20000]){
 const q=rolling(mass)
 t.sink=q.z
 assert.ok(Math.abs(rutDepth(q.pressure)-.48*q.z)<1e-7)
 assert.ok(toothDepth(q.pressure)>.005)
 for(const s of [-1,1]){
  for(const [u,v] of [[s*(Math.sqrt(q.z*(spec.D-q.z))+.078),0],[0,s*.486]]){
   const lip=contactBed(0,u,v,q.z)
   assert.ok(lip>=.01&&lip<=.03)
  }
 }
 // Straight 0.8 m wide passage. No saved direction, no encoder history.
 for(let i=-98;i<99;i++)for(let j=15;j<=22;j++)pressure[i+STRIDE*j]=Math.round(q.pressure)
 w.terrain.trackRev++
 cache.update(w.terrain,0,0)
 for(let j=0;j<17;j++){
  t.a=j*Math.PI/31
  const before=JSON.stringify(w)
  const {full,dirty}=surface.begin(w,0,0)
  if(full){
   for(let i=0;i<N*N;i++)p.setZ(i,surface.write(i,0))
  }else for(const i of dirty)p.setZ(i,surface.write(i,0))
  assert.equal(JSON.stringify(w),before)
  const c=Math.cos(t.a),s=Math.sin(t.a)
  for(const u of [-spec.axle,spec.axle])for(const v of [-spec.track,spec.track])
   worst=Math.max(worst,Math.abs(z(u*c-v*s,u*s+v*c)+q.z))
  assert.ok(worst<.0013,worst)
  assert.ok(Math.abs(z(7,1.85)+.48*q.z)<.0003)
  for(const y of [1.4,2.3])assert.ok(z(7,y)>.009&&z(7,y)<=.03)
  assert.equal(z(7,2.5),0)
  assert.ok(surface.bed.getY(mid+70+N*(mid-18))>.7)
 }
}
const list=[]
t.a=t.wheelAngle=0
const sample=travelRecorder(w,list)
t.x=.53;t.wheelAngle=.53/1.1;sample()
assert.equal(list.length,8)
assert.ok(Math.abs(list[0]-spec.D*Math.PI/32)<1e-7)
rememberTracks(w.terrain,list)
const fine=printing(),shader={uniforms:{}}
fine.bind(shader)
fine.update(pressure,{x:0,y:0},2,w)
let depth=0
for(const v of shader.uniforms.uPrint.value.image.data)if(v)depth=Math.max(depth,-DataUtils.fromHalfFloat(v))
assert.ok(depth>.008&&depth<=.0121)
const cut=earthwork({x:0,y:0,width:6,shape:'circle',depth:.56})
const rise=earthwork({x:7,y:1,width:7,height:8,shape:'berm',depth:.93},true)
moveEarth(w,cut,cut.total)
moveEarth(w,rise,cut.kg)
const before=JSON.stringify(w)
const tip=faceAtMass(rise,rise.kg)
assert.ok(Math.abs(tip.y-face(rise).y)<1e-7&&Math.abs(tip.x-face(rise).x)<1e-7)
surface.begin(w,0,0)
let delta=0
for(let i=0;i<N*N;i++){
 const x=p.getX(i),y=p.getY(i),h=earthHeight(cut,x,y)+earthHeight(rise,x,y)
 assert.ok(Math.abs(brokenBed(x,y,h))<.06)
 if(Math.abs(y)>3.2)delta=Math.max(delta,Math.abs(surface.write(i,h)-h))
}
assert.ok(delta>.006&&delta<.075)
assert.equal(before,JSON.stringify(w))
assert.ok(Math.abs(cut.kg-rise.kg)<1e-7)
console.log('PASS 68b wheel bed, lips, encoder spacing, cut and fill, max flat contact error mm',worst*1000)
