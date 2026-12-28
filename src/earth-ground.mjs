// Ground of the test yard, painted on the graphics card: no photographs.
// A first pass gives colour and height for each surface, a second the slopes.
import * as T from 'three'
import {LANE,PAD,deck,dune,bumps,lanes} from './earth-yard.mjs'
export const SIZE=1024
export const layers=['concrete','gravel','sand','loam','clay','grass','regolith','snow']
// Side of one tile in metres and the height of its relief.
export const tile=[2,.9,1.1,1.1,1.3,1.3,1.2,1.6],relief=[.0012,.016,.005,.016,.006,.02,.012,.006]
const full='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const noise=`
uint hu(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;return v.x^v.y;}
float h1(ivec2 p,int s){return float(hu(uvec3(uint(p.x),uint(p.y),uint(s)))>>8u)/16777216.;}
vec2 h2(ivec2 p,int s){return vec2(h1(p,s),h1(p,s+57));}
ivec2 wrapI(ivec2 p,int n){return ivec2(((p.x%n)+n)%n,((p.y%n)+n)%n);}
float grad(vec2 p,int n,int s){ // tiled gradient noise, about −1 to 1
 ivec2 i=ivec2(floor(p));vec2 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float r[4];
 for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);float a=6.2831853*h1(wrapI(i+o,n),s);r[k]=dot(vec2(cos(a),sin(a)),f-vec2(o));}
 return 1.5*mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y);}
float fbm(vec2 uv,int n,int o,int s,float g){float a=1.,v=0.,t=0.;for(int i=0;i<o;i++){v+=a*grad(uv*float(n),n,s+i*13);t+=a;a*=g;n*=2;}return v/t;}
vec4 cells(vec2 uv,int n,int s,float jitter){ // nearest, second, id, angle
 vec2 p=uv*float(n);ivec2 i=ivec2(floor(p));vec2 f=fract(p);float a=9.,b=9.,id=0.,an=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 o=ivec2(x,y),q=wrapI(i+o,n);vec2 d=vec2(o)+.5+(h2(q,s)-.5)*jitter-f;
  float t=6.283*h1(q,s+5),e=.75+.5*h1(q,s+6);d=mat2(cos(t),-sin(t),sin(t),cos(t))*d;d.x*=e;
  float l=length(d);if(l<a){b=a;a=l;id=h1(q,s+9);an=h1(q,s+11);}else b=min(b,l);}
 return vec4(a,b,id,an);}
`
const paint=`precision highp float;precision highp int;varying vec2 vUv;uniform int layer;${noise}
vec4 stones(vec2 uv,vec4 under,int n,int s,float keep,float size){
 vec4 c=cells(uv+.004*vec2(fbm(uv,24,2,s+70,.5),fbm(uv,24,2,s+80,.5)),n,s,.8);if(c.w>keep)return under;
 float d=1.-smoothstep(.0,size,c.x),dome=sqrt(max(0.,1.-pow(c.x/size,2.)));if(d<=0.)return under;
 vec3 a=mix(vec3(.15,.145,.135),vec3(.42,.38,.32),c.z);a=mix(a,vec3(.33,.20,.13),step(.8,c.w/keep)*.7);a=mix(a,vec3(.62,.6,.56),step(.93,c.z)*.7);
 a*=.86+.3*fbm(uv,180,3,s+3,.6)+.12*grad(uv*420.,420,s+4);
 float h=under.a+dome*size*1.15*(.7+.6*c.z)*24./float(n);return h>under.a?vec4(a*(.55+.45*smoothstep(0.,.5,dome)),h):under;}
