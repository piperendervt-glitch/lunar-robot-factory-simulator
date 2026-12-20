// Fixed seeds in part space. Values are surface finish, never cuts in a
// collision shape. The wrap is exact, including both gradient channels.
import * as T from 'three'
import {clamp} from './physics.mjs'
import {coverage} from './deposition.mjs'

export const crease=(first,second)=>clamp(1-(second-first)*5)**2
export const pit=(distance,radius)=>clamp(1-(distance/radius)**2)**2
export const useByte=usage=>Math.round(255*clamp(usage||0))
// Do not mark unused spare hardware as scuffed by environmental damage.
export const scuff=part=>part?.used>0?Math.sqrt(clamp(part.wear)):0
export function settledDust(g,tau){
 const d=g.attributes.dust,amount=Math.fround(coverage(tau||0))
 if(d.array[0]===amount)return
 d.array.fill(amount)
 d.needsUpdate=true
}

// Jittered, periodic feature sites. The two closest distances provide
// closed, tapering creases in the foil. Pores use only the nearest site.
function sites(count,seed){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const n=count*count,xs=new Float32Array(n),ys=new Float32Array(n),radius=new Float32Array(n)
 for(let i=0;i<n;i++){
  xs[i]=.1+.8*random()
  ys[i]=.1+.8*random()
  radius[i]=.075+.31*random()**3
 }
 return (u,v,pores=false)=>{
  const x=u*count,y=v*count,i=Math.floor(x),j=Math.floor(y)
  let a=10,b=10,r
  for(let t=j-1;t<=j+1;t++)for(let s=i-1;s<=i+1;s++){
   const k=(t+count)%count*count+(s+count)%count
   const d=(s+xs[k]-x)**2+(t+ys[k]-y)**2
   if(d<a){b=a;a=d;r=radius[k]}
   else if(d<b)b=d
  }
  return pores?pit(Math.sqrt(a),r):crease(Math.sqrt(a),Math.sqrt(b))
 }
}
export function microMap(n){
 const bytes=new Uint8ClampedArray(4*n*n),h=new Float32Array(n*n)
 const large=sites(9,219),small=sites(23,101),pores=sites(43,314)
 const at=(i,j)=>(j+n)%n*n+(i+n)%n
 let seed=137
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=i/n,v=j/n,k=at(i,j)
  h[k]=large(u,v)+.42*small(u,v)
  bytes[4*k+2]=((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24)
  bytes[4*k+3]=255*pores(u,v,true)
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=4*at(i,j)
  bytes[k]=128+.61*n*(h[at(i-1,j)]-h[at(i+1,j)])
  bytes[k+1]=128+.61*n*(h[at(i,j-1)]-h[at(i,j+1)])
 }
 const map=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 return map
}

// Staggered firing bands and contraction grooves follow the build Z axis.
// Use a tilted second projection so neighbouring ribs don't repeat the
// same chipped surface. Mip filtering suppresses subpixel cavities.
export const ceramicPaint=`
 vec2 faceUV=abs(vAxis.z)>.707?vStone.xy:(abs(vAxis.y)>abs(vAxis.x)?vStone.xz:vStone.yz);
 vec2 coord=faceUV+vec2(.42,-.38)*dot(abs(vAxis),vStone);
 vec2 warp=vec2(texture(uMicro,coord*.083).b,texture(uMicro,coord*.107+.19).b)-.5;
 vec4 a=texture(uMicro,coord*3.1+.012*warp);
 vec4 b=texture(uMicro,mat2(7.,-5.,5.,7.)*coord+.02*warp);
 float temper=texture(uMicro,coord*.032).b;
 float mottling=texture(uMicro,coord*.17).b;
 float upright=1.-abs(vAxis.z);
 float nearby=1.-smoothstep(.002,.012,length(fwidth(vStone)));
 float wave=sin(880.*vStone.z+.68*mottling+.8*temper);
 float seam=pow(.5+.5*wave,6.)*upright*nearby;
 float pits=min(1.,a.a+.72*b.a);
 float grit=a.b+.55*b.b-.775;
 float stone=(1.-step(.01,vSurf.x))*(1.-coating);
 float bake=clamp(.58*temper+.42*mottling,0.,1.);
 basePaint.rgb*=mix(vec3(1.),mix(vec3(.34,.38,.43),vec3(.81,.85,.90),bake)*
   (1.+.41*grit-.68*pits-.17*seam+.20*(mottling-.5)),stone);
 basePaint.a=mix(basePaint.a,clamp(.95-.24*bake+.16*pits+.11*grit,.55,1.),stone);
 float relief=stone*(.00029*grit-.00112*pits-.00045*seam);
`

// Screen-space height gradient in the moving tangent plane, using the
// unmodified world scale. The sign of det changes on a reversed triangle.
export const ceramicNormal=`
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec3 r1=cross(dy,normal),r2=cross(normal,dx);
 float det=dot(dx,r1);
 vec3 slope=(r1*dFdx(relief)+r2*dFdy(relief))*sign(det)/max(1.e-12,abs(det));
 normal=normalize(normal-slope/max(1.,length(slope)*1.35));
`

// The live component fraction is already a wear prediction in the
// reliability model. Preserve it across views without another clock.
export function useFinish(g,wear,heat=0){
 if(!g.userData.detailed)return
 const attr=g.attributes.finish,x=useByte(wear),y=useByte(heat)
 if(attr.array[1]===x&&attr.array[2]===y)return
 for(let j=0;j<attr.array.length;j+=3){
  attr.array[j+1]=x
  attr.array[j+2]=y
 }
 attr.needsUpdate=true
}
