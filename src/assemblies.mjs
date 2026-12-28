// Mesh constructors and deployment poses used by both the game and the offline cameras.
import * as T from 'three'
import {geometry,box as B,cyl as C,detailed} from './mesh.mjs'
import {LEGS,BAY,clamp} from './sim.mjs'
import * as H from './hardware.mjs'
import {CLEAR} from './carriage.mjs'
import {mountHatches} from './hatch-view.mjs'
const pi=Math.PI,smooth=x=>clamp(x)**2*(3-2*clamp(x))
const loc=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);return o}
const add=(p,o,...v)=>{p.add(o);return loc(o,...v)}
const group3=(p,...v)=>add(p,new T.Group(),...v)
// Metalness, roughness and self-emission by paint code. Bare metal reflects the ground and the black sky.
// Structure is milled and grit-blasted, not polished: a mirror here would show only the sky.
const SURF={e4e7e9:[0,.55,0],a3acb8:[1,.5,0],'586574':[.85,.56,0],'242d38':[.3,.7,0],'111922':[0,.9,0],
 edb84d:[.68,.4,0],f3f1e8:[.04,.8,0],'17202c':[.23,.82,0],'204968':[0,.09,0],
 ffa128:[1,.38,0],de511b:[0,.5,0],ffd779:[1,.4,0],'74faff':[0,.3,1],'377c94':[0,.5,0],'4de3af':[0,.4,1],
 b77943:[1,.42,0],'194388':[.55,.14,0],'265098':[.55,.14,0],c9cfd3:[.9,.52,0],'8a949d':[1,.52,0],'384351':[.6,.56,0],'454e56':[.8,.56,0]}
// IDs identify a finish independently of the RGB pigment. The last two
// channels of the byte attribute hold material use and thermal exposure.
export const finishes={
 dcdddb:[0,.54,0,6],d4d6d6:[0,.66,0,6],e0dfdb:[0,.44,0,6],
 c2c4c2:[0,.79,0,10],dcdcd8:[0,.76,0,10],bc8260:[0,.61,0,11],
 bdc4c8:[.82,.5,0,1],989491:[1,.57,0,2],c3c5c1:[1,.42,0,3],
 e8aa42:[.78,.29,0,4],d9d7cf:[.94,.31,0,5],f2f0e6:[0,.53,0,6],
 '292622':[0,.64,0,7],'223b60':[.18,.18,0,8],'204968':[0,.09,0,9],
 '112333':[0,.074,0,9],'050911':[0,.068,0,9],'07090a':[0,.83,0,7],
 // Working machines: enamels fired from roasted ilmenite, iron oxide and
 // blacked steel, chemical film on aluminium, turned faces and worn steel.
 b86e08:[0,.47,0,17],'2f3438':[0,.55,0,17],'9a1c0c':[0,.5,0,17],e3e2dc:[0,.45,0,6],
 b99f63:[.86,.4,0,1],b9bdc0:[.9,.36,0,1],'7f7b74':[.5,.56,0,1],'5c5a56':[.45,.62,0,1],'1c1e20':[0,.74,0,7]
}
const legacy={a3acb8:1,'586574':2,c9cfd3:1,'8a949d':3,edb84d:4,f3f1e8:10,e4e7e9:6,
 '194388':8,'265098':8,ffa128:11,de511b:11,'377c94':11,ffd779:11,
 '242d38':12,'17202c':12,'111922':13,'74faff':13,'4de3af':13,
 '384351':14,'454e56':14,b77943:15}
