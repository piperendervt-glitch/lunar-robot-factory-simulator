import {ShaderChunk} from 'three'
import {cinematicHardware,launchStock,compactStock,compactHelpers} from './cinematic-hardware.mjs'

// A second, shorter scale than the 32 cm finish map. Work in a part's
// undeployed coordinates where available. The gradient is analytic, and
// each wave dies away before it could alias to a lower frequency.
const grain=`
 {
  float film=float(code==4.||code==5.);
  float machined=float(code>=1.&&code<=3.);
  float enamel=float(code==6.||code==11.);
  float jacket=float(code==7.);
  float pv=float(code==8.);
  // Three non-parallel wave vectors. Foil has millimetre pleats,
  // turning marks are finer and oriented across the polishing axis.
  vec2 scale=vec2(1.-.88*machined,1.)/(.0016+.0074*film);
  mat3x2 waves=mat3x2(.91,.43,-.47,.71,.23,-1.27);
  vec3 phase=(partUV*scale)*waves*6.283185;
  vec3 resolved=1.-smoothstep(vec3(1.57),vec3(3.14),fwidth(phase));
  vec3 grooves=cos(phase)*resolved;
  float strength=.052*film+.023*machined+.011*enamel+.017*jacket;
  vec2 slope=exposed*strength*(waves*grooves)*vec2(1.-.88*machined,1.);
  // Lift the two partial derivatives into the surface tangent plane.
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 u=cross(dy,normal),v=cross(normal,dx);
  float det=dot(dx,u);
  vec3 grad=u*dot(dFdx(partUV),slope)+v*dot(dFdy(partUV),slope);
  normal=normalize(normal-grad*sign(det)/max(1.e-12,abs(det)));
  float grainDelta=.5*strength*dot(grooves,vec3(1.));
  roughnessFactor=clamp(roughnessFactor+exposed*(grainDelta-.045*film-.055*machined-.035*enamel+.06*jacket),.06,1.);
  // Use the same coated-cell reference on the older blue panels. Metal
  // corrections, like the existing scratches, vanish under settled dust.
  metalnessFactor=clamp(metalnessFactor+exposed*(.08*film+pv*(.18-baseMetal)),0.,exposed);
 }
`

function addGrain(sh,kind,cinematic){
 const packed=kind==='pack',launcher=kind==='launcher'
 const mapped=sh.fragmentShader.includes('vec3 across=cross(normal,tbn[0]);')
 const marker=mapped?'vec3 across=cross(normal,tbn[0]);':'#include <clearcoat_normal_fragment_begin>'
 if(packed){
  // The Ryugu vehicle shares a single plain material across all parts.
  sh.vertexShader='attribute vec3 finish,surf; varying vec3 vAlloy;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','$&\nvAlloy=vec3(surf.xy,finish.x);')
  sh.fragmentShader='varying vec3 vAlloy;\n'+sh.fragmentShader
 }
 if(!mapped&&!launcher){
  sh.vertexShader='varying vec2 vPartUV;\n'+sh.vertexShader.replace('#include <begin_vertex>',`$&
   vec3 axis=abs(normal);
   vPartUV=axis.z>=max(axis.x,axis.y)?position.xy:axis.y>=axis.x?position.xz:position.yz;`)
  sh.fragmentShader='varying vec2 vPartUV;\n'+sh.fragmentShader
 }
 const compact=cinematic&&!launcher&&!mapped
 if(compact)sh.fragmentShader=compactHelpers+sh.fragmentShader
 const material=launcher?`
  float code=blanket>.5?4.:alloy>.5?1.:6.;
  float exposed=1.;
  vec2 partUV=vec2(vTank.x+.79*vTank.y,vTank.z);`:packed?`
  float code=mod(floor(vAlloy.z+.5),32.);
  float exposed=1.;
  vec2 partUV=vPartUV;
  roughnessFactor=vAlloy.y;
  metalnessFactor=vAlloy.x;`:`
  float code=mod(floor(vFinish.x+.5),32.);
  float exposed=1.-coating;
  vec2 partUV=${mapped?'vUv*.32':'vPartUV'};`
 sh.fragmentShader=sh.fragmentShader.replace(marker,`{
  ${material}
  float baseMetal=${kind==='paint'?'vSurf.x':'metalnessFactor'};
  ${grain}${compact?compactStock:''}
 }
 ${marker}`)
}

// Treat the pixel as a unit square with a locally linear normal field.
// Its variance in either axis is 1/12. Combine this with alpha^2 for
// GGX (alpha = roughness^2) as a lower bound, keeping Three's existing
// filter for the underlying geometry instead of counting it twice.
function filterHighlights(sh){
 sh.fragmentShader=sh.fragmentShader
  .replace('#include <lights_physical_fragment>',ShaderChunk.lights_physical_fragment)
  .replace('material.roughness += geometryRoughness;',`
   vec3 nx=dFdx(normal),ny=dFdy(normal);
   float variance=(dot(nx,nx)+dot(ny,ny))/12.;
   material.roughness=max(material.roughness+geometryRoughness,
     sqrt(sqrt(pow2(pow2(material.roughness))+variance)));`)
  .replace('material.clearcoatRoughness += geometryRoughness;',`
   material.clearcoatRoughness=max(material.clearcoatRoughness+geometryRoughness,
     sqrt(sqrt(pow2(pow2(material.clearcoatRoughness))+variance)));`)
}

const active=new WeakMap()
export const finishMode=g=>(g?.photoFinish?1:0)+(g?.specularAA?2:0)+(cinematicHardware(g)?4:0)

// Install only on the selected hardware material. No scene traversal,
// extra textures, shader branches or changes to ordinary shader keys.
export function photoFinish(material,g,kind='pack'){
 const mode=finishMode(g)&(material.userData?.tourHardware?3:7),old=active.get(material)
 if(mode===(old?.mode??0))return material
 if(old){
  material.onBeforeCompile=old.compile
  material.customProgramCacheKey=old.key
  active.delete(material)
 }
 if(mode){
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey
  const id=key.call(material)+'-finish-'+kind+mode
  active.set(material,{mode,compile,key})
  material.customProgramCacheKey=()=>id
  material.onBeforeCompile=(sh,renderer)=>{
   compile.call(material,sh,renderer)
   // Physical lunar panels install their own finish while compiling.
   // Detached samples, the launcher and the Ryugu pack keep the short waves.
   if(mode&1&&!sh.fragmentShader.includes('vSheetInfo'))addGrain(sh,kind,mode&4)
   if(mode&4&&kind==='launcher')launchStock(sh)
   if(mode&2)filterHighlights(sh)
  }
 }
 material.needsUpdate=true
 return material
}
