// Measure the emitted, non-indexed meshes in the eye frame. No dimensions
// or piece counts are taken from the helmet generator's construction data.
import assert from 'node:assert/strict'
import {Box3,DoubleSide,Matrix4,Mesh,MeshBasicMaterial,Ray,Raycaster,Vector3} from 'three'
import {helmetParts} from '../src/suit-helmet.mjs'
import {suitMeshes} from '../src/suit-material.mjs'
import {suitModel} from '../src/suit-model.mjs'
import {wearSuit} from '../src/suit-wear.mjs'
import {opaque} from '../src/ray-scene.mjs'

const {abs,atan2,cos,hypot,max,min,PI,sin}=Math
const V=(...args)=>new Vector3(...args),axis=V(0,-.094,.007)
const radius=p=>hypot(p.y-axis.y,p.z-axis.z)
const close=(a,b,t=1e-6)=>assert.ok(abs(a-b)<=t,a+' vs '+b)
const between=(v,a,b)=>assert.ok(a<=v&&v<=b,v+' outside '+[a,b])
const cast=(targets,origin,direction,near=0,far=.45)=>
 new Raycaster(origin,direction,near,far).intersectObjects(targets,false)[0]
function points(m){
 const p=m.geometry.attributes.position
 return Array.from({length:p.count},(_,i)=>V().fromBufferAttribute(p,i))
}
// Weld coincident vertices to a micron and count connected components.
// This catches missing heads even when all rivets share one draw.
function islands(m){
 const all=points(m),root=[],seen=new Map()
 const find=i=>root[i]===i?i:root[i]=find(root[i])
 for(let i=0;i<all.length;i++){
  const key=all[i].toArray().map(x=>Math.round(1e6*x)).join()
  root[i]=i-i%3
  if(seen.has(key))root[find(i)]=find(seen.get(key))
  seen.set(key,i)
 }
 const out=new Map()
 for(const i of seen.values()){
  const j=find(i)
  if(!out.has(j))out.set(j,[])
  out.get(j).push(all[i])
 }
 return [...out.values()].map(vertices=>{
  const box=new Box3().setFromPoints(vertices)
  return {vertices,center:box.getCenter(V()),size:box.getSize(V())}
 })
}

// Test triangle edges against the opposite mesh in both directions.
// Use X bins only for the broad phase. Include the trunnion bores.
function separate(moving,others){
 const bins=new Map(),ray=new Ray(),hit=V()
 function edge(t,q){
  for(let j=0;j<3;j++){
   const a=t[j],b=t[(j+1)%3]
   ray.origin.copy(a)
   ray.direction.subVectors(b,a).normalize()
   if(ray.intersectTriangle(...q,false,hit)&&hit.distanceToSquared(a)<=a.distanceToSquared(b))return true
  }
  return false
 }
 for(const mesh of [moving,...others]){
  const p=points(mesh)
  for(let i=0;i<p.length;i+=3){
   const tri=p.slice(i,i+3),box=new Box3().setFromPoints(tri)
   for(let j=Math.floor(box.min.x*100);j<=box.max.x*100;j++){
    if(mesh===moving){
     if(!bins.has(j))bins.set(j,[])
     bins.get(j).push({tri,box})
    }else for(const q of bins.get(j)||[]){
     if(box.intersectsBox(q.box)&&(edge(tri,q.tri)||edge(q.tri,tri)))
      assert.fail(moving.name+' crossed '+mesh.name+' at '+hit.toArray())
    }
   }
  }
 }
}

// Inspect the exposed layers straight through the centre of the brow.
// The outer cut is drafted, so measure its radial thickness, not its slope.
function brow(m){
 const seal=max(...points(m.rubber).filter(p=>abs(p.x)<1e-6&&p.y>0).map(p=>p.z))
 const probe=dz=>cast(Object.values(m),V(0,.21,seal+dz),V(0,-1,0))
 const cut=probe(.001)
 assert.ok(cut?.object===m.shell&&cut.normal.z<0,'exposed cut face')
 const {a,b,c}=cut.face
 const depths=[a,b,c].map(i=>V().fromBufferAttribute(m.shell.geometry.attributes.position,i).distanceTo(axis))
 between(max(...depths)-min(...depths),.0028,.0032)
 for(const dz of [-.0005,-.0015])assert.ok(probe(dz)?.object===m.rubber,'recessed seal')
 let visible=0
 for(let i=1;i<=25&&visible<4;i++){
  const hit=probe(-i*.0002)
  visible=hit?.object===m.shell&&radius(hit.point)+.004<radius(cut.point)?visible+1:0
 }
 assert.ok(visible===4,'at least 0.6 mm of visible pressure liner')
}

