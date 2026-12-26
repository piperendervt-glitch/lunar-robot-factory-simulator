// Kinematics and image formation only. The electrical/thermal model reads
// none of these transforms, camera settings or rendering preferences.
import * as T from 'three'
import {box as B,cyl as C,rod as R} from './mesh.mjs'
import {clamp,SOLAR} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {opticalClear,ICE_AREA,interception} from './solar.mjs'
import {solarShader} from './shadows.mjs'
import {lunar} from './regolith.mjs'

const edge='c3c5c1',oxide='de511b',steel='989491',both=[-1,1]
const ease=t=>clamp(t)**2*(3-2*clamp(t))
export const foldout=k=>k==='pv'||k==='reflector'
// The receiving area in the light calculation is horizontal. Undo its
// projection here since the terrain shader applies incidence at each point.
export const iceIntensity=(kw,distance,drop)=>SENSOR*1000*kw*distance**3/(SOLAR*ICE_AREA*drop)
export function iceLighting(deck){
 const origin=new T.Vector3(),aim=new T.Vector3()
 let power,light
 return {
  reset(){power=0;origin.set(0,0,0)},
  collect(o,target,kw){
   origin.addScaledVector(o.position,kw)
   aim.set(...target)
   power+=kw
  },
  render(g){
   if(!power){
    if(light)light.visible=false
    return
   }
   // Overlapping beams share one render pass at their power centroid.
   if(!light){
    light=new T.SpotLight(0xfff6ea,0,0,.02,.18,2)
    deck.add(light,light.target)
    light.shadow.mapSize.set(512,512)
    light.shadow.bias=-.000001
    light.shadow.normalBias=.002
    Object.assign(light.shadow.camera,{near:1,far:100})
   }
   light.visible=true
   light.target.position.copy(aim)
   light.position.copy(origin).divideScalar(power)
   light.position.z+=1.94
   const d=light.position.distanceTo(aim),drop=deck.localToWorld(light.position.clone()).z-deck.localToWorld(aim).z
   const radius=Math.sqrt(1/(Math.PI*interception(d,1)))
   light.angle=Math.atan(radius/d)
   light.intensity=drop>0?iceIntensity(power,d,drop):0
   light.castShadow=g?.shadow>=2
  }
 }
}
export function foldPose(f){
 const lift=ease(f/.31)
 return {height:.435+1.505*lift,tilt:ease((f-.31)/.23),spread:ease((f-.54)/.36),level:ease((f-.90)/.10)}
}

