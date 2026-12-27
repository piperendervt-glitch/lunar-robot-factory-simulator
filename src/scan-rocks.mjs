import * as T from 'three'
export {unpackRock,restRock} from './scan-geometry.mjs'
import samples from './scan/rocks.json' with {type:'json'}
import {scanFiles,decodeScan,scanTexture,uploadScan} from './scan-assets.mjs'
import {lunar} from './regolith.mjs'
import {solarShader} from './shadows.mjs'
import {wearerReceiver} from './wearer-shadow.mjs'
import {localLight} from './photo-light.mjs'

const up=new T.Vector3(0,0,1)
let ready,loading
export function prepareRocks(renderer){
 if(!scanFiles||!renderer||renderer.xr?.isPresenting)return
 return loading??=load(renderer)
}
async function load(renderer){
 const set=[],textures=[]
 async function image(file,srgb){
  const t=await scanTexture(renderer,file)
  if(srgb)t.colorSpace=T.SRGBColorSpace
  textures.push(t)
  await uploadScan(renderer,t)
  return t
 }
 try{
  for(const [name,item] of Object.entries(samples)){
   const color=await image(item.color,true),normal=await image(item.normal,false)
   const mesh=await decodeScan(renderer,{item,files:item.lods.map(l=>scanFiles[l.path])})
   const forms=mesh.forms.map(([pos,n,uv,index])=>new T.BufferGeometry()
    .setAttribute('position',new T.BufferAttribute(pos,3))
    .setAttribute('normal',new T.BufferAttribute(n,3))
    .setAttribute('uv',new T.BufferAttribute(uv,2,true))
    .setIndex(new T.BufferAttribute(index,1)))
   set.push({name,item,color,normal,forms,align:new T.Matrix3().fromArray(mesh.align),
    span:new T.Vector3().fromArray(mesh.span)})
  }
  ready=set
  if(typeof __QA__!=='undefined'&&__QA__)performance.mark('rock scans ready')
 }catch(e){
  for(const t of textures)t.dispose()
  console.warn('Using procedural stones',e)
 }
}

// Average the illuminated part of the rough fracture at grazing
// incidence. Both the specimens and their distant substitutes use
// the same 0.09 rad spread. The shadow pass still clips the beam.
export function fractureLight(source){
 return source.replace('float disk=2.*dotNL/max(1e-6,dotNL+mu)',`
    float facet=dot(geometryNormal,directLight.direction);
    float broken=.5*(facet+sqrt(facet*facet+.0081));
    float lit=mix(dotNL,broken,smoothstep(-.23,-.018,facet));
    float disk=2.*lit/max(1e-6,lit+mu)`)
}
function rockMaterial(sample,relief,sun){
 const {item,color,normal,align,span}=sample
 // The mean linear reflectance is also available to the ray scene.
 const m=new T.MeshStandardMaterial({map:color,color:new T.Color(...item.photo.linearRGB),roughness:.94})
 m.userData.hardware=true
 m.customProgramCacheKey=()=>'regolith specimen'
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uRockNormal:{value:normal},uBedRotation:{value:align},
   uRockHeight:{value:span.z},uStoneSun:sun,uStoneGrit:relief})
  const vary='varying mat3 vStoneAxes; varying float vStoneLevel;\n'
  sh.vertexShader=vary+'uniform float uRockHeight;\n'+sh.vertexShader.replace('#include <begin_vertex>',`$&
   // Orthogonal axes, unequal lengths. Their reciprocals give the
   // inverse transpose, including the compression of individual blocks.
   mat3 axes=mat3(instanceMatrix);
   vStoneAxes=mat3(axes[0]/dot(axes[0],axes[0]),axes[1]/dot(axes[1],axes[1]),axes[2]/dot(axes[2],axes[2]));
   vStoneLevel=position.z/uRockHeight;`)
  sh.fragmentShader=vary+`
   uniform sampler2D uRockNormal,uStoneGrit;
   uniform vec4 uStoneSun;
   uniform mat3 uBedRotation;
  `+fractureLight(lunar(sh.fragmentShader,true,'stoneDust'))
   .replace('#include <map_fragment>','diffuseColor.rgb=texture2D(map,vMapUv).rgb;')
   .replace('#include <normal_fragment_maps>',`
    vec3 fineRock=texture2D(uRockNormal,vMapUv).rgb*2.-1.;
    vec3 grainAt=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 grainUV=(grainAt.xy+grainAt.z*vec2(.63,-.76))*.4375;
    vec4 sand=texture2D(uStoneGrit,grainUV)-.5;
    vec3 rockN=vStoneAxes*(uBedRotation*fineRock);
    float contrast=smoothstep(.07,.44,length(fineRock));
    vec3 baseN=normal*mat3(viewMatrix);
    vec3 n=normalize(mix(baseN,rockN*inversesqrt(max(1.e-12,dot(rockN,rockN))),contrast));
    // Loose fines collect behind the block, rising higher on the
    // sheltered side. Retain mineral contrast above the soil line.
    float lee=1.-smoothstep(-.42,.22,dot(n,uStoneSun.xyz));
    float buried=1.-smoothstep(.0,.18+.16*lee,vStoneLevel+.18*sand.r+.053*sand.a);
    float deposit=.06+.77*buried+.105*lee;
    vec3 soilN=normalize(vStoneAxes[2]);
    n=normalize(n+.24*deposit*soilN+vec3(sand.gb,.0)*.18);
    normal=mat3(viewMatrix)*n;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1375,.1345,.1295),deposit)
       *(.84+.16*smoothstep(.0,.16,vStoneLevel)+.23*sand.a);
    stoneDust=.65+.32*deposit;`)
  solarShader(sh)
  wearerReceiver(sh)
  localLight(sh,m)
 }
 return m
}

