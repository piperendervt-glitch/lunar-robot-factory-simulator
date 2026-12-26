// An equal-link service arm works around the lower flange. All coordinates
// here are relative to the chassis. The elbow folds away from the tube.
import * as T from 'three'
import {box as B,cyl as C,rod as R,tilt} from './mesh.mjs'
import {alloy,edge,rim,dark,steel,both} from './heavy-geometry.mjs'
import {fixture,beacons,tug} from './future-depot.mjs'
import {SENSOR} from './exposure.mjs'
const {PI,sin,cos,hypot,atan2,acos}=Math
const length=3.95,y0=1.75,z0=1.934
export function armAt(p,t){
 const turn=.32*sin(t*.37)-.17
 const y=p.seam.y-p.y-1.64*cos(turn),z=p.seam.z-p.z+1.64*sin(turn)
 const dy=y-y0,dz=z-z0,a=atan2(dz,dy),b=acos(hypot(dy,dz)/(2*length))
 return {shoulder:a+b,elbow:a-b,y,z,active:cos(t*.37)>.03}
}
export function welding(root,kit,plan){
 const p=plan.welder,{cart,move}=tug(root,kit,true)
 cart.name='tube-service'
 cart.position.set(p.x,p.y,p.z)
 // Seat the three axles individually on the surveyed slope.
 for(const part of cart.children)if(part.name==='axle')
  part.position.z+=kit.ground(p.x,p.y+part.position.y)-p.z
 function arm(first){
  return fixture(cart,'arm',kit.mesh(()=>{
   const h=first?.19:.14
   B(0,length/2,0,h*2,length,h*1.71,first?'c68144':alloy,.056)
   for(const s of both){
    R([s*h,.22,-.11],[s*h,length-.21,-.11],.045,dark,8)
    R([s*h,.39,.071],[s*h,2.37,.071],.092,steel,8)
    R([s*h,2.37,.071],[s*h,length-.11,.071],.049,rim,8)
    R([0,0,0],[s*.316,0,0],h*1.54,edge,12)
    R([s*.316,0,0],[s*.361,0,0],h,alloy,12)
   }
   for(let i=0;i<4;i++)B(0,.311+i*.127,0,h*2.05,.055,h*1.81,dark)
   if(!first)tilt([0,length-.43,0],-PI/2,()=>{
    C(0,0,.04,.21,.31,steel,12)
    C(0,0,.26,.12,.22,'b76b45',12)
    C(0,0,.39,.053,.138,dark,10)
   })
  },false))
 }
 const lower=arm(true),upper=arm(false)
 lower.position.set(0,y0,z0)
 const arc=fixture(cart,'arc',new T.Group())
 beacons(arc,[[0,-.12,0]],0xbceaff).multiplyScalar(3.2)
 const spot=fixture(arc,'contact',kit.mesh(()=>C(0,-.065,0,.093,.137,'ffffff',8),false))
 spot.castShadow=spot.receiveShadow=false
 spot.material=new T.MeshBasicMaterial({color:new T.Color(.72,.84,1).multiplyScalar(3*SENSOR)})
 return (eye,frame)=>{
  const d=eye.distanceTo(cart.position)
  cart.visible=d<610
  if(!cart.visible)return
  move(p.y,d)
  const q=armAt(p,frame.time)
  lower.rotation.x=q.shoulder
  upper.position.set(0,y0+length*cos(q.shoulder),z0+length*sin(q.shoulder))
  upper.rotation.x=q.elbow
  lower.castShadow=upper.castShadow=d<155
  arc.position.set(0,q.y,q.z)
  arc.visible=q.active
 }
}
