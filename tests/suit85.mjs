// Metres in the EVA frame. +Y is forward. Read the final vertex stream,
// including trim, and the actual control rods built by the vehicle kit.
import assert from 'node:assert/strict'
import * as T from 'three'
import {suitModel,drivingFit} from '../src/suit-model.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {pack} from '../src/assemblies.mjs'

const sides=[-1,1],v=new T.Vector3()
const within=(x,a,b,label)=>assert.ok(x>=a&&x<=b,label+' '+x+' outside '+[a,b])
const close=(x,y,eps=1e-6)=>within(x,y-eps,y+eps,'expected '+y)
const links=r=>Object.fromEntries(r.userData.links.map(q=>[q.name,q]))
const origin=q=>new T.Vector3().setFromMatrixPosition(q.matrix)

// Orthographic depth at 1 mm intervals. Include the yoke, sleeves,
// harness and fittings as occluders when measuring exposed black cloth.
function neck(root,side,front){
 const {position:p,surf}=root.children[0].geometry.attributes
 const w=400,h=260,z=new Float32Array(w*h).fill(-Infinity),kind=new Uint16Array(w*h)
 function project(i){
  const x=p.getX(i),y=p.getY(i)
  return [200+1000*(side?y-.12:x),1000*p.getZ(i)-1280,side*x+front*y]
 }
 for(let i=0;i<p.count;i+=3){
  if(Math.max(p.getZ(i),p.getZ(i+1),p.getZ(i+2))<1.28)continue
  const [x,y,d]=project(i),[bx,by,bd]=project(i+1),[cx,cy,cd]=project(i+2)
  const a=bx-x,b=by-y,c=cx-x,f=cy-y,det=a*f-b*c
  if(Math.abs(det)<1e-8)continue
  const right=Math.min(w-1,Math.max(x,bx,cx)),top=Math.min(h-1,Math.max(y,by,cy))
  const left=Math.ceil(Math.max(0,Math.min(x,bx,cx)))
  for(let j=Math.ceil(Math.max(0,Math.min(y,by,cy)));j<=top;j++)for(let k=left;k<=right;k++){
   const u=((k-x)*f-(j-y)*c)/det,t=((j-y)*a-(k-x)*b)/det
   if(u<0||t<0||u+t>1)continue
   const depth=d+u*(bd-d)+t*(cd-d),index=j*w+k
   if(depth<=z[index])continue
   z[index]=depth
   kind[index]=Math.round(1000*surf.getY(i))
  }
 }
 let longest=0,band=0,latch=0
 const exposed=new Uint16Array(w)
 for(let i=0;i<w;i++){
  let run=0
  for(let j=0;j<h;j++){
   const r=kind[i+w*j]
   if(r===257)band++
   if(r===362&&Math.abs(i-194)<40&&j<145)latch++
   run=r===910||r===430?run+1:0
   exposed[i]=Math.max(exposed[i],run)
   longest=Math.max(longest,run)
  }
 }
 console.log('neck mm, band, latch',side,front,longest,band,latch)
 within(longest,0,front===1?30:40,'exposed dam')
 assert.ok(band>500,'hidden rivet band')
 if(front===1){
  assert.ok(latch>60,'hidden chin latch')
  const centre=Math.round(200+1000*origin(links(root).helmet).x)
  within(exposed[centre],20,30,'centre of neck opening')
  for(const s of sides)assert.ok(exposed[centre+s*50]+5<exposed[centre],'missing V at chin')
 }
}

