// Optical detail only, in metres in the body frame. Colour and shadow
// passes share vertex offsets. Picking still uses the measured ground.
import * as T from 'three'
import {stoneRange} from './ryugu-stones.mjs'
import {lunar} from './regolith.mjs'
import {photoDisc} from './photo-disc.mjs'
import {localLight,photoFlag} from './photo-light.mjs'
import {cinematicHardware} from './cinematic-hardware.mjs'

// A tileable fracture field. RG hold slopes, B rough flakes and inclusions,
// A the valleys between neighbouring grains. Mipmaps integrate subpixel detail.
function fractureField(){
 const n=512,mask=n-1,size=n*n,bytes=new Uint8ClampedArray(4*size)
 const heights=new Float32Array(size)
 let seed=48
 const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const sites=Array.from({length:256},()=>[random(),random(),random(),random(),random()])
 // Several octaves of rock relief. Use the coarser bands to dislocate
 // the joint network, the finer ones to chip its edges and break it up.
 const lattice=Float32Array.from({length:size},()=>random()-.5)
 function noise(x,y,scale){
  const wrap=n/scale-1
  x/=scale;y/=scale
  const i=x|0,j=y|0,a=i&wrap,b=(i+1)&wrap,c=(j&wrap)*n,d=((j+1)&wrap)*n
  x-=i;y-=j
  x*=x*(3-2*x);y*=y*(3-2*y)
  return (lattice[a+c]*(1-x)+lattice[b+c]*x)*(1-y)+(lattice[a+d]*(1-x)+lattice[b+d]*x)*y
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const wide=noise(x,y,32),chips=noise(x,y,8),pore=noise(x,y,4),grit=noise(x,y,2)
  const rock=wide+.54*noise(x,y,16)+.32*chips+.21*pore+.12*grit
  const u=(x+11*rock)/32,v=(y+8*noise(y,x,16)+3*chips+1.5*grit)/32,i=Math.floor(u),j=Math.floor(v)
  let a=8,b=8,slope=0,tint=0
  for(let t=j-1;t<=j+1;t++)for(let s=i-1;s<=i+1;s++){
   const p=sites[(s&15)+16*(t&15)]
   const dx=u-s-p[0],dy=v-t-p[1],r=dx*dx+dy*dy
   if(r<a){
    b=a;a=r;tint=p[2]
    slope=(p[3]-.5)*dx+(p[4]-.5)*dy
   }else if(r<b)b=r
  }
  const k=x+n*y,gap=Math.sqrt(b)-Math.sqrt(a)
  const edge=Math.max(0,1-gap*12)*Math.min(1,Math.max(0,4*wide+chips)),grain=random()-.5
  const inclusion=grit+.25*pore>.49
  const cavity=Math.max(0,-.24-pore-.32*grit)
  heights[k]=.17*slope+.052*gap-.12*edge+.34*rock-.17*Math.abs(chips)-.25*cavity+.031*grain
  bytes[k*4+2]=128+26*(tint-.5)+61*grain+49*rock-125*cavity+(inclusion?105:0)
  bytes[k*4+3]=235*edge+220*cavity
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=x+y*n
  bytes[4*k]=128+810*(heights[((x+1)&mask)+n*y]-heights[((x-1)&mask)+n*y])
  bytes[4*k+1]=128+810*(heights[x+n*((y+1)&mask)]-heights[x+n*((y-1)&mask)])
 }
 const texture=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.needsUpdate=true
 return texture
}

const moving=`
 uniform vec3 focusPoint,foot;
 uniform vec4 cut;
`
const shrink=`
 vec3 centre=instanceMatrix[3].xyz;
 float d=length(instanceMatrix[0].xyz);
 float limit=${stoneRange};
 float fade=1.-smoothstep(.71*limit,limit,length(centre-focusPoint));
 fade*=smoothstep(.63,.89,length(centre-foot)-.52*d);
 fade*=1.-cut.w*(1.-smoothstep(.24,.47,length(centre-cut.xyz)-.42*d));
 transformed*=fade;
 transformed.z-=.17*(1.-fade);
`
const displace=`
 float weight=1.-smoothstep(7.,11.,length(position-focusPoint));
 weight*=smoothstep(.64,.91,length(position-foot));
 transformed+=normalize(position)*heightOffset*weight;
`

