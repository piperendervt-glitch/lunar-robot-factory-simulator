import assert from 'node:assert/strict'
import * as T from 'three'
import {baseAt} from './helpers/future72p-base.mjs'
import {inspectPlanes} from './helpers/future72p-planes.mjs'
import {plan} from '../src/future-plan.mjs'

// The two triangles of one 2 x 1 m sheet share only an edge.
// Two sheets displaced by 1 m have exactly 1 m² in common.
// Reverse the second winding and allow the old foil's 0.15 mm gap.
const fixture=new T.InstancedMesh(new T.PlaneGeometry(2,1),new T.MeshBasicMaterial(),2)
fixture.rotation.set(.54,.37,.19)
fixture.position.set(730,-2220,-203)
for(const [x,z,total] of [[1,0,1],[1,.00015,1],[1,.002,0],[2,0,0],[0,0,2]]){
 fixture.setMatrixAt(1,new T.Matrix4().makeRotationY(Math.PI).setPosition(x,0,z))
 let area=0
 inspectPlanes(fixture,1e-6,p=>{
  assert.ok(p.opposed)
  area+=p.area
 })
 assert.ok(Math.abs(area-total)<1e-6,[x,z,total,area])
}

const scene=baseAt(222),rack=scene.getObjectByName('stage6')
// Inspect the assembled base, across objects and within one draw.
// Record common construction joints separately from opposing skins.
let joints=0,skins=0
const films=[]
const stats=inspectPlanes(scene,.1,({a,b,gap,area,opposed})=>{
 if(gap<1e-5)joints++
 else if(opposed)skins++
 // Check every double-sided draw for the same 0.15 mm gauge. Ignore
 // tiny offsets at ordinary contacts after conversion to survey floats.
 if(opposed&&a.o===b.o&&a.o.material.side===T.DoubleSide&&
    Math.abs(gap-.00015)<.00005)
  films.push([a.o.name||a.o.parent.name,a.instance,b.instance,a.index,b.index,gap])
 if(a.o.parent===rack&&b.o.parent===rack&&area>.5)
  assert.fail('Overlapping screen on assembly stand '+a.index+' / '+b.index)
})
assert.deepEqual(films,[])
assert.ok(stats.meshes>100&&stats.total>100000)
assert.ok(stats.total>=stats.candidates)
// Trace both banks. In front of the far posts the leading surface must
// be the only one within a millimetre, whichever side it is seen from.
const stand=plan.stages[5],turn=new T.Vector3(0,0,1)
assert.equal(stand.shops.length,4)
for(const q of stand.shops){
 const front=q.v<0
 const n=(front?new T.Vector3(1,0,0):new T.Vector3(0,-1,0)).applyAxisAngle(turn,stand.yaw)
 const centre=new T.Vector3(front?8.82:.79,front?.13:-5.83,front?4.581:4.73).applyAxisAngle(turn,stand.yaw).add(q)
 for(const sign of [-1,1]){
  const ray=new T.Raycaster(centre.clone().addScaledVector(n,sign*.01),n.clone().multiplyScalar(-sign),0,.02)
  const meshes=[]
  rack.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  const hits=ray.intersectObjects(meshes,false)
  assert.equal(hits.length,1,JSON.stringify([q.u,q.v,sign,hits.map(h=>[h.object.name,h.distance])]))
  assert.ok(hits[0].point.distanceTo(centre)<.00001)
 }
}
console.log('PASS assembly screens and base plane survey',{...stats,joints,skins})
