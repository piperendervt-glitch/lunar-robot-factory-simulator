// Sky of the test yard. Air is scattered along each ray, clouds are a layer
// of water droplets marched through once and moved on in small strips.
import * as T from 'three'
const W=1024,H=512
const scatter=`
const float Re=6.371e6,Ra=6.451e6;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6);
vec2 ball(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c;if(q<0.)return vec2(1e9,-1e9);q=sqrt(q);return vec2(-b-q,-b+q);}
vec3 through(vec3 o,vec3 d){float l=ball(o,d,Ra).y/6.,r=0.,m=0.;for(int i=0;i<6;i++){float h=length(o+d*(float(i)+.5)*l)-Re;r+=exp(-max(h,0.)/8e3);m+=exp(-max(h,0.)/1.2e3);}return exp(-(bR*r+haze*1.1*m+vec3(.65e-6,1.88e-6,.085e-6)*r)*l);}
vec3 air(vec3 d,float far,out vec3 pass){vec3 o=vec3(0.,0.,Re+30.);float e=min(ball(o,d,Ra).y,far),l=e/20.,r=0.,m=0.,mu=dot(d,sun);vec3 R=vec3(0.),M=vec3(0.);
 for(int i=0;i<20;i++){float a=float(i)/20.,b=float(i+1)/20.;a*=a;b*=b;float s=(b-a)*e;vec3 p=o+d*(a+b)*.5*e;float h=max(0.,length(p)-Re),x=exp(-h/8e3)*s,y=exp(-h/1.2e3)*s;r+=x;m+=y;
  vec3 t=exp(-(bR*r+haze*1.1*m))*through(p,sun);R+=x*t;M+=y*t;}
 float g=.76,pr=.0596831*(1.+mu*mu),pm=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));pass=exp(-(bR*r+haze*1.1*m));
 // Light scattered more than once fills the sky in evenly.
 return 20.*(R*bR*(pr+.070)+M*haze*(pm+.055));}`
let volume
function billow(){
 if(volume)return volume
 // Cells of several sizes: rounded heads of cloud, in both channels.
 const N=48,out=new Uint8Array(N**3*2),seeds=[4,8,16].map((n,k)=>{let s=77+k*31;const r=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);return {n,p:Float32Array.from({length:n**3*3},r)}})
 for(let z=0,i=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++,i+=2){
  const v=seeds.map(({n,p})=>{const s=n/N,fx=x*s,fy=y*s,fz=z*s,ix=fx|0,iy=fy|0,iz=fz|0;let m=9
   for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const j=(((iz+c+n)%n)*n*n+((iy+b+n)%n)*n+(ix+a+n)%n)*3,dx=ix+a+p[j]-fx,dy=iy+b+p[j+1]-fy,dz=iz+c+p[j+2]-fz;m=Math.min(m,dx*dx+dy*dy+dz*dz)}
   return 1-Math.min(1,Math.sqrt(m))})
  out[i]=255*(v[0]*.625+v[1]*.25+v[2]*.125);out[i+1]=255*(v[1]*.6+v[2]*.4)
 }
 const t=new T.Data3DTexture(out,N,N,N);t.format=T.RGFormat;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true
 return volume=t
}
const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
// Upper half of the sky: x is the bearing, y the height with more lines low down.
const ray=`vec3 rayOf(vec2 u){float a=u.x*6.2831853,e=u.y*u.y*1.5707963;return vec3(cos(a)*cos(e),sin(a)*cos(e),sin(e));}`
const frag=`precision highp float;precision highp sampler3D;varying vec2 vUv;uniform vec3 sun;uniform float haze,cover,time,storm;uniform sampler3D billow;${scatter}${ray}
float field(vec3 p,float f){vec3 q=p*vec3(1.,1.,1.25)/7800.+vec3(time*.0006,0.,0.);float wide=texture(billow,q*.31+.2).r,a=texture(billow,q*1.0).r;
 float base=mix(a,wide,.42);float need=mix(.63,.18,pow(cover,.8));float d=smoothstep(need,need+.2,base);
 float shape=smoothstep(0.,.12,f)*mix(1.,smoothstep(1.,.35,f),.9-.5*cover);d*=shape;if(d<=0.)return 0.;
 float e=texture(billow,q*5.3).g*.6+texture(billow,q*13.7).g*.4;return max(0.,d-(1.-e)*mix(.55,.25,cover));}
void main(){vec3 d=rayOf(vUv),pass;vec3 c=air(d,1e9,pass);float low=mix(1300.,700.,cover),high=mix(3000.,2300.,cover);
 vec3 o=vec3(0.,0.,Re),lit=through(vec3(0.,0.,Re+2000.),sun)*20.,blue=air(vec3(0.,0.,1.),1e9,pass)*1.0;vec3 t2;
 float a=ball(o,d,Re+low).y,b=ball(o,d,Re+high).y;float T0=1.;vec3 S=vec3(0.);
 if(d.z>.004){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));const int n=56;float ds=min((b-a),14000.)/float(n);float mu=dot(d,sun);
  float ph=mix(.0796*(1.-.64)/pow(1.64-1.6*mu,1.5),.0796*(1.-.09)/pow(1.09+.6*mu,1.5),.45);
  for(int i=0;i<n;i++){vec3 p=d*(a+(float(i)+j)*ds);float f=(length(p+o)-Re-low)/(high-low);float k=field(p,f);if(k>0.){
    float depth=0.,l=45.;vec3 q=p;for(int s=0;s<5;s++){q+=sun*l;float g=(length(q+o)-Re-low)/(high-low);if(g<1.&&g>0.)depth+=field(q,g)*l;l*=1.9;}
    float sg=k*mix(.030,.012,cover),light=exp(-depth*.030)+.35*exp(-depth*.008)+.10*exp(-depth*.002),powder=1.-.6*exp(-k*9.);
    vec3 e=lit*light*powder*(ph*2.6+.045)*mix(1.,.55,cover)+(mix(vec3(dot(blue,vec3(.33))),blue,.45)*.95+lit*.020)*mix(.35,1.,f)*mix(1.,.8,storm);
    float dt=exp(-sg*ds);S+=T0*(1.-dt)*e;T0*=dt;if(T0<.01)break;}}
  // Far clouds sink into the haze.
  float away=exp(-a/mix(42000.,16000.,cover));S*=away;T0=mix(1.,T0,away);
  float grey=dot(lit,vec3(.33));vec3 deck=mix(vec3(.72,.76,.82),vec3(1.),.3)*(grey*.075*(1.-.45*storm))*(.75+.45*d.z);
  float veil=smoothstep(.75,1.,cover);float through1=T0;c=c*through1+S;c=mix(c,deck*(.72+.56*texture(billow,vec3(d.xy/(d.z+.12)*.17,.3)).r),veil*.80);
 }
 if(d.z<=.03){float veil=smoothstep(.75,1.,cover);float grey=dot(lit,vec3(.33));c=mix(c,vec3(.86,.89,.94)*grey*.075*(1.-.45*storm)*.85,veil*.80);T0=1.;}
 gl_FragColor=vec4(max(c,0.),T0*(1.-smoothstep(.75,1.,cover)));}`
