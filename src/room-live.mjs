// A baked room that stands in the base itself, so that one looks out of its
// windows at the Moon as it is now. It may be turned, and may move: the
// cabin of the shuttle comes down with its passengers.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {SENSOR} from './exposure.mjs'
import {sleeves as spans,hall,tube} from './arrival-spec.mjs'
import {roomGround,liner} from './room-view.mjs'
import {visitorLight,openGround} from './room-dome.mjs'
import {sleeves,sleeve} from './trial-doors.mjs'

const LUX=SENSOR/136000
// Static signs bend with their mount, just like the four altimeters.
// Use the centre of the plaque and the same support as room-view's lining().
const ramp=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
export function cabinMount({x,y,z}){
 return ramp(4.2,4.4,Math.hypot(x,y))*ramp(.08,.43,z)*(1-ramp(2.02,2.35,z))
}
// Narrow recessed diffusers beside the carpet and on the steel rim.
// Separate strips stop short of each sliding joint. All in room metres,
// with the same depth test and exposure as the destination signs.
export function bridgeLights(){
 const parts=[]
 const strip=(x,a,b)=>parts.push(new T.PlaneGeometry(.04,b-a).translate(x,(a+b)/2,.004))
 for(const side of [-1,1]){
  let start=2.4
  for(const span of spans){
   strip(side*.77,start,span.y1-.12)
   start=span.y1+.12
  }
  strip(side*.77,hall.y0+.12,hall.y1-.4)
  strip(side*.77,tube.y0-.2,tube.y1-.8)
 }
 const angle=Math.asin((tube.axis-.06)/(tube.r+.05))
 parts.push(new T.RingGeometry(tube.r+.01,tube.r+.05,72,1,-angle,Math.PI+2*angle)
  .rotateX(Math.PI/2).translate(0,tube.y0-.356,tube.axis))
 const color=new T.Color(.43,1,.85).multiplyScalar(90*LUX)
 return new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({color,toneMapped:false}))
}

