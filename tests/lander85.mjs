import assert from 'node:assert/strict'
import * as T from 'three'
import {plan,futureGround} from '../src/future-plan.mjs'
import {flight,portCycle} from '../src/future-flight.mjs'
import {triangleTree,NODE} from '../src/ray-bvh.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {cargoLander,unloading,cargoPose,ENGINES,FEET,LIGHTS,HEIGHT,TANKS,LABELS} from '../src/cargo-lander.mjs'

const {abs,min,max,cos,sin,hypot,PI}=Math
const near=(a,b,tol=.001)=>assert.ok(abs(a-b)<tol,`${a} vs ${b}`)
const kit={terrain:new T.MeshStandardMaterial(),metal:new T.MeshStandardMaterial(),ground:futureGround,
 mesh(fn,fine=true){return new T.Mesh(fine?withDetail(()=>pack(fn)):pack(fn),this.metal)}}

// Merge only submitted triangles, in ship coordinates. Count separate
// material groups and instance multiplicity just as WebGLRenderer does.
function surface(root){
 root.updateMatrixWorld(true)
 const p=[],indices=[],v=new T.Vector3(),matrix=new T.Matrix4()
 let calls=0
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const {attributes:{position},index,groups,drawRange}=o.geometry
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh){
    o.getMatrixAt(i,matrix)
    matrix.premultiply(o.matrixWorld)
   }else matrix.copy(o.matrixWorld)
   const base=p.length/3
   for(let k=0;k<position.count;k++){
    v.fromBufferAttribute(position,k).applyMatrix4(matrix)
    p.push(v.x,v.y,v.z)
   }
   const list=Array.isArray(o.material)?groups:[drawRange]
   for(const group of list){
    const mat=Array.isArray(o.material)?o.material[group.materialIndex]:o.material
    if(!mat.visible)continue
    const start=max(group.start,drawRange.start)
    const end=min(group.start+group.count,drawRange.start+drawRange.count,(index??position).count)
    if(start<end&&!i)calls++
    for(let j=start;j<end;j++)indices.push(base+(index?index.getX(j):j))
   }
  }
 })
 assert.ok(p.length&&p.every(Number.isFinite))
 return {p,indices,calls,triangles:indices.length/3}
}

// Sample both sides of the actual projected contour at 1 cm pitch.
// Interpolate triangle edges through the height slices, so a long strut
// cannot disappear between vertices. Allow displacement in Z as well as
// in projection, including at the lip of the deck and the tops of feet.
function contour({p,indices},angle){
 const profile=new Float64Array(1501).fill(-Infinity),c=cos(angle),s=sin(angle)
 const x=new Float64Array(p.length/3)
 for(let j=0;j<x.length;j++)x[j]=c*p[3*j]+s*p[3*j+1]
 function edge(i,j){
  const a=100*p[3*i+2],b=100*p[3*j+2]
  const u=x[i],v=x[j]
  const k=Math.round(a)
  profile[k]=max(profile[k],u)
  for(let r=Math.ceil(min(a,b));r<max(a,b);r++){
   profile[r]=max(profile[r],u+(v-u)*(r-a)/(b-a))
  }
 }
 for(let j=0;j<indices.length;j+=3){
  const a=indices[j],b=indices[j+1],c=indices[j+2]
  edge(a,b);edge(b,c);edge(c,a)
 }
 return profile
}
function distance(a,b){
 let worst=0,z=0
 for(let i=0;i<a.length;i++)if(a[i]>b[i]){
  let best=Infinity
  for(let j=max(0,i-5);j<=min(b.length-1,i+5);j++){
   best=min(best,hypot((i-j)/100,max(0,a[i]-b[j])))
  }
  if(best>worst){worst=best;z=i/100}
 }
 return {worst,z}
}
function outline(high,low,step=1){
 const failures=[]
 let worst=0
 for(let i=0;i<360;i+=step){
  const angle=i*PI/180,a=contour(high,angle),b=contour(low,angle)
  for(const q of [distance(a,b),distance(b,a)]){
   worst=max(worst,q.worst)
   if(q.worst>.050001)failures.push([i,q.z,Number(q.worst.toFixed(4))])
  }
 }
 failures.sort((a,b)=>b[2]-a[2])
 assert.equal(failures.length,0,`LOD [azimuth, z, m] ${JSON.stringify(failures.slice(0,16))}`)
 return worst
}