function fittings(m,studs){
 brow(m)
 const plates=islands(m.alloy),lenses=islands(m.lamp),stops=islands(m.clasp)
 const seals=islands(m.rubber)
 const heads=studs.map(o=>o.center)
 between(heads.filter(p=>p.y<-.19&&p.z>.015).length,4,6)
 assert.equal(plates.filter(o=>o.center.y<-.28).length,3,'keyed rear flange')
 // The dished mounting now keeps the grip inside the aft envelope.
 assert.ok(heads.some(p=>p.y<-.296&&abs(p.x)<.01&&abs(p.z+.025)<.005),'rear cap')
 const plugs=[]
 for(const s of [-1,1]){
  const side=p=>p.x*s>0
  const ports=plates.filter(({center:p})=>side(p)&&p.y>axis.y&&p.z<-.06&&abs(p.x)>.09)
  assert.equal(ports.length,1)
  const port=ports[0]
  assert.ok(plates.some(({center:p,size})=>side(p)&&p.y<-.12&&p.z<-.02&&
   abs(p.x)>.13&&size.z>.009&&size.y>.009),'aft clip')
  between(hypot(port.size.x,port.size.y),.018,.028)
  const pair=studs.filter(o=>o.size.z<.006&&o.center.distanceTo(port.center)<.018)
  assert.equal(pair.length,2,'cheek screws')
  between(pair[0].center.distanceTo(pair[1].center),.028,.034)
  const plug=studs.find(o=>side(o.center)&&o.center.z<-.04&&o.size.z>.01)
  assert.ok(plug)
  plugs.push(plug.center)
  assert.equal(lenses.filter(o=>side(o.center)).length,s>0?5:1,'LED cluster and camera')
  assert.equal(heads.filter(p=>s*p.x>.19&&radius(p)<.006).length,3,'washer and split head')
  assert.equal(heads.filter(p=>s*p.x>.18&&p.y>axis.y&&radius(p)>.015).length,6,'plate screws')
  const nut=stops.find(o=>o.center.x*s>.17&&o.center.z<-.02&&o.size.y>.018)
  assert.ok(nut)
  const rear=min(...nut.vertices.map(p=>p.x*s))
  assert.equal(nut.vertices.filter(p=>abs(p.x*s-rear)<1e-6).length,6,'hexagonal stop')
  // 84d uses three raised screw heads on the lower hexagonal stop.
  const screws=studs.filter(o=>o.center.distanceTo(nut.center)<.01)
  assert.equal(screws.length,3,'nut')
  for(const {center:p,size} of screws){
   between(hypot(p.y-nut.center.y,p.z-nut.center.z),.003,.006)
   between(size.x,.0017,.003)
  }
  const aft=seals.filter(({center:p,size})=>side(p)&&abs(p.x)>.125&&p.y<-.17&&
   p.z>-.05&&p.z<0&&size.z>.02&&size.z<.03)
  assert.equal(aft.length,1,'rear port gasket')
  assert.equal(stops.filter(o=>o.center.distanceTo(aft[0].center)<.006).length,2,'rim and plug')
  // Measure the outer radius at the rear of the primed seat, then scan
  // both pitch circles for openings onto the recessed graphite shoe.
  let rim=0
  for(let mm=28;mm<=38;mm++){
   const hit=cast([m.shell],V(.21*s,axis.y-mm*.001,axis.z),V(-s,0,0),0,.031)
   if(hit)rim=mm
  }
  between(rim,30,35)
  // Follow the lower edge of the stop plate through its outer corner.
  // A shortened glazing bead would leave a slit under the moving arm.
  const plate=plates.find(o=>s*o.center.x>.17&&o.size.z>.05)
  assert.ok(plate,'stop plate')
  const tip=plate.vertices.reduce((a,b)=>a.z<b.z?a:b)
  const radial=V(0,tip.y-axis.y,tip.z-axis.z).normalize()
  for(const d of [-.006,-.003,0,.003,.006]){
   const p=V(plate.center.x,axis.y,axis.z).addScaledVector(radial,radius(tip)+d)
   assert.ok(cast([m.rubber],p,V(0,radial.z,-radial.y),0,.002),'gap under stop plate')
  }
  for(const [part,r,a,b,n] of [[m.shell,.023,-3.48,.16,6],[m.alloy,.030,.46,2.2,4]]){
   let holes=0,inside=false
   for(let j=0;j<=100;j++){
    const u=a+(b-a)*j/100
    const p=V(s*.21,axis.y+r*sin(u),axis.z+r*cos(u))
    const hit=cast([part,m.rubber],p,V(-s,0,0),0,.034)
    assert.ok(hit)
    const open=hit.object===m.rubber
    if(open&&!inside)holes++
    if(open)between(abs(hit.point.x),.177,.179)
    inside=open
   }
   assert.equal(holes,n,part.name+' bores')
  }
 }
 assert.ok(abs(plugs[0].y-plugs[1].y)>.01,'offset plugs')
 // Inspect both layers of the crown and the recessed cut on both sides.
 for(const s of [-1,1]){
  const cut=points(m.shell).filter(p=>s*p.x>.14&&p.z>.04&&p.y<-.11)
  const on=(p,r)=>hypot(p.x/(.181-r),(p.y-axis.y)/(.206-r),(p.z-axis.z)/(.201-r))
  for(const depth of [0,.007])assert.ok(cut.filter(p=>abs(on(p,depth)-1)<1e-5).length>20)
  const edge=cut.filter(p=>on(p,.003)<1&&on(p,.004)>1)
  assert.ok(edge.length>10)
  assert.ok(new Box3().setFromPoints(edge).getSize(V()).x>.007,'scallop')
 }
 const edge=points(m.foil).filter(p=>abs(p.x)<1e-6)
 for(const s of [-1,1]){
  const lengths=[...new Set(edge.filter(p=>s*p.z>0).map(radius))].sort((a,b)=>a-b)
  between(lengths[1]-lengths[0],.0025,.003)
 }
}

