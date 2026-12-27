import assert from 'node:assert/strict'
import * as T from 'three'
import {terrainMesh} from '../src/ground-grid.mjs'
import {plan} from '../src/future-plan.mjs'
import {rideState} from '../src/future-ride.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {solarMaps} from '../src/shadows.mjs'
import {convoyCrop} from '../src/future-frustum.mjs'
import {brokenBlocks} from '../src/future-blocks.mjs'
import {limitTourDepth} from '../src/future-view.mjs'

// At a right angle to the beam, 18 - 10.5 = 7.5 m (1200 columns of
// 6.25 mm). A partial turn with cos(view angle) = .5 gives half that.
const fixture=new T.DirectionalLight().shadow
fixture.mapSize.set(5120,5120)
for(const side of [-1,1]){
 const trial=(angle,d=18)=>convoyCrop(fixture,{x:1,y:0},{x:0,y:0},{x:0,y:side*d},
  (side<0?Math.PI:0)+angle,0)
 assert.equal(trial(0),side*7.5)
 assert.equal(trial(Math.PI/3),side*3.75)
 assert.equal(Math.abs(trial(Math.PI/2)),0)
 assert.equal(trial(0,24),side*4.25)
 assert.equal(trial(0,32),0)
}

const scene=new T.Scene(),sun=new T.DirectionalLight()
scene.add(sun,sun.target)
const maps=solarMaps(scene,sun,8192,true)
const far=scene.children.find(o=>o.isDirectionalLight&&o!==sun)
const {x,y,z}=lunarSky(plan.utc),beam=new T.Vector3(x,y,z)
const {mesh,xy}=terrainMesh(true),p=mesh.attributes.position
const origin=new T.Vector2(),shadow=sun.shadow
const ground={terrain:{geometry:mesh},origin:{value:origin},stoneMaterial:new T.MeshStandardMaterial()}
const render=brokenBlocks(scene,ground,beam,plan)
const group=scene.getObjectByName('ejecta')
const matrix=new T.Matrix4(),pt=new T.Vector3(),vp=new T.Matrix4()
for(const [sec,turn] of [[100,3.14],[120,0],[140,1.4],[160,0]]){
 const ride=rideState(plan.car)
 ride.advance(9);ride.sit()
 const f=ride.advance(sec),eye=new T.Vector3(...f.rear)
 origin.set(Math.round(eye.x),Math.round(eye.y))
 for(let i=0;i<p.count;i++)p.setXYZ(i,xy[2*i]+origin.x,xy[2*i+1]+origin.y,eye.z-2)
 sun.target.position.copy(eye)
 maps(beam,true,{shadow:3,distance:600,solarDisc:true})
 scene.updateMatrixWorld()
 far.shadow.updateMatrices(far)
 const old=far.shadow.matrix.clone()
 const crop=convoyCrop(shadow,beam,eye,f.lead,f.car.yaw-Math.PI/2+turn,-.075)
 if(turn)assert.equal(Math.abs(crop),0)
 if(sec===120)assert.equal(crop,-1251*(32/5120))
 shadow.updateMatrices(sun)
 far.shadow.updateMatrices(far)
 assert.ok(old.equals(far.shadow.matrix))
 const light=shadow.camera
 vp.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
 if(!turn)for(const car of [f.car,f.lead])for(const wheel of car.wheels){
  const q=pt.copy(wheel).applyMatrix4(vp)
  assert.ok(Math.abs(q.x)<.84&&Math.abs(q.y)<.84)
 }
 render(eye,crop)
 let total=0,kept=0
 for(const o of group.children){
  const depth={side:T.BackSide},full=o.count,g=o.geometry,a=g.attributes.position
  total+=full*a.count/3
  o.onBeforeShadow(null,o,null,light,g,depth)
  kept+=o.count*a.count/3
  // Every vertex of a skipped instance must lie beyond the same
  // horizontal clip plane. Include even the buried underside.
  for(let i=o.count;i<full;i++){
   o.getMatrixAt(i,matrix)
   const side=Math.sign(pt.setFromMatrixPosition(matrix).applyMatrix4(vp).x)
   for(let j=0;j<a.count;j++)
    assert.ok(side*pt.fromBufferAttribute(a,j).applyMatrix4(matrix).applyMatrix4(vp).x>1)
  }
  o.onAfterShadow(null,o,null,light,g,depth)
  assert.equal(o.count,full)
  assert.equal(depth.side,T.BackSide)
  o.onBeforeShadow(null,o,null,far.shadow.camera,g,depth)
  assert.equal(o.count,full)
  o.onAfterShadow(null,o,null,far.shadow.camera,g,depth)
 }
 assert.ok(kept>0&&kept<total/2)
 console.log(sec,{crop,total,kept})
}
console.log('PASS convoy contact window, unchanged far projection, full-mesh clip and restoration')

// A plane with x in [centre-16,centre+16] must conservatively retain
// every triangle spanning that interval, including both 5 m transitions.
const terrain=new T.Mesh(mesh),base=mesh.index
limitTourDepth(terrain,origin,new T.Vector3(0,-1,0))({})
const light=new T.OrthographicCamera(-16,16,9,-9)
const ids=new Map(),key=(a,b)=>a*p.count+b
for(let i=0;i<base.count;i+=3)ids.set(key(base.getX(i),base.getX(i+1)),i)
const hit=new Uint8Array(base.count)
for(const shift of [-15,-14.98,-7.82,-4.98,0,4.98,7.82,14.98,15]){
 light.position.set(origin.x+shift,origin.y-600,-200)
 terrain.onBeforeShadow(null,terrain,null,light)
 const kept=mesh.index,count=Math.min(kept.count,mesh.drawRange.count)
 if(Math.abs(shift)===15)assert.equal(kept,base)
 else assert.ok(count<base.count)
 hit.fill(0)
 for(let i=0;i<count;i+=3){
  const q=ids.get(key(kept.getX(i),kept.getX(i+1)))
  assert.equal(kept.getX(i+2),base.getX(q+2))
  hit[q]=1
 }
 for(let i=0;i<base.count;i+=3)if(!hit[i]){
  const x=j=>p.getX(base.getX(i+j))-origin.x-shift
  assert.ok(Math.max(x(0),x(1),x(2))< -16||Math.min(x(0),x(1),x(2))>16)
 }
 terrain.onAfterShadow()
 assert.equal(mesh.index,base)
 assert.equal(mesh.drawRange.count,Infinity)
}
console.log('PASS all terrain triangles crossing nine different near windows')
