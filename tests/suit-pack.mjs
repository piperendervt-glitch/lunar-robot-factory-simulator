// Check the packaging assumption against the actual triangulated cover.
// Internal modules are clearance reservations, not extra render geometry.
import assert from 'node:assert/strict'
import * as T from 'three'
import {SUIT} from '../src/eva-physics.mjs'
import {charts,chartsBack} from '../src/suit-folds.mjs'
import {backpack} from '../src/suit-pack.mjs'

// Lower and upper corners in the hatch frame, mm. Include the full
// bounding boxes of the transverse oxygen vessels, even at the domes.
const layout={
 reserve:[-165,-157,183,165,-61,279],
 oxygen:[-177,-219,-144,177,-89,-14],
 water:[-172,-82,-144,172,-36,135],
 coolingLeft:[-201,-183,30,-107,-92,130],
 coolingRight:[107,-183,30,201,-92,130],
 ventilation:[-100,-200,-4,100,-95,130],
 battery:[-140,-206,-243,140,-42,-163]
}
const modules=Object.entries(layout).map(([key,d])=>[
 key,new T.Box3(new T.Vector3().fromArray(d),new T.Vector3().fromArray(d,3))
])
const volume=key=>{
 const d=modules.find(([k])=>k===key)[1].getSize(new T.Vector3())
 return d.x*d.y*d.z/1e6
}
// Internal length includes two hemispherical ends. The assumed stored
// mass per litre and cell pack energy per litre are design allowances.
const vessel=(key,d,l)=>{
 const [x,y,z,X,Y,Z]=layout[key]
 assert.ok(X-x>l&&Y-y>d&&Z-z>d)
 return Math.PI*d*d*(l-d/3)/4e6
}
const oxygen=vessel('reserve',78,312)+vessel('oxygen',106,330)
const water=volume('water'),battery=volume('battery')
assert.ok(oxygen*.304>=SUIT.oxygen)
assert.ok(water*.91>=SUIT.water)
assert.ok(battery*.327>=SUIT.kwh)

// The signed volume in suit82 is meaningful only for a closed cover.
// Weld coincident positions across the caps, preserving edge direction.
function closed(parts){
 const edges=new Map()
 for(const [,g] of parts){
  const p=g.attributes.position
  const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i)].join()
  for(let i=0;i<p.count;i+=3)for(let j=0;j<3;j++){
   const a=vertex(i+j),b=vertex(i+(j+1)%3)
   const key=a<b?a+'|'+b:b+'|'+a
   const edge=edges.get(key)??{uses:0,sum:0}
   edge.uses++
   edge.sum+=a<b?1:-1
   edges.set(key,edge)
  }
 }
 for(const edge of edges.values())assert.ok(edge.uses===2&&edge.sum===0,'open or reversed cover')
}

let clearance=Infinity
for(const [name,a] of modules)for(const [key,b] of modules){
 if(name===key)continue
 const gap=Math.max(...['x','y','z'].map(axis=>Math.max(
  b.min[axis]-a.max[axis],a.min[axis]-b.max[axis])))
 assert.ok(gap>=5,name+' overlaps or crowds '+key)
 clearance=Math.min(clearance,gap)
}
console.log({oxygen,water,battery,clearance})

