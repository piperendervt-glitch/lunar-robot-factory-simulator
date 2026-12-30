import assert from 'node:assert/strict'
import * as T from 'three'
import {mock} from 'node:test'
import {xrGround} from '../src/vr-ground.mjs'
import {groundSun} from '../src/future-ground-sun.mjs'
import {groundPatch} from '../src/vr-ground-patch.mjs'
import {N} from '../src/ground-grid.mjs'
import {stoneField,trailStones,xrStoneScale,prepareXRStones} from '../src/stones.mjs'

// Loading on an empty site must not defer the first fracture to a walk.
const shapes=prepareXRStones()
assert.equal(shapes.length,24)
assert.ok(shapes.every(a=>a.length>0&&a.length%9===0))
// A 40 cm block exceeds the angular threshold throughout the outer taper.
for(const [d,expected] of [[17,1],[19,.5],[21,0]])assert.equal(xrStoneScale(d,.4),expected)
const rock=trailStones(806,-1900).find(s=>s.d>.2)
const world={terrain:{},cleared:(x,y)=>x!==rock.x||y!==rock.y,buried:()=>false,wheelCover:()=>false}
const field=stoneField(new T.Scene(),{}, {value:new T.Vector3(1,0,0)})
function inspect(d){
 const eye={x:rock.x-d,y:rock.y,z:0}
 do field.update(world,790,-1900,1,()=>0,true,eye)
 while(field.busy())
 const mesh=field.group.children.find(o=>o.visible)
 assert.ok(mesh.castShadow&&mesh.receiveShadow)
 const p=mesh.geometry.attributes.position
 let top=0
 for(let i=0;i<p.count;i++)top=Math.max(top,p.getZ(i))
 return top
}
const high=inspect(17)
assert.ok(high>0)
let last=high,delta=0
for(let i=1;i<=80;i++){
 const d=17+i*.05,z=inspect(d)
 assert.ok(Math.abs(z/high-xrStoneScale(d,rock.d))<1e-6)
 delta=Math.max(delta,Math.abs(z-last)/high)
 last=z
}
assert.ok(delta<.019)
assert.equal(inspect(17),high)
assert.equal(prepareXRStones(),shapes)

// A wheel buries one rock in the very frame a second rock recedes.
// The next upload must contain both changes even if no draw intervenes.
{
 const other=trailStones(806,-1899).find(s=>s.d>.16)
 world.cleared=x=>x!==rock.x&&x!==other.x
 world.terrain.impacts=[{}] // force a fresh selection at the same grid origin
 inspect(18)
 const pos=field.group.children.find(o=>o.visible).geometry.attributes.position
 pos.clearUpdateRanges()
 const before=pos.array.slice()
 world.wheelCover=x=>x===other.x
 world.terrain.trackRev=1
 const now=performance.now()+500
 const timer=mock.method(performance,'now',()=>now)
 try{inspect(18.1)}finally{timer.mock.restore()}
 assert.ok(pos.array.some((v,i)=>i%3===2&&v<-.29))
 assert.ok(pos.array.some((v,i)=>i%3===2&&v>0&&v!==before[i]))
 assert.deepEqual(pos.updateRanges,[{start:0,count:pos.count*3}])
}

// Synthetic survey on a sloping plane. Original positions remain intact
// even while the display and the solar strip have matching holes.
const terrain=new T.Mesh(new T.PlaneGeometry(38.4,38.4,N-1,N-1))
new T.Scene().add(terrain)
const g=terrain.geometry,p=g.attributes.position
for(let i=0;i<p.count;i++)p.setZ(i,.1*p.getX(i)+.2*p.getY(i))
const original=g.index.array.slice(),strip=g.index.clone()
const bed=xrGround({value:null}),eye=new T.Vector3(0,0,1.57)
const patch=groundPatch(terrain,new T.Vector2(),strip,bed.centre.value)
const fine=patch.mesh.geometry,q=fine.attributes.position,tri=fine.index.array
const check=()=>{
 assert.deepEqual(g.index.array,original)
 assert.deepEqual(strip.array,patch.cover.array)
 let missing=0
 for(let i=0;i<original.length;i+=6)if(strip.array[i]===strip.array[i+1])missing++
 assert.equal(missing,40*40)
 const edge=new Map()
 let area=0
 for(let i=0;i<tri.length;i+=3){
  const a=tri[i],b=tri[i+1],c=tri[i+2]
  const cross=(q.getX(b)-q.getX(a))*(q.getY(c)-q.getY(a))-(q.getY(b)-q.getY(a))*(q.getX(c)-q.getX(a))
  assert.ok(cross>0)
  area+=cross/2
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   const k=Math.min(u,v)*q.count+Math.max(u,v)
   edge.set(k,(edge.get(k)||0)+1)
  }
 }
 assert.ok(Math.abs(area-16)<1e-5)
 let border=0
 for(const [k,count] of edge){
  if(count===2)continue
  assert.equal(count,1)
  const a=Math.floor(k/q.count),b=k%q.count
  assert.ok(Math.abs(Math.hypot(q.getX(a)-q.getX(b),q.getY(a)-q.getY(b))-.1)<1e-6)
  border++
 }
 assert.equal(border,160)
}
bed.move(eye,true)
patch.update()
check()
const v=q.version
bed.move(eye.set(.24,0,1.57),true)
patch.update()
assert.equal(q.version,v)
bed.move(eye.set(.26,0,1.57),true)
patch.update()
check()
assert.ok(q.version>v)
const centre=(N-1)*(N+1)/2+5
p.setZ(centre,1.25)
p.needsUpdate=true
patch.update()
assert.equal(q.getZ((q.count-1)/2),1.25)
bed.move(eye,false)
patch.update()
assert.equal(patch.mesh.visible,false)
assert.deepEqual(strip.array,original)
assert.deepEqual(patch.cover.array,original)