const palette=new Map()
function surface(rgb,r,g,b){
 if(!palette.has(rgb)){
  const hex=rgb.toString(16).padStart(6,'0')
  const [metal,rough,emit,id]=finishes[hex]||SURF[hex]||[0,.6,0]
  // Only the original broad paint and fabric surfaces receive the
  // registered picture. Never stamp a photograph onto new wire or foil.
  const code=id??legacy[hex]??16
  // Decode each pigment once from the exported float32 components.
  palette.set(rgb,[metal,rough,emit,code+(id==null&&[6,10,11].includes(code)?32:0),r**2.17,g**2.17,b**2.17])
 }
 return palette.get(rgb)
}
// Join only adjacent facets of one turned band. The end faces, shoulders,
// nuts, sheet folds and flat sections retain their own normals. Reusing
// these ranges on a moving arm avoids welding by position on each pose.
export function updateNormals(g){
 const p=g.attributes.position
 if(g.index||p.isInterleavedBufferAttribute||p.normalized||p.itemSize!==3)g.computeVertexNormals()
 else{
  // The exporter emits separate corners for each facet. Match Three's
  // winding and intermediate float32 rounding, normalising once per
  // triangle. Degenerate faces retain their zero vector.
  if(!g.attributes.normal)g.setAttribute('normal',new T.BufferAttribute(new Float32Array(p.count*3),3))
  const v=p.array,n=g.attributes.normal.array
  for(let i=0;i<v.length;i+=9){
   const ux=v[i+6]-v[i+3],uy=v[i+7]-v[i+4],uz=v[i+8]-v[i+5]
   const vx=v[i]-v[i+3],vy=v[i+1]-v[i+4],vz=v[i+2]-v[i+5]
   const x=Math.fround(uy*vz-uz*vy),y=Math.fround(uz*vx-ux*vz),z=Math.fround(ux*vy-uy*vx)
   const scale=1/(Math.sqrt(x*x+y*y+z*z)||1)
   n[i]=n[i+3]=n[i+6]=x*scale
   n[i+1]=n[i+4]=n[i+7]=y*scale
   n[i+2]=n[i+5]=n[i+8]=z*scale
  }
  g.attributes.normal.needsUpdate=true
 }
 const a=g.attributes.normal
 for(const [start,n,flip] of g.userData.bands||[]){
  const first=new T.Vector3().fromBufferAttribute(a,start)
  const left=first.clone(),sum=new T.Vector3(),right=new T.Vector3()
  for(let i=0;i<n;i++){
   const j=start+i*6,k=i===n-1?start:j+6
   if(k===start)right.copy(first)
   else right.fromBufferAttribute(a,k)
   sum.addVectors(left,right).normalize()
   for(const v of [j+1,j+2,j+(flip?5:4),k,k+3,k+(flip?4:5)])a.setXYZ(v,sum.x,sum.y,sum.z)
   left.copy(right)
  }
 }
}
// One continuous granular surface. Join duplicate corners for shading,
// without welding folds, tools or separate parts elsewhere on the rover.
function smoothLoad(g){
 const {position:p,normal:n}=g.attributes
 const sums=new Map(),corners=[]
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].join(',')
  let sum=sums.get(key)
  if(!sum)sums.set(key,sum=new T.Vector3())
  sum.x+=n.getX(i);sum.y+=n.getY(i);sum.z+=n.getZ(i)
  corners.push(sum)
 }
 for(const sum of sums.values())sum.normalize()
 corners.forEach((s,i)=>n.setXYZ(i,s.x,s.y,s.z))
}
export function pack(fn){
 const bands=detailed?[]:undefined,turns=detailed?[]:undefined
 // Consume the exporter's scratch array before calling any more builders.
 const arr=geometry(fn,bands,turns,true),n=arr.length/2,p=new Float32Array(n),c=new Float32Array(n),s=new Float32Array(n)
 const finish=new Uint8Array(n)
 for(let i=0;i<n;i+=9){
  const red=arr[2*i+3],green=arr[2*i+4],blue=arr[2*i+5]
  const m=surface((Math.round(red*255)<<16)|(Math.round(green*255)<<8)|Math.round(blue*255),red,green,blue)
  for(let j=i;j<i+9;j+=3){
   finish[j]=m[3]
   p[j]=arr[2*j];p[j+1]=arr[2*j+1];p[j+2]=arr[2*j+2]
   c[j]=m[4];c[j+1]=m[5];c[j+2]=m[6]
   s[j]=m[0];s[j+1]=m[1];s[j+2]=m[2]
  }
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3))
 g.setAttribute('surf',new T.BufferAttribute(s,3))
 if(bands?.length)g.userData.bands=bands
 if(turns?.length)g.userData.turns=turns
 updateNormals(g)
 if(detailed&&fn===H.loadHeap)smoothLoad(g)
 g.setAttribute('dust',new T.BufferAttribute(new Float32Array(n/3),1))
 g.setAttribute('finish',new T.BufferAttribute(finish,3))
 g.userData.detailed=detailed
 return g
}