// Orthographic 1 mm cells. Keep the first and last surfaces along Y
// even where the two overlaps project onto the same cell.
function outline(parts){
 const bounds=new T.Box3()
 for(const [,g] of parts)bounds.union(new T.Box3().setFromBufferAttribute(g.attributes.position))
 const size=bounds.getSize(new T.Vector3()).multiplyScalar(1000)
 const w=Math.ceil(size.x),h=Math.ceil(size.z)
 const front=new Float32Array(w*h).fill(-Infinity)
 const back=new Float32Array(w*h).fill(Infinity)
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 for(const [,g] of parts){
  const p=g.attributes.position
  for(let i=0;i<p.count;i+=3){
   a.fromBufferAttribute(p,i).sub(bounds.min).multiplyScalar(1000)
   b.fromBufferAttribute(p,i+1).sub(bounds.min).multiplyScalar(1000)
   c.fromBufferAttribute(p,i+2).sub(bounds.min).multiplyScalar(1000)
   const x0=Math.floor(Math.min(a.x,b.x,c.x)),x1=Math.max(a.x,b.x,c.x)
   const z0=Math.floor(Math.min(a.z,b.z,c.z)),z1=Math.max(a.z,b.z,c.z)
   b.sub(a)
   c.sub(a)
   const det=b.x*c.z-b.z*c.x
   if(Math.abs(det)<1e-9)continue
   for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
    const dx=x+.5-a.x,dz=z+.5-a.z
    const u=(dx*c.z-dz*c.x)/det,v=(dz*b.x-dx*b.z)/det
    if(u<0||v<0||u+v>1)continue
    const y=a.y+b.y*u+c.y*v,k=z*w+x
    front[k]=Math.max(y,front[k])
    back[k]=Math.min(y,back[k])
   }
  }
 }
 let sum=0,count=0,max=0
 for(let i=0;i<w*h;i++)if(front[i]>back[i]){
  const d=front[i]-back[i]
  sum+=d
  count++
  max=Math.max(max,d)
 }
 assert.ok(sum/count>180&&sum/count<220)
 return {size:size.toArray(),meanDepth:sum/count,maxDepth:max}
}

for(const far of [false,true]){
 // As in suit82, the first three parts close the entire outer envelope.
 const parts=backpack(far).slice(0,3)
 closed(parts)
 // Check the unfolded back separately from the sixteen body patterns.
 const uv=parts[0][1].attributes.clothUV
 if(far)assert.equal(uv,undefined)
 else{
  const [x,y,w,h]=chartsBack
  assert.ok(x>=8&&y>=8&&x+w+8<=2048&&y+h+8<=2048)
  for(const [a,b,c,d] of Object.values(charts))
   assert.ok(x+w+16<=a||y+h+16<=b||a+c+16<=x||b+d+16<=y,'atlas gutter')
  let area=0,count=0
  for(let i=0;i<uv.count;i+=3){
   const points=[i,i+1,i+2].map(k=>new T.Vector2().fromBufferAttribute(uv,k).multiplyScalar(2048))
   if(points.every(v=>!v.x&&!v.y))continue
   for(const p of points)assert.ok(p.x>=x&&p.x<x+w&&p.y>=y&&p.y<y+h,'back cut')
   const [a,b,c]=points
   const face=b.sub(a).cross(c.sub(a))*.5
   assert.ok(face>0,'reversed or degenerate back UV')
   area+=face
   count++
  }
  assert.ok(Math.abs(area/((w-1)*(h-1))-1)<.0002,'incomplete back cut')
  console.log({backFaces:count})
 }
 const skin=parts.map(([,g])=>new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide})))
 const triangle=new T.Triangle()
 function touches(box){
  for(const [,g] of parts){
   const p=g.attributes.position
   for(let i=0;i<p.count;i+=3){
    triangle.setFromAttributeAndIndices(p,i,i+1,i+2)
    if(box.intersectsTriangle(triangle))return true
   }
  }
  return false
 }
 const margins={}
 for(const [name,bounds] of modules){
  const box=bounds.clone()
  box.min.multiplyScalar(.001)
  box.max.multiplyScalar(.001)
  // Odd parity places the centre inside. No boundary triangle may
  // enter the reservation, including a conservative 3 mm allowance.
  const ray=new T.Raycaster(box.getCenter(new T.Vector3()),new T.Vector3(.14,-1,.023).normalize())
  assert.equal(ray.intersectObjects(skin,false).length%2,1,name+' centre outside cover')
  box.expandByScalar(.003)
  assert.ok(!touches(box),name+' too close to cover')
  let mm=3
  while(mm<100&&!touches(box.expandByScalar(.001)))mm++
  margins[name]=mm
 }
 const depth=[-100,0,100,200,260].map(z=>{
  const ray=new T.Raycaster(new T.Vector3(0,.1,z/1000),new T.Vector3(0,-1,0))
  const hits=ray.intersectObjects(skin,false)
  assert.ok(hits.length>=2)
  return Math.round(1000*(hits.at(-1).distance-hits[0].distance))
 })
 assert.ok(depth[2]>depth[3]&&depth[3]>depth[4],'cowl must taper')
 assert.ok(Math.max(...depth)<=235&&Math.min(...depth)>=140)
 console.log({far,margins,depth,...outline(parts)})
}
console.log('PASS life support layout, shell clearance and taper')
