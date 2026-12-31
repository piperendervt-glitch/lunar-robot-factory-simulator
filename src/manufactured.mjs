// All lengths are metres on the unposed part. Keep the layout rules
// independently testable, including the signed half-period at a joint.
import {pitch} from './panel-layout.mjs'
import {tooling,sheetWork,returns} from './sheet-work.mjs'
import {deposits} from './weathering.mjs'
import {hullHelpers,hullFinish} from './cinematic-hardware.mjs'
export {panelCount} from './panel-layout.mjs'
export const seamDistance=(u,w)=>Math.abs(u/w-Math.floor(u/w+.5))*w

const varying='varying vec4 vSheet,vSheetInfo;varying vec3 vEdge;\n'
const helpers=`
 // Box-filter a line or a disc boundary over one pixel. The covered
 // fraction tends to width / footprint for an unresolved groove.
 float lineArea(float d,float width,float pixel){
  return clamp((.5*(width+pixel)-abs(d))/pixel,0.,min(1.,width/pixel));
 }
 float diskArea(float r,float radius,float pixel){
  return saturate(.5+(radius-r)/pixel)*min(1.,3.14159*radius*radius/(pixel*pixel));
 }
 vec3 panelSample(vec2 index,float seed){
  vec3 x=fract(vec3(index,floor(seed*512.))*vec3(.1031,.11369,.15713));
  x+=dot(x,x.yzx+33.33);
  return fract((x.xxy+x.yzz)*x.zyx)*2.-1.;
 }
 vec3 surfaceGradient(vec3 a,vec3 b,float field){
  return a*dFdx(field)+b*dFdy(field);
 }
`

const layout=`
 float exposed=1.-coating;
 vec2 partUV=vUv*.32;
 vec2 wh=vSheet.zw;
 bool valid=min(wh.x,wh.y)>0.;
 vec2 uv=valid?vSheet.xy:partUV;
 float kind=floor(vSheetInfo.y+.5),seed=vSheetInfo.x;
 bool loop=kind==2.,cap=kind==3.;
 vec2 endDist=min(uv,wh-uv);
 float edge=min(vEdge.x,min(vEdge.y,vEdge.z));
 if(kind==1.)edge=min(edge,min(endDist.x,endDist.y));
 if(loop||kind==4.)edge=min(edge,vSheetInfo.w);
 // Dual view-space basis for converting screen derivatives to slopes.
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec3 du=cross(dy,nonPerturbedNormal),dv=cross(nonPerturbedNormal,dx);
 float area=dot(dx,du);
 float inv=sign(area)/max(1e-14,abs(area));
 du*=inv;dv*=inv;
 vec3 axisU=surfaceGradient(du,dv,uv.x),axisV=surfaceGradient(du,dv,uv.y);
 axisU*=inversesqrt(max(1e-10,dot(axisU,axisU)));
 axisV*=inversesqrt(max(1e-10,dot(axisV,axisV)));
 vec2 ux=dFdx(uv),uy=dFdy(uv);
 vec2 footprint=max(vec2(.00001),sqrt(ux*ux+uy*uy));
 float pixel=sqrt(footprint.x*footprint.y);
 vec2 centred=uv-.5*wh;
 bool anod=id==12.,poly=id==7.||id==13.;
 bool copper=id==15.||(id==11.&&vSurf.x>.9);
 // The large flat Al sheets in the lift deck and bay wall share a
 // pigment with the turned shafts. Only the rolled stock has panel joints.
 float shortSide=min(wh.x,wh.y);
 bool deck=id==1.&&vSurf.x>.99&&kind<2.&&shortSide>.55;
 bool cut=(id==1.&&!deck)||(id==3.&&vColor.r>.4)||copper;
 bool blast=id==2.||id==14.||(id==3.&&!cut);
 bool white=id==6.,colour=id==11.&&!copper;
 bool plate=anod||white||colour||deck;
 bool lid=shortSide<.35;
 vec2 count=lid?vec2(1.):max(vec2(1.),floor(wh/${pitch}+.5));
 vec2 size=max(vec2(.0001),wh/count),cellUV=uv/size;
 vec2 index=clamp(floor(cellUV),vec2(0.),count-1.);
 vec3 stock=panelSample(index,seed);
 vec2 inPanel=cellUV-index;
 vec2 margin=min(inPanel,1.-inPanel)*size;
 vec2 side=sign(inPanel-.5);
 vec2 joint=(fract(cellUV+.5)-.5)*size;
 vec2 localSlope=vec2(0.);
 vec3 worldSlope=vec3(0.);
 float polish=0.,cavity=0.,rolledRim=0.;
`

