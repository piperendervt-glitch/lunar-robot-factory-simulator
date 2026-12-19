// A repeating 32 cm patch in the undeformed coordinates of each part.
// RG hold the two normal slopes. BA vary roughness and metal fraction.
import * as T from 'three'
import {photoSize} from './depth.mjs'

const span=.32
export function foilHeight(u,v){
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
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)height[at(x,y)]=foilHeight(x*angle,y*angle)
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

// Existing paint IDs in assemblies.mjs. White insulation and gold foil
// share the fold map, with softer relief on the white outer fabric.
const finish=`
 float gold=1.-step(.005,abs(vSurf.x-.68));
 float cloth=1.-step(.005,abs(vSurf.x-.04));
 float brushed=step(.8,vSurf.x);
 vec4 grain=(255.*texture(uFinish,vec3(vUv,gold+cloth))-128.)/127.;
 float clear=(1.-coating)*(1.-smoothstep(.015,.065,length(fwidth(vUv))));
 float strength=clear*(gold+.42*cloth+brushed);
 roughnessFactor=clamp(roughnessFactor+.1*grain.b*strength,.06,1.);
 metalnessFactor=saturate(metalnessFactor+.08*grain.a*strength);
 normal=normalize(normal+.25*strength*(grain.r*tbn[0]+grain.g*tbn[1]));
 // The box projection can be sheared. Orthonormalize the GGX axes again
 // after perturbing the normal, including on a degenerate projected face.
 vec3 across=cross(normal,tbn[0]);
 if(dot(across,across)<1e-8)
  across=cross(normal,abs(normal.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.));
 tbn[1]=normalize(across);
 tbn[0]=cross(tbn[1],normal);
`

export function hardwareFinish(){
 const materials=[],map={value:null},minLOD={value:0}
 let size=256
 const anisotropy=()=>size?.44:0
 function panel(){
  const m=new T.MeshPhysicalMaterial({side:T.DoubleSide,vertexColors:true,
   anisotropy:anisotropy(),anisotropyRotation:Math.PI/2})
  materials.push(m)
  return m
 }
 function detail(quality,textureLevel=2){
  minLOD.value=[2,1,0,0][textureLevel]
  const n=[0,128,256,512][quality]
  if(n===size)return
  size=n
  // Programs may be reused after switching back to a previous preset.
  const old=map.value
  map.value=size?finishMap(size):null
  old?.dispose()
  for(const m of materials)m.anisotropy=anisotropy()
 }
 function compile(sh,slot){
  if(slot!=null){
   sh.uniforms.uPhotoLOD=minLOD
   sh.fragmentShader=photograph+sh.fragmentShader
  }
  // Keep this uniform in the material's dictionary even for a program
  // without the sampler. Three reuses the last dictionary on cache hits.
  sh.uniforms.uFinish=map
  if(!size)return
  map.value??=finishMap(size)
  sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`
   vec3 faceAxis=abs(${slot!=null?'facing'+slot:'normal'});
   vec3 part=${slot!=null?'reference'+slot:'position'};
   vUv=(faceAxis.z>=max(faceAxis.x,faceAxis.y)?part.xy:
        faceAxis.y>=faceAxis.x?part.xz:part.yz)/${span};
  `)
  sh.fragmentShader='uniform highp sampler2DArray uFinish;\n'+sh.fragmentShader
   .replace('#include <normal_fragment_maps>',finish)
   .replace('#include <lights_physical_fragment>',T.ShaderChunk.lights_physical_fragment
    .replace('vec2 anisotropyV = anisotropyVector;','vec2 anisotropyV = anisotropyVector * (clear * brushed);'))
 }
 return {detail,panel,compile}
}