export const scoopAt=(b,yaw=0,width=.6)=>H.arm([.29,-.13,.635],b,'de511b',.4,0,yaw,width)
export const boomAt=(a,b,i)=>H.arm(a,b,i?'377c94':'de511b')
export function model(name,material,i=0,podShapes){
 const base=new T.Group()
 let part=0
 const make=(parent,fn,...v)=>{
  // The same supply pod can arrive dozens of times. Reuse the unposed
  // pattern, keeping separate buffers for each leg's terrain adjustment,
  // visibility, dust and subsequent changes of detail.
  let shape
  if(name==='supply'&&podShapes){
   const pattern=podShapes[part++]??=pack(fn)
   shape=pattern.clone()
   shape.userData={...pattern.userData}
  }else shape=pack(fn)
  const o=add(parent,new T.Mesh(shape,material),...v)
  o.castShadow=o.receiveShadow=true
  return o
 }
 if(name==='rover'){
  const body=make(base,H.roverBody),wheels=[]
  for(let x of [-.418,0,.418])for(let s of [-1,1]){
   const wheel=make(base,H.tire,x,s*.457,.18)
   wheel.rotation.x=pi/2
   wheels.push(wheel)
  }
  const tool=make(base,()=>scoopAt([.67,-.11,.55]))
  base.parts={body,wheels,tool}
 }else if(name==='builder'){
  const body=make(base,()=>H.carriage(i))
  const arm=make(base,()=>boomAt([0,0,.37],[-.014,0,.59],i))
  // At rest the running wheels carry it and the crossing set is raised.
  const cross=make(base,H.crossGear,0,0,CLEAR),jack=make(base,H.crossJack)
  base.parts={body,arm,cross,jack}
 }else if(name==='frame'){
  make(base,()=>H.frame(1))
 }else if(name==='supply'){
  const body=make(base,H.shiplet),legs=[]
  for(let j=0;j<4;j++){
   const mount=group3(base);mount.rotation.z=j*pi/2
   legs.push(make(mount,()=>H.shipletLeg(j),0,.56,.55))
  }
  base.deploy=h=>{for(const leg of legs)leg.rotation.x=-2.41*(1-smooth((h-1)/2.5))}
  base.deploy(0)
  base.parts={body,legs}
 }else if(name==='lander-open'||name==='lander-closed'){
  const hull=make(base,H.ship)
  const hatches=mountHatches(base,make,group3,loc)
  const legs=[]
  for(let s of [-1,1])for(let front of [false,true]){
   const root=make(base,()=>H.leg(s,front),LEGS[front?0:1].x,s*(front?1.414:1.46),front?.885:1.035)
   const shoe=make(root,()=>H.foot(front),0,s*(front?.276:.23),front?-.785:-.935)
   legs.push({root,shoe,s,front})
  }
  const garage=make(base,H.garage),bridge=make(base,H.bridge),guides=make(base,H.bridgeGuides)
  // A starter frame can ride the forward mounts without a traverser.
  const noseDeck=group3(base),traverser=make(noseDeck,H.traverser)
  const furnace=make(base,H.gantry),bed=make(base,H.furnaceBed),hopper=make(base,H.hopper)
  const shutter=Array.from({length:16},()=>make(garage,H.shutter))
  // Rigid nested rails below the tray, with slide shoes on its rear wall.
  const slides=[0,1,2].map(k=>make(base,()=>{
   for(let x of [-1.31,-.69])B(x,0,0,.079,.8,.03,k===1?'a3acb8':'586574')
  }))
  const slideStops=make(garage,()=>{
   for(let x of [-1.31,-.69])B(x,-1.314,.219,.087,.052,.58,'586574')
  })
  const intakeRails=[0,1,2].map(k=>make(base,()=>{
   for(let x of [-3.07,-2.33])B(x,0,0,.065,.87,.037,k===1?'a3acb8':'586574')
  }))
  const intakeJacks=[0,1].map(k=>make(base,()=>{
   for(let x of [-3.07,-2.33])C(x,0,0,.05-.015*k,.281,k?'a3acb8':'586574',8)
  }))

  base.parts={hull,legs,garage,shutter,bridge,noseDeck,furnace,bed,hopper,traverser,guides,slideStops,slides,intakeRails,intakeJacks}
  base.equip=({rails,furnace:oven,sieve})=>{
   bridge.visible=guides.visible=traverser.visible=!!rails
   furnace.visible=bed.visible=!!oven
   hopper.visible=!!sieve
   for(const o of intakeRails)o.visible=!!sieve
   for(const o of intakeJacks)o.visible=!!sieve
  }
  base.deploy=(t,door,retract=0)=>{
   const ramp=(a,b)=>smooth((t-a)/(b-a))
   const unfold=ramp(1.35,3.37),lateral=ramp(5.08,6.44),lower=ramp(6.44,7.22),align=ramp(7.14,7.65)
   for(let {root,shoe,s,front} of legs){
    root.rotation.y=(front?1:-1)*(1-unfold)*pi/2
    shoe.rotation.set(s*(1-unfold)*pi/2,-root.rotation.y,0,'YXZ')
   }
   hatches(t)
   loc(garage,0,2.115*(1-lateral),.48*(1-lower))
   slides.forEach((o,k)=>loc(o,0,.411-(.319+.708*k)*lateral,.351+.03*k))
   intakeRails.forEach((o,k)=>loc(o,0,.04-.56*k*lateral,.398+.037*k))
   intakeJacks.forEach((o,k)=>loc(o,0,.474-1.54*lateral,.41+(.157+k*.193)*lower))
   loc(bridge,0,0,1.172*(1-ramp(6.36,7.16)))
   loc(noseDeck,.24*(1-align),0,.32*(1-align))
   loc(hopper,0,1.54*(1-lateral),-.409*(1-lower))
   shutter.forEach((o,k)=>{
    const u=(k+.5)*.089+1.55*door-1.365,r=.128,a=clamp(u/r,0,pi/2)
    loc(o,BAY.x,-2.9+r*(1-Math.cos(a))+Math.max(0,u-r*pi/2),1.365+Math.min(u,0)+r*Math.sin(a))
    o.rotation.x=-a
   })

   furnace.position.z=-.54*(1-ramp(5.66,6.93))-.89*retract
  }
  const open=name==='lander-open'
  base.deploy(open?9:0,open?1:0)
 }else throw new Error('Unknown assembly '+name)
 base.updateMatrixWorld(true)
 base.meshes=[]
 base.traverse(o=>{if(o.isMesh)base.meshes.push(o)})
 return base
}