function neck(m,studs){
 const ring=[]
 for(const {center:p,vertices} of studs){
  const dir=V(-p.x,-.109-p.y,0).normalize()
  const ray=(list,offset)=>cast(list,p.clone().addScaledVector(dir,-.02).add(V(0,0,offset)),dir,0,.025)
  const hit=ray([m.band],0)
  if(!hit)continue
  between(hit.distance-.02,.0003,.0025)
  assert.ok(vertices.length>=24)
  // A full centimetre of the backing strip must remain above the gaiter.
  for(const z of [-.0051,.0051]){
   assert.ok(ray([m.band,m.collar,m.porcelain],z)?.object===m.band,'concealed band')
  }
  ring.push(p)
 }
 between(ring.length,24,32)
 const angle=p=>atan2(p.x,p.y+.109)
 ring.sort((a,b)=>angle(a)-angle(b))
 for(let j=0;j<ring.length;j++)between(ring[j].distanceTo(ring[(j+1)%ring.length]),.025,.041)
 // The lever bridges a square keeper on the black ring. Probe the
 // assembled stack from the front so a collar covering it fails too.
 const front=({center:p})=>p.y>0&&p.z<-.155&&abs(p.x)<.11
 const levers=islands(m.clasp).filter(o=>front(o)&&o.size.x>.028)
 const keepers=islands(m.alloy).filter(front)
 assert.equal(levers.length,1)
 assert.equal(keepers.length,1)
 for(const [part,mesh,dx] of [[levers[0],m.clasp,0],[keepers[0],m.alloy,-.007]]){
  between(angle(part.center),.16,.58)
  const p=part.center.clone()
  p.x+=dx
  p.y=.14
  assert.ok(cast(Object.values(m),p,V(0,-1,0))?.object===mesh,'hidden neck latch')
  const seal=cast([m.rubber],p,V(0,-1,0))
  assert.ok(seal,'missing rubber behind neck latch')
  between(part.center.y-seal.point.y,-.003,.012)
 }
}

