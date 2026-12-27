import {axis,diffusers} from './future-airlock-spec.mjs'
import {SENSOR} from './exposure.mjs'

// Two 73 mm Lambertian strips share a single 16000 lm fixture.
export const whiteNits=16000/(2*Math.PI*diffusers.length*.073),amberNits=3900

// Only the starboard emergency circuit operates in vacuum. Locate the
// emitting face, rather than the centre of the aluminium housing.
export const liveOptics=[[-8,-1],[0,-1],[8,-1]].map(([x,s])=>{
 const a=diffusers.angles[s<0?1:0]
 const r=4-diffusers.inset-.033/2,y=s*Math.cos(a),z=Math.sin(a)
 return {x,s,a,at:[x,r*y,axis+r*z],normal:[0,-y,-z]}
})

const vectors=key=>'vec3[3]('+liveOptics.map(q=>'vec3('+q[key].map(x=>x.toFixed(6)).join()+')').join()+')'

// The two strips form a finite emitter in reflection. Integrate the
// angular filter over its apparent rectangle on the ray's tangent plane.
// The projected area falls with incidence and inverse square distance.
export const stripImage=`
 vec3 stripImage(vec3 p,vec3 ray,vec2 spread,vec3 visible){
  const vec3 centres[3]=${vectors('at')};
  const vec3 fronts[3]=${vectors('normal')};
  float sum=0.;
  for(int i=0;i<3;i++){
   vec3 delta=centres[i]-p;
   float inv=inversesqrt(max(.0001,dot(delta,delta)));
   vec3 axis=delta*inv;
   float seen=dot(ray,axis),face=-dot(fronts[i],axis);
   if(seen<=0.||face<=0.)continue;
   float across=max(.001,length(axis.yz));
   vec3 v=vec3(0.,axis.z,-axis.y)/across;
   vec2 off=vec2(dot(ray,cross(v,axis)),dot(ray,v))/seen;
   vec2 size=inv*vec2(${diffusers.length/2}*across,.0365*face/across);
   float separation=.051*inv*face/across;
   off.y-=separation;
   vec2 fraction=smoothstep(-spread,spread,size-off)-smoothstep(-spread,spread,-size-off);
   off.y+=2.*separation;
   float second=smoothstep(-spread.y,spread.y,size.y-off.y)-smoothstep(-spread.y,spread.y,-size.y-off.y);
   sum+=fraction.x*(fraction.y+second)*visible[i];
  }
  return vec3(1.)*${(whiteNits*SENSOR/136000).toFixed(7)}*sum;
 }
`
