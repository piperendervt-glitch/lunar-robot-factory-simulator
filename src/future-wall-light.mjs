// The ground return already comes from tourFlux. This second survey
// contains vertical and inclined emitters only. Its six irradiances are
// evaluated at the exterior envelope, including the unlit side of a bay.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {roofGrid} from './future-sun-grid.mjs'
import {shedWatts,efficiency} from './future-task-lights.mjs'
import {serviceCourt,inspection,inspectionRows} from './future-terraces.mjs'
import {footprint,shoulderHeight} from './future-apron-light.mjs'
import {terminalGrid} from './future-terminal-light.mjs'

const x0=256,y0=-2152,z0=-216,pitch=8,X=75,Y=48,Z=15
const {min,max,abs,PI,ceil,floor}=Math
// Inset decks have an opaque landing half way up. Integrate the
// projected opening as two strips, clipped above the actual sill.
// Each down-facing aperture is 1.40 x .47 m at 1260 cd/m².
export function courtLight(rows){
 const apertures=[]
 for(const q of rows){
  const c=serviceCourt(q)
  if(!c)continue
  const origin=[q.x,q.y-q.length/2,q.z+c.low].map(n=>n.toFixed(4))
  apertures.push(`court(pos-vec3(${origin}),N,${(c.width/2).toFixed(3)},${c.depth.toFixed(3)},${(c.high-c.low).toFixed(3)},skyReturn);`)
 }
 const shelves=inspectionRows(rows)
 if(shelves.length){
  const emitters=shelves.map(({x,y,z,reach,count,foot})=>[x,y,z,foot?-reach:reach,count])
  const area=inspection.width*.4
  apertures.push(`
    if(pos.y> -1984.&&pos.y< -1869.&&pos.x>311.&&pos.x<571.){
    const vec4 ledge[${emitters.length}]=vec4[](${emitters.map(([x,y,z,d])=>'vec4('+[x,y,z,d].map(t=>t.toFixed(4))+')')});
    const int spans[${emitters.length}]=int[](${emitters.map(q=>q[4])});
    for(int i=0;i<${emitters.length};i++){
     vec3 q=pos-ledge[i].xyz;
     bool foot=ledge[i].w<0.;
     float depth=abs(ledge[i].w);
     if(abs(q.z)>8.||q.x< -3.||q.x>6.*float(spans[i])-3.||q.y>.1||q.y< -depth-2.)continue;
     // The opaque deck separates these two hemispheres. The lower
     // lens is downward facing and the upper one points into the rail.
     bool rail=!foot&&q.z>.345;
     vec3 d=rail?vec3(0.,.106-1.1*depth,1.47):vec3(0.,-depth,foot?-.847:-.569);
     d-=q;
     float cone=rail?-d.y:d.z;
     if(cone<=0.)continue;
     // A long transverse pipe masks the beam in the yz section.
     // Test the closest point on the segment, not its infinite line.
     if(rail&&q.y> -1.66){
      float t=clamp((-1.3-q.y)/d.y,0.,1.);
      float pipeZ=1.15+.84*clamp(round((q.z+t*d.z-1.15)/.84),0.,2.);
      vec2 toPipe=vec2(-1.3,pipeZ)-q.yz;
      t=clamp(dot(d.yz,toPipe)/dot(d.yz,d.yz),0.,1.);
      if(t>.001)cone*=smoothstep(.31,.35,length(toPipe-t*d.yz));
     }
     float flux=rail?${inspection.rail}.:foot?${inspection.foot}.:${inspection.under}.;
     float area=flux*${(area/inspection.under).toFixed(9)};
     float k=clamp(round(q.x/6.),0.,float(spans[i]-1));
     for(int j=-1;j<=1;j++){
      float slot=k+float(j);
      if(slot<0.||slot>=float(spans[i]))continue;
      d.x=6.*slot-q.x;
      float r=dot(d,d)+area*RECIPROCAL_PI;
      // These are direct emitters. A rough steel tube reflects most
      // of their light in the specular lobe, not in the diffuse bake.
      if(dot(d,N)<=0.)continue;
      directLight.direction=mat3(viewMatrix)*normalize(d);
      directLight.color=vec3(1.,.909,.748)*(flux*cone*length(d)/(r*r))*${(inspection.efficacy*SENSOR/(136000*PI)).toFixed(8)};
      directLight.visible=true;
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
     }
    }
   }`)
 }
 return apertures.join('\n')
}
export const courtShader=`
 void court(vec3 p,vec3 n,float w,float depth,float h,inout vec4 light){
  if(abs(p.x)>w+.02||p.y<0.||p.y>depth+.02||p.z<0.||p.z>h)return;
  float deck=.52*h;
  float height=max(.0,p.z-(p.z>deck?deck+.31:0.));
  vec2 sides=max(vec2(.0),w+vec2(p.x,-p.x));
  float opening=.5*dot(sides,inversesqrt(sides*sides+p.y*p.y+.001));
  light*=opening*height*inversesqrt(height*height+p.y*p.y+.001);
  bool service=p.z<deck;
  if(service&&w>9.01)return;
  for(int i=-1;i<=1;i++){
   vec3 d=vec3(float(i)*6.,service?1.2:depth-2.,service?deck-.85:h-.925)-p;
   float r=dot(d,d)+(service?2.24:.658)/3.14159;
   float omega=max(0.,dot(n,d))*max(0.,d.z)/(r*r);
   if(service)light.rgb+=vec3(1.,.909,.748)*omega*${(inspection.foot*inspection.efficacy*SENSOR/(PI*136000)).toFixed(6)};
   else light.rgb+=vec3(1.,.831,.597)*omega*${(1260*1.4*.47*SENSOR/136000).toFixed(6)};
  }
 }`
