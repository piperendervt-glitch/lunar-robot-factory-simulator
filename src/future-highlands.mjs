// Solar coordinates in metres, +u towards the Sun. Two non-repeating
// height surveys share a texture with two periodic bands of sub-post
// structure. This is optical relief only; no working heights are written.
import {regionalElevation} from './lola.mjs'
import {distanceFromCourse,natural} from './future-relief.mjs'
import {MOON,SUN_RADIUS,clamp} from './physics.mjs'
import {wornImpact} from './future-beds.mjs'
const {abs,sin,cos,min,max,floor,sqrt,round,PI}=Math
const n=1024,pad=16,period=n-2*pad
const ramp=t=>clamp(t)**2*(3-2*clamp(t))
const slope=v=>128+round(127*clamp(v/.75,-1,1))
const byte=v=>round(255*clamp(v))
// A line's upper convex hull contains every possible blocker. Slopes
// to successively nearer hull points increase until the tangent.
export function tangents(row,out,stack,wrap=false){
 const width=out.length
 let top=-1
 for(let i=width*(wrap?2:1)-1;i>=0;i--){
  const h=row[i%width]
  while(top>0){
   const a=stack[top],b=stack[top-1]
   if((row[a%width]-h)*(b-i)>(row[b%width]-h)*(a-i))break
   top--
  }
  if(i<width)out[i]=top<0?-Infinity:(row[stack[top]%width]-h)/(stack[top]-i)
  stack[++top]=i
 }
}
function survey(data,step,offset,sun,grade){
 const norm=Math.hypot(sun.x,sun.y),u=sun.x/norm,v=sun.y/norm
 const rise=sun.z/norm,radius=Math.tan(SUN_RADIUS)
 const z=new Float32Array(n*n),stack=new Int32Array(n),horizon=new Float32Array(n)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const a=(i+.5-n/2)*step,b=(j+.5-n/2)*step
  const x=840+u*a-v*b,y=-2020+v*a+u*b
  let h=regionalElevation(x,y),strength=1
  if(step<10){
   const d=distanceFromCourse(x,y)
   // Protect the road including the interpolation footprint, and taper
   // back to the original material wherever a grader changed the height.
   strength=ramp((d-72)/48)
   if(abs(a)<800&&abs(b)<800){
    const bed=grade(x,y),delta=abs(bed-natural(x,y))
    strength*=1-ramp(delta/.35)
    h=bed
   }
  }
  const k=i+n*j
  z[k]=(h-(a*a+b*b)/(2*MOON.radius))/step
  data[4*(offset+i+2*n*j)+3]=byte(strength)
 }
 for(let j=0;j<n;j++){
  tangents(z.subarray(j*n,j*n+n),horizon,stack)
  for(let i=0;i<n;i++){
   const k=i+n*j,p=4*(offset+i+2*n*j)
   data[p]=slope((z[i?k-1:k]-z[i<n-1?k+1:k])/(i&&i<n-1?2:1))
   data[p+1]=slope((z[j?k-n:k]-z[j<n-1?k+n:k])/(j&&j<n-1?2:1))
   const s=(rise-horizon[i])/radius
   data[p+2]=byte(s<=-1?0:s>=1?1:.5+(Math.asin(s)+s*sqrt(1-s*s))/PI)
  }
 }
}
// Stratify the existing D^-1.7 law by diameter. Use the density of
// the original 1–30 m population per square metre. Large, old bowls
// are shallow and their ejecta are confined to parts of a broken lip.
export function bowlCount(step,lo,hi){
 return round((period*step)**2*.0155*(lo**-1.7-hi**-1.7)/(1-30**-1.7))
}
// A single sinusoid continued for kilometres would draw furrows.
// Share the model height variance A²/2 over azimuths. Stratify one
// octave evenly in squared spatial frequency, preserving mean square
// slope as well as height. The golden angle interleaves the directions.
// Integer wave vectors make the derivative periodic too.
export function bandModes(step,wavelength,amplitude){
 const modes=[]
 const centre=period*step/wavelength
 for(let j=0;j<16;j++){
  const angle=j*PI*(3-sqrt(5))+wavelength
  const radius=centre*sqrt(.4+1.2*(j+.5)/16)
  modes.push([round(radius*cos(angle)),round(radius*sin(angle)),amplitude/(4*step)])
 }
 return modes
}
function undulations(z,step){
 const bands=step===4?[[108,1.68],[84,.74],[71,.36]]:[[21.5,.19],[25,.094],[7.7,.046],[8.8,.021]]
 const w=period,phase=new Float32Array(w)
 for(const [length,height] of bands)for(const [u,v,a] of bandModes(step,length,height)){
  for(let i=0;i<w;i++)phase[i]=a*sin(2*PI*i/w+u*7.13+v*4.97)
  for(let j=0;j<w;j++){
   let k=(v*j%w+w)%w
   for(let i=j*w;i<(j+1)*w;i++){
    z[i]+=phase[k]
    k+=u
    if(k<0)k+=w
    if(k>=w)k-=w
   }
  }
 }
}
function pits(data,step,lo,hi,offset){
 const w=period,z=new Float32Array(w*w)
 undulations(z,step)
 let state=72519+step
 const rand=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296
 const count=bowlCount(step,lo,hi)
 const at=(i,j)=>(i+w)%w+w*((j+w)%w)
 for(let k=0;k<count;k++){
  const t=(k+rand())/count
  const r=(hi**-1.7*(1-t)+lo**-1.7*t)**(-1/1.7)*.5/step
  const x=w*rand(),y=w*rand(),turn=2*PI*rand(),c=cos(turn)/r,s=sin(turn)/r
  const fresh=rand()**3,aspect=.64+.35*rand(),{depth,width}=wornImpact(r,aspect,fresh)
  for(let j=floor(y-1.7*r);j<=y+1.7*r;j++)for(let i=floor(x-1.7*r);i<=x+1.7*r;i++){
   const a=c*(i-x)+s*(j-y),b=(c*(j-y)-s*(i-x))/aspect
   if(a*a+b*b>2.8)continue
   const slump=.5+.5*sin(4*a+2*b)*cos(5*b-1.8*a)
   const q=sqrt(a*a+b*b)*(1+.13*slump-.055*b+.049*sin(13*a+9*b+x)*cos(14*b-7*a+y))
   const lip=max(0,1-((q-1)/width)**2)
   z[at(i,j)]+=depth*((.08+.11*fresh)*lip*lip*(1-slump*slump)-max(0,1-q*q)**2*(1+.14*a))
  }
  // Fragments from a fresh wall land in groups. The exposed facets
  // occupy only part of a texel; keep their shadow as the grid recedes.
  for(let l=0;l<fresh*r;l++){
   const angle=turn+rand()-.5,d=r*(.94+.63*rand())
   const a=x+cos(angle)*d,b=y+sin(angle)*d
   for(let j=0;j<7;j++){
    const size=min(1.4,.12*r)*rand()**2
    z[at(round(a+(rand()-.5)*6),round(b+(rand()-.5)*6))]+=.48*size
   }
  }
 }
 const stack=new Int32Array(2*w),horizon=new Float32Array(w)
 for(let j=0;j<n;j++){
  const y=(j+w-pad)%w
  tangents(z.subarray(y*w,y*w+w),horizon,stack,true)
  for(let i=0;i<n;i++){
   const x=(i+w-pad)%w,k=4*(offset+i+2*n*j)
   const a=(z[at(x-1,y)]-z[at(x+1,y)])*.5,b=(z[at(x,y-1)]-z[at(x,y+1)])*.5
   data[k]=slope(a);data[k+1]=slope(b)
   data[k+2]=byte(horizon[x]/.75)
   data[k+3]=byte((a*a+b*b)/.25)
  }
 }
}
export function highlandAtlas(sun,grade){
 const data=new Uint8Array(4*(2*n)**2)
 survey(data,6.25,0,sun,grade)
 survey(data,25,n,sun,grade)
 pits(data,1,5,40,2*n*n)
 pits(data,4,40,200,2*n*n+n)
 return data
}

