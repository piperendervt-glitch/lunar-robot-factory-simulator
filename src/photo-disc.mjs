import {ShaderChunk} from 'three'
import {SUN_RADIUS} from './physics.mjs'

// A unit of orthographic shadow depth spans (far - near) metres.
// Project its solar half-angle into UV space on a square shadow map.
export function discScale(au,{near,far,left,right}){
 const radius=Math.asin(Math.sin(SUN_RADIUS)/au)
 return Math.tan(radius)*(far-near)/(right-left)
}

const kernel=`
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 uniform float discUV;
 // Compare at the sampled texel's centre, extrapolating the receiving
 // triangle in light space. Comparing a whole footprint to just its
 // centre depth stripes inclined faces, especially under a low Sun.
 float discGap(sampler2D tex,vec2 size,vec3 p,vec2 slope,vec2 offset){
  vec2 cell=clamp(floor(p.xy+offset),vec2(0.),size-1.);
  float receiver=clamp(p.z+dot(cell+.5-p.xy,slope),0.,1.);
  return receiver-unpackRGBAToDepth(texelFetch(tex,ivec2(cell),0));
 }
 float discShadow(sampler2D tex,vec2 size,float intensity,float bias,float unusedRadius,vec4 coord){
  vec3 uv=coord.xyz/coord.w;
  vec3 p=vec3(uv.xy*size,uv.z+bias);
  vec3 dx=dFdx(p),dy=dFdy(p);
  if(any(greaterThan(abs(uv-.5),vec3(.5))))return 1.;
  float det=dx.x*dy.y-dy.x*dx.y;
  vec2 slope=abs(det)<1e-9?vec2(0.):vec2(dx.z*dy.y-dy.z*dx.y,dy.z*dx.x-dx.z*dy.x)/det;

  // Four neighbouring texels give continuous contact coverage. Probe
  // outside the silhouette too or a distant penumbra stops at its edge.
  vec4 gaps=vec4(discGap(tex,size,p,slope,vec2(-.5,-.5)),
                 discGap(tex,size,p,slope,vec2( .5,-.5)),
                 discGap(tex,size,p,slope,vec2(-.5, .5)),
                 discGap(tex,size,p,slope,vec2( .5, .5)));
  vec4 lit=step(gaps,vec4(0.));
  vec2 f=fract(p.xy-.5);
  float coverage=mix(mix(lit.x,lit.y,f.x),mix(lit.z,lit.w,f.x),f.y);
  float scale=discUV*size.x;
  float gap=max(max(gaps.x,gaps.y),max(gaps.z,gaps.w));
  vec2 probe=vec2(.125*scale,0.);
  gap=max(gap,discGap(tex,size,p,slope,probe));
  gap=max(gap,discGap(tex,size,p,slope,-probe));
  gap=max(gap,discGap(tex,size,p,slope,probe.yx));
  gap=max(gap,discGap(tex,size,p,slope,-probe.yx));
  float radius=gap*scale;
  if(radius>.5){
   // Six equal-area rings, opposed samples, fixed light-space pattern.
   vec2 ray=vec2(radius,0.);
   float sum=0.;
   for(int j=0;j<6;j++){
    vec2 d=ray*sqrt((float(j)+.5)/6.);
    sum+=step(discGap(tex,size,p,slope,d),0.)+step(discGap(tex,size,p,slope,-d),0.);
    ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
   }
   coverage=mix(coverage,sum/12.,smoothstep(.5,1.5,radius));
  }
  return mix(1.,coverage,intensity);
 }
 #endif
`
export function photoDisc(){
 const scale={value:0}
 return {
  update(au,camera){scale.value=discScale(au,camera)},
  bind(sh,active){
   sh.uniforms.discUV=scale
   if(!active)return
   sh.fragmentShader=sh.fragmentShader
    .replace('#include <shadowmap_pars_fragment>','$&\n'+kernel)
    .replace('#include <lights_fragment_begin>',ShaderChunk.lights_fragment_begin)
    .replace('getShadow( directionalShadowMap','discShadow( directionalShadowMap')
  }
 }
}
