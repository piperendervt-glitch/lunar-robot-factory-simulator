import {axis,halfDoor,travel} from './future-airlock-spec.mjs'
import {stripImage} from './future-lock-fixtures.mjs'
import {layers} from './scan-assets.mjs'

const at=name=>String(2*layers.indexOf(name)+1)+'.'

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
 #ifdef SURFACE_SCANS
 // Years of use, from the same photographs as the stock: grime in three
 // sizes, chips down to metal, hairlines, dust at the foot of the wall,
 // what boots and carts leave, and the grease of gloves.
 if(stockReady&&vFinish.x>=128.&&abs(lockPoint.x)<9.7&&vSurf.z==0.){
  vec3 lp=lockPoint,ln=abs(geometryNormal*mat3(viewMatrix)),dX=dFdx(lp),dY=dFdy(lp);
  vec2 arm=vec2(lp.y,lp.z-${axis}),w,wx,wy;float rr=max(.01,length(arm));
  bool rolledS=abs(rr-3.88)<.012&&ln.x<.5;
  if(rolledS){vec2 tg=vec2(-arm.y,arm.x)/rr;w=vec2(lp.x,3.88*atan(arm.x,arm.y));wx=vec2(dX.x,-dot(dX.yz,tg));wy=vec2(dY.x,-dot(dY.yz,tg));}
  else if(ln.z>=max(ln.x,ln.y)){w=lp.xy;wx=dX.xy;wy=dY.xy;}
  else if(ln.y>=ln.x){w=lp.xz;wx=dX.xz;wy=dY.xz;}
  else{w=lp.yz;wx=dX.yz;wy=dY.yz;}
  w+=lp.y<0.?vec2(3.7,1.9):vec2(0.);
  vec3 fineS=stockTap(${at('SurfaceImperfections015')},w*1.7,wx*1.7,wy*1.7);
  vec3 midS=stockTap(${at('SurfaceImperfections015')},w*.31,wx*.31,wy*.31);
  float broadS=stockTap(${at('SurfaceImperfections015')},w*.057,wx*.057,wy*.057).r;
  float hitS=stockTap(${at('PaintedMetal001')},w*1.31,wx*1.31,wy*1.31).g;
  float hairS=smoothstep(.10,.30,stockTap(${at('Scratches005')},w*1.9,wx*1.9,wy*1.9).g);
  float soilS=clamp(.5+1.3*(midS.r-.5)+.9*(broadS-.5)+.5*(fineS.r-.5),0.,1.);
  float reach=lp.z<1.9?1.:.35,upS=smoothstep(.75,.95,(geometryNormal*mat3(viewMatrix)).z);
  vec3 tone=material.diffuseColor;float R=material.roughness;
  if(metalnessFactor<.3){
   float chip=smoothstep(.955,.99,hitS+.30*(midS.r-.5))*reach;
   tone*=mix(vec3(1.),vec3(.62,.57,.50),.62*smoothstep(.45,.9,soilS));
   tone=mix(tone,vec3(.11,.11,.105),chip);
   material.specularColor=mix(material.specularColor,vec3(.42,.42,.41),chip);R=mix(R,.36,chip);
   R=clamp(R-.20*smoothstep(.58,.30,soilS)+.16*hairS*reach,.16,1.);
   tone*=1.+.18*hairS*reach;
  }else{
   R=clamp(R+.20*smoothstep(.45,.85,soilS)+.18*hairS-.07,.08,1.);
   material.specularColor*=mix(vec3(1.),vec3(.74,.70,.64),.7*smoothstep(.45,.9,soilS));
  }
  // Wall: scuffs to the shin, powder below, runs from the seams above.
  float wallS=1.-smoothstep(.4,.7,ln.z);
  vec2 kk=vec2(1.1,5.2),ss=vec2(2.3,.11);
  float kick=stockTap(${at('PaintedMetal001')},w*kk,wx*kk,wy*kk).g;
  float scuff=wallS*(1.-smoothstep(.03,.5,lp.z))*smoothstep(.72,.94,kick+.25*(midS.r-.5));
  float run=(rolledS||wallS>.5)?smoothstep(.60,.80,stockTap(${at('SurfaceImperfections015')},w*ss,wx*ss,wy*ss).r):0.;
  tone*=1.-.55*scuff;tone*=mix(vec3(1.),vec3(.62,.56,.48),.5*run);
  float powder=max(wallS*(1.-smoothstep(0.,.22+.16*midS.r,lp.z))*(.35+.6*soilS),upS*(.18+.45*smoothstep(.45,.75,soilS)));
  tone=mix(tone,vec3(.137,.134,.129),powder*.6);R=mix(R,.92,powder*.8);
  // Hands, between hip and shoulder.
  if(lp.z>.65&&lp.z<1.85&&metalnessFactor<.98){
   vec2 c=floor(w*3.1),q=fract(w*3.1);float lotS=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);
   if(lotS<.42){
    if(lotS<.2)q=q.yx;
    vec2 gx=lotS<.2?wx.yx:wx,gy=lotS<.2?wy.yx:wy;
    float grease=stockTap(${at('Smear001')},q,gx*3.1,gy*3.1).g;
    R=mix(R,.24,.55*grease);tone*=1.-.16*grease;
   }
  }
  material.diffuseColor=tone;material.roughness=R;
 }
 #endif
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
