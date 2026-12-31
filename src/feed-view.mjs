import * as T from 'three'
import {box,cyl,rod,group,tilt} from './mesh.mjs'
import {gridMast} from './line-hardware.mjs'
import {wheel} from './worm-shapes.mjs'
import {poleSag} from './mapping-feed.mjs'

const sides=[-1,1],frame='e3e2dc',steel='7f7b74',sleeve='2f3438'
const {sin,cos,PI,hypot}=Math
const upright=(x,y,z,a)=>new T.Matrix4().makeRotationZ(a).setPosition(x,y,z)
function pole(l){
 // A one metre lower stage accepts the existing pair of insulators.
 cyl(0,0,.5,.057,1.02,steel,l?6:16)
 cyl(0,0,.12,.082,.24,frame,l?6:16)
 group([0,0,1],0,()=>gridMast(true,!l))
 if(!l){
  box(.09,0,.75,.14,.23,.28,frame,.012)
  for(const z of [.66,.84])box(.163,0,z,.01,.23,.019,steel)
  rod([.048,0,.84],[.048,0,3.75],.007,sleeve,6)
 }
}
function feeder(l){
 const n=l?8:24
 box(0,0,.315,1.03,.585,.15,frame,.018)
 for(const s of sides){
  for(const x of [-.33,.33]){
   const y=s*.365
   rod([x,0,.28],[x,y,.20],.032,steel,n)
  }
  for(const x of [-.34,.34])rod([x,s*.254,.39],[0,s*.254,.755],.027,frame,n)
  rod([0,s*.22,.755],[0,s*.296,.755],.049,steel,n)
 }
}
function feedDrum(l){
 const n=l?8:24
 tilt([0,0,0],PI/2,()=>{
  cyl(0,0,0,.292,.405,sleeve,n)
  for(const s of sides)cyl(0,0,s*.212,.344,.018,steel,n)
  if(l)return
  for(let i=-11;i<=11;i++)cyl(0,0,i*.017,.295,.014,'484d50',n)
  for(let j=0;j<6;j++)group([0,0,0],j*PI/3,()=>{
   for(const s of sides)box(.18,0,.225*s,.268,.029,.008,frame)
  })
 })
}
export const feedShapes={pole,feeder,feedDrum,feedWheel:l=>wheel(l?2:1,true),
 wire:()=>cyl(0,0,.5,1,1,sleeve,6),
 anchor:()=>cyl(0,0,.09,.052,.18,steel,8),
 terminal:()=>{
  box(0,0,.089,.29,.34,.178,frame,.02)
  for(const s of sides)cyl(0,.085*s,.18,.038,.032,sleeve,8)
 }}

// Fit the platform through all four contacts. Independent suspension
// takes up the remaining twist at a crater rim.
function cart(f,h,put){
 const {x,y,a=0,s=0,phase}=f.rig,c=cos(a),b=sin(a)
 let z=0,grade=0,bank=0
 for(const i of sides)for(const j of sides){
  const k=h(x+c*.33*i-b*.365*j,y+b*.33*i+c*.365*j)
  z+=k/4
  grade+=i*k/1.32
  bank+=j*k/1.46
 }
 const X=new T.Vector3(c,b,grade).normalize()
 const Z=new T.Vector3(b*bank-c*grade,-c*bank-b*grade,1).normalize()
 const Y=new T.Vector3().crossVectors(Z,X)
 const base=new T.Matrix4().makeBasis(X,Y,Z).setPosition(x,y,z)
 put('feeder',0,base)
 const drum=base.clone().multiply(new T.Matrix4().makeTranslation(0,0,.755))
 put('feedDrum',0,drum.multiply(new T.Matrix4().makeRotationY(f.built/.295)))
 const roll=(phase==='return'||phase==='reload'?-s:s)/.2
 for(const i of sides)for(const j of sides){
  const p=new T.Vector3(.33*i,.365*j,0).applyMatrix4(base)
  p.z=h(p.x,p.y)
  p.addScaledVector(Z,.2)
  const turn=base.clone().setPosition(p).multiply(new T.Matrix4().makeRotationY(roll))
  if(j<0)turn.multiply(new T.Matrix4().makeRotationX(PI))
  put('feedWheel',0,turn)
 }
}

