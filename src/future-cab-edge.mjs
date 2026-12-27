import {SUN_RADIUS} from './physics.mjs'
import {Vector3,Matrix3} from 'three'

// The two instrument hoods flank the central graphite brow. Their
// chamfers have vertical edges A and B. The smaller angle from the
// receiver to either edge defines the first ray that can hit a hood.
// Dimensions from the boxes in future-car.body, in vehicle metres.
const ax=1.092-.149/2,by=.395-.663/2,cut=.026
const bx=ax+cut,ay=by+cut,hoodZ=1.297,straight=.117/2-.012
const plate=1.186-.198/2,browZ=1.277,half=.107/2,bevel=.014
const spread=Math.tan(SUN_RADIUS)

// A plane through an upright and the receiver cuts the solar disc
// along a chord. d is its unit normal dotted with the Sun direction.
// Project the plane normal into the tangent plane of the disc first.
function chordOffset(d){
 return Math.max(-1,Math.min(1,d/(spread*Math.sqrt(Math.max(1e-12,1-d*d)))))
}
export function chordLight(d){
 const t=chordOffset(d)
 return .5+(Math.asin(t)+t*Math.sqrt(1-t*t))/Math.PI
}

// Reference for checking both tangencies and the depth guard against
// the assembled vehicle. The GPU uses the same dimensions below.
export function hoodLight(q,sun,gap,pitch,ordinary,far){
 const a=q.x-plate,offset=q.z-browZ,b=Math.max(0,Math.abs(offset)-half+bevel)
 if(gap<=0||Math.abs(a-b)>pitch/4||Math.abs(offset)>half||Math.abs(q.y)>=by)return ordinary
 const u=-sun.x,v=Math.abs(sun.y),y=Math.sign(sun.y)*q.y
 const incidence=b>0?(u+Math.sign(offset)*sun.z)*Math.SQRT1_2:u
 if(u<=spread||v<=spread||incidence<=spread)return ordinary
 const pad=Math.sqrt(8)*pitch/incidence
 if(gap*v<by-y-pad)return ordinary
 const hoodLimit=(q.x-ax+pad)/u
 if(gap>hoodLimit&&(!far||gap*spread/pitch<1.4))return ordinary
 const d1=Math.hypot(ax-q.x,ay-y),d2=Math.hypot(bx-q.x,by-y)
 const na=((ax-q.x)*v+(ay-y)*u)/d1,nb=((bx-q.x)*v+(by-y)*u)/d2
 const h=Math.hypot(u,v),t=(na<nb?d1:d2)/h,d=Math.min(na,nb)
 if(Math.abs(d)*t>Math.max(Math.SQRT2*pitch,t*spread))return ordinary
 if(Math.abs(q.z+t*sun.z-hoodZ)+t*spread/(h-spread)>=straight)return ordinary
 const area=chordLight(d)
 if(gap<=hoodLimit||area===0)return area
 const x=chordOffset(d)
 let total=0,weight=0
 for(let i=0;i<8;i++){
  const a=(1+x)*(i+.5)/8-x,w=Math.sqrt(1-a*a)
  for(const side of [-1,1]){
   total+=w*far(a,w*side/Math.sqrt(3),hoodLimit)
   weight+=w
  }
 }
 return area*total/weight
}

// A rod from the bottom of the moving grip to the fixed steering
// clevis. In the beam plane its straight silhouette consists of two
// parallel edges. Compute the supporting vertex once per pose, using
// the same radius, facet count and radial datum as mesh.rod.
const C=new Vector3(),V=new Vector3(),X=new Vector3(),Y=new Vector3(),N=new Vector3(),R=new Matrix3()
export function projectSpoke(out,stick,fromBeam){
 const D=stick.userData.cabSpoke
 R.copy(fromBeam).transpose()
 C.set(stick.position.x-.06,stick.position.y,stick.position.z-1.45).applyMatrix3(R)
 V.copy(D).normalize().negate()
 X.set(V.y,-V.x,0).normalize()
 Y.crossVectors(V,X)
 X.applyQuaternion(stick.quaternion).applyMatrix3(R)
 Y.applyQuaternion(stick.quaternion).applyMatrix3(R)
 V.copy(D).applyQuaternion(stick.quaternion).applyMatrix3(R)
 N.set(-V.y,V.x,0)
 const step=Math.PI/6,a=step*Math.round(Math.atan2(N.dot(Y),N.dot(X))/step)
 N.copy(X).multiplyScalar(.017*Math.cos(a)).addScaledVector(Y,.017*Math.sin(a))
 out.set(C.x,V.x,N.x,C.y,V.y,N.y,C.z,V.z,N.z)
}

