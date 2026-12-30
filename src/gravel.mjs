import {fineSoil} from './photo-soil.mjs'
import * as T from 'three'
import {reliefTile,SPAN,SIDE,LIMIT,STEP,probes,SLOPE_RMS,CLOD,FINE} from './soil-relief.mjs'
import {soilTiles} from './soil-tiles.mjs'
import {horizonMoments} from './soil-horizon.mjs'

export let soilReady=false
// One array keeps the number of active samplers within the WebGL 2 limit.
// Each stratum is followed by four layers of paired directional moments.
export function strata(){
 const map={value:null}
 performance.mark('soil tiles start')
 soilTiles(horizonMoments).then(tiles=>{
  const plane=SIDE*SIDE*4,bytes=new Uint8Array(10*plane)
  tiles.forEach(({data,extra},i)=>{
   bytes.set(data,5*i*plane)
   bytes.set(extra,(5*i+1)*plane)
  })
  const t=new T.DataArrayTexture(bytes,SIDE,SIDE,10)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=t.needsUpdate=true
  map.value=t
  performance.mark('soil tiles ready')
 }).catch(error=>console.warn('Using the single relief map',error)).finally(()=>{soilReady=true})
 return map
}

export function soilTexture(){
 const map=new T.DataTexture(reliefTile().data,SIDE,SIDE)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipMapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 return map
}

// World-locked optical relief. The vertex positions, ground picker and
// collision field remain identical at every density and viewing distance.
// Each lattice uses the same quadratic radius distribution at every
// world position. Filtering changes only what the display can resolve.
export const rubbleBands=[
 {pitch:.24,fill:.2,weight:.55},
 {pitch:.72,fill:.05,weight:.7},
 {pitch:1.9,fill:.015,weight:.8}
]
const minimum=.11,spread=.22
export const rockRadius=(pitch,h)=>pitch*(minimum+spread*h*h)
const field=rubbleBands.map(({pitch,fill,weight},i)=>
 `chips+=${weight}*grainPatch(g/${pitch},${fill},0.,footprint/${pitch});
  g=rotate*g+${i+3}.;`).join('\n')