// Each lattice contains every rank once. A covered prefix and one partial
// site sum to exactly c*N. Periodic interpolation gives all N sites equal
// area, including the ones crossing the boundary of the moving pane.
const grains=`
 varying float paneNumber;
 uniform float paneCover;
 vec2 powder(vec2 uv,float footprint,uint bits,uint seed){
  uint n=1u<<bits,mask=n*n-1u;
  float resolved=1.-smoothstep(.25,1.,footprint*float(n));
  if(resolved<=0.)return vec2(paneCover,0.);
  vec2 p=fract(uv)*float(n),f=fract(p);
  uvec2 i=uvec2(floor(p));
  uvec4 x=(i.x+uvec4(0,1,0,1))&(n-1u);
  uvec4 y=(i.y+uvec4(0,0,1,1))&(n-1u);
  // Xor shifts and odd multiplies are permutations modulo a power of two.
  uvec4 r=(x+n*y+seed)&mask;
  r^=r>>bits;
  r=(r*3803u+seed)&mask;
  r^=r>>bits;
  r=(r*2711u)&mask;
  r^=r>>bits;
  vec4 rank=vec4(r);
  vec4 cover=clamp(paneCover*float(n*n)-rank,0.,1.);
  f=f*f*(3.-2.*f);
  vec4 weights=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
  float tint=2.*(dot(rank,weights)+.5)/float(n*n)-1.;
  return vec2(mix(paneCover,dot(cover,weights),resolved),tint*resolved);
 }
`
function grainShader(sh){
 sh.vertexShader='varying float paneNumber;\n'+sh.vertexShader.replace('paneUV=uv;','$& paneNumber=float(gl_InstanceID);')
 sh.fragmentShader=grains+lunar(sh.fragmentShader,true,'lunarCover')
  .replace('#include <lights_physical_fragment>',`
   lunarCover=0.;
   float dustTint=0.;
   if(paneCover>0.){
    float index=floor(paneNumber+.5);
    uint seed=uint(index)*137u+23u;
    // Two periodic shears preserve area. A pane keeps its pattern when
    // it slides in the stack or the whole carrier follows the sun.
    vec2 uv52=paneUV;
    uv52.x+=.027*sin(12.566371*uv52.y+index);
    uv52.y+=.041*sin(6.2831853*uv52.x-index);
    // Measure the unwarped footprint so the warp itself cannot bias
    // coverage. Allow for its maximum stretch when fading each octave.
    float pixel=1.35*max(length(dFdx(paneUV)),length(dFdy(paneUV)));
    vec2 speck=.50*powder(uv52,pixel,8u,seed)+.34*powder(uv52,pixel,5u,seed)+.16*powder(uv52,pixel,2u,seed);
    lunarCover=clamp(speck.x,0.,1.);
    dustTint=speck.y;
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 a=cross(dy,normal),b=cross(normal,dx);
    float det=dot(dx,a);
    vec3 grad=a*dFdx(dustTint)+b*dFdy(dustTint);
    normal=normalize(normal-.00022*lunarCover*grad*sign(det)/max(abs(det),1.e-12));
    roughnessFactor=mix(roughnessFactor,1.,lunarCover);
    metalnessFactor*=1.-lunarCover;
   }
   $&
   material.diffuseColor=mix(diffuseColor.rgb*(1.-metalness),vec3(.1375,.1345,.1295)*(1.+.1*dustTint),lunarCover);`)
  .replace('#include <lights_fragment_end>','$&\nreflectedLight.indirectSpecular*=1.-lunarCover;')
  .replace('mix(.82*image,outgoingLight,.009)','mix(.82*image,outgoingLight,mix(.009,1.,lunarCover))')
 if(typeof __QA__!=='undefined'&&__QA__)sh.fragmentShader='uniform float paneView;\n'+sh.fragmentShader
  .replace('#include <opaque_fragment>',`
   if(paneView==6.)outgoingLight=vec3(lunarCover);
   if(paneView==7.)outgoingLight=vec3(0.);
   $&`)
}

// A varying thin-film thickness t and internal incidence change the optical
// path 2 n t cos(theta). Use three broad bands with destructive interference
// at zero phase. The colour is illustrative and never changes cell output.
export function paneMaterial(mirror,gridFilter=''){
 const panel=new T.MeshStandardMaterial({color:mirror?0xedf0f1:0x1b2030,
  metalness:mirror?.94:0,roughness:mirror?.105:.22})
 const uniforms={transmission22:{value:1},image22:{value:null},planar22:{value:false}}
 panel.userData.optics=uniforms
 panel.customProgramCacheKey=()=>mirror?'aluminium-deposit':'silicon-deposit'
 panel.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  const vary='varying vec2 paneUV; varying vec2 apertureXY;\n'
  sh.vertexShader=vary+sh.vertexShader.replace('#include <begin_vertex>',`$&
   paneUV=uv;
   #ifdef USE_INSTANCING
    apertureXY=(instanceMatrix*vec4(position,1.)).xy;
   #else
    apertureXY=position.xy;
   #endif`)
  sh.fragmentShader=vary+`uniform float transmission22;
   uniform sampler2D image22;
   uniform bool planar22;
   `+sh.fragmentShader
  if(!mirror)sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`$&
    float mu=abs(dot(normalize(vNormal),normalize(vViewPosition)));
    float t=183.+9.*sin(4.*apertureXY.x+2.*apertureXY.y)+4.*cos(paneUV.y*3.);
    float path=2.*t*sqrt(1.8*1.8-1.+mu*mu);
    vec3 coating=.5-.5*cos(path*6.2831853/vec3(650.,550.,450.));
    vec2 pitch=paneUV*vec2(28.,4.);
    ${gridFilter||`vec2 line=abs(fract(pitch+.5)-.5),aa=min(vec2(.45),fwidth(pitch));
    vec2 grid=(1.-smoothstep(vec2(.004),vec2(.015)+aa,line))*(1.-smoothstep(vec2(.07),vec2(.32),aa));`}
    // A coated cell gives back only a few percent of the light: nearly black,
    // with a trace of blue. The fine metal grid is what one sees.
    diffuseColor.rgb=vec3(.008,.009,.012)+coating*vec3(.013,.017,.027);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.43,.31),max(.56*grid.x,.85*grid.y));
  `)
  sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',(mirror?`
    if(planar22){
     vec2 st=.5+vec2(-.5,.5)*apertureXY;
     vec3 image=texture2D(image22,st).rgb;
     outgoingLight=mix(.82*image,outgoingLight,.009);
    }`:'')+`
    outgoingLight=mix(.14*reflectedLight.indirectDiffuse+.1*reflectedLight.directDiffuse,
     outgoingLight,transmission22);
    #include <opaque_fragment>`)
  if(panel.defines.PANE_GRAINS)grainShader(sh)
  solarShader(sh)
 }
 return panel
}

