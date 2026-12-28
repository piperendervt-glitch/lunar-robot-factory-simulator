// Additional receivers in the common hardware program. Keeping the number
// of three.js lights constant avoids recompiling the terrain, vehicles and
// every other surface when the bath heats up or a machine comes into view.
import {Vector2,Vector3} from 'three'

const ports=2
// Reuse the filtered stock map in the presets without charted weathering.
// The three different pitches follow the plate as the arm or drum turns.
// A broad stain breaks up the dust, the smaller scales roughen its surface.
const workingFinish=`
 #if defined(SHELL_OPTICS) && !defined(WEATHERED) && !defined(PRESSED_SHEET)
  if(vFinish.x>=64.&&glass+cell==0.){
   vec2 panel=vUv+vec2(.17,.39)*id;
   float stain=texture(uMicro,panel*.032).b-.5;
   vec4 fleck=texture(uMicro,mat2(.127,-.061,.061,.127)*panel);
   vec4 speck=texture(uMicro,panel*.347+vec2(.18,.61));
   float gritField=fleck.b-.5+.62*(speck.b-.5);
   float duty=saturate(1.7*coating+.55*vFinish.y);
   float deposit=smoothstep(-.19,.38,.74*stain+gritField);
   float scoured=smoothstep(.17,.39,-stain-.43*gritField)*duty;
   float age=saturate(.84*duty+.38*coating);
   float bank=age*deposit;
   diffuseColor.rgb*=clamp(.94+.12*stain+.12*gritField-.42*bank-.12*age,.4,1.13);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.114,.113,.109),.36*bank);
   roughnessFactor=clamp(roughnessFactor+.14*bank-.18*scoured+.13*gritField,.14,1.);
   metalnessFactor=mix(metalnessFactor,.84,.46*scoured*brushed);
   vec2 gritNormal=(fleck.rg+speck.rg-1.)*(.042+.14*bank);
   normal=normalize(normal+tbn[0]*gritNormal.x+tbn[1]*gritNormal.y);
   access*=1.-.27*bank;
   // Panel laps and the pairs of recessed fasteners either side of
   // each joint. Filter thin features once they are subpixel.
   if(id==6.||id==10.){
    vec2 uv=vUv*.32,pitch=vec2(.34,.596);
    vec2 a=abs(fract(uv/pitch+.5)-.5)*pitch;
    float px=max(.0005,length(fwidth(uv))*.7);
    float seam=saturate(.5+(.002-min(a.x,a.y))/px)*min(1.,.004/px);
    float stud=saturate(.5+(.009-length(a-.027))/px)*min(1.,.00025/(px*px));
    float gap=(seam+.82*stud)*(id==6.?1.:.42);
    diffuseColor.rgb*=.81+.18*stain-.62*gap;
    roughnessFactor=mix(roughnessFactor,.32,stud);
   }
   if(brushed>.5||id==14.){
    diffuseColor.rgb*=clamp(.89+.4*stain+.42*gritField-.24*bank,.36,1.18);
   }
  }
 #endif
`
// The tour machines have an inspection platform at z = 1.0395 m,
// extending 1.143 m out from the port. Trace to its top before applying
// the two metre limit of the pool. A strip at the outer edge receives
// a fraction of the finite window. Source-to-receiver coordinates.
export const inspectionReach=`
 #ifndef INSPECTION_REACH
 #define INSPECTION_REACH
 float inspectionReach(vec3 ray,float height){
  float a=height/max(.001,-ray.z);
  vec2 hit=abs(ray.xy)*min(a,1.);
  float deck=(1.-smoothstep(.96,1.26,hit.y))*(1.-smoothstep(1.57,1.88,hit.x));
  float under=smoothstep(height+.02,height+.11,-ray.z);
  return (1.-deck*under)*(1.-smoothstep(1.306,4.,dot(ray.xy,ray.xy)));
 }
 #endif
`
export function heavyLight(tour=false){
 const positions={value:Array.from({length:ports},()=>new Vector3())}
 const radiance={value:Array.from({length:ports},()=>new Vector3())}
 const count={value:0},distances=[]
 // Unit vector out of each port. All shops of the game itself face north.
 const outward={value:Array.from({length:ports},()=>new Vector2(0,1))}
 function window(cam,at,color,yaw=0){
  // Only the closest open ports illuminate the common work area.
  if(color.r<.001)return
  let i=count.value
  if(i===ports)i=distances[0]>distances[1]?0:1
  const d=cam.distanceToSquared(at)
  if(count.value===ports&&d>=distances[i])return
  count.value=Math.min(ports,count.value+1)
  distances[i]=d
  positions.value[i].copy(at)
  radiance.value[i].set(color.r,color.g,color.b)
  outward.value[i].set(-Math.sin(yaw),Math.cos(yaw))
 }
 return {window,reset(){count.value=0},compile(sh){
  Object.assign(sh.uniforms,{uPorts:count,uMouth:positions,uBath:radiance})
  if(tour)sh.uniforms.uOutward=outward
  sh.fragmentShader=`
   uniform int uPorts;
   uniform vec3 uMouth[${ports}],uBath[${ports}];
   ${tour?'uniform vec2 uOutward['+ports+'];'+inspectionReach:''}
  `+sh.fragmentShader.replace('vec3 across=cross(normal,tbn[0]);',workingFinish+'$&')
  .replace('#include <aomap_fragment>',`$&
   if(vFinish.x>=64.){
    // Rough steel sees a broad band of illuminated slopes and regolith.
    // At grazing angles the metal edges scatter that return over a wider
    // range than the single reflected direction in the ray field.
    #if NUM_HEMI_LIGHTS > 0
     HemisphereLight soilLight=hemisphereLights[0];
     float below=.58-.46*dot(normal,soilLight.direction);
     float edgeView=pow2(1.-saturate(dot(normal,geometryViewDir)));
     vec3 ground=soilLight.groundColor*RECIPROCAL_PI;
     // Low Sun favours the illuminated faces of unresolved slopes. At
     // grazing emergence a rough lip sees a much brighter horizon than
     // the cosine-weighted horizontal mean.
     float horizon=0.;
     #if NUM_DIR_LIGHTS > 0
      vec3 sun=directionalLights[0].direction;
      horizon=(1.-smoothstep(.04,.44,dot(sun,soilLight.direction)))
       *smoothstep(-.2,.93,-dot(geometryViewDir,sun));
     #endif
     vec3 broad=diffuseColor.rgb*below*(.81+.37*metalnessFactor+2.52*horizon);
     vec3 bevel=vec3(.37+.63*metalnessFactor)*edgeView*(.33+below)*(1.16+1.64*horizon);
     reflectedLight.indirectDiffuse=max(reflectedLight.indirectDiffuse,
      ground*(broad+bevel)*access.y-reflectedLight.indirectSpecular);
    #endif
    // Project the visible area of a hot inspection port onto the deck,
    // safety rails and girders. Regularise the near field by its half-width.
    if(uPorts>0){
     vec3 point=cameraPosition-vViewPosition*mat3(viewMatrix);
     vec3 face=normal*mat3(viewMatrix);
     for(int i=0;i<uPorts;i++){
      vec3 delta=point-uMouth[i];
      ${tour?`vec2 out2=uOutward[i];
      delta.xy=vec2(delta.x*out2.y-delta.y*out2.x,dot(delta.xy,out2));
      vec3 turned=vec3(face.x*out2.y-face.y*out2.x,dot(face.xy,out2),face.z);`:'vec3 turned=face;'}
      float rr=dot(delta,delta)+.16;
      vec3 dir=delta*inversesqrt(rr);
      float angle=saturate(dir.y)*saturate(-dot(dir,turned));
      float area=.329*${tour?'inspectionReach(delta,.8255)':'(1.-smoothstep(16.,36.,rr))'};
      reflectedLight.directDiffuse+=diffuseColor.rgb*RECIPROCAL_PI*uBath[i]*angle*area/rr;
     }
    }
   }`)
 }}
}
