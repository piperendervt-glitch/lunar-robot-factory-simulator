// Four local projections, shared by both eyes. The broad light pool is
// integrated once in ground coordinates. Only the obstruction footprints
// on the four nearest lit patches have to change as the vehicles move.
import * as T from 'three'
import {crewAt,bootAt,hipOffset} from './future-crew.mjs'
import {futureGround} from './future-plan.mjs'
import {suitFit} from './suit-model.mjs'
import {scanLevel} from './scan-assets.mjs'
import {SENSOR} from './exposure.mjs'
import {rideDuration} from './future-ride.mjs'
import {trainAt} from './future-rail.mjs'
import {truckAt} from './future-haul.mjs'
import {roverAt} from './future-machine-spec.mjs'
const {abs,hypot,cos,sin}=Math

// All four entrances use the same optics. Luminous flux (lm) at 100 lm/W,
// tint normalised to unit luminance, and the emitting cylindrical band.
function marker(watts,r,h,colour){
 const y=.2126*colour[0]+.7152*colour[1]+.0722*colour[2]
 const lumens=100*watts
 return {watts,r,h,lumens,tint:colour.map(c=>c/y),cd:lumens/(2*Math.PI**2*r*h)}
}
export const rimLight=marker(150,.426,.49,[.004,1,.13])
export const taxiLight=marker(24,.14,.21,[.003,.105,1])
export const taxi={x:4.8,start:63,step:6,count:10,height:.58}
export function padMarkers(p,ground){
 const rim=[],lane=[]
 for(let i=0;i<p.lamps;i++){
  const a=2*Math.PI*(i+.5)/p.lamps
  rim.push([p.bermRadius*cos(a),p.bermRadius*sin(a),p.berm+1.8])
 }
 for(const x of [-taxi.x,taxi.x])for(let i=0;i<taxi.count;i++){
  const y=-taxi.start-i*taxi.step+(p.turnout&&x<0?(i===3?1.5:i===4?-1.5:0):0)
  lane.push([x,y,ground(x+p.x,y+p.y)-p.z+taxi.height])
 }
 return {rim,lane}
}

// The active apron has a bank on each radial line just beyond the
// pavement. The three reflectors aim at radii 0, 33 and 54 m. Each
// cosine lobe integrates to the rated flux over its forward hemisphere.
// The outer spots peak just below 32 klx. Reserve 32,640 lx per byte.
export const floodWatts=2000,luxStep=128
const banks=new WeakMap()
export function landingFlood(p){
 if(banks.has(p))return banks.get(p)
 const r=p.diameter/2+3,z=13.5
 const poles=Array.from({length:p.lamps},(_,j)=>{
  const a=2*Math.PI*(j+.5)/p.lamps
  return {a,x:r*cos(a),y:r*sin(a),z}
 })
 const beams=[[4,0,128],[6,33,32],[6,54,32]].map(([count,aim,n])=>{
  const slope=Math.atan2(z,r-aim)
  const candela=150*floodWatts*count*(n+1)/(2*Math.PI)
  return {count,aim,n,slope,candela,along:cos(slope)/r,down:sin(slope)*z}
 })
 const watts=poles.length*floodWatts*beams.reduce((a,b)=>a+b.count,0)
 function lux(x,y){
  let E=0
  for(const pole of poles){
   const dx=pole.x-x,dy=pole.y-y,d2=dx*dx+dy*dy+z*z
   const inv=1/Math.sqrt(d2),inward=dx*pole.x+dy*pole.y
   for(const b of beams){
    const u=(inward*b.along+b.down)*inv
    if(u>0)E+=b.candela*u**b.n*z*inv/d2
   }
  }
  return E
 }
 // Reuse one octant of the twelve-fold symmetric pattern. Direct
 // light and its return share the 1 m samples in the street map.
 const reach=p.diameter/2+10,row=reach+1,bytes=new Uint8Array(row*row)
 for(let i=0;i<=reach;i++)for(let j=0;j<=i;j++){
  const radius=Math.sqrt(i*i+j*j)
  if(radius>=reach)continue
  const taper=Math.min(1,(reach-radius)/6)
  bytes[i*row+j]=Math.min(255,Math.round(lux(i,j)*taper*taper*(3-2*taper)/luxStep))
 }
 function sample(x,y){
  x=abs(x);y=abs(y)
  return bytes[x>=y?x*row+y:y*row+x]
 }
 const bank={poles,beams,watts,lux,reach,sample}
 banks.set(p,bank)
 return bank
}

