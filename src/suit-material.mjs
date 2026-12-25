import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {localLight} from './photo-light.mjs'
import {lunar} from './regolith.mjs'

export const tapes=['e8aa42','377c94','de511b','4de3af']
// The raster pass and the ray worker read the same linear colour,
// metalness, roughness, emission and regolith coverage per vertex.
const finish={
 cloth:[0,.94,0],pad:[0,.84,0],rubber:[0,.68,0],shell:[.035,.45,0],
 metal:[.76,.31,0],lamp:[.09,.16,.18],gold:[.998,.087,0],glass:[0,.084,0]
}
// Two neighbouring slices of a 3-D deposit, four corners at a time.
// Interpolate them in local metres so dust stays put under camera motion.
const sediment=`
 vec4 dustCorners(float z){
  vec4 h=fract((z+vec4(0.,1.,71.,72.))*.1031);
  h*=h+33.33;
  return fract(h*(h+h));
 }
 float grains(vec3 p){
  vec3 f=fract(p);
  f=f*f*(3.-2.*f);
  float i=dot(floor(p),vec3(1.,71.,173.));
  vec4 a=mix(dustCorners(i),dustCorners(i+173.),f.z);
  vec2 b=mix(a.xz,a.yw,f.x);
  return mix(b.x,b.y,f.y)-.5;
 }
`
function material(clear){
 const m=new T.MeshStandardMaterial({vertexColors:true,transparent:clear,
  opacity:clear?.09:1,depthWrite:!clear,roughness:clear?.084:1})
 m.defines.SUIT_CONTACT_SHADOW=1
 m.userData.hardware=true
 m.customProgramCacheKey=()=>'suit'
 m.onBeforeCompile=sh=>{
  const vary='varying vec4 vSuit; varying vec3 vCut;\n'
  sh.vertexShader=vary+'attribute vec3 surf; attribute float weather;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','$&\nvSuit=vec4(surf,weather);vCut=position;')
  sh.fragmentShader=vary+sediment+'uniform mat3 normalMatrix;\n'+lunar(sh.fragmentShader,true,'coverage')
   .replace('#include <color_fragment>',`$&
    coverage=vSuit.w;
    // Break up the edge of a deposit in garment coordinates. Resolve
    // the fine grains only close up, keeping the mean ray coverage.
    float span=length(fwidth(vCut));
    if(coverage>0. && span<.015){
     float uneven=(1.68*grains(57.*vCut)+1.1*grains(167.*vCut))*(1.-smoothstep(.003,.015,span))
                  +1.1*grains(690.*vCut)*(1.-smoothstep(.001,.005,span));
     coverage=saturate(coverage+coverage*(1.-coverage)*uneven);
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1375,.1345,.1295),coverage);`)
   .replace('#include <aomap_fragment>',`$&
    // Preserve the horizon in the gold film at the game's low solar
    // elevations. Both the environment and the direct glint are live.
    if(vSuit.x>.95)reflectedLight.indirectSpecular*=8.;
    #ifndef OPAQUE
     float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.);
     float glint=dot(reflectedLight.directSpecular,vec3(.333));
     diffuseColor.a=min(.94,.115+.71*edge+.78*glint/(glint+420.));
     reflectedLight.directDiffuse*=.16;
     reflectedLight.directSpecular/=diffuseColor.a;
     reflectedLight.indirectSpecular*=5./diffuseColor.a;
    #endif`)
   .replace('#include <roughnessmap_fragment>','$&\nroughnessFactor=mix(vSuit.y,1.,coverage);')
   .replace('#include <metalnessmap_fragment>','$&\nmetalnessFactor=vSuit.x*(1.-coverage);')
   .replace('#include <emissivemap_fragment>','$&\ntotalEmissiveRadiance+=vColor.rgb*vSuit.z;')
   .replace('#include <normal_fragment_maps>',`$&
    // Twill in local metres. Fade out before the weave aliases. The large
    // folds, gussets and hems are actual geometry, even in the shadows.
    vec3 thread=vCut*2500.;
    float resolved=1.-smoothstep(.9,3.1,length(fwidth(thread)));
    if(vSuit.y>.8&&resolved>0.){
     vec3 fibre=sin(thread+thread.yzx)*cos(thread.zxy-thread);
     normal=normalize(normal+.102*resolved*normalize(normalMatrix*fibre+vec3(.0001)));
     diffuseColor.rgb*=1.+.085*resolved*(fibre.x+fibre.y+fibre.z);
    }`)
  solarShader(sh)
  localLight(sh,m)
 }
 return m
}

// Bake the rigid link transforms only when a pose or LOD changes. A single
// opaque draw includes the gold film. Only clear polycarbonate needs blending.
export function suitMeshes(parts){
 const root=new T.Group()
 for(const clear of [false,true]){
  const list=parts.filter(([k])=>(k==='glass')===clear)
  if(!list.length)continue
  const count=list.reduce((n,[,g])=>n+g.attributes.position.count,0)
  const geom=new T.BufferGeometry()
  for(const key of ['position','normal','color','surf','dust']){
   const size=key==='dust'?1:3
   geom.setAttribute(key,new T.BufferAttribute(new Float32Array(size*count),size))
  }
  // Keep deposited amount linear in grit. The fraction of the substrate
  // obscured by overlapping grains is what both lighting paths consume.
  geom.setAttribute('weather',new T.BufferAttribute(new Uint16Array(count),1,true))
  const a=geom.attributes
  let first=0
  for(const [kind,g] of list){
   const end=first+g.attributes.position.count
   for(const k of ['position','normal','color'])a[k].array.set(g.attributes[k].array,first*3)
   const [metal,rough,glow]=finish[kind]
   for(let i=first;i<end;i++){
    a.surf.setXYZ(i,metal,rough,glow)
    if(kind==='gold')a.color.setXYZ(i,1,.62,.163)
    if((kind==='cloth'||kind==='shell')&&Math.min(a.color.getX(i),a.color.getY(i),a.color.getZ(i))>.27)
     for(let j=3*i;j<3*i+3;j++)a.color.array[j]*=.78
   }
   first=end
  }
  const mesh=new T.Mesh(geom,material(clear))
  mesh.castShadow=!clear
  mesh.receiveShadow=true
  root.add(mesh)
 }
 return root
}
