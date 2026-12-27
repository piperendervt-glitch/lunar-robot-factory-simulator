import * as T from 'three'
import {rayUniforms,rayDeclarations} from './ray-light.mjs'
import {grainShadow,grainShadows} from './grain-shadow.mjs'

// The small scrapers, excavator drums and landing spray use the same
// PointsMaterial path. Its colour stores the response per unit flux.
export function powderLight(sun,far,flood){
 const {uniforms,refresh}=grainShadows(sun,far)
 const flux=new T.Vector2(),origin=new T.Vector3(),aim=new T.Vector3()
 const lamp=new T.Vector4(0,flood.distance,Math.cos(flood.angle),Math.cos(flood.angle*(1-flood.penumbra)))
 function update(returned){
  flux.set(sun.intensity,returned)
  lamp.x=flood.intensity
  if(lamp.x){
   flood.getWorldPosition(origin)
   flood.target.getWorldPosition(aim).sub(origin).normalize()
  }
 }
 function compile(shader){
  Object.assign(shader.uniforms,uniforms,rayUniforms,{
   powderFlux:{value:flux},powderSpot:{value:lamp},powderOrigin:{value:origin},powderAim:{value:aim}})
  shader.vertexShader=grainShadow+`
   uniform vec4 powderSpot;
   uniform vec3 powderOrigin,powderAim;
   uniform vec2 powderFlux;
   varying vec2 vPowder;
  `+shader.vertexShader.replace('#include <project_vertex>',`$&
    vec3 packet=(modelMatrix*vec4(transformed,1.)).xyz;
    vPowder=vec2(grainSun(packet)*powderFlux.x,powderFlux.y);
    if(powderSpot.x>0.){
     vec3 ray=packet-powderOrigin;
     float d=max(.11,length(ray));
     float cone=smoothstep(powderSpot.z,powderSpot.w,dot(ray/d,powderAim));
     float edge=max(0.,1.-pow(d/powderSpot.y,4.));
     vPowder.y+=powderSpot.x*cone*edge*edge/(d*d);
    }`)
  // In traced views the current visible surface has the solar test
  // instead of an orthographic map. Only the direct term follows it.
  shader.fragmentShader=rayDeclarations+'\nvarying vec2 vPowder;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`$&
    float beam=vPowder.x;
    if(rayTile.w>0.&&rayMode.y>0.)beam*=texelFetch(rayAtlas,ivec2(gl_FragCoord.xy),0).r;
    diffuseColor.rgb*=beam+vPowder.y;`)
 }
 return {compile,refresh,update}
}
