// The inside of a glasshouse, standing in the base itself: one sees out
// through the real panes. The baked beds take the place of the ones made
// to be seen from outside for as long as somebody is in the house.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {plan} from './future-plan.mjs'
import {domeSpec} from './future-dome-spec.mjs'
import {glazing} from './future-glazing.mjs'
import {roomGround} from './room-view.mjs'
import {roomRails} from './room-passage.mjs'
import {sleeves,sleeve} from './trial-doors.mjs'
import {domeRanges} from './dome-ranges.mjs'

const LUX=SENSOR/136000
// The deck lies 25 mm above the ground of the house.
export const deck=.025
// Triangles that belong to one of the two houses, or to its growing lamps.
const between=(plan.domes[0].x+plan.domes[1].x)/2,first=Math.sign(plan.domes[0].x-between)
export function firstHouse(g){
 const p=g.attributes.position;let i=0
 while(i<p.count&&(p.getX(i)-between)*first>0)i+=3
 return i
}
export function whiteLamps(g,from){
 const c=g.attributes.color;let i=from
 while(i<c.count&&c.getZ(i)>c.getX(i)*.9)i+=3
 return i
}
// The panes seen from within. Coated against reflections, as the glass of
// greenhouses is: 1.8 % at right angles, so that the base stays in sight.
function panes({mirror,mirrorAt,mirrorLo,mirrorHi,place}){
 const {points,faces}=glazing(),g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(faces.flatMap(f=>f.flatMap(i=>[points[i][0],points[i][1],points[i][2]-deck])),3))
 g.computeVertexNormals()
 const m=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,toneMapped:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.SrcAlphaFactor,
  uniforms:{mirror,mirrorAt,mirrorLo,mirrorHi,place},
  vertexShader:'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform samplerCube mirror;uniform vec3 mirrorAt,mirrorLo,mirrorHi,place;varying vec3 vP,vN;
   // The lamps are a thousand times brighter than what lies round them.
   // Mixed as film would show them their edges run smooth across a texel,
   // where a plain mix of light leaves a stair.
   vec3 film(vec3 v,float n,float level){
    vec3 c=textureLod(mirror,v,level).rgb*n;
    return c/(c+.3);
   }
   vec3 image(vec3 v,float level,float F){
    vec3 a=abs(v);float m=max(a.x,max(a.y,a.z)),N=float(textureSize(mirror,int(level)).x);
    vec3 p=v/m,s=a.x==m?vec3(0.,1.,0.):vec3(1.,0.,0.),t=a.z==m?vec3(0.,1.,0.):vec3(0.,0.,1.);
    vec2 q=vec2(dot(p,s),dot(p,t))*.5*N+.5*N-.5,f=fract(q),o=(floor(q)+.5)*2./N-1.;
    vec3 face=p-s*dot(p,s)-t*dot(p,t);float e=2./N;
    vec3 c=mix(mix(film(face+s*o.x+t*o.y,F,level),film(face+s*(o.x+e)+t*o.y,F,level),f.x),
     mix(film(face+s*o.x+t*(o.y+e),F,level),film(face+s*(o.x+e)+t*(o.y+e),F,level),f.x),f.y);
    return .3*c/max(vec3(.004),1.-c);
   }
   void main(){
    vec3 d=normalize(vP-cameraPosition+place),n=normalize(vN);
    if(dot(n,d)>0.)n=-n;
    float F=.018+.85*pow(1.-abs(dot(n,d)),5.);
    vec3 r=reflect(d,n),a=(mirrorHi-vP)/r,b=(mirrorLo-vP)/r,t=max(a,b);
    // Beds that the picture saw from low down are drawn out into streaks.
    // Those parts come from a coarser level.
    vec3 to=vP+r*max(0.,min(t.x,min(t.y,t.z)))-mirrorAt;
    float drawn=t.z<min(t.x,t.y)?length(to)/max(.01,abs(to.z)):1.;
    gl_FragColor=vec4(image(to,floor(clamp(log2(drawn)+1.2,1.,6.)),F),${domeSpec.glassTransmission}/.95*(1.-F));
   }`})
 const o=new T.Mesh(g,m);o.name='panes-within';o.renderOrder=-1
 return o
}
// Light of the beds on the visitor's suit: four numbers per colour.
export const visitorLight={value:Array.from({length:4},()=>new T.Vector3())}
// The share of what comes off the sunlit ground: all of it in the open, and
// a fifth under the glass, where beds, frame and floor are in the way.
export const openGround={value:1}
export function lightVisitor(m){
 if(!m?.isMeshStandardMaterial||m.userData.visited)return
 m.userData.visited=true
 const old=m.onBeforeCompile,key=m.customProgramCacheKey
 m.customProgramCacheKey=()=>key.call(m)+'-visit'
 m.onBeforeCompile=(sh,r)=>{
  old.call(m,sh,r)
  sh.uniforms.visitorLight=visitorLight;sh.uniforms.openGround=openGround
  sh.fragmentShader='uniform vec3 visitorLight[4];uniform float openGround;\n'+sh.fragmentShader
   .replace('float beam=directionalLights[0].color.g;','float beam=directionalLights[0].color.g*openGround;')
   .replace('#include <lights_fragment_end>',`
   {vec3 q=geometryNormal*mat3(viewMatrix);radiance*=openGround;irradiance=irradiance*openGround+max(vec3(0.),visitorLight[0]+visitorLight[1]*q.x+visitorLight[2]*q.y+visitorLight[3]*q.z);}
   $&`)
 }
}
export function domeRoom(model){
 const {root,mesh,uniforms,room}=model,home=roomGround(room)
 const grip=sleeves([[...room.grip,2],...roomRails(root,'dome')],.5,.03);root.add(grip)
 const cast=mesh.customDepthMaterial=new T.ShaderMaterial({uniforms:{lo:uniforms.lo,size:uniforms.size},side:T.DoubleSide,
  vertexShader:'uniform vec3 lo;uniform float size;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(lo+position*size,1.);}',
  fragmentShader:'#include <packing>\nvoid main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}'})
 mesh.castShadow=true
 // The room depth shader decodes immutable room coordinates. Neither
 // the visitor lighting nor the interior mirror deforms these beds.
 cast.userData.surveyed=true
 const ranges=domeRanges(mesh.geometry,uniforms)
 const glass=panes(uniforms),sh=new Float32Array(12)
 root.add(glass)
 let at=plan.domes[0],view=null,hidden=[]
 const o=()=>[at.x,at.y,at.z+deck]
 const ground={support(x,y,z){const [a,b,c]=o(),h=home.support(x-a,y-b,z-c);return h===null?null:h+c},
  solid(x,y,z,r){const [a,b,c]=o();return home.solid(x-a,y-b,z-c,r)}}
 function lights(){
  return view.scene.children.filter(q=>q.isDirectionalLight&&q.castShadow)
 }
 mesh.onBeforeRender=()=>{
  if(!view)return
  const [near,far]=lights()
  uniforms.sunLux.value.setRGB(0,0,0)
  if(!far?.shadow.map||!near.shadow.map)return
  uniforms.sunNear.value=near.shadow.map.texture;uniforms.sunFar.value=far.shadow.map.texture
  uniforms.sunNearAt.value.copy(near.shadow.matrix);uniforms.sunFarAt.value.copy(far.shadow.matrix)
  uniforms.sunDir.value.copy(near.position).sub(near.target.position).normalize()
  uniforms.sunLux.value.copy(near.color).multiplyScalar(near.intensity/LUX*domeSpec.glassTransmission)
  const depth=l=>.045/(l.shadow.camera.far-l.shadow.camera.near)
  uniforms.sunEdge.value.set(depth(near),4*depth(far),far.shadow.rowOffset||0,0)
 }
 return {room,model,ground,light:{key:room.key,share:room.share},
  get at(){return at},
  door(i){const d=plan.domes[i],q=room.door;return {x:d.x+q.x,y:d.y+q.y,z:d.z+deck,yaw:q.yaw}},
  // Link the headset programs at entry. Mirror pictures can wait until
  // the room is visited, while the visor is still black.
  *prepare(next,job){
   const {renderer,detector}=next.host
   if(job){
    // Use the exterior lights without attaching the beds to the base.
    // The panes stay out of the cube pictures. Three draws the back
    // of the first (single-sided) group into both solar maps.
    const rig=new T.Scene()
    next.scene.traverseVisible(o=>{if(o.isLight)rig.children.push(o)})
    cast.side=T.BackSide
   job.collect(rig,new T.PerspectiveCamera(),detector.hdr,[...root.children,new T.Mesh(mesh.geometry,cast)])
    return
   }
   if(!uniforms.mirror.value){
    root.position.set(0,0,0);uniforms.place.value.set(0,0,0)
    glass.removeFromParent();model.reflect(new T.Scene());root.add(glass);yield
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
  enter(next,i){
   this.leave()
   view=next;at=plan.domes[i]
   root.position.set(...o());uniforms.place.value.set(...o())
   view.scene.add(root)
   view.scene.userData.cropEye=(list,camera)=>ranges?.(list,camera,mesh)
   const houses=view.scene.getObjectByName('glasshouses'),lamps=houses.getObjectByName('horticultural-lighting')
   // Leave out the beds and lamps of this house alone.
   const cut=(g,a,b)=>{hidden.push([g,g.drawRange.start,g.drawRange.count]);g.setDrawRange(a,b)}
   // From the indoor passage the last outdoor eye can still be far
   // away. The first eye inside may switch the bed mesh after entry.
   // Each level has its own triangle boundary between the two houses.
   for(const g of houses.userData.visitGeometry()){
    const half=firstHouse(g)
    cut(g,i?0:half,i?half:Infinity)
   }
   const skins=houses.getObjectByName('inner-glazing').geometry,n=skins.attributes.position.count/2
   cut(skins,i?0:n,n)
   if(i===0)cut(lamps.geometry,whiteLamps(lamps.geometry,0),Infinity)
   else cut(lamps.geometry,0,firstHouse(lamps.geometry))
  },
  leave(){
   if(view)delete view.scene.userData.cropEye
   for(const [g,start,count] of hidden)g.setDrawRange(start,count)
   hidden=[];root.removeFromParent();view=null
   for(const v of visitorLight.value)v.set(0,0,0)
   openGround.value=1
  },
  // Light on the visitor, and the visitor's shadow on the beds.
  update(u,time){
   const e=u.walker.w.crew.eva,[a,b,c]=o(),q=uniforms.body.value
   q[0].set(e.x-a,e.y-b,e.z-c+1.45,.24);q[1].set(e.x-a,e.y-b,e.z-c+1.0,.27);q[2].set(e.x-a,e.y-b,e.z-c+.55,.19);q[3].set(e.x-a,e.y-b,e.z-c+.16,.17)
   model.update(time)
   model.lightAt([e.x-a,e.y-b,e.z-c+1.2],sh)
   openGround.value=.2
   for(const [i,k] of [0,9,3,6].entries())visitorLight.value[i].set(sh[k],sh[k+1],sh[k+2]).multiplyScalar(LUX*(i?1.023328:.886227))
   grip.material.color.copy(sleeve(time,900))
  },
  dispose(){this.leave();cast.dispose();model.dispose()}}
}