// Project the measured horizontal footprint back to the source plane.
// For the same direction E scales with inverse squared distance and the
// ratio of the two receiving cosines. The twin emitters cover 3.03 m².
export const wallSpots=`
 #if defined(PLANE_RECEIVER) || defined(USE_INSTANCING)
 {
  ivec3 cell=ivec3(floor((pos-vec3(${x0}.,${y0}.,${z0}.))/${pitch}.+.5));
  if(all(greaterThanEqual(cell,ivec3(0)))&&all(lessThan(cell,ivec3(${X},${Y},${Z})))){
   for(int head=0;head<2;head++){
    int lamp=int(texelFetch(walls,cell+ivec3(${X}*head,0,0),0).a)-1;
    if(lamp<0)continue;
    vec4 emitter=wallHeads[lamp];
    vec3 d=emitter.xyz-pos;
    float cosine=max(0.,dot(d,N));
    if(d.z<.02||cosine<=0.)continue;
    float scale=12.8/d.z;
    float r=length(d.xy)*scale;
    if(r>=20.)continue;
    // Near an active spot, Three already evaluated the direct ray.
    bool activeHead=false;
    #if NUM_SPOT_LIGHTS > 0
     vec3 inView=(viewMatrix*vec4(emitter.xyz,1.)).xyz;
     for(int j=0;j<NUM_SPOT_LIGHTS;j++){
      if(distance(inView,spotLights[j].position)<.1)activeHead=true;
     }
    #endif
    if(activeHead)continue;
    float pool=(1.-smoothstep(0.,20.,r))/(1.+.00085*r*r);
    float incidence=cosine/d.z;
    float disk=dot(d,d)/(dot(d,d)+3.03*RECIPROCAL_PI);
    skyReturn.rgb+=vec3(1.,.982,.956)*emitter.w*pool*scale*scale*incidence*disk;
   }
  }
 }
 // Two lobes on the rails face the floor and the pipe manifold.
 // Integrate the closest strip and both neighbours along the row.
 if(pos.y< -2044.&&pos.y> -2096.&&pos.x>420.&&pos.x<559.){
  for(int i=0;i<rowHeads.length();i++){
   vec4 row=rowHeads[i];
   bool rail=row.w<0.;
   float span=rail?5.:6.;
   vec2 along=rowAxes[i],across=vec2(-along.y,along.x);
   vec3 q=pos-row.xyz;
   q.xy=vec2(dot(along,q.xy),dot(across,q.xy));
   float idx=round(q.x/span);
   if(q.y< -14.||q.y>(rail?9.:2.7)||idx< -1.||idx>abs(row.w))continue;
   vec3 face=vec3(dot(along,N.xy),dot(across,N.xy),N.z);
   for(int j=-1;j<=1;j++){
    float k=idx+float(j);
    if(k<0.||k>=abs(row.w))continue;
    vec3 d=vec3(k*span,0.,0.)-q;
    // Both diffusers are recessed and point vertically downward.
    if(d.z>0.&&q.y<2.65){
     float r=dot(d,d)+(rail?.89:1.49)*RECIPROCAL_PI;
     float w=(rail?500.:1500.)*max(0.,dot(face,d))*d.z/(r*r);
     skyReturn.rgb+=vec3(1.,.92,.798)*w*${(120*SENSOR/(Math.PI*136000)).toFixed(6)};
    }
    vec3 v=d+(rail?vec3(0.,.24,3.42):vec3(0.,.81,2.99));
    float cone=rail?-v.y:v.z;
    if(cone>0.&&q.z>(rail?.28:1.18)){
     float r=dot(v,v)+.43*RECIPROCAL_PI;
     float w=(rail?1300.:225.)*max(0.,dot(face,v))*cone/(r*r);
     skyReturn.rgb+=vec3(1.,.92,.798)*w*${(120*SENSOR/(Math.PI*136000)).toFixed(6)};
    }
   }
  }
 }
 #endif
`
export const wallShader=`
 uniform highp sampler3D walls;
 #ifdef TOUR_WALK_FIELD
 uniform bool terminalReturn;
 #endif
 vec3 wallReturn(vec3 p,vec3 n){
  #ifdef TOUR_WALK_FIELD
   // Near the road, interpolate in height *above the surveyed ground*.
   // The two positive and the two negative slices are adjacent, with
   // one duplicated border row between the south and north strips.
   float high=smoothstep(${shoulderHeight},5.5,surveyHeight);
   float low=0.;
   if(high<1.){
    vec2 cell=(p.xy-vec2(${footprint.x}.,${footprint.y}.))/${footprint.step}.;
    float strip=step(${Y-1}.,cell.y);
    bool inside=all(greaterThanEqual(cell,vec2(0.)))&&all(lessThan(cell,vec2(${footprint.w-1}.,${footprint.h-1}.)));
    cell.y-=strip*${Y-1}.;
    if(terminalReturn&&p.y>${terminalGrid.y-1}.){
     cell=p.xy-vec2(${terminalGrid.x}.,${terminalGrid.y}.);
     strip=2.;
     inside=all(greaterThanEqual(cell,vec2(0.)))&&all(lessThan(cell,vec2(${terminalGrid.w-1}.,${terminalGrid.h-1}.)));
    }
    if(inside){
     float layer=${Z+1}.+4.*strip+min(1.,surveyHeight/${shoulderHeight});
     vec3 uv=(vec3(cell,layer)+.5)/vec3(${2*X}.,${Y}.,${2*Z}.);
     vec3 a=textureLod(walls,uv,0.).rgb;
     vec3 b=textureLod(walls,uv+vec3(0.,0.,2./${2*Z}.),0.).rgb;
     low=dot(n*n,mix(b,a,step(vec3(0.),n)));
     if(high==0.)return vec3(low);
    }else high=1.;
   }
  #endif
  // Offset to the free side of the wall. Interpolate six cosine
  // integrals instead of interpolating normal-independent brightness.
  vec3 uv=((p+3.*n-vec3(${x0}.,${y0}.,${z0}.))/${pitch}.+.5)/vec3(${X}.,${Y}.,${Z}.);
  float flux=0.;
  if(all(lessThan(abs(uv-.5),vec3(.5)))){
   uv.xz*=.5;
   vec3 a=textureLod(walls,uv,0.).rgb;
   vec3 b=textureLod(walls,uv+vec3(.5,0.,0.),0.).rgb;
   flux=dot(n*n,mix(b,a,step(vec3(0.),n)));
  }
  #ifdef TOUR_WALK_FIELD
   flux=mix(low,flux,high);
  #endif
  return vec3(flux);
 }`

