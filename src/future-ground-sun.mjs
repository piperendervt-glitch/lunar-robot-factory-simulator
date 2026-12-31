import * as T from 'three'
import {plan} from './future-plan.mjs'
import {tourWorker} from './future-survey.mjs'
import {surveySun} from './future-sun-survey.mjs'
import {bakeSun,coordinates} from './future-sun-bake.mjs'
import {sunStock,rockStock} from './future-sun-stock.mjs'
import {sunlight,volumeRead} from './future-sun-volume.mjs'

// RGB still holds all 24 bits of hardware depth. Mark the survey in
// the otherwise fractional low byte, away from the exact binary fractions
// produced by normal depth packing. All off-ground receivers continue
// to read both maps, including cached and restored wide-map texels.
function surveyedDepth(side,map,mixed,parkedFrom,bed){
 const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side,map})
 m.userData.surveyed=true
 m.customProgramCacheKey=()=>bed?'survey:ground':mixed?'survey:parked':'survey'
 m.onBeforeCompile=sh=>{
  if(bed)bed.bind(sh,true)
  if(mixed){
   // Reuse the mixed rover program. Each distant part row has its
   // own split between travelling and surveyed machines.
   sh.uniforms.parkedFrom=parkedFrom??{value:-1}
   const {x,y}=plan.rovers[0]
   sh.vertexShader='uniform int parkedFrom; varying float parked;\n'+sh.vertexShader.replace('#include <project_vertex>',
    `$&\n parked=parkedFrom<0?float(distance(instanceMatrix[3].xy,vec2(${x},${y}))>.1):float(gl_InstanceID>=parkedFrom);`)
   sh.fragmentShader='varying float parked;\n'+sh.fragmentShader
  }
  sh.fragmentShader=sh.fragmentShader.replace('packDepthToRGBA( fragCoordZ );',
   '$& '+(mixed?'if(parked>.5)':'')+'gl_FragColor.a=1./255.;')
 }
 return m
}
export function groundReceiver(sh,texture,axis){
 sh.uniforms.surveyLight=texture
 sh.uniforms.surveyAxis=axis??{value:new T.Vector3()}
 // The same material covers the berms and the lock's roof. Only the
 // surveyed ground has an identity world transform.
 sh.vertexShader='varying float gradePlane;\n'+sh.vertexShader.replace('#include <worldpos_vertex>',
  '$&\n gradePlane=float(all(equal(modelMatrix[3].xyz,vec3(0.))));')
 // The factory ray pass is never submitted by the visit. Reuse that
 // sampler slot, including on implementations with a 16 unit limit.
 // The 50 cm viewer-centred horizon otherwise clamps this map a
 // second time, leaving moving stair steps on graded ramp shoulders.
 const fragment=sh.fragmentShader.replace('min(bankDisc,1.-grainShadow)',
  `min(inSurvey(${coordinates})?1.:bankDisc,1.-grainShadow)`).replace(
  'if(rayTile.w>0.&&rayMode.y>0.&&receiveShadow)directLight.color*=texelFetch(rayAtlas,ivec2(gl_FragCoord.xy),0).r;','')
 const start=fragment.indexOf('uniform vec4 sunDisk,'),end=fragment.indexOf('float worldVisibility();')
 if(start<0||end<start)throw Error('Solar projection missing from the survey material')
 const filters=fragment.slice(start,end)
  .replaceAll('unpackRGBAToDepth(','casterDepth(')
  .replace('if(flatDisc>=0.)','if(flatDisc>=0.&&(!onGrade||flatDisc==1.))')
 sh.fragmentShader=fragment.slice(0,start)+`
  ${volumeRead}
  varying float gradePlane;
  bool onGrade=false;
  bool inSurvey(vec2 uv){
   return gradePlane>.5&&max(abs(uv.x-.5),abs(uv.y-.5))<.5&&textureSize(surveyLight,0).x>1;
  }
  float casterDepth(vec4 z){
   return onGrade&&abs(z.a-1./255.)<.5/255.?1.:unpackRGBAToDepth(z);
  }
  #if defined(TOUR_SOFT_SUN) || defined(CINEMATIC_SOIL_SUN)
   // At walking height one 10 cm cell can fill dozens of pixels.
   // Reconstruct static disc coverage with a cubic B-spline. Pair
   // the four nonnegative weights along each axis for bilinear taps.
   // Do not filter the live contact maps or the packed height channel.
   float surveyPenumbra(vec2 uv,vec2 size){
    vec2 p=uv*size-.5,f=fract(p),g=1.-f;
    vec2 a=g*g*g/6.,d=f*f*f/6.;
    vec2 b=(4.+f*f*(3.*f-6.))/6.;
    vec2 left=a+b,right=1.-left;
    vec2 lo=(floor(p)+.5-a/left)/size;
    vec2 hi=(floor(p)+1.5+d/right)/size;
    return mix(
     mix(textureLod(surveyLight,lo,0.).r,textureLod(surveyLight,vec2(hi.x,lo.y),0.).r,right.x),
     mix(textureLod(surveyLight,vec2(lo.x,hi.y),0.).r,textureLod(surveyLight,hi,0.).r,right.x),
     right.y);
   }
  #endif
 `+filters+fragment.slice(end).replace('if(receiveShadow)directLight.color*=solarVisibility();',`
  if(receiveShadow){
   vec2 siteUV=${coordinates};
   onGrade=inSurvey(siteUV);
   // Beyond the surveyed rectangle a terrain vertex can lie on
   // either side of the sampled bed. Leave the ground to its live
   // shadows and horizon. The berms and lock roof still use world Z.
   float daylight=onGrade?texture2D(surveyLight,siteUV).r:(gradePlane>.5?1.:siteDisc(vWorld));
   #if defined(TOUR_SOFT_SUN) || defined(CINEMATIC_SOIL_SUN)
    vec2 cells=vec2(textureSize(surveyLight,0));
    vec2 dx=dFdx(siteUV)*cells,dy=dFdy(siteUV)*cells;
    float footprint=max(dot(dx,dx),dot(dy,dy));
    if(onGrade&&footprint<1.)
     daylight=mix(surveyPenumbra(siteUV,cells),daylight,smoothstep(.25,1.,footprint));
   #endif
   directLight.color*=daylight>0.?min(daylight,solarVisibility()):0.;
   onGrade=false;
  }`)
}

