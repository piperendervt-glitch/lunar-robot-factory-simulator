import assert from 'node:assert/strict'
import * as T from 'three'
import {terrainMesh,drawnHeight,faceNormals,N} from '../src/ground-grid.mjs'
import {terrainSurvey,surveyNormals,surveySlope,surveySchedule} from '../src/winter-relief.mjs'
import {ground,terrainState,rocksAt,STRIDE} from '../src/terrain.mjs'
import {roughState,roughHeight,reliefSampler,profile,craterScale} from '../src/rough.mjs'
import {roughBlocks,roughView,rockReach} from '../src/rough-view.mjs'
import {stoneMesh} from '../src/stones.mjs'

const close=(a,b,d=1e-6)=>assert.ok(Math.abs(a-b)<=d,a+' vs '+b+' ±'+d)
const rough=roughState(554),plain={terrain:terrainState()},w={terrain:{...terrainState(),rough}}
const {mesh,xy}=terrainMesh()
const survey=terrainSurvey(mesh,xy),x0=110,y0=100
const {position:p}=mesh.attributes
mesh.setAttribute('disturbed',new T.BufferAttribute(new Float32Array(p.count),1))
const slopes=new Float32Array(2*p.count)
for(let i=0;i<p.count;i++){
 const x=x0+xy[2*i],y=y0+xy[2*i+1]
 p.setXYZ(i,x,y,ground(x,y))
 surveySlope(x,y,slopes,i)
}
faceNormals(mesh)
surveyNormals(mesh,undefined,slopes)
const off=survey(x0,y0,plain,true)
assert.deepEqual(off.position.array,p.array)
assert.deepEqual(off.normal.array,mesh.attributes.normal.array)
const sample=reliefSampler(rough)
for(const min of [0,1.26,4,6,8,15,20])for(let i=-240;i<240;i++){
 const x=i*3.17,y=128*Math.sin(i*.21)
 assert.equal(sample(x,y,min),roughHeight(rough,x,y,min))
}
close(profile(0)*10*.10,-1)
close(Math.atan(.4)*180/Math.PI,21.8,.01)
close(craterScale(4,4),0)
close(craterScale(6,4),1)
const on=survey(x0,y0,w,true)
assert.ok(on.slopes.every(Number.isFinite))
assert.ok(on.normal.array.every(Number.isFinite))
const first=on.position.clone()
let affected=0
for(let i=0;i<N*N;i++){
 const x=first.getX(i),y=first.getY(i)
 close(first.getZ(i),ground(x,y,w),Math.hypot(x-x0,y-y0)<=12?.0001:.10)
 if(Math.abs(first.getZ(i)-p.getZ(i))>.02&&
  Math.abs(on.normal.getX(i)-mesh.attributes.normal.getX(i))>.02)affected++
}
assert.ok(affected>100)
const second=survey(x0+10,y0,w,true).position
let near=0,wide=0,handoff=0
for(let i=-480;i<=480;i+=3)for(let j=-480;j<=480;j+=3){
 const x=i/10+.036,y=j/10+.058,r=Math.hypot(x,y)
 if(r>50||Math.max(Math.abs(x),Math.abs(y))>=48)continue
 const z=drawnHeight(first,x,y),d=Math.abs(z-ground(x+x0,y+y0,w))
 wide=Math.max(wide,d)
 if(r<=12){
  near=Math.max(near,d)
  // Both sides of a handoff have the same 10 cm working lattice.
  if(Math.hypot(x-10,y)<=12)handoff=Math.max(handoff,Math.abs(z-drawnHeight(second,x-10,y)))
 }
}
assert.ok(near<.02&&wide<.10&&handoff<.01,JSON.stringify({near,wide,handoff}))
const next=surveySchedule(survey,()=>{}),goal={x:x0,y:y0}
const shift=t=>next({terrain:t},x0,y0,goal,false,false)
assert.ok(shift(w.terrain))
assert.equal(shift(structuredClone(w.terrain)),null)
const other=shift({rough:roughState(555)})
assert.notDeepEqual(other.position.array,first.array)
const clear=shift({rough:roughState(555,[{x:x0,y:y0,r:70}])})
assert.deepEqual(clear.position.array.slice(0,N*N*3),p.array.slice(0,N*N*3))
assert.deepEqual(shift(plain.terrain).normal.array,mesh.attributes.normal.array)

close(.5*.6/Math.tan(Math.PI/120),11.5,.05)
close(rockReach(.5),424,.2)
const flat=()=>0,eye={x:x0,y:y0,z:1.7}
const real=rocksAt(w,x0,y0,12),seen=[]
for(let i=12;i<16;i++)for(let j=11;j<14;j++)seen.push(...roughBlocks(w,i,j,eye,flat,rockReach(1)))
assert.ok(real.length>5)
for(const rock of real){
 const q=seen.find(p=>p.x===rock.x&&p.y===rock.y)
 assert.equal(q?.turn,rock.a)
 close(q.d,rock.d)
 const {position}=stoneMesh([q])
 let top=0,r=0
 for(let i=0;i<position.length;i+=3){
  r=Math.max(r,Math.hypot(position[i]-q.x,position[i+1]-q.y))
  top=Math.max(top,position[i+2])
 }
 close(top,rock.h,.001)
 close(2*r,rock.d,.001)
}
const scene=new T.Scene(),view=roughView(scene,new T.MeshStandardMaterial())
const update=(w,h=flat)=>view.update(w,x0,y0,eye,h)
update(plain)
assert.equal(scene.children.length,0)
let frames=0
do{
 update(w)
 assert.ok(++frames<100)
}while(view.busy())
const meshes=scene.children[0].children
assert.ok(meshes.length>1&&meshes.every(m=>m.receiveShadow&&m.castShadow))
assert.ok(meshes.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0)<=400000)
const rock=real[0]
const remains=()=>meshes.some(m=>m.userData.rocks.some(p=>p.x===rock.x&&p.y===rock.y))
assert.ok(remains())
w.terrain.trackRev++
update(w)
assert.ok(remains())
// A small move must retain the surrounding rocks and rebase them
// immediately, without rendering both generations of a patch.
const previous=meshes[0],count=meshes.length
const z=previous.geometry.attributes.position.getZ(0)
const move=()=>view.update(w,x0+10,y0,{...eye,x:x0+10},()=>.2)
move()
assert.ok(view.busy()&&meshes[0]===previous&&meshes.length===count)
close(previous.geometry.attributes.position.getZ(0),z+.2)
w.terrain.dz[Math.round(rock.x*10)+STRIDE*Math.round(rock.y*10)]=-.03
w.terrain.rev++
move()
assert.ok(!remains())
while(view.busy()){
 move()
 assert.ok(++frames<200)
}
assert.ok(meshes.length>1&&meshes[0]!==previous)
assert.ok(!remains())
update(w)
assert.ok(view.busy())
update(plain)
assert.equal(meshes.length,0)
assert.ok(!view.busy())