export const highlandTerms=`
 #ifdef BROAD_BANKS
 uniform sampler2D highlands;
 vec3 hillNormal;
 float hillWeight=0.,hillVariance=0.;
 vec2 slopesOf(vec4 p){return (255.*p.xy-128.)*(.75/127.);}
 #endif
`
// Keep broad slopes in the same frame for normal incidence, emergence,
// and the visibility test. Transfer unresolved inclination to the
// grain response using the second moment on a foreshortened patch.
export const highlandLight=`
 if(range>60.){
  vec2 coord=(vWorld.xy-vec2(840.,-2020.))*bedAxes;
  float extent=max(abs(coord.x),abs(coord.y));
  vec4 terrainSlope=textureLod(highlands,vec2(.25)+clamp(coord/12800.,vec2(-.244),vec2(.244)),0.);
  float regional=smoothstep(2400.,3080.,extent);
  if(regional>0.)terrainSlope=mix(terrainSlope,textureLod(highlands,vec2(.75,.25)+coord/51200.,0.),regional);
  hillWeight=terrainSlope.a*smoothstep(60.,112.,range)*(1.-fade)*(1.-graded);
  if(hillWeight>0.){
   vec2 p=slopesOf(terrainSlope);
   float span=max(areaPixel,.36*longAxis);
   // Different periods for the two crater populations. No world-space
   // tiling of the survey or large shadow silhouettes.
   vec2 warp=vec2(sin(.007*vWorld.y+.003*vWorld.x),cos(.009*vWorld.x-.004*vWorld.y));
   // Mobile fines slip down the local gradient over the span of a
   // small crater. The larger bedrock structures stay in place.
   vec2 a=coord+warp*11.-p*7.,b=coord-warp.yx*17.;
   // Average two halves of a long foreshortened footprint. Wrap
   // independently at the boundary, including the coarsest level.
   vec2 halfRay=rakeAxis*min(.25,64./longAxis);
   float lod=clamp(log2(max(areaPixel,.5*longAxis)/4.),0.,4.);
   vec4 large=.5*(textureLod(highlands,(vec2(1040.,1040.)+992.*fract((b+halfRay)/3968.))/2048.,lod)
                 +textureLod(highlands,(vec2(1040.,1040.)+992.*fract((b-halfRay)/3968.))/2048.,lod));
   vec4 small=textureLod(highlands,(vec2(16.,1040.)+992.*fract(a/992.))/2048.,clamp(log2(span),0.,4.));
   // A grazing view only resolves a small part of a wall. At
   // tangency move the direction into the second moment too.
   vec3 support=normalize(vec3(bedAxes*p,1.));
   float eye=max(0.,dot(support,normalize(cameraPosition-vWorld)));
   float fraction=smoothstep(0.,.1278,eye);
   vec2 hills=slopesOf(large)*fraction,holes=slopesOf(small)*fraction;
   float blurred=max(0.,.25*(large.a+small.a)-dot(hills,hills)-dot(holes,holes));
   hillVariance=.5*blurred;
   float spread=sqrt(.00465*.00465+hillVariance);
   float rise=p.x+uSunSoil.z;
   float wall=.75*large.b,rim=.75*small.b;
   float lost=occludedBed(wall-rise,spread)*smoothstep(0.,spread,wall);
   lost=max(lost,occludedBed(rim-rise-hills.x,spread)*smoothstep(0.,spread,rim));
   // Combine the broad slope parameter of lunarDisk (0.28) with
   // the independent RMS grade of unsorted grains and the unresolved
   // crater slopes. At tangency the tops of grains remain visible.
   float variance=.28*.28+.1278*.1278+hillVariance;
   float beam=max(0.,rise);
   float exposed=2.*beam/(beam+sqrt(beam*beam+variance));
   float projected=sqrt(eye*eye+.0016);
   float visible=2.*projected/(projected+sqrt(projected*projected+variance*(1.-eye*eye)));
   float disc=terrainSlope.b*(1.-lost)*exposed*visible;
   vec3 local=normalize(vec3(bedAxes*(p+hills+holes),1.));
   hillNormal=mat3(viewMatrix)*local;
   soilSun=mix(soilSun,disc,hillWeight);
   // The low walls can return sunlight into the umbra of their
   // opposite lip. Suppress it in the shadow of a whole hill.
   rimReturn=mix(rimReturn,terrainSlope.b*lost*wallLight(rise,max(0.,hills.x+holes.x),max(wall,rim)),hillWeight);
  }
 }
`
