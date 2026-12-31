// A repeating 32 cm patch in the undeformed coordinates of each part.
// RG hold the two normal slopes. BA vary roughness and metal fraction.
import {made} from './loading.mjs'
import * as T from 'three'
import {photoSize} from './depth.mjs'
import {microMap,ceramicPaint,ceramicNormal} from './microstructure.mjs'
import {finishMode,photoFinish} from './photo-finish.mjs'
import {surfaceMap} from './surface-map.mjs'
import {manufactured} from './manufactured.mjs'
import {cinematicHardware,firedStock} from './cinematic-hardware.mjs'
import {buildFolds} from './fold-field.mjs'
import {shellFinish} from './fold-optics.mjs'
import {stoneDeposit} from './weathering.mjs'
import {scanSet,scanLevel} from './scan-assets.mjs'
import {bindScans,scanFinish,scanCeramic} from './scan-finish.mjs'

const span=.32
// Keep the original, two-layer map for the orbital launcher, medium
// preset and the unextended fallback. Lunar shells use fold-field.mjs.
export {legacyHeight as foilHeight}
function legacyHeight(u,v){
 const s=Math.sin
 return .0012*Math.abs(s(3*u-2*v+.7*s(4*v)))+
        .0006*Math.abs(s(5*u+7*v+s(2*u-3*v)))+
        .0002*s(17*u+4*v+1.8*s(4*u+2*v))
}
export const slopeByte=(a,b,n)=>Math.round(128+508*(a-b)*n/(2*span))

export function finishMap(n){
 const pixels=new Uint8ClampedArray(n*n*8),height=new Float32Array(n*n)
 const at=(x,y)=>(x+n)%n+n*((y+n)%n)
 const angle=2*Math.PI/n
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)height[at(x,y)]=legacyHeight(x*angle,y*angle)
 for(let y=0;y<n;y++){
  // Fine grinding marks run along the first texture coordinate.
  const v=y*angle,line=Math.sin(47*v+Math.sin(11*v))
  for(let x=0;x<n;x++){
   const i=at(x,y),u=x*angle
   const grain=.7*line+.3*Math.sin(37*v+3*u+2*Math.sin(5*u))
   const k=4*i,j=4*n*n+k
   pixels[k]=128
   pixels[k+1]=128+16*grain
   pixels[k+2]=128+96*grain
   pixels[k+3]=128-80*Math.abs(grain)
   pixels[j]=slopeByte(height[at(x-1,y)],height[at(x+1,y)],n)
   pixels[j+1]=slopeByte(height[at(x,y-1)],height[at(x,y+1)],n)
   const ridge=(height[i]-.001)*1000
   pixels[j+2]=128-90*ridge
   pixels[j+3]=128+75*ridge
  }
 }
 const map=new T.DataArrayTexture(new Uint8Array(pixels.buffer),n,n,2)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.generateMipmaps=map.needsUpdate=true
 return map
}

// Keep the registration depth test at native resolution, even when imposing
// a minimum colour mip. A distant face may need a still coarser level.
const photograph=`
 uniform float uPhotoLOD;
 vec4 readPaint(highp sampler2DArray imageMap,vec3 p){
  vec2 dx=dFdx(p.xy)*${photoSize}.,dy=dFdy(p.xy)*${photoSize}.;
  float extent=max(1.,max(dot(dx,dx),dot(dy,dy)));
  return textureLod(imageMap,p,max(uPhotoLOD,.5*log2(extent)));
 }
`