// The ship and cargo move through the fixed beams. Pack each set of
// four mirror-image towers into one vector; never sample this lighting
// on the terrain, where the horizontal projection is already baked.
export function cargoLighting(p){
 const {poles,beams}=landingFlood(p)
 const quarter=poles.slice(0,poles.length/4)
 const f=x=>x.toFixed(8)
 const locations=quarter.map(q=>'vec2('+f(q.x)+','+f(q.y)+')').join()
 const lobes=beams.map(b=>`
    axial=(inward*${f(b.along)}+dz*${f(sin(b.slope))})*inv;
    candela+=${f(b.candela*SENSOR/136000)}*pow(clamp(axial,0.,1.),vec4(${b.n}.));`).join('')
 return `{
  vec3 equipment=pos-vec3(${f(p.x)},${f(p.y)},${f(p.z)});
  float radius2=dot(equipment.xy,equipment.xy);
  if(radius2<3600.&&equipment.z>-.01&&equipment.z<38.){
   const vec2 tower[${quarter.length}]=vec2[${quarter.length}](${locations});
   float dz=${f(poles[0].z)}-equipment.z;
   vec4 incidentFlux=vec4(0.);
   for(int i=0;i<${quarter.length};i++){
    vec4 a=tower[i].x*vec4(1.,1.,-1.,-1.);
    vec4 b=tower[i].y*vec4(1.,-1.,1.,-1.);
    vec4 dx=a-equipment.x,dy=b-equipment.y;
    vec4 inv=inversesqrt(dx*dx+dy*dy+dz*dz);
    vec4 inward=dx*a+dy*b,axial,candela=vec4(0.);
    ${lobes}
    incidentFlux+=max(dx*N.x+dy*N.y+dz*N.z,0.)*candela*inv*inv*inv;
   }
   skyReturn.rgb+=vec3(.995,1.,1.008)*dot(incidentFlux,vec4(1.))*
    (1.-smoothstep(2500.,3600.,radius2))*(1.-smoothstep(26.,38.,equipment.z));
  }
 }`
}