// Each span hangs from the actual attachment points, including fallen
// masts. The parabolic sag uses the horizontal span, 0.1 kg/m and 100 N.
export function feedGeometry(f,h,put,along){
 const {points,posts=[],built}=f
 if(!points?.length)return
 const wire=(a,b,r=.005)=>{
  if(hypot(...a.map((x,i)=>b[i]-x))>1e-6)put('wire',0,along(a,b,r))
 }
 if(f.method==='poles'){
  let prev
  for(const [i,p] of posts.entries()){
   const {x,y}=p,z=h(x,y)
   const a=posts[i+1]||p,b=posts[i-1]||points[0]
   const az=Math.atan2(a.y-b.y,a.x-b.x)
   const base=upright(x,y,z,az)
   if(p.down)base.multiply(new T.Matrix4().makeRotationY(PI/2)).setPosition(x,y,z+.08)
   put('pole',0,base)
   if(p.stayed&&!p.down)for(const side of sides){
    const u=x-side*1.8*sin(az),v=y+side*1.8*cos(az),k=h(u,v)
    put('anchor',0,upright(u,v,k,az))
    wire([u,v,k+.15],[x,y,z+3.51],.006)
   }
   const ends=sides.map(side=>new T.Vector3(0,.225*side,4).applyMatrix4(base).toArray())
   if(prev&&p.s<=built+1e-6){
    const d=p.s-prev.s,sag=poleSag(d),n=2*Math.max(1,Math.ceil(d/4))
    for(let side=0;side<2;side++){
     const a=prev.ends[side],b=ends[side]
     let q=a
     for(let k=1;k<=n;k++){
      const u=k/n,v=a.map((x,j)=>x+u*(b[j]-x))
      v[2]-=4*sag*u*(1-u)
      if(p.down||prev.down)v[2]=Math.max(v[2],h(v[0],v[1])+.015)
      wire(q,v)
      q=v
     }
    }
   }
   prev={...p,ends}
  }
  return
 }
 if(!(built>0))return
 for(const p of [points[0],points.at(-1)])if(p.s<=built+1e-6)
  put('terminal',0,upright(p.x,p.y,h(p.x,p.y),0))
 if(f.method==='buried')return
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=Math.min(b.s,built)-a.s
  if(!(length>0))continue
  let p=[a.x,a.y,h(a.x,a.y)+.011]
  for(let j=1,n=Math.ceil(length/.25);j<=n;j++){
   const u=j/n*length/(b.s-a.s)
   const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u
   const q=[x,y,h(x,y)+.011]
   wire(p,q,.009)
   p=q
  }
 }
}

// Keep the installed sections between frames. A returning cart can move
// independently without re-sampling kilometres of finished cable.
export function feedView(){
 const cache=new Map()
 return (w,h,put,along,origin)=>{
  const feeds=w?.mapping?.feeds||[]
  for(const id of cache.keys())if(!feeds.some(f=>f.id===id))cache.delete(id)
  for(const f of feeds){
   const t=w.terrain,stamp=JSON.stringify([origin?.x,origin?.y,f.method,f.built,f.points,
    f.posts?.map(({s,down,stayed})=>[s,down,stayed]),t.rev,t.rough,t.workRev])
   let record=cache.get(f.id)
   if(record?.stamp!==stamp){
    const parts=[]
    feedGeometry(f,h,(...part)=>parts.push(part),along)
    cache.set(f.id,record={parts,stamp})
   }
   for(const part of record.parts)put(...part)
   if(f.rig&&(!f.ready||f.rig.phase==='return'))cart(f,h,put)
  }
 }
}
