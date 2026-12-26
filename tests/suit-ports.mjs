// Check the assembled EVA, including the registration between the
// pitched pressure hatch, the upper torso and the front panel.
import assert from 'node:assert/strict'
import * as T from 'three'
import {suitModel} from '../src/suit-model.mjs'
import {consoleParts} from '../src/suit-torso.mjs'

const point=()=>new T.Vector3()
const ray=new T.Ray(),hit=point()
function pierces(a,b,c,d,e){
 ray.origin.copy(a)
 ray.direction.subVectors(b,a).normalize()
 return ray.intersectTriangle(c,d,e,false,hit)!==null&&a.distanceToSquared(hit)<=a.distanceToSquared(b)
}
function edges(a,b,c,d,e,f){
 return pierces(a,b,d,e,f)||pierces(b,c,d,e,f)||pierces(c,a,d,e,f)
}

// Contiguous strips make useful broad-phase boxes. Check all six edges
// of each candidate triangle pair, not just the nominal hose centreline.
function contact(p,q){
 const a=point(),b=point(),c=point(),d=point(),e=point(),f=point()
 const left=new T.Box3(),right=new T.Box3()
 for(const u of p.chunks)for(const v of q.chunks){
  if(!u.box.intersectsBox(v.box))continue
  for(let i=u.start;i<u.end;i+=3){
   a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
   left.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
   if(!left.intersectsBox(v.box))continue
   for(let j=v.start;j<v.end;j+=3){
    d.fromBufferAttribute(q,j);e.fromBufferAttribute(q,j+1);f.fromBufferAttribute(q,j+2)
    right.makeEmpty().expandByPoint(d).expandByPoint(e).expandByPoint(f)
    if(!left.intersectsBox(right))continue
    if(edges(a,b,c,d,e,f)||edges(d,e,f,a,b,c))return true
   }
  }
 }
 return false
}

function gap(torso,pack){
 function mesh(p){
  const g=new T.BufferGeometry()
  g.setAttribute('position',p)
  return new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
 }
 const body=mesh(torso),cover=mesh(pack),samples=[]
 for(let i=0;i<120;i++){
  const start=new T.Vector3(0,-.186,.092+i*.0015)
  const range=(object,sign)=>new T.Raycaster(start,new T.Vector3(0,sign,0)).intersectObject(object)[0]?.distance
  const distance=range(body,1)+range(cover,-1)
  assert.ok(Number.isFinite(distance),'missing upper torso or PLSS sample')
  samples.push(distance*1000)
 }
 samples.sort((a,b)=>a-b)
 const median=(samples[59]+samples[60])/2
 assert.ok(median>=20&&median<=30,'central clearance '+median+' mm')
 assert.ok(samples.every(x=>x>=20&&x<=30),'flat back plate stays within 20–30 mm')
 return [samples[0],median,samples.at(-1)].map(x=>+x.toFixed(2))
}

for(const far of [false,true])for(const fallen of [false,true]){
 const root=suitModel({far,fallen})
 const frame=name=>root.userData.links.find(l=>l.name===name)
 const inverse=frame('hut').matrix.clone().invert()
 const {position}=root.children[0].geometry.attributes
 function part(name,skip=0,count){
  const {first,end}=frame(name),at=first+skip,stop=count?at+count:end
  assert.ok(at<stop&&stop<=end)
  const p=new T.BufferAttribute(position.array.slice(3*at,3*stop),3)
  p.applyMatrix4(inverse)
  p.chunks=[]
  for(let start=0;start<p.count;start+=96){
   const end=Math.min(start+96,p.count)
   const box=new T.Box3().setFromArray(p.array.subarray(3*start,3*end))
   p.chunks.push({start,end,box})
  }
  return p
 }
 const pack=part('plss'),clearance=gap(part('hut'),pack)
 // Reuse the component boundaries, but take the positions from the
 // actual merged mesh. Ports are the metal and resin pieces numbered
 // 2 and 3. The next two pieces run from the PLSS to these ports.
 const sizes=consoleParts(far,fallen).map(([,g])=>g.attributes.position.count)
 const component=i=>part('console',sizes.slice(0,i).reduce((a,b)=>a+b,0),sizes[i])
 const coupling=component(2),seal=component(3)
 let lo=Infinity,hi=0
 for(const s of [-1,1]){
  const hose=component(s<0?4:5)
  assert.ok(contact(hose,pack),'disconnected PLSS gland '+s)
  assert.ok(contact(hose,coupling)&&contact(hose,seal),'disconnected chest port '+s)
  for(const link of ['arm','elbow','forearm','thigh','knee']){
   assert.ok(!contact(hose,part(link+s)),'hose intersects '+link+s)
  }
  assert.ok(!contact(hose,part('pelvis')),'hose intersects lap '+s)
  // TubeGeometry emits six vertices per quad. Opposite points on
  // every ring include the displacement of the folded edge.
  const n=far?6:16,a=point(),b=point()
  for(let i=0;i<hose.count;i+=6*n)for(let j=0;j<n/2;j++){
   a.fromBufferAttribute(hose,i+6*j)
   b.fromBufferAttribute(hose,i+6*j+3*n)
   const mm=a.distanceTo(b)*1000
   assert.ok(mm>=25&&mm<=30,'wrapped hose diameter '+mm+' mm')
   lo=Math.min(lo,mm);hi=Math.max(hi,mm)
  }
 }
 console.log({far,fallen,clearance,diameter:[lo,hi].map(x=>+x.toFixed(2))})
}
console.log('PASS PLSS clearance, supply line connections, diameter and limb clearance')
