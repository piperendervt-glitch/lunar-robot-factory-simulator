// Integration tests for both EVA cuts. Run alongside suit62.mjs and
// node tools/suitgen/bake.mjs --check (the high density pattern solver).
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {suitModel} from '../src/suit-model.mjs'
import {backpack} from '../src/suit-torso.mjs'
import {suitMeshes,tapes} from '../src/suit-material.mjs'
import {forearmParts,gloveParts} from '../src/suit-glove.mjs'
import {survey,wearer} from '../src/suit-optics.mjs'
import {cloth} from '../src/suit-cloth-data.mjs'

const bytes=readFileSync(new URL('../src/suit-cloth-data.mjs',import.meta.url)).length
assert.ok(bytes<=4000000)
const start=performance.now()
let raw=0
for(const [key,[n,m,s]] of Object.entries(cloth)){
 const panel=atob(s)
 assert.equal(panel.length,n*(m+1)*10,key)
 raw+=panel.length
}
const decode=performance.now()-start
console.log({bytes,raw,decode})
assert.ok(decode<300)
assert.equal(Object.keys(cloth).length,26)
const vec=()=>new T.Vector3()
const frame=(root,name)=>root.userData.links.find(l=>l.name===name)
function geometry(root,name,skipGold=false){
 const {first,end}=frame(root,name)
 const {position:p,surf}=root.children[0].geometry.attributes
 const g=new T.BufferGeometry()
 const a=[]
 for(let i=first;i<end;i++)if(!skipGold||surf.getX(i)<.95)a.push(p.getX(i),p.getY(i),p.getZ(i))
 g.setAttribute('position',new T.Float32BufferAttribute(a,3))
 g.computeBoundingBox()
 return g
}

// Exclude only the optically transmissive film when tracing sightlines.
// Include the brow and the lower sealing ring even with the visor down.
function aperture(root,visor){
 const head=frame(root,'helmet'),eye=vec().setFromMatrixPosition(head.matrix)
 const material=new T.MeshBasicMaterial({side:T.DoubleSide})
 const obstructions=['helmet','hut','console'].map(name=>new T.Mesh(geometry(root,name,true),material))
 function free(deg){
  const a=deg*Math.PI/180
  const direction=new T.Vector3(0,Math.cos(a),Math.sin(a)).transformDirection(head.matrix)
  // 84d keeps the wearer's nose under the lowered shade as well.
  // Start just beyond it as with clear glass. Only far gold omits it.
  const ray=new T.Raycaster(eye,direction,root.children.length===1 ? .01 : .05,.5)
  return ray.intersectObjects(obstructions).length===0
 }
 assert.ok(free(0))
 let up=0,down=0
 while(up<90&&free(up+1))up++
 while(down<90&&free(-down-1))down++
 console.log('open',visor?'shaded':'clear',-down,up)
 assert.ok(up+down>=120)
 if(!visor)return
 // Near gold is now in the blended draw after the clear pressure wall.
 const film=root.children[1]
 const {position:p,normal:n,surf}=(film||root.children[0]).geometry.attributes
 const inverse=head.matrix.clone().invert(),v=vec(),out=vec()
 let gold=0
 for(let i=film?0:head.first;i<(film?p.count:head.end);i++){
  if(surf.getX(i)<.95)continue
  v.fromBufferAttribute(p,i).applyMatrix4(inverse)
  v.y+=.094;v.z-=.007
  out.fromBufferAttribute(n,i).transformDirection(inverse)
  assert.ok(out.dot(v)>0,'inward gold')
  assert.ok(Math.hypot(v.x/.127,v.y/.175,v.z/.165)>1.1,'inside pressure dome')
  assert.ok(Math.abs(Math.hypot(v.x/.173,v.y/.198,v.z/.193)-1)<1e-5)
  gold++
 }
 assert.ok(gold>500)
}

// Compare directional extents, including diagonal views, in each link.
// This catches a missing shoulder, boot or other LOD silhouette jump.
function bounds(root){
 const {position:p}=root.children[0].geometry.attributes
 // Include the transparent layer when measuring the helmet silhouette.
 // Otherwise moving gold out of the opaque draw loses the near outline.
 const lens=root.children[1]?.geometry.attributes.position
 const samples={}
 for(const {name,first,end} of root.userData.links){
  const edges=[]
  for(let i=0;i<18;i++){
   const a=i*Math.PI/9
   for(const up of [-1,0,1]){
    const x=Math.cos(a),y=Math.sin(a)
    let extent=-Infinity
    for(let j=first;j<end;j++)extent=Math.max(extent,p.getX(j)*x+p.getY(j)*y+p.getZ(j)*up)
   if(name==='helmet'&&lens)for(let j=0;j<lens.count;j++)
    extent=Math.max(extent,lens.getX(j)*x+lens.getY(j)*y+lens.getZ(j)*up)
    edges.push(extent/Math.hypot(1,up))
   }
  }
  samples[name]=edges
 }
 return samples
}

