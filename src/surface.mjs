// The reference coordinates live on the actual vertices. No world or camera
// transform is involved in projecting the paint, even on an articulated link.
import * as T from 'three'
import {lunar} from './regolith.mjs'
import {solarShader} from './shadows.mjs'
import {wearerReceiver} from './wearer-shadow.mjs'
import {model} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'
import {landerFinish} from './cinematic-lander.mjs'
import {cameras} from './projection.mjs'
import {decodeDepth,photoSize as size,farCode} from './depth.mjs'
import {applyVisibility,bakeVisibility} from './visibility.mjs'
import {hardwareFinish} from './finish.mjs'
import {localLight} from './photo-light.mjs'
import {stockMetal,tourShell} from './future-metal.mjs'
import {heavyLight} from './heavy-light.mjs'
import {orbitReady} from './orbit-atlas.mjs'

// All views can decode while the scene is assembled, including references
// for equipment that first appears during draw(). Keep file:// self-contained.
export let photosReady=orbitReady
async function unpackDepth(data){
 const bytes=atob(data),out=new Uint8Array(bytes.length)
 for(let i=0;i<bytes.length;i++)out[i]=bytes.charCodeAt(i)
 const raw=new Blob([out]).stream().pipeThrough(new DecompressionStream('gzip'))
 return decodeDepth(new Uint16Array(await new Response(raw).arrayBuffer()))
}
function referenceAttributes(root,slot){
 return root.meshes.map(({geometry:g,matrixWorld:m})=>({
  ['reference'+slot]:g.attributes.position.clone().applyMatrix4(m),
  ['facing'+slot]:g.attributes.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(m))
 }))
}
function bindPhotos(name,root,slot){
 const layers=Object.entries(__TEXTURES__[name])
 const cams=cameras(new T.Box3().setFromObject(root,true))
 const reference=referenceAttributes(root,slot)
 let fine
 const refs=rich=>rich?(fine??=referenceAttributes(withDetail(()=>model(name)),slot)):reference
 // Depth testing in the unposed reference prevents printing a wheel on the
 // chassis behind it. One array per type keeps sampler use independent of views.
 const depths=new Uint16Array(size*size*layers.length)
 const rgba=new Uint8Array(depths.length*4)
 const map=new T.DataArrayTexture(rgba,size,size,layers.length)
 map.colorSpace=T.SRGBColorSpace
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true
 const depth=new T.DataArrayTexture(depths,size,size,layers.length)
 depth.format=T.RedIntegerFormat;depth.type=T.UnsignedShortType
 // A first draw can precede image decoding. Even with paint weight zero,
 // WebGL checks zRef's unsigned sampler against its bound texture. Upload
 // the zero-filled integer array on demand, then refresh it after decode.
 depth.needsUpdate=true
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 async function pixels(url){
  const img=new Image()
  img.src=url;await img.decode()
  ctx.drawImage(img,0,0,size,size)
  return ctx.getImageData(0,0,size,size).data
 }
 const ready={value:0}
 const done=Promise.all(layers.map(async ([,{color,rough,depth:data}],i)=>{
  const off=i*size*size
  const [image,z]=await Promise.all([pixels(color),unpackDepth(data)])
  depths.set(z,off)
  rgba.set(image,4*off)
  if(rough){
   const gray=await pixels(rough)
   for(let j=0;j<gray.length;j+=4)rgba[4*off+j+3]=gray[j]
  }
 })).then(()=>{ready.value=1})
  .catch(e=>console.warn('Surface image unavailable',name,e))
  // Even the vertex-colour fallback must bind a matching integer sampler.
  .finally(()=>{depth.needsUpdate=map.needsUpdate=true})
 // All single-pose models with the same directions share a compiled shader.
 // Calibration varies by assembly, so supply centre and scales as uniforms.
 const uniforms={['photo'+slot]:{value:map},['zRef'+slot]:{value:depth},['ready'+slot]:ready,
  ['centre'+slot]:{value:new T.Vector3(...cams.front.center)},
  ['scales'+slot]:{value:layers.map(([dir])=>new T.Vector2(cams[dir].span,cams[dir].far-cams[dir].near))}}
 const layout=layers.map(([dir,{rough}])=>dir+(rough?'*':'')).join(',')
 const vec=a=>'vec3('+a.join(',')+')'
 function paint(stage){
 let code=''
 for(const [i,[dir,{rough}]] of layers.entries()){
  const {normal,right,up}=cams[dir]
  code+=`{
   vec3 p=vRef${slot}-centre${slot};
   vec2 dims=scales${slot}[${i}];
   float cosine=max(0.,dot(vFacing${slot},${vec(normal)}));
   vec3 uv=vec3(.5+vec2(dot(p,${vec(right)}),-dot(p,${vec(up)}))/dims.x,${i}.);
   float z=float(texture(zRef${slot},uv).r)/${farCode}.;
   float dz=(.5-dot(p,${vec(normal)})/dims.y-z)*dims.y;
   float w=ready${slot}*step(z,1.)*pow(cosine,4.)*step(abs(dz)*cosine,dims.x*${1.5/size});
   ${stage?`vec2 gx=dFdx(uv.xy),gy=dFdy(uv.xy);
   if(w*photoMask>0.){
   vec4 pixel=filteredPaint(photo${slot},uv,gx,gy);
   ${stage>=4?`vec3 soft=textureLod(photo${slot},uv,3.).rgb;
   float detail=dot(pixel.rgb-soft,vec3(.21,.72,.07));
   // One projected texel at the scale of this camera. Reject differences
   // coarser than the reference low pass.
   float fade=1.-smoothstep(3.,8.,max(length(gx),length(gy))*${size}.);
   heights+=vec2(min(.009,dims.x/${size}.),1.)*clamp(detail,-.35,.35)*w*fade;`:''}`
    :`vec4 pixel=readPaint(photo${slot},uv);`}
   tint+=vec4(pixel.rgb,${rough?'pixel.a':'vSurf.y'})*w;
   weight+=w;
   ${stage?'}':''}
  }\n`
 }
 return code
 }
 return {refs,paint,slot,uniforms,layout,count:layers.length,done,map}
}

// Earth follows the Sun and its optional second shadow camera. Leave
// the direct solar beam, its shadow test and local work lights untouched.
export function indirectShader(src){
 const begin=T.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );',`$&
   #if UNROLLED_LOOP_INDEX == 1 && NUM_DIR_LIGHTS == 2 || UNROLLED_LOOP_INDEX == 2
    directLight.color *= access.x;
   #endif`)
  .replace('getAmbientLightIrradiance( ambientLightColor )','access.x * $&')
  .replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )','access.y * $&')
 return src.replace('#include <lights_fragment_begin>',begin)
  .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\niblIrradiance*=access.y;radiance*=access.y;')
}