// One existing sampler and upload. Keep the legacy volume in exactly
// the same texels. Doubling the depth preserves its sample coordinates.
export function storeReturn(volume,lux,terminal=false){
 const {w,h}=terminal?terminalGrid:footprint
 const {data}=volume.image
 for(let s=terminal?2:0;s<(terminal?3:2);s++){
  const first=terminal?0:s*(Y-1)
  for(let j=0;j<Y&&j+first<h;j++)for(let i=0;i<w;i++){
   for(let l=0;l<2;l++)for(let side=0;side<2;side++){
    const at=6*(i+w*(first+j+l*h))+3*side
    const layer=Z+1+4*s+2*side+l
    const dst=4*(i+2*X*(j+Y*layer))
    for(let k=0;k<3;k++)data[dst+k]=T.DataUtils.toHalfFloat(lux.axes[at+k]*SENSOR/136000)
   }
  }
 }
 volume.needsUpdate=true
}

// A small fraction of the light on the inside floors and walls escapes
// through open shutters. For a mixed diffuse enclosure the escape fraction
// on the first reflection is the opening's share of interior area.
export function exits(cells,rows=[]){
 const out=[]
 for(const {x,y,z,lift,d} of cells){
  if(!lift)continue
  const area=5*lift,flux=192000*.18*area/(2*(5*5+10*d))/136000
  out.push({x,y:y-.3,z:z+lift*.5,nx:0,ny:-1,nz:0,area,flux})
 }
 for(const q of rows)if(q.hangar){
  // Each loading floor has five 90 klm heads and a 15 m deep bay.
  const w=min(q.width-2.5,29),area=w*15
  const flux=5*shedWatts*efficiency/1000*.18*area/(2*(area+(w+15)*15))/136000
  out.push({x:q.x,y:q.y-q.length/2-5.9,z:q.z+q.height-15,nx:0,ny:-1,nz:0,area,flux})
 }
 return out
}

