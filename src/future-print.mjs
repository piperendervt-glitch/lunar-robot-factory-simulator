// Continuous runs of fused regolith on the two barrels and end caps.
// Half diamonds share vertices at each chart boundary. Every other
// course starts on a long diagonal instead of on the centre of a face.
import {printDepth} from './future-print-spec.mjs'

const {min,max,abs,round,ceil,PI,cos,sin}=Math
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
// Calibrate the carriage on the first residence. It makes 11 passes
// along the 30 m barrel, nine around an 8 m end and 13 half courses
// from spring line to crown. Cut the stock at the boundaries instead
// of stretching the pitch to fill a larger or smaller building.
export const plateWidth=(_,cap=false)=>cap?8*PI/9:30/11
const wallStep=1,roofStep=4*PI/13
export function printedSkin(out,p,coarse=false){
 const {radius:r,wall:w,length,opening,hub}=p
 const half=length/2-r,developed=w+r*PI/2
 const hall=r===23,depth=hall?printDepth.hall:hub?printDepth.hub:p.store?printDepth.store:p.diameter?printDepth.farm:printDepth.home
 const baseRadius=r-(hub?0:.15),roofScale=hub?1.26/r:1
 const below=round(w/wallStep),above=round(PI*r/(2*roofStep)),rows=below+above
 function course(j){
  if(!j||j===rows)return j?developed:0
  return w+(j-below)*(j<=below?wallStep:roofStep)
 }
 let count=0
 for(const cap of [false,true])for(const sign of [-1,1]){
  if(!cap&&hub)continue
  const width=plateWidth(p,cap),extent=cap?PI*r:2*half,columns=ceil(extent/width)
  const front=cap&&sign<0&&opening,flip=cap?sign>0:sign<0
  const partial=p.building&&!cap&&sign<0
  function point(i,j,lap=0,top=false){
   const u=max(-extent/2,min(extent/2,(i-columns*.5)*width)),height=course(j)
   const rise=height-course(max(0,j-2))
   const taper=cos(max(0,height-w)/r)
   const deck=hall&&front&&abs(u/r)<1.1?
    min(1,.26+.14*abs(height-w-13),.32+1.6*abs(u/r-.52)):1
   const edge=partial?printEdge(p,u)-height:1
   const neck=hub&&height>=w?.35:1
   const retreat=taper*taper*(r===8?.6+.4*taper:1)
   // Retain the full reach of the two reinforced footing courses.
   // Above them, spread part of the hall stock into a continuous
   // 255 mm bed so a smaller panel needs only a 450 mm return.
   // Bed and return taper together to meet the crown and ladder.
   const bed=hall&&j?.255*retreat*deck:0
   const projection=hall?(j<3?depth-.255:.45):p.store&&j>=3?.265:depth
   // Finish the crown flush where a foreshortened lip would project
   // less than one layer. Avoid needle triangles at the pole.
   const reach=j>0&&j<rows-1&&projection*retreat>.025?
    projection*retreat*deck*neck*min(1,max(0,edge)):0
   // One station on the meridian has three successive points: the
   // flush upper tip, the shared side and the projecting lower tip.
   // Each half of the return rises 0.64 D while extending 0.5 D.
   // The distant triangles meet on the mid-surface. Keep the original
   // face slopes for lighting and interpolate the distance to the
   // lower seam in units of extrusion depth for the return normal.
   if(coarse){
    const R=baseRadius+bed+reach*.5,d=R*taper
    const z=min(w,height)+R*sin(max(0,height-w)/r)*roofScale
    const x=cap?d*sin(u/r):sign*d,y=cap?sign*(half+d*cos(u/r)):u
    const seam=lap<0?rise/max(.022,reach):0
    const h=height+.64*lap*reach/neck,angle=max(0,h-w)/r
    const outer=R+.5*lap*reach,t=outer*cos(angle)
    return [x,y,z,12+seam,u,z,edge,cap?t*sin(u/r):sign*t,cap?sign*(half+t*cos(u/r)):u,min(w,h)+outer*sin(angle)*roofScale,0,0,0,top?rise:0]
   }
   const h=height+.64*lap*reach/neck,a=max(0,h-w)/r
   const peak=(1+lap)*.5,R=baseRadius+bed+reach*peak,d=R*cos(a)
   const z=min(w,h)+R*sin(a)*roofScale
   const x=cap?d*sin(u/r):sign*d,y=cap?sign*(half+d*cos(u/r)):u
   // Signed distance along the rise from the projecting diagonal.
   // Interpolate it through the cuts around the lock and the hoist.
   // Keep the carriage indices through the cuts too. Four shorter
   // infill runs meet on the face of each full-size perimeter.
   return [x,y,z,9+peak,u,z,edge+height-h,top?rise-1.28*reach:lap>0?0:-.64*reach,i,j*.5]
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
   // Pairs of lifts share one firing batch. An additional variation
   // between charges breaks the long diagonals of a sinusoidal tint.
   const charge=471.19*sin(17.73*i+13.61*j+sign+(cap?1:0))
   const tone=.105+.0032*(2*(charge-Math.floor(charge))-1)+.001*cos(2.11*Math.floor(j/2))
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

// The feedstock tint is measured before firing. Model the fused skin
// as a glass interface (F0=.04) over a dark, absorbing body. The
// clear and cloudy ends of the firing range return ~6 and 9% in all.
// The same charge distribution goes into the diffuse return survey.
export const firedBody=tint=>{
 const cool=Math.min(1,Math.max(0,(tint-.1008)/.0084))
 return .0225+.025*cool*cool*(3-2*cool)
}
// The printer's two diagonal coordinates each advance one unit
// over one pitch. Keep the firing tint luminance-neutral on the
// ceramic stock, whose RGB weights are (1, .988, .973).
export const printStock={
 tint:[.037,(.041*.973*.0722-.037*.2126)/(.988*.7152),-.041],
 packedWidth:.048,
 ripplePitch:16*.025,
 rippleHeight:.005
}
// Cosine integral at the bottom centre of an infinitely long slot.
// The opposite lips subtend +/- atan(width/(2*depth)). For a single
// lip only one half of the obscured sector disappears.
export const slotView=(width,depth)=>width/Math.hypot(width,2*depth)
const liftDepth=.46*(.088-.0375),beadDepth=.78*(.069-.038)
const packedWidth=printStock.packedWidth/Math.hypot(1/plateWidth(),.5)
// The 25 mm extrusions have a 3 mm crown-to-groove depth. Resolve
// the rolled normal only above Nyquist. Integrate the dark joint and
// its visibility from the adjacent lips even at several runs per pixel.
export const printedFinish=`
 float printAccess=1.,printLoose=0.,printShade=0.;
 if(faceUV.z>=8.99){
  vec3 up=viewMatrix[2].xyz;
  float cool=clamp((vColor.r-.1008)/.0084,0.,1.);
  float body=.0225+.025*cool*cool*(3.-2.*cool);
  if(vColor.r<.1007)body=.018;
  diffuseColor.rgb*=body/vColor.r;
  // A stronger firing leaves a warmer, iron-rich glass. The three
  // fractional changes cancel in luminance on the stock (1,.988,.973).
  // Keep the same charge on both triangles and at both distances.
  float charge=step(.1007,vColor.r)*(1.-2.*cool);
  diffuseColor.rgb+=diffuseColor.rgb*vec3(${printStock.tint})*charge;
  roughnessFactor=clamp(.32+.21*cool+.3*(roughnessFactor-.92),.24,.58);
  float seamPixel=max(.0001,fwidth(faceUV.z));
  if(faceUV.z>11.99){
   float h=faceUV.z-12.;
   float fold=clamp((.64-h)/seamPixel+.5,0.,1.)-clamp(-h/seamPixel+.5,0.,1.);
   if(dot(lipNormal,lipNormal)>.5){
    normal=normalize(mix(normal,lipNormal*faceDirection,fold));
    // A recessed bead at the joint is in contact with both lips.
    // Filter its footprint just like the individual 25 mm runs.
    float joint=clamp((.18-h)/seamPixel+.5,0.,1.)-clamp(-h/seamPixel+.5,0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004,.0038,.0036),joint);
    printLoose=joint;
   }
  }
  float incline=dot(normal,up);
  // In the folded return the adjoining lip hides a sector of the
  // hemisphere. A 0.5 D projection rises 0.64 D on each side.
  float recess=smoothstep(.28,.61,-incline);
  printAccess-=recess*${.5*(1-slotView(1.28,.5))};
  float z=faceUV.y;
  float grit=texture2D(kiln,faceUV.xy*.618).r;
  float slip=texture2D(kiln,faceUV.xy*vec2(.22,.039)).r;
  float stepZ=z*40.+.24*(slip-.58)+.067*sin(faceUV.x*1.72+z*.57);
  float pixel=max(abs(dFdx(stepZ)),abs(dFdy(stepZ)));
  // Fine relief is legible in raking light. A slope s can cross
  // the solar terminator when |N.L| <= s/sqrt(1+s*s). Fade the
  // resolved part into its mean away from that range.
  float grazing=0.;
  #if NUM_DIR_LIGHTS > 0
   grazing=1.-smoothstep(.09,.353,abs(dot(normal,directionalLights[0].direction)));
  #endif
  float resolved=grazing*(1.-smoothstep(.32,.5,pixel));
  float under=smoothstep(.01,.4,-incline);
  float phase=fract(stepZ);
  float gap=.5-abs(phase-.5);
  float lap=mix(.14,1.-smoothstep(.026,.114,gap),resolved);
  // d[.0015 (1-cos(2 pi z / .025))] / dz, projected into the
  // tangent plane. A discontinuity in the bead is a start/stop.
  float roll=-.37699*sin(6.2831853*phase);
  // Each four-bead course ends with a 3 mm shoulder. This profile
  // resolves even when one fine run fits within a single pixel.
  float courses=grazing*(1.-smoothstep(1.,2.,pixel));
  float shoulder=fract(stepZ*.25);
  float cut=mix(.12,1.-smoothstep(.016,.104,min(shoulder,1.-shoulder)),courses);
  // One consolidated band after 64 passes. Integrate the recessed
  // 75 mm joint and its two bevels over each pixel in wall space.
  float span=max(.0001,fwidth(z));
  float lift=mod(z+.011*(slip-.58),1.6)-.8;
  vec4 ends=clamp((vec4(.088,.0375,-.0375,-.088)-lift)/span+.5,0.,1.);
  float joint=ends.y-ends.z;
  float bevel=(ends.x-ends.y)-(ends.z-ends.w);
  // Only the strip hidden by the raised lip loses sunlight. Project
  // its physical rise along the solar ray into the receiver's z chart.
  #if NUM_DIR_LIGHTS > 0
   vec3 ray=directionalLights[0].direction;
   float mu=dot(normal,ray);
   float reach=clamp(${liftDepth}*dot(ray,up-normal*incline)/max(.001,mu),-.075,.075);
   float border=.0375*sign(reach)-lift;
   printShade=abs(clamp(border/span+.5,0.,1.)-clamp((border-reach)/span+.5,0.,1.));
  #endif
  printAccess*=mix(1.,${slotView(.075,liftDepth)},joint);
  // After sixteen passes a wider pressure ripple survives when
  // individual beads fall below Nyquist. Amplitude 5 mm, pitch 400 mm.
  float ripple=grazing*(1.-smoothstep(5.,8.,pixel))*
    sin(${2*PI*.025/printStock.ripplePitch}*stepZ+1.8*(slip-.58));
  normal=normalize(normal+(up-normal*incline)*
   (resolved*roll-.09425*courses*sin(6.2831853*shoulder)
    -${2*PI*printStock.rippleHeight/printStock.ripplePitch}*ripple-.46*bevel));
  float turn=abs(fract((faceUV.x+.38*z)/5.3)-.5)*5.3;
  float weld=1.-smoothstep(.008,.022+fwidth(turn),turn);
  float chip=smoothstep(.69,.88,grit)*smoothstep(9.77,9.96,faceUV.z)*step(faceUV.z,10.);
  float fines=texture2D(kiln,faceUV.xy*vec2(.061,.163)).r;
  // At the wall's viewing distance the two filtered fields have
  // standard deviations near .055 and .04. Let the irregular top
  // of the throw vary by about 100 mm instead of one fine bead.
  float foot=z-1.8*(fines-.58)-.48*(grit-.58);
  float base=1.-smoothstep(.32,2.,foot);
  // Long heat marks follow the print head. A second, finer field
  // marks the exposed glass where the weak surface has spalled.
  float crust=smoothstep(.48,.76,slip+.29*(grit-.58)+.08*(shoulder-.5)*courses);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.049,.045,.040),.41*crust);
  roughnessFactor=mix(roughnessFactor,.59,.52*crust);
  float coat=.19*max(0.,incline)+.11*base;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.124,.121,.114),coat*smoothstep(.50,.74,grit));
  float splash=base*smoothstep(.41,.67,fines+.37*(grit-.58)+.21*under);
  // Powder settles on the upturned toes, thinning towards the
  // underside of each return. Its rough surface covers the glaze.
  float powder=clamp(.45*base+.44*splash+.38*base*incline,0.,1.);
  float loose=smoothstep(.535,.638,mix(fines,grit,.4)+.032*incline);
  vec3 soil=mix(vec3(.022,.019,.016),vec3(.077,.071,.061),loose);
  diffuseColor.rgb=mix(diffuseColor.rgb,soil,powder);
  roughnessFactor=mix(roughnessFactor,.94,powder);
  float stain=smoothstep(.55,.79,slip+.21*(grit-.58))*
    (.24+.46*base+.22*under);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.008,.007),stain);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.003,.0028,.0026),joint);
  // The chipped surface and fused stringers are two materials. The
  // foot of the joint receives a rough mixture of glass and fines.
  float glassLoss=max(max(.38*chip,(.31+.21*under)*lap),max(.28*courses*weld,.31*cut));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.008,.007),glassLoss);
  // Each diagonal return is the end of a set of extrusions. A shallow
  // chamfer adjoins the seam. Project its gradient onto the inclined
  // face and integrate the narrow recess over the pixel footprint.
  float d=lipRise;
  float width=max(.0001,fwidth(d));
  vec3 tr=clamp((vec3(.069,.038,-.022)-d)/width+.5,0.,1.);
  float bead=tr.x-tr.z;
  vec3 a=cross(dFdy(-vViewPosition),normal);
  vec3 b=cross(normal,dFdx(-vViewPosition));
  vec3 tangent=(a*dFdx(d)+b*dFdy(d))*faceDirection;
  tangent*=inversesqrt(max(1.e-20,dot(tangent,tangent)));
  normal=normalize(normal+tangent*(tr.y-tr.x)*.78);
  // In the full mesh the return is already solid. Its spare normal
  // field carries the two tool coordinates. Integrate the shallow
  // infill grooves across the two diagonals of the same panel.
  float packing=0.;
  if(faceUV.z<11.&&lipNormal.z>.5){
   vec2 run=lipNormal.xx+vec2(1.,-1.)*lipNormal.yy;
   vec2 dx=dFdx(run),dy=dFdy(run);
   vec2 px=max(vec2(.0001),abs(dx)+abs(dy));
   vec2 s=fract(run+.5)-.5;
   // Integer carriage lines are the existing half-size infill.
   // Half-integers are the actual panel edges. The recessed bead
   // is packed with sintered fines, 2.4% of a pitch either side.
   vec2 rim=.5-abs(s);
   float halfWidth=${printStock.packedWidth*.5};
   vec2 cover=clamp((halfWidth-rim)/px+.5,0.,1.)-clamp((-halfWidth-rim)/px+.5,0.,1.);
   packing=max(cover.x,cover.y);
   vec2 groove=clamp((.010-abs(s))/px+.5,0.,1.)-clamp((-.010-abs(s))/px+.5,0.,1.);
   vec2 side=clamp((.031-abs(s))/px+.5,0.,1.)-clamp((.010-abs(s))/px+.5,0.,1.);
   vec2 detail=1.-smoothstep(vec2(.04),vec2(.115),px);
   float seam=max(groove.x,groove.y);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.005,.004),seam);
   printLoose=max(printLoose,seam);
   // A 16 mm rolled shoulder in the outer half-joint turns down
   // into the packing. It slopes opposite to the inner groove.
   vec2 eased=clamp((2.*halfWidth-rim)/px+.5,0.,1.)-
              clamp((halfWidth-rim)/px+.5,0.,1.);
   vec2 slope=(.28*side-.41*eased)*detail*sign(s);
   vec3 grad=(a*dot(dx,slope)+b*dot(dy,slope))*faceDirection;
   grad*=inversesqrt(max(1.e-20,dot(grad,grad)));
   normal=normalize(normal-grad*max(abs(slope.x),abs(slope.y)));
  }
  // A broken glass layer leaves granular packing instead of a second
  // mirror across the gap. Integrate the exposed fraction before GGX.
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004,.0038,.0035),bead);
  printAccess*=mix(1.,${slotView(.091,beadDepth)},bead)*mix(1.,${slotView(packedWidth,.016)},packing);
  // Granular fill sits below the two lips. Dark interstices are
  // progressively clogged by thrown fines towards the base.
  vec3 filler=mix(vec3(.003,.0028,.0026),vec3(.016,.014,.012),
    clamp(powder*loose+.34*crust+.16*grit,0.,1.));
  diffuseColor.rgb=mix(diffuseColor.rgb,filler,packing);
  // The hotter parts of a run still carry a fused film inside the
  // packed joint. Model half the bed as exposed fines and let flakes
  // of the same heat crust break through the other half.
  float granular=.5+.5*crust;
  printLoose=max(powder,granular*max(printLoose,max(max(packing,joint),bead)));
  roughnessFactor=mix(roughnessFactor,.84,printLoose);
 }`