export function skyDome(renderer){
 const target=()=>new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,depthBuffer:false,wrapS:T.RepeatWrapping,minFilter:T.LinearFilter})
 let now=target(),next=target(),making=target(),strip=0,clock=0,share=1
 const uniforms={sun:{value:new T.Vector3(0,0,1)},haze:{value:6e-6},cover:{value:.2},storm:{value:0},time:{value:0},billow:{value:billow()}}
 const scene=new T.Scene,cam=new T.Camera,mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false,toneMapped:false})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;scene.add(quad)
 const show={a:{value:now.texture},b:{value:next.texture},mixing:{value:0},sun:uniforms.sun,moon:{value:0},disc:{value:new T.Color(1,1,1)},gain:{value:1},ground:{value:new T.Color(.1,.12,.06)}}
 const dome=new T.Mesh(new T.SphereGeometry(1,64,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,uniforms:show,
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position*10.,1.);gl_Position=p.xyww;}',
  fragmentShader:`varying vec3 d;uniform sampler2D a,b;uniform float mixing,moon,gain;uniform vec3 sun,disc,ground;
   float h(vec3 p){return fract(sin(dot(p,vec3(41.3,289.1,97.7)))*43758.5);}
   void main(){vec3 q=normalize(d);float e=max(q.z,0.);vec2 u=vec2(atan(q.y,q.x)/6.2831853,sqrt(asin(min(e,1.))/1.5707963));u.y=max(u.y,.004);
    vec4 c=mix(textureLod(a,u,0.),textureLod(b,u,0.),mixing);float s=dot(q,sun),r=smoothstep(.999980,.999991,s);
    vec3 l=c.rgb*gain+disc*(r*600.+5.*pow(max(s,0.),1800.)+.5*pow(max(s,0.),220.))*c.a*step(-.01,sun.z);
    if(moon>.5){vec3 g=floor(q*230.);float st=h(g);l=vec3(step(.9985,st)*.35*h(g+3.))+vec3(1500.)*r;}
    else if(q.z<0.)l=mix(l,ground,smoothstep(0.,-.03,q.z));
    gl_FragColor=vec4(l,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}))
 dome.frustumCulled=false;dome.renderOrder=-10
 const strips=64
 function render(to,from,n){
  renderer.setRenderTarget(to);const auto=renderer.autoClear;renderer.autoClear=false
  to.scissorTest=true;to.scissor.set(0,from*H/strips,W,n*H/strips);renderer.setRenderTarget(to);renderer.render(scene,cam)
  to.scissorTest=false;renderer.setRenderTarget(null);renderer.autoClear=auto
 }
 return {dome,uniforms,show,now:()=>now,
  // A new sky at once, in four parts for the loading screen.
  parts:4,
  begin(i){const n=strips/4;uniforms.time.value=clock;render(now,i*n,n);if(i===3){strip=0;share=1;show.a.value=show.b.value=now.texture;show.mixing.value=0;clock+=4;uniforms.time.value=clock}},
  // One more strip of the sky a little later, faded in once complete.
  drift(dt){
   const period=5;share=Math.min(1,share+dt/period);show.mixing.value=show.b.value===show.a.value?0:share
   if(strip<strips){render(making,strip,1);strip++}
   else if(share>=1){if(show.b.value!==show.a.value){const t=now;now=next;next=t}
    const t=next;next=making;making=t;show.a.value=now.texture;show.b.value=next.texture;share=0;show.mixing.value=0;strip=0;clock+=period;uniforms.time.value=clock}},
  dispose(){for(const t of [now,next,making])t.dispose();mat.dispose();quad.geometry.dispose();dome.geometry.dispose();dome.material.dispose()}}
}
// Colour of direct sunlight at the ground, the same air as the shader's.
export function sunlight(up,haze=6e-6){
 if(up<=-.01)return [0,0,0]
 const m=1/(Math.max(up,0)+.50572*(Math.asin(Math.max(0,Math.min(1,up)))*180/Math.PI+6.07995)**-1.6364)
 return [5.8e-6,13.5e-6,33.1e-6].map((b,i)=>Math.exp(-(b*8000+haze*1.1*1200+[.65e-6,1.88e-6,.085e-6][i]*8000)*m))
}