export function opticalTracker(parent,k,{add,make,group3,faceNormal,weather,dustView}){
 const mirror=k==='reflector',nx=mirror?3:6,ny=mirror?3:4,pitch=2/ny
 const hub=group3(parent)
 const mast=make(parent,()=>{
  C(0,0,.5,.041,1,steel,14)
  for(let i=0;i<=5;i++){
   C(0,0,i*.199,.057,.022,edge,16)
   C(0,0,i*.199,.058,.007,oxide,16)
  }
  for(const s of both)C(.045*s,0,.5,.005,1,'b77943',8)
 })
 make(hub,()=>{
  C(0,0,-.108,.078,.131,'242d38',24)
  R([-.103,0,-.127],[.103,0,-.127],.046,steel,20)
  for(const s of both)C(.066*s,0,-.063,.024,.057,'edb84d',12)
 })
 const beam=make(hub,()=>{
  B(0,0,-.038,.078,1,.032,steel)
  for(const s of both)B(.038*s,0,-.036,.012,1,.034,edge)
 })
 const rails=Array.from({length:ny},()=>make(hub,()=>{
  B(0,0,-.016,1,.027,.021,edge)
  B(0,0,-.026,1,.056,.005,steel)
 }))
 // One rigid stack. The moving panes and their supports share identical
 // instance transforms. No texture stretching during deployment.
 const frame=make(hub,()=>{
  B(0,0,-.003,.999,.999,.0055,'586574')
  for(const s of both){
   B(.491*s,0,-.002,.017,.999,.006,edge)
   B(0,.491*s,-.002,.979,.017,.006,edge)
   for(const b of both)B(.478*s,.478*b,.001,.038,.032,.003,oxide)
   B(.22*s,0,-.006,.019,.973,.001,'bdc4c8')
  }
 })
 // Instancing keeps the draw count independent of the number of panes.
 const count=nx*ny
 const backs=add(hub,new T.InstancedMesh(frame.geometry,frame.material,count))
 frame.removeFromParent()
 // A sliding shoe takes each pane at its outer corner. The panes move
 // in stack order, so a shoe never crosses a pane beneath its own.
 const shoe=make(hub,()=>B(0,0,.5,.01,.01,1,steel))
 const shoes=add(hub,new T.InstancedMesh(shoe.geometry,shoe.material,count))
 shoe.removeFromParent()
 const face=add(hub,new T.InstancedMesh(new T.PlaneGeometry(1,1),paneMaterial(mirror),count))
 const panel=face.material,optics=panel.userData.optics
 // Keep these references for program cache hits in both directions.
 optics.paneCover={value:0}
 if(typeof __QA__!=='undefined'&&__QA__)optics.paneView={value:0}
 face.castShadow=face.receiveShadow=backs.castShadow=backs.receiveShadow=true
 const matrix=new T.Matrix4(),pin=new T.Vector3(),datum=new T.Vector3()
 const pose=(f,n,d)=>{
  const {height,tilt,spread,level}=foldPose(f)
  hub.position.z=height
  faceNormal(hub,n)
  hub.quaternion.slerp(new T.Quaternion(),1-tilt)
  // Offset the foot behind the axis. The bottom edge of a mirror
  // inclined towards the ice must clear the post as the azimuth changes.
  datum.set(0,0,-.155).applyQuaternion(hub.quaternion)
  datum.z=.238
  pin.set(0,0,-.16).applyQuaternion(hub.quaternion).add(hub.position)
  mast.position.copy(datum)
  mast.lookAt(parent.localToWorld(pin.clone()))
  mast.scale.z=datum.distanceTo(pin)
  const clear=opticalClear(d.plantDust),granular=!!weather?.()
  if(granular!==!!panel.defines.PANE_GRAINS){
   if(granular)panel.defines.PANE_GRAINS=1
   else delete panel.defines.PANE_GRAINS
   panel.needsUpdate=true
  }
  optics.transmission22.value=(granular?1:clear)*(1-(d.damage||0))
  if(granular){
   optics.paneCover.value=1-clear
   if(typeof __QA__!=='undefined'&&__QA__)optics.paneView.value=dustView?.()??0
  }
  if(pose.f===f)return
  pose.f=f
  beam.scale.y=.56*pitch+(2-pitch)*spread
  beam.position.y=.235*pitch
  for(let j=0;j<ny;j++){
   const y=(j-(ny-1)/2)*pitch*spread
   rails[j].scale.x=.56*pitch+(nx-1)*pitch*spread
   rails[j].position.set(.235*pitch,y+.48*pitch,0)
   for(let i=0;i<nx;i++){
    const index=i+nx*j,x=(i-(nx-1)/2)*pitch*spread
    const z=index*.009*(1-level)
    matrix.makeScale(pitch,pitch,1).setPosition(x,y,z)
    backs.setMatrixAt(index,matrix)
    matrix.makeScale(pitch*.963,pitch*.963,1).setPosition(x,y,z)
    face.setMatrixAt(index,matrix)
    matrix.makeScale(1,1,z+.01).setPosition(x+.48*pitch,y+.48*pitch,-.015)
    shoes.setMatrixAt(index,matrix)
   }
  }
  shoes.visible=spread>.04&&level<1
  for(const o of [face,backs,shoes]){
   o.instanceMatrix.needsUpdate=true
   o.boundingBox=null
   o.computeBoundingSphere()
  }
 }
 return {hub,mirror,kind:k,face,pose,dispose(){
  hub.removeFromParent()
  mast.removeFromParent()
  hub.traverse(o=>o.geometry?.dispose())
  mast.geometry.dispose()
  face.material.dispose()
  face.dispose()
  backs.dispose()
  shoes.dispose()
 }}
}

