// Draws a baked room of the projected base. Everything that stands still
// carries the light traced by tools/rooms: lux in a map for large faces, at
// the corners for small ones, and the direction most of it comes from.
// Reflections come from one picture of the room, moved to its walls.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {scanSet} from './scan-assets.mjs'
import {stockLayout,stockMeans} from './scan-finish.mjs'
import {substrates} from './scan-assets.mjs'
import {helmetView} from './helmet.mjs'
import {ownSuit} from './trial-suit.mjs'
import {drawPicture} from './room-pictures.mjs'
import {kinds,decode} from './room-pack.mjs'
import {sleeves,sleeve} from './trial-doors.mjs'
import {control} from './future-control.mjs'
import {futureGround} from './future-plan.mjs'

const LUX=SENSOR/136000
const files=typeof __ROOMS__==='undefined'?{}:__ROOMS__
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export async function readRoom(z){
 const b=await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const n=new DataView(b).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),at=4+n
 for(const [k,v] of Object.entries(head))if(Array.isArray(v)&&v.length===2&&(kinds[k]||/^floor\d$/.test(k)))head[k]=kinds[k]?decode(k,new Uint8Array(b,at+v[0],v[1]*kinds[k][0].BYTES_PER_ELEMENT)):new Int16Array(b,at+v[0],v[1])
 return head
}
// Where a boot may go. Storeys are separate maps, a flight of stairs joins them.
export function roomGround(room){
 const {x0,y0,nx,ny,cell,levels}=room.walk,maps=levels.map((_,i)=>room['floor'+i]),ramps=[room.ramp].flat().filter(Boolean)
 const rise=(r,x,y,m=0)=>x<r.x0-m||x>r.x1+m||y<r.y0||y>r.y1?NaN:r.z0+(r.z1-r.z0)*(y-r.y0)/(r.y1-r.y0)
 const read=(m,x,y)=>{const i=Math.floor((x-x0)/cell),j=Math.floor((y-y0)/cell);return i<0||j<0||i>=nx||j>=ny?-32768:m[j*nx+i]}
 const storey=z=>{let b=0;for(let i=1;i<levels.length;i++)if(Math.abs(levels[i]-z)<Math.abs(levels[b]-z))b=i;return b}
 const onRamp=(x,y,z)=>ramps.find(r=>Math.abs(rise(r,x,y)-z)<.45&&rise(r,x,y)>r.z0+.12)
 return {
  support(x,y,z){
   for(const r of ramps){const h=rise(r,x,y);if(Math.abs(h-z)<.45)return h}
   const v=read(maps[storey(z)],x,y)
   return v===-32768?null:v===-32767?z:v/1000
  },
  solid(x,y,z,r){
   const s=onRamp(x,y,z)
   if(s)return x-r*.6<s.x0||x+r*.6>s.x1
   const m=maps[storey(z)],n=Math.ceil(r/cell)
   for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
    const cx=(Math.floor((x-x0)/cell)+i+.5)*cell+x0,cy=(Math.floor((y-y0)/cell)+j+.5)*cell+y0
    const dx=Math.max(0,Math.abs(cx-x)-cell/2+.01),dy=Math.max(0,Math.abs(cy-y)-cell/2+.01)
    if(dx*dx+dy*dy>=r*r)continue
    const v=read(m,cx,cy)
    if(v<=-32767&&!ramps.some(q=>Math.abs(rise(q,cx,cy,.05)-z)<.5))return true
   }
   return false
  }}
}
const vertex=`
 attribute float finish;attribute vec2 atlas;attribute vec4 glim;attribute vec3 aimed;
 uniform vec3 lo,place;uniform float size;
 varying vec3 vP,vN,vA;varying vec2 vUV;varying vec4 vG;flat varying float vF;
 void main(){
  vP=lo+position*size;vN=normal;vUV=atlas;vG=glim;vA=aimed;vF=finish;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
 }`
