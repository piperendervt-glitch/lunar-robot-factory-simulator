// S04 and its interfaces. All lengths in metres, using the triangles the
// renderer receives, in the landing craft's axes (+X through its hatch).
import assert from 'node:assert/strict'
import {Box3,Frustum,Matrix4,Mesh,MeshStandardMaterial,PerspectiveCamera,Ray,Triangle,Vector3} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {futureGround} from '../src/future-plan.mjs'
import {berth} from '../src/arrival-path.mjs'
import {arrivalSite,drawBack} from '../src/arrival-site.mjs'
import {shuttleSpec as S} from '../src/shuttle-spec.mjs'
import {CREW_LABELS} from '../src/cargo-lander-finish.mjs'
import {shuttle,TANKS,LABELS} from '../src/shuttle.mjs'

const {abs,min,max,sin,cos,PI,hypot,round}=Math
const near=(a,b,t=.001)=>assert.ok(abs(a-b)<t,a+' vs '+b)
const V=(x,y,z)=>new Vector3(x,y,z)
const kit={metal:new MeshStandardMaterial(),ground:futureGround,
 mesh(fn,fine=true){return new Mesh(fine?withDetail(()=>pack(fn)):pack(fn),this.metal)}}
const required=['S04','CREW','CAUTION']
const operational=new Set([...required,'LH2','LOX','RESCUE','NO STEP','KEEP CLEAR'])
assert.deepEqual(LABELS,CREW_LABELS)
assert.ok(LABELS.every(label=>operational.has(label)))
const {height,...fixed}=S
assert.deepEqual(fixed,{floor:5.35,ceiling:7.72,wall:4.95,feet:7.8,sill:5.88,head:7.34,
 half:[.268,.226],bays:8,seat:-1,shut:[3,4,5]})

function surface(fine){
 const root=shuttle(kit,fine),names=new Set(),ink=new Set(),p=[],faces=[],layers=[],stock=[]
 assert.ok(root.isGroup&&root.visible&&root.name==='shuttle')
 root.updateMatrixWorld(true)
 let lower=0,calls=0
 for(const o of root.children){
  assert.ok(o.isMesh&&!o.isInstancedMesh&&o.visible&&!o.children.length&&o.castShadow&&o.receiveShadow)
  names.add(o.name)
  const {index,drawRange,groups,attributes:{position,coat,uv}}=o.geometry
  const base=p.length
  assert.ok(coat.count===position.count)
  assert.ok(coat.array.some((value,i)=>i%4===3&&value>1.01),'unbaked sky visibility '+o.name)
  for(let i=0;i<position.count;i++){
   const v=V().fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
   assert.ok(Number.isFinite(v.x+v.y+v.z))
   p.push(v)
   stock.push(coat.getZ(i))
  }
  for(const range of Array.isArray(o.material)?groups:[drawRange]){
   const mat=Array.isArray(o.material)?o.material[range.materialIndex]:o.material
   assert.ok(mat.visible&&!mat.emissive?.getHex())
   const from=max(range.start,drawRange.start)
   const end=min((index??position).count,drawRange.start+drawRange.count,range.start+range.count)
   if(from>=end)continue
   calls++
   if(o.name==='lower')lower+=(end-from)/3
   for(let i=from;i<end;i+=3){
    const j=index?index.getX(i):i,k=index?index.getX(i+1):i+1,l=index?index.getX(i+2):i+2
    faces.push(base+j,base+k,base+l)
    layers.push(o.name)
    const id=coat.getZ(j)
    assert.ok(id===coat.getZ(k)&&id===coat.getZ(l),'interpolated finish ID')
    if(id!==3)continue
    const v=[j,k,l].map(t=>(1-uv.getY(t))*LABELS.length)
    const row=Math.floor((v[0]+v[1]+v[2])/3)
    assert.ok(LABELS[row]&&v.every(x=>x>=row-1e-6&&x<=row+1.000001))
    assert.ok(max(...v)>min(...v))
    ink.add(LABELS[row])
   }
  }
 }
 assert.deepEqual(names,new Set(['upper','lower','glass']))
 assert.deepEqual(new Set(layers),names)
 if(fine)for(const label of required)assert.ok(ink.has(label),'missing stencil '+label)
 const {lamps,triangles}=root.userData
 assert.ok(lamps.length>=2)
 for(const {p,d,r} of lamps)assert.ok(p.length===3&&d.length===3&&[...p,...d,r].every(Number.isFinite)&&hypot(...d)>0&&r>0)
 assert.equal(triangles,faces.length/3)
 assert.ok(triangles<=(fine?450000:20000),triangles+' triangles')
 assert.ok(lower>0&&lower<=220000,lower+' lower triangles')
 // arrival-site adds one luminous disc per landing lamp.
 assert.ok(calls+lamps.length<=10,calls+' calls plus '+lamps.length+' lamps')
 const stats={triangles,lower,calls,lamps:lamps.length}
 return {p,faces,layers,stock,stats}
}