// A triangle's projected bounding rectangle must miss the full section
// at its lowest point, even when the three vertices alone miss the cone.
function clearance({p,indices},engines){
 assert.equal(engines.length,3)
 let gap=Infinity
 for(const [x,y,z,r=.73] of engines){
  assert.ok(z>=1&&r>0)
  let lip=0
  for(let i=0;i<indices.length;i+=3){
   const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
   const h=min(p[a+2],p[b+2],p[c+2])
   if(abs(p[a+2]-z)<.01&&abs(hypot(p[a]-x,p[a+1]-y)-r)<.03)lip++
   if(h>=z-.0001)continue
   const dx=max(0,min(p[a],p[b],p[c])-x,x-max(p[a],p[b],p[c]))
   const dy=max(0,min(p[a+1],p[b+1],p[c+1])-y,y-max(p[a+1],p[b+1],p[c+1]))
   gap=min(gap,hypot(dx,dy)-r-(z-h)*Math.tan(25*PI/180))
  }
  assert.ok(lip>=6,`no exit rim at ${[x,y,z]}`)
 }
 assert.ok(Number.isFinite(gap)&&gap>0,`jet clearance ${gap} m`)
 return gap
}
function contacts({p},feet,height){
 assert.ok(feet.length>=4)
 const soles=feet.map(()=>new T.Box3())
 let top=0
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2]
  assert.ok(z>=-.0001)
  top=max(top,z)
  if(abs(z)>.0001)continue
  const index=feet.findIndex(([a,b])=>hypot(x-a,y-b)<1.5)
  assert.ok(index>=0,`unexpected ground contact ${[x,y]}`)
  soles[index].expandByPoint(new T.Vector3(x,y,z))
 }
 near(top,height)
 assert.ok(top>=12&&top<=15)
 const radius=hypot(feet[0][0],feet[0][1])
 assert.ok(2*radius>=13&&2*radius<=17)
 for(const [i,[x,y]] of feet.entries()){
  near(hypot(x,y),radius)
  // Measure the exposed piston on the actual diagonal centre line.
  // The collar faces bound a free path before the stop reaches the seal.
  const foot=new T.Vector3(x,y,.34)
  const axis=new T.Vector3(4.055*x/radius,4.055*y/radius,6.105).sub(foot)
  const v=new T.Vector3(),stroke=axis.length()*(.154-.069)
  assert.ok(stroke*axis.clone().normalize().z>=.4)
  const ends=new Set()
  for(let i=0;i<p.length;i+=3){
   v.fromArray(p,i).sub(foot)
   const t=v.dot(axis)/axis.lengthSq()
   if(t<.04||t>.22)continue
   const r=v.addScaledVector(axis,-t).length()
   if(abs(t-.045)<.00001&&abs(r-.084)<.001)ends.add('lower')
   if(abs(t-.21)<.00001&&abs(r-.084)<.001)ends.add('upper')
   if(t>.06901&&t<.15399)assert.ok(r>.154||r<.085,'piston obstruction')
  }
  assert.equal(ends.size,2)
  const centre=soles[i].getCenter(new T.Vector3())
  near(centre.x,x,.05);near(centre.y,y,.05)
  assert.ok(soles[i].getSize(new T.Vector3()).length()>.2)
 }
}
// Signed lever arms for all edges of the contact polygon. Conservatively
// omit both the propellant and any other container still on deck.
function stability(feet){
 const points=feet.slice().sort(([x,y],[u,v])=>Math.atan2(y,x)-Math.atan2(v,u))
 const edges=points.map(([x,y],i)=>{
  const [u,v]=points[(i+1)%points.length],l=hypot(u-x,v-y)
  const nx=(v-y)/l,ny=(x-u)/l,d=x*nx+y*ny
  assert.ok(d>0)
  return {nx,ny,d}
 })
 return (x,y)=>min(...edges.map(({nx,ny,d})=>42000*d/(20000*max(0,nx*x+ny*y-d))))
}

