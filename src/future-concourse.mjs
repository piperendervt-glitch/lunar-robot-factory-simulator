// Tube axis is local Z, local Y points to the roof even on a stepped run.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {box as B,cyl as C,rod as R,group,tilt,along,lathe,sheet} from './mesh.mjs'
import {beam,both,steel,rim,dark,seal,white,safety,edge,alloy} from './heavy-geometry.mjs'
import {SENSOR} from './exposure.mjs'
import {welding} from './future-weld.mjs'
import {solarBox} from './future-batches.mjs'
import {lunarSky} from './future-sky.mjs'
const {PI,cos,sin}=Math
const pos=q=>[q.x,q.y,q.z]
const ochre='bc5928',shell='989491'
// Replaceable jackets, in metre lengths measured between the actual
// bands. Brushed, blasted and painted stock share the same pressure tube.
const jackets=['343331','41413e','323438','37393a','454440','343635','484742','3c3935']
export function barrel(link,fine,lit){
 along(pos(link.a),pos(link.b),l=>{
  const n=fine?32:12
  if(!lit){
   let start=-.075
   for(let i=0;start<l+.075;i++){
    const end=Math.min(l+.075,.48+4*i)
    const stock=jackets[(i+Math.round(Math.abs(link.a.y)))%jackets.length]
    // Loose basalt fabric held by a double hem, 18 mm of slack.
    if(end-start>.42){
     lathe([[start,1.508],[start+.146,1.526],[(start+end)/2,1.516],
      [end-.142,1.525],[end,1.508]],stock,n)
     lathe([[start+.086,1.524],[start+.135,1.529]],'242526',n)
    }else lathe([[start,1.508],[end,1.508]],stock,n)
    start=end
   }
   // Insulation bands and a pair of service raceways below the windows.
   for(let z=.48;z<l;z+=4){
    C(0,0,z,1.544,.142,'242628',n)
    for(const j of [2,3,7,8])group([0,0,z],j*PI/5,()=>B(0,1.56,0,.19,.085,.27,alloy))
    if(fine){
     C(0,0,z,1.566,.048,rim,n)
     for(let j=0;j<10;j++)group([0,0,z],j*PI/5,()=>B(0,1.556,0,.08,.06,.093,steel))
    }
   }
   for(const s of both){
    B(s*1.27,-.905,l/2,.225,.192,l,dark)
    if(fine)for(const y of [-.74,-.84])C(s*1.377,y,l/2,.047,l,y<-.8?ochre:rim,8)
   }
   for(let z=0;z<=l;z+=20){
    C(0,0,z,1.595,.591,seal,n)
    for(const s of both)C(0,0,z+s*.361,1.667,.18,s>0?rim:steel,n)
    if(fine)for(let j=-2;j<=2;j++)C(0,0,z+j*.103,1.636,.061,edge,n)
   }
  }
  for(let z=1.55;z<l-1;z+=2)for(const s of both){
   if(!lit){
    B(s*1.51,.255,z,.192,.62,.967,dark,fine?.06:0)
    if(fine){
     B(s*1.61,.254,z,.044,.56,.853,edge,.025)
     B(s*1.613,.58,z,.176,.061,1.01,rim)
    }
   }else B(s*1.642,.26,z,.035,.395,.699,white)
  }
 },[0,0,1])
}
export function legs(plan){
 // The insulated feed and smaller return lie in saddles on the
 // existing grade. Both lines turn underground before the roads.
 for(const [i,{x,y,z,h,valve}] of plan.feed.entries()){
  B(x,y,z+.045,.72,1.49,.38,dark)
  B(x,y,(z+h)/2,.29,1.17,h-z-.18,steel)
  B(x,y,h-.204,.51,1.41,.14,'686360')
  for(const s of both){
   const u=y+s*.32,r=s<0?.147:.223,v=h+(r-.145)
   const tone=s<0?'76736b':'b4aea1'
   if(i){
    const prev=plan.feed[i-1]
    R([prev.x,u,prev.h+r-.145],[x,u,v],r,tone,8)
   }
   if(i%2===0||valve)R([x-.101,u,v],[x+.101,u,v],r+.053,dark,8)
   if(!i||i===plan.feed.length-1)R([x,u,v],[x,u,z-.12],r,tone,8)
   if(!valve)continue
   R([x-.31,u,v],[x+.31,u,v],r+.069,'7b4525',8)
   C(x,u,v+.317,.113,.51,steel,7)
   B(x,u,v+.61,.39,.37,.29,dark)
   B(x,u,v+.79,.36,.36,.062,'bf8438')
  }
 }
 for(const q of plan.supports){
  const h=q.z-q.base-1.34
  if(h<.05)continue
  C(q.x,q.y,q.base-.08,.95,.55,steel,8)
  C(q.x,q.y,q.base+h/2,.235,h,edge,8)
  C(q.x,q.y,q.z-1.431,.837,.198,dark,10)
  if(h>1)for(const s of both)R([q.x,q.y,q.z-1.4-Math.min(h,1.97)],
   [q.x+.858*s,q.y,q.z-1.19],.108,alloy,6)
 }
 for(const q of plan.hubs)group(pos(q),0,()=>{
  const h=q.z-plan.elevation(q.x,q.y)
  C(0,0,-h/2,1.712,h+.24,edge,12)
  // Metal base below the fired chamber skirt at z = -0.95.
  lathe([[-2.19,1.43],[-1.81,2.61],[-.95,3.13]],white,16)
  for(const z of [-1.16,1.08])C(0,0,z,3.165,.197,steel,20)
  C(0,0,2.51,1.073,.197,dark,12)
  // Outboard pressure lock. Close against a round seal and a dog wheel.
  group([0,0,0],q.lockYaw,()=>{
   tilt([0,-2.34,-.14],PI/2,()=>{
    C(0,0,1.06,1.389,2.21,shell,16)
    C(0,0,2.14,1.441,.29,dark,16)
    C(0,0,2.31,1.203,.12,rim,16)
    C(0,0,2.412,1.046,.106,edge,16)
    C(0,0,2.534,.265,.149,ochre,12)
    for(let i=0;i<8;i++)group([0,0,2.471],PI*i/4,()=>B(.95,0,0,.36,.105,.07,steel))
   })
   B(0,-4.3,-1.634,2.49,3.24,.19,steel)
   for(const s of both){
    B(1.145*s,-4.57,-.635,.059,2.63,.065,safety)
    for(let i=0;i<3;i++)C(1.145*s,-5.852+i*1.256,-1.12,.04,1.04,edge,6)
   }
   for(const s of both)C(.45*s,-5.935,-h*.5-.35,.068,h+.351,alloy,8)
   for(let j=1.57;j<h;j+=.32)B(0,-5.935,-j,.96,.089,.061,steel)
  })
 })
}
// Both heads share the same horizontal illuminance profile (sunGrid).
// A pair of internal reflections in an uncoated n=1.5 front plate
// returns 4% x 4% as diffuse spill. At 12.8 m even the upper bound
// for this term is 14 lx, below half a step of the road texture.
export const headOptic={width:.26,height:.18,scatter:.0015,sigma:.116,spill:.04**2}
function headGlass(heightOfMast){
 const {width,height,scatter,sigma,spill}=headOptic
 const tint=new T.Color(0xfffaf3)
 const y=.2126*tint.r+.7152*tint.g+.0722*tint.b
 return new T.ShaderMaterial({
  uniforms:{source:{value:tint.multiplyScalar(SENSOR/(136000*y))}},
  vertexShader:`varying vec2 lens;varying vec3 flux;uniform vec3 source;
   attribute vec3 pool;
   void main(){
    mat4 m=modelViewMatrix*instanceMatrix;
    vec4 p=m*vec4(position,1.);
    // Trace the viewing ray from the same optical centre used for
    // shadows. For a horizontal patch E = I cos(theta) / distance².
    vec3 origin=instanceMatrix[3].xyz+vec3(0.,0.,${heightOfMast-.7});
    vec3 d=normalize(cameraPosition-origin);
    float mu=max(.0001,dot(d,mat3(instanceMatrix)*normal));
    float intensity=0.;
    if(d.z<-.01){
     float r=pool.z/(-d.z);
     float offset=length(r*d.xy-pool.xy);
     bool crossing=dot(pool.xy,pool.xy)>0.;
     float u=1.-smoothstep(0.,crossing?13.5:20.,offset);
     float E=5000.*u*(crossing?1.+1.56*u:1.)/(1.+.00085*offset*offset);
     intensity=.5*E*r*r/(-d.z);
    }
    // Divide by projected area. The aperture below supplies 1/A.
    flux=instanceColor*source*(intensity/mu+${.5*30000*150*spill/PI});
    vec3 q=position;
    float u=dot(q.xy,vec2(cos(.41),sin(.41)));
    lens=vec2(u-sign(u)*1.25,(q.z-${(heightOfMast-.563-.245*sin(.79)).toFixed(7)})/cos(.79));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 lens;varying vec3 flux;
   void main(){
    vec2 hw=vec2(${width*.5},${height*.5});
    vec2 pixel=max(vec2(.0001),fwidth(lens));
    vec2 span=min(hw,lens+.5*pixel)-max(-hw,lens-.5*pixel);
    vec2 coverage=max(vec2(0.),span/pixel);
    // Flux scattered in the cover glass, a unit-area Gaussian in
    // metres. No second camera-facing sprite or fixed pixel diameter.
    float wing=${scatter/(2*PI*sigma*sigma)}*exp(-dot(lens,lens)/${2*sigma*sigma});
    vec3 signal=flux*(coverage.x*coverage.y*${(1-scatter)/(width*height)}+wing);
    gl_FragColor=vec4(min(signal,vec3(65504.)),.625);
   }`})
}
function mast(h,lit,yaw){
 group([0,0,0],.41,()=>{
  if(!lit){
   C(0,0,-.105,1.04,1.09,steel,8)
   lathe([[.32,.662],[.58,.662],[1.27,.364],[h-.45,.195]],dark,8)
   for(const z of [1.7,6.69,11.43,h-.72])C(0,0,z,.381,.23,z===1.7?ochre:dark,8)
   B(0,0,h-1.09,4.89,.31,.29,dark)
   // Each open bank has six narrow heat pipes between two manifolds.
   // Both enamelled faces radiate through the gaps, with no back plate.
   for(const s of both){
    for(const end of both)B(s*1.39,.35,h-3.84+end*2.45,1.95,.09,.072,steel)
    // Fit the black leaves edge-on to the solar beam to minimise
    // absorbed power. Lamp aiming rotates the entire crossing fixture.
    for(let j=0;j<6;j++)group([s*(.515+j*.35),.35,h-3.84],yaw,
     ()=>B(0,0,0,.028,.36,4.85,'d4d6d6'))
    beam([0,0,h-3.8],[2.22*s,.35,h-1.39],.116,.137,steel)
    beam([.55*s,.35,h-1.39],[.55*s,0,h-1.09],.1,.096,rim)
   }
  }
  for(const s of both)tilt([s*1.25,0,h-.563],.79,()=>{
   if(lit)sheet([[[-.9185,-.245,-.4125],[.9185,-.245,-.4125]],
    [[-.9185,-.245,.4125],[.9185,-.245,.4125]]],white)
   else{
    B(0,0,0,2.08,.369,1.082,steel)
    B(0,0,.573,2.18,.78,.084,edge)
    B(0,-.187,0,1.987,.061,.955,seal)
    for(const end of both)B(end*.956,-.39,0,.07,.36,.96,edge)
    for(const x of [-.67,-.36,.36,.67])B(x,-.302,0,.031,.164,.84,dark)
   }
  })
 })
}
function attach(root,o,name,tint,flux){
 root.add(o);o.name=name
 if(tint){
  o.material=new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(flux*SENSOR)})
  o.castShadow=o.receiveShadow=false
 }
 return o
}