const fragment=`
 precision highp sampler2DArray;
 uniform sampler2D table,lightMap,aimMap;
 uniform samplerCube mirror;
 uniform sampler2DArray stockMaps;
 uniform bool stockReady,plain;
 uniform float stockMean[STOCKS];
 uniform vec4 stockSpec[STOCKS];
 uniform float top,mirrorLux;
 uniform vec3 mirrorAt,mirrorLo,mirrorHi,grit,place;
 uniform vec4 body[4];
#ifdef DAY
 #include <packing>
 uniform sampler2D sunNear,sunFar;
 uniform mat4 sunNearAt,sunFarAt;
 uniform vec3 sunDir,sunLux,sunFill;
 uniform vec4 sunEdge;
 // Depth maps of the excursion. The wide one shears its rows in pairs.
 float sunTap(sampler2D map,ivec2 c,ivec2 size,bool paired,float z){
  if(paired){int y=2*c.y+(c.x&1);c=ivec2((c.x+y-size.y/2)/2,y);}
  return step(z,unpackRGBAToDepth(texelFetch(map,clamp(c,ivec2(0),size-1),0)));
 }
 float sunTaps(sampler2D map,vec3 q,bool paired,float slack){
  ivec2 size=textureSize(map,0);
  vec2 p=q.xy*vec2(size)*(paired?vec2(2.,.5):vec2(1.))-.5,f=fract(p);
  ivec2 c=ivec2(floor(p));float z=q.z-slack;
  return mix(mix(sunTap(map,c,size,paired,z),sunTap(map,c+ivec2(1,0),size,paired,z),f.x),
   mix(sunTap(map,c+ivec2(0,1),size,paired,z),sunTap(map,c+ivec2(1,1),size,paired,z),f.x),f.y);
 }
 float sunOpen(vec3 p){
  vec3 a=(sunNearAt*vec4(p,1.)).xyz,b=(sunFarAt*vec4(p,1.)).xyz;
  vec2 e=abs(a.xy-.5);
  if(max(e.x,e.y)<.49)return sunTaps(sunNear,a,false,sunEdge.x);
  return sunTaps(sunFar,b,sunEdge.z>0.,sunEdge.y);
 }
#endif
 varying vec3 vP,vN,vA;varying vec2 vUV;varying vec4 vG;flat varying float vF;
 float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
 float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 // A groove of half width w at every multiple of p, with its own filter.
 float groove(float x,float p,float w,float px){float d=abs(fract(x/p+.5)-.5)*p;return (1.-smoothstep(w-.5*px,w+max(px,.0004),d))*min(1.,2.*w/max(px,2.*w));}
 float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 void main(){
  int id=int(vF+.5);
  vec4 A=texelFetch(table,ivec2(0,id),0),B=texelFetch(table,ivec2(1,id),0),C=texelFetch(table,ivec2(2,id),0);
  // A lamp in view is white long before its full 10 000 cd/m². Held to
  // what still prints white, its edge stays smooth.
  if(C.r>1.9*C.g){
   // Hot metal under a skin that cools in flakes.
   vec2 h=vP.xy*vec2(9.,5.)+float(id);
   float s=noise2(h)*.55+noise2(h*3.7)*.3+noise2(h*11.)*.15;
   C.rgb*=mix(vec3(.34,.22,.15),vec3(1.1),smoothstep(.27,.60,s));
  }
  if(C.r+C.g+C.b>0.){gl_FragColor=vec4(C.rgb*(plain?1.:min(1.,LAMPCAP/C.g))*${LUX.toFixed(8)},1.);return;}
  vec3 n0=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-place-vP),albedo=A.rgb;
  float rough=A.a,metal=B.x,grain=B.z,pitch=B.w,relief=C.a;
  // Plane coordinates in metres on the nearest axial plane.
  vec3 q=abs(n0);
  vec3 tu,tv;vec2 m;
  if(q.z>=max(q.x,q.y)){tu=vec3(1,0,0);tv=vec3(0,1,0);m=vP.xy;}
  else if(q.x>=q.y){tu=vec3(0,1,0);tv=vec3(0,0,1);m=vP.yz;}
  else{tu=vec3(1,0,0);tv=vec3(0,0,1);m=vP.xz;}
  vec2 mx=dFdx(m),my=dFdy(m);
  float px=max(length(mx),length(my));
  vec2 slope=vec2(0.);
  float sheen=0.;
  if(grain==1.){
   vec2 g=vec2(groove(m.x,pitch,.0016,px),groove(m.y,pitch,.0016,px));
   float gap=max(g.x,g.y);
   vec2 c=floor(m/pitch+.5);
   albedo*=(1.-.72*gap)*(.93+.14*h2(c+3.));
   rough=mix(rough+.10*(h2(c)-.5),.9,gap);
   slope+=(vec2(h2(c+7.),h2(c+11.))-.5)*.006;
  }else if(grain==2.){
   // Long direction along the larger extent is unknown. Strips on a floor
   // or a top run along y, on an edge along the horizontal.
   vec2 b=q.z>=max(q.x,q.y)?m.yx:m;
   float s=floor(b.y/pitch),e=b.x+1.7*h1(s);
   float node=groove(e,.34,.0011,px),joint=groove(b.y,pitch,.0003,px);
   float t=h1(s+17.*floor(e/1.36));
   float fibre=noise2(vec2(b.x*5.+s*7.,b.y*900.))*(1.-smoothstep(.0006,.003,px));
   albedo*=(.80+.36*t)*(1.-.30*node)*(1.-.45*joint)*(.93+.14*fibre);
   rough+=.07*(fibre-.5)+.12*joint;
  }else if(grain==3.){
   float w=6.2832*m.y/pitch,f=1.-smoothstep(.06,.26,px/pitch);
   slope.y+=.35*cos(w)*f;albedo*=1.-.22*f*(.5-.5*sin(w));
  }else if(grain==4.){
   vec2 w=6.2832*m/pitch;slope+=.16*vec2(cos(w.x),cos(w.y));
  }else if(grain==5.){
   float f=(1.-smoothstep(.2,.7,px/pitch))*smoothstep(.15,.5,abs(dot(n0,V)));
   vec2 w=6.2832*m/pitch;
   slope+=.42*f*vec2(cos(w.x)*sin(w.y*.5),sin(w.x*.5)*cos(w.y));
   albedo*=1.-.16*f*(.5+.5*sin(w.x)*sin(w.y));
   sheen=1.;
   // Slack in the cloth.
   vec2 c=m*13.+float(id);
   slope+=.10*vec2(noise2(c)-noise2(c+vec2(.35,0.)),noise2(c)-noise2(c+vec2(0.,.35)))/.35;
  }else if(grain==6.&&q.z<.75){
   float g=groove(vP.z,pitch,.0021,px),c=floor(vP.z/pitch+.5);
   albedo*=(1.-.30*g*relief)*(.965+.07*h1(c));
   float d=(fract(vP.z/pitch+.5)-.5)*pitch;
   slope.y+=relief*.35*sign(d)*(1.-smoothstep(.0,.011,abs(d)))*(1.-smoothstep(.004,.02,px));
  }
  if(grain==7.){
   // Rib, side veins that run out and up from it, crinkle between them.
   float u=abs(vUV.x*2.-1.),w=max(fwidth(vUV.x)*2.,fwidth(vUV.y)*3.),fine=1.-smoothstep(.12,.6,w);
   float b=abs(fract(vUV.y*7.-u*1.1)-.5),vein=max((1.-smoothstep(.03,.10+w,u)),(1.-smoothstep(.05,.13,b))*.6*(1.-.6*u))*fine;
   // The rim of a salad leaf is frilled finer than its sheet is folded.
   if(pitch>0.&&u>1.-pitch*(.10+.11*sin(vUV.y*44.+3.*sin(vUV.y*9.))+.12*noise2(vec2(vUV.y*23.,float(id)+floor(vUV.x*2.)*5.)))*smoothstep(.12,.5,vUV.y))discard;
   albedo*=mix(.90+.20*noise2(m*60.+float(id)),1.,1.-fine);
   albedo=mix(albedo,albedo*vec3(1.5,1.3,1.35)+.012,vein);
   albedo*=.88+.24*vUV.y;
   slope+=.22*fine*(vec2(noise2(m*70.),noise2(m*70.+9.))-.5);
  }
  int scan=int(B.y+.5);
  if(stockReady&&scan>0){
   vec4 spec=stockSpec[scan];
   vec2 st=m*spec.yz,dx=mx*spec.yz,dy=my*spec.yz;
   vec3 a=textureGrad(stockMaps,vec3(st,spec.x),dx,dy).rgb,b=textureGrad(stockMaps,vec3(st,spec.x+1.),dx,dy).rgb;
   // A second phase of the same sample hides the repeat.
   float w=noise2(m*1.7+float(id));
   vec2 off=vec2(.421,.627);
   a=mix(a,textureGrad(stockMaps,vec3(st+off,spec.x),dx,dy).rgb,w);
   b=mix(b,textureGrad(stockMaps,vec3(st+off,spec.x+1.),dx,dy).rgb,w);
   slope+=(2.*a.xy-1.)*(1.-smoothstep(.004,.036,px))*(scan==10?.55:.34)*relief;
   rough=clamp(rough+(id==FLOOR?.22:.6)*(a.z-stockMean[scan]),.08,1.);
   albedo*=mix(1.,clamp(b.r*spec.w,.6,1.4),.75*min(1.,relief+.3));
  }
  // Slow unevenness of paint and handling, so that no face is one flat tone.
  float uneven=noise2(m*1.3+float(id)*3.1)*.6+noise2(m*5.1)*.4;
  albedo*=.955+.09*uneven;
  rough=clamp(rough+.07*(uneven-.5),.07,1.);
  // Regolith carried in through the hatch lies on the floor near it.
  if(n0.z>.8&&vP.z<.12&&grit.z>0.){
   float d=length((vP.xy-grit.xy)*vec2(1.,.62));
   float k=grit.z*exp(-d*.62)*smoothstep(.22,.8,noise2(m*3.7)*.6+noise2(m*17.)*.4);
   albedo=mix(albedo,vec3(.115,.111,.105),k);rough=mix(rough,.93,k);
  }
  vec3 n=normalize(n0+slope.x*tu+slope.y*tv);
  if(dot(n,V)<.02)n=normalize(n+V*(.02-dot(n,V)));
  vec3 E,aim;
  if(vG.a>.5){E=vG.rgb;aim=vA*2.-1.;}
  else{E=texture2D(lightMap,vUV).rgb;aim=texture2D(aimMap,vUV).rgb*2.-1.;}
  // Between the samples of an edge a value can fall just below zero.
  E=pow(max(E,vec3(0.)),vec3(2.6))*top;
  float k=min(1.,length(aim));vec3 L=aim/max(k,.001);
  // The wearer stands in the way of some of the light.
  float open=1.;
  for(int i=0;i<4;i++)if(body[i].w>0.){
   vec3 d=body[i].xyz-vP;float r2=dot(d,d),R=body[i].w;
   open*=1.-clamp(dot(n0,d)/sqrt(r2),0.,1.)*min(1.,R*R/r2)*.85;
   float t=dot(d,L);if(t>0.)open*=1.-.55*k*(1.-smoothstep(R*.6,R*1.5+.12*t,sqrt(max(0.,r2-t*t))))*exp(-.5*t);
  }
  E*=open;
  vec3 e=E*(grain==7.?1.:mix(1.,clamp(dot(n,L)/max(.12,dot(n0,L)),0.,2.2),k));
  vec3 f0=mix(vec3(.04),albedo,metal),diffuse=albedo*(1.-metal);
  float nv=clamp(dot(n,V),.001,1.);
  // Split sum after Karis.
  vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),r4=rough*c0+c1;
  float a4=min(r4.x*r4.x,exp2(-9.28*nv))*r4.x+r4.y;
  vec2 ab=vec2(-1.04,1.04)*a4+r4.zw;
  vec3 F=(f0*ab.x+ab.y)*(1.-.75*sheen);
  vec3 light=diffuse*e/3.14159265;
  if(plain)light+=f0*metal*E/3.14159265;
  else{
   vec3 R=reflect(-V,n),t1=(mirrorHi-vP)/R,t2=(mirrorLo-vP)/R,t=max(t1,t2);
   float far=min(t.x,min(t.y,t.z));
   vec3 to=vP+R*max(far,0.)-mirrorAt;
   float lod=log2(1.+rough*rough*140.)+float(FINER);
   vec3 image=textureLod(mirror,to,lod).rgb;
   float here=luma(E),so=clamp(here/(.35*mirrorLux),0.,1.);
   light+=F*image*mix(so,1.,.12)/${LUX.toFixed(8)};
   // Broad highlight of the main direction, for surfaces too rough to
   // show the lamps themselves.
   float w=smoothstep(.16,.42,rough)*k;
   vec3 H=normalize(L+V);
   float al=max(.09,rough*rough),nh=max(0.,dot(n,H)),nl=max(0.,dot(n,L)),dd=nh*nh*(al*al-1.)+1.;
   float D=al*al/(3.14159265*dd*dd),vis=.25/mix(nl*nv+.05,1.,al);
   light+=w*.55*F*D*vis*nl*E/max(.25,dot(n0,L));
   if(sheen>0.)light+=albedo*E*.055*pow(1.-nv,3.);
  }
#ifdef DAY
  if(sunLux.g>0.){
   vec3 day=sunLux*sunOpen(vP+place+n0*.03);
   float nl=dot(n,sunDir);
   light+=diffuse/3.14159265*(day*(grain==7.?abs(nl):max(0.,nl))+sunFill*(.75+.25*n.z));
   vec3 H=normalize(sunDir+V);
   float al=max(.06,rough*rough),nh=max(0.,dot(n,H)),dd=nh*nh*(al*al-1.)+1.;
   light+=min(vec3(4.),F*al*al/(3.14159265*dd*dd)*.25/mix(max(0.,nl)*nv+.05,1.,al))*max(0.,nl)*day;
  }
#endif
  gl_FragColor=vec4(light*${LUX.toFixed(8)},1.);
 }`
