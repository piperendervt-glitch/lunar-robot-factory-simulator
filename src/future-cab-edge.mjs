import {SUN_RADIUS} from './physics.mjs'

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

export const cabEdgeShader=pitch=>`
 uniform mat3 cabFromBeam;
 float cabEdge(vec3 r,float gap,float ordinary){
  if(gap<=0.)return ordinary;
  const float slope=${spread};
  vec3 p=cabFromBeam*r+vec3(.06,0.,1.45);
  float z=p.z-${browZ},rise=max(0.,abs(z)-${half-bevel});
  // Restrict the correction to the exposed face of the brow and its
  // two bevels. All other receivers keep their original visibility.
  if(abs(p.x-${plate}-rise)>${pitch/4}||abs(z)>${half}||abs(p.y)>=${by})return ordinary;
  vec3 L=cabFromBeam[2];
  p.y*=sign(L.y);
  float u=-L.x,v=abs(L.y);
  float incidence=rise>0.?(u+sign(z)*L.z)*${Math.SQRT1_2}:u;
  if(min(min(u,v),incidence)<=slope)return ordinary;
  // gap is the greatest blocker distance in the depth search. It must
  // fall between the near Y and far X limits of the hood. Allow the
  // 4x4 search's two-cell diagonal projected onto the receiver plane.
  float pad=${Math.sqrt(8)*pitch}/incidence;
  if(gap*v<${by}-p.y-pad)return ordinary;
  float hoodLimit=(p.x-${ax}+pad)/u;
  float radius=gap*slope/${pitch};
  if(gap>hoodLimit&&radius<1.4)return ordinary;
  vec2 A=vec2(${ax},${ay})-p.xy,B=vec2(${bx},${by})-p.xy;
  vec2 dist=vec2(length(A),length(B));
  vec2 D=vec2(dot(A,vec2(v,u)),dot(B,vec2(v,u)))/dist;
  float h=length(L.xy),t=(D.x<D.y?dist.x:dist.y)/h;
  float d=min(D.x,D.y);
  // Outside the support of a bilinear sample and the disc, or if the
  // disc can touch the top or bottom bevel, keep the geometric map.
  if(abs(d)*t>max(${Math.SQRT2*pitch},t*slope)||
     abs(p.z+t*L.z-${hoodZ})+t*slope/(h-slope)>=${straight})return ordinary;
  float x=clamp(d/(slope*sqrt(max(1.e-12,1.-d*d))),-1.,1.);
  float area=.5+(asin(x)+x*sqrt(1.-x*x))/${Math.PI};
  if(gap<=hoodLimit||area==0.)return area;
  // A second object can overlap the hood. Integrate its coverage only
  // across the part of the solar disc that clears the nearer edge.
  // Eight strips normal to the edge, two Gauss points along each chord.
  vec2 Q=D.x<D.y?A:B;
  vec2 axis=normalize((vec3(-Q.y,Q.x*sign(L.y),0.)*cabFromBeam).xy);
  vec2 ortho=vec2(-axis.y,axis.x);
  vec2 centre=r.xy/${pitch}+vec2(textureSize(cabDepth,0))*.5-.5;
  vec3 face=vec3(-1.,0.,rise>0.?sign(z):0.)*cabFromBeam;
  vec2 rate=${pitch}*face.xy/face.z;
  float lit=0.,weight=0.;
  for(int i=0;i<8;i++){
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
  return area*lit/max(weight,1.e-6);
 }
`