// Use orthogonal projections in a rotated frame. Gradients in that frame
// are projected into the tangent plane after blending, even on vertical faces.
const surface=`
 varying vec3 rock,bedNormal;
 varying float litBlock,roughRock;
 uniform vec4 cut;
 uniform sampler2D fractures;
 void layer(vec3 v,vec3 w,out vec3 grad,out vec2 tone){
  vec4 a=texture2D(fractures,v.yz);
  vec4 b=texture2D(fractures,v.zx);
  vec4 c=texture2D(fractures,v.xy);
  grad=vec3(0.,a.rg-.502)*w.x+vec3(b.g-.502,0.,b.r-.502)*w.y+vec3(c.rg-.502,0.)*w.z;
  tone=a.ba*w.x+b.ba*w.y+c.ba*w.z;
 }
`
const color=`
 const mat3 axes=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
 vec3 n=normalize(axes*bedNormal);
 vec3 w=n*n; w*=w; w/=dot(w,vec3(1.));
 vec3 p=axes*rock;
 vec3 bend=sin(1.93*p.yzx+1.18*p.zxy)+.31*sin(6.37*p.zxy-3.11*p);
 vec3 q=p+.128*bend;
 vec3 g0,g1,g2;
 vec2 a,b,c;
 layer(q*.113,w,g0,a);
 layer((q+.026*sin(p.zxy*19.6))*.421,w,g1,b);
 layer((p+.009*sin(q.yzx*31.2))*1.931,w,g2,c);
 float patchiness=.5+.5*sin(dot(q,vec3(.32,-.55,.77))+.55*bend.x);
 float coarse=mix(.58,1.62,roughRock);
 float fines=mix(.77,1.48,roughRock);
 #ifdef RYUGU_BED
  coarse=1.34; fines=1.52;
 #endif
 float vein=min(1.,a.y*(.5+patchiness)+.75*b.y+.47*c.y);
 float fleck=smoothstep(.66,.83,max(b.x,c.x));
 float base=1.+.11*(patchiness-.5)+.83*(a.x-.5)+.86*(b.x-.5)+.62*(c.x-.5);
 diffuseColor.rgb*=max(.18,base*(1.-.85*vein)+.74*fleck);
 float band=length(rock-cut.xyz)+.09*(b.x-.5);
 diffuseColor.rgb*=1.-.61*cut.w*(1.-smoothstep(.27,.42,band));
 #ifdef PHOTO_FIELD
  if(localImage.x!=0.)
 #endif
 diffuseColor.rgb*=mix(vec3(1.),vec3(2.3,1.7,.8),litBlock);
 vec3 slopes=(coarse*g0+fines*g1+.86*g2)*axes;
 #ifdef PHOTO_RELIEF
  // A fourth, mip-filtered octave on the same body-fixed projections.
  vec3 g3;
  vec2 spare;
  layer((p+.009*sin(q.yzx*31.2))*8.,w,g3,spare);
  slopes+=.65*(g3*axes)*(1.-smoothstep(.001,.008,length(fwidth(rock))));
 #endif
`
const normals=`
 vec3 dir=mat3(viewMatrix)*slopes;
 normal=normalize(normal-dir+normal*dot(dir,normal));
`

// Resolve fine, flatter mineral faces against the porous matrix. Reuse
// the three body-fixed, mip-filtered fracture layers; no additional map.
// The whole-body view converges to the original measured albedo.
const fractureFinish=`
 float ryFootprint=length(fwidth(rock));
 float ryMicro=1.-smoothstep(.004,.043,ryFootprint);
 float ryOpen=1.-smoothstep(.031,.175,ryFootprint);
 float ryPit=ryOpen*smoothstep(.058,.54,vein);
 float ryFacet=ryMicro*smoothstep(.53,.78,c.x+.09*b.x)*(1.-ryPit);
 float ryRidge=ryOpen*smoothstep(.15,.64,length(g0+g1))*(1.-ryPit);
 slopes+=ryOpen*(.32*g0+.49*g1)*axes+.34*ryMicro*(g2*axes);
 slopes*=1.-.48*ryFacet;
 diffuseColor.rgb*=1.+ryMicro*.28*(c.x-.5)+.12*ryRidge;
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.11,1.09,1.05),ryFacet);
`
const creaseOcclusion=`
 // Keep the visible sun, angular phase and cast shadows independent of
 // cavity visibility. Only reflected light is occluded in the fissures.
 reflectedLight.indirectDiffuse*=1.-.52*ryPit;
 reflectedLight.indirectSpecular*=1.-.79*ryPit;
`

