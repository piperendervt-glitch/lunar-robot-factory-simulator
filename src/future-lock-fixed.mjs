// Stationary receivers of the cargo lock. The desktop and the moving
// leaves keep their original integrator. No irradiance includes a viewer.
import {BufferAttribute,DataTexture,Data3DTexture,Mesh,MeshBasicMaterial,
 DoubleSide,HalfFloatType,LinearFilter,RedFormat,RGFormat,Vector3} from 'three'
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'
import {axis,diffusers} from './future-airlock-spec.mjs'
import {whiteNits} from './future-lock-fixtures.mjs'
import {SENSOR} from './exposure.mjs'

export function fixtureMaps(bytes){
 const raw=unzlibSync(bytes)
 const n=4*1024*512,m=400*160*128
 if(raw.length!==2*n+m+2*2000*640)throw Error('Stale fixture charts')
 const taps=new Uint16Array(raw.buffer,raw.byteOffset,n)
 for(let i=0;i<n;i++)if(i%4096>=4)taps[i]+=taps[i-4]
 const stripWeights=new DataTexture(taps,1024,512,undefined,HalfFloatType)
 stripWeights.minFilter=stripWeights.magFilter=LinearFilter
 const fixtureShade=new Data3DTexture(raw.subarray(2*n,2*n+m),400,160,128)
 fixtureShade.format=RedFormat
 const aisleShade=new DataTexture(raw.subarray(2*n+m),2000,640,RGFormat)
 stripWeights.needsUpdate=fixtureShade.needsUpdate=aisleShade.needsUpdate=true
 return {stripWeights,fixtureShade,aisleShade}
}

export function fixedUniforms(scene,lock){
 let maps,wearer,palms
 const visitor={value:false},blockers={value:[new Vector3(),new Vector3()]}
 const point=new Vector3()
 function update(active){
  visitor.value=false
  if(!active)return
  wearer??=scene.getObjectByName('wearer')
  if(!wearer?.visible)return
  const mesh=wearer.children[0]
  if(!mesh.skeleton)return
  palms??=mesh.skeleton.bones.filter(b=>b.name.startsWith('hand'))
  mesh.updateWorldMatrix(true,false)
  for(let i=0;i<2;i++){
   // Least-squares centre of 64 silhouettes of the curled glove.
   point.set(palms[i].name==='hand-1'?.0169:-.0169,.004,-.05423).applyMatrix4(palms[i].matrixWorld)
   // The IK target compensates for the sleeve displacement applied
   // after skinning. Restore it to occlude at the tracked grip.
   if(mesh.userData.palmShift)point.add(mesh.userData.palmShift)
   point.applyMatrix4(mesh.matrixWorld)
   blockers.value[i].set(point.x-lock.x,point.y-lock.y,point.z-lock.z)
  }
  visitor.value=Math.abs(blockers.value[0].x)<11
 }
 function bind(sh,deck){
  if(!maps){
   const encoded=__LOCK_PATHS__
   const data=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(encoded):
    Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
   maps=fixtureMaps(data)
  }
  for(const k of deck?['stripWeights','fixtureShade','aisleShade']:['stripWeights','fixtureShade'])
   sh.uniforms[k]={value:maps[k]}
  sh.vertexShader='attribute float lockChart; flat out int receiver;\n'+
   sh.vertexShader.replace('#include <begin_vertex>','$&\nreceiver=int(lockChart);')
  sh.fragmentShader='flat in int receiver;\n'+sh.fragmentShader
  sh.uniforms.lockOccupied=visitor
  sh.uniforms.lockWearer=blockers
 }
 return {bind,update}
}

// 0 moving/unmarked, 1 fixture, 2 unrolled liner, 3 walking surface,
// 4 fastener rims and folded returns crossing the edge of the liner.
// All three corners receive the same chart. The position attribute is
// already in the metres of the baked volume and of the floor chart.
export function receiverCharts(g){
 const {position:p,normal:n}=g.attributes
 const ids=new Uint8Array(p.count)
 for(let i=0;i<p.count;i+=3){
  const y=p.getY(i),z=p.getZ(i)
  let id=1
  if(Math.abs(z)<.003&&n.getZ(i)>.9)id=3
  else{
   let lo=Infinity,hi=0,dy=Infinity,dz=Infinity,signY=0,signZ=0
   for(let j=i;j<i+3;j++){
    const a=p.getY(j),b=p.getZ(j)-axis,radius=Math.sqrt(a*a+b*b)
    dy=Math.min(dy,Math.abs(a));dz=Math.min(dz,Math.abs(b))
    signY+=Math.sign(a);signZ+=Math.sign(b)
    lo=Math.min(lo,radius);hi=Math.max(hi,radius)
   }
   // A chord can cross the chart even if both ends lie beyond it.
   // The pressure panel is 6 chords per sector. Its sag is < 2.1 mm.
   if(Math.abs(signY)<3)dy=0
   if(Math.abs(signZ)<3)dz=0
   if(lo>3.875&&hi<3.8895&&n.getY(i)*y+n.getZ(i)*(z-axis)<-3.5)id=2
   else if(hi>=3.8715&&dy*dy+dz*dz<=3.8905**2)id=4
  }
  ids.fill(id,i,i+3)
 }
 g.setAttribute('lockChart',new BufferAttribute(ids,1))
 return ids
}