// Projected diameter on a 1080-line image. The old population and
// distance fade still bound the number of stones and their shadows.
export const rockLevel=px=>px>=112?0:px>=52?1:px>=15?2:-1
export function rockBatches(parent,relief,sun){
 const pool=new T.Group(),batches=[]
 const axis=new T.Vector3(),direction=new T.Vector3()
 let focal=0,cone=0,rev=0,install,trailMode
 function select(camera,idle,trail=false){
  if(!camera||!ready){
   pool.visible=false
   focal=0
   return 0
  }
  if(!batches.length){
   parent.add(pool)
   for(const sample of ready){
    const m=rockMaterial(sample,relief,sun)
    install?.(m)
    for(const form of sample.forms)batches.push({sample,form,m,matrices:[]})
   }
  }
  // The pressure bank intersects the specimen. Its biased receiver
  // can be just inside the closed fracture, beyond the back face.
  // Use the sun-facing surface as the blocker on the excursion.
  if(trail!==trailMode){
   trailMode=trail
   for(const {m} of batches)m.shadowSide=trail?T.FrontSide:null
  }
  pool.visible=true
  const slope=Math.tan(camera.fov*Math.PI/360)/camera.zoom
  const pixels=540/slope
  // Only narrow lenses need an angular guard. Keep the existing wave of
  // tiles during small head turns and refresh well before its margin.
  const forward=axis.set(0,0,-1).applyQuaternion(camera.quaternion)
  if(!focal||Math.abs(pixels/focal-1)>(idle?.04:.2)||pixels>1100&&forward.dot(direction)<(idle?.991:.82)){
   direction.copy(forward)
   cone=Math.cos(Math.atan(slope*Math.hypot(camera.aspect,1))+.25)
   focal=pixels
   rev++
  }
  return rev
 }
 function publish(tiles){
  for(const b of batches)b.matrices.length=0
  for(const tile of tiles)if(tile.rocks)for(const r of tile.rocks)if(!r.down)r.batch.matrices.push(r.matrix)
  for(const b of batches){
   const n=b.matrices.length
   if(!n){
    if(b.o)b.o.visible=false
    continue
   }
   if(!b.o||b.o.instanceMatrix.count<n){
    if(b.o){pool.remove(b.o);b.o.dispose()}
    const o=b.o=new T.InstancedMesh(b.form,b.m,Math.max(8,T.MathUtils.ceilPowerOfTwo(n)))
    o.name='lunar sample '+b.sample.name
    o.castShadow=o.receiveShadow=true
    pool.add(o)
   }
   const o=b.o
   for(let i=0;i<n;i++)o.setMatrixAt(i,b.matrices[i])
   o.visible=true;o.count=n;o.instanceMatrix.needsUpdate=true
   o.boundingBox=o.boundingSphere=null
  }
 }
 function view(){
  return {focal,cone,direction,samples:ready?.map(({item,span})=>({item,span}))}
 }
 function accept(rocks){
  for(const r of rocks||[]){
   r.batch=batches[r.batch]
   r.matrix=new T.Matrix4().fromArray(r.matrix)
  }
 }
 const place=rockPlacement(()=>({focal,cone,direction,samples:ready}),i=>batches[i])
 return {select,place,publish,view,accept,light(fn){install=fn}}
}