// at(): {x,y,z,yaw} of the room's own origin in metres of the base.
// doors: [{name,to,from,rails,spawn}] in the room's axes. to is a door of
// another room, or null for the Moon outside.
export function liveRoom(model,{at,doors,share=.5}){
 const {root,mesh,uniforms,room}=model,home=roomGround(room),sh=new Float32Array(12)
 const attached=mesh.name==='cabin'?model.pictures.map(({p,mesh})=>({p,mesh,k:cabinMount(p)})).filter(q=>q.k):[]
 const grip=sleeves(doors.flatMap(d=>d.rails),.5,.03);root.add(grip)
 const hatch=doors.find(d=>d.from==='tube')
 const path=hatch&&bridgeLights()
 if(path){
  // Return both ends of each luminous grip to the hatch skin.
  const mounts=hatch.rails.flatMap(([x,y,z])=>[-.24,.24].map(dz=>
   new T.BoxGeometry(.04,.36,.04).translate(x,y+.18,z+dz)))
  grip.geometry=mergeGeometries([grip.geometry,...mounts])
  root.add(path)
 }
 const cast=mesh.customDepthMaterial=new T.ShaderMaterial({uniforms:{lo:uniforms.lo,size:uniforms.size,flex:uniforms.flex},side:T.DoubleSide,
  vertexShader:liner+'uniform vec3 lo;uniform float size;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(lining(lo+position*size),1.);}',
  fragmentShader:'#include <packing>\nvoid main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}'})
 mesh.castShadow=true
 let p=at(),c=1,s=0,view=null
 const out=(x,y,z)=>[p.x+c*x-s*y,p.y+s*x+c*y,p.z+z]
 const into=(x,y,z)=>{const a=x-p.x,b=y-p.y;return [c*a+s*b,c*b-s*a,z-p.z]}
 function place(){
  p=at();c=Math.cos(p.yaw);s=Math.sin(p.yaw)
  root.position.set(p.x,p.y,p.z);root.rotation.z=p.yaw
  uniforms.place.value.set(p.x,p.y,p.z);uniforms.turn.value.set(c,s)
 }
 const ground={
  support(x,y,z){const h=home.support(...into(x,y,z));return h===null?null:h+p.z},
  solid:(x,y,z,r)=>home.solid(...into(x,y,z),r)}
 return {room,model,ground,light:{key:room.key,share:room.share},into,out,
  // Doors in metres of the base, for as long as the room stands still.
  get exits(){place();return doors.map(d=>({...d,rails:d.rails.map(([x,y,z])=>out(x,y,z))}))},
  door(from){
   place()
   const q=doors.find(d=>d.from===from)?.spawn||room.door,[x,y,z]=out(q.x,q.y,0)
   return {x,y,z,yaw:q.yaw+p.yaw}
  },
  *prepare(next,job){
   const {renderer,detector}=next.host
   if(job){
    // Like the dome, use the exterior light rig without putting the
    // room in the landscape. The first solid group casts its back face.
    const rig=new T.Scene()
    next.scene.traverseVisible(o=>{if(o.isLight)rig.children.push(o)})
    cast.side=T.BackSide
    job.collect(rig,new T.PerspectiveCamera(),detector.hdr,[...root.children,new T.Mesh(mesh.geometry,cast)])
    return
   }
   if(!uniforms.mirror.value){
    root.position.set(0,0,0);root.rotation.z=0;uniforms.place.value.set(0,0,0);uniforms.turn.value.set(1,0)
    model.reflect(new T.Scene());root.removeFromParent();yield
   }
   if(!renderer.xr.isPresenting&&renderer.extensions.has('KHR_parallel_shader_compile')){
    let done=false
    const old=renderer.getRenderTarget()
    renderer.setRenderTarget(detector.hdr)
    renderer.compileAsync(root,next.host.camera||new T.PerspectiveCamera(),next.scene).then(()=>{done=true},()=>{done=true})
    renderer.setRenderTarget(old)
    while(!done)yield
   }
  },
  enter(next){
   this.leave();view=next;place();view.scene.add(root)
   // A cached cabin may be starting another flight at time zero.
   for(const q of model.pictures)q.next=0
  },
  leave(){
   root.removeFromParent();view=null
   for(const v of visitorLight.value)v.set(0,0,0)
   openGround.value=1
  },
  update(u,time){
   place()
   if(mesh.name==='cabin'){
    const flex=u.frame.arrival?.p.flex??0
    if(flex!==uniforms.flex.value){
     uniforms.flex.value=flex
     for(const {p,mesh,k} of attached){
      mesh.position.z=p.z+k*flex
      mesh.updateMatrix()
      mesh.material.uniforms.at.value.copy(mesh.matrix)
     }
    }
   }
   const e=u.walker.w.crew.eva,seat=e.phase==='seat',eye=seat&&u.frame.eye
   const [x,y,z]=seat?into(eye[0],eye[1],eye[2]-1.3):into(e.x,e.y,e.z),q=uniforms.body.value
   if(seat)for(const [i,[h,r]] of [[1.2,.22],[.9,.26],[.6,.24],[.4,.2]].entries())q[i].set(x,y,z+h,r)
   else for(const [i,[h,r]] of [[1.45,.24],[1,.27],[.55,.19],[.16,.17]].entries())q[i].set(x,y,z+h,r)
   model.update(time)
   model.lightAt([x,y,z+1.2],sh)
   openGround.value=share
   const [k,X,Y,Z]=visitorLight.value
   k.set(sh[0],sh[1],sh[2]).multiplyScalar(LUX*.886227)
   Z.set(sh[6],sh[7],sh[8]).multiplyScalar(LUX*1.023328)
   for(let i=0;i<3;i++){
    const a=sh[9+i]*LUX*1.023328,b=sh[3+i]*LUX*1.023328
    X.setComponent(i,c*a-s*b);Y.setComponent(i,s*a+c*b)
   }
   grip.visible=!seat
   grip.material.color.copy(sleeve(time,Math.min(900,12*room.key)))
  },
  dispose(){
   this.leave();cast.dispose()
   for(const o of [grip,path])if(o){o.geometry.dispose();o.material.dispose()}
   model.dispose()
  }}
}