function paintMaterial(glow,enable,sets,key,clip,finish,tune,close){
 const material=finish?finish.panel(close):new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 const workLight=key==='metal'||key==='tour-metal'?heavyLight(key==='tour-metal'):null
 if(workLight)material.heavyLight=workLight
 material.userData.hardware=true
 if(key==='tour-metal')material.userData.tourHardware=true
 material.defaultAttributeValues={visibility:[1,1],stowed:[1,1],dust:[0],finish:[0,0,0],
  chart:[0,0,0,0],chartInfo:[0,0,0,0],edgeDist:[100,100,100],weather:[0,0,0,0]}
 material.clippingPlanes=clip
 material.customProgramCacheKey=()=>key
 material.onBeforeCompile=sh=>{
  sh.uniforms.uGlow=glow;sh.uniforms.uEnable=enable
  // Repeated fittings have a single visibility bake. The extra pose
  // belongs to the articulated lander. Keep the spare input for the
  // instance colours of the survey lamps and lenses (16 slots on ANGLE).
  const singlePose=sh.instancing&&!sets.length
  const access=singlePose?'visibility':'mix(stowed,visibility,uEnable.z)'
  let attributes='attribute vec3 surf,finish;attribute vec2 visibility'+(singlePose?'':',stowed')+';attribute float dust;uniform vec3 uEnable;'
  let vary='varying vec3 vSurf,vFinish;varying vec3 vExposure;',samplers=''
  // Constant vertex attributes are context state, not saved in the VAO.
  // After switching presets an unbaked mesh can see the previous edgeDist
  // default (100 m) in the visibility slot. Bound both light fractions
  // before interpolation, preserving the full range of the distance.
  let bind=`vSurf=surf;vFinish=vec3(finish.x,finish.yz/255.);vExposure=vec3(clamp(${access},0.,1.),dust);`
  let paint='vec4 basePaint=vec4(diffuseColor.rgb,vSurf.y);'
  const stage=finish?.stage()
  if(stage||finish&&material.defines.WEATHERED)paint+='float printed=0.;vec2 relief=vec2(0.);'
  for(const {slot:i,uniforms,paint:code,count} of sets){
   Object.assign(sh.uniforms,uniforms)
   attributes+=`attribute vec3 reference${i},facing${i};`
   vary+=`varying vec3 vRef${i},vFacing${i};`
   bind+=`vRef${i}=reference${i};vFacing${i}=facing${i};`
   samplers+=`uniform highp sampler2DArray photo${i};uniform highp usampler2DArray zRef${i};
    uniform float ready${i};uniform vec3 centre${i};uniform vec2 scales${i}[${count}];`
   // This is a per-face flag. No depth registration or colour samples
   // are needed on stock that cannot receive a photograph.
   paint+=`${finish?.pressed()?'if(photoMask>0.)':''}{
    vec4 tint=vec4(0.);float weight=0.;
    ${stage?'vec2 heights=vec2(0.);':''}
    ${code(stage)}
    ${stage?`printed=max(printed,step(1e-7,weight));
    relief=mix(relief,heights/max(weight,1e-6),smoothstep(0.,.08,weight));`:''}
    basePaint=mix(basePaint,tint/max(weight,1e-6),photoMask*smoothstep(0.,.08,weight));
   }`
  }
  const weather=material.defines.WEATHERED
  if(weather){
   // Replace dust, keeping even a dual-pose assembly or instanced panel
   // inside the 16 vertex attribute limit.
   attributes=attributes.replace('float dust','vec4 weather')
   vary+='varying vec3 vContact;'
   bind=bind.replace(',dust);',`,weather.x);
    int bank=int(weather.y*65535.+.5);
    vContact=vec3(float(bank>>15),weather.z,float(bank&1023)/1023.);`)
  }
  sh.vertexShader=attributes+vary+'\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\n'+bind)
  sh.fragmentShader=vary+samplers+'uniform float uGlow;uniform vec3 uEnable;\n'+lunar(indirectShader(sh.fragmentShader),true,weather?'lunarCover':'')
   .replace('#include <color_fragment>',`$&
    vec2 access=mix(vec2(1.),vExposure.xy,uEnable.x);
    float coating=vExposure.z*uEnable.y;
    float photoMask=1.;
    ${paint}
    diffuseColor.rgb=mix(basePaint.rgb,vec3(.1375,.1345,.1295),coating);`)
   .replace('#include <roughnessmap_fragment>','$&\nroughnessFactor=mix(basePaint.a,1.,coating);')
   .replace('#include <metalnessmap_fragment>','$&\nmetalnessFactor=vSurf.x*(1.-coating);')
   .replace('#include <emissivemap_fragment>','$&\ntotalEmissiveRadiance+=vColor.rgb*vSurf.z*uGlow*(1.-coating);')
  const tour=key==='tour-metal'&&!stage&&stockMetal(material.defines)
  if(tour)tourShell(sh)
  finish?.compile(sh,sets[0]?.slot,tour,key==='tour-metal')
  solarShader(sh)
  if(key!=='tour-metal'&&key!=='specimen')wearerReceiver(sh)
  localLight(sh,material)
  workLight?.compile(sh)
  // Only the common metal can also carry the heavy machinery flag.
  if(material.defines.SURFACE_SCANS)finish?.scan(sh,key==='tour-metal',!!workLight)
  tune?.(sh)
 }
 // New assemblies can enter after selecting a display preset.
 return finish?finish.prepare(material):material
}

