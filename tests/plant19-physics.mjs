import assert from 'node:assert/strict'
import {creasePoint,wrap} from '../src/plant-detail.mjs'
import {geometry} from '../src/mesh.mjs'

// End, midpoint, quarter point of a chord. (3,4) has radius 5.
// At d=1 the remaining radius is 4, so scale both components by 4/5.
// At the quarter point (0,4) moves inward by 2. No axial shift.
for(const [t,d,expected] of [
 [0,0,[-3,4,7]], [.5,1,[2.4,3.2,7]], [.25,2,[0,2,7]], [.25,5,[0,0,7]]
]){
 const p=creasePoint([-3,4,7],[9,4,7],t,d)
 for(let j=0;j<3;j++)assert.ok(Math.abs(p[j]-expected[j])<1e-12)
}
// Middle ring of a 100 mm square-corner radius wrap. For k=0,j=1 the
// lookup indices are (8i+11) mod 17 = 11, 2, 10, 1. Subtract 2.2, 4.7,
// 3.8 and 7.1 mm at those four vertices. End rings have no insets.
const vertices=geometry(()=>wrap([[0,.1],[1,.1],[2,.1]],4,.01,'d9d7cf',2))
for(const [x,y,z] of [[.0978,0,1],[0,.0953,1],[-.0962,0,1],[0,-.0929,1],[.1,0,0],[0,.1,2]]){
 let found=false
 for(let i=0;i<vertices.length;i+=6)
  found||=Math.hypot(vertices[i]-x,vertices[i+1]-y,vertices[i+2]-z)<1e-7
 assert.ok(found)
}
console.log('PASS  Foil chord, radial pleat, seam pattern and zero-radius limit')