const panels=`
 if(plate&&shortSide>=.12&&printed==0.){
  vec2 distanceToOuter=endDist;
  if(loop)distanceToOuter.x=wh.x;
  // Open chart boundaries already have a real edge. Wrap an integral
  // number of boards around a turned shell, including the closing join.
  vec2 inner=step(.45*size,distanceToOuter)*step(vec2(1.5),count);
  vec2 gap=inner*vec2(lineArea(joint.x,.0015,footprint.x),lineArea(joint.y,.0015,footprint.y));
  float seam=max(gap.x,gap.y);
  localSlope-=.78*gap*clamp(2.*joint/max(footprint,vec2(.0015)),-1.,1.);
  // The folded return on either side catches raking light.
  vec2 lip=inner*vec2(lineArea(abs(joint.x)-.003,.004,footprint.x),
                      lineArea(abs(joint.y)-.003,.004,footprint.y));
  localSlope-=.18*sign(joint)*lip;
  rolledRim=max(lip.x,lip.y);
  // Equally spaced rows, sharing the corner head. Short covers take
  // just those four heads. A circular end has a separate bolt circle.
  vec2 inset=margin-.014;
  vec2 pitch=(size-.028)/max(vec2(1.),floor((size-.028)/.086+.5));
  vec2 nearest=inset-pitch*max(vec2(0.),floor(inset/pitch+.5));
  vec2 bolt=lid?inset:inset.x<inset.y?vec2(inset.x,nearest.y):vec2(nearest.x,inset.y);
  if(cap){
   if((inset.x<inset.y?inner.x:inner.y)<.5||edge<.025)bolt=vec2(10.);
   if(edge<.025){
    float ring=max(.01,.5*shortSide-.014);
    float angle=atan(centred.y,centred.x)/6.2831853;
    float n=floor(6.2831853*ring/.086+.5);
    bolt=vec2(edge-.014,(fract(angle*n+.5)-.5)*6.2831853*ring/n);
   }
  }
  float r=length(bolt);
  float head=diskArea(r,.0034,pixel);
  float rim=max(0.,head-diskArea(r,.0026,pixel));
  float socket=diskArea(r,.00135,pixel);
  localSlope+=bolt*side/max(.0005,r)*(.49*rim-.38*socket);
  localSlope+=.0068*stock.yz+.013*(inPanel-.5);
  float groove=max(seam,min(1.,rim+socket));
  cavity=.91*groove;
  polish+=.05*stock.y+.19*groove-.12*head-.09*max(lip.x,lip.y);
  diffuseColor.rgb*=1.+exposed*(.03*stock.x-.19*head-.84*groove);
  metalnessFactor+=exposed*(.075*head-.12*groove+(anod||deck?.138*stock.z:0.));
 }
`

const bevel=`
 vec3 edgeNormal=surfaceGradient(du,dv,edge);
 float radius=poly?.0019:plate?.0015:.001;
 float reach=max(radius,max(.00001,length(vec2(dFdx(edge),dFdy(edge)))));
 float bevelWeight=saturate(1.-edge/reach)*radius/reach*(1.-foil-cloth);
 vec3 outward=-edgeNormal*inversesqrt(max(1e-10,dot(edgeNormal,edgeNormal)));
 worldSlope+=bevelWeight*outward;
 polish-=.085*bevelWeight;
`