// Put the virtual eye behind the mirror and use the aperture as the near
// clipping plane. The reflected camera's horizontal axis runs right to left.
export function reflectedCamera(camera,hub,local){
 camera.position.copy(local)
 camera.position.z*=-1
 hub.localToWorld(camera.position)
 hub.getWorldQuaternion(camera.quaternion)
 camera.rotateY(Math.PI)
 const {x,y,z}=local
 camera.near=z
 camera.fov=360/Math.PI*Math.atan(1/z)
 camera.projectionMatrix.makePerspective(x-1,x+1,1-y,-1-y,z,camera.far)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
 return camera
}

export function planarReflection({renderer,scene,sky,stars,earth},hide){
 const camera=new T.PerspectiveCamera(60,1,.01,1400)
 const pos=new T.Vector3(),look=new T.Vector3(),frustum=new T.Frustum(),pv=new T.Matrix4()
 let target,previous
 return (mirrors,cam,light,rotation,g,prepare)=>{
  if(previous){
   previous.planar22.value=false
   previous.image22.value=null
   previous=null
  }
  if(!mirrors.length||!g?.density||g.density<2)return
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  let nearest,range=g.reach
  for(const item of mirrors){
   item.hub.worldToLocal(pos.copy(cam.position))
   const d=pos.length()
   if(pos.z>.05&&d<range&&frustum.intersectsObject(item.face)){
    nearest=item;range=d
    look.copy(pos)
   }
  }
  if(!nearest)return
  const size=g.density>=3?512:256
  target??=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType})
  target.setSize(size,size)
  reflectedCamera(camera,nearest.hub,look)
  const masked=[nearest.hub,...hide].filter(o=>o.visible)
  const solar=sky.mesh.material.uniforms.uVisible.value
  const shadow=renderer.shadowMap.autoUpdate
  const centre=earth.position.clone()
  try{
   for(const o of masked)o.visible=false
   renderer.shadowMap.autoUpdate=false
   earth.position.add(camera.position).sub(cam.position)
   sky.update(camera,light,false,solar)
   if(prepare)return prepare(scene,camera,target)
   stars.draw(renderer,camera,rotation,g)
   stars.sky.uSize.value.set(size,size)
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
  }finally{
   renderer.setRenderTarget(null)
   renderer.shadowMap.autoUpdate=shadow
   for(const o of masked)o.visible=true
   earth.position.copy(centre)
   sky.update(cam,light,false,solar)
  }
  previous=nearest.face.material.userData.optics
  previous.image22.value=target.texture
  previous.planar22.value=true
 }
}
