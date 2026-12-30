import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {solarShader} from './shadows.mjs'
import {domeSpec as spec} from './future-dome-spec.mjs'
import {lampLines,lampReadings,canopyShader,coversLeaf} from './future-crops.mjs'

// Two tiles of a single static atlas. Plant positions and the picker
// differ between houses. Rasterise the near geometry once for both LODs.
// R: opaque top, G: reflector top, B: foliage top, A: leaf area index.
const side=768,span=spec.span,pitch=2*span/side
// Each 24 x 28 cm wheat tuft represents 18 tillers with six tapered
// 41 x 1.4 cm blades each. Nearly vertical blades otherwise project
// to less than a texel, despite their substantial optical depth.
export const wheatArea=18*6*.41*.014*.75
function wheatVolume(data,x,y,top,id){
 // Distribute that area around the actual stem, using the mean reach
 // of the long blades. The parabolic footprint integrates to one.
 const r=.22/pitch,peak=16*wheatArea*2/(Math.PI*.22**2)
 for(let j=Math.ceil(y-r);j<=y+r;j++)for(let i=Math.ceil(x-r);i<=x+r;i++){
  const weight=1-((i-x)**2+(j-y)**2)/(r*r)
  if(weight<=0)continue
  const k=4*(i+side*(2*j+id))
  data[k+2]=Math.max(data[k+2],Math.round(40*top))
  data[k+3]=Math.min(255,data[k+3]+Math.round(peak*weight))
 }
}
export function cropField(g,domes){
 const {position:p,bladeST:b,color:c}=g.attributes
 const data=new Uint8Array(8*side*side),hood=(82/255)**2.17
 const {min,max,abs,ceil,floor,sqrt}=Math
 const stalk=(86/255)**2.17
 const cut=(domes[0].x+domes[1].x)/2
 // The flat deck is the lowest receiver throughout both work areas.
 // Initialise its 25 mm height directly instead of scanning long fans.
 for(let i=0;i<data.length;i+=4)data[i]=1
 for(let i=0;i<p.count;i+=3){
  const id=p.getX(i)>cut?0:1,d=domes[id]
  const x=(p.getX(i)-d.x+span)/pitch-.5,y=(p.getY(i)-d.y+span)/pitch-.5,z=p.getZ(i)-d.z
  const u=(p.getX(i+1)-p.getX(i))/pitch,v=(p.getY(i+1)-p.getY(i))/pitch,w=p.getZ(i+1)-p.getZ(i)
  const a=(p.getX(i+2)-p.getX(i))/pitch,h=(p.getY(i+2)-p.getY(i))/pitch,l=p.getZ(i+2)-p.getZ(i)
  // One stem sheet followed by three paired blade triangles.
  // Include the whole tuft here, avoiding duplicate optical depth.
  if(abs(c.getX(i)-stalk)<1e-6){
   wheatVolume(data,x+a*.5,y+h*.5,z+l,id)
   i+=21
   continue
  }
  const det=u*h-v*a
  if(!det||z+max(0,w,l)<.026)continue
  const form=b.getZ(i),second=form&&b.getY(i+1)
  const layer=form?2:abs(c.getX(i)-hood)<1e-6?1:0
  const x0=max(0,ceil(x+min(0,u,a))),x1=min(side-1,floor(x+max(0,u,a)))
  const y0=max(0,ceil(y+min(0,v,h))),y1=min(side-1,floor(y+max(0,v,h)))
  // Convert a projected leaf to its one-sided area per ground area.
  const area=layer===2?Math.round(16*sqrt(1+((w*h-v*l)**2+(u*l-w*a)**2)/(pitch*det)**2)):0
  for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
   const s=((k-x)*h-(j-y)*a)/det,t=((j-y)*u-(k-x)*v)/det
   if(s<0||t<0||s+t>1)continue
   // The first triangle owns the common diagonal. Counting it twice
   // would double the leaf area index there on a grid-aligned blade.
   if(form&&((second&&t===0)||!coversLeaf(second?s:s+t,second?s+t:t,form)))continue
   const offset=4*((2*j+id)*side+k)
   data[offset+layer]=max(data[offset+layer],Math.round(40*(z+w*s+l*t)))
   if(area)data[offset+3]=min(255,data[offset+3]+area)
  }
 }
 const texture=new T.DataTexture(data,2*side,side)
 texture.magFilter=texture.minFilter=T.LinearFilter
 texture.needsUpdate=true
 return texture
}