// Broad phase with the renderer's hierarchy. In a leaf, test the swept
// box against each real triangle, including diagonal braces and rails.
function obstacle({p,indices}){
 const {nodes,order}=triangleTree(p,indices)
 const u=new Uint32Array(nodes.buffer),bounds=new T.Box3(),face=new T.Triangle()
 function hit(box,node=0){
  for(let side=0;side<2;side++){
   const k=NODE*node
   bounds.min.fromArray(nodes,k+8*side)
   bounds.max.fromArray(nodes,k+8*side+4)
   if(!box.intersectsBox(bounds))continue
   const start=u[k+3+4*side],n=u[k+11+4*side]
   if(!n&&hit(box,start))return true
   for(let i=start;i<start+n;i++){
    const j=3*order[i]
    face.a.fromArray(p,3*indices[j])
    face.b.fromArray(p,3*indices[j+1])
    face.c.fromArray(p,3*indices[j+2])
    if(box.intersectsTriangle(face))return true
   }
  }
  return false
 }
 return hit
}
function tanks({p}){
 const capacity={LOX:0,CH4:0}
 for(const [i,t] of TANKS.entries()){
  const {x,y,z,r,length,fluid}=t
  assert.ok(r>0&&length>=2*r&&Object.hasOwn(capacity,fluid))
  const half=length/2-r
  capacity[fluid]+=PI*r*r*(2*half+4*r/3)
  // Confirm the vessel is built at the claimed radius and length,
  // including both end caps and all four sectors of the barrel.
  const zones=new Set()
  for(let j=0;j<p.length;j+=3){
   const dx=p[j]-x,dy=p[j+1]-y,dz=p[j+2]-z
   if(abs(hypot(dx,dy,max(0,abs(dz)-half))-r)>.065)continue
   if(abs(dz)>half+.8*r)zones.add(dz>0?'top':'bottom')
   if(abs(dz)<=half+.05)zones.add((dx>=0?1:0)+(dy>=0?2:0))
  }
  assert.equal(zones.size,6,`tank ${i} surface`)
  for(const other of TANKS.slice(i+1)){
   const gap=max(0,abs(z-other.z)-half-other.length/2+other.r)
   assert.ok(hypot(x-other.x,y-other.y,gap)>=r+other.r,'intersecting tanks')
  }
 }
 assert.ok(capacity.LOX>=40000*3.5/4.5/1140/.88)
 assert.ok(capacity.CH4>=40000/4.5/422/.88)
 return capacity
}

const pad=plan.pads[plan.lander.pad],origin={...plan.lander,x:0,y:0,z:0}
near(plan.lander.x-pad.x,32)
near(plan.lander.y-pad.y,0)
assert.equal(plan.lander.cargo,40000)
assert.ok(LIGHTS.length>=2&&LIGHTS.every(q=>q.length===3&&q.every(Number.isFinite)))
// Only operational stencils, serial numbers and the fleet code belong
// on the texture sheet. This excludes arbitrary organisation names.
const required=['L27','LIFT','LOX','CH4','CAUTION','KEEP CLEAR','01','02']
assert.deepEqual(new Set(LABELS),new Set(required))
// Cast in the submitted mesh's own frame, without nearby assemblies
// obscuring the interface being inspected.
function probe(o){
 const local=new T.Mesh(o.geometry,o.material)
 return (from,towards)=>{
  const ray=new T.Raycaster(new T.Vector3(...from),new T.Vector3(...towards).normalize())
  const hits=ray.intersectObject(local,false)
  assert.ok(hits.length,`no surface on ${o.name} from ${from}`)
  return hits
 }
}
function flushPaint(o,area){
 const centre=area.getCenter(new T.Vector3())
 const shoot=probe(o)
 // Same continuous skin behind the stencil and above and below it.
 // This also rejects a separate raised plate almost as wide as a bay.
 for(const offset of [0,area.max.z-centre.z+.135,area.min.z-centre.z-.135]){
  const hits=shoot([centre.x,centre.y+.08,centre.z+offset],[0,-1,0])
  const {coat,color}=o.geometry.attributes
  const skin=hits.find(h=>coat.getZ(h.face.a)!==3)
  assert.ok(skin&&color.getX(skin.face.a)>.45,'missing light paint under fleet code')
  near(skin.point.y,centre.y,.005)
  near(skin.point.y,3.95,.02)
 }
}
function stencils(root){
 const seen=new Set()
 const copies=Object.fromEntries(required.map(k=>[k,0]))
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const {index,attributes:{coat,uv,position}}=o.geometry
  const fleet=new T.Box3()
  // Each ink triangle must lie inside one atlas row. Choose the row
  // from the centroid, since the vertices can be on the row boundary.
  for(let i=0;i<index.count;i+=3){
   // IDs, unlike the heat colours, must not interpolate through the
   // stencil's alpha discard or unrelated materials on the same face.
   const id0=coat.getZ(index.getX(i))
   assert.ok(id0===coat.getZ(index.getX(i+1))&&id0===coat.getZ(index.getX(i+2)),
    'mixed finish IDs in '+o.name)
   if(id0!==3)continue
   const row=[0,1,2].map(k=>(1-uv.getY(index.getX(i+k)))*LABELS.length)
   const id=Math.floor((row[0]+row[1]+row[2])/3)
   assert.ok(LABELS[id]&&row.every(v=>v>=id&&v<=id+1))
   assert.ok(max(...row)>min(...row))
   seen.add(LABELS[id])
   // One complete stencil covers one atlas row irrespective of
   // triangulation. Counting UV area also catches coincident copies.
   const keys=[0,1,2].map(k=>index.getX(i+k))
   const [a,b,c]=keys.map(k=>uv.getX(k))
   copies[LABELS[id]]+=abs((b-a)*(row[2]-row[0])-(c-a)*(row[1]-row[0]))/2
   if(LABELS[id]==='01'||LABELS[id]==='02')assert.equal(o.name,'cargo-'+(Number(LABELS[id])-1))
   if(LABELS[id]==='L27')for(const k of keys)fleet.expandByPoint(new T.Vector3().fromBufferAttribute(position,k))
  }
  if(!fleet.isEmpty())flushPaint(o,fleet)
 })
 assert.deepEqual(seen,new Set(required))
 near(copies.L27,1)
 for(const id of ['01','02']){
  near(copies[id],Math.round(copies[id]))
  assert.ok(copies[id]>=.99&&copies[id]<=3.001,`serial ${id} repeated ${copies[id]} times`)
 }
}