function footing({p,faces,stock},fine){
 const feet=[1,3,5,7].map(k=>V(S.feet*cos(k*PI/4),S.feet*sin(k*PI/4),0))
 const soles=feet.map(()=>new Box3()),lip=new Set()
 let top=0,gap=Infinity
 for(let i=0;i<faces.length;i+=3){
  const a=p[faces[i]],b=p[faces[i+1]],c=p[faces[i+2]]
  for(const v of [a,b,c]){
   top=max(top,v.z)
   assert.ok(v.z>=-.00001)
   if(v.z<.00001){
    const k=feet.findIndex(q=>q.distanceTo(v)<1.15)
    assert.ok(k>=0,'unexpected ground contact '+v.toArray())
    soles[k].expandByPoint(v)
   }
   if(abs(v.z-.95)<.002&&abs(hypot(v.x,v.y)-1.15)<.025)
    lip.add(round(Math.atan2(v.y,v.x)*4/PI+8)%8)
  }
  // Bound each entire triangle against the widest section of plume it
  // could touch. This also catches a long rail spanning the axis.
  const z=min(a.z,b.z,c.z)
  if(z>=.95-1e-6)continue
  const x=max(0,min(a.x,b.x,c.x),-max(a.x,b.x,c.x))
  const y=max(0,min(a.y,b.y,c.y),-max(a.y,b.y,c.y))
  gap=min(gap,hypot(x,y)-1.15-(.95-z)*Math.tan(25*PI/180))
 }
 near(top,height)
 assert.equal(lip.size,8,'exit rim')
 assert.ok(Number.isFinite(gap)&&gap>0,'plume clearance '+gap)
 for(const [k,foot] of feet.entries()){
  assert.ok(soles[k].getSize(V()).x>1)
  near(soles[k].getCenter(V()).distanceTo(foot),0,.01)
  if(!fine)continue
  // Exposed chrome between the ankle nut and the first sleeve.
  const start=foot.clone().setZ(.34),axis=foot.clone().multiplyScalar(5.28/S.feet).setZ(4.62).sub(start)
  const ends=new Set(),v=V()
  for(let i=0;i<p.length;i++){
   v.subVectors(p[i],start)
   const t=v.dot(axis)/axis.lengthSq()
   if(t<.04||t>.23)continue
   const r=v.addScaledVector(axis,-t).length()
   if(abs(r-.091)<.001&&stock[i]===7)for(const e of [.049,.223])if(abs(t-e)<1e-5)ends.add(e)
   if(abs(t-.067)<1e-5&&abs(r-.119)<.001)ends.add(.067)
   if(abs(t-.184)<1e-5&&abs(r-.134)<.001)ends.add(.184)
   if(t>.06701&&t<.18399)assert.ok(r<.092||r>.154,'piston obstruction')
  }
  assert.equal(ends.size,4)
  assert.ok(axis.z*(.184-.067)>=.4)
 }
 return gap
}

