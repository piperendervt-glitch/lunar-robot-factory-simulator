// Continuous runs of fused regolith on the two barrels and end caps.
// Half diamonds share vertices at each chart boundary. Every other
// course starts on a long diagonal instead of on the centre of a face.
import {printDepth} from './future-print-spec.mjs'

const {min,max,abs,round,PI,cos,sin}=Math
// On the left barrel only, the completed lifts meet the travelling
// head 1.5 m west of the axis at local northing 10 m.
export function printEdge({radius:r,wall:w},y){
 return w+r*(Math.acos(1.5/r)-.039*max(0,10-y))
}
function cut(polygon,axis,limit,sign){
 const result=[]
 let previous=polygon.at(-1)
 for(const p of polygon){
  const a=(previous[axis]-limit)*sign,b=(p[axis]-limit)*sign
  if(a*b<0)result.push(previous.map((v,j)=>v+(p[j]-v)*(a/(a-b))))
  if(b>=0)result.push(p)
  previous=p
 }
 return result
}

export const chamber={radius:3.13,length:6.26,wall:2.11,hub:true}
export const plateWidth=p=>p.radius===23?5.2:p.hub?1.21:2.74
export function printedSkin(out,p,coarse=false){
 const {radius:r,wall:w,length,opening,hub}=p
 const half=length/2-r,developed=w+r*PI/2
 const hall=r===23,depth=hall?printDepth.hall:hub?printDepth.hub:p.store?printDepth.store:p.diameter?printDepth.farm:printDepth.home
 const width=plateWidth(p),rise=hall?3.4:hub?.96:1.91
 const baseRadius=r-(hub?0:.15),roofScale=hub?1.26/r:1
 const below=round(2*w/rise),above=round(PI*r/rise),rows=below+above
 function course(j){
  return j<=below?w*j/below:w+(developed-w)*(j-below)/above
 }
 let count=0
 for(const cap of [false,true])for(const sign of [-1,1]){
  if(!cap&&hub)continue
  const extent=cap?PI*r:2*half,columns=round(extent/width)
  const front=cap&&sign<0&&opening,flip=cap?sign>0:sign<0
  const partial=p.building&&!cap&&sign<0
  function point(i,j,lap=0,top=false){
   const u=extent*(i/columns-.5),height=course(j)
   const taper=cos(max(0,height-w)/r)
   const deck=hall&&front&&abs(u/r)<1.1?
    min(1,.26+.14*abs(height-w-13),.32+1.6*abs(u/r-.52)):1
   const edge=partial?printEdge(p,u)-height:1
   const neck=hub&&height>=w?.35:1
   const retreat=taper*taper*(r===8?.6+.4*taper:1)
   const reach=j>0&&j<rows-1?depth*retreat*deck*neck*min(1,max(0,edge)):0
   // One station on the meridian has three successive points: the
   // flush upper tip, the shared side and the projecting lower tip.
   // Each half of the return rises 0.64 D while extending 0.5 D.
   // The distant triangles meet on the mid-surface. Keep the original
   // face slopes for lighting and interpolate the distance to the
   // lower seam in units of extrusion depth for the return normal.
   if(coarse){
    const R=baseRadius+reach*.5,d=R*taper
    const z=min(w,height)+R*sin(max(0,height-w)/r)*roofScale
    const x=cap?d*sin(u/r):sign*d,y=cap?sign*(half+d*cos(u/r)):u
    const seam=lap<0?rise/max(.022,reach):0
    const h=height+.64*lap*reach/neck,angle=max(0,h-w)/r
    const outer=R+.5*lap*reach,t=outer*cos(angle)
    return [x,y,z,12+seam,u,z,edge,cap?t*sin(u/r):sign*t,cap?sign*(half+t*cos(u/r)):u,min(w,h)+outer*sin(angle)*roofScale,0,0,0,top?rise:0]
   }
   const h=height+.64*lap*reach/neck,a=max(0,h-w)/r
   const peak=(1+lap)*.5,R=baseRadius+reach*peak,d=R*cos(a)
   const z=min(w,h)+R*sin(a)*roofScale
   const x=cap?d*sin(u/r):sign*d,y=cap?sign*(half+d*cos(u/r)):u
   // Signed distance along the rise from the projecting diagonal.
   // Interpolate it through the cuts around the lock and the hoist.
   return [x,y,z,9+peak,u,z,edge+height-h,top?rise-1.28*reach:lap>0?0:-.64*reach]
  }
  function triangle(a,b,c,tone){
   const emit=poly=>{
    for(let i=2;i<poly.length;i++){
     const x=poly[0],y=poly[i-1],z=poly[i]
     const same=(s,t)=>abs(s[2]-t[2])+abs(s[1]-t[1])+abs(s[0]-t[0])<1e-6
     if(!same(x,y)&&!same(x,z)&&!same(y,z))out.face(x,y,z,tone,flip)
    }
   }
   const tri=[a,b,c]
   if(front&&min(a[2],b[2],c[2])<opening.height&&
    min(a[0],b[0],c[0])<opening.width/2&&max(a[0],b[0],c[0])>-opening.width/2){
    emit(cut(tri,2,opening.height,1))
    const low=cut(tri,2,opening.height,-1)
    for(const side of [-1,1])emit(cut(low,0,side*opening.width/2,side))
   }else emit(partial?cut(tri,6,0,1):tri)
  }
  for(let j=0;j<=rows;j++)for(let i=.5*(j%2);i<=columns;i++){
   const rim=i===0||i===columns
   if(j===rows&&cap)continue
   const top=j===rows,bottom=!j
   // Pairs of lifts share one firing batch. Both cuts through a
   // folded plate use the same batch of low-albedo sinter.
   const tone=.105+.0031*sin(19.73*i+2.17*j)+.0016*cos(2.11*Math.floor(j/2))
   const low=point(i,max(0,j-1),1),high=point(i,min(j+1,rows),-1,true)
   if(coarse){
    // The underside normal comes from the same folded triangle as
    // the close geometry. It rotates around the vault with the course.
    for(const side of [-1,1]){
     if(side<0?!i:i>=columns)continue
     const flank=point(i+side*.5,j),back=point(i+side*.5,j,-1)
     const a=side<0?flank:back,b=side<0?back:flank
     const x=a[7]-low[7],y=a[8]-low[8],z=a[9]-low[9]
     const u=b[7]-low[7],v=b[8]-low[8],t=b[9]-low[9]
     const nx=y*t-z*v,ny=z*u-x*t,nz=x*v-y*u
     const scale=(flip?-1:1)/max(.000001,Math.hypot(nx,ny,nz))
     for(const p of [low,high,flank]){
      p[10]=nx*scale;p[11]=ny*scale;p[12]=nz*scale
     }
     if(side<0)triangle(low,high,flank,tone)
     else triangle(low,flank,high,tone)
    }
    count+=(rim?.5:1)*(top||bottom?.5:1)
    continue
   }
   const base=point(i,max(0,j-1))
   if(i>0){
    const left=point(i-.5,j),back=point(i-.5,j,-1)
    left[7]=0
    triangle(low,high,left,tone)
    triangle(low,left,back,tone)
    triangle(low,back,base,tone)
   }
   if(i<columns){
    const right=point(i+.5,j),back=point(i+.5,j,-1)
    right[7]=0
    triangle(low,right,high,tone)
    triangle(low,base,back,tone)
    triangle(low,back,right,tone)
   }
   count+=(rim?.5:1)*(top||bottom?.5:1)
  }
 }
 return count
}