// Filtering only the normal loses the thin specular lobe when the bevel
// is subpixel. Integrate the direct solar return from the arc separately,
// using the shadowed light and the same coverage as the normal correction.
const edgeLight=`
 #if UNROLLED_LOOP_INDEX == 0
  if(bevelWeight>0.){
   vec3 bevelHalf=normalize(geometryViewDir+directLight.direction);
   vec3 arc=normalize(nonPerturbedNormal+outward*clamp(dot(bevelHalf,outward)/max(.1,dot(bevelHalf,nonPerturbedNormal)),0.,1.));
   float alignment=saturate(dot(arc,bevelHalf));
   float sparkle=pow(alignment,32.)*saturate(dot(arc,directLight.direction));
   reflectedLight.directSpecular+=directLight.color*exposed*bevelWeight*(
    material.specularColor+.11)*sparkle*(1.-.65*material.roughness)*(1.-cell-glass);
  }
 #endif
`

const toolTrack='float track=texture(uMicro,work).b*2.-1.;'
const metalPores='vec2 pores=vec2(texture(uMicro,pits).b,texture(uMicro,pits+.38).b)*2.-1.;'
const materials=formed=>`
 // Make the texture periodic in the unrolled circumference. The second
 // scale has a different repeat, so parallel bands do not form a grid.
 vec2 coord=uv/1.28;
 if(loop)coord.x=uv.x/max(wh.x,.0001)*max(1.,floor(wh.x/1.28+.5));
 coord+=vec2(seed,fract(seed*11.3));
 vec4 field=(texture(uFinish,vec3(coord,2.))*255.-128.)/127.;
 float part=2.*vSheetInfo.z-1.;
 float wash=field.b;
 vec2 grainUV=uv;
 vec2 radial=centred*inversesqrt(max(.0000001,dot(centred,centred)));
 if(cap)grainUV=vec2(0.,length(centred));
 float band=cap?2.*texture(uFinish,vec3(seed,grainUV.y/1.28,2.)).a-1.:field.a;
 vec2 work=grainUV*vec2(.095,3.1);
 vec2 pits=uv*.81,peel=uv*.205;
 if(loop){
  vec3 turns=uv.x/max(.0001,wh.x)*max(vec3(1.),floor(wh.x*vec3(.095,.81,.205)+.5));
  work.x=turns.x;pits.x=turns.y;peel.x=turns.z;
 }
 ${formed?'':toolTrack+'\n '+metalPores}
 float process=.03*part;
 if(glass+cell==0.){
  diffuseColor.rgb*=1.+exposed*(.016*part+.004*(2.*seed-1.)*vec3(-1.,0.,1.));
  if(cut||anod||deck){
   ${formed?toolTrack:''}
   float power=anod?.49:1.;
   vec2 acrossTool=cap?radial:vec2(0.,1.);
   localSlope+=acrossTool*power*(.043*track+.012*band);
   process+=power*(.09*track+.047*band);
   diffuseColor.rgb*=1.+exposed*power*(.026*band+.03*track);
   if(deck){
    process+=.09;
    metalnessFactor+=exposed*(-.15+.025*band);
   }else if(anod){
    diffuseColor.rgb*=1.+exposed*.04*part*vec3(-1.,0.,1.);
    process+=.48-vSurf.y;
    metalnessFactor+=exposed*(.65-vSurf.x+.035*band);
   }else{
    process-=.067;
    metalnessFactor+=exposed*(.985-vSurf.x);
   }
   tbn[0]=cap?axisU*radial.y-axisV*radial.x:axisU;
  }else if(blast||poly){
   ${formed?metalPores:''}
   localSlope+=pores*(poly?.05:.037);
   process+=.046*wash+(poly?.05:-.08);
   metalnessFactor+=exposed*(blast?.92-vSurf.x:0.);
   diffuseColor.rgb*=1.+exposed*.019*wash;
  }else if(white||colour){
   vec2 orange=vec2(texture(uMicro,peel).b,texture(uMicro,peel+.37).b)*2.-1.;
   localSlope+=.023*orange*(1.-smoothstep(.001,.003,pixel));
   process+=.04*wash+(white?.16:-.095);
   #ifdef SURFACE_SCANS
   if(!stockReady)
   #endif
   if(white&&printed==0.)diffuseColor.rgb=clamp(diffuseColor.rgb,vec3(.60),vec3(.75));
   diffuseColor.rgb*=1.+exposed*(.024*wash+.007*orange.y-(white?0.:.135));
  }else if(foil+cloth>0.){
   vec2 quilt=valid?wh/max(vec2(1.),floor(wh/(foil>.5?.32:.45)+.5)):vec2(.45);
   vec2 stitch=uv/quilt;
   vec2 join=(fract(stitch+.5)-.5)*quilt;
   float hem=loop?endDist.y:min(endDist.x,endDist.y);
   if(!valid)hem=10.;
   vec2 cushion=sin(6.2831853*stitch)*(1.-smoothstep(.18,.5,footprint/quilt));
   float thread;
   if(foil>.5){
    vec2 ridge=abs(join);
    float nearLine=min(ridge.x,ridge.y);
    float along=ridge.x<ridge.y?uv.y:uv.x;
    float period=loop&&ridge.x>=ridge.y?wh.x/max(1.,floor(wh.x/.012+.5)):.012;
    float hole=length(vec2(nearLine,(fract(along/period+.5)-.5)*period));
    thread=diskArea(hole,.0023,pixel);
    float tape=1.-smoothstep(.025-pixel*.5,.025+pixel*.5,hem);
    #ifndef SHELL_OPTICS
    vec2 bent=field.rg+.32*(texture(uFinish,vec3(coord*3.+.13,2.)).rg*2.-1.);
    float slack=1.-.81*tape;
    localSlope+=slack*(.48*bent-.15*cushion+.19*fold+.081*grain.rg);
    process+=-.15+.13*tape+.064*thread+.04*wash;
    metalnessFactor+=exposed*(.93-vSurf.x-.09*tape-.08*thread);
    diffuseColor.rgb*=1.-exposed*(.13*tape+.09*length(bent));
    #else
    process=0.;
    #endif
   }else{
    vec2 row=abs(join)-.004;
    thread=valid?max(lineArea(row.x,.0016,footprint.x),lineArea(row.y,.0016,footprint.y)):0.;
    vec2 yarn=uv/.00068;
    if(loop)yarn.x=uv.x/wh.x*floor(wh.x/.00068+.5);
    vec2 weave=sin(yarn*6.2831853)*(1.-smoothstep(vec2(.00016),vec2(.00034),footprint));
    // A turned hem pulls oblique gathers into the unsupported cloth.
    // Filter across each crease first, then fade towards the next seam.
    float hemGap=min(abs(join.x),abs(join.y));
    float along=abs(join.x)<abs(join.y)?uv.y:uv.x;
    float gather=(1.-smoothstep(.004,.094,hemGap))*(1.-smoothstep(.004,.013,pixel));
    float pleat=sin(115.*along+33.*hemGap+8.*wash+3.1*field.a);
    gather*=.26+.68*smoothstep(-.2,.37,wash+.25*field.a);
    float seam=1.-smoothstep(.002,.014+pixel,hemGap);
    localSlope+=.061*weave-(valid?.199:.025)*cushion;
    localSlope+=.248*gather*pleat*(abs(join.x)<abs(join.y)?vec2(.28,1.):vec2(1.,.28));
    diffuseColor.rgb*=1.-exposed*(.23*gather*pleat*pleat+.18*seam);
    if(printed==0.)diffuseColor.rgb=min(diffuseColor.rgb,vec3(.73));
    float grazing=pow2(1.-saturate(dot(normal,normalize(vViewPosition))));
    diffuseColor.rgb*=1.+exposed*(-.032+.065*grazing+.18*wash-.113*dot(cushion,cushion));
    process+=-.085+.058*wash;
   }
   localSlope-=.21*thread*sign(join);
   diffuseColor.rgb*=1.-exposed*.29*thread;
   cavity+=.2*thread;
  }
  polish+=process;
 }
 metalnessFactor+=exposed*cell*(.18-vSurf.x);
`