let field
export function minerals(){
 const disc=photoDisc()
 const shared={cut:{value:new T.Vector4()},hoverId:{value:-1},
  focusPoint:{value:new T.Vector3()},foot:{value:new T.Vector3()},fractures:{value:field??=fractureField()}}
 function material(type){
  const bed=type==='bed',loose=type==='loose'
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
  m.userData.soil=true
  m.userData.bed=bed
  m.shadowSide=loose?T.BackSide:T.DoubleSide
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  const vertex=(sh,visible)=>{
   Object.assign(sh.uniforms,shared)
   const header=moving+(bed?'attribute float heightOffset;\n':'')
   sh.vertexShader=header+(visible?`
    varying vec3 rock,bedNormal;
    varying float litBlock,roughRock;
    uniform float hoverId;
    ${bed?'':'attribute float kind;'}
    ${type==='block'?'attribute float blockId;':''}
   `:'')+sh.vertexShader.replace('#include <begin_vertex>','$&\n'+
    (bed?displace:loose?shrink:'')+(visible?`
     rock=${loose?'(instanceMatrix*vec4(transformed,1.)).xyz':'transformed'};
     bedNormal=${loose?'mat3(instanceMatrix)*normal':'normal'};
     roughRock=${bed?'1.':'2.-kind'};
     litBlock=${type==='block'?'blockId==hoverId?1.:0.':'0.'};
    `:''))
  }
  m.customProgramCacheKey=()=>type
  m.onBeforeCompile=sh=>{
   vertex(sh,true)
   sh.fragmentShader=(bed?'#define RYUGU_BED\n':'')+surface+sh.fragmentShader
    .replace('#include <color_fragment>','$&\n'+color)
    .replace('#include <normal_fragment_maps>','$&\n'+normals)
   if(m.defines.RYUGU_FRACTURE)sh.fragmentShader=sh.fragmentShader
    .replace('#include <roughnessmap_fragment>',fractureFinish+'\n$&\nroughnessFactor-=.27*ryFacet+.08*ryRidge;')
    .replace('#include <aomap_fragment>','$&\n'+creaseOcclusion)
   // Same granular phase-law assumption as lunar soil. Retain the
   // asteroid's own albedo, geographic normals and incident irradiance.
   if(m.defines.PHOTO_DISK)sh.fragmentShader=lunar(sh.fragmentShader)
   disc.bind(sh,!!m.defines.PHOTO_SUN)
   localLight(sh,m)
   // The bed's RGB is a constant albedo times contactShade. Move
   // the latter out of the directly lit paint and into indirect light.
   if(bed&&m.defines.PHOTO_CONTACT)sh.fragmentShader=sh.fragmentShader
    .replace('#include <color_fragment>',`$&
     float bedVisibility=clamp(vColor.r/.046,1e-6,1.);
     diffuseColor.rgb/=bedVisibility;`)
    .replace('#include <aomap_fragment>',`$&
     reflectedLight.indirectDiffuse*=bedVisibility;
     reflectedLight.indirectSpecular*=bedVisibility;`)
  }
  depth.customProgramCacheKey=()=>'depth'+type
  depth.onBeforeCompile=sh=>vertex(sh,false)
  return {m,depth}
 }
 const bed=material('bed'),block=material('block'),loose=material('loose')
 const relief=g=>{
  const film=cinematicHardware(g)
  for(const {m} of [bed,block,loose])photoFlag(m,'RYUGU_FRACTURE',film)
 }
 return {shared,sunDisc:disc.update,bed,block,loose,relief}
}