// Cast the hard seat against the installed lock sleeve. The lower
// quadrant meets the grade instead of hanging below the sill.
export function pressureSeat(out,p){
 const y=-p.length/2,n=40
 function ring(i,r,d){
  const a=2*PI*i/n
  const skirt=r>1.83&&i>n/2,t=8*i/n-6
  const x=skirt?r*min(1,max(-1,t)):r*cos(a)
  const z=skirt?1.98*max(0,abs(t)-1):1.98+r*sin(a)
  return [x,y+d,z,9,x,z]
 }
 const section=[[1.83,-.25],[2.44,-.25],[2.53,-.21],[2.6,-.21],[2.67,-.13],[2.67,.96]]
 for(let i=0;i<n;i++)for(let k=1;k<section.length;k++){
  const a=section[k-1],b=section[k]
  const q=[ring(i,...a),ring(i,...b),ring(i+1,...b),ring(i+1,...a)]
  if(q.every(v=>v[2]<.0001))continue
  out.quad(...q,k===3?.063:.083)
 }
}
export function gateSeat(out,p){
 const y=-p.length/2,{width,height}=p.opening
 function beam(x0,x1,z0,z1){
  const at=(x,d,z)=>[x,y+d,z,9,x,z]
  const ring=d=>[at(x0,d,z0),at(x1,d,z0),at(x1,d,z1),at(x0,d,z1)]
  const a=ring(-.44),b=ring(4.5)
  out.quad(...a,.078)
  for(const i of [1,2,3])out.quad(a[i],b[i],b[(i+1)%4],a[(i+1)%4],.078)
 }
 for(const sign of [-1,1]){
  const x=sign*(width/2+.975)
  beam(x-.975,x+.975,0,height)
 }
 beam(-width/2-1.95,width/2+1.95,height,height+1.95)
}