export const cabEdgeShader=pitch=>`
 uniform mat3 cabFromBeam;
 uniform mat3 cabSpoke;
 float cabSegment(float d){
  float x=clamp(d/(${spread}*sqrt(max(1.e-12,1.-d*d))),-1.,1.);
  return .5+(asin(x)+x*sqrt(1.-x*x))/${Math.PI};
 }
 float cabEdge(vec3 r,float gap,float ordinary,vec2 bounded){
  const float slope=${spread};
  vec3 p=cabFromBeam*r+vec3(.06,0.,1.45);
  vec3 L=cabFromBeam[2];
  #ifdef SUIT_CONTACT_SHADOW
   // The driver's 28 mm top tube runs across the back of the seat.
   // For a ray shallower than the upper two 15 degree faces of the
   // dodecagon the top ridge is its exact silhouette. Restrict this
   // test to fabric in front of that tube, clear of both end bends.
   float u=-L.x;
   if(abs(vSuit.y-.94)<.001&&p.x>-.28&&p.x<.08&&abs(p.y-.548)<.23&&
      p.z>1.74&&p.z<1.96&&u>slope&&abs(L.z)+slope<(u-slope)*${Math.tan(Math.PI/12)}){
    vec2 edge=vec2(p.x+.328,1.892-p.z);
    float t=edge.x/u;
    float reach=t*slope/(u-slope);
    float h=t*L.z-edge.y;
    if(abs(p.y+t*L.y-.548)+reach<.22&&abs(h)<.027){
     float open=cabSegment(dot(edge,vec2(L.z,-u))/length(edge));
     // A second shadow can cover the same part of the pack.
     if(gap>t+.05)return min(ordinary,open);
     if(gap>0.&&gap<t-.05)return min(ordinary,open);
     return open;
    }
   }
   return ordinary;
  #else
  if(gap<=0.)return ordinary;
  // On the battery cover, resolve the top edge of the transverse
  // stiffener. Where the outer hexagon crosses the same disc, clip
  // against both. The outer covers pitch in opposite directions.
  // All lengths use the dimensions of fittings() in future-car.
  if(abs(p.z-1.253)<.004&&abs(p.x-1.656)<.33&&abs(L.x)>slope&&L.z>slope){
   float bay=round((p.x-1.656)/.242);
   float offset=p.x-1.656-bay*.242;
   float lid=1.253+.009*bay*(abs(p.y)-.374);
   if(abs(p.z-lid)<${pitch/4}&&abs(offset)<.0805&&abs(abs(p.y)-.374)<.35){
    vec2 edge=vec2(.0805-sign(L.x)*offset,1.262-p.z);
    float u=abs(L.x),t=edge.x/u;
    float reach=t*slope/(u-slope);
    float y=abs(p.y+t*L.y);
    float clearance=min(.3455-abs(y-.375),abs(abs(y-.372)-.313)-.012);
    float d=dot(edge,vec2(L.z,-u))/length(edge);
    // The silhouette of the outer hex head is the vertex 11 mm
    // inboard of its axis when the ray is within 30 degrees of Y.
    // Below its foot the ray must hit the rib before the chamfer.
    float v=abs(L.y),dy=.685-sign(L.y)*p.y;
    if(dy>.1&&dy<.6&&v>.9&&u-slope>.0015*(v+slope)/.0355&&
       .0015*(L.z+slope)<.002*(u-slope)){
     vec2 delta=vec2(edge.x-.0015,dy);
     float margin=1.268-p.z-dy*(L.z+slope)/(v-slope);
     float h=dot(delta,vec2(v,-u))/length(delta);
     if(margin>0.&&abs(h)*dy/v<4.*${pitch}){
      // Along the horizontal diameter, the light left of the end
      // of the rib is clear. The head blocks everything to the
      // right of its own tangent. Between them, integrate only
      // the disc above the chord cut by the top edge of the rib.
      vec2 end=delta+vec2(.0015,.0355);
      vec3 offsets=vec3(h,dot(end,vec2(v,-u))/length(end),d);
      vec3 k=clamp(offsets/
                    (slope*sqrt(max(vec3(1.e-8),1.-offsets*offsets))),-1.,1.);
      float left=min(k.x,k.y),b=k.z;
      float rho=-edge.y*v/(length(edge)*length(L.xy)*sqrt(1.-d*d));
      float side=sqrt(max(1.e-8,1.-rho*rho));
      float reachX=sqrt(1.-b*b)*side;
      vec2 cuts=clamp(-b*rho+vec2(-reachX,reachX),left,k.x);
      vec4 x=vec4(left,cuts,k.x);
      vec4 area=.5+(asin(x)+x*sqrt(max(vec4(0.),1.-x*x)))/${Math.PI};
      float open=area.x+step(rho,b)*(area.y-area.x)+step(-rho,b)*(area.w-area.z)
        +.5*(area.z-area.y)+(cuts.y-cuts.x)*(b+.5*rho*(cuts.x+cuts.y))/(${Math.PI}*side);
      float fade=smoothstep(0.,${pitch},margin)*(1.-smoothstep(2.*${pitch},4.*${pitch},abs(h)*dy/v));
      return mix(ordinary,clamp(open,0.,1.),fade);
     }
    }
    if(clearance>reach&&abs(d)*t<max(2.*${pitch},t*slope)){
     float weight=smoothstep(reach,reach+${pitch},clearance);
     float open=cabSegment(d);
     // At grazing incidence the head may eclipse the disc even
     // after a ray cleared the near edge of this same stiffener.
     float span=.021*abs(L.y)/(u-slope);
     return mix(ordinary,gap>t+.06||clearance<reach+span?min(ordinary,open):open,weight);
    }
   }
  }
  float radius=gap*slope/${pitch};
  // Limit the larger search to the open fraction of the dashboard.
  // A lone outlying sample cannot brighten an already blocked ray.
  if(p.x>.97&&p.x<1.17&&abs(p.y)<.75&&p.z>.85&&p.z<1.36&&radius>2.5){
   float fraction=smoothstep(2.5,3.,radius);
   float wide=mix(bounded.x,min(ordinary,bounded.x),bounded.y);
   ordinary=mix(ordinary,wide,fraction);
  }
  vec3 limb;
  float hoodLimit,d,blend=1.,bevelSide=0.;
  // The flat end of the 24 mm steering clevis is a dodecagon.
  // At a rising angle between 15 and 45 degrees either a lower
  // facet of the end cap or its longitudinal edge limits the disc.
  if(abs(p.x-${ax})<${pitch/4}&&abs(p.z-${hoodZ})<${straight}&&
     p.y>${ay}&&p.y<.188&&L.x< -slope&&L.y>0.&&
     L.z-slope>(L.y+slope)*${Math.tan(Math.PI/12)}&&L.z+slope<L.y-slope){
   float dx=p.x-.778,t=dx/(-L.x);
   vec2 a=p.yz-vec2(.355,1.384),at=a+t*L.yz;
   vec2 k=vec2(at.x<0.?-${Math.sin(Math.PI/12)}:${Math.sin(Math.PI/12)},-${Math.cos(Math.PI/12)});
   float w=dot(a,k)+.024*k.y;
   vec3 tip=normalize(vec3(-w,dx*k));
   vec2 side=vec2(.012,-${.012*Math.sqrt(3)})-a;
   vec3 ridge=normalize(vec3(0.,side.y,-side.x));
   limb=dot(tip,L)>dot(ridge,L)?tip:ridge;
   d=dot(limb,L);
   float inside=min(at.x+.012,.012-.039*L.y/L.x-at.x);
   float reach=t*slope/(-L.x-slope);
   blend=smoothstep(0.,reach,inside)*(1.-smoothstep(${2*pitch},${4*pitch},abs(d)*t));
   if(blend<=0.)return ordinary;
   hoodLimit=t+.05;
  }else{
   float z=p.z-${browZ},rise=max(0.,abs(z)-${half-bevel});
   // Restrict the correction to the exposed face of the brow and its
   // two bevels. All other receivers keep their original visibility.
   if(abs(p.x-${plate}-rise)>${pitch/4}||abs(z)>${half}||abs(p.y)>=${by})return ordinary;
   p.y*=sign(L.y);
   float u=-L.x,v=abs(L.y);
   float incidence=rise>0.?(u+sign(z)*L.z)*${Math.SQRT1_2}:u;
   if(min(min(u,v),incidence)<=slope)return ordinary;
   vec2 A=vec2(${ax},${ay})-p.xy,B=vec2(${bx},${by})-p.xy;
   vec2 cuts=vec2(dot(A,vec2(v,u)),dot(B,vec2(v,u)));
   vec2 dist=vec2(length(A),length(B)),D=cuts/dist;
   float h=length(L.xy),reach=(D.x<D.y?dist.x:dist.y)/h;
   d=min(D.x,D.y);
   float clearance=d*reach-max(${Math.SQRT2*pitch},reach*slope);
   vec3 rod=cabSpoke[1];
   float span=length(rod.xy);
   if(clearance>0.&&span>.082){
    // Exclude the ends hidden by the 24 mm clevis and glove. For
    // the straight section intersect the solar disc with the plane
    // through the receiver and the nearer silhouette edge.
    vec2 axis=rod.xy/span,normal=vec2(-axis.y,axis.x);
    vec3 q=r-cabSpoke[0];
    float side=sign(dot(q.xy,normal));
    q-=side*cabSpoke[2];
    float along=dot(q.xy,axis),across=side*dot(q.xy,normal);
    float t=along*rod.z/span-q.z;
    if(t<=0.)return ordinary;
    float margin=min(along-.024,span-.058-along)-t*slope;
    blend=smoothstep(0.,${pitch},margin)*smoothstep(0.,${pitch},clearance)*
          (1.-smoothstep(${2*pitch},${4*pitch},abs(across)));
    if(blend<=0.)return ordinary;
    vec3 plane=normalize(vec3(side*t*span*normal-across*rod.z*axis,across*span));
    d=plane.z;
    limb=cabFromBeam*plane;
    hoodLimit=t+.05;
   }else{
    // gap is the greatest blocker distance in the depth search. It must
    // fall between the near Y and far X limits of the hood. Allow the
    // 4x4 search's two-cell diagonal projected onto the receiver plane.
    float pad=${Math.sqrt(8)*pitch}/incidence;
    if(gap*v<${by}-p.y-pad)return ordinary;
    hoodLimit=(p.x-${ax}+pad)/u;
    if(gap>hoodLimit&&radius<1.4)return ordinary;
    float t=reach;
    // Outside the support of a bilinear sample and the disc, or if the
    // disc can touch the top or bottom bevel, keep the geometric map.
    if(abs(d)*t>max(${Math.SQRT2*pitch},t*slope)||
       abs(p.z+t*L.z-${hoodZ})+t*slope/(h-slope)>=${straight})return ordinary;
    vec2 Q=D.x<D.y?A:B;
    limb=vec3(-Q.y,Q.x*sign(L.y),0.);
   }
   bevelSide=rise>0.?sign(z):0.;
  }
  float x=clamp(d/(slope*sqrt(max(1.e-12,1.-d*d))),-1.,1.);
  float area=.5+(asin(x)+x*sqrt(1.-x*x))/${Math.PI};
  if(gap<=hoodLimit||area==0.)return mix(ordinary,area,blend);
  // A second object can overlap the hood. Integrate its coverage only
  // across the part of the solar disc that clears the nearer edge.
  // Eight strips normal to the edge, two Gauss points along each chord.
  vec2 axis=normalize((limb*cabFromBeam).xy);
  vec2 ortho=vec2(-axis.y,axis.x);
  vec2 centre=r.xy/${pitch}+vec2(textureSize(cabDepth,0))*.5-.5;
  vec3 face=vec3(-1.,0.,bevelSide)*cabFromBeam;
  vec2 rate=${pitch}*face.xy/face.z;
  float lit=0.,weight=0.;
  for(int i=0;i<sunSamples.w;i++){
   float a=mix(-x,1.,(float(i)+.5)/8.),w=sqrt(1.-a*a);
   for(int j=0;j<2;j++){
    vec2 uv=centre+radius*(a*axis+(j==0?1.:-1.)*w*ortho/sqrt(3.));
    ivec2 k=ivec2(floor(uv));
    vec2 rem=fract(uv),s=vec2(k)-centre;
    vec4 g=vec4(cabGap(k,s,4.-r.z,rate),
     cabGap(k+ivec2(1,0),s+vec2(1.,0.),4.-r.z,rate),
     cabGap(k+ivec2(0,1),s+vec2(0.,1.),4.-r.z,rate),
     cabGap(k+1,s+1.,4.-r.z,rate));
    vec4 open=step(g,vec4(hoodLimit));
    lit+=w*mix(mix(open.x,open.y,rem.x),mix(open.z,open.w,rem.x),rem.y);
    weight+=w;
   }
  }
  return mix(ordinary,area*lit/max(weight,1.e-6),blend);
  #endif
 }
`