export function* bakeWalls(plan,patches,survey){
 const shape=[...(plan.terraces||[]),...plan.homes,...plan.greenhouses,plan.hall]
 if(plan.store)shape.push(plan.store)
 const roof=roofGrid(shape,survey)
 const mask=new Uint8Array(X*Y*Z)
 for(const q of shape){
  const l=q.x-q.width/2,r=q.x+q.width/2,b=q.y-q.length/2,t=q.y+q.length/2,h=q.z+q.height
  // Leave a ring of zero texels around each group of receivers.
  for(let k=max(1,floor((q.z-z0)/pitch));k<Z-1&&k<=(h+12-z0)/pitch;k++)
   for(let j=max(1,ceil((b-16-y0)/pitch));j<Y-1&&j<=(t+12-y0)/pitch;j++)
    for(let i=max(1,ceil((l-12-x0)/pitch));i<X-1&&i<=(r+12-x0)/pitch;i++)
     mask[(k*Y+j)*X+i]=1
 }
 // The arrays store the + and - axes in two adjacent volumes. Reject
 // all candidates outside the forward lobe before testing a segment.
 const light=new Float32Array(X*Y*Z*8)
 let n=0
 for(const {x,y,z,nx,ny,nz,area,flux,bank} of patches){
  if((++n&63)===0)yield
  if(!(flux>0))continue
  const range=min(bank?256:124,Math.sqrt(flux*136000/(PI*3)))
  const a=max(1,ceil((x-range-x0)/pitch)),b=min(X-2,floor((x+range-x0)/pitch))
  const c=max(1,ceil((y-range-y0)/pitch)),d=min(Y-2,floor((y+range-y0)/pitch))
  // Only the upper hemisphere is missing from the downward soil
  // samples. Do not count a bank below the receiver a second time.
  const e=max(1,ceil((z-range-z0)/pitch)),f=min(Z-2,bank?ceil((z-z0)/pitch)-1:floor((z+range-z0)/pitch))
  for(let k=e;k<=f;k++)for(let j=c;j<=d;j++){
   const dz=z-z0-k*pitch,dy=y-y0-j*pitch,q=dy*dy+dz*dz,offset=(k*Y+j)*X
   for(let i=a;i<=b;i++){
    if(!mask[offset+i])continue
    const dx=x-x0-i*pitch,d2=q+dx*dx,face=-dx*nx-dy*ny-dz*nz
    if(d2>range*range||face<=0)continue
    // Skip the end cells. The sample may sit just within the
    // footprint of its own structure, as may a grouped source.
    const steps=ceil(max(abs(dx),abs(dy))/(bank?2:4))
    let s=bank?1:2
    for(;s<steps-1;s++){
     const u=s/steps
     const p=floor((y+2481-u*dy)/2)*512+floor((x-119-u*dx)/2)
     if(roof[p]>z+1-u*dz)break
    }
    if(s<steps-1)continue
    // Circular-disk form factor. flux already includes actual visible
    // area, albedo and the cosine of incidence of the solar rays.
    const gain=SENSOR*flux*face/(d2*(PI*d2+area)),idx=(2*offset+i)*4
    light[idx+(dx<0?4*X:0)]+=gain*abs(dx)
    light[idx+1+(dy<0?4*X:0)]+=gain*abs(dy)
    light[idx+2+(dz<0?4*X:0)]+=gain*abs(dz)
   }
  }
 }
 // The unused alpha channels hold the two nearest unoccluded
 // downlights, not interpolated lux. Leave the crossing beam to
 // its own projector. Reject any intervening wall or ground rise.
 for(const [id,p] of (plan.lamps||[]).entries()){
  if(p.aimY)continue
  const x=(p.x-x0)/pitch,y=(p.y-y0)/pitch,z=p.z+p.height-.7
  for(let j=max(0,ceil(y-4));j<=min(Y-1,y+4);j++)
   for(let i=max(0,ceil(x-4));i<=min(X-1,x+4);i++){
    const dx=pitch*(i-x),dy=pitch*(j-y),r=Math.hypot(dx,dy)
    if(r>32)continue
    const count=ceil(r/2)
    for(let k=max(0,ceil((p.z-8-z0)/pitch));k<=min(Z-1,(z+4-z0)/pitch);k++){
     const dz=z0+k*pitch-z
     let l=1
     for(;l<count-2;l++){
      const t=l/count
      const u=floor((p.y+2481+t*dy)/2)*512+floor((p.x-119+t*dx)/2)
      if(roof[u]>z+t*dz)break
     }
     if(l<count-2)continue
     let next=id+1
     for(let slot=4*(2*X*(k*Y+j)+i)+3,h=0;h<2;h++,slot+=4*X){
      const old=light[slot]
      if(!old){light[slot]=next;break}
      const a=plan.lamps[old-1],b=plan.lamps[next-1],u=x0+i*pitch,v=y0+j*pitch
      if((u-a.x)**2+(v-a.y)**2>(u-b.x)**2+(v-b.y)**2){
       light[slot]=next
       next=old
      }
     }
    }
   }
 }
 const packed=new Uint16Array(2*light.length)
 for(let i=0;i<light.length;i++)if(light[i])packed[i]=T.DataUtils.toHalfFloat(light[i])
 const result=new T.Data3DTexture(packed,X*2,Y,2*Z)
 result.type=T.HalfFloatType
 result.minFilter=result.magFilter=T.LinearFilter
 result.needsUpdate=true
 return result
}

export function wallVolume(plan,patches,survey){
 const job=bakeWalls(plan,patches,survey)
 let q
 do{q=job.next()}while(!q.done)
 return q.value
}