// Start as soon as the visit creates its solar cameras. The horizon
// survey runs alongside the site assembly and the first material links.
export function sunSurvey(day){
 const {sky,edge}=day,len=Math.hypot(sky.x,sky.y)
 const light={u:sky.x/len,v:sky.y/len,el:sky.el,edge}
 let worker,surface
 function stop(){worker?.terminate();worker=null}
 const start=performance.now(),report={}
 if(day.lit>0&&typeof __SURVEY_WORKER__!=='undefined'&&typeof Worker!=='undefined'){
  try{
   worker=tourWorker({name:'tour-sun'})
   worker.onerror=worker.onmessageerror=stop
   worker.onmessage=e=>{surface=e.data;report.surveyMs=performance.now()-start;stop()}
   worker.postMessage(light)
  }catch{stop()}
 }
 function* get(){
  while(worker)yield
  const data=surface??surveySun(light)
  surface=null
  return data
 }
 return {get,stop,start,report,light}
}

export function groundSun(scene,renderer,models,terrain,works,day){
 const {sky}=day
 const {get,stop,start,report,light}=scene.userData.sunSurvey??sunSurvey(day)
 if(typeof __QA__!=='undefined'&&__QA__)scene.userData.bakeStats=report
 const {surveyLight:texture,surveyAxis}=sunlight(scene),depths=new Map()
 surveyAxis.value.set(light.u,light.v,Math.tan(light.el))
 const material=terrain.material,compile=material.onBeforeCompile
 if(scene.userData.cinematic)material.defines.CINEMATIC_SOIL_SUN=1
 material.onBeforeCompile=(sh,r)=>{
  compile.call(material,sh,r)
  groundReceiver(sh,texture,surveyAxis)
  // Three reuses the last uniform dictionary when switching back to a
  // cached XR program. Keep its moving centre even on the photo variant.
  const bed=terrain.userData.xrBed
  if(bed&&material.defines.PHOTO_TILES)sh.uniforms.xrCentre=bed.centre
  else bed?.bind(sh)
 }
 let atlas,collection,terminal
 function tag(o){
  const m=o.material,side=o.userData.visitShadowSide??m.shadowSide??[T.BackSide,T.FrontSide,T.DoubleSide][m.side]
  const rovers=o.name==='rovers'&&!!o.isInstancedMesh
  const split=o.userData.parkedFrom
  const bed=o===terrain&&o.userData.xrBed
  const key=split||bed?o:side+':'+(m.map?.id??'')+':'+rovers
  if(!depths.has(key))depths.set(key,surveyedDepth(side,m.map||null,rovers||!!split,split,bed))
  o.customDepthMaterial=depths.get(key)
  if(bed?.patch)bed.patch.mesh.customDepthMaterial=o.customDepthMaterial
 }
 function collect(){
  if(day.lit<=0)return
  // A scene can be reused for another visit on the same date. Only
  // the arrival has the terminal and the fixed end of its jetway.
  const arrival=!!models.arrival?.visible
  if(terminal!==arrival){
   atlas?.dispose()
   atlas=collection=texture.value=null
   terminal=arrival
  }
  if(!collection&&!atlas)collection=sunStock(scene,models,terrain,works,tag)
 }
 function* prepare(){
  collect()
  if(atlas||day.lit<=0)return
  report.beginMs=performance.now()-start
  const surface=yield* get()
  rockStock(collection,sky)
  try{
   atlas=yield* bakeSun(renderer,collection,surface,light,report)
  }finally{collection=null}
  texture.value=atlas.texture
  report.readyMs=performance.now()-start
 }
 material.addEventListener('dispose',()=>{
  stop()
  for(const m of depths.values())m.dispose()
  atlas?.dispose()
 })
 scene.userData.tagSunCuts=()=>{
  if(atlas)sunStock(scene,models,terrain,works,tag,true)
 }
 scene.userData.collectSun=()=>{
  // The nearby tower feet are the only instanced, front-facing soil
  // in a tour. Include their depth variant in the original link batch.
  models.field.getObjectByName('towers')?.userData.visitGeometry?.()
  collect()
  scene.userData.tagSunCuts()
 }
 scene.userData.bakeSun=prepare
 return {collect,prepare}
}
