// Which parts of the lower hemisphere can a fitting see? The survey of
// illuminated soil is in world space. These silhouettes turn with each
// vehicle and mask only that return, never the direct Sun or the lamps.
import * as T from 'three'
import {rasterize} from './projection.mjs'

const sides=[-1,1],size=112,count=20
const silhouettes=new Map(),bakes=new Map()
function project(type,stations){
 const root=new T.Group(),car=type==='car',dig=type==='excavator'
 const box=(x,y,z,l,w,h)=>root.add(new T.Mesh(new T.BoxGeometry(l,w,h)).translateX(x).translateY(y).translateZ(z))
 const drum=(x,y,z,r,w)=>root.add(new T.Mesh(new T.CylinderGeometry(r,r,w,16)).translateX(x).translateY(y).translateZ(z))
 if(car){
  box(0,0,.488,3.97,1.31,.20)
  box(1.65,0,.89,.71,1.43,.68)
  box(-1.87,0,1.09,.41,1.39,.91)
  for(const s of sides){
   const front=s>0,h=front?.72:.92
   box(s*.45,0,h-.057,.89,1.91,.086)
   box(s*1.12,0,h-.06,.52,1.58,.078)
   for(const d of sides){
    drum(s*1.55,d*1.075,.55,.52,.34)
   }
  }
  for(const [i,[x,y]] of stations.entries()){
   const h=i<2?.72:.92
   box(x,y,h+.188,.38,.39,.37)
   box(x,y,h+.399,.45,.55,.071)
   if(i!==2)box(x-.536,y,h+.82,.03,.54,.35)
  }
 }else if(dig){
  box(0,0,1.09,4.39,2.6,.56)
  box(0,0,1.76,4.32,2.26,.68)
  for(const s of sides){
   drum(4.05*s,0,1.48,.82,3.44)
   for(const d of sides)drum(s*1.65,d*1.85,1.1,1.02,.677)
  }
 }else{
  box(0,0,.591,6,2.21,.31)
  box(0,0,1.29,5.08,1.91,1)
  for(const s of sides)for(const d of sides)drum(s*1.78,d*.899,.335,.32,.139)
 }
 const span=car?6.2:dig?11.7:7.6,center=[0,0,car?1.28:1.46]
 return Array.from({length:count},(_,i)=>{
  const h=-(i+.5)/count,r=Math.sqrt(1-h*h),a=i*2.39996323,c=Math.cos(a),s=Math.sin(a)
  const normal=[c*r,s*r,h],right=[-s,c,0],up=[-c*h,-s*h,r]
  const {depth}=rasterize(root,{normal,right,up,center,span,near:0,far:span},size)
  return {normal,right,up,depth,span,center}
 })
}

// Average over three positions on the rolling circle so the occlusion
// of an inward-facing bearing is independent of its initial wheel phase.
function bearing(type,i){
 const m=new T.Matrix4().makeRotationY(i*2*Math.PI/3)
 if(type==='rail')return m.setPosition(1.78,0,.335)
 m.multiply(new T.Matrix4().makeRotationX(-Math.PI/2))
 return type==='car'?m.setPosition(1.55,1.075,.55):m.setPosition(1.65,1.85,1.1)
}
export function access(g,type,part,stations){
 const {position,normal}=g.attributes,p=position.array,n=normal.array
 const key=type+part+position.count
 let data=bakes.get(key)
 if(!data){
  if(!silhouettes.has(type))silhouettes.set(type,project(type,stations))
  const total=new Float32Array(position.count),hidden=new Float32Array(position.count)
  const rolling=part==='wheel'
  for(let k=0;k<(rolling?3:1);k++){
   const m=(rolling?bearing(type,k):new T.Matrix4()).elements
   for(const {normal,right,up,depth,span,center} of silhouettes.get(type)){
    const row=([a,b,c])=>{
     const dot=i=>a*m[i]+b*m[i+1]+c*m[i+2]
     return [dot(0),dot(4),dot(8),dot(12)-c*center[2]]
    }
    const [u,v,w,d]=row(right),[l,b,h,e]=row(up),[a,f,c,t]=row(normal)
    const scale=size/span
    for(let i=0,j=0;i<p.length;i+=3,j++){
     const weight=a*n[i]+f*n[i+1]+c*n[i+2]
     if(weight<=0)continue
     total[j]+=weight
     const x=p[i],y=p[i+1],z=p[i+2]
     const r=Math.floor(size/2+(u*x+v*y+w*z+d)*scale)
     const q=Math.floor(size/2-(l*x+b*y+h*z+e)*scale)
     // One texel along the face normal suppresses grazing self-hits.
     const dist=.5-(a*x+f*y+c*z+t)/span
     if((dist-depth[q*size+r])*size*weight>1)hidden[j]+=weight
    }
   }
  }
  data=new Uint8Array(position.count*2).fill(255)
  for(let j=0;j<position.count;j++)if(total[j])data[2*j+1]=Math.round(255*(1-hidden[j]/total[j]))
  bakes.set(key,data)
 }
 const mask=new T.BufferAttribute(data,2,true)
 g.setAttribute('visibility',mask)
 g.setAttribute('stowed',mask)
}
