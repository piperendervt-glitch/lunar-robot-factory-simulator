import {domeSpec as shell} from './future-dome-spec.mjs'
import {SENSOR} from './exposure.mjs'

const {sqrt,cos,PI,min,round,floor}=Math
// Constant radiance on the transmitting area. A strip of height dh
// has area 2 pi R dh. Integrate in azimuth and height, putting more
// quadrature points beside the rim where inverse-square changes fastest.
export function spillLux(d,n=24){
 const {radius:R,height,leakLumens}=shell
 if(d<=shell.span)return 0
 let sum=0
 for(let j=0;j<n;j++){
  const v=(j+.5)/n,h=height*v*v,z=R-height+h,r=sqrt(R*R-z*z)
  for(let i=0;i<n;i++){
   const u=(i+.5)/n,t=cos(PI*u*u),face=r*(d*t-r)-z*h
   if(face<=0)break
   const l2=h*h+d*d+r*r-2*d*r*t
   sum+=4*u*v*face*h/(l2*l2)
  }
 }
 return leakLumens*sum/(PI*R*n*n)
}

// A second lux field in the unused BA channels. Use the horizontal
// receiving plane of the ring foundation, clipping at the first wall.
// The aperture lights are separate downward Lambertian panels.
export const lintel={y:-16.74,z:2.22,width:1.7,depth:.16}
export const lintelLux=(x,y,z=0)=>{
 const h=Math.max(0,lintel.z-z)
 return shell.outdoorCd*lintel.width*lintel.depth*h*h/Math.max(.001,x*x+(y-lintel.y)**2+h*h)**2
}

// The service deck receives at most the part of the lamp flux which
// missed the trays. Spread that remainder over its exposed circle.
export const deckArea=PI*13.68**2-shell.bedArea
export const deckLux=(shell.lampLumens-shell.bedLux*shell.bedArea)/deckArea
// The unresolved planting fraction is the one seen in the rear panes.
// Retain the 11% hemispherical return of the lighting budget, even
// when an oblique view includes a larger area of grey rack and deck.
export const housePalette=`
 vec3 bedColour(float green,float grey){
  float share=green/max(.000001,green+grey);
  vec3 tint=vec3(${shell.tint})*mix(vec3(.30),vec3(.052,.134,.049),share);
  return tint*(.11/dot(tint,vec3(.2126,.7152,.0722)));
 }`
// The deck is below the trays. Both projected areas vanish on the
// outward face. The existing crop projection sets the total return.
export const reflectedBeds=housePalette+`
 vec3 fromBeds(vec3 at,vec3 normal){
  vec3 d=vec3(-at.xy,.42-at.z);
  float r2=max(.01,dot(d,d));
  float projected=max(0.,dot(normal,d))*max(0.,-d.z)/r2;
  float view=projected*${shell.bedArea}.0/(${shell.bedArea}.0+3.14159265*r2);
  d.z=.025-at.z;
  float floorView=max(0.,dot(normal,d))*max(0.,-d.z)/max(.01,dot(d,d));
  float aisle=floorView*${(deckArea*deckLux/(shell.bedArea*shell.bedLux)).toFixed(7)};
  return bedColour(.64*projected,.36*projected+aisle)*view*${(SENSOR*shell.bedLux/136000).toFixed(6)};
 }`

export function spillField({domes,store},data,w,h,start){
 const x=min(...domes.map(p=>p.x))-42,y=min(...domes.map(p=>p.y))-39
 const width=118,rows=80,base=w-width
 const end=store.x-store.width/2
 const lux=Array.from({length:129},(_,i)=>spillLux(shell.span+i*.25))
 for(let j=0;j<rows;j++)for(let i=0;i<width;i++){
  if(i+x>end)continue
  let green=0,lamp=0
  for(const p of domes){
   const u=x+i-p.x,v=y+j-p.y,d=sqrt(u*u+v*v)-shell.span
   if(d<=0||d>=32)continue
   const a=floor(4*d)
   green+=lux[a]+(4*d-a)*(lux[a+1]-lux[a])
   const panel=(dx,dy,z,area)=>shell.outdoorCd*area*z*z/(dx*dx+dy*dy+z*z)**2
   lamp+=lintelLux(u,v)
    +panel(u-7.33,v+14.23,3.27,.48*.28)+panel(u+7.33,v+14.23,3.27,.48*.28)
  }
  const k=4*(base+i+w*(start+j))
  data[k+2]=min(255,round(green))
  data[k+3]=min(255,round(lamp))
 }
 const spectrum=[.05,.13,.05],Y=.05*.2848+.13*.7152
 return `
   vec2 spillPosition=vWorld.xy-vec2(${x}.,${y}.);
   if(min(spillPosition.x,spillPosition.y)>0.&&spillPosition.x<${width-1}.&&spillPosition.y<${rows-1}.){
    vec2 lightUV=(spillPosition+vec2(${base+.5},${start+.5}))/vec2(${w}.,${h}.);
    vec2 lux=textureLod(earlyBed,lightUV,0.).ba*255.;
    diffuseReturn+=(lux.x*vec3(${spectrum.map(c=>c/Y)})+lux.y*vec3(${shell.tint}))*${SENSOR/(136000*PI)};
   }
 `
}

// Side faces of the vestibule see a segment of the cap above the
// compression ring. Use equal-area patches (dA = R dh dφ). The lamp
// above the door has its own circuit and cosine distribution.
export const entranceSpill=`
 vec3 capLight(vec3 p,vec3 N){
  if(abs(p.x)>3.||p.y> -13.6||p.y< -17.7||p.z>3.3)return vec3(0.);
  float integral=0.;
  for(int j=0;j<6;j++){
   float h=(float(j)+.5)*7./6.;
   float z=h+10.5,r=sqrt(17.5*17.5-z*z);
   for(int i=0;i<10;i++){
    float a=(float(i)+.5)*.112;
    vec3 rim=vec3(sign(p.x)*r*sin(a),-r*cos(a),z);
    if(abs(rim.x)<2.17)continue;
    vec3 d=vec3(rim.xy,h)-p;
    float d2=dot(d,d);
    float view=max(0.,dot(N,d))*max(0.,-dot(rim,d));
    integral+=view/(d2*(d2+17.5*.112*7./(6.*3.141593)));
   }
  }
  return vec3(.05,.13,.05)*integral*${(shell.leakLumens/shell.skin/PI*.112*7/6*SENSOR/136000/(.05*.2848+.13*.7152)).toFixed(7)};
 }`