// The tower's glass. The view is far enough away to be a picture by
// direction alone. The glass passes 60 % of a dim scene and darkens where
// the ground or the Sun behind it would dazzle.
const eastward=control.yaw,sightline=[control.x,control.y,control.z+control.window]
const turned=(x,y)=>[Math.cos(eastward)*x-Math.sin(eastward)*y,Math.sin(eastward)*x+Math.cos(eastward)*y]
const facing=[[0,-1],[1,0],[-1,0]]
function glazing(panes,mirror){
 const g=new T.BufferGeometry(),p=[],n=[]
 for(const [a,b,c,d] of panes){
  const u=b.map((v,i)=>v-a[i]),v=d.map((q,i)=>q-a[i]),k=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...k)
  for(const q of [a,b,c,a,c,d]){p.push(...q);n.push(...k.map(x=>x/l))}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
 const m=new T.ShaderMaterial({side:T.DoubleSide,toneMapped:false,uniforms:{front:{value:null},right:{value:null},left:{value:null},lit:{value:false},...mirror},
  vertexShader:'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D front,right,left;uniform samplerCube mirror;uniform vec3 mirrorAt,mirrorLo,mirrorHi;uniform bool lit;varying vec3 vP,vN;
   void main(){
    vec3 d=normalize(vP-cameraPosition),n=normalize(vN),c=vec3(0.);
    if(dot(n,d)>0.)n=-n;
    float f=-d.y,s=abs(d.x);
    if(lit){
     if(f>=s)c=texture2D(front,.5+.5*vec2(-d.x,d.z)/f).rgb;
     else if(d.x>0.)c=texture2D(right,.5+.5*vec2(-d.y,d.z)/s).rgb;
     else c=texture2D(left,.5+.5*vec2(d.y,d.z)/s).rgb;
    }
    float y=dot(c,vec3(.2126,.7152,.0722));
    c*=.6/(1.+y*.10)*vec3(.95,1.,.98);
    vec3 r=reflect(d,n),a=(mirrorHi-vP)/r,b=(mirrorLo-vP)/r,t=max(a,b);
    float F=.014+.8*pow(1.-abs(dot(n,d)),5.);
    // The strips sit behind louvres when seen from the side of the glass.
    c+=F*min(vec3(${(700*LUX).toFixed(5)}),textureLod(mirror,vP+r*max(0.,min(t.x,min(t.y,t.z)))-mirrorAt,.8).rgb);
    gl_FragColor=vec4(c,1.);
   }`})
 return new T.Mesh(g,m)
}
// Where the cameras on the screens stand, and what they look at.
const ground=(x,y,h)=>[x,y,futureGround(x,y)+h]
const cameras={CAM1:()=>[ground(128,-1452,9),ground(212,-1396,7),44],CAM2:()=>[ground(655,-2215,7),ground(645,-2330,6),58],
 CAM3:()=>[ground(622,-2196,9),ground(600,-2128,4),52],CAM4:()=>[ground(452,-1990,16),ground(392,-1800,2),50]}
const wait=()=>new Promise(r=>setTimeout(r))
export async function roomModel(name,renderer){
 const image=async k=>{
  const t=new T.Texture(await createImageBitmap(new Blob([bytes(files[name+'-'+k])],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'}))
  t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
 }
 const [room,light,aim]=await Promise.all([readRoom(bytes(files[name])),image('light'),image('aim')])
 await wait()
 // Lamps baked at a fraction of their output, so that the numbers fit.
 const gain=room.gain||1
 room.top*=gain;for(let i=0;i<room.sh.length;i++)room.sh[i]*=gain
 const g=new T.BufferGeometry(),add=(k,a,n,unit)=>g.setAttribute(k,new T.BufferAttribute(a,n,unit))
 g.setIndex(new T.BufferAttribute(room.index,1))
 add('position',room.position,3,true);add('normal',room.normal,3,true);add('finish',room.finish,1,false)
 add('atlas',room.atlas,2,true);add('glim',room.glim,4,true);add('aimed',room.aim,3,true)
 const table=new Float32Array(12*room.finishes.length)
 room.finishes.forEach((f,i)=>table.set([...f.rgb,f.rough,f.metal,f.scan,f.grain,f.pitch,...(f.glow||[0,0,0]).map(v=>v*gain),f.relief],12*i))
 const data=new T.DataTexture(table,3,room.finishes.length,T.RGBAFormat,T.FloatType);data.needsUpdate=true
 const scans=scanSet(renderer),none=new T.DataArrayTexture(new Uint8Array(4),1,1,1);none.needsUpdate=true
 const box=room.envs[0]
 const uniforms={table:{value:data},lightMap:{value:light},aimMap:{value:aim},mirror:{value:null},stockMaps:scans.map,stockReady:scans.ready,plain:{value:true},
  stockMean:stockMeans,stockSpec:stockLayout,top:{value:room.top},mirrorLux:{value:200},mirrorAt:{value:new T.Vector3(...box.at)},mirrorLo:{value:new T.Vector3(...box.box[0])},mirrorHi:{value:new T.Vector3(...box.box[1])},
  place:{value:new T.Vector3()},grit:{value:new T.Vector3(room.door.x,room.door.y-.6,room.grit??.8)},lo:{value:new T.Vector3(...room.lo)},size:{value:room.size},body:{value:Array.from({length:4},()=>new T.Vector4())}}
 // The glasshouse stands in the base itself, where the Sun comes in.
 const glassed=name==='dome'
 if(glassed)for(const [k,value] of Object.entries({sunNear:null,sunFar:null,sunNearAt:new T.Matrix4(),sunFarAt:new T.Matrix4(),sunDir:new T.Vector3(0,0,1),sunLux:new T.Color(0),sunFill:new T.Color(0),sunEdge:new T.Vector4()}))uniforms[k]={value}
 const defines={LAMPCAP:Math.min(900*gain,16*room.key).toFixed(1),FINER:room.panes?2:glassed?1:0,STOCKS:substrates.length,FLOOR:room.finishes.findIndex(f=>f.name==='floor'),...(glassed?{DAY:1}:{})}
 const skin=side=>new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,defines,side,toneMapped:false})
 const material=[skin(T.FrontSide)]
 if(room.solid<room.indices){
  g.addGroup(0,room.solid,0);g.addGroup(room.solid,room.indices-room.solid,1)
  material.push(skin(T.DoubleSide))
 }
 const mesh=new T.Mesh(g,material.length>1?material:material[0]);mesh.frustumCulled=false;mesh.name=name
 const root=new T.Group();root.name='room';root.add(mesh)
 // Light in the middle of the air, first order.
 const {dims,step}=room.probes,sh=room.sh
 function lightAt(p,out){
  const f=[0,1,2].map(k=>Math.max(0,Math.min(dims[k]-1.001,(p[k]-room.bounds[0][k])/step[k]))),i=f.map(Math.floor),w=f.map((v,k)=>v-i[k])
  out.fill(0)
  for(let c=0;c<8;c++){
   const o=[c&1,c>>1&1,c>>2],a=o.reduce((s,b,k)=>s*(b?w[k]:1-w[k]),1);if(!a)continue
   const at=12*(i[0]+o[0]+dims[0]*(i[1]+o[1]+dims[1]*(i[2]+o[2])))
   for(let k=0;k<12;k++)out[k]+=a*sh[at+k]
  }
  return out
 }
 const s=new Float32Array(12)
 const pictures=room.pictures.filter(p=>p.w>.01).map(p=>{
  const scale=Math.min(1600,Math.max(128,p.w*(p.cd?900:1300)))/p.w,canvas=document.createElement('canvas')
  canvas.width=Math.round(p.w*scale);canvas.height=Math.round(p.h*scale)
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8
  const q=new T.Mesh(new T.PlaneGeometry(p.w,p.h),new T.MeshBasicMaterial({map:texture,toneMapped:false}))
  q.position.set(p.x,p.y,p.z);q.rotation.set(Math.PI/2-p.tilt,0,p.yaw,'ZXY')
  const n=new T.Vector3(0,0,1).applyEuler(q.rotation)
  if(p.cd)q.material.color.setScalar(p.cd*LUX)
  else{
   lightAt([p.x+.2*n.x,p.y+.2*n.y,p.z+.2*n.z],s)
   const e=[0,1,2].map(j=>Math.max(0,.886227*s[j]+1.023328*(s[3+j]*n.y+s[6+j]*n.z+s[9+j]*n.x)))
   q.material.color.setRGB(...e.map(v=>v*LUX/Math.PI*.86))
  }
  const live=drawPicture(canvas,p,0);texture.needsUpdate=true
  root.add(q)
  return {p,canvas,texture,live,next:0,mesh:q}
 })
 let shot
 function reflect(scene){
  // One look round from the middle of the room, mirrors still blank.
  shot=new T.WebGLCubeRenderTarget(room.panes?1024:glassed?512:256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const cube=new T.CubeCamera(.05,80,shot);cube.position.set(...box.at)
  uniforms.plain.value=true;uniforms.mirror.value=null
  const xr=renderer.xr.enabled;renderer.xr.enabled=false
  root.updateMatrixWorld(true)
  const holder=new T.Scene();holder.add(root)
  try{cube.update(renderer,holder)}finally{renderer.xr.enabled=xr;scene.add(root)}
  uniforms.mirror.value=shot.texture;uniforms.plain.value=false
  lightAt(box.at,s);uniforms.mirrorLux.value=Math.max(20,.886227*s[1])
 }
 return {room,root,mesh,uniforms,pictures,lightAt,reflect,scans,
  update(time){for(const q of pictures)if(q.live&&time>=q.next){q.next=time+q.live;drawPicture(q.canvas,q.p,time);q.texture.needsUpdate=true}},
  dispose(){g.dispose();for(const m of material)m.dispose();for(const t of [data,light,aim,none])t.dispose();shot?.dispose();for(const q of pictures){q.texture.dispose();q.mesh.geometry.dispose();q.mesh.material.dispose()}}}
}
// A room with a visitor in it, drawn through the camera of the excursion.
export function roomScene(model,host){
 const {renderer}=host()
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.045,120),{room}=model
 scene.background=new T.Color(0)
 Object.assign(scene.userData,{lunarGround:true,solarSight:0,room:{key:room.key,share:room.share}})
 camera.up.set(0,0,1)
 scene.add(model.root)
 const probe=new T.LightProbe(),key=new T.DirectionalLight(0xffffff,0);probe.intensity=1
 // The suit takes any beam for the Sun over soil, so the lamps come from
 // the probe alone and the beam stays dark.
 scene.add(probe,key,key.target)
 const suit=ownSuit();scene.add(suit.root)
 const grip=sleeves([[...room.grip,2]],.5,.03);scene.add(grip)
 const helmet=helmetView(scene,renderer),identity=new T.Matrix3(),down=new T.Vector3(0,0,-1),s=new Float32Array(12)
 let first=true
 const glass=room.panes?glazing(room.panes,Object.fromEntries(['mirror','mirrorAt','mirrorLo','mirrorHi'].map(k=>[k,model.uniforms[k]]))):null
 if(glass)scene.add(glass)
 let shots=[]
 // What is outside now, for the glass and the screens. Taken anew each
 // time somebody comes in, one picture per call.
 function* outlook(u){
  const {capture}=host(),old=shots
  if(!capture)return
  shots=[]
  if(glass){
   for(const [i,k] of ['front','right','left'].entries()){
    const f=facing[i],[ex,ey]=turned(f[0]*0,-7.2),[dx,dy]=turned(...f),eye=[sightline[0]+ex,sightline[1]+ey,sightline[2]]
    const out=capture(u,{eye,target:[eye[0]+dx*50,eye[1]+dy*50,eye[2]],fov:90,width:1536,height:1536,linear:true})
    shots.push(out);glass.material.uniforms[k].value=out.texture
    yield
   }
   glass.material.uniforms.lit.value=true
  }
  for(const q of model.pictures)if(cameras[q.p.name]){
   const [eye,target,fov]=cameras[q.p.name](),out=capture(u,{eye,target,fov,width:640,height:Math.round(640*q.p.h/q.p.w),linear:false})
   shots.push(out);q.mesh.material.map=out.texture;q.mesh.material.needsUpdate=true
   yield
  }
  for(const o of old)o.dispose()
 }
 function light(eye){
  model.lightAt([eye[0],eye[1],eye[2]-.35],s)
  const c=probe.sh.coefficients
  for(let j=0;j<4;j++)c[j].set(s[3*j],s[3*j+1],s[3*j+2]).multiplyScalar(LUX*(j?.92:1))
 }
 function draw(u,dt){
  const {frame}=u,w=u.walker.w,{expose,viewport,detector}=host()
  viewport(u)
  const flat=u.camera
  let eye
  if(flat){camera.fov=flat.fov||60;camera.position.set(...flat.eye);camera.lookAt(...flat.target);eye=flat.eye;suit.wear(null)}
  else{
   const worn=helmet.step(w,u,dt)
   if(worn)eye=helmet.position(w,u).toArray()
   u.frame.eye=eye
   suit.wear(worn)
   camera.fov=60
   camera.position.set(...eye);camera.rotation.set(Math.PI/2+u.alt,0,u.az,'ZXY')
  }
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  light(eye)
  const e=w.crew.eva,b=model.uniforms.body.value
  if(flat)b.forEach(v=>v.set(0,0,0,0))
  else{b[0].set(e.x,e.y,e.z+1.45,.24);b[1].set(e.x,e.y,e.z+1.0,.27);b[2].set(e.x,e.y,e.z+.55,.19);b[3].set(e.x,e.y,e.z+.16,.17)}
  model.update(frame.elapsed)
  grip.material.color.copy(sleeve(frame.elapsed,Math.min(900,12*room.key)))
  if(!flat)helmet.update(w,u,camera,dt,{sun:down,sunlight:[0,0,0],around:[s[0],s[1],s[2]].map(v=>v*.28*LUX/SENSOR)})
  scene.userData.meterEntry=dt===0||first;first=false
  camera.userData.maxFilmGain=2048
  // The cool print of the film belongs to the vacuum outside.
  const inner={...u,graphics:{...u.graphics,filmTone:false}}
  const show=(eye,viewport)=>{
   eye.userData.shutterFade=frame.fade||0
   eye.userData.maxFilmGain=camera.userData.maxFilmGain
   if(viewport&&u.graphics.tourVR)viewport.sceneScale=.86
   expose(scene,eye,down,identity,viewport?dt/2:dt,inner,viewport,detector.configure(scene,renderer.xr.isPresenting?null:u.graphics))
  }
  if(flat)show(camera)
  else if(renderer.xr.isPresenting)helmet.draw(u,camera,show)
  else{helmet.draw({...u,helmet:{...u.helmet,stereo:false}},camera,()=>{});show(camera)}
 }
 function* prepare(u){
  // Link the suit's programs for these lights before the fade lifts.
  suit.root.visible=true
  if(renderer.extensions.has('KHR_parallel_shader_compile')){
   let done=false
   const target=renderer.getRenderTarget()
   renderer.setRenderTarget(host().detector.hdr)
   renderer.compileAsync(scene,camera).then(()=>{done=true},()=>{done=true})
   renderer.setRenderTarget(target)
   while(!done)yield
  }
  suit.root.visible=false
  yield
  model.reflect(scene)
  yield
 }
 return {scene,camera,draw,prepare,outlook,room,model,ground:roomGround(room),enter(){first=true}}
}