function capacity({p,stock,faces}){
 const face=new Triangle(),axis=V(),nearest=V()
 const volumes={LH2:0,LOX:0}
 for(const [i,t] of TANKS.entries()){
  const {x,y,z,r,length,fluid}=t,half=length/2-r
  assert.ok(half>=0&&r>0&&Object.hasOwn(volumes,fluid))
  volumes[fluid]+=PI*r*r*(2*half+4*r/3)
  for(const b of TANKS.slice(i+1)){
   const dh=max(0,abs(z-b.z)-half-b.length/2+b.r)
   assert.ok(hypot(x-b.x,y-b.y,dh)>=r+b.r,'intersecting tanks')
  }
  // Match the claimed cylinder and both caps to the actual foil/blanket,
  // in every quadrant, rather than relying solely on the table.
  const ids=fluid==='LH2'?[2,15]:[1,5,6],zones=new Set()
  for(let k=0;k<p.length;k++){
   if(!ids.includes(stock[k]))continue
   const dx=p[k].x-x,dy=p[k].y-y,dz=p[k].z-z
   if(abs(hypot(dx,dy,max(0,abs(dz)-half))-r)>.065)continue
   const quadrant=(dx<0?1:0)+(dy<0?2:0)
   if(abs(dz)<half+.04)zones.add(quadrant)
   if(abs(dz)>half+.75*r)zones.add(quadrant+(dz<0?4:8))
  }
  assert.equal(zones.size,12,'incomplete tank '+i)
  // A chord can go through the lower head even with both ends outside.
  // Enclose the pressure vessel in overlapping spheres along its axis.
  // Exempt only the jacket and the two flanges with their sample valves.
  const steps=Math.ceil(half/.02),limit=r*r+(half/steps)**2
  for(let k=0;k<faces.length;k+=3){
   if(ids.includes(stock[faces[k]]))continue
   const a=p[faces[k]],b=p[faces[k+1]],c=p[faces[k+2]]
   if(min(a.z,b.z,c.z)>z+length/2||max(a.z,b.z,c.z)<z-length/2)continue
   if(min(a.x,b.x,c.x)>x+r||max(a.x,b.x,c.x)<x-r||
      min(a.y,b.y,c.y)>y+r||max(a.y,b.y,c.y)<y-r)continue
   if((min(a.z,b.z,c.z)>z+length/2-.14||max(a.z,b.z,c.z)<z-length/2+.14)
      &&[a,b,c].every(v=>hypot(v.x-x,v.y-y)<.52))continue
   face.set(a,b,c)
   for(let j=0;j<=steps;j++){
    axis.set(x,y,z-half+2*half*j/steps)
    face.closestPointToPoint(axis,nearest)
    if(nearest.distanceToSquared(axis)<limit)assert.fail('cradle inside tank '+i+' at '+nearest.toArray()+' near '+a.toArray())
   }
  }
 }
 assert.ok(volumes.LH2>=66.7&&volumes.LOX>=22.8,JSON.stringify(volumes))
 return volumes
}