// The 100 mm extrusions have an 18 mm crown-to-groove depth. Resolve
// the rolled normal only above Nyquist. Integrate the dark joint and
// its visibility from the adjacent lips even at several runs per pixel.
export const printedFinish=`
 if(faceUV.z>=8.99){
  vec3 up=viewMatrix[2].xyz;
  float seamPixel=max(.0001,fwidth(faceUV.z));
  if(faceUV.z>11.99){
   float h=faceUV.z-12.;
   float fold=clamp((.64-h)/seamPixel+.5,0.,1.)-clamp(-h/seamPixel+.5,0.,1.);
   if(dot(lipNormal,lipNormal)>.5){
    normal=normalize(mix(normal,lipNormal*faceDirection,fold));
    // A recessed bead at the joint is in contact with both lips.
    // Filter its footprint just like the individual 100 mm runs.
    float joint=clamp((.18-h)/seamPixel+.5,0.,1.)-clamp(-h/seamPixel+.5,0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.023,.021),joint);
   }
  }
  float incline=dot(normal,up);
  // In the folded return the adjoining lip hides a sector of the
  // hemisphere. A 0.5 D projection rises 0.64 D on each side.
  float recess=smoothstep(.28,.61,-incline);
  diffuseColor.rgb*=1.-recess*(atan(.5/.64)/3.14159265);
  float z=faceUV.y;
  float grit=texture2D(kiln,faceUV.xy*.618).r;
  float slip=texture2D(kiln,faceUV.xy*vec2(.22,.039)).r;
  float stepZ=z*10.+.14*(slip-.58)+.036*sin(faceUV.x*1.72+z*.57);
  float pixel=max(.0001,fwidth(stepZ));
  float resolved=1.-smoothstep(.2,.48,pixel);
  float under=smoothstep(.01,.4,-incline);
  float phase=fract(stepZ);
  float gap=.5-abs(phase-.5);
  float lap=mix(.14,1.-smoothstep(.026,.114,gap),resolved);
  // d[.009 (1-cos(2 pi z / .1))] / dz, projected into the
  // tangent plane. A discontinuity in the bead is a start/stop.
  float roll=-.56549*sin(6.2831853*phase);
  normal=normalize(normal+(up-normal*incline)*resolved*roll);
  float turn=abs(fract((faceUV.x+.38*z)/5.3)-.5)*5.3;
  float weld=1.-smoothstep(.008,.022+fwidth(turn),turn);
  float chip=smoothstep(.69,.88,grit)*smoothstep(9.77,9.96,faceUV.z)*step(faceUV.z,10.);
  float coat=.34*max(0.,incline)+.5*(1.-smoothstep(0.,2.,z));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.124,.121,.114),coat*(.44+.46*grit));
  float stain=smoothstep(.55,.79,slip+.21*(grit-.58))*
    (.24+.46*(1.-smoothstep(0.,3.5,z))+.22*under);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.024,.022),stain);
  diffuseColor.rgb*=(1.-.38*chip)*(1.-(.46+.26*under)*lap)*(1.-.28*resolved*weld);
  // Each diagonal return is the end of a set of extrusions. A shallow
  // chamfer adjoins the seam. Project its gradient onto the inclined
  // face and integrate the narrow recess over the pixel footprint.
  float d=lipRise;
  float width=max(.0001,fwidth(d));
  vec3 tr=clamp((vec3(.122,.076,-.046)-d)/width+.5,0.,1.);
  float bead=tr.x-tr.z;
  vec3 a=cross(dFdy(-vViewPosition),normal);
  vec3 b=cross(normal,dFdx(-vViewPosition));
  vec3 tangent=(a*dFdx(d)+b*dFdy(d))*faceDirection;
  tangent*=inversesqrt(max(1.e-20,dot(tangent,tangent)));
  normal=normalize(normal+tangent*(tr.y-tr.x)*1.08);
  // The lower bead shades the fire-darkened joint.
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.034,.031),bead);
  diffuseColor.rgb*=1.-.43*(tr.y-tr.z);
 }`
