import assert from 'node:assert/strict'
import * as T from 'three'
import {baseAt} from './helpers/future72p-base.mjs'
import {inspectPlanes} from './helpers/future72p-planes.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {plan} from '../src/future-plan.mjs'
import {traffic} from '../src/future-ride.mjs'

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

const scene=baseAt(222),rack=scene.getObjectByName('stage4')
const sun=new T.Vector3().copy(lunarSky(plan.utc))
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
// Trace both banks. In front of the eastern posts the leading surface
// must be the only one within a millimetre. Its light-space normal is
// the same regardless of which side the observer approaches from.
for(const q of plan.stages[3].shops){
 const south=q.y<rack.position.y
 const n=south?new T.Vector3(1,0,0):new T.Vector3(0,-1,0)
 const centre=new T.Vector3(q.x+(south?8.82:.79),q.y+(south?.13:-5.83),q.z+(south?4.581:4.73))
 for(const sign of [-1,1]){
  const ray=new T.Raycaster(centre.clone().addScaledVector(n,sign*.01),n.clone().multiplyScalar(-sign),0,.02)
  const hits=ray.intersectObjects(rack.children.filter(o=>o.visible),false)
  assert.equal(hits.length,1)
  assert.ok(hits[0].face.normal.dot(sun)>0)
  assert.ok(hits[0].point.distanceTo(centre)<.00001)
 }
}
// The two excavators in the approach pass on different sides of the
// workshop's shadow. Check actual truss intersections on the central
// solar ray, omitting the excavators themselves.
const {column}=traffic(222-7.5)
const blockers=[]
rack.traverseVisible(o=>{if(o.isMesh&&o.castShadow)blockers.push(o)})
for(const i of [0,1])for(const height of [1,2,3]){
 const p=column[i]
 const ray=new T.Raycaster(new T.Vector3(p.x,p.y,p.z+height),sun)
 const hit=ray.intersectObjects(blockers,false)[0]
 if(!i)assert.ok(!hit)
 else assert.ok(hit&&hit.distance>68&&hit.distance<70)
}
console.log('PASS assembly screens and base plane survey',{...stats,joints,skins})
