import * as T from 'three'
import {residual} from './track-surface.mjs'
import {clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {poolWeight} from './future-sun-grid.mjs'

// The pad and the road share one fired surface. The circular passes,
// centre apron and access gap stay on the original soil triangles at
// any survey resolution. Pixel integration fades out subpixel joints.
function landingSurface(plan){
 const [first,...other]=plan.pads
 const offset=p=>`vWorld.xy-vec2(${p.x.toFixed(3)},${p.y.toFixed(3)})`
 return `
  vec2 siteXY=${offset(first)};
  ${other.map(p=>`{
   vec2 q=${offset(p)};
   if(dot(q,q)<dot(siteXY,siteXY))siteXY=q;
  }`).join('\n')}
  float rSite=length(siteXY);
  float apron=1.-smoothstep(${first.diameter/2}.-pitch,${first.diameter/2}.+pitch,rSite+.21*(rock-.58));
  if(apron>0.){
   float stepWidth=${plan.road.swath}.;
   float overlap=abs(mod(rSite+stepWidth*.5,stepWidth)-stepWidth*.5);
   float seam=(1.-smoothstep(.025,.073+pitch,overlap))/(1.+6.*pitch);
   float inner=1.-smoothstep(${first.core}.-pitch,${first.core}.+pitch,rSite);
   float rim=1.-smoothstep(.4,.61+pitch,abs(rSite-${first.diameter/2-2}.));
   float lead=1.-smoothstep(.35,.4+pitch,min(abs(siteXY.x),abs(siteXY.y)));
   float stripe=max(rim,lead*smoothstep(17.,27.,rSite))/(1.+.29*pitch);
   vec3 fired=mix(vec3(.63,.65,.68),vec3(.39,.38,.36),inner);
   diffuseColor.rgb*=mix(vec3(1.),mix(fired,vec3(1.8,1.57,1.14),stripe)
     *(.87+.23*rock)*(1.-.56*seam),apron);
   fade=max(fade,apron);
  }
 `
}

// A short history of traffic predating the paver. Cross sections are
// half a metre apart. Each has six independent pairs of worn wheel beds,
// squeezed together at the cargo door. Recent grouser cuts still come
// from the moving wheels through the regular pressure and print history.
const across=24,span=6,step=.5,extent=span*across*2
const ease=x=>clamp(x)**2*(3-2*clamp(x))
export function trailSection(car,s,threshold,profile){
 const {sin,cos,abs}=Math
 const wheel=Math.abs(car.wheels[0][1]),b=car.tread
 const ramp=ease((s-threshold)/20)
 const shift=ramp*(.16*sin(s*.131)+.14*cos(s*.047)+.067*sin(.399*s))
 const half=2.21+ramp*(.795+.24*cos(s*.093)+.179*sin(s*.213)+.07*cos(s*.508))
 const spread=half-wheel-.248
 const pressure=new Float32Array(extent),lip=new Float32Array(extent)
 const depth=residual(car.pressure,b)
 for(let j=0;j<6;j++){
  const u=2*j/5-1
  const drift=.41*sin(s*(.088+.012*j)+2.154*j)+.17*cos(.259*s+1.28*j)+.061*sin(s*.571+3.816*j)
  const track=shift+spread*u+drift*(1-.56*Math.abs(u))*(.25+.75*ramp)
  const strength=.66+.16*sin(.18*s+4.93*j)+.12*sin(.49*s+2.2*j)
  for(const side of [-1,1]){
   const x=track+side*wheel
   const lo=Math.ceil((x-b+span)*across),hi=(x+b+span)*across
   for(let i=lo;i<hi;i++){
    const d=abs(i/across-span-x)/b
    pressure[i]+=strength*(1-ease((d-.159)/.51))
    lip[i]+=strength*(1-ease(abs(d-.595)/.322))
   }
  }
 }
 const at=i=>depth*(.27*Math.min(1,lip[i])-(1-Math.exp(-pressure[i]*1.26)))
 for(let i=1;i<extent-1;i++){
  const x=i/across-span-shift
  const edge=x<0?.84+.088*cos(s*.343):.806+.149*sin(s*.22)
  const worn=1-ease(.5+(abs(x)-half)/(2*edge))
  const slope=(at(i-1)-at(i+1))*across/2
  profile(i,worn,slope,Math.min(1,pressure[i]),Math.min(1,lip[i]))
 }
}

// Keep coordinates and cross sections in a single sampler. The first
// block is a local plan view at 1 m spacing. Each pair of bytes encodes
// a linearly filterable 16-bit chainage or signed normal distance. The
// second block is a strip sampled in those coordinates, with mipmaps
// for oblique looks along a rut. No raised strip or coplanar geometry.
function wornSurface({route,road,car}){
 const xs=route.map(p=>p.x),ys=route.map(p=>p.y),length=route.at(-1).s
 const x=Math.floor(Math.min(...xs))-12,y=Math.floor(Math.min(...ys))-12
 const nx=Math.ceil(Math.max(...xs))-x+12,ny=Math.ceil(Math.max(...ys))-y+12
 const start=ny+16,n=Math.ceil((length+4)/step)+1
 const w=Math.max(nx,extent+16),h=start+n+16
 const data=new Uint8Array(4*w*h),distance=new Float32Array(w*ny).fill(81)
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],dx=b.x-a.x,dy=b.y-a.y
  const l2=dx*dx+dy*dy
  if(l2<1e-9)continue
  for(let v=Math.floor(Math.min(a.y,b.y))-9;v<=Math.max(a.y,b.y)+9;v++)
   for(let u=Math.floor(Math.min(a.x,b.x))-9;u<=Math.max(a.x,b.x)+9;u++){
    const px=u-a.x,py=v-a.y,m=u-x+(v-y)*w
    const f=(dx*px+dy*py)/l2,t=clamp(f)
    const r=(px-t*dx)**2+(py-t*dy)**2
    if(r>=distance[m])continue
    distance[m]=r
    // A ring of zero chainage separates the sign bit from untouched
    // texels. Extend the coordinate beyond the two physical terminals.
    const q=i===1&&f<0||i===route.length-1&&f>1?f:t
    const s=r>49?0:Math.max(0,a.s+q*(b.s-a.s))
    const mm=Math.round(32*s)
    const side=Math.round(32768+3200*(dx*py-dy*px)/Math.sqrt(l2))
    data[m*4]=mm>>8;data[m*4+1]=mm&255
    data[m*4+2]=side>>8;data[m*4+3]=side&255
   }
 }
 for(let j=0;j<n;j++){
  const base=(j+start)*w+8
  trailSection(car,j*step,road.threshold,(i,worn,slope,press,lip)=>{
   const k=(base+i)*4
   data[k]=Math.round(255*worn)
   data[k+1]=Math.round(128+1800*slope)
   data[k+2]=Math.round(255*press)
   data[k+3]=Math.round(255*lip)
  })
 }
 const texture=new T.DataTexture(data,w,h,T.RGBAFormat)
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.generateMipmaps=texture.needsUpdate=true
 return {texture,shader:`
    const vec2 layoutSize=vec2(${w}.,${h}.);
    vec2 roadUV=clamp(vWorld.xy-vec2(${x-.5},${y-.5}),vec2(.5),vec2(${nx-.5},${ny-.5}))/layoutSize;
    vec4 datum=textureLod(earlyBed,roadUV,0.);
    const vec2 decode=vec2(65280.,255.);
    float station=dot(datum.rg,decode)/32.;
    float sideOffset=(dot(datum.ba,decode)-32768.)/3200.;
    vec2 oldPath=vec2(8.5+(sideOffset+${span}.)*${across}.,${start+.5}+station/${step});
    vec2 gradX=dFdx(oldPath)/layoutSize,gradY=dFdy(oldPath)/layoutSize;
    float pixelAcross=fwidth(sideOffset);
    vec4 history=vec4(0.);
    vec2 rutNormal=vec2(0.);
    if(station>${(road.threshold-1).toFixed(3)}&&station<${(length+3.5).toFixed(4)}&&abs(sideOffset)<5.2){
     float begin=smoothstep(${road.threshold-.4},${road.threshold+.8},station);
     float end=1.-smoothstep(${(length-1).toFixed(4)},${(length+3.4).toFixed(4)},station);
     oldPath.x+=${across}.*(.141*(rock-.58)+.084*(fine-.58));
     vec4 bed=textureGrad(earlyBed,oldPath/layoutSize,gradX,gradY);
     float blur=1.-smoothstep(.065,.34,pixelAcross);
     float influence=begin*end*(1.-fade);
     history=vec4(bed.r,(bed.g*255.-128.)/1800.*blur,bed.ba)*influence;
     vec2 dx=textureLod(earlyBed,roadUV+vec2(.41,0.)/layoutSize,0.).ba;
     vec2 dy=textureLod(earlyBed,roadUV+vec2(0.,.41)/layoutSize,0.).ba;
     vec2 acrossBed=vec2(dot(dx-datum.ba,decode),dot(dy-datum.ba,decode));
     rutNormal=history.y*acrossBed*inversesqrt(1.+dot(acrossBed,acrossBed));
    }
    float wear=history.x;
    float compacted=wear*(.86+.14*history.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*soilTone*.58,wear*.69);
    diffuseColor.rgb*=1.+wear*(.326+.21*(rock-.58))-.278*history.z+.123*history.w-.166*tr*wear;
    #ifdef BROAD_BANKS
     // Traffic has two broad dark shoulders where loose fines spill
     // off the compacted crown. Follow the worn edge, including drift.
     float shoulder=4.*wear*(1.-wear);
     diffuseColor.rgb*=1.-shoulder*(.23+.105*history.z)*(1.-fade);
     // The same grazing-angle attenuation in both sampling modes.
     float grazingEye=normalize(cameraPosition-vWorld).z;
     diffuseColor.rgb*=1.-.083*(1.-fade)*(1.-smoothstep(.15,.55,grazingEye));
    #endif
   `}
}

