import {layers,scanStock,substrates} from './scan-assets.mjs'
import {cabinFinish} from './future-cabin.mjs'

const records=substrates.flatMap(name=>{
 const m=scanStock[name]
 return m?[2*layers.indexOf(name),1/m.sizeM[0],1/m.sizeM[1],2*m.brightnessGain]:[-1,1,1,1]
})
const layout={value:new Float32Array(records)}
const means={value:new Float32Array(substrates.map(k=>scanStock[k]?.roughness||0))}
export {layout as stockLayout,means as stockMeans}
const vertex='varying vec3 stockPoint;\n'
const header=vertex+`
 uniform highp sampler2DArray stockMaps;
 uniform bool stockReady;
 uniform bool strapReady;
 uniform float stockMean[${substrates.length}];
 uniform vec4 stockSpec[${substrates.length}];
 // The projection must be constant over the triangle. Choosing it at
 // each vertex pinches a texture where adjacent cylinder normals switch.
 vec2 sheetPoint(vec3 p,vec3 n){
  vec3 a=abs(n);
  // Rotate this plane onto its nearest axial plane. This preserves
  // length even for a diagonal brace. Keep the map fixed in part space.
  vec3 q=a.z>=max(a.x,a.y)?p:a.y>=a.x?p.xzy:p.yzx;
  vec3 t=a.z>=max(a.x,a.y)?n:a.y>=a.x?n.xzy:n.yzx;
  t*=sign(t.z);
  return q.xy-t.xy*(q.z+dot(t.xy,q.xy)/(1.+t.z));
 }
 vec3 stockTap(float layer,vec2 st,vec2 dx,vec2 dy){
  return textureGrad(stockMaps,vec3(st,layer),dx,dy).rgb;
 }
`
// THREE retains the most recently compiled uniform dictionary when
// returning to a cached program. Keep sampler identities in every variant,
// including the lightweight program that never samples these textures.
export function bindScans(sh,set){
 if(!set)return
 sh.uniforms.stockMaps=set.map
 sh.uniforms.stockReady=set.ready
 sh.uniforms.strapReady=set.tourReady
 sh.uniforms.stockSpec=layout
 sh.uniforms.stockMean=means
}
function install(sh,set,tour){
 bindScans(sh,set)
 sh.vertexShader=vertex+sh.vertexShader.replace('#include <begin_vertex>','$&\nstockPoint=position;')
 sh.fragmentShader=(tour?header:header.replace(' uniform bool strapReady;\n',''))+sh.fragmentShader
}
// Transform the two texture slopes into view space, using the same
// metric as the projection. Explicit gradients keep the mip choice
// independent of both the material branch and changes of projection.
const basis=tour=>`
 vec3 pxS=dFdx(stockPoint),pyS=dFdy(stockPoint);
 vec3 faceS=cross(pxS,pyS);
 faceS*=inversesqrt(max(1e-30,dot(faceS,faceS)));
 vec3 vxS=dFdx(-vViewPosition),vyS=dFdy(-vViewPosition);
 vec2 metres=sheetPoint(stockPoint,faceS);
 vec2 mx=sheetPoint(pxS,faceS),my=sheetPoint(pyS,faceS);
 ${tour?`if(id==17.){
  vec2 arm=vec2(stockPoint.x-sign(stockPoint.x)*1.55,stockPoint.z-.55);
  metres=vec2(.607*atan(arm.x,arm.y),stockPoint.y);
  vec2 tangent=.607*vec2(arm.y,-arm.x)/max(.01,dot(arm,arm));
  mx=vec2(dot(tangent,pxS.xz),pxS.y);
  my=vec2(dot(tangent,pyS.xz),pyS.y);
 }`:''}
 float detS=sign(mx.x*my.y-mx.y*my.x);
 vec3 tu=(my.y*vxS-mx.y*vyS)*detS,tv=(mx.x*vyS-my.x*vxS)*detS;
 tu*=inversesqrt(max(1e-30,dot(tu,tu)));
 tv*=inversesqrt(max(1e-30,dot(tv,tv)));
 float pitchS=max(length(mx),length(my));
`
const layer=name=>String(2*layers.indexOf(name)+1)+'.'
// Build once per program family. IDs 17–23 and the upper paint flag
// occur only on the excursion. The workshop in play still uses bit 64.
const finish=(tour,heavy,lock=false)=>`
 {
 ${basis(tour)}
 if(stockReady&&${tour?'(id!=19.||strapReady)&&':''}id>=1.&&id<=24.&&vSurf.z==0.){
  vec4 spec=stockSpec[int(id)];
  ${tour?`bool capS=id==18.,mudguard=id==17.,frameS=id==21.,tyre=id==20.;
  bool shifted=vFinish.x>=96.&&vFinish.x<128.;
  bool woven=cloth>0.||id==19.;
  bool service=id>=17.&&id<=23.;`:'bool woven=cloth>0.;'}
  vec2 pos=metres*spec.yz;
  vec2 dxS=mx*spec.yz,dyS=my*spec.yz;
  // Compare two samples in the same grain direction. A slow phase
  // change breaks repetitions without doubling seams in quilted fabric.
  float blendWeight=.5+.46*sin(1.23*pos.x+.87*pos.y+id)*cos(.79*pos.y-.36*pos.x);
  vec2 st=pos+fract(vec2(.7161,.3779)*id);
  ${lock?`
  // On the fixed liner the base photograph, two fine slopes and GGX
  // width come from a single footprint. Only the projecting cabinet
  // corners and movable stock use the separate chip channel.
  bool paired=vFinish.x>=128.&&stockPoint.x<9.56&&
    !(abs(abs(stockPoint.y)-3.24)<=.065&&abs(stockPoint.x-3.9)<=.43);
  vec4 scan=textureGrad(stockMaps,vec3(st,spec.x),dxS,dyS);
  vec3 a=scan.xyz;
  vec3 b=paired?vec3(scan.w,0.,.5):stockTap(spec.x+1.,st,dxS,dyS);
  if(!woven&&pitchS<.03){
   vec2 shift=vec2(.421,.627);
   vec4 other=textureGrad(stockMaps,vec3(st+shift,spec.x),dxS,dyS);
   a=mix(a,other.xyz,blendWeight);
   b=mix(b,paired?vec3(other.w,0.,.5):stockTap(spec.x+1.,st+shift,dxS,dyS),blendWeight);
  }`:`
  vec3 a=stockTap(spec.x,st,dxS,dyS);
  vec3 b=stockTap(spec.x+1.,st,dxS,dyS);
  if(!woven&&pitchS<.03){
   vec2 shift=vec2(.421,.627);
   a=mix(a,stockTap(spec.x,st+shift,dxS,dyS),blendWeight);
   b=mix(b,stockTap(spec.x+1.,st+shift,dxS,dyS),blendWeight);
  }
  `}
  float resolved=1.-smoothstep(.004,.036,pitchS);
  vec2 slopes=(2.*a.xy-1.)*resolved;
  ${heavy?'float heightS=b.b-.5;':''}
  float wearS=vFinish.y;
  float dustS=vExposure.z*uEnable.y;
  ${heavy?`float soil=stockTap(${layer('SurfaceImperfections015')},metres*2.,mx*2.,my*2.).r*2.-1.;`:''}
  ${tour?'float chips=0.;':''}
  vec3 pigment=diffuseColor.rgb;
  vec3 n0=normal;
  ${tour?`if(service){
   // A common substrate below dust, independent of the optional
   // presswork, reference photographs and exposure-history maps.
   pigment=basePaint.rgb;
   n0=nonPerturbedNormal;
   metalnessFactor=vSurf.x;
   roughnessFactor=vSurf.y;
   if(mudguard||frameS){
    if(mudguard&&vSurf.x>.4){
     pigment=vec3(.31,.21,.124);
     metalnessFactor=.76;
     roughnessFactor=.34;
     dustS*=smoothstep(.07,.33,dustS);
     soil*=.47;
     slopes*=.16;
     heightS*=.17;
    }
    float cut=.985-.31*wearS;
    chips=wearS*smoothstep(cut-.035,cut+.035,b.g);
    pigment=mix(pigment,vec3(.39,.41,.425),chips);
    metalnessFactor=mix(metalnessFactor,.92,chips);
    roughnessFactor=mix(roughnessFactor,.28,chips);
    slopes*=.34+.59*chips;
   }
   if(capS){
    pigment*=.39;
    dustS*=.52;
    roughnessFactor+=.044;
    vec2 xy=stockPoint.xy;
    float radius=length(xy);
    float phase=radius*2600.;
    float turned=sin(phase)*(1.-smoothstep(.00045,.00145,pitchS));
    float scratches=stockTap(${layer('Scratches005')},metres*2.5,mx*2.5,my*2.5).g;
    vec2 radial=xy/max(radius,.00001);
    slopes=slopes*.4+radial*(.034*turned+.21*scratches);
    roughnessFactor+=.065*turned+.43*scratches;
    pigment*=1.-.5*scratches;
    tbn[0]=tu*radial.y-tv*radial.x;
   }
   if(tyre||frameS||id==22.){
    // Particles leave the contact patch tangent to the tread.
    vec2 rayUV=mat2(.31,-.95,.95,.31)*metres;
    vec2 s=vec2(1.6,19.);
    float streak=stockTap(${layer('SurfaceImperfections015')},s*rayUV,
      s*mat2(.31,-.95,.95,.31)*mx,s*mat2(.31,-.95,.95,.31)*my).r-.5;
    soil+=1.35*streak;
   }
   if(tyre)dustS*=.38;
   if(frameS){
    pigment*=vec3(.72,.73,.72);
    float boot=length((abs(stockPoint.xy)-vec2(.403,1.059))/vec2(.079,.165));
    float sole=1.-smoothstep(.68,1.04,boot+.18*soil);
    dustS*=1.-sole*(.48+.35*smoothstep(-.35,.35,sin(291.*metres.y)));
   }
   float low=saturate(1.04-1.7*stockPoint.z);
   if(!capS&&!tyre)dustS+=.14*low*(1.-dustS)*uEnable.y;
   if(id==23.)dustS*=1.-.73*wearS;
   float pocket=clamp(1.7*soil-1.55*heightS+.16*(.5-blendWeight),-1.,1.);
   coating=saturate(dustS+min(dustS,1.-dustS)*pocket);
  }else`:''}{
   // Existing embossed lettering and local wear remain below the finish.
   if(foil+glass>0.){
    vec2 cellS=floor(metres+vec2(.41,.32));
    vec2 decal=4.*(metres-cellS)+vec2(.41,.32)-.8*fract(cellS.yx*.733);
    float wipe=stockTap(${layer('Smear001')},clamp(decal,0.,1.),mx*4.,my*4.).g;
    float filmDust=uEnable.y*min(.08,.012+dustS*.12)*(1.-wipe);
    pigment=mix(pigment,vec3(.1375,.1345,.1295),filmDust);
    coating=max(coating,filmDust);
    roughnessFactor+=.063*wipe+.12*filmDust;
   }
   if(spec.x==2.&&wearS>0.){
    float abrasionS=wearS*smoothstep(.91,.985,b.g);
    pigment=mix(pigment,vec3(.39,.41,.43),abrasionS);
    metalnessFactor=mix(metalnessFactor,.93,abrasionS);
   }
   ${tour?`if(shifted){
    // shiftFinish already deposited the full mass. A second blanket
    // here obscures the blackened spokes and repaints polished lands.
    if(paint>0.){
     // Oil and embedded powder trail down from the panel returns.
     // Stretch in the long direction, filtering the same scan at
     // its true pixel footprint. Keep the film below loose grains.
     vec2 scale=vec2(3.1,.49);
     float run=stockTap(${layer('SurfaceImperfections015')},metres*scale,mx*scale,my*scale).g;
     float lip=1.-smoothstep(.004,.062+pitchS, min(vEdge.x,min(vEdge.y,vEdge.z)));
     // The scan has a 0.295 areal mean. Leave about 2.4% oil on
     // open paint, rising to 11.8% next to the working returns.
     float stain=saturate((.08+.32*lip)*run+.04*soil);
     pigment=mix(pigment,vec3(.039,.035,.03),stain*(1.-coating));
     roughnessFactor+=stain*(.33-roughnessFactor);
    }
   }else`:''}
   ${heavy?`if(vFinish.x>=64.&&foil+glass+cell==0.){
    // Additional settled fines can collect on a shelf or in a valley.
    float upS=saturate((nonPerturbedNormal*mat3(viewMatrix)).z);
    float trapS=clamp(.19*upS+.64*dustS+.21*(1.-access.y),0.,.65);
    float bankS=uEnable.y*trapS*clamp(.32+soil*1.4-2.1*heightS,0.,1.)*(1.-coating);
    pigment=mix(pigment,vec3(.1375,.1345,.1295),bankS);
    roughnessFactor=mix(roughnessFactor,.94,bankS);
    metalnessFactor*=1.-bankS;
   }`:''}

   slopes*=foil>.5?.58:woven?.73:.35;
  }
  float clean=1.-coating;
  float detailS=clamp(b.r*spec.w,.58,1.41);
  float mean=stockMean[int(id)];
  roughnessFactor=clamp(roughnessFactor+clean*(a.z-mean)*${tour?'(mudguard?.09:.81)':'.81'},.12,1.);
  ${tour?`if(shifted){
   // Variance of the decoded slope maps at the applied scale. Return
   // unresolved detail to GGX alpha squared (alpha = roughness^2).
   float variance=id==1.?.000115:id==2.||id==14.?.000205:
      id==3.||id==16.?.000237:paint>0.?.001043:id==7.?.001124:0.;
   roughnessFactor=min(1.,sqrt(sqrt(pow2(pow2(roughnessFactor))+variance*clean*(1.-resolved*resolved))));
  }`:''}
  pigment*=mix(1.,detailS,clean);
  ${tour?`if(service){
   vec3 regolith=vec3(.1375,.1345,.1295)*(1.+.14*soil);
   diffuseColor.rgb=mix(pigment,regolith,coating);
   roughnessFactor=mix(roughnessFactor,.94,coating);
   metalnessFactor*=clean;
   #ifdef WEATHERED
    mixedDiffuse=pigment*(clean-metalnessFactor)+regolith*coating;
    lunarCover=coating;
    wearMask=vec3(0.,chips,0.);
   #endif
  }else`:''}{
   #ifdef WEATHERED
    mixedDiffuse+=(pigment-diffuseColor.rgb)*(1.-metalnessFactor);
   #endif
   diffuseColor.rgb=pigment;
  }
  ${tour?`if(shifted&&id==6.&&abs(abs(stockPoint.y)-1.2375)<.0002&&
       stockPoint.z>1.571&&stockPoint.z<2.109&&abs(stockPoint.x)<2.172){
   // Inspection doors on the six replaceable side sheets. A 28 mm
   // gasket surrounds the blued plate under the existing grab handle.
   // Integrate the edge in metres; retain the powder above the lid.
   vec2 uvS=vec2(mod(stockPoint.x,.724)-.362,stockPoint.z-1.812);
   vec2 boxS=abs(uvS)-vec2(.221,.151);
   float pix=max(.0001,pitchS);
   float sd=max(boxS.x,boxS.y);
   float leaf=saturate(.5-sd/pix);
   float gap=saturate(.5-(sd-.028)/pix)-leaf;
   float stud=saturate(.5+(.022-length(boxS+.039))/pix)*min(1.,.00152/(pix*pix));
   float plateS=max(0.,leaf-stud);
   float areaS=leaf+gap;
   vec3 coverS=plateS*vec3(.063,.069,.072)+gap*vec3(.009)+stud*vec3(.57,.58,.59);
   float conductor=.95*leaf;
   vec3 powder=vec3(.1375,.1345,.1295)*coating;
   diffuseColor.rgb=diffuseColor.rgb*(1.-areaS)+coverS*clean+powder*areaS;
   metalnessFactor=metalnessFactor*(1.-areaS)+conductor*clean;
   roughnessFactor=roughnessFactor*(1.-areaS)+(.27*plateS+.86*gap+.49*stud)*clean+coating*areaS;
   #ifdef WEATHERED
    mixedDiffuse=mixedDiffuse*(1.-areaS)+(.05*coverS+.95*gap*vec3(.009))*clean+powder*areaS;
   #endif
  }
  if(shifted&&id==3.&&vSurf.y<.2){
   // Machining runs around the lead screw. Orient the existing
   // anisotropic lobe with the axis, independently of its pose.
   vec3 aroundS=vxS*pyS.z-vyS*pxS.z;
   float spanS=dot(aroundS,aroundS);
   if(spanS>1.e-21)tbn[0]=aroundS*inversesqrt(spanS);
  }
  if(vFinish.x>=128.&&stockPoint.x<9.56){
   // Pressure-rated liners have no stamped joints in addition to the
   // physical folds. Restrict the scan to paint, cloth and machining.
   // The insulated run is a continuous fabric sleeve between the
   // physical bands. Use its measured weave without periodic pleats.
   bool sleeve=id==10.&&abs(stockPoint.y)>3.&&stockPoint.z>2.4;
   bool grip=abs(abs(stockPoint.y)-2.14)<.036&&abs(stockPoint.z-1.093)<.036;
   float rub=0.;
   if(grip){
    // Wear follows the four polished handholds modelled in deck().
    vec4 gap=abs(vec4(abs(stockPoint.x))-vec4(2.84,5.27,6.12,8.53));
    float reach=min(min(gap.x,gap.y),min(gap.z,gap.w));
    rub=(1.-smoothstep(.04,.16,reach))*smoothstep(-.58,.36,soil);
   }
   // As on the garment stock, the yarn spacing is .68 mm. Average
   // unresolved threads on a taut sleeve instead of projecting the
   // much coarser quilting of the stock sample down the entire pipe.
   float fibre=sleeve?1.-smoothstep(.00034,.00068,pitchS):1.;
   slopes*=sleeve?.68/3.*fibre:.18;
   n0=nonPerturbedNormal;
   float corner=step(abs(abs(stockPoint.y)-3.24),.065)*step(abs(stockPoint.x-3.9),.43)
     *smoothstep(.36,.40,abs(stockPoint.x-3.9))*smoothstep(.65,.96,b.g);
   float bare=max(rub,corner);
   vec3 base=mix(basePaint.rgb,vec3(.135),dustS);
   vec2 radial=stockPoint.yz-vec2(0.,2.24);
   // Rolled enamel panels: 2 m frame pitch and 16 sectors around
   // the shell. Their backing sits 7 mm below the exposed skin.
   // Resolve a rebated lip and pressed channel in each half panel,
   // including the countersinks under the physical fasteners.
   if((id==6.||id==16.)&&abs(length(radial)-3.88)<.017){
    radial=normalize(radial);
    vec2 pitch=vec2(2.,3.88*.392699082);
    vec2 uv=vec2(stockPoint.x,3.88*atan(radial.y,radial.x));
    vec2 centred=mod(uv+.5*pitch,pitch)-.5*pitch;
    vec2 edge=abs(centred)-vec2(.102,.042);
    vec2 middle=abs(centred)-.5*pitch;
    vec2 d=mix(edge,middle,lessThan(abs(middle),abs(edge)));
    vec2 bevel=1.-smoothstep(vec2(.004),vec2(.022),abs(d));
    float joint=max(bevel.x,bevel.y);
    float seat=length(abs(centred)-vec2(.152,.0815));
    float screw=1.-smoothstep(.018,.032,seat);
    float groove=max(joint,screw);
    float age=.84+.057*soil+.086*(detailS-1.);
    // The pressure liner survey uses 45% diffuse enamel. Keep the
    // five actual lots and their wear around this assumed mean.
    vec3 enamel=basePaint.rgb*(.45/.60)*age;
    base=mix(mix(enamel,vec3(.20),groove),vec3(.135),dustS);
    // 7 mm rise over a 12 mm bevel. The tangent frame turns with
    // the pressure shell. Both walls share the same machining.
    vec2 slope=sign(centred)*sign(d)*bevel;
    vec3 tangent=vec3(slope.x,-radial.y*slope.y,radial.x*slope.y);
    n0-=mat3(viewMatrix)*tangent*.58*resolved;
    slopes*=3.2;
   }
   diffuseColor.rgb=mix(base,vec3(.48,.49,.49),bare)*clamp(1.+.32*fibre*(detailS-1.)+.06*soil,.9,1.1);
   metalnessFactor=mix(vSurf.x*(1.-dustS),.91,bare);
   roughnessFactor=mix(clamp(vSurf.y+.36*fibre*(a.z-mean),.28,.87),.24,bare);
   access=mix(access,vec2(1.),.82);
   #ifdef WEATHERED
    mixedDiffuse=diffuseColor.rgb*(1.-metalnessFactor);
    lunarCover=dustS;
    wearMask=vec3(0.,bare,0.);
   #endif
  }`:''}
  normal=normalize(n0+(tu*slopes.x+tv*slopes.y)*(.25+.75*clean));
 }
 ${tour?cabinFinish(layer):''}
 }
`
const tourFinish=finish(true,true),heavyFinish=finish(false,true),stockFinish=finish(false,false)
const linerFinish=finish(true,true,true)
export function scanFinish(sh,set,tour,heavy){
 install(sh,set,tour)
 const code=tour?(sh.defines?.TOUR_SOFT_SUN?linerFinish:tourFinish):heavy?heavyFinish:stockFinish
 sh.fragmentShader=sh.fragmentShader.replace('vec3 across=cross(normal,tbn[0]);',code+'\n$&')
 if(tour)sh.fragmentShader=sh.fragmentShader
  .replace('material.clearcoat = ','material.clearcoat = id==17.?.12*(1.-coating):')
  .replace('material.clearcoatRoughness = ','material.clearcoatRoughness = id==17.?.27:')
  // Preserve the orange of the replacement safety enamel. Other
  // assemblies keep the neutral fade of the old roller guards.
  .replace('id==11.||id==16.||id==8.','(id==11.&&floor(vFinish.x+.5)!=107.)||id==16.||id==8.')
}
export function scanCeramic(sh,set,tour=true){
 install(sh,set,tour)
 sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`$&
  {
   float id=24.;
   ${basis(tour)}
   if(stockReady){
    vec4 stock=stockSpec[24];
    vec2 uv=metres*stock.yz,ds=mx*stock.yz,dt=my*stock.yz;
    float k=.5+.48*sin(1.8*uv.y+.83*uv.x);
    vec3 a=mix(stockTap(stock.x,uv,ds,dt),stockTap(stock.x,uv+.414,ds,dt),k);
    vec3 b=mix(stockTap(stock.x+1.,uv,ds,dt),stockTap(stock.x+1.,uv+.414,ds,dt),k);
    float resolved=1.-smoothstep(.006,.043,pitchS);
    float layer=sin(stockPoint.z*350.+b.r*1.5)*resolved;
    diffuseColor.rgb*=clamp(b.r*stock.w+.044*layer,.61,1.33);
    normal=normalize(normal+resolved*(tu*(a.x-.5)+tv*(a.y-.5+.04*layer)));
    roughnessFactor=clamp(roughnessFactor+(a.z-stockMean[24])*.64,.42,1.);
   }
  }`)
}