// A dark oxide absorbs much of the diffuse return, but the conductor
// beneath it still reflects the surroundings. Keep the coloured diffuse
// term separate from the Fresnel colour. The cloth distributes reflected
// ground light over a broader lobe around the tangent to the fibres.
const coatingOptics=`
 if(anod||blast||deck){
  float seal=anod?.078+.060*stock.z:blast?.04:.035;
  material.specularColor+=exposed*seal*vec3(.71,.91,1.);
 }
`
const textileLight=formed=>`
 if(cloth>.5){
  float tangentLight=1.-saturate(dot(geometryViewDir,normal));
  // Forward scattering through the fibres: a viewer above the cloth
  // sees the broad sheen of light arriving from the ground behind it.
  float nap=0.;
  #if NUM_HEMI_LIGHTS > 0
   vec3 up=hemisphereLights[0].direction;
   nap=smoothstep(-.1,.65,dot(geometryViewDir,up));
  #endif
  // Strands facing the illuminated bank collect its light on their
  // lower side. Limit the return to the available ground hemisphere.
  float lower=0.;
  #if NUM_HEMI_LIGHTS > 0
   lower=smoothstep(.04,.64,-dot(normal,up));
  #endif
  reflectedLight.indirectDiffuse*=1.+exposed*(.1+1.65*nap+1.42*lower)*(1.+1.8*tangentLight*tangentLight);
 }
 #if NUM_HEMI_LIGHTS > 0 && !defined(SHELL_OPTICS)
 if(foil>.5){
  vec3 ray=reflect(-geometryViewDir,normal);
  float terrain=smoothstep(-.15,.17,-dot(ray,hemisphereLights[0].direction));
  reflectedLight.indirectSpecular+=.72*groundLight*terrain*material.specularColor;
 }
 #endif
`