// Inside, the baked cabin replaces upper and glass, including the closed
// hatch itself. No triangle that stays on screen can occupy the room or
// the clear apertures. Use circumscribed volumes and test entire faces.
function openings({p,faces,layers,stock}){
 const forward=[1,2,6,7],bore=new Box3(V(0,-4.6*Math.tan(PI/16),S.floor+.00001),
  V(4.6,4.6*Math.tan(PI/16),S.ceiling-.00001))
 const door=new Box3(V(4.3,-.77999,5.42001),V(6,.77999,7.59999))
 const mouth=new Box3(V(5.27001,-.77999,5.42001),V(6,.77999,7.59999))
 const w=5.4*Math.tan(S.half[0]),pane=new Box3(V(4.4,-w,S.sill),V(5.4,w,S.head))
 const rotations=Array.from({length:16},(_,k)=>new Matrix4().makeRotationZ(-k*PI/8))
 const triangle=new Triangle(),shell=[]
 for(let i=0;i<faces.length;i+=3){
  const a=p[faces[i]],b=p[faces[i+1]],c=p[faces[i+2]]
  if(max(a.z,b.z,c.z)<5.3||min(a.z,b.z,c.z)>7.75)continue
  const part=layers[i/3]
  shell.push({a,b,c,part,id:stock[faces[i]],lo:min(a.z,b.z,c.z),hi:max(a.z,b.z,c.z)})
  triangle.set(a,b,c)
  assert.ok(!mouth.intersectsTriangle(triangle),'hatch projects through seal')
  if(part!=='lower')continue
  assert.ok(!door.intersectsTriangle(triangle),'blocked hatch')
  for(const [i,m] of rotations.entries()){
   triangle.set(a,b,c)
   triangle.a.applyMatrix4(m);triangle.b.applyMatrix4(m);triangle.c.applyMatrix4(m)
   assert.ok(!bore.intersectsTriangle(triangle),'lower pierces room')
   if(forward.includes(i/2)&&pane.intersectsTriangle(triangle))
    assert.fail('lower pierces window '+i/2+' near '+a.toArray())
  }
 }
 // From outside, the first surface at the centre and near all four
 // edges must be the glass itself, or a sunshade on the three aft bays.
 const cast=(angle,z,y=0)=>{
  const c=cos(angle),s=sin(angle),ray=new Ray(V(7*c-y*s,7*s+y*c,z),V(-c,-s,0))
  let r=4,first
  const point=V()
  for(const f of shell)if(f.lo<=z&&f.hi>=z&&ray.intersectTriangle(f.a,f.b,f.c,false,point)){
   const u=point.x*c+point.y*s
   if(u>r){r=u;first=f}
  }
  return {r,glass:first?.part==='glass'||first?.id===4}
 }
 for(let i=1;i<8;i++)for(const v of [.02,.2,.5,.8,.98]){
  const z=S.sill+(S.head-S.sill)*v,half=S.half[0]+(S.half[1]-S.half[0])*v
  // Retain room for the rounded corners but probe close to each
  // straight edge where a misplaced pillar or ledge would be visible.
  for(const u of v<.1||v>.9?[-.6,0,.6]:[-.96,-.5,0,.5,.96]){
   const {r,glass}=cast(i*PI/4+u*half,z)
   assert.ok(r>=4.5&&r<=5.45,'window radius '+r)
   assert.equal(glass,!S.shut.includes(i),'bay '+i+' at '+[u,z])
  }
 }
 // The circular port corresponds to the one in the baked cabin door.
 for(const [y,dz] of [[0,0],[.13,0],[-.13,0],[0,.13],[0,-.13]])
  assert.ok(cast(0,6.77+dz,y).glass,'hatch port')
 // Locate the sealing face along both jambs and the two cross members.
 for(const sign of [-1,1])for(const u of [-1,0,1]){
  let side=0,end=0
  for(let k=0;k<=14;k++){
   side=max(side,cast(0,6.51+u*.77,sign*(.78+k*.01)).r)
   end=max(end,cast(0,6.51+sign*(1.09+k*.01),.45*u).r)
  }
  near(side,5.27,.005);near(end,5.27,.005)
 }
}

