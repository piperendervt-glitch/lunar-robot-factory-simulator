// Four local projections, shared by both eyes. The broad light pool is
// integrated once in ground coordinates. Only the obstruction footprints
// on the four nearest lit patches have to change as the vehicles move.
import * as T from 'three'
import {crewAt,bootAt,bootRise,walkingPath} from './future-crew.mjs'
import {SENSOR} from './exposure.mjs'
import {rideDuration} from './future-ride.mjs'
import {trainAt} from './future-rail.mjs'
import {truckAt} from './future-haul.mjs'
import {roverAt} from './future-machine-spec.mjs'
const {abs,hypot,cos,sin}=Math
export function streetlights(plan,kit){
 const material=kit.terrain,compile=material.onBeforeCompile
 const cross=plan.lamps[0]
 const positions=Array.from({length:4},()=>new T.Vector3(1e5,1e5,0))
 const walkers=Array.from({length:10},()=>new T.Vector4(1e5,1e5,1e5,1e5))
 const soles=Array.from({length:4},()=>new T.Vector4(1e5,1e5,1e5,1e5))
 const lift=new T.Vector4(),path=walkingPath(plan)
 const canvas=document.createElement('canvas')
 const span=256
 canvas.width=canvas.height=2*span
 const ctx=canvas.getContext('2d'),mask=new T.CanvasTexture(canvas)
 mask.generateMipmaps=mask.flipY=false
 mask.minFilter=mask.magFilter=T.LinearFilter
 material.onBeforeCompile=shader=>{
  compile(shader)
  Object.assign(shader.uniforms,{streetMask:{value:mask},streetXY:{value:positions},walkers:{value:walkers}})
  Object.assign(shader.uniforms,{soles:{value:soles},lift:{value:lift}})
  // The photographic soil fills the fragment sampler budget. Use the
  // spare channel of the road-distance field and the near grid for shadows.
  shader.vertexShader='varying float masked; uniform vec3 streetXY[4]; uniform sampler2D streetMask;\n'+shader.vertexShader
   .replace('#include <fog_vertex>',`$&
    masked=0.;
    for(int j=0;j<4;j++){
     vec2 d=vWorld.xy-streetXY[j].xy;
     if(dot(d,d)<400.){
      vec2 uv=(d+20.)/40.;
      float occ=textureLod(streetMask,.5*(uv+vec2(j%2,j/2)),0.).a;
      float cover=smoothstep(0.,streetXY[j].z>.5?13.5:20.,length(d));
      masked+=occ*.627*(1.-cover)/(1.+.00085*dot(d,d));
     }
    }`)
  shader.fragmentShader=`varying float masked;
   #ifdef BROAD_BANKS
    uniform vec4 walkers[10],soles[4],lift;
    float legShade(vec2 p,vec4 ends,float radius,float blur){
     vec2 v=ends.zw-ends.xy,d=p-ends.xy;
     float k=clamp(dot(d,v)/max(.0001,dot(v,v)),0.,1.);
     float penumbra=mix(.009,blur,k);
     return smoothstep(radius-penumbra,radius+penumbra,length(d-k*v));
    }
    // The tread is 160 x 306 mm with a rounded toe, 52 mm ahead
    // of the ankle. Early steps have compacted the loose top layer.
    float pressedSole(vec2 d,float pixel){
     vec2 q=abs(d)-vec2(.088,.015);
     float edge=length(max(q,vec2(0.)))-.065;
     float mark=1.-smoothstep(-pixel,pixel,edge);
     float rib=cos(d.x*506.7)*(1.-smoothstep(.002,.006,pixel));
     float displaced=1.-smoothstep(.005,pixel+.019,abs(edge-.012));
     return 1.-mark*(.24+.07*rib)+.083*displaced;
    }
    float bootTrail(vec2 p,float side,float pixel){
     vec2 u=vec2(${path.u.toFixed(5)},${path.v.toFixed(5)}),v=vec2(u.y,-u.x);
     float along=dot(p,u),n=round(along/${path.step});
     if(n<0.||n>${path.count.toFixed(1)})return 1.;
     vec2 d=vec2(along-n*${path.step},dot(p,v));
     vec2 shift=vec2(.070,.128*side*(1.-2.*mod(n,2.)));
     return min(pressedSole(d-shift,pixel),pressedSole(d+shift,pixel));
    }
    float soleAccess(vec2 p,vec4 ends,float h){
     vec2 v=ends.zw-ends.xy,d=p-ends.xy;
     float k=clamp(dot(d,v)/max(.0001,dot(v,v)),0.,1.);
     vec2 r=d-k*v;
     // Projected solid angle of the tread falls with distance from
     // the raised sole. At contact the soil immediately below is dark.
     return 1.-.013/(.013+dot(r,r)+h*h);
    }
   #endif
   `+shader.fragmentShader
   .replace('#include <aomap_fragment>',`$&
    float flood=max(0.,fieldPower-masked);
    // Match the low-phase response of the other incident rays on soil.
    // A narrower pedestrian beam concentrates the same flux.
    vec2 toCross=vWorld.xy-vec2(${cross.x+cross.aimX}.,${cross.y+cross.aimY}.);
    float task=1.-smoothstep(0.,13.5,length(toCross));
    #ifdef BROAD_BANKS
     // At the crossing a boot is narrower than one texel in the
     // general street mask. Resolve each projected leg on the soil.
     float printPitch=max(.003,length(fwidth(vWorld.xy))*.65);
     if(task>0.){
      vec2 p=vWorld.xy;
      float pressed=1.;
      if(printPitch<.095){
       pressed=bootTrail(p-vec2(${path.starts[0]}),-1.,printPitch)
        *bootTrail(p-vec2(${path.starts[1]}),1.,printPitch);
       pressed=mix(pressed,1.,smoothstep(.042,.095,printPitch));
      }
      for(int j=0;j<10;j+=5){
       if(distance(p,walkers[j+2].xy)>2.1)continue;
       int a=2*(j/5);
       pressed*=min(soleAccess(p,soles[a],lift[a]),soleAccess(p,soles[a+1],lift[a+1]));
       float feet=min(legShade(p,walkers[j],.113,.045),legShade(p,walkers[j+1],.113,.045));
       float body=min(legShade(p,walkers[j+2],.346,.11),legShade(p,walkers[j+3],.237,.15));
       flood*=min(min(feet,body),legShade(p,walkers[j+4],.139,.066));
      }
      reflectedLight.indirectDiffuse*=pressed;
      reflectedLight.directDiffuse*=pressed;
      flood*=pressed;
     }
    #endif
    vec3 viewNormal=normalize(vNormal);
    float grainGain=2./(1.+abs(dot(viewNormal,normalize(vViewPosition))));
    reflectedLight.directDiffuse+=material.diffuseColor*vec3(.995,1.,1.008)*(1.+1.56*task)*
     (grainGain*flood*${(SENSOR*5000/136000*255/160/Math.PI).toFixed(4)});

   `)
 }
 const hallLight=kit.baseLighting
 let close=[],last='',lights=[],maskFrame
 kit.baseLighting=(eye,t,aim)=>hallLight(eye,t,aim)||kit.street(eye,aim)
 kit.street=(eye,aim)=>{
  if(!lights.length)return false
  // The closest three jobs also use full direct shading on the vehicles.
  for(let i=0;i<3;i++){
   const a=lights[i]
   aim(i,kit.lock,a.x-kit.lock.position.x,a.y-kit.lock.position.y,a.z+12.8-kit.lock.position.z,
    a.x+(a.aimX||0)-kit.lock.position.x,a.y+(a.aimY||0)-kit.lock.position.y,a.z-kit.lock.position.z,0xfffdfa,a.aimY?9.5:7.4,a.aimY?.48:1.05,31)
  }
  return true
 }
 function cast(p,w,l,height,a,person=false){
  const dx=p.x-a.x,dy=p.y-a.y
  if(abs(dx)>21||abs(dy)>21)return
  const reach=height/(a.height-height)
  ctx.save();ctx.translate(dx,dy)
  ctx.rotate(p.yaw||0)
  const count=person?10:3
  for(let i=0;i<=count;i++){
   const h=reach*i/count,u=1+h
   const yaw=p.yaw||0
   const x=h*(dx*cos(yaw)+dy*sin(yaw)),y=h*(dy*cos(yaw)-dx*sin(yaw))
   if(person){
    ctx.beginPath();ctx.ellipse(x,y,.32*u,.39*u,0,0,2*Math.PI);ctx.fill()
   }else ctx.fillRect(x-l*u/2,y-w*u/2,l*u,w*u)
  }
  ctx.restore()
 }
 function pedestrian(q){
  const j=q.side>0?5:0,bounce=bootRise(q)
  const point=(p,h,lateral=0,forward=0)=>{
   const x=p.x+lateral*sin(q.yaw)+forward*cos(q.yaw)
   const y=p.y-lateral*cos(q.yaw)+forward*sin(q.yaw)
   const r=h/(cross.z+12.8-q.z-h)
   return [x+r*(x-cross.x),y+r*(y-cross.y)]
  }
  for(const s of [-1,1]){
   const foot=bootAt(q,s),rise=bounce+foot.swing,k=s>0?1:0,i=(j?2:0)+k
   soles[i].set(...point(foot,0,0,-.025),...point(foot,0,0,.129))
   lift.setComponent(i,rise)
   walkers[j+k].set(...point(foot,rise,0,.051),...point(q,.82+bounce,s*.128))
  }
  walkers[j+2].set(...point(q,.825+bounce),...point(q,1.251+bounce,0,.078))
  walkers[j+3].set(...point(q,1.25+bounce,0,.085),...point(q,1.57+bounce,0,.192))
  walkers[j+4].set(...point(q,.335+bounce,.49*q.side,-.078),...point(q,.745+bounce,.49*q.side,.097))
 }
 return (eye,frame,g)=>{
  const patch=Math.floor(eye.x/5)+'/'+Math.floor(eye.y/5)
  if(last!==patch){
   last=patch;maskFrame=undefined
   const d=p=>hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)
   close=plan.lamps.slice().sort((a,b)=>d(a)-d(b)).slice(0,4)
   lights=d(close[0])<78?close:[]
   positions.forEach((p,i)=>{
    const a=close[i]
    if(lights.length)p.set(a.x+(a.aimX||0),a.y+(a.aimY||0),+(a===cross))
    else p.set(1e5,1e5,0)
   })
  }
  if(!lights.length)return
  // In the headset a train moves 6 cm per mask step, less than half
  // of a texel. Only quantize the ground projection, never the vehicle.
  const id=g.tourVR?Math.floor(frame.elapsed*36):undefined
  if(id!==undefined&&id===maskFrame)return
  maskFrame=id
  const t=(id===undefined?frame.elapsed:id/36)-rideDuration(),train=trainAt(plan,t),walk=crewAt(plan,t),van=truckAt(plan,t)
  ctx.clearRect(0,0,2*span,2*span)
  for(const [i,a] of lights.entries()){
   ctx.save()
   ctx.translate((i%2+.5)*span,((i>>1)+.5)*span)
   ctx.scale(span/40,span/40)
   ctx.beginPath();ctx.arc(0,0,20,0,2*Math.PI);ctx.clip()
   ctx.translate(-(a.aimX||0),-(a.aimY||0))
   cast(a,1.09,1.21,6.5,a)
   cast(plan.welder,4.74,3.12,1.95,a)
   for(const q of walk){
    if(a===cross&&!q.pair&&material.defines.BROAD_BANKS)pedestrian(q)
    else cast(q,.6,.55,1.8,a,true)
   }
   for(const q of frame.column)cast(q,3.6,7,2.61,a)
   for(const q of train)cast(q,2.68,5.9,2.05,a)
   for(const q of plan.rovers)cast(q===plan.rovers[0]?roverAt(plan,t):q,4.4,5.9,4.1,a)
   for(const q of [frame.car,frame.lead])cast(q,2.26,3.7,1.43,a)
   cast(van,3.2,6.2,3.3,a)
   ctx.restore()
  }
  mask.needsUpdate=true
 }
}