// The ground can be visible in a rolled return even when the parent
// plane reflects only black sky. Use the existing lower hemisphere.
const edgeBounce=`
 #if NUM_HEMI_LIGHTS > 0
  #ifdef PHOTO_RAYS
  vec3 groundLight=rayGround*exposed;
  #else
  vec3 groundLight=hemisphereLights[0].groundColor*RECIPROCAL_PI*access.y*exposed;
  #endif
  float fromBelow=saturate(.5-.5*dot(reflect(-geometryViewDir,normalize(nonPerturbedNormal+.82*outward)),hemisphereLights[0].direction));
  float grazing=1.-saturate(dot(geometryViewDir,normal));
  vec3 shine=(material.specularColor+.17)*fromBelow;
  reflectedLight.indirectSpecular+=groundLight*shine*.3*(bevelWeight*(1.-cell-glass)+.5*rolledRim);
 #endif
`

const photograph=`
 vec3 emboss=surfaceGradient(du,dv,relief.x);
 worldSlope-=1.8*emboss/max(1.,length(emboss)*3.5);
 polish-=.53*relief.y;
 float recess=max(0.,-relief.y);
 cavity+=.68*recess;
 metalnessFactor+=.18*exposed*relief.y;
 diffuseColor.rgb*=1.+.48*exposed*relief.y;
`

const result=`
 access*=1.-exposed*min(.92,cavity);
 roughnessFactor=clamp(roughnessFactor+exposed*polish,.06,1.);
 metalnessFactor=clamp(metalnessFactor,0.,exposed);
 normal=normalize(normal+exposed*(axisU*localSlope.x+axisV*localSlope.y+worldSlope*(1.-.9*(cell+glass))));
`