function aperture(m){
 const solid=Object.values(m).filter(p=>p!==m.glass&&p!==m.gold)
 // The origin is behind the nose and hood. Keep testing all fittings
 // from 10 mm, ignoring just those two surfaces in the first 50 mm.
 const hardware=solid.filter(p=>p!==m.skin&&p!==m.cloth)
 const free=(v,h=0)=>{
  const d=V(sin(h)*cos(v),cos(h)*cos(v),sin(v))
  return !cast(hardware,V(),d,.01,.05)&&!cast(solid,V(),d,.05)
 }
 const d=PI/180
 let up=0,down=0
 while(up<90&&free((up+1)*d))up++
 while(down<90&&free((-down-1)*d))down++
 assert.ok(free(0)&&up+down>=120)
 for(let h=-40;h<=40;h+=10)for(let v=-40;v<=40;v+=10)assert.ok(free(d*v,d*h))
 return [-down,up]
}

// Count colour passes, including Three's second pass on blended,
// double-sided meshes. The BVH must see the face, never the glazing.
function batches(draws,m,far,visor){
 assert.equal(draws.length,far&&visor?1:2)
 const [body,lens]=draws
 for(const mesh of draws){
  assert.ok(mesh.visible&&mesh.material.visible&&!Array.isArray(mesh.material))
  assert.ok(!mesh.material.transparent||mesh.material.side!==DoubleSide||mesh.material.forceSinglePass)
  assert.equal(mesh.geometry.groups.length,0)
 }
 assert.ok(opaque(body)&&body.castShadow)
 if(lens){
  assert.ok(!opaque(lens)&&!lens.castShadow)
  // The last (gold) surface must supply depth to the camera filter.
  // Using the face depth outlines the hood and ears through the foil.
  assert.ok(lens.material.transparent&&lens.material.depthTest)
  assert.equal(lens.material.depthWrite,visor)
  if(visor)assert.equal(lens.material.userData.optical,body.material.userData.optical,'shared reflection probes')
  // Same draw, back to front. Each eye must see the actual two
  // ellipsoids at their own depths, not a screen-aligned overlay.
  const {position,surf}=lens.geometry.attributes
  let i=0
  for(const pane of visor?[m.glass,m.gold]:[m.glass]){
   const p=pane.geometry.attributes.position
   for(let j=0;j<p.count;j++,i++){
    close(surf.getY(i),pane===m.gold ? .087 : .084)
    assert.equal(surf.getX(i)>.95,pane===m.gold)
    close(position.getX(i),p.getX(j))
    close(position.getY(i),p.getY(j))
    close(position.getZ(i),p.getZ(j))
   }
  }
  assert.equal(i,position.count)
 }
 // Check actual membership after merging. In particular a head
 // present in helmetParts but dropped from the opaque draw must fail.
 const {position,surf}=body.geometry.attributes,finish={}
 let first=0
 for(const [k,mesh] of Object.entries(m)){
  if(k==='glass'||(!far&&visor&&k==='gold'))continue
  finish[k]=surf.getY(first)
  const p=mesh.geometry.attributes.position
  assert.deepEqual(position.array.subarray(3*first,3*(first+p.count)),p.array,k+' batch')
  first+=p.count
 }
 assert.equal(first,position.count)
 return finish
}

function interior(m){
 const at=(mesh,x,z)=>cast([mesh],V(x,.14,z),V(0,-1,0))?.point.y
 // Sample both sides of the bridge and the rolled margins of the lids.
 // A groove between the brows or a flat painted eye fails this profile.
 for(const s of [-1,1]){
  const x=s*.031,eye=at(m.skin,x,0)
  assert.ok(at(m.skin,s*.006,.018)>at(m.skin,s*.012,.018),'furrowed brow')
  for(const z of [-.005,.006])between(at(m.skin,x,z)-eye,.0001,.002)
  assert.ok(at(m.skin,x,.015)>eye+.003,'brow')
  assert.ok(at(m.skin,x,-.019)>eye+.002,'cheek')
  assert.ok(at(m.skin,0,-.03)>at(m.skin,s*.02,-.03)+.01,'nose')
  assert.ok(at(m.cloth,x,.06)>at(m.skin,x,.06),'hood')
  const cup=cast([m.pad],V(s*.15,-.068,-.015),V(-s,0,0))
  assert.ok(cup,'ear cup')
  between(s*cup.point.x,.09,.12)
  // Aim both eyes of a nearby observer at the bridge of the nose.
  const o=V(.032*s,.4,0),d=V(0,at(m.skin,0,0),0).sub(o).normalize()
  const hits=new Raycaster(o,d,0,.45).intersectObjects(Object.values(m),false)
  const layers=[...new Set(hits.map(h=>h.object.name))]
  assert.deepEqual(layers.slice(0,3),['gold','glass','skin'])
  const wall=hits.find(h=>h.object===m.glass),face=hits.find(h=>h.object===m.skin)
  between(wall.distance-hits[0].distance,.019,.027)
  between(face.distance-wall.distance,.04,.09)
  assert.ok(s*wall.point.x>.003&&s*hits[0].point.x>s*wall.point.x)
 }
 // The two nasal wings sit at slightly different depths.
 between(abs(at(m.skin,-.012,-.033)-at(m.skin,.012,-.033)),.00015,.002)
 // The microphone and its boom project in front of the left cheek.
 between(at(m.pad,-.028,-.056),.025,.05)
 between(at(m.rubber,-.028,-.056),.012,.035)
}

