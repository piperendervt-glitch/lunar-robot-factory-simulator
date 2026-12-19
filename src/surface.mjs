// The reference coordinates live on the actual vertices. No world or camera
// transform is involved in projecting the paint, even on an articulated link.
import * as T from 'three'
import {model} from './assemblies.mjs'
import {cameras,rasterize} from './projection.mjs'
import {applyVisibility,bakeVisibility} from './visibility.mjs'

const size=1024
function bindPhotos(name,root,slot){
 const layers=Object.entries(__TEXTURES__[name])
 const cams=cameras(new T.Box3().setFromObject(root,true))
 const refs=root.meshes.map(({geometry:g,matrixWorld:m})=>({
  ['reference'+slot]:g.attributes.position.clone().applyMatrix4(m),
  ['facing'+slot]:g.attributes.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(m))
 }))
 // Depth testing in the unposed reference prevents printing a wheel on the
 // chassis behind it. One array per type keeps sampler use independent of views.
 const depths=new Float32Array(size*size*layers.length)
 const rgba=new Uint8Array(depths.length*4)
 const map=new T.DataArrayTexture(rgba,size,size,layers.length)
 map.colorSpace=T.SRGBColorSpace
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true
 const depth=new T.DataArrayTexture(depths,size,size,layers.length)
 depth.format=T.RedFormat;depth.type=T.FloatType;depth.needsUpdate=true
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
 Promise.all(layers.map(async ([dir,{color,rough}],i)=>{
  const off=i*size*size
  depths.set(rasterize(root,cams[dir],size).depth,off)
  rgba.set(await pixels(color),4*off)
  if(rough){
   const gray=await pixels(rough)
   for(let j=0;j<gray.length;j+=4)rgba[4*off+j+3]=gray[j]
  }
 })).then(()=>{map.needsUpdate=true;ready.value=1}).catch(e=>console.warn('Surface image unavailable',name,e))
 const vec=a=>'vec3('+a.join(',')+')'
 let paint=''
 for(const [i,[dir,{rough}]] of layers.entries()){
  const {center,normal,right,up,span,near,far}=cams[dir]
  paint+=`{
   vec3 p=vRef${slot}-${vec(center)};
   float cosine=max(0.,dot(vFacing${slot},${vec(normal)}));
   vec3 uv=vec3(.5+vec2(dot(p,${vec(right)}),-dot(p,${vec(up)}))/${span},${i}.);
   float dz=(.5-dot(p,${vec(normal)})/${far-near}-texture(zRef${slot},uv).r)*${far-near};
   vec4 pixel=texture(photo${slot},uv);
   float w=ready${slot}*pow(cosine,4.)*step(abs(dz)*cosine,${1.5*span/size});
   tint+=vec4(pixel.rgb,${rough?'pixel.a':'vSurf.y'})*w;
   weight+=w;
  }\n`
 }
 return {refs,paint,slot,uniforms:{['photo'+slot]:{value:map},['zRef'+slot]:{value:depth},['ready'+slot]:ready}}
}

// The scene adds the Sun first (the only shadow-casting directional light),
// then Earth. Leave the Sun, its shadow test and local work lights untouched.
export function indirectShader(src){
 const begin=T.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );',`$&
   #if UNROLLED_LOOP_INDEX == 1
    directLight.color *= access.x;
   #endif`)
  .replace('getAmbientLightIrradiance( ambientLightColor )','access.x * $&')
  .replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )','access.y * $&')
 return src.replace('#include <lights_fragment_begin>',begin)
  .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\niblIrradiance*=access.y;radiance*=access.y;')
}

function paintMaterial(glow,enable,sets,key,clip){
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 material.clippingPlanes=clip
 material.customProgramCacheKey=()=>key
 material.onBeforeCompile=sh=>{
  sh.uniforms.uGlow=glow;sh.uniforms.uEnable=enable
  let attributes='attribute vec3 surf;attribute vec2 visibility,stowed;attribute float dust;uniform vec3 uEnable;'
  let vary='varying vec3 vSurf;varying vec3 vExposure;',samplers=''
  let bind='vSurf=surf;vExposure=vec3(mix(stowed,visibility,uEnable.z),dust);'
  let paint='vec4 basePaint=vec4(diffuseColor.rgb,vSurf.y);'
  for(const {slot:i,uniforms,paint:code} of sets){
   Object.assign(sh.uniforms,uniforms)
   attributes+=`attribute vec3 reference${i},facing${i};`
   vary+=`varying vec3 vRef${i},vFacing${i};`
   bind+=`vRef${i}=reference${i};vFacing${i}=facing${i};`
   samplers+=`uniform highp sampler2DArray photo${i},zRef${i};uniform float ready${i};`
   paint+=`{
    vec4 tint=vec4(0.);float weight=0.;
    ${code}
    basePaint=mix(basePaint,tint/max(weight,1e-6),smoothstep(0.,.08,weight));
   }`
  }
  sh.vertexShader=attributes+vary+'\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\n'+bind)
  sh.fragmentShader=vary+samplers+'uniform float uGlow;uniform vec3 uEnable;\n'+indirectShader(sh.fragmentShader)
   .replace('#include <color_fragment>',`$&
    vec2 access=mix(vec2(1.),vExposure.xy,uEnable.x);
    float coating=vExposure.z*uEnable.y;
    ${paint}
    diffuseColor.rgb=mix(basePaint.rgb,vec3(.14,.134,.126),coating);`)
   .replace('#include <roughnessmap_fragment>','$&\nroughnessFactor=mix(basePaint.a,1.,coating);')
   .replace('#include <metalnessmap_fragment>','$&\nmetalnessFactor=vSurf.x*(1.-coating);')
   .replace('#include <emissivemap_fragment>','$&\ntotalEmissiveRadiance+=vColor.rgb*vSurf.z*uGlow*(1.-coating);')
 }
 return material
}

export function surfaces(glow,layer){
 const enable={value:new T.Vector3(1,1,1)},materials=new Map(),baked=new Map(),photos=new Map()
 const metal=paintMaterial(glow,enable,[],'metal',null)
 const print=paintMaterial(glow,enable,[],'metal',[layer])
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
 function bind(name,meshes,clip=false){
  const start=__QA__?performance.now():0
  applyVisibility(meshes,visibility(name,meshes),name==='lander-open'?visibility('lander-closed',meshes):undefined)
  if(__QA__)performance.measure('hardware visibility',{start,end:performance.now()})
  const names=name==='lander-open'?['lander-open','lander-closed']:name.startsWith('frame')?['frame']:[name]
  const sets=names.filter(n=>__TEXTURES__[n]).map((n,i)=>{
   if(!photos.has(n))photos.set(n,bindPhotos(n,model(n),i))
   return photos.get(n)
  })
  let mat=clip?print:metal
  if(sets.length){
   const key=names.join('/')+(clip?'/clip':'')
   if(!materials.has(key))materials.set(key,paintMaterial(glow,enable,sets,key,clip?[layer]:null))
   mat=materials.get(key)
  }
  meshes.forEach((o,j)=>{
   o.material=mat
   for(const set of sets)for(const [name,attr] of Object.entries(set.refs[j]))o.geometry.setAttribute(name,attr)
  })
 }
 function assembly(name,i){
  const o=model(name,metal,i)
  bind(name,o.meshes)
  return o
 }
 return {enable,metal,bind,assembly}
}