// Submit the enclosed surfaces to early Z before shading. Match the two
// sides and the exact vertex transform of the subsequent colour draws.
export function prepareShell(hull,plate,leaves,distant){
 for(const o of [hull,plate])receiverCharts(o.geometry)
 for(const {geometry:g} of [...leaves,distant])
  g.setAttribute('lockChart',new BufferAttribute(new Uint8Array(g.attributes.position.count),1))
 const depth=new MeshBasicMaterial({colorWrite:false,side:DoubleSide})
 hull.userData.depthPrograms=()=>[new Mesh(hull.geometry,depth)]
 hull.onBeforeRender=function(r,s,c,g,m,group){
  if(!r.xr.isPresenting||!c.isPerspectiveCamera||s.overrideMaterial||m!==this.material||
     !m.defines?.TOUR_SOFT_SUN||c.position.distanceToSquared(this.parent.position)>18*18)return
  this.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse,this.matrixWorld)
  r.renderBufferDirect(c,s,g,depth,this,group)
 }
}

const pitch=diffusers.length/4
export const fixtureFunctions=`
 uniform sampler2D stripWeights;
 uniform highp sampler3D fixtureShade;
 uniform bool lockOccupied;
 uniform vec3 lockWearer[2];
 int response;
 // The visitor's real wrist bones travel independently of the vehicle.
 // The same cone integral as the moving cargo limits each occlusion to
 // the light actually left by the fixed chart.
 float travelPath(vec3 p,vec3 lamp,vec2 size){
  float t=movingPath(p,lamp,size);
  vec3 d=lamp-p;
  if(lockOccupied&&t>0.&&p.z<2.25){
   for(int j=0;j<2;j++){
    vec3 hand=lockWearer[j];
    if(min(p.x,lamp.x)<hand.x+.1&&max(p.x,lamp.x)>hand.x-.1)
     // Mean projected area of a cube is 6 h², here 0.01837 m².
     t=min(t,boxTransmission(p,d,hand,vec3(.05533),size.xyy));
   }
  }
  return t;
 }
 #ifdef LOCK_TYRE
  uniform sampler2D aisleShade;
 #endif
 // Cell 0 and 1 are constant. Only a boundary cell needs the analytic
 // intersection (a 4 mm cable shadow must not be linearly filtered).
 float clearanceAt(int mask,int i,vec3 a,vec3 lamp,float radius){
  int code=(mask>>(2*i))&3;
  if(code<2)return float(code);
  return fittingPath(a,lamp,radius);
 }
 // Four irradiance coefficients per side of a strip. Use the real
 // perturbed normal for each cosine, including grazing half-lit samples.
 float twinStrip(vec3 d,vec3 n,vec3 f){
  vec2 grid=log2(1.+vec2(abs(d.x),10.*length(d.yz)))*
   vec2(1023./log2(20.),511./log2(81.));
  vec4 w=textureLod(stripWeights,(grid+.5)/vec2(1024.,512.),0.).rgba;
  if(d.x<0.)w=w.wzyx;
  w*=w;
  vec4 nd=dot(n,d)+n.x*${pitch}*vec4(-1.5,-.5,.5,1.5);
  return dot(max(nd,vec4(0.)),w*w)*max(0.,-dot(f,d));
 }
 float fixtureDirect(vec3 p,vec3 n,vec3 visibility){
  float E=0.;
  for(int i=0;i<3;i++){
   vec3 f=stripFront[i],d=stripAt[i]-p;
   vec3 edge=.051*vec3(0.,f.z,-f.y);
   E+=visibility[i]*(twinStrip(d-edge,n,f)+twinStrip(d+edge,n,f));
  }
  return E*${(pitch*.073*whiteNits*SENSOR/136000).toFixed(10)};
 }
`
export const fixturePaths=`
 int mask=receiver==0?42:int(255.*textureLod(fixtureShade,
    (a+vec3(10.,4.,.05))/vec3(20.,8.,6.4),0.).r+.5);
 // The 7 mm lip is a normal detail. The steep side of a groove
 // receives the directional coefficients, the face the rolled chart.
 // Only the narrow return can straddle the chart's depth boundary.
 response=receiver;
 if(receiver==2||receiver==4){
  vec2 arm=p.yz-vec2(0.,2.24);
  response=(receiver==2||abs(length(arm)-3.881)<.009)&&dot(n.yz,arm)<-3.5?2:1;
 }
 bool mapped=response>=2;
 v=vec4(1.);
 for(int i=0;i<stripCount;i++){
  vec3 lamp=stripAt[i];
  float moving=travelPath(a,lamp,vec2(${diffusers.length/2},.0875));
  visible[i]=moving*clearanceAt(mask,i,a,lamp,.0875);
  v[i+1]=mapped?moving:visible[i];
 }
`
export const aislePaths=`
      int station=int(floor(q.x*.5+.5));
      ivec2 sampleXY=clamp(ivec2((q+vec2(10.,3.2))*100.),ivec2(0),ivec2(1999,639));
      ivec2 mask=ivec2(255.*texelFetch(aisleShade,sampleXY,0).rg+.5);
      for(int k=0;k<5;k++){
       int i=station+k-2;
       if(abs(i)>4)continue;
       vec3 lamp=vec3(2.*float(i),3.005*lane,.579);
       vec3 a=vWorld+vec3(0.,0.,.006);
       float fixedPart=clearanceAt(abs(vWorld.z)<.00001?mask.x+256*mask.y:682,k,a,lamp,.096);
       float visible=fixedPart*travelPath(a,lamp,vec2(.096));`