// Probe each side of the channel, through its material, from outside
// and inside. An outline around a flat 3 mm strip would pass a box test.
function channelSection(arm,angle){
 const along=V(0,cos(angle),sin(angle)),across=V(0,-along.z,along.y)
 const measure=w=>{
  const origin=axis.clone().addScaledVector(across,w*.001)
  const out=cast([arm],origin,along,.19,.22)
  const back=cast([arm],origin.addScaledVector(along,.22),along.clone().negate(),0,.03)
  assert.ok(out&&back,'open channel at '+w)
  return {base:out.distance,top:.22-back.distance,thickness:.22-out.distance-back.distance}
 }
 const web=measure(0)
 between(web.thickness,.0007,.0018)
 for(const s of [-1,1]){
  const side=measure(s*4.4)
  between(side.thickness,.0025,.0035)
  between(side.top-web.top,.001,.0023)
  close(side.base,web.base,.0002)
  close(measure(s*2.5).top,web.top,.0002)
  // At the pivot the channel turns towards the axle. Sweep a probe
  // at half-millimetre intervals down the flange and through the web.
  const a=angle-.09
  const sample=(r,w)=>{
   const p=V(.21*s,axis.y+.001*(r*cos(a)-w*sin(a)),axis.z+.001*(r*sin(a)+w*cos(a)))
   return cast([arm],p,V(-s,0,0),0,.03)
  }
  let notches=0,slots=0,length=0,low=false
  for(let j=26;j<=112;j++){
   const rail=sample(j/2,4.25)
   assert.ok(rail&&sample(j/2,-4.25),'broken flange')
   const cut=abs(rail.point.x)<.189
   if(cut&&!low)notches++
   low=cut
   if(!sample(j/2,0))length+=.5
   else if(length){
    between(length,6,9)
    slots++
    length=0
   }
  }
  assert.equal(notches,3,'hinge detents')
  assert.equal(slots,2,'through slots')
  assert.equal(length,0)
 }
}

// Only the upper pressing and the panel around the aft port may
// receive the new finish. Check the actual merged UVs on both sides
// of the pressure shell, including when the visor covers the brow.
function paint(mesh,visor){
 const {position:p,clothUV:uv,surf}=mesh.geometry.attributes
 let crown=0,liner=0,nape=0,left=0,right=0
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)-axis.y,z=p.getZ(i)-axis.z
  const u=uv.getX(i),v=uv.getY(i)
  if(v>0){
   close(surf.getY(i),.406)
   if(v>.2){
    const lon=atan2(z/.201,y/.206)
    close(lon-(visor?.706:1.020),4*v-1,.00005)
    if(u===0)left++
    if(u===1)right++
   }else{
    assert.ok(y<0&&z<.034)
    nape++
   }
  }
  // Above 180 mm the crown clears the unpainted cut face even open.
  if(z>.18&&abs(surf.getY(i)-.406)<.001){
   const r=hypot(x/.181,y/.206,z/.201)
   if(r<.98){assert.equal(v,0);liner++}
   if(r>.9999){assert.ok(v>.2);crown++}
  }
 }
 assert.ok(crown&&liner&&nape&&left&&right)
}