function pods({group,hull},fine){
 const shoe=probe(group.getObjectByName('spreader'))
 const deck=probe(hull)
 const coverage=new Float64Array(32)
 const h=[.31,1.03,1.87,2.61,3.43]
 for(let id=0;id<2;id++){
  const pod=group.getObjectByName('cargo-'+id),cast=probe(pod)
  for(const s of [-1,1])for(const t of [-1,1]){
   // Actual bottom faces, not just the extremal corners of an AABB.
   near(cast([s*1.27,t*2.05,-.1],[0,0,1])[0].point.z,0,.002)
   near(deck([(id?1.61:-1.61)+s*1.27,t*2.05,7.704],[0,0,-1])[0].point.z,7.7)
   if(fine)near(cast([s*.55+.119,t*.72,3.7],[0,0,-1])[0].point.z,3.562,.003)
   for(const d of [-.035,.035]){
    const x=s*.55+d,y=t*.72
    near(shoe([x,y,-.1],[0,0,1])[0].point.z,0,.003)
    near(cast([x,y,3.7],[0,0,-1])[0].point.z,3.6,.003)
   }
  }
  if(!fine)continue
  // Resolve each quilt triangle to a physical face and course by
  // position. Neither a reused tile nor a skipped course may pass.
  const {index,attributes:{position,uv,coat,color,normal}}=pod.geometry
  const courses=[0,0,0,0]
  let cover=0,retainer=0
  const panels=new Map()
  const corner=new T.Vector3()
  // Measure the return and the crown on the submitted surface. At
  // every column the two ends of the folded lip share a UV, while the
  // long span between the tapes has just 5–10 mm of free rise.
  for(let j=0;j<position.count;j++){
   // The nearly horizontal cloth is distinct from the two small tabs.
   // At grazing incidence even a slight ripple can black out a patch.
   if(position.getZ(j)>3.5){
    assert.notEqual(coat.getZ(j),1,'side blanket on lid')
    if(coat.getZ(j)===13){
     assert.ok(normal.getZ(j)>.99998,'lid slope outside the socket depressions')
     cover++
    }
    // Locate the painted ring relative to the four centres of curvature.
    const r=hypot(max(0,abs(position.getX(j))-.93),max(0,abs(position.getY(j))-1.83))
    if(r>.145&&r<.355&&coat.getZ(j)===0&&abs(coat.getX(j)-.43)<.001){
     assert.ok(normal.getZ(j)>.89,'rough retainer normal')
     retainer++
    }
   }
   if(coat.getZ(j)!==5)continue
   assert.ok(color.getX(j)>=.70&&color.getX(j)<=.78,'white course reflectance')
   const {x,y}=corner.fromBufferAttribute(position,j)
   const r=hypot(max(0,abs(x)-.93),max(0,abs(y)-1.83))
   const row=uv.getY(j)*8
   const k=uv.getX(j)
   if(!panels.has(k))panels.set(k,Array.from({length:8},()=>({lap:[],rise:0})))
   const panel=panels.get(k)[Math.floor(row)]
   if(!panel)continue
   const v=row%1
   if(v===0)panel.lap.push(r)
   if(v>.2&&v<.8)panel.rise=max(panel.rise,r)
  }
  assert.ok(cover>=15*27&&retainer>=6*2*(45+29),'missing top sheet or painted rim')
  for(const column of panels.values())for(const panel of column.slice(4*id,4*id+4)){
   assert.ok(panel.lap.length>=2,'missing folded return')
   const base=min(...panel.lap),lap=max(...panel.lap)-base,rise=panel.rise-base
   assert.ok(lap>=.01&&lap<=.02,`lap ${lap}`)
   assert.ok(rise>=.005&&rise<=.01,`blanket rise ${rise}`)
  }
  for(let i=0;i<index.count;i+=3){
   if(coat.getZ(index.getX(i))!==5)continue
   const keys=[0,1,2].map(j=>index.getX(i+j))
   const u=keys.map(k=>uv.getX(k)*4),v=keys.map(k=>uv.getY(k)*8)
   const col=Math.floor((u[0]+u[1]+u[2])/3),row=Math.floor((v[0]+v[1]+v[2])/3)
   assert.ok(col>=0&&col<4&&row>=4*id&&row<4*id+4)
   for(let j=0;j<3;j++){
    const {x,y,z}=corner.fromBufferAttribute(position,keys[j])
    assert.ok(u[j]>=col&&u[j]<=col+1&&v[j]>=row&&v[j]<=row+1)
    assert.ok(z>=h[row%4]-.055&&z<=h[row%4+1]+.055)
    assert.ok([x,y,-x,-y][col]>(col%2?2:1.11))
    // Radius of the blanket, including its crown and corner rolls.
    const r=hypot(max(0,abs(x)-.93),max(0,abs(y)-1.83))
    assert.ok(r>=.3&&r<=.5,`blanket radius ${r}`)
    courses[row%4]=max(courses[row%4],color.getX(keys[j]))
   }
   coverage[4*row+col]+=abs((u[1]-u[0])*(v[2]-v[0])-(u[2]-u[0])*(v[1]-v[0]))/2
  }
  for(let k=1;k<4;k++){
   const step=abs(courses[k]-courses[k-1])/max(courses[k],courses[k-1])
   assert.ok(step>=.03&&step<=.04,`cloth course ${k}, reflectance change ${step}`)
  }
 }
 if(fine)for(const area of coverage)near(area,1,.02)
}