function volume(far){
 // Skin plus its two end caps. Exclude the D handle, lid and straps.
 let litres=0
 const a=vec(),b=vec(),c=vec()
 for(const [,g] of backpack(far).slice(0,3)){
  const p=g.attributes.position
  for(let i=0;i<p.count;i+=3){
   a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
   litres+=a.dot(b.cross(c))*1000/6
  }
 }
 console.log('outer envelope, L',litres)
 assert.ok(litres>54&&litres<71)
}

const detailed=new Map()
for(const far of [false,true]){
 volume(far)
 for(const fallen of [false,true])for(const visor of [true,false]){
  const root=suitModel({far,visor,fallen})
  const key=[fallen,visor].join()
  const {color,surf}=root.children[0].geometry.attributes
  assert.ok(color.array.every(x=>x>=0&&Number.isFinite(x)))
  assert.ok(surf.array.every(x=>x>=0&&x<=1))
  const h=geometry(root,'helmet').boundingBox,b=geometry(root,'plss').boundingBox
  const size=new T.Box3().setFromObject(root,true).getSize(vec())
  console.log({far,fallen,visor,size,packTop:b.max.z,crown:h.max.z})
  if(!fallen){
   assert.ok(h.max.z-b.max.z>.32)
   assert.ok(size.z>1.74&&size.z<1.81)
  }
  aperture(root,visor)
  const edges=bounds(root)
  if(far){
   const high=detailed.get(key)
   const differences=Object.fromEntries(Object.entries(edges).map(([name,list])=>
    [name,Math.max(...list.map((v,i)=>Math.abs(v-high[name][i])))]))
   const [worst,drift]=Object.entries(differences).sort((a,b)=>b[1]-a[1])[0]
   console.log({worst,drift,differences})
   assert.ok(drift<.027&&differences.helmet<.008)
  }else{
   detailed.set(key,edges)
   if(fallen||!visor)continue
   const own=wearer(root),mirror=survey(),opt=root.children[0].material.userData.optical
   const w={habitats:[{x:-3,y:0,z:0,kind:'pod',rot:0,inflate:1}],buildings:[],terrain:{rev:0}}
   const e={x:0,y:0,z:0}
   const before=JSON.stringify(w)
   assert.ok(own.image.data.some(x=>x>0))
   const ground=(x,y)=>Math.sin(x+.8)*.07-.05*y
   mirror(root,w,e,ground)
   const map=opt.base.value,old=map.image.data.slice(),rev=map.version
   assert.ok(old.some(x=>x>0))
   mirror(root,w,e,ground)
   assert.equal(map.version,rev)
   e.x=1.5
   for(let i=0;i<512&&map.version===rev;i++)mirror(root,w,e,ground)
   assert.ok(map.image.data.some((v,i)=>v!==old[i]),'parallax')
   assert.equal(JSON.stringify(w),before)
   const loaded={...w,habitats:[],rovers:[{x:1.5,y:2,a:0}]}
   mirror(root,loaded,e,ground)
   const car=map.image.data.slice(),stamp=map.version
   assert.ok(stamp>rev&&car.some(v=>v>0),'new site')
   loaded.rovers[0].y=-3
   const next=JSON.stringify(loaded)
   for(let i=0;i<512&&map.version===stamp;i++)mirror(root,loaded,e,ground)
   assert.ok(map.image.data.some((v,i)=>v!==car[i]),'moving rover')
   assert.equal(JSON.stringify(loaded),next)
  }
 }
}
for(const s of [-1,1]){
 const root=suitMeshes([...forearmParts(false,s,tapes[0],true),...gloveParts(false,s,s===1)])
 assert.equal(root.children.length,1)
 const {position:p,normal:n}=root.children[0].geometry.attributes
 const a=vec(),b=vec(),c=vec(),normal=vec()
 for(let i=0;i<p.count;i+=3){
  a.fromBufferAttribute(p,i)
  b.fromBufferAttribute(p,i+1).sub(a)
  c.fromBufferAttribute(p,i+2).sub(a)
  const face=b.cross(c)
  assert.ok(face.lengthSq()>1e-22)
  for(let j=i;j<i+3;j++)assert.ok(face.dot(normal.fromBufferAttribute(n,j))>0)
 }
 console.log('forearm',s,p.count/3)
}
console.log('PASS suit data, optical clearance, reflections, pack capacity, LOD, gloves')