// The 32 bit is reserved for broad reference paint registered to a JPEG.
// Use the other bits as a material index, independent of tint and dust.
const useTint=` diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.57,.42),temper);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.49,.46),.52*abrasion);`
// On the tour the unscanned shells use the stock finish. Once its
// microstructure has faded, heat tint and thin films can still read
// the grain and grit. Compute texture gradients before branching.
const stockSamples=`
 vec4 grain=(255.*texture(uFinish,vec3(vUv,foil+cloth))-128.)/127.;
 vec4 micro=texture(uMicro,vUv);
 vec4 fine=texture(uMicro,mat2(2.76,-1.81,1.81,2.76)*vUv);
`
const tourSamples=`
 vec4 grain=vec4(0.),micro=vec4(.5),fine=vec4(.5);
 float score=0.;
 vec2 threadUV=mat2(2.76,-1.81,1.81,2.76)*vUv;
 vec2 scoreUV=vUv*vec2(.12,2.2);
 vec2 baseX=dFdx(vUv),baseY=dFdy(vUv);
 vec2 threadX=dFdx(threadUV),threadY=dFdy(threadUV);
 vec2 scoreX=dFdx(scoreUV),scoreY=dFdy(scoreUV);
 if(clear>0.||vFinish.z>0.||glass+cell>0.){
  grain=(255.*textureGrad(uFinish,vec3(vUv,foil+cloth),baseX,baseY)-128.)/127.;
  micro=textureGrad(uMicro,vUv,baseX,baseY);
  fine=textureGrad(uMicro,threadUV,threadX,threadY);
  if(clear*vFinish.y>0.)score=textureGrad(uMicro,scoreUV,scoreX,scoreY).b;
 }
`
const finish=tour=>`
 float id=mod(floor(vFinish.x+.5),32.);
 float gold=float(id==4.),silver=float(id==5.),foil=gold+silver;
 float cloth=float(id==10.),cell=float(id==8.),glass=float(id==9.);
 float paint=float(id==6.||id==11.);
 float brushed=float(id>=1.&&id<=3.);
 float clear=(1.-coating)*(1.-smoothstep(.015,.085,length(fwidth(vUv))));
${tour?tourSamples:stockSamples}
 vec2 fold=2.*(micro.rg-.5)+1.26*(fine.rg-.5);
 float strength=clear*(foil+.42*cloth+brushed);
 float grit=micro.b+fine.b-1.;
${tour?'':' float score=texture(uMicro,vUv*vec2(.12,2.2)).b;'}
 float abrasion=clear*vFinish.y*smoothstep(.53,.79,score+.17*grit+.11*grain.b);
 float temper=vFinish.z*(1.-coating)*(.83+.17*grain.a);
${useTint}
 diffuseColor.rgb*=1.+clear*(.12*grit-.115*length(fold)*foil);
 roughnessFactor=clamp(roughnessFactor+strength*.10*grain.b+
   clear*(.16*grit+.075*length(fold)*foil)*(1.-glass)-.17*abrasion+.11*temper,.06,1.);
 metalnessFactor=saturate(metalnessFactor+.06*grain.a*strength+.13*abrasion);
 vec2 slope=.25*strength*grain.rg+clear*((.34*foil+.048*cloth)*fold+
  (.033*brushed+.035*paint+.023*cloth)*vec2(grit,micro.b-fine.b));
 normal=normalize(normal+slope.x*tbn[0]+slope.y*tbn[1]);
 // The box projection can be sheared. Orthonormalize the GGX axes again
 // after perturbing the normal, including on a degenerate projected face.
 vec3 across=cross(normal,tbn[0]);
 if(dot(across,across)<1e-8)
  across=cross(normal,abs(normal.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.));
 tbn[1]=normalize(across);
 tbn[0]=cross(tbn[1],normal);
`