void main(){vec2 uv=vUv;vec3 c;float h=.5;
 if(layer==0){float big=fbm(uv,3,5,1,.55),fine=fbm(uv,160,3,7,.65),br=fbm(vec2(uv.x,uv.y),2,2,9,.5);
  float lines=grad(vec2(uv.x*6.,uv.y*380.),380,17);h=.5+.16*fine+.12*lines+.06*big;
  c=vec3(.30,.288,.268)*(1.+.16*big+.09*fine+.05*lines);vec4 p=cells(uv,150,21,1.);float pit=(1.-smoothstep(.06,.13+.3*p.z*p.z,p.x))*step(p.w,.05);h-=.45*pit;c*=1.-.5*pit;
  vec4 g=cells(uv,300,31,.9);c*=1.+.22*(g.z-.5)*smoothstep(.45,.2,g.x);c=mix(c,c*vec3(.72,.7,.68),smoothstep(.15,.6,br+big*.5)*.4);}
 else if(layer==1){float g=fbm(uv,40,4,2,.6);vec4 v=vec4(vec3(.17,.145,.115)*(1.+.4*g),.12+.06*g);
  v=stones(uv,v,90,11,.95,.55);v=stones(uv,v,62,23,.9,.55);v=stones(uv+.37,v,44,35,.75,.52);v=stones(uv+.61,v,30,47,.45,.46);c=v.rgb;h=clamp(v.a*.55,0.,1.);}
 else if(layer==2){vec2 w=uv+.035*vec2(fbm(uv,3,3,5,.5),fbm(uv,3,3,6,.5));float r=sin(6.28318*(w.y*17.+.9*fbm(w,2,2,8,.5)));r=.5+.5*r;r=pow(r,1.6);
  float m=smoothstep(-.35,.35,fbm(uv,2,2,15,.5));float g=fbm(uv,256,2,3,.7),b=fbm(uv,5,4,4,.5);h=.38+.3*r*m+.1*g+.16*b;
  c=vec3(.50,.375,.235)*(1.+.10*b+.16*g+.07*(r-.5)*m);vec4 p=cells(uv,340,41,1.);c=mix(c,mix(vec3(.12,.09,.07),vec3(.75,.68,.58),step(.5,p.z)),step(p.w,.045)*smoothstep(.36,.2,p.x)*.7);}
 else if(layer==3){float b=fbm(uv,6,6,4,.62),g=fbm(uv,130,3,3,.65);vec4 a=cells(uv+.012*b,26,51,1.),d=cells(uv+.01*g,64,53,1.),e=cells(uv,150,55,1.);
  float l=.30*(1.-smoothstep(0.,.62,a.x))*step(a.w,.6)+.2*(1.-smoothstep(0.,.62,d.x))*step(d.w,.75)+.09*(1.-smoothstep(0.,.6,e.x));h=.22+.2*b+l+.09*g;
  c=vec3(.150,.098,.060)*(.72+.75*l+.35*b+.35*g)*(.85+.3*d.z);
  vec4 v=stones(uv+.2,vec4(c,h),70,61,.05,.4);c=v.rgb;h=v.a;
  vec4 s=cells(uv,18,63,1.);float t=6.283*s.z;vec2 q=fract(uv*18.)-.5;float st=abs(dot(q,vec2(-sin(t),cos(t))))+max(0.,abs(dot(q,vec2(cos(t),sin(t))))-.38);
  if(h1(ivec2(floor(uv*18.)),65)<.28&&st<.022){c=vec3(.46,.36,.19);h+=.1;}}
 else if(layer==4){float b=fbm(uv,4,5,4,.55),g=fbm(uv,140,3,3,.6);vec2 w=uv+.02*vec2(fbm(uv,9,3,71,.5),fbm(uv,9,3,72,.5));
  vec4 a=cells(w,8,73,.95),d=cells(w,21,75,.95);float k=smoothstep(.012,.075,a.y-a.x),j=smoothstep(.0,.07,d.y-d.x);
  h=.62+.13*b+.05*g;h*=mix(.12,1.,k)*mix(.78,1.,j);h+=.05*smoothstep(.0,.5,a.y-a.x);c=vec3(.33,.225,.145)*(1.+.18*b+.12*g)*(.92+.16*a.z)*mix(.3,1.,k)*mix(.75,1.,j);}
 else if(layer==5){float b=fbm(uv,5,5,4,.6),g=fbm(uv,120,3,3,.65);vec3 e=vec3(.13,.09,.055);c=mix(e*.8,vec3(.070,.098,.026),smoothstep(-.4,.3,b+.4*g));h=.3+.2*b+.1*g;
  for(int i=0;i<4;i++){int n=70+i*23;vec2 p=uv*float(n);ivec2 q=ivec2(floor(p));float t=6.283*h1(q,81+i);vec2 f=fract(p)-.5;float l=abs(dot(f,vec2(-sin(t),cos(t))));
   if(l<.09&&abs(dot(f,vec2(cos(t),sin(t))))<.46){float z=h1(q,91+i);c=mix(mix(vec3(.055,.10,.018),vec3(.125,.165,.036),z),vec3(.30,.24,.12),step(.84,z));h+=.12;}}}
 else if(layer==6){float b=fbm(uv,4,6,4,.6),g=fbm(uv,190,3,3,.65);h=.45+.22*b+.1*g;for(int i=0;i<3;i++){vec4 a=cells(uv,7+i*13,101+i,1.);float r=.28+.1*a.z;if(a.w<.45){float q=a.x/r;h+=.3/float(1+i)*(q<1.?-(1.-q*q)*.8+.25*q*q:.25*exp(-(q-1.)*6.));}}
  c=vec3(.135,.128,.12)*(1.+.2*b+.25*g);vec4 v=stones(uv,vec4(c,h),70,111,.03,.36);c=mix(c,vec3(.15,.143,.133),step(h+.001,v.a));h=v.a;}
 else{float b=fbm(uv,3,5,4,.5),g=fbm(uv,230,2,3,.7);h=.5+.25*b+.12*g;c=vec3(.86,.88,.91)*(1.+.03*b+.03*g);}
 gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),clamp(h,0.,1.));}`
const slopes=`precision highp float;precision highp sampler2DArray;varying vec2 vUv;uniform int layer;uniform sampler2DArray map;uniform float rise;
float H(vec2 o){return textureLod(map,vec3(vUv+o/${SIZE}.,float(layer)),0.).a;}
void main(){float x=H(vec2(1,0))-H(vec2(-1,0)),y=H(vec2(0,1))-H(vec2(0,-1)),h=H(vec2(0)),s=0.;
 for(int i=0;i<12;i++){float a=float(i)*2.4,r=2.+float(i)*2.2;s+=max(0.,textureLod(map,vec3(vUv+r*vec2(cos(a),sin(a))/${SIZE}.,float(layer)),1.).a-h);}
 vec2 g=clamp(vec2(x,y)*rise*.5,-1.5,1.5);gl_FragColor=vec4(g/3.+.5,clamp(1.-s/12.*3.2,.15,1.),h);}`
export function paintGround(renderer){
 const make=()=>{const t=new T.WebGLArrayRenderTarget(SIZE,SIZE,layers.length,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
  t.texture.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());return t}
 const colour=make(),slope=make(),scene=new T.Scene,cam=new T.Camera
 const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;scene.add(quad)
 const mat=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:full,fragmentShader,uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false})
 const a=mat(paint,{layer:{value:0}}),b=mat(slopes,{layer:{value:0},map:{value:colour.texture},rise:{value:1}})
 return {colour:colour.texture,slope:slope.texture,
  // One layer of one pass, so that the caller can breathe in between.
  draw(i){const first=i<layers.length,k=i%layers.length,m=first?a:b;m.uniforms.layer.value=k;b.uniforms.rise.value=relief[k]*SIZE/tile[k];quad.material=m
   renderer.setRenderTarget(first?colour:slope,k);renderer.render(scene,cam);renderer.setRenderTarget(null)},
  passes:layers.length*2,dispose(){colour.dispose();slope.dispose();a.dispose();b.dispose();quad.geometry.dispose()}}
}

// Wheel tracks: how deep the ground is pressed, kept as a picture of the yard.
export const RUT={x0:-11.6,y0:-6.6,w:26.4,h:13.2}
export function tracks(renderer){
 const target=new T.WebGLRenderTarget(6144,3072,{format:T.RGFormat,depthBuffer:false,type:T.HalfFloatType,generateMipmaps:false,minFilter:T.LinearFilter})
 const cam=new T.OrthographicCamera(RUT.x0,RUT.x0+RUT.w,RUT.y0+RUT.h,RUT.y0,-1,1),scene=new T.Scene
 const MAX=512,geo=new T.InstancedBufferGeometry
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));geo.setIndex([0,1,2,0,2,3])
 const place=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4),press=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4)
 geo.setAttribute('place',place);geo.setAttribute('press',press);geo.instanceCount=0
 const mat=new T.ShaderMaterial({depthTest:false,transparent:true,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,toneMapped:false,
  vertexShader:`attribute vec4 place,press;varying vec4 vP;varying vec2 q;void main(){vP=press;q=vec2(position.x*place.w,position.y);float c=cos(place.z),s=sin(place.z);
   vec2 l=vec2(position.x*place.w,position.y*press.y*.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(place.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y),0.,1.);}`,
  // depth, half width, distance rolled, share of the wheel that slips
  fragmentShader:`varying vec4 vP;varying vec2 q;void main(){float e=smoothstep(1.,.82,abs(q.y)),d=vP.z+q.x,a=abs(q.y);
   float lug=smoothstep(.25,.45,abs(fract(d/.021+(q.y>0.?.5:0.)-a*.55)-.5)*2.);
   gl_FragColor=vec4(vP.x*e*mix(1.,.62,lug*(1.-vP.w)),e,0.,1.);}`})
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh)
 let count=0,fresh=true
 return {texture:target.texture,
  add(x,y,heading,half,depth,width,way,slip){if(count===MAX)return;place.setXYZW(count,x,y,heading,half);press.setXYZW(count++,depth,width,way%4.2,slip)},
  clear(){fresh=true;count=0},
  draw(){if(!count&&!fresh)return
   const old=renderer.autoClear,c=renderer.getClearColor(new T.Color),a=renderer.getClearAlpha()
   renderer.setRenderTarget(target);renderer.autoClear=false
   if(fresh){renderer.setClearColor(0,0);renderer.clear();fresh=false}
   geo.instanceCount=count;place.needsUpdate=press.needsUpdate=true
   if(count)renderer.render(scene,cam)
   renderer.setRenderTarget(null);renderer.setClearColor(c,a);renderer.autoClear=old;count=0},
  dispose(){target.dispose();geo.dispose();mat.dispose()}}
}
const f=x=>Number(x).toFixed(4)
// The surface rule of earth-yard.mjs, in the shader.
const zone=`
float dune(vec2 p){return dot((p-vec2(${f(dune.x)},${f(dune.y)}))/vec2(${f(dune.rx)},${f(dune.ry)}),(p-vec2(${f(dune.x)},${f(dune.y)}))/vec2(${f(dune.rx)},${f(dune.ry)}));}
int zone(vec2 p,float edge){
 if(moon>.5)return 6;
 if(p.x>${f(LANE.x0)}&&p.x<${f(LANE.x1)}&&p.y>${f(LANE.y0)}&&p.y<${f(LANE.y0+lanes.length*LANE.width)})return int(floor((p.y-(${f(LANE.y0)}))/${f(LANE.width)}));
 if(p.x>=${f(PAD.x0)}&&p.x<=${f(PAD.x1)}&&p.y>=${f(PAD.y0)}&&p.y<=${f(PAD.y1)})return 0;
 if(p.x<-2.5&&p.x>-11.&&p.y>${f(bumps.y0)}&&p.y<${f(bumps.y1)})return 0;
 if(dune(p)+edge*.22<1.08&&p.y>${f(bumps.y1)})return 2;
 return 5;}`
export function groundMaterial(paints,rut){
 const m=new T.MeshStandardMaterial({roughness:1,metalness:0})
 const u=m.userData.uniforms={paintMap:{value:paints.colour},slopeMap:{value:paints.slope},rutMap:{value:rut},wet:{value:0},moon:{value:0},snow:{value:0},rain:{value:0},time:{value:0},rover:{value:new T.Vector4(0,0,0,0)},under:{value:new T.Vector2(.3,.3)}}
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u)
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   uniform sampler2D rutMap;varying vec3 vW;varying vec3 vNw;`)
   .replace('#include <begin_vertex>',`vec3 transformed=position;vNw=normal;
   vec2 rq=(position.xy-vec2(${f(RUT.x0)},${f(RUT.y0)}))/vec2(${f(RUT.w)},${f(RUT.h)});
   if(all(greaterThan(rq,vec2(0.)))&&all(lessThan(rq,vec2(1.))))transformed.z-=texture2D(rutMap,rq).r;
   vW=transformed;`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
   precision highp sampler2DArray;uniform sampler2DArray paintMap,slopeMap;uniform sampler2D rutMap;uniform float wet,moon,snow,rain,time;uniform vec4 rover;uniform vec2 under;varying vec3 vW;varying vec3 vNw;
   ${zone}
   float hv(vec2 p){return fract(sin(dot(p,vec2(41.31,289.17)))*43758.5453);}
   float nv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hv(i),hv(i+vec2(1,0)),f.x),mix(hv(i+vec2(0,1)),hv(i+vec2(1,1)),f.x),f.y);}
   float sizeOf(int k){return k==0?${tile[0]}.:${tile.slice(1).map((t,i)=>`k==${i+1}?${f(t)}`).join(':')}:1.;}
   float gRough;vec3 gN;float gAO;
   // Two turned copies of a tile, joined where a slow noise says: no repeat shows.
   void layer(int k,vec2 p,out vec3 c,out vec2 g,out float ao,out float h){
    float s=1./sizeOf(k);vec2 a=p*s,b=vec2(-p.y,p.x)*s*.83+.37;vec2 ax=dFdx(a),ay=dFdy(a),bx=dFdx(b),by=dFdy(b);
    vec4 A=textureGrad(paintMap,vec3(a,k),ax,ay),B=textureGrad(paintMap,vec3(b,k),bx,by),C=textureGrad(slopeMap,vec3(a,k),ax,ay),D=textureGrad(slopeMap,vec3(b,k),bx,by);
    float m=smoothstep(-.12,.12,nv(p*.9+float(k)*7.)-.5+(B.a-A.a)*.35);
    if(k==0||k==2)m=0.;
    c=mix(A.rgb*A.rgb,B.rgb*B.rgb,m);vec2 ga=(C.rg-.5)*3.,gb=(D.rg-.5)*3.;gb=vec2(gb.y,-gb.x);g=mix(ga,gb,m);ao=mix(C.b,D.b,m);h=mix(A.a,B.a,m);}
   float drop(vec2 p,float t){vec2 i=floor(p),q=fract(p)-.5;float o=hv(i),a=fract(t+o);vec2 c=(vec2(hv(i+3.1+floor(t+o)),hv(i+9.7+floor(t+o)))-.5)*.5;float d=length(q-c);return sin(40.*(d-a*.42))*exp(-60.*pow(d-a*.42,2.))*(1.-a);}`)
  .replace('#include <map_fragment>',`
   vec2 P=vW.xy;float edge=nv(P*5.)-.5+.6*(nv(P*17.)-.5);int k=zone(P,edge);
   vec3 c;vec2 g;float ao,h;layer(k,P,c,g,ao,h);
   float big=nv(P*.35)*.6+nv(P*1.3)*.4;c*=.86+.28*big;
   vec2 rq=(P-vec2(${f(RUT.x0)},${f(RUT.y0)}))/vec2(${f(RUT.w)},${f(RUT.h)});vec2 px=1./vec2(6144.,3072.);
   vec4 rt=texture2D(rutMap,rq);float inside=step(0.,rq.x)*step(rq.x,1.)*step(0.,rq.y)*step(rq.y,1.);rt*=inside;
   vec2 rg=inside*vec2(texture2D(rutMap,rq+vec2(px.x,0.)).r-texture2D(rutMap,rq-vec2(px.x,0.)).r,texture2D(rutMap,rq+vec2(0.,px.y)).r-texture2D(rutMap,rq-vec2(0.,px.y)).r)/(2.*vec2(${f(RUT.w/6144)},${f(RUT.h/3072)}));
   float dry=1.;gRough=k==0?.82:k==4?.8:.95;
   bool soft=k==2||k==3||k==4||k==6;
   // A pressed track: finer, a little darker and with the lugs printed in it.
   if(soft){float t=rt.g;g*=1.-.8*t;ao=mix(ao,1.,.7*t);c*=1.-t*(k==6?.3:.2);c*=1.-min(.35,rt.r*14.);}
   else if(k==5){c*=1.-.25*rt.g;}
   // Snow over everything, pressed to grey ice in the tracks.
   if(snow>0.){vec3 sc;vec2 sg;float sa,sh;layer(7,P,sc,sg,sa,sh);float t=rt.g;c=mix(c,mix(sc,sc*vec3(.80,.84,.90),t),1.);g=sg*(1.-.6*t);ao=sa;gRough=mix(.75,.5,t);
    float sp=hv(floor(P*900.));c+=step(.9985,sp)*.8*(1.-t);}
   else{
    float w=wet;float porous=k==0?.45:k==1?.4:.6;c*=1.-porous*w;gRough=mix(gRough,k==5?.75:.42,w);
    if(k==4)g*=1.-.55*w;
    // Water stands in the hollows of what drains badly.
    float low=nv(P*.8+3.)*.6+nv(P*2.3)*.25+(1.-h)*.13;
    float pool=(k==0||k==3||k==4||k==1?1.:0.)*smoothstep(.0,.05,low+(w-.72)*.9+rt.r*8.-(k==0?.68:.60))*smoothstep(.45,.6,w)*step(abs(vNw.x)+abs(vNw.y),.02);
    if(pool>0.){vec2 r=vec2(0.);if(rain>0.){float e=.01;vec2 q=P*14.;for(int i=0;i<2;i++){float d=drop(q,time*1.7+float(i)*.5);r+=vec2(drop(q+vec2(e,0.),time*1.7+float(i)*.5)-d,drop(q+vec2(0.,e),time*1.7+float(i)*.5)-d)/e*.004;q=q*1.31+7.7;}}
     g=mix(g,r*rain,pool);gRough=mix(gRough,.03,pool);c*=1.-.45*pool;ao=mix(ao,1.,pool);}
   }
   gN=normalize(normalize(vNw)-vec3(g-rg,0.));
   // Sky hidden by the rover close above.
   vec2 rd=P-rover.xy;float cs=cos(rover.z),sn=sin(rover.z);rd=vec2(cs*rd.x+sn*rd.y,-sn*rd.x+cs*rd.y);vec2 rb=max(abs(rd)-under*.38,0.);
   gAO=ao*(1.-.78*exp(-dot(rb,rb)/(.0035+under.x*.02))*rover.w);
   diffuseColor.rgb=c;`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=gRough;')
  .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
  .replace('#include <aomap_fragment>',`reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*(gRough<.1?1.:.6);reflectedLight.directDiffuse*=mix(1.,gAO,.35);`)
 }
 return m
}