export function concourse(plan,kit){
 const root=new T.Group(),service=welding(root,kit,plan)
 const zones=[]
 const bank=plan.links.map(link=>{
  const low=attach(root,kit.mesh(()=>barrel(link,false,false),false),'tube')
  // The fixed survey needs each run exactly once. The live depth pass
  // chooses a different batch as the observer approaches.
  low.userData.solarStock=true
  low.castShadow=false
  const {a,b}=link,x=(a.x+b.x)*.5,y=(a.y+b.y)*.5
  let zone=zones.find(q=>(x-q.x)**2+(y-q.y)**2<96**2)
  if(!zone)zones.push(zone={x,y,pipes:[]})
  zone.pipes.push(low)
  return {link,low}
 })
 // The tube coordinates are already in the site frame. Submit whole
 // runs together except where a detail or shadow boundary cuts a run.
 const runs=zones.filter(zone=>zone.pipes.length>1)
 for(const run of runs){
  const pipe=run.pipes[0].clone()
  pipe.geometry=mergeGeometries(run.pipes.map(o=>o.geometry))
  run.batch=solarBox(attach(root,pipe,'serviceRun'))
 }
 solarBox(attach(root,kit.mesh(()=>legs({...plan,elevation:kit.ground}),false),'columns'))
 attach(root,kit.mesh(()=>plan.links.forEach(q=>barrel(q,false,true)),false),'portholes',0xffb471,.143)
 // Rotate the twin heads, support and both lens glints together.
 const sun=lunarSky(plan.utc),finYaw=Math.atan2(sun.y,sun.x)+PI/2-.41
 const bearing=q=>q.aimX?Math.atan2(q.aimX,-q.aimY)-.41:0
 function masts(lit){
  const template=kit.mesh(()=>mast(plan.lamps[0].height,lit,finYaw),false)
  const bank=new T.InstancedMesh(template.geometry,template.material,plan.lamps.length)
  const pool=lit&&new T.InstancedBufferAttribute(new Float32Array(plan.lamps.length*3),3)
  if(lit)bank.geometry.setAttribute('pool',pool)
  bank.castShadow=template.castShadow
  bank.receiveShadow=template.receiveShadow
  const matrix=new T.Matrix4()
  for(const [i,q] of plan.lamps.entries()){
   bank.setMatrixAt(i,matrix.makeRotationZ(bearing(q)).setPosition(...pos(q)))
   if(lit){
    bank.setColorAt(i,new T.Color().setScalar(q.watts/30000))
    const z=q.aimY?kit.ground(q.x+q.aimX,q.y+q.aimY):q.z
    pool.setXYZ(i,q.aimX||0,q.aimY||0,q.z+q.height-.7-z)
   }
  }
  return bank
 }
 const poles=attach(root,masts(false),'floodlights')
 solarBox(poles)
 const {color,finish,position}=poles.geometry.attributes
 for(let i=0;i<color.count;i++)if((finish.getX(i)&31)===6){
  const f=.061+.003*sin(Math.floor(position.getZ(i)+.5)*9)
  color.setXYZ(i,.91*f,.967*f,f)
  finish.setY(i,11)
 }
 const lenses=attach(root,masts(true),'lenses')
 lenses.material=headGlass(plan.lamps[0].height)
 lenses.castShadow=lenses.receiveShadow=false
 return {root,update(eye,frame,g,lod=1){
  service(eye,frame)
  for(const item of bank){
   const {a,b}=item.link
   const d=Math.hypot(eye.x-(a.x+b.x)*.5,eye.y-(a.y+b.y)*.5,eye.z-(a.z+b.z)*.5)
   const close=g.density>1&&d*lod<77
   if(close&&!item.fine)item.fine=attach(root,kit.mesh(()=>barrel(item.link,true,false)),'sleeves')
   item.low.visible=!close
   item.low.castShadow=d<212&&g.density>1
   if(item.fine)item.fine.visible=close
  }
  for(const {batch,pipes} of runs){
   batch.castShadow=pipes[0].castShadow
   batch.visible=pipes.every(o=>o.visible&&o.castShadow===batch.castShadow)
   if(batch.visible)for(const o of pipes)o.visible=false
  }
 }}
}