// A warp of the large banks alone leaves the small soil patches on a
// visible lattice from above. Blend a second view of the same samples,
// rotated 60 degrees and 1.62 times larger. Its slope is transformed
// back to the first frame. Neither set of coordinates follows the eye.
function broadRelief(source){
 return `
  #define WHEEL_TRAIL
  vec2 irregularBed(vec2 p){
   vec2 a=mat2(.779,1.607,-1.453,.569)*p;
   return p+.181*sin(a)+.082*cos(1.962*a.yx+.45*a);
  }
  const mat2 bedRotation=mat2(.5,.8660254,-.8660254,.5);
  vec2 secondBed(vec2 uv){
   return irregularBed(.618034*bedRotation*uv+vec2(.531,.217));
  }
  vec4 blendBed(vec4 primary,vec4 other,float weight){
   other.gb=(other.gb-.5)*bedRotation+.5;
   return mix(primary,other,weight);
  }
 `+source
  .replace('vec4 sampledDiffuseColor=readGround(map,vMapUv);',`
   float surveyBlend=smoothstep(40.,142.,length(cameraPosition-vWorld));
   vec2 regions=mat2(.041,.024,-.026,.071)*vWorld.xy;
   float bedMix=surveyBlend*(.5+.134*sin(regions.x)+.119*cos(regions.y));
   vec2 bedUV=irregularBed(vMapUv);
   vec4 sampledDiffuseColor=mix(readGround(map,bedUV),readGround(map,secondBed(vMapUv)),bedMix);
  `)
  .replace('readGround(map,vMapUv*9.7+.37)','readGround(map,bedUV*9.7+.37)')
  .replaceAll('readGround(normalMap,vNormalMapUv','readGround(normalMap,irregularBed(vNormalMapUv)')
  .replace('vec2 q=turn*(p+.24*loose*coarse)/25.6+.21;', 'vec2 q=irregularBed(turn*(p+.24*loose*coarse)/25.6+.21);')
  .replaceAll(/(turn|across)\*p\/(187\.|1271\.)/g,'irregularBed($1*p/$2)')
  .replace('1.87*hill.a+2.11*scarp.a+1.9*scarp.r','1.09*hill.a+1.18*scarp.a+.86*scarp.r')
  // The ordinary and photographic shaders have different relief maps.
  // Explicit mip selection is safe in the distance-dependent branches.
  .replace('vec4 reg=textureLod(uRelief,uv,lod);',`$&
   if(bedMix>0.)reg=blendBed(reg,textureLod(uRelief,secondBed(uv),max(0.,lod-.694)),bedMix);
  `)
  .replace('vec2 bedding=(hill.gb-.5)*across;',`
   if(bedMix>0.){
    hill=blendBed(hill,textureLod(uRelief,secondBed(across*p/187.),max(0.,lod-4.244)),bedMix);
    scar=blendBed(scar,textureLod(uRelief,secondBed(across*across*p/1271.),max(0.,lod-7.004)),bedMix);
   }
   $&`)
  .replace('vec4 dust=tapSoil(dustUV,5.,micro)-.5;',`$&
   if(bedMix>0.){
    reg=blendBed(reg+.5,tapSoil(secondBed(uv),0.,max(0.,lod-.694)),bedMix)-.5;
    dust=blendBed(dust+.5,tapSoil(secondBed(dustUV),5.,max(0.,micro-.694)),bedMix)-.5;
   }
  `)
  .replace('float visible=cover*mix',`
   if(bedMix>0.)cover=mix(cover,sunlit(secondBed(uv),0.,max(0.,lod+1.23*shallow-.694),rise,bedRotation*uSunSoil.xy),bedMix);
   $&`)
  .replace('float farMix=smoothstep(.007,.19,width);',`
   if(bedMix>0.){
    a=blendBed(a+.5,tapSoil(secondBed(vec2(-q.x,q.y)),0.,max(0.,lod-1.694)),bedMix)-.5;
    b=blendBed(b+.5,tapSoil(secondBed(turn*q*.5+.47),0.,max(0.,lod-2.694)),bedMix)-.5;
    c=blendBed(c+.5,tapSoil(secondBed(turn*turn*vec2(q.x,-q.y)*.25+.71),0.,max(0.,lod-3.694)),bedMix)-.5;
   }
   $&`)
  .replace('float crumb=smoothstep',`
   if(bedMix>0.)sand=blendBed(sand+.5,tapSoil(secondBed(turn*dustUV*.36+.57),5.,max(0.,micro-2.164)),bedMix)-.5;
   $&`)
  .replace('vec2 rock=(hill.gb*turn+scarp.gb*turn*turn);',`
   if(bedMix>0.){
    hill=blendBed(hill+.5,tapSoil(secondBed(turn*p/187.),0.,max(0.,lod-4.564)),bedMix)-.5;
    scarp=blendBed(scarp+.5,tapSoil(secondBed(turn*turn*p/1271.),0.,max(0.,lod-7.324)),bedMix)-.5;
   }
   $&`)
}

