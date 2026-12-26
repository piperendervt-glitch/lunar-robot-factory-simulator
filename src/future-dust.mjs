import * as T from 'three'
import {MOON,SUN_RADIUS} from './physics.mjs'
import {speed} from './future-ride.mjs'
import {grainShadow,grainShadows} from './grain-shadow.mjs'

// One point is a small bundle of ballistic traces. Four widths share
// identical centres in each layer so a change of range cannot rearrange
// the grains. Mip levels integrate the traces into an unresolved wisp.
export const strands=16,patterns=12
export function grainTraces(){
 const width=64,pixels=width*width,bytes=new Uint8Array(pixels*patterns*4)
 const mass=Math.PI/(12*Math.sqrt(3.2))
 let seed=42173
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 const work=new Float32Array(pixels*4)
 for(let i=0;i<patterns;i++){
  work.fill(0)
  for(let j=0;j<strands;j++){
   const x=.14+.72*((j+rand())/strands),y=.22+.56*rand()
   const tilt=.13*(rand()-.5),length=.17+.27*rand(),weight=.16+rand()**2
   const taper=.49+rand()*.45
   for(let row=1;row<width-1;row++){
    const d=(row+.5)/width-y,t=d/length+.5
    if(t<=0||t>=1)continue
    const ramp=Math.min(t*8,(1-t)*3,1)*(.46+.54*rand())*weight
    const centre=x+tilt*d
    for(let k=0;k<4;k++){
     // Width at half maximum on 8, 16, 32 and 64 pixel footprints.
     const radius=width*(1.42+.51*taper)*(.62+.38*t)/(8<<k),a=centre*width-.5
     const end=Math.min(width-2,a+radius)
     for(let col=Math.max(1,Math.ceil(a-radius));col<=end;col++)
      work[(row*width+col)*4+k]+=ramp*(1-Math.abs(col-a)/radius)
    }
   }
  }
  // Hold the old integrated area, not its central opacity. The buffer
  // encodes up to four times unit density for narrow bright streaks.
  for(let k=0;k<4;k++){
   let sum=0
   for(let j=k;j<work.length;j+=4)sum+=work[j]
   const scale=255*mass*pixels/(4*sum)
   for(let j=k;j<work.length;j+=4)bytes[work.length*i+j]=Math.min(255,Math.round(work[j]*scale))
  }
 }
 const tex=new T.DataArrayTexture(bytes,width,width,patterns)
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=tex.needsUpdate=true
 return tex
}

export function grainLight(sun,far,lookup,{tourFlux,soilGrid}){
 const {uniforms,refresh}=grainShadows(sun,far)
 // Integrate the sides of the lower hemisphere at the first probe
 // height. It includes the road reflectance and the pools under lamps.
 const vertex=grainShadow+lookup+`
  uniform sampler2D tourFlux;
  float grainLight(vec3 p){
   vec2 uv=soilUV(p.xy,1.,soilLevel(p.xy));
   vec4 sides=textureLod(tourFlux,uv,0.);
   return grainSun(p)+dot(sides,vec4(.785398));
  }`
 return {uniforms:{...uniforms,soilGrid,tourFlux},refresh,vertex}
}

// Fine grains in the mesh and regolith on the tread share one source.
export const fillFactor=q=>.65+.24*Math.sin(q.x*.57+q.y*.72)+.11*Math.sin(q.x*.77-q.y*.37)
export const heightSpeed=.99
export const maxDepth=-Math.log(.75)

// Each emitting wheel leaves a thin vertical sheet on its own grade.
// Preproject the track into sun azimuth coordinates. The finite tread
// width regularises the intersection when looking along a sheet.
export function dustSheets(direction,ground){
 const count={value:0},list=()=>({value:Array.from({length:6},()=>new T.Vector4())})
 const origin=list(),span=list()
 const norm=Math.hypot(direction.x,direction.y)
 const sun=new T.Vector3(direction.x,direction.y,direction.z).divideScalar(norm)
 function update(wheels){
  count.value=wheels.length
  for(let i=0;i<count.value;i++){
   const q=wheels[i],length=(q.v+1.04)*2*heightSpeed/MOON.g
   const x=-q.c*length,y=-q.s*length
   const cross=y*sun.x-x*sun.y,along=x*sun.x+y*sun.y
   const grade=ground(q.x+x,q.y+y)-q.z
   origin.value[i].set(q.x,q.y,q.z,.117*fillFactor(q)*q.v/speed)
   span.value[i].set(cross,along,grade,cross/(cross*cross+.034))
  }
 }
 function bind(shader){
  Object.assign(shader.uniforms,{dustCount:count,dustOrigin:origin,dustSpan:span,dustRay:{value:sun}})
  shader.fragmentShader=`
   uniform int dustCount;
   uniform vec4 dustOrigin[6],dustSpan[6];
   uniform vec3 dustRay;
   float dustTransmission(vec3 p){
    float tau=0.;
    for(int i=0;i<dustCount;i++){
     vec4 ref=dustOrigin[i],s=dustSpan[i];
     vec3 rel=p-ref.xyz;
     float crossTrack=dot(rel.xy,vec2(-dustRay.y,dustRay.x));
     float u=clamp(.5+(crossTrack-.5*s.x)*s.w,0.,1.);
     float d=u*s.y-dot(rel.xy,dustRay.xy);
     float blur=max(0.,d)*${Math.tan(SUN_RADIUS)};
     float w=.186+.22*u+blur;
     float off=abs(crossTrack-u*s.x);
     if(d<0.||off>w)continue;
     float h=rel.z+d*dustRay.z-u*s.z;
     float arch=.022+${2*heightSpeed**2/MOON.g}*u*(1.-u);
     float path=(1.-smoothstep(.05*w,w,off))*smoothstep(0.,w,d);
     path*=smoothstep(-.03-blur,.021+blur,h)*(1.-smoothstep(.14*arch,arch+blur,h));
     tau+=ref.w*path*(1.-u*u)*.186/w;
    }
    return exp(-min(tau,${maxDepth}));
   }
  `+shader.fragmentShader
 }
 return {update,bind}
}
