// Mesh constructors and deployment poses used by both the game and the offline cameras.
import * as T from 'three'
import {geometry,box as B,cyl as C} from './mesh.mjs'
import {LEGS,BAY,clamp} from './sim.mjs'
import * as H from './hardware.mjs'
import {mountHatches} from './hatch-view.mjs'
const pi=Math.PI,smooth=x=>clamp(x)**2*(3-2*clamp(x))
const loc=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);return o}
const add=(p,o,...v)=>{p.add(o);return loc(o,...v)}
const group3=(p,...v)=>add(p,new T.Group(),...v)
// Metalness, roughness and self-emission by paint code. Bare metal reflects the ground and the black sky.
const SURF={e4e7e9:[0,.55,0],a3acb8:[1,.36,0],'586574':[.85,.48,0],'242d38':[.3,.7,0],'111922':[0,.9,0],
 edb84d:[.68,.4,0],f3f1e8:[.04,.8,0],'17202c':[.23,.82,0],'204968':[.48,.13,0],
 ffa128:[1,.3,0],de511b:[0,.5,0],ffd779:[1,.32,0],'74faff':[0,.3,1],'377c94':[0,.5,0],'4de3af':[0,.4,1],
 b77943:[1,.36,0],'194388':[.55,.14,0],'265098':[.55,.14,0],c9cfd3:[.9,.4,0],'8a949d':[1,.4,0],'384351':[.6,.5,0],'454e56':[.8,.5,0]}
export function pack(fn){
 const arr=geometry(fn),n=arr.length/2,p=new Float32Array(n),c=new Float32Array(n),s=new Float32Array(n)
 for(let i=0;i<n;i+=3){
  const hex=((Math.round(arr[2*i+3]*255)<<16)|(Math.round(arr[2*i+4]*255)<<8)|Math.round(arr[2*i+5]*255)).toString(16).padStart(6,'0')
  const m=SURF[hex]||[0,.6,0]
  for(let j=0;j<3;j++){p[i+j]=arr[2*i+j];c[i+j]=arr[2*i+j+3]**2.17;s[i+j]=m[j]}
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3))
 g.setAttribute('surf',new T.BufferAttribute(s,3));g.computeVertexNormals()
 g.setAttribute('dust',new T.BufferAttribute(new Float32Array(n/3),1))
 return g
}

export const scoopAt=b=>H.arm([.29,-.13,.635],b,'de511b',.4,0)
export const boomAt=(a,b,i)=>H.arm(a,b,i?'377c94':'de511b')
export function model(name,material,i=0){
 const base=new T.Group()
 const make=(parent,fn,...v)=>{
  const o=add(parent,new T.Mesh(pack(fn),material),...v)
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
  base.parts={body,arm}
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
  make(garage,()=>{
   for(let x of [-1.31,-.69])B(x,-1.314,.219,.087,.052,.58,'586574')
  })
  const intakeRails=[0,1,2].map(k=>make(base,()=>{
   for(let x of [-3.07,-2.33])B(x,0,0,.065,.87,.037,k===1?'a3acb8':'586574')
  }))
  const intakeJacks=[0,1].map(k=>make(base,()=>{
   for(let x of [-3.07,-2.33])C(x,0,0,.05-.015*k,.281,k?'a3acb8':'586574',8)
  }))

  base.parts={hull,legs,garage,shutter,bridge,noseDeck,furnace,bed,hopper,traverser,guides}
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