// The nearest lens supplies the grazing spill. At 6 m and 39 m pitch
// respectively the omitted neighbours contribute only weak tails.
export function markerPools(p){
 const beam=light=>'vec3('+light.tint.map(c=>(c*light.lumens*SENSOR/(4*Math.PI**2*136000)).toFixed(6)).join()+')'
 const angle=(2*Math.PI/p.lamps).toFixed(9)
 return `
  if(abs(rSite-${p.bermRadius}.)<8.){
   float az=(floor(atan(siteXY.y,siteXY.x)/${angle})+.5)*${angle};
   vec2 xy=vec2(cos(az),sin(az))*${p.bermRadius}.-siteXY;
   vec3 toLens=vec3(xy,${p.berm+1.8}-max(0.,deltaZ));
   float dotNL=max(0.,dot(normalize(toLens),normalize(vNormal)*mat3(viewMatrix)));
   reflectedLight.directDiffuse+=${beam(rimLight)}*material.diffuseColor*
    (dotNL*(1.-smoothstep(5.,8.,length(xy)))/dot(toLens,toLens));
  }
  if(abs(abs(siteXY.x)-${taxi.x})<3.&&siteXY.y<-${taxi.start-3}.&&siteXY.y>-${taxi.start+taxi.step*(taxi.count-1)+3}.){
   vec2 xy=vec2(abs(siteXY.x)-${taxi.x},mod(siteXY.y+${taxi.start+taxi.step/2}.,${taxi.step}.)-${taxi.step/2}.);
   if(siteXY.x<0.&&abs(siteXY.y+84.)<6.75)xy.y=abs(siteXY.y+84.)-4.5;
   float r2=dot(xy,xy),h=${taxi.height},d2=r2+h*h;
   reflectedLight.directDiffuse+=${beam(taxiLight)}*material.diffuseColor*
    (h*(1.-smoothstep(4.,9.,r2))/(d2*sqrt(d2)));
  }`
}
// Endpoints of the straight part of the rounded boot footprint. The
// optical centre of the crossing lamp sits 0.7 m below the mast top.
export function soleShadow(person,side,lamp){
 const foot=bootAt(person,side),h=Math.max(0,foot.level)
 const k=h/(lamp.z+12.8-foot.ground-h)
 const base=[],cast=[]
 for(const u of [-.021,.125]){
  const x=foot.x+cos(person.yaw)*u,y=foot.y+sin(person.yaw)*u
  base.push(x,y)
  cast.push(x+k*(x-lamp.x),y+k*(y-lamp.y))
 }
 return {base,cast,foot,h}
}
// Focus the same luminous flux into the 13.5 m pedestrian pool.
// The cubic penumbra integrates to half the cosine-space interval.
export function crossingOptics(cross){
 const z=futureGround(cross.x+cross.aimX,cross.y+cross.aimY)
 const range=hypot(cross.aimX,cross.aimY,cross.z+12.8-z),cone=Math.atan2(13.5,range)
 const solid=a=>1-.5*(cos(a)+cos(.35*a))
 return {z,range,cone,focus:9.5*solid(.48)/solid(cone)}
}
export function streetlights(plan,kit){
 const material=kit.terrain,compile=material.onBeforeCompile
 const cross=plan.lamps[0]
 const {z,range,cone,focus}=crossingOptics(cross)
 const positions=Array.from({length:4},()=>new T.Vector3(1e5,1e5,0))
 const sources=positions.map(p=>p.clone())
 const walkers=Array.from({length:10},()=>new T.Vector4(1e5,1e5,1e5,1e5))
 const soles=Array.from({length:4},()=>new T.Vector4(1e5,1e5,1e5,1e5))
 const toeShade=soles.map(v=>v.clone())
 const lift=new T.Vector4()
 const canvas=document.createElement('canvas')
 const span=256
 canvas.width=canvas.height=2*span
 const ctx=canvas.getContext('2d'),mask=new T.CanvasTexture(canvas)
 mask.generateMipmaps=mask.flipY=false
 mask.minFilter=mask.magFilter=T.LinearFilter
 function crossingFoot(shader,point){
  Object.assign(shader.uniforms,{walkers:{value:walkers},soles:{value:soles},toeShade:{value:toeShade},lift:{value:lift}})
  shader.fragmentShader=`
   #if defined(BROAD_BANKS) || defined(AGGREGATE)
    uniform vec4 walkers[10],soles[4],toeShade[4],lift;
    float legShade(vec2 p,vec4 ends,float radius,float blur){
     vec2 v=ends.zw-ends.xy,d=p-ends.xy;
     float k=clamp(dot(d,v)/max(.0001,dot(v,v)),0.,1.);
     float penumbra=mix(.009,blur,k);
     return smoothstep(radius-penumbra,radius+penumbra,length(d-k*v));
    }
    // Permanent pressure marks belong to the soil. Only the air gap
    // under the moving sole affects the projected open hemisphere.
    float soleAccess(vec2 p,vec4 ends,float h){
     vec2 v=ends.zw-ends.xy,d=p-ends.xy;
     float k=clamp(dot(d,v)/max(.0001,dot(v,v)),0.,1.);
     vec2 r=d-k*v;
     // Projected solid angle of the tread falls with distance from
     // the raised sole. At contact the soil immediately below is dark.
     float gap=max(0.,length(r)-.074);
     return 1.-.0072/(.0072+gap*gap+h*h);
    }
   #endif
   `+shader.fragmentShader
   .replace('IncidentLight directLight;',`$&
    float footMask=1.,pressed=1.;
    // Match the low-phase response of the other incident rays on soil.
    // A narrower pedestrian beam concentrates the same flux.
    vec2 toCross=${point}.xy-vec2(${cross.x+cross.aimX}.,${cross.y+cross.aimY}.);
    float task=1.-smoothstep(0.,13.5,length(toCross));
    #if defined(BROAD_BANKS) || defined(AGGREGATE)
     // At the crossing a boot is narrower than one texel in the
     // general street mask. Resolve each projected leg on the soil.
     if(task>0.){
      vec2 p=${point}.xy;
      for(int j=0;j<10;j+=5){
       int a=2*(j/5);
       // Include both the heel and the projected helmet, also at the
       // oblique incidence of the flood beyond the eastern rail.
       vec2 centre=.5*(soles[a].xy+walkers[j+3].zw);
       if(dot(p-centre,p-centre)>6.*6.)continue;
       pressed*=min(soleAccess(p,soles[a],lift[a]),soleAccess(p,soles[a+1],lift[a+1]));
       // The ankle alone misses the toe and heel. A planted boot starts
       // its shadow at the tread. Project the swinging foot separately.
       float tread=min(legShade(p,toeShade[a],.08,.012),legShade(p,toeShade[a+1],.08,.012));
       float feet=min(legShade(p,walkers[j],.113,.045),legShade(p,walkers[j+1],.113,.045));
       float body=min(legShade(p,walkers[j+2],.346,.11),legShade(p,walkers[j+3],.237,.15));
       vec4 box=walkers[j+4];
       float arm=legShade(p,vec4(box.zw,walkers[j+2].zw),.115,.09);
       footMask*=min(min(feet,body),min(arm,min(tread,legShade(p,box,.139,.066))));
      }
     }
    #endif
   `)
   // The moving spotlight illuminates the walkers and their ground.
   // Apply exactly the same occlusion to its direct and cached beams.
   .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );',`$&
    #if defined(BROAD_BANKS) || defined(AGGREGATE)
     if(footMask<1.){
      vec3 lampWorld=cameraPosition+spotLight.position*mat3(viewMatrix);
      if(distance(lampWorld.xy,vec2(${cross.x}.,${cross.y}.))<.5)directLight.color*=footMask;
     }
    #endif`)
 }
 // The metre-spaced road texture stores the broad pool on horizontal
 // soil. Evaluate its kernel and the very same moving masks at the
 // vertices of protruding fragments too, including scanned specimens.
 kit.stonePool=shader=>{
  Object.assign(shader.uniforms,{streetMask:{value:mask},streetXY:{value:positions},streetPole:{value:sources}})
  shader.vertexShader='varying vec3 bedFlux; uniform vec3 streetXY[4],streetPole[4]; uniform sampler2D streetMask;\n'+shader.vertexShader
   .replace('#include <fog_vertex>',`$&
    bedFlux=vec3(0.);
    vec3 atBed=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
    for(int j=0;j<4;j++){
     vec2 d=atBed.xy-streetXY[j].xy;
     if(dot(d,d)<400.){
      vec2 uv=(d+20.)/40.;
      float occ=textureLod(streetMask,.5*(uv+vec2(j%2,j/2)),0.).a;
      float aperture=1.-smoothstep(0.,streetXY[j].z>.5?13.5:20.,length(d));
      float pool=(1.-occ)*aperture*(1.+min(0.,streetXY[j].z))/(1.+.00085*dot(d,d));
      vec3 ray=streetPole[j]-atBed;
      bedFlux+=pool*ray/max(1.,ray.z);
     }
    }`)
  crossingFoot(shader,'(cameraPosition-vViewPosition*mat3(viewMatrix))')
  shader.fragmentShader='#define AGGREGATE\n'+shader.fragmentShader
  shader.fragmentShader='varying vec3 bedFlux;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`$&
    float received=max(0.,dot(geometryNormal*mat3(viewMatrix),bedFlux))*(1.+1.56*task)*footMask;
    reflectedLight.directDiffuse*=pressed;
    reflectedLight.indirectDiffuse*=pressed;
    float powder=2./(1.+abs(dot(geometryNormal,geometryViewDir)));
    reflectedLight.directDiffuse+=material.diffuseColor*vec3(.995,1.,1.008)*
     (received*powder*pressed*${(SENSOR*5000/136000/Math.PI).toFixed(4)});`)
 }
 material.onBeforeCompile=shader=>{
  compile(shader)
  Object.assign(shader.uniforms,{streetMask:{value:mask},streetXY:{value:positions},streetPole:{value:sources}})
  // The photographic soil fills the fragment sampler budget. Use the
  // spare channel of the road-distance field and the near grid for shadows.
  shader.vertexShader='varying vec3 street; uniform vec3 streetXY[4],streetPole[4]; uniform sampler2D streetMask;\n'+shader.vertexShader
   .replace('#include <fog_vertex>',`$&
    street=vec3(0.);
    float weight=0.;
    for(int j=0;j<4;j++){
     vec2 d=vWorld.xy-streetXY[j].xy;
     if(dot(d,d)<400.){
      vec2 uv=(d+20.)/40.;
      float occ=textureLod(streetMask,.5*(uv+vec2(j%2,j/2)),0.).a;
      float cover=smoothstep(0.,streetXY[j].z>.5?13.5:20.,length(d));
      float pool=(1.+min(0.,streetXY[j].z))*(1.-cover)/(1.+.00085*dot(d,d));
      street.z+=occ*.627*pool;
      #ifdef BROAD_BANKS
       // The cached illuminance is measured on a horizontal plane.
       // Preserve the mean slope of the unblocked incident rays.
       vec3 incoming=streetPole[j]-vWorld;
       float power=(1.-occ)*pool;
       street.xy+=power*incoming.xy/max(1.,incoming.z);
       weight+=power;
      #endif
     }
    }
    street.xy/=max(.02,weight);`)
  crossingFoot(shader,'vWorld')
  shader.fragmentShader='varying vec3 street;\n'+shader.fragmentShader
   .replace('#include <aomap_fragment>',`$&
    #ifdef BROAD_BANKS
     // Projected open hemisphere. At depth/diameter 0.20 the floor of
     // the deepest bowl sees 1/(1+0.4^2) of the sky, in sun or shade.
     soilReturn/=1.+.16*pitCover;
    #endif
    reflectedLight.indirectDiffuse*=pressed;
    reflectedLight.directDiffuse*=pressed;
    float flood=max(0.,fieldPower-street.z)*footMask*pressed;
    #ifdef BROAD_BANKS
     // The shared normal already includes both derivatives of the
     // bed. Measure each facet from the mast, with no solar mask.
     vec3 facet=geometryNormal*mat3(viewMatrix);
     flood*=clamp(dot(facet,vec3(street.xy,1.)),0.,2.);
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
  // These slots are parked at zero power indoors. Do not
  // lend them to distant street lamps while viewing the cargo bay.
  if(!lights.length||eye.distanceToSquared(kit.lock.position)<24**2)return false
  // The closest three jobs also use full direct shading on the vehicles.
  for(let i=0;i<3;i++){
   const a=lights[i]
   aim(i,kit.lock,a.x-kit.lock.position.x,a.y-kit.lock.position.y,a.z+12.8-kit.lock.position.z,
    a.x+(a.aimX||0)-kit.lock.position.x,a.y+(a.aimY||0)-kit.lock.position.y,(a===cross?z:a.z)-kit.lock.position.z,
    0xfffdfa,a.aimY?focus:7.4*a.watts/30000,a.aimY?cone:1.05,a.aimY?range+13.5:31)
  }
  return true
 }
 function cast(p,w,l,height,a,person=false){
  const dx=p.x-a.x,dy=p.y-a.y
  if(abs(dx-(a.aimX||0))>21||abs(dy-(a.aimY||0))>21)return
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
  const j=q.side>0?5:0,feet=[soleShadow(q,-1,cross),soleShadow(q,1,cross)]
  const bounce=hipOffset(q,[feet[0].foot,feet[1].foot])
  const hip=suitFit.hipHeight+bounce,shoulder=suitFit.shoulderHeight+bounce
  // The inclined receiver shortens the cast by almost a boot length
  // under the helmet. Intersect the lamp rays with its local tangent.
  const dx=futureGround(q.x+.5,q.y)-futureGround(q.x-.5,q.y)
  const dy=futureGround(q.x,q.y+.5)-futureGround(q.x,q.y-.5)
  const point=(p,h,lateral=0,forward=0)=>{
   const x=p.x+lateral*sin(q.yaw)+forward*cos(q.yaw)
   const y=p.y-lateral*cos(q.yaw)+forward*sin(q.yaw)
   const high=p.ground??q.z
   const r=Math.max(0,h-(x-p.x)*dx-(y-p.y)*dy)/
    (cross.z+12.8-high-h+(x-cross.x)*dx+(y-cross.y)*dy)
   return [x+r*(x-cross.x),y+r*(y-cross.y)]
  }
  for(const s of [-1,1]){
   const k=s>0?1:0,i=(j?2:0)+k,{foot,h:rise,base,cast}=feet[k]
   soles[i].fromArray(base)
   toeShade[i].fromArray(cast)
   lift.setComponent(i,rise)
   walkers[j+k].set(...point(foot,rise,0,.051),...point(q,hip,s*suitFit.hipHalf,suitFit.hipY))
  }
  walkers[j+2].set(...point(q,hip,0,suitFit.hipY),...point(q,shoulder,0,.122))
  walkers[j+3].set(...point(q,shoulder,0,.122),...point(q,1.56+bounce,0,.242))
  // Centre the capsule on the case carried just clear of the knee.
  walkers[j+4].set(...point(q,.38+bounce,.34*q.side,.095),...point(q,.77+bounce,.34*q.side,.30))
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
    if(lights.length){
     p.set(a.x+(a.aimX||0),a.y+(a.aimY||0),a===cross?1:a.watts/30000-1)
     sources[i].set(a.x,a.y,a.z+a.height-.7)
    }
    else p.set(1e5,1e5,0)
   })
  }
  if(!lights.length)return
  // In the headset a train moves 6 cm per mask step, less than half
  // of a texel. Only quantize the ground projection, never the vehicle.
  const id=g.tourVR?Math.floor(frame.elapsed*36):undefined
  if(id!==undefined&&id===maskFrame)return
  maskFrame=id
  // Ground defines are updated later during reshape. Select the same
  // mode here so that the very first frame also has the posed shadows.
  const precise=scanLevel(g)
  if(!precise)for(const p of walkers)p.setScalar(1e5)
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
    if(a===cross&&!q.pair&&precise)pedestrian(q)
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
