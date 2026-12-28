import {axis,halfDoor,travel} from './future-airlock-spec.mjs'
import {stripImage} from './future-lock-fixtures.mjs'

// Coordinates follow the actual rolled sectors and the moving door leaves.
// Drips start at the upper screws, whereas scrapes cross the lower panels
// at the height of a pallet. Only the reflectance and lobe width change.
const enamel=`
 float enamelPixel=length(fwidth(lockPoint));
 if(vFinish.x>=128.&&abs(lockPoint.x)<9.66){
  vec3 plate=lockPoint;
  vec2 yz=vec2(abs(plate.y),plate.z-${axis});
  bool rolled=abs(length(yz)-3.88)<.004&&abs(plate.x)<9.49;
  bool door=abs(plate.x-9.634)<.006;
  if((rolled||door)&&metalnessFactor<.12){
   vec2 pitch=vec2(2.,${3.88*Math.PI/8});
   vec2 pos=vec2(plate.x,3.88*atan(yz.y,yz.x));
   vec2 fastener=vec2(.152,.0815);
   if(door){
    pitch=vec2(2.424,.906);
    pos=vec2(abs(plate.y)-doorWidth*${travel/(2*halfDoor)},plate.z-.04);
    fastener=vec2(.221,.122);
   }
   vec2 panel=floor(pos/pitch);
   vec2 st=pos-pitch*panel;
   float lot=dot(panel,vec2(17.17,51.93))+sign(plate.y)*4.28;
   float age=.5+.5*cos(lot);
   float grain=.5;
   #ifdef SHELL_OPTICS
    float lod=log2(max(1.,enamelPixel*float(textureSize(uMicro,0).x)));
    grain=textureLod(uMicro,pos+vec2(age,.37),lod).b;
   #endif
   float down=pitch.y-fastener.y-st.y;
   float fast=min(st.x,pitch.x-st.x)-fastener.x;
   float leak=age*.68+.32*abs(sin(lot+floor(st.x)*8.11));
   float width=.009+.023*leak;
   float edge=enamelPixel*.5;
   float path=abs(fast+.005*sin(19.*down+lot)+.008*(grain-.5));
   float drip=(1.-smoothstep(.0,width+edge,path))*width/(width+edge);
   drip*=smoothstep(-.027,.026,down)*(1.-smoothstep(.054,.13+leak*.56,down));
   float scrape=0.;
   if(plate.z<1.78){
    vec2 centre=st-.5*pitch;
    float height=centre.y-.15*sin(4.*lot)-centre.x*.083;
    float score=abs(abs(height)-.014)+.005*(grain-.5);
    scrape=(1.-smoothstep(.0,.009+edge,score))*.009/(.009+edge);
    scrape*=1.-smoothstep(.07,.16+.53*age,abs(centre.x+.49*sin(lot)));
   }
   vec3 paint=material.diffuseColor*mix(vec3(1.),vec3(.92,.88,.81),age);
   paint=mix(paint,vec3(.13,.095,.064),drip*leak*.84);
   material.diffuseColor=mix(paint,vec3(.10,.096,.089),scrape);
   material.roughness=mix(material.roughness,.28,scrape);
   material.specularColor=mix(material.specularColor,vec3(.32,.33,.34),scrape);
  }
 }
`

// An axially brushed pipe spreads a reflected line along its length.
// Project the cross section of the lobe towards grazing incidence. Reuse
// the lock's emitter visibility, including occlusion by other pipes.
const glint=`
 if(inLock){
  vec3 mirror=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
  float cosine=max(0.,dot(geometryNormal,geometryViewDir));
  float width=material.roughness*material.roughness;
  bool pipe=vFinish.x>=128.&&metalnessFactor>.65&&abs(lockPoint.y)>3.02&&
            lockPoint.z>2.42&&lockPoint.z<4.05;
  vec2 cone=max(vec2(.018),width*vec2(1.,pipe?max(.12,cosine):1.));
  vec3 fresnel=mix(material.specularColor,vec3(1.),pow(1.-min(1.,cosine),5.));
  reflectedLight.directSpecular+=fresnel*stripImage(lockPoint,mirror,cone,stripVisible);
 }
`

export function lockFinish(shader){
 shader.fragmentShader=stripImage+shader.fragmentShader
  .replace('bool inLock=',enamel+'$&')
  .replace('#include <lights_fragment_end>','$&'+glint)
}
