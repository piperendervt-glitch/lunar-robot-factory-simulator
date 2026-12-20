import assert from 'node:assert/strict'
import {Scene,Vector3,Raycaster} from 'three'
import {planetFlux,siteFrame,ecliptic,rubble,landedPods} from '../src/ryugu-view.mjs'
import {AU,ryuguSky} from '../src/ryugu-orbit.mjs'
import {illumination,spin} from '../src/ryugu-surface.mjs'

const V=(...v)=>new Vector3(...v),{PI}=Math
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b)
// A body 2 au away, radius .02 au and geometric albedo .3. The full
// phase ratio is .3 × .01² = .00003, quadrature gives 1/π of that and
// the new phase is black. Twice the Sun-body distance gives a quarter.
const body=V(2*AU,0,0)
const flux=(x,y=0)=>planetFlux(.02*AU,.3,body,V(x*AU,y*AU,0))
near(flux(1),.00003)
near(flux(2,1),.000009549296585514)
near(flux(3),0)
near(flux(0),.0000075)

// The synthetic orbital X is ecliptic +Y. At longitudes 0°, 90° and
// 180° a vector along X is respectively up, west and down.
const same=(a,b)=>a.toArray().forEach((v,i)=>near(v,b[i]))
same(V(1,0,0).applyMatrix3(ecliptic),[0,-1,0])
same(V(1,0,0).applyMatrix3(siteFrame(0)),[0,0,1])
same(V(1,0,0).applyMatrix3(siteFrame(PI/2)),[-1,0,0])
same(V(1,0,0).applyMatrix3(siteFrame(PI)),[0,0,-1])
for(const s of [{t:0,x:0},{t:4320000,x:14.5},{t:34992000,x:-23,siteOffset:155}]){
 const {east,north,up}=illumination(s)
 same(V(...ryuguSky(s.t).sun).applyMatrix3(siteFrame(spin(s))),[east,north,up])
}

const shape=rubble(false)
shape.computeBoundingBox()
assert.ok(shape.boundingBox.max.x>440&&shape.boundingBox.max.z<410)
const pos=shape.attributes.position
for(let i=0;i<pos.count;i++)assert.ok(Math.hypot(pos.getX(i),pos.getY(i),pos.getZ(i))<460.001)
assert.deepEqual(shape.attributes.position.array,rubble(false).attributes.position.array)
const region=rubble(true)
assert.ok(region.attributes.position.array.every(Number.isFinite))
// Passive feet stay at the landing site's ground height. Redrawing
// or switching saves cannot create new canisters.
const scene=new Scene(),draw=landedPods(scene)
const sites=[{x:-24,y:-38}],before=JSON.stringify(sites)
const road=(x,y)=>x*.03-y*.02
draw(sites,road)
draw(sites,road)
assert.equal(scene.children.length,1)
scene.updateMatrixWorld()
for(let i=0;i<3;i++){
 const a=i*2*PI/3,x=-24+.346*Math.cos(a),y=-38+.346*Math.sin(a)
 const ray=new Raycaster(V(x,y,road(x,y)+1),V(0,0,-1))
 const hits=ray.intersectObject(scene)
 assert.ok(hits.length>0&&hits.some(q=>Math.abs(q.distance-.98)<1e-5))
}
assert.equal(JSON.stringify(sites),before)
draw(null,road)
assert.equal(scene.children.length,0)