function examine(far,visor){
 const parts=helmetParts(far,visor)
 const material=new MeshBasicMaterial({side:DoubleSide})
 const m=Object.fromEntries(parts.map(([name,g])=>{
  g.computeBoundingBox()
  return [name,Object.assign(new Mesh(g,material),{name})]
 }))
 const inside=['glass','lining','cloth','skin','pad']
 for(const k of ['shell','rubber','band','porcelain','armature','clasp','lamp','alloy','stud',visor?'gold':'glass'])
  assert.ok(m[k]?.geometry.attributes.position.count>0,k)
 if(far&&visor)for(const k of inside)assert.ok(!m[k],k+' in closed far LOD')
 if(!far){
  for(const k of inside)assert.ok(m[k]?.geometry.attributes.position.count>0,k)
  if(visor){
   interior(m)
   separate(m.glass,[m.skin,m.pad,m.gold])
  }
 }
 const draws=suitMeshes(parts).children
 if(far)assert.ok(draws[0].geometry.attributes.clothUV.array.every(v=>v===0))
 else paint(draws[0],visor)
 const finish=batches(draws,m,far,visor)
 const triangles=draws.reduce((n,p)=>n+p.geometry.attributes.position.count/3,0)
 // Keep the 84d geometry budget in each pose, including both panes.
 assert.ok(triangles<=(far?(visor?2232:2966):(visor?40866:38032)))
 between(finish.shell,.35,.50)
 assert.equal(new Set(['band','stud','alloy','clasp'].map(k=>finish[k])).size,4)
 if(!far||!visor){
  const size=m.glass.geometry.boundingBox.getSize(V())
  close(size.x,.254)
  close(size.z,.330)
 }
 const arm=points(m.armature)
 const front=arm.filter(p=>abs(p.x)<1e-6)
 const midpoint=new Box3().setFromPoints(front).getCenter(V())
 const angle=atan2(midpoint.z-axis.z,midpoint.y-axis.y)
 between(angle,visor?-.84:.9,visor?-.6:1.18)
 const channel=front.map(p=>p.clone().sub(axis).applyAxisAngle(V(1,0,0),-angle))
 const size=new Box3().setFromPoints(channel).getSize(V())
 between(size.z,.009,.012)
 if(!far){
  between(size.y,.0025,.0035)
  channelSection(m.armature,angle)
  // The full width of each arm must fit between the screw tips and
  // the retaining washer, including the two raised rails on the face.
  const seat=points(m.stud).filter(p=>radius(p)>.015&&radius(p)<.045)
  const washer=points(m.clasp).filter(p=>radius(p)>.0092&&radius(p)<.0121)
  const root=arm.filter(p=>radius(p)>.0092&&radius(p)<.046)
  for(const s of [-1,1]){
   const depths=list=>list.filter(p=>p.x*s>0).map(p=>p.x*s)
   // Check radial play to the spindle at the vertices and flats of
   // each split collar. The arm cannot simply stop before the shaft.
   const bore=arm.filter(p=>p.x*s>0&&radius(p)<.0096)
   const shaft=points(m.metal).filter(p=>p.x*s>.186&&p.x*s<.191)
   assert.ok(bore.length>=42&&shaft.length>20)
   const outer=max(...shaft.map(radius))
   between(min(...bore.map(radius))*cos(PI/14)-outer,.0005,.002)
   between(min(...depths(root))-max(...depths(seat)),.0005,.002)
   between(min(...depths(washer))-max(...depths(root)),.0005,.002)
  }
  const studs=islands(m.stud)
  assert.ok(islands(m.clasp).some(o=>radius(o.center)>.21&&o.center.y>0&&o.size.x>.025),'spring box')
  assert.equal(studs.filter(({center:p})=>radius(p)>.21&&abs(p.x)>.006&&abs(p.x)<.012).length,2,'latch pins')
  assert.ok(islands(m.alloy).some(o=>o.center.y>0&&radius(o.center)>.21),'claw')
  neck(m,studs)
  if(visor)fittings(m,studs)
 }
 separate(m.armature,Object.values(m).filter(p=>p!==m.armature))
 for(const lens of [m.glass,m.gold])if(lens)separate(lens,[m.shell])
 const edges=[]
 const all=Object.values(m).filter(o=>o!==m.collar&&o!==m.welting).flatMap(points)
 const envelope=new Box3().setFromPoints(all).getSize(V())
 between(envelope.x,.36,.40)
 between(envelope.z,.36,.40)
 between(envelope.y,.36,.405) // including the captive service cap
 for(let j=0;j<24;j++)for(const z of [-1,0,1]){
  const d=V(cos(j*PI/12),sin(j*PI/12),z).normalize()
  let edge=-Infinity
  for(const p of all)edge=max(edge,p.dot(d))
  edges.push(edge)
 }
 console.log({far,visor,triangles,draws:draws.length,aperture:aperture(m)})
 return {arm,edges,m}
}
const near=[]
for(const far of [false,true]){
 const down=examine(far,true),up=examine(far,false)
 if(!far)for(const k of ['cloth','skin','pad','glass']){
  const vertices=mesh=>mesh.geometry.attributes.position.array
  assert.deepEqual(vertices(down.m[k]),vertices(up.m[k]),k+' moved with the shade')
 }
 // Endpoints above test every other fitting. Sample the stroke as
 // well, with the thicker rails passing over both visor surfaces.
 if(!far)for(let j=1;j<20;j++){
  const arm=down.m.armature.clone()
  arm.geometry=arm.geometry.clone().translate(0,-axis.y,-axis.z)
   .rotateX(1.75*j/20).translate(0,axis.y,axis.z)
  separate(arm,[down.m.shell,down.m.gold,down.m.glass,down.m.foil,down.m.lamp])
 }
 assert.equal(up.arm.length,down.arm.length)
 for(const [i,p] of down.arm.entries()){
  const rotated=p.clone().sub(axis).applyAxisAngle(V(1,0,0),1.75).add(axis)
  close(rotated.distanceTo(up.arm[i]),0)
 }
 const edges=down.edges.concat(up.edges)
 if(far)for(const [i,x] of edges.entries())close(x,near[i],.008)
 else near.push(...edges)
}
let standing
for(const pose of [{},{fallen:true},{driving:true},{riding:true}]){
 // Solar visibility for the deployed foil is sampled around the
 // hinge axis in each eye. It must follow the helmet into the seat.
 const nearSuit=suitModel({...pose,visor:true})
 const head=nearSuit.userData.links.find(l=>l.name==='helmet')
 assert.equal(nearSuit.children.length,2)
 const {pivot}=nearSuit.children[1].material.userData.optical
 close(pivot.value.distanceTo(axis.clone().applyMatrix4(head.matrix)),0)
 const root=suitModel({...pose,far:true})
 const helmet=root.userData.links.find(l=>l.name==='helmet')
 assert.equal(helmet.parent,'hut')
 assert.ok(helmet.end>helmet.first)
 if(!pose.driving&&!pose.riding)close(V().setFromMatrixPosition(helmet.matrix).z,pose.fallen?.65:1.57)
 // Undo the attachment to the torso. The seated models must still
 // contain the very same helmet, including the hinges and neck ring.
 const inv=helmet.matrix.clone().invert(),p=root.children[0].geometry.attributes.position
 const local=Array.from({length:helmet.end-helmet.first},(_,i)=>
  V().fromBufferAttribute(p,i+helmet.first).applyMatrix4(inv))
 if(!standing)standing=local
 else{
  assert.equal(local.length,standing.length)
  for(const [i,v] of local.entries())close(v.distanceTo(standing[i]),0)
 }
}
// The two offsets used for IDs 5 and 23 round to the same signed byte.
// The crown must still carry distinct, repeatable placement data.
function marks(person){
 const root=suitMeshes(helmetParts(false,true))
 const {position,clothUV}=root.children[0].geometry.attributes
 wearSuit(root,person,[{name:'helmet',matrix:new Matrix4(),first:0,end:position.count}])
 const {rub}=root.children[0].geometry.attributes
 const keys=new Set()
 for(let i=0;i<position.count;i++)if(clothUV.getY(i)>0)keys.add([rub.getX(i),rub.getY(i)].join())
 assert.equal(keys.size,1)
 return [...keys][0]
}
const firstMarks=marks(5)
assert.notEqual(firstMarks,marks(23))
assert.equal(firstMarks,marks(5))
console.log('PASS suit84 helmet hardware, travel, visor layers, draws, sightlines, paint and LOD')