// Subdivide the longest dimension of either triangle or the translation.
// A separated pair of boxes proves clearance for the entire swept volume,
// not just at sampled poses. Fail closed if the boxes cannot be separated.
function swept(a,b,d,n=0){
 const A=a.box,B=b.box
 const dx=max(0,B.min.x-A.max.x,A.min.x-B.max.x-d.x)
 const dy=max(0,B.min.y+d.y-A.max.y,A.min.y-B.max.y)
 const dz=max(0,B.min.z-A.max.z,A.min.z-B.max.z)
 // The bridge also has zero travel transverse to its own track. That
 // axis separates the corner jets from the bellows throughout the pull.
 const cross=max(0,(A.min.x-B.max.x)*-d.y+(A.min.y-B.max.y)*d.x,
  (B.min.x-A.max.x)*-d.y+(B.min.y-A.max.y)*d.x)/(d.length()||1)
 const gap=Math.sqrt(max(dx*dx+dy*dy,cross*cross)+dz*dz)
 if(gap>.150001)return gap
 if(n>=48)assert.fail('bridge clearance near '+A.getCenter(V()).toArray()+' / '+B.getCenter(V()).toArray())
 if(d.lengthSq()>=max(a.size,b.size)){
  const h=d.clone().multiplyScalar(.5)
  return min(swept(a,b,h,n+1),swept(a,bounds(...b.points.map(v=>v.clone().add(h))),h,n+1))
 }
 const split=a.size>b.size?a:b,[u,v,w]=split.points,m=u.clone().lerp(v,.5)
 const test=q=>split===a?swept(q,b,d,n+1):swept(a,q,d,n+1)
 return min(test(bounds(u,m,w)),test(bounds(m,v,w)))
}
function bounds(a,b,c){
 const x=a.distanceToSquared(b),y=b.distanceToSquared(c),z=c.distanceToSquared(a)
 const size=max(x,y,z),points=size===x?[a,b,c]:size===y?[b,c,a]:[c,a,b]
 return {box:new Box3().setFromPoints(points),points,size}
}
function bridge(high,low){
 // Only the terminal sign needs a canvas. The actual external meshes of
 // the cab, bellows, three sleeves, columns and wheels come from the game.
 const previous=globalThis.document
 class Embedded extends EventTarget{
  set src(url){assert.match(url,/^data:image\//);this.dispatchEvent(new Event('load'))}
 }
 globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})}),
  createElementNS:()=>new Embedded()}
 let site
 try{site=arrivalSite(kit)}
 finally{if(previous===undefined)delete globalThis.document
  else globalThis.document=previous}
 near(drawBack,9)
 // The waiting card must cover both cuts and all lamp buffers, even
 // when the first passenger camera sees only the lower deck.
 const p={...berth,height:0,push:0}
 site.update(berth,{arrival:{p,t:0,inside:'cabin',prepare:true}},{density:1})
 const cuts=site.craft.children.filter(o=>o.name==='shuttle')
 assert.equal(cuts.length,2)
 for(const [i,group] of cuts.entries()){
  assert.ok(group.visible)
  assert.equal(group.children.length,3+group.userData.lamps.length)
  for(const part of group.children){
   assert.ok(part.visible&&!part.frustumCulled)
   assert.equal(part.castShadow,i===1&&part.name!=='lamp')
   assert.equal(part.geometry.drawRange.count>0,i===1&&part.name==='lower')
  }
 }

 const names=['cab','carriage','sleeve-b','sleeve-c']
 const poses=[1,.5,0].map(bridge=>{
  site.update(berth,{arrival:{p:{...berth,height:0,push:0},t:120,bridge}},{density:1})
  const inv=site.craft.matrixWorld.clone().invert()
  return names.map(name=>inv.clone().multiply(site.root.getObjectByName(name).matrixWorld))
 })
 // The cabin suppresses the upper shell and glass, not their shadows.
 // Confirm the normal draw ranges are restored at the bridge.
 for(const density of [0,1])for(const inside of ['cabin','bridge']){
  site.update(berth,{arrival:{p:{...berth,height:0,push:0},t:120,bridge:1,inside}},{density})
  // A solid elbow across the hatch must not hide it from the hall.
  for(const name of ['tube-first','tube-bend'])
   assert.equal(site.root.getObjectByName(name).visible,inside!=='bridge')
  const visible=site.craft.children.filter(o=>o.name==='shuttle'&&o.visible)
  assert.equal(visible.length,1)
  for(const o of visible[0].children){
   assert.ok(o.frustumCulled)
   assert.equal(o.castShadow,o.name!=='lamp')
   if(o.name==='lamp'){assert.equal(o.visible,inside!=='cabin');continue}
   const hidden=inside==='cabin'&&o.name!=='lower',range=o.geometry.drawRange
   assert.equal(range.count===0,hidden)
   o.onBeforeShadow()
   assert.ok(range.count>0)
   o.onAfterShadow()
   assert.equal(range.count===0,hidden)
  }
 }
 // Each omitted triangle must lie underneath the floor or outside
 // the actual eye frustum. Check both cuts and all five openings.
 const camera=new PerspectiveCamera(92,1.08,.055,300),clip=new Matrix4()
 for(const density of [0,1]){
  site.update(berth,{arrival:{p,t:80,bridge:0,inside:'cabin'}},{density})
  const group=cuts[density],o=group.getObjectByName('lower')
  const {index,attributes:{position},drawRange}=o.geometry,v=V()
  for(const sector of [0,1,2,6,7]){
   const angle=sector*PI/4,x=cos(angle),y=sin(angle)
   camera.up.set(0,0,1)
   camera.position.copy(V(x*3.36,y*3.36,6.59).applyMatrix4(o.matrixWorld))
   camera.lookAt(V(x*6.3,y*6.3,6.13).applyMatrix4(o.matrixWorld))
   camera.updateMatrixWorld()
   const frustum=new Frustum().setFromProjectionMatrix(clip.multiplyMatrices(
    camera.projectionMatrix,camera.matrixWorldInverse).multiply(o.matrixWorld))
   o.onBeforeRender(null,null,camera)
   const {start,count}=drawRange
   assert.ok(count>0&&count<index.count)
   let mask=0,under=true
   for(let i=0;i<index.count;i+=3){
    if(i>=start&&i<start+count)continue
    under=true;mask=63
    for(let j=i;j<i+3;j++){
     v.fromBufferAttribute(position,index.getX(j))
     if(v.z>5.34||Math.hypot(v.x,v.y)>4.59)under=false
     for(let k=0;k<6;k++)if(frustum.planes[k].distanceToPoint(v)>=0)mask&=~(1<<k)
    }
    assert.ok(under||mask,'omitted exposed triangle at window '+sector)
   }
   o.onAfterRender()
   assert.equal(drawRange.start,0)
   assert.equal(drawRange.count,Infinity)
   o.onBeforeShadow()
   assert.equal(drawRange.count,Infinity)
   o.onAfterShadow()
  }
 }
 // Bound the ship on the side of the hatch. The nearest x coordinate
 // of every moving surface is checked against the cut below.
 const ship=[]
 let front=0,gap=.2
 for(const {p,faces} of [high,low])for(let i=0;i<faces.length;i+=3){
  const a=p[faces[i]],b=p[faces[i+1]],c=p[faces[i+2]]
  if(max(a.x,b.x,c.x)<5)continue
  const f=bounds(a,b,c)
  ship.push(f)
  front=max(front,f.box.max.x)
 }
 for(const [i,name] of names.entries()){
  const [start,mid,end]=poses.map(group=>group[i])
  const d=V().setFromMatrixPosition(end).sub(V().setFromMatrixPosition(start))
  near(d.length(),[9,9,4.5,0][i])
  assert.ok(d.x>=0&&d.y<=0&&d.z===0)
  for(let j=0;j<16;j++){
   near(mid.elements[j],(start.elements[j]+end.elements[j])/2,1e-8)
   if(j<12)near(start.elements[j],end.elements[j],1e-8)
  }
  for(const level of ['high','low']){
   const o=site.root.getObjectByName(name).getObjectByName(level)
   const {index,attributes:{position}}=o.geometry,m=start.clone().multiply(o.matrix)
   const v=j=>V().fromBufferAttribute(position,index?index.getX(j):j).applyMatrix4(m)
   const count=(index??position).count
   assert.ok(count>0)
   for(let j=0;j<count;j+=3){
    const f=bounds(v(j),v(j+1),v(j+2)),B=f.box
    assert.ok(B.min.x>=5.2)
    if(B.min.x>front+.2)continue
    for(const a of ship){
     const A=a.box
     if(A.max.x<B.min.x-.2||A.max.z<B.min.z-.2||A.min.z>B.max.z+.2||A.min.y>B.max.y+.2)continue
     gap=min(gap,swept(a,f,d))
    }
   }
  }
 }
 return gap
}