export const horizonShader=`
 uniform vec4 uSunSoil;
 uniform sampler2D uRelief;
 vec2 soilUV(vec2 p){
  return (p+vec2(1.42,1.76)*sin(mat2(.061,.107,.137,-.043)*p))/${SPAN}.;
 }
 vec2 soilRay(vec2 p){
  // Differentiate the warp, keeping even the oblique shadows aligned
  // with the Sun in world space.
  mat2 warp=mat2(.061,.107,.137,-.043);
  return (uSunSoil.xy+vec2(1.42,1.76)*cos(warp*p)*(warp*uSunSoil.xy))/${SPAN}.;
 }
 float horizonDisc(vec2 p,vec2 stepUV,float h,float incidence,float lod,float width){
  // Compare heights in metres. A pixel has a finite range of receiver
  // heights even when the Sun is a point. Project that half-width onto
  // each blocker, then retain the most occluded fraction of the disc.
  float r=max(.00001,uSunSoil.w+.007*lod);
  float halfHeight=${.5*SLOPE_RMS}*width;
  float horizon=-1.;
  ${probes.map(d=>`horizon=max(horizon,((textureLod(uRelief,p+stepUV*${d},lod).r-h)*${2*LIMIT}-incidence*${d})/(r*${d}+halfHeight));`).join('\n  ')}
  float f=clamp(-horizon,-1.,1.);
  return (acos(-f)+f*sqrt(max(0.,1.-f*f)))*.318309886;
 }
`
export const gravelShader=horizonShader+`
 uniform vec3 uDetail;
 // Gaussian Smith masking, using the usual rational fit of Lambda.
 float smith(float rise,float rms){
  float a=max(0.,rise)/(${Math.SQRT2}*rms);
  return a>=1.6?1.:(3.535*a+2.181*a*a)/(1.+2.276*a+2.577*a*a);
 }
 float seedAt(vec2 x){
  vec3 p=fract(x.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 ${fineSoil}
 // One irregular grain or eroded pit per selected cell. Its rim and the
 // occluded soil directly below a pebble both survive in indirect light.
 vec3 grainPatch(vec2 p,float density,float pits,float blur){
  vec2 cell=floor(p);
  // The existing coverage factors vanish outside the largest
  // radius or below the density threshold. A vacant cell needs
  // no radius, jitter, facets or colour.
  if(blur>=${minimum+spread}||seedAt(cell+53.)<1.-density)return vec3(0.);
  float h=seedAt(cell);
  vec2 jitter=vec2(seedAt(cell+17.),seedAt(cell-9.))-.5;
  // Small grains can approach a cell boundary more closely than large
  // ones. Use all the available clearance without clipping any rims.
  float radius=${minimum}+${spread}*h*h;
  vec2 q=(fract(p)-.5-(1.-2.*radius)*jitter)/radius;
  q.y*=1.+.8*abs(jitter.x);
  vec2 a=abs(q);
  float angular=max(max(a.x,a.y),.69*(a.x+a.y));
  float r=mix(angular,length(q),pits);
  float atten=(1.-smoothstep(.82,1.,r))*(1.-smoothstep(.24,1.,blur/radius));
  float rim=smoothstep(.45,.8,r);
  // A chipped facet with a darker buried edge. No separate object
  // above the tyre surface and no cast shadow without an occluder.
  vec2 facet=floor(q*2.+.5)*.5+.36*jitter;
  vec2 slope=mix(.64*q+.76*facet,q*(1.8*rim-.78),pits);
  float tone=mix(.12-.54*rim+.72*jitter.y+.38*dot(facet,jitter),.34*rim-.19,pits);
  return vec3(slope,tone)*atten;
 }
 vec4 readGround(sampler2D img,vec2 p){
  vec2 d=vec2(textureSize(img,0))*fwidth(p);
  float k=max(1.,exp2(uDetail.z)/max(1.e-5,max(d.x,d.y)));
  return textureGrad(img,p,k*dFdx(p),k*dFdy(p));
 }
`
export const surfaceDetail=`
 vec2 pixel=fwidth(vWorld.xy);
 float footprint=length(pixel);
 // A grazing footprint is long and narrow. Retain cross-track detail.
 float width=sqrt(max(1.e-12,abs(dFdx(vWorld.x)*dFdy(vWorld.y)-dFdy(vWorld.x)*dFdx(vWorld.y))));
 float nearby=(1.-smoothstep(.026,.097,width*14./uDetail.y))*step(.01,uDetail.x);
 float soilSun=1.,soilReturn=1.;
 float clodHeight=0.;
 vec3 grit=vec3(0.);
 const mat2 across=mat2(.8,-.6,.6,.8);
 if(nearby>0.&&!paved){
  vec2 p=vWorld.xy;
  float density=uDetail.x;
  float cut=4.*moved*(1.-moved);
  float loose=1.-.53*tr;
  // Clods on broken edges and several grades of fines. The compacted
  // bottom of a tyre mark retains dust, but loses the loose pebbles.
  grit+=.72*grainPatch(across*p*4.7+.3,min(.4,(.03*step(density,.9)+.1*cut)*density),0.,width*4.7)*loose;
  grit+=.9*grainPatch(p*13.7,min(.8,(.08+.2*cut)*density),0.,width*13.7)*loose;
  grit+=.8*grainPatch(across*across*p*29.3+.7,min(.8,(.15+.2*cut)*density),0.,width*29.3)*loose;
  grit+=.7*grainPatch(across*p*59.1,.28*density,0.,width*59.1);
  vec4 clods=textureLod(uRelief,across*p/2.73,max(0.,log2(width*375.)));
  vec4 fines=textureLod(uRelief,across*across*p/.691,max(0.,log2(width*1482.)));
  // Sub-texel receiver height. These smaller clods break up the edges
  // of bigger shadows. Bound their total contribution to 0.76 mm.
  clodHeight=nearby*(${CLOD}*(clods.r-.5)+${FINE}*(fines.r-.5));
  grit.xy+=loose*(.74*(clods.gb-.5)*across+.47*(fines.gb-.5)*across*across);
  grit.z+=((clods.a-.5)+(fines.a-.5))*(.85+.52*cut);
  #ifdef PHOTO_RELIEF
   vec3 sand=finesAt(p,.0025,width);
   vec3 crumbs=finesAt(across*p,.008,width);
   grit.xy+=.075*loose*(sand.xy+crumbs.xy*across);
   grit.z+=sand.z*(.59+.38*cut)+.46*crumbs.z;
  #endif
  #ifdef BROAD_BANKS
   // Keep the angular chips below the relief of the measured blocks.
   // A fresh grouser cut keeps its own depth and shadow.
   grit*=.63;
   clodHeight*=.75;
  #endif
  vec3 tread=imprint(p,tr,uPrintFocus.z<0.||uPrintFocus.z>1.?width:footprint);
  grit.z+=tread.z;
  tg+=tread.xy*(nearby/.018);
  grit*=nearby;
  diffuseColor.rgb*=max(.24,1.+grit.z);
  roughnessFactor=clamp(1.-abs(grit.z)*.24,.7,1.);
 }
`
export const surveyDetail=`
 if(!paved){
  mat2 rotate=across;
  vec2 g=rotate*vWorld.xy;
  vec3 chips=vec3(0.);
  if(width<.3){
   ${field}
  }
  float substrate=(1.-.53*tr)*(1.-.22*moved);
  vec2 p=vWorld.xy;
  vec2 uv=soilUV(p);
  float lod=max(0.,log2(width/${STEP}));
  vec4 reg=textureLod(uRelief,uv,lod);
  vec3 plane=inverseTransformDirection(normalize(vNormal),viewMatrix);
  float incidence=dot(plane,uSunSoil.xyz)/max(.2,plane.z);
  // The geometric slope and macroscopic casters are already present.
  // Walk just the residual above their local tangent plane.
  float detail=(1.-smoothstep(.0,.064,width))*step(.5,uDetail.x);
  // At very shallow incidence a single pixel straddles many lit and
  // hidden facets. Integrate that fraction before applying the film curve.
  detail*=1.-.8*smoothstep(.003,.024,width)*(1.-smoothstep(.005,.024,incidence));
  float visible=smith(incidence,mix(.001,${SLOPE_RMS},substrate));
  if(detail>0.&&incidence<.3&&uSunSoil.z>-.05){
   float horizon=horizonDisc(uv,soilRay(p),reg.r+clodHeight,incidence/substrate,lod,width);
   #ifdef BROAD_BANKS
    detail*=.73;
   #endif
   visible=mix(visible,horizon,detail);
  }
  soilSun=mix(1.,visible,substrate);
  // At survey scale unresolvable craters affect the scattering of a
  // patch, not its silhouette. Different rotations separate the scales.
  vec4 hill=textureLod(uRelief,across*p/187.+.23,max(0.,lod-3.55));
  vec4 scar=textureLod(uRelief,across*across*p/1271.+.51,max(0.,lod-6.31));
  vec2 bedding=(hill.gb-.5)*across;
  vec2 facets=(scar.gb-.5)*across*across;
  vec2 slope=.46*(reg.gb-.5)+.28*bedding+.34*facets;
  #ifdef BROAD_BANKS
   chips.xy*=.54;
  #endif
  grit.xy+=substrate*(slope/.34+chips.xy*.17);
  float face=dot(slope+.014*tg,uSunSoil.xy);
  soilReturn=clamp(1.+substrate*(10.*face+.8*(reg.r-.5)+.5*(hill.r-.5)),.32,2.15);
  soilReturn*=mix(.58,1.,smoothstep(.03,.20,uSunSoil.z));
  float distant=smoothstep(.06,1.1,width);
  // Unresolved shadowing on inclined facets. The projected cover
  // approaches Smith's mean as the last slopes average to zero.
  float facing=dot(bedding+facets,uSunSoil.xy);
  float localCover=smith(incidence+.66*facing,${SLOPE_RMS});
  soilSun=mix(soilSun,localCover,distant*substrate);
  float dust=clamp(1.+5.*facing+1.1*(scar.r-.5),.32,1.4);
  diffuseColor.rgb*=mix(1.,dust,distant);
  diffuseColor.rgb*=max(.32,1.+substrate*(.68*(reg.a-.5)+.5*(hill.a-.5)
   +(.38+1.65*distant)*(scar.a-.5)+.6*chips.z));
 }
`
