import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {suitMotion,handTargets} from '../src/suit-motion.mjs'
import {residentView} from '../src/resident-view.mjs'
import {helmetView} from '../src/helmet.mjs'
import {bootSteps,bootArchive,printing} from '../src/track-surface.mjs'
import {suitFit} from '../src/suit-model.mjs'
import {terrainState,ground} from '../src/terrain.mjs'

const near=(a,b,d=1e-8)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b)
const eye=new Vector3(10,22,3)
assert.deepEqual(handTargets(null,eye,0),{left:null,right:null})
assert.deepEqual(handTargets({grips:{} ,viewer:{transform:{position:eye}}},eye,0),{left:null,right:null})
const tracked=handTargets({viewer:{transform:{position:{x:.1,y:1,z:.2}}},
 grips:{right:{position:{x:.4,y:.5,z:-.2}}}},eye,Math.PI/2)
near(tracked.right.x,9.6);near(tracked.right.y,22.3);near(tracked.right.z,2.5)
assert.equal(tracked.left,null)

// The same 30-degree snap must already be visible to grip IK on this
// frame. Holding the stick cannot rotate twice across the two eye passes.
{
 const frame={},xr={isPresenting:true,getFrame:()=>frame}
 const helmet=helmetView(new Scene(),{xr})
 const tracking={frame,right:{axes:[0,0,1,0]}}
 const u={az:0,helmet:{tracking,gait:{},body:0,yaw:0}}
 helmet.step(null,u,1/90)
 near(u.az,-Math.PI/6)
 helmet.step(null,u,1/90)
 near(u.az,-Math.PI/6)
 tracking.right.axes[2]=0
 helmet.step(null,u,1/90)
 tracking.right.axes[2]=-1
 helmet.step(null,u,1/90)
 near(u.az,0)
}

const e={phase:'outside',person:1,move:{x:0,y:1},x:38,y:-26,distance:0,route:[],
 trail:[{x:36,y:-26},{x:38,y:-26}],suit:{grit:.1}}
const w={t:0,buildings:[],habitats:[],terrain:terrainState(),crew:{enabled:true,eva:e,people:[{id:1}]}}
const height=(x,y)=>ground(x,y,w)
// Someone is outside while the player watches the base, not through the visor.
{
 const world={...w,crew:{...w.crew,eva:{...e,z:height(e.x,e.y)}}},other=helmetView(new Scene(),{xr:{isPresenting:false}})
 const body=other.step(world,{az:0},1/60)
 assert.ok(body.pose&&!body.firstPerson&&!body.bare)
}
e.z=height(e.x,e.y)
const old=bootSteps(w,e,9)
assert.ok(old.length)
const scene=new Scene(),draw=residentView(scene),motion=suitMotion()
const far=new Vector3(38,-40,2)
let n=0,previous
for(let i=0;i<=360;i++){
 const tick=Math.floor(i/3)
 w.t=tick/30
 e.distance=tick*.03;e.y=-26+e.distance;e.z=height(e.x,e.y)
 e.trail[1].y=e.y
 const before=JSON.stringify(e)
 const frame=motion(w,{walkFraction:i/3-tick},1/90)
 if(i>3)near(frame.pose.y-previous,.01)
 previous=frame.pose.y
 draw(w,far,height,frame)
 assert.equal(JSON.stringify(e),before)
 const root=scene.getObjectByName('EVA')
 assert.ok(root.visible)
 const mesh=root.children[0]
 for(const f of frame.pose.landings){
  const marks=bootSteps(w,e,9)
  assert.deepEqual(marks.slice(0,old.length),old)
  const b=marks.at(-1)
  assert.equal(b.side,f.side)
  near(b.x,f.x);near(b.y,f.y);near(b.c,-Math.sin(f.yaw));near(b.s,Math.cos(f.yaw))
  const bone=mesh.skeleton.getBoneByName('boot'+b.side)
  const sole=new Vector3(0,0,-suitFit.ankleHeight).applyMatrix4(bone.matrixWorld).applyMatrix4(root.matrix)
  near(sole.x,b.x);near(sole.y,b.y);near(sole.z,height(b.x,b.y))
  n++
 }
}
assert.ok(n>=6)
const recorded=bootSteps(w,e,9)
assert.equal(motion(null,{},1/90),null)
const again=motion(w,{},1/90)
assert.ok(again.pose.reset)
assert.deepEqual(bootSteps(w,e,9),recorded)
const history=bootArchive({...e,trail:[]})
for(let i=0;i<5000;i++)history(e,[{x:e.x,y:e.y,side:1,yaw:i/60}])
assert.equal(bootSteps(w,e,9).length,1)
for(let i=0;i<3000;i++)history(e,[{x:e.x+i/20,y:e.y,side:1,yaw:0}])
assert.equal(bootSteps(w,e,200).length,2048)
// Inspect the actual signed texture in the smooth headset preset. Use
// the same contact serial so the grit pattern mirrors with the shoe.
function imprint(side){
 const contact={x:38,y:-26,yaw:0,side}
 bootArchive({...e,trail:[]})(e,[contact])
 const cache=printing(),shader={uniforms:{}}
 cache.bind(shader)
 cache.update(w.terrain.pressure,contact,1,w,false,true)
 const map=shader.uniforms.uPrint.value
 const {width,data}=map.image
 assert.equal(width,1024)
 const rows=[]
 for(let j=-24;j<36;j++){
  const i=(width/2+j)*width+width/2
  rows.push(data.slice(i-24,i+24))
 }
 map.dispose()
 return rows
}
const left=imprint(-1),right=imprint(1)
assert.ok(left.some(row=>row.some(value=>value)))
assert.notDeepEqual(left,right)
assert.deepEqual(left,right.map(row=>row.reverse()))
// Replay both individual 30 Hz commands and the sparse three-tick
// updates that feed the automatic return. Drive the actual view adapter.
for(const [kind,speed,count] of [['walk',.4,1],['stick',.9,1],['return',.9,3],['pace',5.4,1]]){
 const sample=suitMotion(),start=-26
 const auto=kind==='return'
 Object.assign(e,{move:{kind,x:0,y:auto?0:1},speed:speed>2?3:1,auto:auto?'return':'',
  route:auto?[{x:38,y:4}]:[],trail:[]})
 let last,hits=0
 for(let i=0;i<270;i++){
  const tick=Math.floor(i/3)
  w.t=tick/30
  e.distance=(tick-tick%count)*speed/30
  e.y=start+e.distance
  e.z=height(e.x,e.y)
  const {pose}=sample(w,{walkFraction:i/3-tick},1/90)
  if(i>12)near(pose.y-last.y,speed/90)
  for(const [j,f] of pose.feet.entries()){
   const prev=last?.feet[j]
   if(prev?.planted&&f.planted)assert.deepEqual(f,prev,kind)
  }
  hits+=pose.landings.length
  last=pose
 }
 assert.ok(hits>=3,kind)
}
console.log('PASS 87 · tracked grips, 30 to 90 Hz body, boot bones and bounded live prints',n)
