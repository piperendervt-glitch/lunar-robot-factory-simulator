import assert from 'node:assert/strict'
import * as T from 'three'
import {room} from '../tools/rooms/control.mjs'
import {control} from '../src/future-control.mjs'
import {towerWindow,controlFloor,towerShadow} from '../src/control-window.mjs'

const {panes}=room.data
{
 const {reset,reuse}=towerShadow()
 const position=new T.Vector3(),focus=new T.Vector3()
 const shadow={map:{},autoUpdate:true}
 const f={time:13,elapsed:-7100,car:{v:0}}
 const u={frame:f,graphics:{tourVR:true,shadow:2,distance:240}}
 function step(dt=1/72,xr=true){
  f.time+=dt;f.elapsed+=dt
  return reuse(u,position,focus,shadow,xr)
 }
 assert.deepEqual([step(),step(),step(),step()],[false,true,false,true])
 for(const change of [()=>reset(),()=>position.x+=.001,()=>focus.y+=.001,()=>shadow.map={},
  ()=>u.graphics={...u.graphics},()=>f.elapsed-=1,()=>f.time+=.1]){
  reset();assert.equal(step(),false)
  change()
  assert.equal(step(),false)
  assert.equal(step(),true)
 }
 for(const [o,k] of [[u,'freeze'],[u,'camera'],[f,'fade'],[f.car,'v'],[shadow,'needsUpdate']]){
  reset();step()
  o[k]=1
  assert.equal(step(),false)
  o[k]=0
  assert.equal(step(),false)
 }
 assert.equal(step(1/72,false),false)
 assert.equal(step(),false)
 assert.equal(step(.030),false)
}
const {lens,project,anchor}=towerWindow(panes)
const width=1651,height=1766,fov=90
const eye=new T.PerspectiveCamera(fov,width/height,.047,120)
eye.up.set(0,0,1)
function pose(x,y,z,yaw=0,pitch=0,roll=0,shift=0){
 eye.position.set(x,y,z)
 eye.rotation.set(Math.PI/2+pitch,roll,Math.PI+yaw,'ZXY')
 eye.updateProjectionMatrix()
 eye.projectionMatrix.elements[8]=shift
 eye.projectionMatrix.elements[9]=-.05
 return project(eye,width,height)
}
function outside(x,y,z){
 const c=Math.cos(control.yaw),s=Math.sin(control.yaw)
 return new T.Vector3(control.x+c*x-s*(y-2.2),control.y+s*x+c*(y-2.2),
  control.z+control.window+z-1.65)
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' versus '+b)
// The cropped exterior must project to exactly the same framebuffer pixel
// as the corresponding ray in the visitor's room, not the cropped centre.
function pixel(rect,p){
 const q=p.project(lens)
 return [rect.x+rect.z*.5*(q.x+1),rect.y+rect.w*.5*(q.y+1)]
}
const floor=controlFloor()
pose(0,-4.05,1.57,0,-.15)
assert.equal(floor(eye),false)
pose(0,-4.05,1.57,0,-.91)
assert.ok(floor(eye))
pose(0,3.65,1.57)
assert.ok(floor(eye))
const samples=[]
for(const range of [27,156,910]){
 const X=3,Z=-1.5
 const test=(x,y,z,shift=0)=>{
  const r=pose(x,y,z,0,0,0,shift)
  const [u,v]=pixel(r,outside(X,-range,1.65+Z))
  close(u,width/2*(1-shift)+height/2*(x-X)/(range+y))
  close(v,height/2*(1.05+(1.65+Z-z)/(range+y)))
  return [u+width/2*shift,v]
 }
 const [u,v]=test(0,0,1.65)
 const side=test(.5,0,1.65)[0]-u
 const forward=test(0,-.5,1.65)[0]-u
 const up=test(0,0,1.95)[1]-v
 const stereo=test(.032,0,1.65,.24)[0]-test(-.032,0,1.65,-.24)[0]
 close(side,height*.25/range)
 close(stereo,height*.032/range)
 close(up,-height*.15/range)
 samples.push({range,side,forward,up,stereo})
}
for(const k of ['side','forward','up','stereo'])for(let i=1;i<3;i++)
 assert.ok(Math.abs(samples[i][k])<Math.abs(samples[i-1][k]))
assert.equal(pose(0,3.65,1.65,Math.PI),null)
pose(0,-5,1.65)
const centre=anchor(eye)
close(centre.eye[0],control.x+7.2*Math.sin(control.yaw))
close(centre.eye[1],control.y-7.2*Math.cos(control.yaw))
close(centre.eye[2],control.z+control.window)
// Check many points on the actual panes, including the side panes at
// grazing incidence, and rays from tilted, off-centre, rolling cameras.
let checked=0
for(const x of [-7.62,0,7.62])for(const y of [-4.6,0,3.65])for(const yaw of [-1.6,-.7,0,.7,1.6])
 for(const shift of [-.24,.24])for(const pitch of [-.5,.1,.8]){
  const r=pose(x,y,1.5,yaw,pitch,.27,shift)
  if(!floor(eye)){
   for(let u=-8;u<=8;u+=.25)for(let v=-4.68;v<=5;v+=.25){
    const p=new T.Vector3(u,v,0).project(eye)
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1)
   }
  }
  for(const [a,b,c,d] of panes)for(let i=0;i<=10;i++)for(let j=0;j<=6;j++){
   const mix=(p,q)=>new T.Vector3(...p).lerp(new T.Vector3(...q),i/10)
   const v=mix(a,b).lerp(mix(d,c),j/6)
   if(v.clone().applyMatrix4(eye.matrixWorldInverse).z>-eye.near)continue
   const q=v.clone().project(eye)
   if(Math.abs(q.x)>1||Math.abs(q.y)>1)continue
   const u=width*(q.x+1)*.5,t=height*(q.y+1)*.5
   assert.ok(r&&u>=r.x&&u<=r.x+r.z&&t>=r.y&&t<=r.y+r.w)
   const actual=pixel(r,outside(...v.toArray()))
   close(actual[0],u);close(actual[1],t)
   checked++
  }
 }
assert.ok(checked>1000)
console.log('PASS control window, visible rays',checked,'projected pixel offsets',samples)