function hardware({group,hull}){
 const {coat,uv,position}=hull.geometry.attributes
 const bays=new Set(),thrusters=new Set()
 const jackets=new Map(TANKS.filter(t=>t.fluid==='LOX').map(t=>[t,new Set()]))
 let treadVertices=0
 for(let j=0;j<coat.count;j++){
  const x=position.getX(j),y=position.getY(j),z=position.getZ(j)
  const finish=coat.getZ(j)
  if(finish===6){
   // The closure map is in metres. A repeated or stretched jacket
   // would put seam darts on the barrel or turn a collar into a stripe.
   const tank=[...jackets.keys()].find(t=>hypot(x-t.x,y-t.y)<t.r+.06)
   assert.ok(tank,'white jacket outside oxygen tank')
   const s=uv.getX(j),h=uv.getY(j)
   assert.ok(abs(s)<=3.3 && abs(h)<=2.16,'jacket exceeds one cut')
   const r=tank.r,half=tank.length/2-r
   const cap=max(0,abs(h)-half)/r
   near(abs(z-tank.z),min(half,abs(h))+r*sin(cap),.04)
   if(abs(h)>1.97)jackets.get(tank).add(h<0?'bottom':'top')
   if(abs(h)<half && abs(s)<.005)jackets.get(tank).add('lap')
   if(abs(h)<half && abs(s)>PI*r-.01)jackets.get(tank).add(s<0?'left':'right')
  }
  if(finish===11){
   assert.ok(uv.getX(j)>=0&&uv.getX(j)<=1&&uv.getY(j)>0&&uv.getY(j)<1)
   if(abs(uv.getX(j)-.5)<.04)bays.add(Math.round(Math.atan2(y,x)*4/PI+8)%8)
  }
  if(finish===12&&z>7.68)treadVertices++
  if(finish===2&&z>7.04&&z<7.31&&hypot(x,y)>4.41&&abs(abs(x)-abs(y))<.46)
   thrusters.add(Math.sign(x)+2*Math.sign(y))
 }
 assert.equal(bays.size,8)
 for(const zones of jackets.values())assert.equal(zones.size,5,'incomplete jacket')
 assert.equal(thrusters.size,4)
 assert.ok(treadVertices>=32,'missing tread panels')
 // On the outer web a through-hole must clear the entire flange
 // thickness. Inner sleeves may still be visible through each window.
 const boom=group.getObjectByName('boom-0')
 const web=new T.Mesh(boom.geometry,boom.material)
 for(const s of [-1,1]){
  for(let j=0;j<4;j++){
   const y=.402+(j+.5)*(2.404-.402)/4
   const side=z=>new T.Raycaster(new T.Vector3(s*.8,y,z),new T.Vector3(-s,0,0),0,.4).intersectObject(web)
   assert.equal(side(13.15).length,0,'solid boom web')
   assert.ok(side(13.39).length>0,'missing upper web')
  }
 }
}