// L27's contour measurement, every centimetre in height and every degree
// around the ship. Retain only the convex hull of each horizontal section.
// This gives exactly the same extrema without re-slicing for each bearing.
function hull(points){
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 const chain=()=>{
  const side=[]
  for(const q of points){
   while(side.length>1&&turn(side.at(-2),side.at(-1),q)<=0)side.pop()
   side.push(q)
  }
  side.pop()
  return side
 }
 if(points.length<3)return points
 const low=chain()
 points.reverse()
 return low.concat(chain())
}
function sections({p,faces}){
 const rows=Array.from({length:Math.ceil(100*height)+2},()=>[])
 function add(k,x,y){
  rows[k].push([x,y])
  if(rows[k].length===1024)rows[k]=hull(rows[k])
 }
 const touched=new Uint8Array(p.length)
 const edge=(i,j)=>{
  const a=p[i],b=p[j],u=100*a.z,v=100*b.z
  if(!touched[i]){add(round(u),a.x,a.y);touched[i]=1}
  for(let k=Math.floor(min(u,v))+1;k<max(u,v);k++){
   const t=(k-u)/(v-u)
   add(k,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)
  }
 }
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2]
  edge(a,b);edge(b,c);edge(c,a)
 }
 return rows.map(hull)
}
function outline(high,low){
 const A=sections(high),B=sections(low),failures=new Map()
 let worst=0
 function bound(a,b,angle,level){
  for(let i=0;i<a.length;i++)if(a[i]>b[i]){
   let d=Infinity
   for(let j=max(0,i-5);j<=min(i+5,b.length-1);j++)
    d=min(d,hypot(.01*(i-j),max(0,a[i]-b[j])))
   worst=max(worst,d)
   if(d<=.050001)continue
   // Keep one witness per decimetre rather than printing the same
   // error at a dozen successive bearings.
   const key=level+Math.floor(i/10)
   if((failures.get(key)?.[3]??0)>=d)continue
   const point=(level==='fine'?A:B)[i].find(p=>p[0]*cos(angle*PI/180)+p[1]*sin(angle*PI/180)===a[i])
   failures.set(key,[level,angle,i/100,+d.toFixed(4),...point.map(x=>+x.toFixed(3))])
  }
 }
 for(let angle=0;angle<360;angle++){
  const x=cos(angle*PI/180),y=sin(angle*PI/180)
  const profile=rows=>rows.map(row=>{
   let r=-Infinity
   for(const p of row)r=max(r,x*p[0]+y*p[1])
   return r
  })
  const a=profile(A),b=profile(B)
  bound(a,b,angle,'fine')
  bound(b,a,angle,'far')
 }
 const list=[...failures.values()].sort((a,b)=>b[3]-a[3])
 assert.equal(list.length,0,'[level, azimuth, z, excess, x, y] '+JSON.stringify(list.slice(0,20)))
 return worst
}

const high=surface(true),low=surface(false)
const jetGap=min(footing(high,true),footing(low,false))
const volumes=capacity(high)
assert.deepEqual(capacity(low),volumes)
openings(high)
openings(low)
const bridgeGapAtLeast=bridge(high,low)
const delta=outline(high,low)
console.log('PASS S04',JSON.stringify({near:high.stats,far:low.stats,volumes,jetGap,bridgeGapAtLeast,delta}))