export function manufactured(sh,stage,formed=false,topcoat='',weather=false,cinematic=false){
 sh.vertexShader=varying+'attribute vec4 chart,chartInfo;attribute vec3 edgeDist;\n'+sh.vertexShader
  .replace('#include <begin_vertex>',`$&
   vSheet=chart;vSheetInfo=chartInfo;vEdge=edgeDist;
   #if defined(PRESSED_SHEET) && defined(USE_INSTANCING)
    // The optical tracker stacks identical unit-square steel backs.
    // Its deployment changes translation, not the pitch of a pane.
    if(chartInfo.y==1.&&abs(normal.z)>.999&&min(chart.z,chart.w)>.22){
     float pitch=length(instanceMatrix[0].xyz);
     vSheet*=pitch;
     vEdge*=pitch;
     float pane=float(gl_InstanceID);
     vSheetInfo.x=fract(chartInfo.x+pane*(.75487767+.01421*pane));
     vSheetInfo.w=0.;
    }
   #endif`)
 // The quarter-size local lighting pass only consumes depth and a
 // negative RGB sentinel for opaque hardware. Preserve clipping and
 // logarithmic depth but skip all colour, maps and lighting work there.
 if(formed)sh.fragmentShader=sh.fragmentShader.replace('#include <logdepthbuf_fragment>',`$&
  #ifdef PHOTO_FIELD
   if(localImage.x==0.){
    gl_FragColor=vec4(vec3(-1.),-vViewPosition.z);
    return;
   }
  #endif`)
 // The existing wear field vanishes on unused parts. Keep the UV
 // gradients outside the branch as use can vary across a triangle.
 if(formed)sh.fragmentShader=sh.fragmentShader
  // Both dielectric lobes use the finished normal. On the far side of
  // the sheet or in full shadow the direct BRDF is identically zero.
  // The specular arc of the bevel is evaluated separately below.
  .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
   '$&\n if(dotNL==0.||all(equal(directLight.color,vec3(0.))))return;')
  .replace('float score=texture(uMicro,vUv*vec2(.12,2.2)).b;',`
  vec2 scrapeUV=vUv*vec2(.12,2.2);
  vec2 sx=dFdx(scrapeUV),sy=dFdy(scrapeUV);
  float score=0.;
  if(vFinish.y>0.)score=textureGrad(uMicro,scrapeUV,sx,sy).b;`)
  .replace('vec4 grain=(255.*texture(uFinish,vec3(vUv,foil+cloth))-128.)/127.;',`
   vec4 grain=vec4(0.);
   vec2 spanU=dFdx(vUv),spanV=dFdy(vUv);
   if(foil+cell+glass+vFinish.y+vFinish.z>0.)
    grain=(255.*textureGrad(uFinish,vec3(vUv,foil+cloth),spanU,spanV)-128.)/127.;`)
 const edges=formed?bevel.replace('poly?.0019:plate?.0015:.001','(poly||anod)?.003:(plate||blast)?.0026:.001'):bevel
 if(weather){
  // Move the two chart dimensions and its seed into flat storage. Reuse
  // their old interpolators for the three independent inward distances.
  const vary='flat varying vec4 vStock;\n'
  sh.vertexShader=vary+sh.vertexShader
   .replace('#include <project_vertex>',`$&
    vStock=vec4(vSheet.zw,vSheetInfo.x,.49*fract(float(bank>>10)*.618034));
    int foldBits=int(weather.w*65535.+.5);
    vec3 inner=vec3(1.);
    if(foldBits!=0){
     inner=vec3(equal(ivec3(foldBits)&ivec3(1,2,4),ivec3(0)));
     int q=foldBits>>3;
     if(q>0)inner[gl_VertexID%3]=float(q)/float(max(1,8191-q));
    }
    vSheet.zw=inner.xy;vSheetInfo.x=inner.z;`)
  sh.fragmentShader=vary+sh.fragmentShader
   .replace('material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );',
    '$&\nif(coating>0.)material.diffuseColor=mixedDiffuse;')
   .replace('#include <lights_fragment_end>','$&\nreflectedLight.indirectSpecular*=1.-coating;')
   .replace('material.clearcoat = (1.-coating)','material.clearcoat = (1.-max(wearMask.r,wearMask.g))*(1.-coating)')
   .replace('material.iridescence = (1.-coating)','material.iridescence = (1.-wearMask.g)*(1.-coating)')
  if(typeof __QA__!=='undefined'&&__QA__)sh.fragmentShader='uniform float uTrialWear;\n'+sh.fragmentShader
 }
 const useLayout=weather?layout.replace('seed=vSheetInfo.x','seed=vStock.z').replace('wh=vSheet.zw','wh=vStock.xy'):layout
 const body=useLayout+(formed||!stage?'':panels)+(stage>=2?edges:weather?'vec3 outward=vec3(0.);':'')+(stage>=3?materials(formed):'')+
  (formed?sheetWork(stage):'')+topcoat+(stage>=4?photograph:'')+(stage?result:'')+
  (cinematic?hullFinish:'')+(weather?deposits(formed,!(typeof __QA__!=='undefined'&&__QA__&&stage===10)):'')
 sh.fragmentShader=varying+sh.fragmentShader
  .replace('void main() {',helpers+(cinematic?hullHelpers:'')+(formed?tooling:'')+'\n$&')
  .replace('vec3 across=cross(normal,tbn[0]);',body+'\n$&')
 if(stage>=2)sh.fragmentShader=sh.fragmentShader
  .replace(/getDirectionalLightInfo\( directionalLight,[\s\S]*?RE_Direct\( directLight,[^;]+;/,'$&\n'+edgeLight+(formed?`
   #if UNROLLED_LOOP_INDEX == 0
   if(machinery){
    float turned=saturate(dot(normal,directLight.direction)+.18);
    reflectedLight.directSpecular+=directLight.color*exposed*turned*(.02*glint+.01*pressLine);
   }
   #endif
  `:''))
  .replace('#include <aomap_fragment>',edgeBounce+(formed?returns:'')+(weather?`
   #if NUM_HEMI_LIGHTS > 0
    // On hardware in heavy fallout a rolled lip sees the neighbouring
    // powder banks as well as the ground. Only the uncovered conductor
    // reflects them. Use the existing occluded lower hemisphere.
    if(vContact.x<.5&&vContact.z*uEnable.y>.05&&(cut||blast||deck||anod)){
     float bank=smoothstep(.05,.9,vContact.z)*saturate(.5+fromBelow);
     float lip=1.-smoothstep(.002,.013,edge);
     reflectedLight.indirectSpecular+=groundLight*bank*(.03+.15*lip)*vec3(.94,.95,.96);
    }
   #endif
  `:'')+'\n$&')
 if(stage>=3)sh.fragmentShader=sh.fragmentShader
  .replace('material.clearcoat = ',coatingOptics+'\n$&')
  .replace('#include <aomap_fragment>',textileLight(formed)+'\n$&')
  .replace('float strength=clear*(foil+.42*cloth+brushed);','float strength=0.;')
  .replace('.16*grit+.075*length(fold)*foil','.032*grit+.045*length(fold)*foil')
  .replace('normal=normalize(normal+slope.x*tbn[0]+slope.y*tbn[1]);','')
  .replace('.15*paint+.32*gold+.08*silver', '.035*float(white)+.37*float(colour)+.29*float(anod)+.32*gold+.08*silver')
  .replace('anisotropyVector * (clear * brushed)','vec2(0.,exposed*(.63*float(cut)+.31*float(anod)+.37*float(deck)))')
 if(typeof __QA__!=='undefined'&&__QA__){
  sh.fragmentShader='uniform float uSurfaceView;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
   if(uSurfaceView>0.){
    vec3 show=vec3(uv/max(wh,vec2(.001)),seed);
    if(uSurfaceView==2.)show=plate&&printed==0.&&shortSide>=.12?.5+.5*stock:vec3(.008);
    if(uSurfaceView==3.)show=vec3(.02,.85,.52)*(1.-smoothstep(.007,.014,edge))+.003;
    if(uSurfaceView==4.)show=fract(id*vec3(.63,.37,.217));
    ${formed?'if(uSurfaceView==5.)show=vec3(mark,pressLine,lidFace)*1.6+.006;':''}
    outgoingLight=show*show*3.;
    ${weather?'if(uSurfaceView==6.)outgoingLight=vec3(lunarCover);if(uSurfaceView==7.)outgoingLight=wearMask;':''}
   }
   $&`)
 }
}