function throats(hull){
 const cast=probe(hull)
 for(const [x,y,z] of ENGINES){
  // From below the rim trace to the face, to each of four injector
  // ports, and to the lands between the two concentric rows of ports.
  const depth=(dx,dy)=>cast([x+dx,y+dy,z-.02],[0,0,1])[0].point.z-z
  const plate=depth(0,0)
  near(plate,.946,.025)
  for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
   near(depth(u*.118,v*.118),plate,.004)
   const relief=depth(u*.08,v*.08)-plate
   assert.ok(relief>.008&&relief<.04,`injector port depth ${relief}`)
  }
 }
}

function load(fine){
 const group=new T.Group(),hull=cargoLander(origin,kit,fine)
 group.add(hull)
 const move=unloading(group,origin,origin,kit)
 move(80,fine)
 group.traverseVisible(o=>{
  if(!o.isMesh)return
  assert.ok(o.castShadow&&o.receiveShadow)
  assert.equal(o.material.emissive.getHex(),0)
 })
 const mesh=surface(group)
 const inbound=surface(cargoLander(origin,kit,fine,true))
 let gap=Infinity
 for(const model of [mesh,inbound]){
  assert.ok(model.calls<=(fine?14:12),model.calls)
  assert.ok(model.triangles<=(fine?600000:25000),model.triangles)
  contacts(model,FEET,HEIGHT)
  gap=min(gap,clearance(model,ENGINES))
 }
 return {group,move,hull,mesh,inbound,gap}
}