// The inner solar strip omits triangles outside the light frustum.
// Use varying row lengths and let each camera skip different uploads.
{
 const pitch=N-1,mid=pitch/2,rows=[],compact=[]
 for(let y=0;y<pitch;y++){
  const skip=10+y%12
  rows.push(compact.length-6*skip)
  const start=6*(pitch*y+skip)
  compact.push(...original.subarray(start,start+6*(pitch-2*skip)))
 }
 const solar=new T.BufferAttribute(new Uint32Array(compact),1)
 const moved=groundPatch(terrain,new T.Vector2(),solar,bed.centre.value)
 const cuts=[
  {index:moved.cover,data:original,offset:y=>6*y*pitch},
  {index:solar,data:solar.array.slice(),offset:y=>rows[y]}
 ]
 let previous
 function travel(x,y,active=true){
  const next=active?{left:mid-20+x*10,top:mid-20-y*10}:null
  const versions=cuts.map(c=>c.index.version)
  bed.move(eye.set(x,y,1.57),active)
  moved.update()
  for(const [i,cut] of cuts.entries()){
   const {index,data,offset}=cut
   const expected=data.slice()
   for(const hole of [previous,next])if(hole){
    for(let j=hole.top;j<hole.top+40;j++){
     const start=offset(j)+6*hole.left,end=start+240
     cut.first=Math.min(cut.first??Infinity,start)
     cut.end=Math.max(cut.end??0,end)
     if(hole===next)expected.fill(0,start,end)
    }
   }
   assert.deepEqual(index.array,expected)
   assert.equal(index.version,versions[i]+1)
   assert.deepEqual(index.updateRanges,[{start:cut.first,count:cut.end-cut.first}])
  }
  previous=next
 }
 function uploaded(cut){
  cut.index.clearUpdateRanges()
  cut.first=cut.end=undefined
 }
 travel(0,0)
 cuts.forEach(uploaded)
 travel(.5,-.5)
 uploaded(cuts[1])
 travel(1,-1)
 uploaded(cuts[0])
 travel(-11,11)
 travel(11,-11)
 travel(11,-11,false)
 cuts.forEach(uploaded)
 moved.update()
 for(const {index} of cuts)assert.deepEqual(index.updateRanges,[])
 assert.deepEqual(g.index.array,original)
}

// Both programs use the same height source and the same centre.
// Only the colour pass samples the residual along the individual eye ray.
const shader=()=>({uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'vec4 reg=textureLod(uRelief,uv,lod);'})
const colour=shader(),depth=shader()
bed.bind(colour)
bed.bind(depth,true)
assert.equal(colour.vertexShader,depth.vertexShader)
assert.equal(colour.uniforms.xrCentre,depth.uniforms.xrCentre)
assert.equal(colour.uniforms.uRelief,depth.uniforms.uRelief)
assert.match(colour.fragmentShader,/cameraPosition-vWorld/)
assert.doesNotMatch(depth.fragmentShader,/cameraPosition-vWorld/)
// A cached XR program receives the most recently compiled variant's
// uniform list after visiting the same site in the photo preset.
terrain.userData.xrBed=bed
groundSun(terrain.parent,null,null,terrain,null,{sky:{x:1,y:0,el:0},edge:0,lit:0})
for(const photo of [false,true]){
 terrain.material.defines=photo?{PHOTO_TILES:1}:{}
 const sh=shader()
 sh.fragmentShader='uniform vec4 sunDisk,extra; float worldVisibility();'+sh.fragmentShader
 terrain.material.onBeforeCompile(sh)
 assert.equal(sh.uniforms.xrCentre,depth.uniforms.xrCentre)
 assert.equal(sh.vertexShader.includes('liftSoil(transformed)'),!photo)
}
console.log('PASS stereo ground and shadows',{triangles:tri.length/3,delta})