// Cluster taps near the receiver. Let the GPU issue the three independent
// lookups in each group together, without stalling for a visibility result
// between taps. Keep the first test separate for points below a tray.
// Apply the original layer intervals in order, even within a group.
const lampSteps=[[0],[1,2,3],[4,5,6]].map(group=>`{
 ${group.map(i=>`
  float s${i}=(${i}.+.55)/7.;
  vec3 q${i}=p+delta*(s${i}*s${i});
  vec4 v${i}=vegetation(q${i}.xy,tile);`).join('')}
 ${group.map(i=>`
  opaque=max(opaque,v${i}.r-q${i}.z);
  if(s${i}<.92)opaque=max(opaque,.086-abs(v${i}.g-q${i}.z-.052));`).join('')}
 if(opaque>=.057)return 0.;
 ${group.map(i=>`{
  float edge=(${i}.+1.)/7.;
  float stop=p.z+delta.z*edge*edge;
  float layer=min(stop,v${i}.b-.025)-max(start,v${i}.r);
  lai+=v${i}.a*max(0.,layer)/max(.12,v${i}.b-v${i}.r);
  start=stop;
 }`).join('')}
}`).join('\n')

export function growLight(sh,field,domes,distantBeds){
 canopyShader(sh)
 solarShader(sh)
 const lines=lampLines()
 sh.uniforms.plantAtlas={value:field}
 sh.uniforms.distantBeds=distantBeds
 sh.uniforms.stripLine={value:lines.map(q=>new T.Vector4(...q))}
 sh.uniforms.stripFlux={value:lampReadings().map(([cd])=>cd*spec.lampWidth)}
 sh.fragmentShader=`
  #define CULTIVATION
  uniform sampler2D plantAtlas;
  uniform bool distantBeds;
  uniform vec4 stripLine[${lines.length}];
  uniform float stripFlux[${lines.length}];
  vec4 vegetation(vec2 q,float tile){
   vec2 uv=clamp(q/${(2*span).toFixed(1)}+.5,.001,.999);
   uv.x=(uv.x+tile)*.5;
   // The atlas has one level. Explicit LOD keeps the same bilinear
   // lookup inside divergent ray paths without screen derivatives.
   return textureLod(plantAtlas,uv,0.)*vec4(6.375,6.375,6.375,15.9375);
  }
  float lampAccess(vec3 p,vec3 delta,float tile,float cosine){
   float lai=0.,opaque=0.,start=p.z;
   ${lampSteps}
   return (1.-smoothstep(.021,.057,opaque))*exp(-.6*lai/cosine);
  }
  // x = rho tan(theta), so dx / distance^2 = dtheta / rho.
  // Sample the finite emitting line in angle, twice per tilted face.
  vec2 trayDirect(vec3 p,vec3 n,bool leaf,float tile){
   vec2 sum=vec2(0.);
   #if defined(TOUR_SOFT_SUN) && ${lines.length} <= 30
    int pending=0;
   #endif
   for(int i=0;i<${lines.length};i++){
    vec4 r=stripLine[i];
    if(r.z>=abs(p.y)+3.6)break;
    // Reject a whole group only if even its nearest reflected strip
    // lies outside the original 3.6 m support. Retain all four paths
    // and their summation order where the quadrants overlap.
    if(r.w<=p.z||abs(abs(p.y)-r.z)>=3.6||max(r.x-abs(p.x),abs(p.x)-r.y)>=3.6)continue;
   #if defined(TOUR_SOFT_SUN) && ${lines.length} <= 30
    // Nearby leaves in the same GPU wave often see different rows.
    // Pack the surviving strips first, then integrate each pixel's
    // first, second, ... candidate together. Iterate set bits low
    // to high to preserve the original floating point sum.
    pending|=1<<i;
   }
   while(pending!=0){
    int i=int(log2(float(pending & -pending))+.5);
    pending&=pending-1;
    vec4 r=stripLine[i];
   #endif
    // The mirrored strip cannot reach across the central aisle past
    // 3.6 m. Select the near copy directly when overlap is impossible.
    bool bothX=abs(p.x)+r.x<3.6,bothY=abs(p.y)+r.z<3.6;
    int nx=bothX?2:1,ny=bothY?2:1;
    for(int a=0;a<nx;a++)for(int b=0;b<ny;b++){
     vec2 quadrant=vec2(bothX?(a==0?1.:-1.):sign(p.x),bothY?(b==0?1.:-1.):sign(p.y));
     float x=p.x*quadrant.x,y=r.z*quadrant.y-p.y,z=r.w-p.z;
     float end=max(r.x-x,x-r.y);
     if(abs(y)>=3.6||end>=3.6)continue;
     // The cosine numerator is affine over the two diffuser faces.
     // Both endpoints, including the 13 mm offset, must be behind
     // an opaque surface before its entire strip can be rejected.
     vec2 incidentX=(r.xy-x)*(n.x*quadrant.x);
     if(!leaf&&max(incidentX.x,incidentX.y)+n.y*y+n.z*z+.01299*abs(n.y)<-.00001)continue;
     float reach=1.-smoothstep(2.4,3.6,max(abs(y),end));
     float rho=length(vec2(y,z));
     vec2 angle=atan((r.xy-x)/rho);
     vec2 value=vec2(0.);
     float offset=0.;
     // In the distant LOD both 13 mm face offsets fall inside one
     // visibility cell. Share the path while retaining both normals.
     // Two equal nodes at +/- offset integrate the Lambertian product
     // exactly before clipping: mean cos(2t) = sin(span)/span.
     if(distantBeds){
      float span=angle.y-angle.x;
      offset=.5*acos(clamp(sin(span)/max(.00001,span),0.,1.));
     }
     int samples=distantBeds?2:4;
     for(int j=0;j<samples;j++){
      float t=distantBeds?.5*(angle.x+angle.y)+(j==0?-offset:offset):
        mix(angle.x,angle.y,(float(j)+.5)*.25);
      float side=distantBeds?0.:(j==0||j==3?-1.:1.);
      vec3 delta=vec3(quadrant.x*rho*tan(t),y+side*.01299,z);
      vec3 dir=normalize(delta);
      float beam=distantBeds?max(0.,.8660254*dir.z+.5*dir.y)+max(0.,.8660254*dir.z-.5*dir.y):
        max(0.,.8660254*dir.z+.5*side*dir.y);
      float incident=dot(dir,n);
      if(beam>0.&&(incident>0.||leaf)){
       float access=beam*lampAccess(p,delta,tile,dir.z);
       value+=max(vec2(incident,-incident),vec2(0.))*access;
      }
     }
     sum+=stripFlux[i]*reach*value*(angle.y-angle.x)*.25/rho;
    }
   }
   return sum;
  }
 `+sh.fragmentShader
  .replace('if(receiveShadow)directLight.color*=solarVisibility();',
   `$&
    directLight.color*=${spec.glassTransmission};
    float rear=max(0.,-dot(geometryNormal,directLight.direction));
    reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*through*(rear*RECIPROCAL_PI);`)
  .replace('#include <lights_fragment_maps>',`
   float cropWindow;
   {
    vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
    float tile=p.x>${((domes[0].x+domes[1].x)/2).toFixed(3)}?0.:1.;
    p-=mix(${domes.map(d=>'vec3('+[d.x,d.y,d.z].map(x=>x.toFixed(4))+')').join(',')},tile);
    vec3 n=geometryNormal*mat3(viewMatrix);
    vec2 incoming=trayDirect(p,n,leaflet.z>.25,tile);
    vec3 direct=incoming.x+through*incoming.y;
    // Project the nearby visible planting onto the receiving normal.
    vec2 stepXY=n.xy*.3;
    vec4 plants=vegetation(p.xy+stepXY,tile);
    vec3 d=vec3(stepXY,plants.b-p.z);
    float view=max(0.,dot(n,d))*.09/pow(.09+dot(d,d),1.5);
    // The return from a nearby tuft traverses the oblique segment,
    // and cannot get through the tray supporting that tuft.
    float clearTray=1.-smoothstep(.021,.057,plants.r-p.z);
    float layer=length(d)*smoothstep(-.025,.025,d.z)/max(.12,plants.b-plants.r);
    float scattered=clearTray*(1.-exp(-.6*plants.a))*exp(-.6*plants.a*layer);
    vec3 bounce=vec3(.05,.13,.05)*${spec.bedLux.toFixed(2)}*view*scattered;
    irradiance+=(vec3(${spec.tint.join(',')})*direct+bounce)*${(SENSOR/136000).toFixed(9)};
    // Outdoor soil is only visible above the solid spring ring.
    // Trace the representative horizontal direction to its inner
    // edge. A vertical normal uses the geometric mean of the two
    // opposite distances. At depression angle t, projected access
    // is sin²(t) facing down, (2t+sin(2t))/pi facing sideways.
    float along=dot(p.xy,n.xy);
    float rim=sqrt(max(0.,13.6*13.6-dot(p.xy,p.xy)+along*along))-along;
    float h=max(0.,p.z-.325);
    float u=h*inversesqrt(max(.0001,h*h+rim*rim));
    // Match the side projection at grazing incidence and at 90°.
    float side=u*(1.+.27323954*(1.-u*u));
    cropWindow=clearTray*${spec.glassTransmission}*mix(side,u*u,max(0.,-n.z));
   }
   $&`)
}