// Detached objects have their original base pigment and finish, no dust,
// powered emitters, exposure history or projected weathering.
export const specimenPaint=()=>paintMaterial({value:0},{value:new T.Vector3(0,0,1)},[],'specimen',null)

export function surfaces(glow,layer,renderer){
 const enable={value:new T.Vector3(1,1,1)},materials=new Map(),baked=new Map(),photos=new Map()
 for(const name of Object.keys(__TEXTURES__)){
  photos.set(name,bindPhotos(name,model(name),name==='lander-closed'?1:0))
 }
 photosReady=Promise.all([orbitReady,...Array.from(photos.values(),p=>p.done)])
 if(__QA__)photosReady.then(()=>performance.mark('surface images ready'))
 const finish=hardwareFinish(renderer,Array.from(photos.values(),s=>s.map)),rigs=[]
 let rich=true
 const build=fn=>rich?withDetail(fn):fn()
 const metal=paintMaterial(glow,enable,[],'metal',null,finish)
 const print=paintMaterial(glow,enable,[],'metal',[layer],finish)
 const stone=finish.stone(paintMaterial(glow,enable,[],'stone',null))
 const sintering=finish.stone(paintMaterial(glow,enable,[],'stone',[layer]))
 function visibility(name,meshes){
  if(!baked.has(name)){
   const bytes=__VISIBILITY__[name]
   if(bytes){
    const data=atob(bytes),out=new Uint8Array(data.length)
    for(let i=0;i<data.length;i++)out[i]=data.charCodeAt(i)
    baked.set(name,out)
   }else baked.set(name,bakeVisibility(new T.Mesh(meshes[0].geometry),192,24))
  }
  return baked.get(name)
 }
 function coating(name,clip){
  const names=name==='lander-open'?['lander-open','lander-closed']:name.startsWith('frame')?['frame']:[name]
  const ceramic=name.startsWith('stone:')||rich&&name.startsWith('frame')
  const sets=ceramic?[]:names.map(n=>photos.get(n)).filter(Boolean)
  let mat=ceramic?(clip?sintering:stone):(clip?print:metal)
  if(sets.length){
   const key=names.join('/')+(clip?'/clip':'')
   const shader=sets.map(s=>s.slot+':'+s.layout).join('/')
   if(!materials.has(key)){
    const lander=name==='lander-open'||name==='lander-closed'
    materials.set(key,paintMaterial(glow,enable,sets,shader,clip?[layer]:null,finish,lander?landerFinish:null))
   }
   mat=materials.get(key)
  }
  return {sets,mat}
 }
 // The simplest frame uses the projected stock photograph instead of
 // the detailed ceramic. Warm its clipped variant on that preset too.
 const printMaterials=()=>rich?[sintering,print]:[sintering,print,coating('frame',true).mat]
 function bind(name,meshes,clip=false){
  const start=__QA__?performance.now():0
  const suffix=rich?'+':''
  applyVisibility(meshes,visibility(name+suffix,meshes),name==='lander-open'?visibility('lander-closed'+suffix,meshes):undefined)
  if(__QA__)performance.measure('hardware visibility',{start,end:performance.now()})
  const {mat,sets}=coating(name,clip)
  meshes.forEach((o,j)=>{
   o.material=mat
   for(const set of sets)for(const [name,attr] of Object.entries(set.refs(rich)[j]))o.geometry.setAttribute(name,attr)
  })
 }
 const podShapes=[[],[]]
 function assembly(name,i){
  const create=()=>build(()=>model(name,metal,i,podShapes[+rich])),o=create()
  bind(name,o.meshes)
  // Keep every joint, lamp and attached payload in its current transform.
  // Only replace vertex buffers, then drive the new joints from this tick.
  rigs.push(()=>{
   const next=create()
   o.meshes.forEach((mesh,j)=>{
    mesh.geometry.dispose()
    mesh.geometry=next.meshes[j].geometry
    delete mesh.userData.pose
   })
   bind(name,o.meshes)
  })
  return o
 }
 function detail(density,texture,graphics){
  finish.detail(density,texture,graphics)
  if(rich===!!density)return false
  rich=!!density
  for(const update of rigs)update()
  return true
 }
 // The wire printer and the sintering bed can run concurrently.
 const wirePrint=plane=>paintMaterial(glow,enable,[],'metal',[plane],finish)
 // A separate program and furnace lights for the excursion. Keep this
 // panel in the common finish registry across quality changes.
 // A close one keeps the photographs of its stock in the headset too.
 const tourMetal=(tune,close)=>paintMaterial(glow,enable,[],'tour-metal',null,finish,tune,close)
 // Unlike the baked hull, close-up shells have no projection attributes.
 let ship
 const landerMetal=()=>ship??=paintMaterial(glow,enable,[],'lander-metal',null,finish,landerFinish)
 return {enable,metal,bind,assembly,detail,build,wirePrint,tourMetal,landerMetal,printMaterials,prepareMaps:finish.prepareMaps,
  ...(__QA__?{manufacture:finish.manufacture}:{})}
}