// Measure the projected envelope of the garment, including the load
// tapes. Intersect edges at fixed abscissae so the coarse mesh is held
// to the same heights as the detailed cut.
function shoulderProfile(root,L,s,far){
 const {position:p,clothUV}=root.children[0].geometry.attributes
 const centre=origin(L.hut).x,x=i=>s*(p.getX(i)-centre)
 const heights=Array(15).fill(-Infinity)
 const arm=L['arm'+s],joint=origin(arm)
 let seam=-Infinity
 for(const part of [L.hut,L.hatch,L['shoulder'+s],arm]){
  for(let i=part.first;i<part.end;i+=3)for(let j=0;j<3;j++){
   const a=i+j,b=i+(j+1)%3
   if(p.getZ(a)<1.3)continue
   if(part===arm&&!clothUV.getX(a)&&Math.abs(p.getY(a)-joint.y)<.005&&p.getZ(a)>1.41)
    seam=Math.max(seam,x(a))
   const lo=x(a),hi=x(b)
   if(lo>=hi)continue
   for(let k=0;k<heights.length;k++){
    const t=(.14+.01*k-lo)/(hi-lo)
    if(t>=0&&t<=1)heights[k]=Math.max(heights[k],p.getZ(a)+t*(p.getZ(b)-p.getZ(a)))
   }
  }
 }
 const slope=Math.atan((heights[0]-heights[9])/.09)*180/Math.PI
 console.log('shoulder',s,heights[0],heights[9],slope,far?'':seam)
 within(heights[0],1.45,1.47,'neck side')
 within(heights[9],1.41,1.43,'shoulder tip')
 within(slope,12,18,'shoulder slope')
 for(let k=1;k<heights.length;k++)within(heights[k]-heights[k-1],-.012,.001,'shoulder contour')
 // The outside of the rigid neck ring is at 165 + 6 mm. Only the
 // detailed sleeve carries the folded seam and its thread.
 if(!far)within(seam-.171,.06,.069,'armhole beyond neck ring')
 const out=Math.abs(origin(L['elbow'+s]).x-joint.x)
 within(Math.asin(out/joint.distanceTo(origin(L['elbow'+s])))*180/Math.PI,15,17,'resting abduction')
 close(joint.z,1.373,.0005)
}

function check(root,pose,far){
 const {position:p}=root.children[0].geometry.attributes
 const L=links(root),at=name=>origin(L[name])
 const span=(a,b)=>at(a).distanceTo(at(b))
 const bounds=(name,accept=()=>true)=>{
  const q=L[name],b=new T.Box3()
  for(let i=q.first;i<q.end;i++)if(accept(v.fromBufferAttribute(p,i)))b.expandByPoint(v)
  assert.ok(!b.isEmpty(),name)
  return b
 }
 const width=b=>b.max.x-b.min.x
 const eye=at('helmet'),stand=pose==='stand',fallen=pose==='fallen'
 const hips=span('thigh1','thigh-1')
 within(hips,.185,.21,'hip spacing')
 close(eye.z,stand?1.57:fallen?.65:drivingFit.eye[1])
 if(stand){
  close(eye.x,-.006249919)
  close(eye.y,.218269717)
  const shoulders=new T.Box3(),level=at('arm1').z
  for(const s of sides)for(const k of ['arm','shoulder'])shoulders.union(bounds(k+s,q=>q.z>=level))
  const breadth=width(shoulders)
  console.log({far,breadth,top:shoulders.max.z,helmet:width(bounds('helmet'))})
  within(shoulders.max.z,1.44,1.47,'shoulder top')
  within(breadth,.56,.62,'outside shoulder width')
  assert.ok(breadth>=1.5*width(bounds('helmet')))
  assert.ok(width(bounds('pelvis'))<width(bounds('hut')))
  within(bounds('plss').max.z-at('arm1').z,.01,.1,'pack top')
  const feet=span('boot1','boot-1')
  within(feet,hips,breadth,'ankle spacing')
  const gap=(k,lo,hi)=>{
   const slice=s=>bounds(k+s,q=>q.z>=lo&&q.z<=hi)
   return slice(1).min.x-slice(-1).max.x
  }
  const fork=gap('thigh',.765,.81),knee=gap('knee',.46,.55)
  console.log({fork,knee})
  within(fork,0,.02,'fork gap')
  assert.ok(knee>fork&&gap('boot',0,.12)>knee)
  for(const [s,f] of [[0,1],[1,0],[-1,0],[0,-1]])neck(root,s,f)
  for(const s of sides)shoulderProfile(root,L,s,far)
 }else if(!fallen){
  close(eye.y,drivingFit.eye[0])
  // Top of the sloping, padded saddle in future-car.
  let clearance=Infinity
  for(const k of ['pelvis','thigh1','thigh-1']){
   const {first,end}=L[k]
   for(let i=first;i<end;i++){
    const y=p.getY(i)
    if(y<-.129||y>.252)continue
    const seat=y<.041?.472-(y+.129)*.016/.17:.456-(y-.041)*.059/.211
    clearance=Math.min(clearance,p.getZ(i)-seat)
   }
  }
  within(clearance,-.001,.001,'saddle')
 }
 for(const s of sides){
  const shoulder=at('arm'+s)
  within(span('arm'+s,'elbow'+s),.298,.308,'humerus')
  within(span('forearm'+s,'hand'+s),.236,.246,'forearm')
  within(span('thigh'+s,'knee'+s),.396,.406,'femur')
  close(span('shin'+s,'boot'+s),.405)
  close(bounds('boot'+s).min.z,0)
  if(fallen)within(bounds('knee'+s).min.z,-1e-6,.0006,'knee contact')
  for(const k of ['thigh','knee','shin','boot']){
   const b=bounds(k+s)
   assert.ok((s>0?b.min.x:-b.max.x)>0,'opposite legs intersect at '+k)
   assert.ok(b.min.z>=-1e-6)
  }
  const tip=bounds('hand'+s).min.z
  if(fallen)within(tip,0,.0002,'kneeling fingertip contact')
  else assert.ok(tip>0)
  if(!stand)continue
  within(shoulder.z,1.355,1.385,'shoulder')
  within(eye.y-shoulder.y,.10,.13,'head offset')
  within(at('hand'+s).z,.82,.87,'wrist')
  within(tip,.65,.75,'fingertip')
  within(at('thigh'+s).z,.895,.915,'hip')
  within(at('knee'+s).z,.500,.512,'knee')
  close(at('boot'+s).z,.104)
  const slice=(k,h)=>width(bounds(k+s,q=>Math.abs(q.z-h)<.04))
  const thigh=slice('thigh',.74),knee=slice('knee',.51),calf=slice('shin',.29)
  assert.ok(thigh>knee&&knee>calf,'leg taper '+[thigh,knee,calf])
 }
 return L
}

