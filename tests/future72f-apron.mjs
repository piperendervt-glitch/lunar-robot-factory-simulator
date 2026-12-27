import assert from 'node:assert/strict'
import * as T from 'three'
import {sunGrid} from '../src/future-sun-grid.mjs'
import {sunPatches,footprint,apronLight} from '../src/future-apron-light.mjs'

// A 24 m square Lambertian wall faces the Sun. A horizontal receiver
// looks back at its foot from a range of 80 metres. The flat plain sees
// no direct irradiance from a point Sun at zero elevation.
const u=Math.SQRT1_2,sun={x:u,y:-u,z:0},z=-210.5,x=392,y=-2024
const range=80,height=24,half=12,rho=.08
const plan={lamps:[],terraces:[],homes:[],greenhouses:[],hall:{x:800,y:-1800,z,height:1,length:1,width:1}}
const survey=sunGrid(()=>z,sun,plan)
function plane(d,albedo){
 const g=new T.PlaneGeometry(2*half,height).toNonIndexed()
 g.rotateX(Math.PI/2);g.rotateZ(Math.PI/4)
 g.setAttribute('color',new T.BufferAttribute(new Float32Array(18).fill(albedo),3))
 const m=new T.Mesh(g)
 m.castShadow=true
 m.position.set(x-u*d,y+u*d,z+height/2)
 return m
}
const source=plane(range,rho),screen=plane(range-20,0)
const map=sunPatches(sun,survey,[source])
const total=key=>map.patches.reduce((s,m)=>s+m[key],0)
const area=height*2*half
assert.ok(Math.abs(total('area')-area)<.01)
assert.ok(Math.abs(total('flux')-area*rho)<.01)
const at=(x-footprint.x)/footprint.step+footprint.w*(y-footprint.y)/footprint.step
const value=apronLight(survey,plan,map)[at]
// Exact integral over the vertical rectangle. Integrate the vertical
// cosine first, then integrate the difference of the two edge bands.
const d=Math.hypot(range,height)
const expected=rho*136000/Math.PI*(Math.atan(half/range)-range/d*Math.atan(half/d))
assert.ok(Math.abs(value/expected-1)<.06)
const occluded=sunPatches(sun,survey,[screen,source])
assert.equal(occluded.patches.length,0)
assert.equal(apronLight(survey,plan,occluded)[at],0)
const barrier={x:x-u*range/2,y:y+u*range/2,z,width:20,length:20,height:32}
assert.equal(apronLight(survey,{...plan,terraces:[barrier]},map)[at],0)
console.log('PASS apron reflection in lux',value,'analytic',expected,'solar and reflected occlusion',0)