// Test both the kinematic commands and the geometry after transforming
// it through all parent frames. Use the union of consecutive bounds
// against the static ship. A 0.1 mm inset permits face contact.
function cycle({group,move,hull},fine){
 const hit=obstacle(surface(hull)),margin=stability(FEET)
 const rig=group.getObjectByName('unloading')
 const meshes=[]
 rig.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 assert.equal(meshes.filter(o=>o.name.startsWith('boom-')).length,5)
 const parts=meshes.map(o=>{
  o.geometry.computeBoundingBox()
  return {o,now:new T.Box3(),last:new T.Box3()}
 })
 const find=name=>parts.find(({o})=>o.name===name).now
 const boxes=[find('cargo-0'),find('cargo-1')],spreader=find('spreader')
 const start=cargoPose(81),end=cargoPose(150)
 near(start.angle,end.angle)
 near(start.radius,end.radius)
 near(start.seat,end.seat)
 for(let i=0;i<3;i++)near(start.hook[i],end.hook[i])
 const placed=[false,false],raised=[false,false],previous=[]
 const truck=new T.Box3(new T.Vector3(-1.6,15.5,0),new T.Vector3(1.6,20.5,2.7))
 const swept=new T.Box3(),centre=new T.Vector3(),size=new T.Vector3()
 let worst=Infinity
 for(let frame=80*120;frame<=160*120;frame++){
  const t=frame/120,pose=cargoPose(flight(t).t)
  move(t,fine)
  group.updateMatrixWorld(true)
  const where=`at ${t} s (${fine?'near':'far'})`
  for(const {o,now,last} of parts){
   now.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
   assert.ok(now.min.z>=-.0001,o.name+' below ground '+where)
   swept.copy(now).union(last).expandByScalar(-.0001)
   last.copy(now)
   // The lower cradle piston deliberately slides in the fixed socket.
   // Only the rod within that bore may reach below the socket rim.
   if(o.name==='cradle'){
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++){
     const v=centre.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
     if(v.z<11.8)assert.ok(hypot(v.x,v.y+1.5)<.105,where)
    }
    swept.min.z=max(swept.min.z,11.8001)
   }
   assert.ok(!hit(swept),o.name+' intersects ship '+where)
  }
  assert.ok(!boxes[0].intersectsBox(boxes[1]),where)
  let active=0
  for(const [i,box] of boxes.entries()){
   const [x,y,z]=pose.boxes[i]
   box.getCenter(centre)
   box.getSize(size)
   if(previous[i])assert.ok(centre.distanceTo(previous[i])<.03,'cargo jumped '+where)
   previous[i]=centre.clone()
   near(x,centre.x);near(y,centre.y);near(z,box.min.z)
   near(size.x,2.8,.02);near(size.y,4.6,.02);near(size.z,3.6,.02)
   assert.ok(z>=0&&!truck.intersectsBox(box),where)
   // The spreader and load are moving together, so compare them in
   // the same instant, allowing contact with the four lifting eyes.
   swept.copy(box).expandByScalar(-.0001)
   for(const {o,now} of parts){
    if(!o.name.startsWith('cargo-'))assert.ok(!swept.intersectsBox(now),o.name+' hits cargo '+where)
   }
   if(z===0){
    assert.ok(raised[i]&&y>size.y/2&&y===end.boxes[i][1],where)
    placed[i]=true
   }else if(y!==0||abs(z-7.7)>1e-8){
    assert.ok(!placed[i]&&t>81&&t<150,where)
    raised[i]=true
    active++
    near(spreader.min.z,box.max.z,.01)
    near(pose.hook[0],x);near(pose.hook[1],y);near(pose.hook[2],box.max.z)
    worst=min(worst,margin(x,y))
   }else{
    assert.ok(!raised[i],where)
    near(x,i?1.61:-1.61)
   }
  }
  assert.ok(active<=1,where)
  if(t>=150)assert.ok(placed.every(Boolean),where)
 }
 assert.ok(Number.isFinite(worst)&&worst>=1.5,worst)
 // A jump to the next cycle must restore both boxes and use flight.t.
 move(portCycle+80,fine)
 group.updateMatrixWorld(true)
 for(const [i,box] of start.boxes.entries()){
  const part=parts.find(({o})=>o.name==='cargo-'+i)
  part.o.getWorldPosition(centre)
  near(centre.x,box[0]);near(centre.y,box[1]);near(centre.z,box[2])
 }
 return worst
}

const low=load(false),high=load(true)
stencils(high.group)
pods(low,false)
pods(high,true)
hardware(high)
throats(high.hull)
const capacity=tanks(high.mesh)
const margin=cycle(high,true)
near(cycle(low,false),margin)
// At maximum reach the exposed nesting sections, the four ropes and
// both grounded loads also need to keep their outlines through a swap.
function rigAt(model,fine,t){
 model.move(t,fine)
 return surface(model.group.getObjectByName('unloading'))
}
let delta=outline(high.mesh,low.mesh)
for(const t of [95.75,136.25,150]){
 delta=max(delta,outline(rigAt(high,true,t),rigAt(low,false,t),5))
}
console.log('PASS L27',JSON.stringify({capacity,margin,delta,jetGap:min(high.gap,low.gap),
 near:high.mesh.triangles,far:low.mesh.triangles,calls:high.mesh.calls}))
