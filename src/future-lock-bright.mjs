// What shines in the airlock: helmets left on the cargo, steel bottles, the
// balls of the hand rails, and two round mirrors that show the car coming.
// They stand outside the light bake, so they take all their light from a
// picture of the lock itself, looked at again whenever the door moves.
import * as T from 'three'
import {lathe as turn,cyl,rod,sheet as skin,group,tilt} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {layers} from './scan-assets.mjs'

const {sin,cos,PI}=Math,tau=2*PI
// The colour of a part comes from its finish, not from its vertices.
const plain='ffffff',lathe=(p,n)=>turn(p,plain,n),sheet=p=>skin(p,plain),C=(x,y,z,r,h,n)=>cyl(x,y,z,r,h,plain,n),R=(a,b,r,n)=>rod(a,b,r,plain,n)
const eyeAt=[1.4,0,2.05],layer=6
const finishes={
 chrome:[[.62,.625,.63],.07,1],steel:[[.55,.555,.55],.23,1],gilt:[[.86,.60,.24],.05,1],
 shell:[[.72,.715,.69],.16,0],black:[[.016,.016,.018],.22,0],amber:[[.62,.21,.03],.30,0]
}
// Everything is made of turned parts, so one list per finish is enough.
function helmets(put){
 const arc=(a0,a1,r,n)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [.165+r*sin(a),r*cos(a)]})
 for(const [x,y,z,yaw] of put)group([x,y,z],yaw,()=>{
  part.chrome(()=>lathe([[0,.128],[.012,.137],[.034,.137],[.040,.128]],48))
  part.shell(()=>lathe(arc(-.95,PI/2,.158,18),48))
  part.gilt(()=>{const rows=[];for(let j=0;j<=14;j++){const v=-.62+1.22*j/14,row=[];for(let i=0;i<=24;i++){const u=(i/24-.5)*2.15;row.push([.1625*cos(v)*cos(u),.1625*cos(v)*sin(u),.165+.1625*sin(v)])}rows.push(row)}sheet(rows)})
  part.black(()=>{for(const s of [-1,1])R([0,s*.15,.165],[0,s*.172,.165],.034,24)})
 })
}
let part
function things(){
 const crate=1.337,low=.751
 helmets([[-5.80,2.60,crate,-1.9],[-4.84,2.64,crate,-1.25],[6.76,-2.62,low,1.3],[5.24,2.62,low,-1.8]])
 // Bottles of breathing gas and a flask of liquid oxygen, on the low crates.
 const bottle=(x,y,z,r,h)=>group([x,y,z],0,()=>{
  part.steel(()=>lathe([[0,0],[0,r*.9],[.015,r],[h*.78,r],[h*.88,r*.84],[h*.94,r*.42],[h,r*.32],[h,0]],40))
  part.amber(()=>lathe([[h*.66,r+.001],[h*.73,r+.001]],40))
  part.chrome(()=>C(0,0,h+.02,.016,.05,16))
  part.black(()=>C(0,0,h+.052,.030,.018,20))
 })
 for(let i=0;i<3;i++)bottle(6.02+.21*i-.42,2.70,low,.085,.62)
 for(let i=0;i<3;i++)bottle(5.62+.20*i,-2.72,low,.08,.55)
 group([-7.95,-2.66,low],0,()=>{
  part.steel(()=>lathe([[0,0],[0,.17],[.02,.185],[.30,.185],[.36,.15],[.40,.075],[.44,.070]],48))
  part.chrome(()=>{C(0,0,.45,.082,.03,32);for(const s of [-1,1]){R([s*.185,0,.20],[s*.235,0,.20],.010,12);R([s*.235,0,.20],[s*.235,0,.31],.010,12);R([s*.235,0,.31],[s*.17,0,.31],.010,12)}})
 })
 helmets([[-7.12,-2.62,low,1.75]])
}
function rails(){
 // The posts at the ends of the hand rails end in a ball.
 for(const s of [-1,1])for(const x of [-8.94,-2.5,2.5,8.94])group([x,s*2.14,0],0,()=>part.chrome(()=>{
  lathe(Array.from({length:17},(_,i)=>{const a=-PI/2+PI*i/16;return [1.152+.054*sin(a),.054*cos(a)]}),32)
  lathe([[1.045,.036],[1.045,.041],[1.105,.041],[1.105,.036]],28)
 }))
 // Mirrors at the dry end, one on each side, for whoever drives in.
 for(const s of [-1,1])group([-8.72,s*2.62,3.30],s>0?.62:PI-.62,()=>tilt([0,0,0],tau/4+.20,()=>{
  part.chrome(()=>lathe(Array.from({length:13},(_,i)=>{const a=.60*(1-i/12);return [-.012+.25/sin(.60)*(cos(a)-cos(.60)),.25*sin(a)/sin(.60)]}),64))
  part.amber(()=>lathe([[-.045,.23],[-.045,.268],[.006,.268],[.006,.246]],64))
  part.black(()=>lathe([[-.045,.23],[-.050,0]],40))
 }))
}
const vertex=`varying vec3 vP,vN,vL;
 void main(){vL=position;vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const fragment=`
 precision highp sampler2DArray;
 uniform samplerCube lockPicture;uniform vec3 origin,tint;uniform float rough,metal;uniform bool stockReady;uniform sampler2DArray stockMaps;
 varying vec3 vP,vN,vL;
 // The lock is a long barrel: move the look-up to where its lining is.
 vec3 toLining(vec3 r){
  vec2 p=vP.yz-vec2(0.,1.748),d=r.yz;float a=max(1e-5,dot(d,d)),b=dot(p,d),c=dot(p,p)-3.7*3.7;
  float t=(sqrt(max(0.,b*b-a*c))-b)/a;
  if(r.z<0.)t=min(t,-vP.z/r.z);
  t=min(t,((r.x>0.?9.6:-9.4)-vP.x)/(abs(r.x)<1e-5?1e-5:r.x));
  return vP+r*max(t,0.)-vec3(${eyeAt.map(v=>v.toFixed(3))});
 }
 void main(){
  vec3 V=normalize(cameraPosition-origin-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;
  float film=0.,hair=0.,soil=.5;
  if(stockReady){
   // Prints of gloves, wipe marks and grit, on the flattest plane of the part.
   vec3 a=abs(n);vec2 q=a.z>max(a.x,a.y)?vL.xy:a.y>a.x?vL.xz:vL.yz;
   vec3 px=dFdx(vL),py=dFdy(vL);vec2 mx=a.z>max(a.x,a.y)?px.xy:a.y>a.x?px.xz:px.yz,my=a.z>max(a.x,a.y)?py.xy:a.y>a.x?py.xz:py.yz;
   soil=textureGrad(stockMaps,vec3(q*3.1,SOIL),mx*3.1,my*3.1).r;
   film=textureGrad(stockMaps,vec3(q*5.3,PRINT),mx*5.3,my*5.3).g;
   hair=smoothstep(.08,.3,textureGrad(stockMaps,vec3(q*4.7,HAIR),mx*4.7,my*4.7).g);
  }
  float dust=smoothstep(.55,1.,n.z)*(.25+.5*smoothstep(.4,.7,soil));
  float r=clamp(rough+.16*film+.14*hair*(1.-.5*metal)+.10*smoothstep(.5,.8,soil),.04,1.);
  float nv=max(.001,dot(n,V)),lod=log2(1.+110.*r*r);
  vec3 ray=toLining(reflect(-V,n)),f0=mix(vec3(.045),tint,metal);
  vec3 F=f0+(max(vec3(1.-r),f0)-f0)*pow(1.-nv,5.);
  vec3 gloss=textureLod(lockPicture,ray,lod).rgb*F;
  vec3 soft=textureLod(lockPicture,toLining(n),6.).rgb;
  vec3 c=gloss*(1.-.55*dust)+soft*(mix(tint*(1.-metal),vec3(.14,.136,.13),dust)+.02*film);
  gl_FragColor=vec4(c,1.);
 }`
export function lockBright(root,scans){
 const parts=Object.fromEntries(Object.keys(finishes).map(k=>[k,[]]))
 // pack() runs a builder from an empty stack: play the whole scene once for
 // each finish and let the parts of the others fall silent.
 const meshes=[],group3=new T.Group()
 const shot=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const picture={value:shot.texture},origin={value:new T.Vector3()}
 for(const [name,[tint,rough,metal]] of Object.entries(finishes)){
  part=Object.fromEntries(Object.keys(parts).map(k=>[k,k===name?fn=>fn():()=>{}]))
  const raw=pack(()=>{things();rails()}),bare=new T.BufferGeometry()
  bare.setAttribute('position',raw.attributes.position);if(raw.index)bare.setIndex(raw.index)
  // A mirror shows every facet, so the turned parts get round normals.
  const g=toCreasedNormals(bare,.7)
  const m=new T.ShaderMaterial({toneMapped:false,side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,
   defines:Object.fromEntries([['SOIL','SurfaceImperfections015'],['PRINT','Smear001'],['HAIR','Scratches005']].map(([k,v])=>[k,2*layers.indexOf(v)+1+'.'])),
   uniforms:{lockPicture:picture,origin,tint:{value:new T.Vector3(...tint)},rough:{value:rough},metal:{value:metal},stockMaps:scans.map,stockReady:scans.ready}})
  const mesh=new T.Mesh(g,m);mesh.castShadow=false;mesh.name='bright-'+name
  meshes.push(mesh);group3.add(mesh)
 }
 part=null
 root.add(group3)
 // One side of the picture at a time: six frames after the door has moved,
 // the lock is reflected as it now is.
 const cube=new T.CubeCamera(.08,40,shot)
 cube.position.set(...eyeAt);cube.layers.set(layer);for(const c of cube.children)c.layers.set(layer)
 root.add(cube)
 let seen=null,side=6,ready=false
 function mark(scene){
  root.traverse(o=>{if(o.isMesh&&!meshes.includes(o))o.layers.enable(layer)})
  scene.traverse(o=>{if(o.isLight)o.layers.enable(layer)})
 }
 function look(renderer,scene,door,near){
  group3.visible=near
  if(!near)return
  root.getWorldPosition(origin.value)
  if(seen===null||Math.abs(door-seen)>.015||(door===0||door===1)&&seen!==door){if(side>5){seen=door;side=0}}
  if(side>5)return
  if(!ready)mark(scene)
  const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),xr=renderer.xr.enabled,shadow=renderer.shadowMap,{autoUpdate,needsUpdate}=shadow,auto=scene.matrixWorldAutoUpdate,bg=scene.background
  if(cube.coordinateSystem!==renderer.coordinateSystem){cube.coordinateSystem=renderer.coordinateSystem;cube.updateCoordinateSystem()}
  root.updateMatrixWorld(true)
  renderer.xr.enabled=false;shadow.autoUpdate=false;shadow.needsUpdate=false;group3.visible=false;scene.background=null
  try{
   // All six the first time, or the metal would be black.
   do{
    shot.texture.generateMipmaps=side===5
    renderer.setRenderTarget(shot,side);renderer.clear();renderer.render(scene,cube.children[side]);side++
   }while(!ready&&side<6)
   ready=true
  }finally{
   renderer.xr.enabled=xr;shadow.autoUpdate=autoUpdate;shadow.needsUpdate=needsUpdate;scene.matrixWorldAutoUpdate=auto;scene.background=bg;group3.visible=true
   renderer.setRenderTarget(old,face,mip)
  }
 }
 return {look,group:group3,shot}
}