// Rasterise distance to the surveyed centreline, never a floating road
// ribbon. Both the track map and the sunlight see the original soil mesh.
export function firedRoad(terrain,plan){
 const {width,swath}=plan.road
 const early=wornSurface(plan)
 const roads=plan.roads.filter(line=>line!==plan.route)
 const all=roads.flat(),xs=all.map(q=>q.x),ys=all.map(q=>q.y)
 const x=Math.floor(Math.min(...xs))-12,y=Math.floor(Math.min(...ys))-12
 const w=Math.ceil(Math.max(...xs,860))-x+12,h=Math.ceil(Math.max(...ys))-y+12
 const data=new Uint8Array(w*h).fill(255)
 for(const line of roads)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i]
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy
  for(let j=Math.floor(Math.min(a.y,b.y))-7;j<=Math.max(a.y,b.y)+7;j++)
   for(let k=Math.floor(Math.min(a.x,b.x))-7;k<=Math.max(a.x,b.x)+7;k++){
    const u=k-a.x,v=j-a.y,t=Math.min(1,Math.max(0,(u*dx+v*dy)/len))
    const d=Math.sqrt((u-dx*t)**2+(v-dy*t)**2),m=k-x+(j-y)*w
    data[m]=Math.min(data[m],Math.round(d*32))
   }
 }
 const layout=new Uint8Array(2*w*h)
 for(let i=0;i<data.length;i++)layout[i*2]=data[i]
 for(const lamp of plan.lamps)for(let v=-20;v<=20;v++)for(let u=-20;u<=20;u++){
  const i=2*(lamp.x+(lamp.aimX||0)+u-x+(lamp.y+(lamp.aimY||0)+v-y)*w)+1
  const level=poolWeight(Math.hypot(u,v),lamp.aimY)
  layout[i]=Math.min(255,layout[i]+Math.round(160*level))
 }
 const map=new T.DataTexture(layout,w,h,T.RGFormat)

 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 const material=terrain.material,apply=material.onBeforeCompile
 const plume=material.userData.plume={value:new T.Vector2(0,0)}
 const active=plan.pads[plan.lander.pad]
 material.customProgramCacheKey=()=>'fired-road'
 material.onBeforeCompile=shader=>{
  apply(shader)
  shader.uniforms.routeBed={value:map}
  shader.uniforms.earlyBed={value:early.texture}
  shader.uniforms.plume=plume
  shader.fragmentShader='uniform vec2 plume; uniform sampler2D routeBed,earlyBed;\n'+broadRelief(shader.fragmentShader).replace('bool paved=false;',`
    bool paved=false;
    vec2 chain=(vWorld.xy-vec2(${x-.5},${y-.5}))/vec2(${w}.,${h}.);
    vec2 lanes=texture2D(routeBed,chain).rg;
    float fieldPower=lanes.g;
    float dist=lanes.r*7.96875;
    float rock=texture2D(map,vWorld.xy*.054).r;
    float pitch=max(.01,length(fwidth(vWorld.xy)));
    float margin=min(1.31,.13+.39*pitch);
    float fade=1.-smoothstep(${width/2}-margin,${width/2}+margin,dist+.46*(rock-.58));
    float joint=1.-smoothstep(.009,.045+pitch,abs(dist-${swath/2}.-.03*(fine-.58)));
    float verge=smoothstep(3.76,4.16,dist);
    float lane=mix(.58,.95,smoothstep(0.,.32,abs(dist-1.08)));
    float tone=mix(.45,.78,rock)*(.6+.52*fine)*(1.-.69*joint/(1.+pitch*8.));
    diffuseColor.rgb*=mix(1.,tone*lane+.18*verge,fade);
    ${landingSurface(plan)}
    ${early.shader}
   `).replace('#include <aomap_fragment>',`$&
    if(apron>0.&&plume.y>0.){
     vec2 q=vWorld.xy-vec2(${active.x.toFixed(3)},${active.y.toFixed(3)});
     float beam=1.+dot(q,q)/(plume.x*plume.x);
     reflectedLight.indirectDiffuse+=vec3(1.,.90,.77)*material.diffuseColor*
      (${(SENSOR/Math.PI).toFixed(4)}*plume.y*apron)/(beam*beam);
    }`).replaceAll('1.-.53*tr','(1.-.53*max(tr,compacted))')
    .replace('tone*(.5+.55*loose)','tone*(.5+.55*loose)*(1.-.61*wear)')
    .replace('mapN=normalize(vec3(reliefFade',`grit.xy*=1.-.63*fade;
    float patina=1.-.82*tr;
    grit.xy*=1.-.44*compacted*patina;
    grit.xy+=rutNormal*(patina/.34);
    soilReturn=mix(soilReturn,1.,.47*wear*patina);
    soilReturn*=1.+patina*clamp(4.2*dot(rutNormal,uSunSoil.xy),-.17,.17);
    reliefFade*=1.-.57*compacted;
    #ifdef BROAD_BANKS
     // Residual inclines between survey shots. Warp the 5-30 m crests
     // by longer swells. Opposite slopes redistribute direct light
     // without changing mean soil colour or adding any light in shade.
     vec2 banks=vWorld.xy+2.38*sin(regions.yx*1.71)+1.56*cos(regions*3.19);
     vec3 phase=mat2x3(.123,.516,-1.063,.211,-.296,.604)*banks;
     vec3 crests=cos(phase+vec3(.74,.46,.38)*sin(phase.zxy*.44));
     vec2 rolling=mat3x2(.021,.036,.031,-.018,-.016,.009)*crests;
     float looseBank=(1.-fade)*(1.-.48*compacted)*(1.-.58*tr)*(1.-smoothstep(.51,1.75,pitch));
     grit.xy+=rolling*(looseBank/.34);
    #endif
    mapN=normalize(vec3(reliefFade`)
 }
}