// Identical placement in the survey worker and the foreground. Only the
// foreground owns the GPU meshes and texture objects.
export function rockPlacement(view,batch){
 const axis=new T.Vector3(),q=new T.Quaternion(),spin=new T.Quaternion()
 const scale=new T.Vector3(),position=new T.Vector3()
 return function place(s,eye,height){
  const {focal,cone,direction,samples:ready}=view()
  const facing=(s.x-eye.x)*direction.x+(s.y-eye.y)*direction.y+(s.z-eye.z)*direction.z
  const pixels=facing<cone*s.near?Math.min(focal,935):focal
  const level=rockLevel(s.d*pixels/s.near)
  if(level<0)return
  let specimen=Math.floor(s.tone*ready.length)
  const r=Math.max(.04,.3*s.d)
  const dx=height(s.x+r,s.y)-height(s.x-r,s.y)
  const dy=height(s.x,s.y+r)-height(s.x,s.y-r)
  q.setFromUnitVectors(up,axis.set(-dx,-dy,2*r).normalize()).multiply(spin.setFromAxisAngle(up,s.turn))
  const top=.37*s.d*s.flat
  // Use the same long axis and the same bedding depth as the distant
  // fractures. Spread the two tilts independently, with flatter slabs
  // settling closer to the local tangent.
  const sx=s.trail?s.d:s.d*s.long,sy=s.trail?s.d*s.long:s.d
  if(s.trail){
   q.multiply(spin.setFromUnitVectors(up,axis.set(-s.flat*s.lean,-s.flat*s.roll,1).normalize()))
  }
  // A tilted tangent through the centre can bridge a hollow. Test a
  // plane above the sawn end over the entire footprint, including its
  // corners. On a sharp rim use a naturally broken specimen instead
  // of either exposing a cut or burying more than 40% of the stone.
  const {buryFraction,cutType}=ready[specimen].item
  const buried=s.trail?s.sunk:buryFraction,thickness=s.trail?.83*s.d*s.flat:top/(1-buried)
  let sink=0
  if(cutType==='plane'){
   const n=s.d>.4?8:4
   for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    axis.set((i/n-.5)*sx,(j/n-.5)*sy,(.067-buried)*thickness).applyQuaternion(q)
    sink=Math.max(sink,s.z+axis.z-height(s.x+axis.x,s.y+axis.y)+.0002)
   }
   if(sink>(s.trail?0:.4-buried)*thickness){
    specimen=ready.findIndex(o=>o.item.cutType==='none')
    sink=0
   }
  }
  const {item,span}=ready[specimen]
  scale.set(sx/span.x,sy/span.y,s.trail?thickness/span.z:top/(span.z*(1-item.buryFraction)))
  // The outer few millimetres are loose powder. Let the scanned
  // fracture seat into it instead of balancing on the lowest chip.
  if(s.trail&&s.d>=.3)sink+=Math.min(.014,.06*thickness)
  position.set(s.x,s.y,s.z-sink)
  if(s.trail)position.add(axis.set(0,0,(item.buryFraction-buried)*thickness).applyQuaternion(q))
  const matrix=new T.Matrix4().compose(position,q,scale)
  return {batch:batch(3*specimen+level),matrix,x:s.x,y:s.y}
 }
}