for(const pose of ['stand','driving','riding','fallen']){
 const near=check(suitModel({[pose]:true}),pose,false)
 const far=check(suitModel({[pose]:true,far:true}),pose,true)
 for(const name of Object.keys(near))assert.deepEqual(near[name].matrix.elements,far[name].matrix.elements,name+' LOD')
}
close(drivingFit.eye[0],.190417742)
close(drivingFit.eye[1],1.279513295)

// Recover both 50 mm cylinders in each rider's palm frame. Check the
// position AND direction at both ends and the curl of all four fingers.
const {root}=car(carSpec,{mesh:fn=>new T.Mesh(pack(fn))})
root.updateMatrixWorld(true)
// The driver's right-hand lever turns about its clevis, so it is a mesh
// of its own on the frame. Both are measured at rest, in world space.
const stock=[]
root.children[2].traverse(o=>{
 const q=o.geometry?.attributes.position
 for(let i=0;i<q?.count;i++)stock.push(new T.Vector3().fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld))
})
for(const name of ['EVA','passenger']){
 const rider=root.getObjectByName(name),p=rider.children[0].geometry.attributes.position
 for(const s of sides){
  const hand=links(rider)['hand'+s],local=hand.matrix.clone().invert()
  const world=local.clone().multiply(rider.matrixWorld.clone().invert())
  const ends=[new Set(),new Set()],digits=new Set()
  for(const q of stock){
   v.copy(q).applyMatrix4(world)
   const x=v.x+s*.044,z=v.z+.084
   if(Math.abs(Math.hypot(x,z)-.025)>.00001)continue
   const top=v.y>0
   if(Math.abs(v.y-(top?.084:-.089))<.00001)ends[+top].add(Math.round(1e4*Math.atan2(z,x)))
  }
  assert.ok(ends.every(e=>e.size>=16),name+' handle axis')
  for(let i=hand.first;i<hand.end;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(local)
   const d=Math.hypot(v.x+s*.044,v.z+.084)
   if(Math.abs(v.y)<.055)assert.ok(d>.022,'glove inside grip')
   if(v.z<-.103&&d<.027)digits.add(Math.round((.0435-v.y)/.029))
  }
  assert.ok([0,1,2,3].every(k=>digits.has(k)),name+' fingers')
 }
}
console.log('PASS 85 proportions, exposed collar, leg clearance, poses, LOD, seating and palms')