export function hardwareFinish(renderer,photos=[]){
 const scans=scanSet(renderer)
 let scanned=false,closeUp=false
 const materials=[],stones=[],map={value:null},micro={value:null},minLOD={value:0}
 const debug={value:0},trial={value:-1}
 const ceramic={value:null}
 let size=256,graphics,limit=5,original,extended,filtered,filter=1
 const shells=g=>g?.level==='high'||g?.level==='ultra'||g?.level==='photoreal'&&!!g.photoFinish
 let worker,folds,combined,source
 function selectFinish(){
  const stock=mapped()?extended||original:original
  if(!folds||!stock||!shells(graphics)){map.value=stock;return}
  if(source!==stock){
   combined?.dispose()
   source=stock
   const pixels=new Uint8Array(32*size*size)
   pixels.set(stock.image.data)
   pixels.set(folds,16*size*size)
   combined=stock.clone()
   combined.source=new T.Source({data:pixels,width:size,height:size,depth:8})
   combined.needsUpdate=true
  }
  setFilter(combined,filter)
  map.value=combined
 }
 const stage=()=>size&&graphics?.photoFinish?limit:0
 const formed=g=>g?.level==='photoreal'&&!!g.photoFinish
 const weather=g=>g?.level==='photoreal'&&!!g.weathering
 const mapped=()=>size&&(stage()||weather(graphics))
 const mark=m=>{
  if(scanned||closeUp&&m.userData.close)m.defines.SURFACE_SCANS=1
  else delete m.defines.SURFACE_SCANS
  if(size&&shells(graphics))m.defines.SHELL_OPTICS=1
  else delete m.defines.SHELL_OPTICS
  if(size&&weather(graphics))m.defines.WEATHERED=1
  else delete m.defines.WEATHERED
 }
 function setFilter(texture,value){
  if(texture&&texture.anisotropy!==value){
   texture.anisotropy=value
   texture.needsUpdate=true
  }
 }
 function* prepareMaps(){
  if(!mapped()||extended)return
  original??=finishMap(size)
  const build=surfaceMap(original,true)
  let turns=0
  for(;;){
   const start=performance.now()
   let part
   do{part=build.next()}while(!part.done&&performance.now()-start<7)
   if(typeof __QA__!=='undefined'&&__QA__)performance.measure('surface maps',{start,end:performance.now()})
   made('maps',++turns,40)
   if(part.done){
    extended=map.value=part.value
    setFilter(extended,filter)
    selectFinish()
    break
   }
   yield
  }
 }
 function selectMaps(){
  filter=stage()>=5?Math.min(16,renderer?.capabilities.getMaxAnisotropy()||1):1
  for(const photo of photos)setFilter(photo,filter)
  if(original)selectFinish()
  setFilter(extended,filter)
  ceramic.value??=micro.value
  if(filter>1&&ceramic.value){
   filtered??=ceramic.value.clone()
   setFilter(filtered,filter)
   micro.value=filtered
  }else micro.value=ceramic.value
 }
 const anisotropy=()=>size?.44:0
 function panel(close=false){
  const m=new T.MeshPhysicalMaterial({side:T.DoubleSide,vertexColors:true,
   anisotropy:anisotropy(),anisotropyRotation:Math.PI/2,clearcoat:size?1:0,
   iridescence:size?1:0,iridescenceIOR:1.48})
  m.userData.close=close
  materials.push(m)
  mark(m)
  if(formed(graphics))m.defines.PRESSED_SHEET=1
  if(typeof __QA__!=='undefined'&&__QA__&&limit!==5)m.defines.QA_STAGE=limit
  return m
 }
 const prepare=m=>photoFinish(m,graphics,'paint')
 function detail(quality,textureLevel=2,g){
  const next=!!quality&&scanLevel(g)&&!renderer?.xr?.isPresenting
  const near=!!quality&&!!g?.tourVR&&['high','ultra','photoreal'].includes(g.level)
  const scanChange=scanned!==next||closeUp!==near
  scanned=next;closeUp=near
  const weatherChange=weather(g)!==weather(graphics)
  const switchSurface=shells(g)!==shells(graphics)
  const cinematic=cinematicHardware(g)&&!renderer?.xr?.isPresenting
  const newStock=cinematic!==!!graphics?.cinematic
  const switchMode=scanChange||switchSurface||newStock||(finishMode(g)&3)!==(finishMode(graphics)&3)||formed(g)!==formed(graphics)||weatherChange
  const n=[0,128,256,512][quality]
  const changed=!!size!==!!n
  // Presets can share a texture size. Keep both base maps and their
  // uniform identities alive across toggles at fixed resolution.
  const resize=n!==size
  size=n
  if(changed||switchMode){
   graphics={cinematic,level:g?.level,photoFinish:g?.photoFinish,specularAA:g?.specularAA,weathering:g?.weathering}
   if(weatherChange||changed||scanChange||newStock)for(const m of stones){mark(m);m.needsUpdate=true}
   for(const m of materials)mark(m)
  }
  if(switchMode){
   for(const m of materials){
    if(formed(g))m.defines.PRESSED_SHEET=1
    else delete m.defines.PRESSED_SHEET
    prepare(m)
    m.needsUpdate=true
   }
  }
  minLOD.value=[2,1,0,0][textureLevel]
  if(resize){
   worker?.terminate()
   worker=folds=source=null
   combined?.dispose()
   combined=null
  }
  if(n&&shells(g)&&!worker&&!folds)worker=buildFolds(n,data=>{
   folds=data
   worker=null
   selectFinish()
   if(typeof __QA__!=='undefined'&&__QA__)performance.mark('folds ready')
  })
  if(!resize){
   if(switchMode)selectMaps()
   return
  }
  // Programs may be reused after switching back to a previous preset.
  for(const old of new Set([map.value,original,extended,micro.value,ceramic.value,filtered]))old?.dispose()
  original=extended=filtered=null
  original=map.value=size?finishMap(size):null
  ceramic.value=micro.value=size?microMap(size):null
  selectMaps()
  for(const m of materials){
   m.anisotropy=anisotropy()
   m.clearcoat=m.iridescence=size?1:0
  }
 }
 function stone(m){
  stones.push(m)
  mark(m)
  m.customProgramCacheKey=()=>size?graphics?.cinematic?'ceramic-cinematic':'ceramic':'ceramic-low'
  const prepare=m.onBeforeCompile
  m.onBeforeCompile=sh=>{
   prepare(sh)
   bindScans(sh,scans)
   sh.uniforms.uMicro=ceramic
   if(typeof __QA__!=='undefined'&&__QA__)sh.uniforms.uSurfaceView=debug
   if(!size)return
   ceramic.value??=microMap(size)
   micro.value??=ceramic.value
   sh.vertexShader='varying vec3 vStone,vAxis;\n'+sh.vertexShader
    .replace('#include <begin_vertex>','$&\nvStone=position;vAxis=normal;')
   sh.fragmentShader='varying vec3 vStone,vAxis;uniform sampler2D uMicro;\n'+sh.fragmentShader
    .replace('diffuseColor.rgb=mix(basePaint',ceramicPaint+'\n$&')
    .replace('#include <normal_fragment_maps>',ceramicNormal+(scanned?'\n$&':''))
   if(graphics?.cinematic)firedStock(sh)
   if(scanned)scanCeramic(sh,scans,false)
   if(weather(graphics))stoneDeposit(sh)
  }
  return m
 }
 function compile(sh,slot,tour=false,visit=false){
  if(slot!=null){
   sh.uniforms.uPhotoLOD=minLOD
   sh.fragmentShader=photograph+sh.fragmentShader
   if(stage())sh.fragmentShader=sh.fragmentShader.replace('vec4 readPaint',`
    vec4 filteredPaint(highp sampler2DArray tex,vec3 uv,vec2 dx,vec2 dy){
     float span=max(1e-8,length(dx)+length(dy));
     float scale=max(1.,2.*exp2(uPhotoLOD)/(${photoSize}.*span));
     return textureGrad(tex,uv,dx*scale,dy*scale);
    }
    vec4 readPaint`)
  }
  // Keep this uniform in the material's dictionary even for a program
  // without the sampler. Three reuses the last dictionary on cache hits.
  bindScans(sh,scans)
  sh.uniforms.uFinish=map
  sh.uniforms.uMicro=micro
  if(typeof __QA__!=='undefined'&&__QA__){
   sh.uniforms.uSurfaceView=debug
   sh.uniforms.uTrialWear=trial
  }
  if(!size)return
  original??=finishMap(size)
  selectFinish()
  if(!micro.value){
   micro.value=ceramic.value??=microMap(size)
   selectMaps()
  }
  if(mapped()&&!extended)for(const _ of prepareMaps()){} // synchronous WebGL fallback
  sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`
   vec3 faceAxis=abs(${slot!=null?'facing'+slot:'normal'});
   vec3 part=${slot!=null?'reference'+slot:'position'};
   vUv=(faceAxis.z>=max(faceAxis.x,faceAxis.y)?part.xy:
        faceAxis.y>=faceAxis.x?part.xz:part.yz)/${span};
  `)
  sh.fragmentShader='uniform highp sampler2DArray uFinish;uniform sampler2D uMicro;\n'+sh.fragmentShader
   .replace('float photoMask=1.;','float photoMask=step(31.5,vFinish.x)*.76;')
   .replace('#include <normal_fragment_maps>',finish(tour))
   .replace('#include <clearcoat_normal_fragment_begin>','vec3 clearcoatNormal=normal;')
   .replace('#include <lights_physical_fragment>',T.ShaderChunk.lights_physical_fragment
    .replace('material.clearcoat = clearcoat;', 'material.clearcoat = (1.-coating)*(.15*paint+.32*gold+.08*silver+.72*cell+.85*glass+.12*float(id==1.));')
    .replace('material.clearcoatRoughness = clearcoatRoughness;', 'material.clearcoatRoughness = mix(.29,.105,glass+cell);')
    .replace('material.iridescence = iridescence;', 'material.iridescence = (1.-coating)*(.12*gold+.14*cell+.23*glass+.09*temper*brushed);')
    .replace('material.iridescenceThickness = iridescenceThicknessMaximum;', 'material.iridescenceThickness = 315.+52.*grain.b+26.*grit;')
    .replace('vec2 anisotropyV = anisotropyVector;','vec2 anisotropyV = anisotropyVector * (clear * brushed);'))
  if(stage()||weather(graphics)){
   const pressed=formed(graphics)
   // On formed stock, apply existing wear and deposited dust over the
   // painted numbers too. Other modes keep their original shader order.
   let topcoat=''
   if(pressed||weather(graphics)){
    const dust='diffuseColor.rgb=mix(basePaint.rgb,vec3(.1375,.1345,.1295),coating);'
    sh.fragmentShader=sh.fragmentShader.replace(dust,'diffuseColor.rgb=basePaint.rgb;').replace(useTint,'')
    if(weather(graphics)){
     // Evaluate the intact substrate first. Its colour, finish, print
     // and thermal tint all lie below the exposed metal and dust.
     sh.fragmentShader=sh.fragmentShader
      .replace('float coating=vExposure.z*uEnable.y;','float coating=0.;')
      .replace(/float score=texture\(uMicro,[^;]+;\s*float abrasion=[^;]+;/,'float abrasion=0.;')
     topcoat=useTint.split('\n')[0]
    }else topcoat=useTint+'\n'+dust.replace('basePaint.rgb','diffuseColor.rgb')+'\n'
   }
   manufactured(sh,stage(),pressed,topcoat,weather(graphics),graphics?.cinematic&&!visit)
  }
  if(shells(graphics))shellFinish(sh,stage()>=3)
 }
 const api={detail,panel,compile,stone,prepare,stage,prepareMaps,pressed:()=>formed(graphics),
  scan:(sh,tour,heavy)=>{if(scanned||closeUp)scanFinish(sh,scans,tour,heavy)}}
 if(typeof __QA__!=='undefined'&&__QA__)api.manufacture=({debug:view=0,stage:level=5,wear=-1})=>{
  debug.value=view
  trial.value=wear
  if(limit===level)return
  limit=level
  selectMaps()
  for(const m of materials){
   if(limit===5)delete m.defines.QA_STAGE
   else m.defines.QA_STAGE=limit
   m.needsUpdate=true
  }
 }
 return api
}
