// Both depth windows belong to the solar beam. Test an unresolved
// grain at its centre, without the surface-normal bias of a mesh.
export function grainFilter(survey=false){
 const tap=survey?'surveyDepth(p.z,':'unpackRGBAToDepth('
 return `
 #include <packing>
 uniform sampler2D grainNear,grainFar;
 uniform mat4 grainLocal,grainWide;
 uniform float grainBias;
 ${survey?`// The live texture only tests the centre of the Sun. A distant
 // surveyed blocker must leave its partial disc to the 15-ray map.
 // Both depth windows use a bias of 4 mm in the same light space.
 float surveyDepth(float receiver,vec4 packedDepth){
  float d=unpackRGBAToDepth(packedDepth);
  if(abs(packedDepth.a-1./255.)<.5/255.&&receiver-d>24.35/.004*grainBias
     &&textureSize(surveyLight,0).x>1)return 1.;
  return d;
 }
 `:''}float grainTap(sampler2D depth,vec3 p){
  vec2 pitch=1./vec2(textureSize(depth,0));
  vec2 f=fract(p.xy/pitch-.5);
  vec2 a=p.xy-f*pitch,b=a+pitch;
  vec4 z=vec4(${tap}textureLod(depth,a,0.)),
              ${tap}textureLod(depth,vec2(b.x,a.y),0.)),
              ${tap}textureLod(depth,vec2(a.x,b.y),0.)),
              ${tap}textureLod(depth,b,0.)));
  vec4 light=step(vec4(p.z-grainBias),z);
  return mix(mix(light.x,light.y,f.x),mix(light.z,light.w,f.x),f.y);
 }
 float grainSun(vec3 p){
  if(grainBias<=0.)return 1.;
  vec3 uv=(grainLocal*vec4(p,1.)).xyz;
  if(all(lessThan(abs(uv-.5),vec3(.498))))return grainTap(grainNear,uv);
  uv=(grainWide*vec4(p,1.)).xyz;
  if(all(lessThan(abs(uv-.5),vec3(.498))))return grainTap(grainFar,uv);
  return 1.;
 }`
}
export const grainShadow=grainFilter()

export function grainShadows(sun,far){
 const uniforms={grainNear:{value:null},grainFar:{value:null},grainBias:{value:0},
  grainLocal:{value:sun?.shadow.matrix},grainWide:{value:far?.shadow.matrix}}
 // Three allocates and sometimes replaces the textures during the
 // shadow pass. Bind them after that pass, also on the first frame.
 function refresh(){
  const ready=sun?.castShadow&&sun.shadow.map&&far?.shadow.map
  uniforms.grainBias.value=ready?-sun.shadow.bias:0
  uniforms.grainNear.value=ready?sun.shadow.map.texture:null
  uniforms.grainFar.value=ready?far.shadow.map.texture:null
 }
 return {uniforms,refresh}
}
