import {SUN_RADIUS} from './physics.mjs'
import {N,indexAt} from './ground-grid.mjs'

// Loose fines partially screen steep fractures from the grazing beam.
// Compare their disk response with a dusty bed of 0.08 rad rms slope,
// retaining a smaller contribution from bare mineral. Never brighten a
// dark facet. Tag both the scanned and procedural blocks as regolith.
export function stoneResponse(source){
 return source.replace('reflectedLight.directDiffuse += directLight.color *',`
   float above=dot(directLight.direction,viewMatrix[2].xyz);
   float eyeHeight=max(.0,dot(geometryViewDir,viewMatrix[2].xyz));
   float fineNL=.5*(above+sqrt(above*above+.0064));
   float cover=2.*fineNL/max(.0001,fineNL+eyeHeight)*surge*hiding;
   disk=mix(disk,min(disk,cover),.87*smoothstep(.07,.28,eyeHeight));
   $&`).replace('#include <dithering_fragment>', '$&\nif(gl_FragColor.a==1.)gl_FragColor.a=.5;')
}

// The shadow projection becomes ill-conditioned where the ray just
// skims a bank. Find the visible fraction of the disc from the surveyed
// heights too. This covers the central 32 m with a 12 m up-sun margin.
export const horizonSize=65
export function bankHorizon(sun){
 const radius=Math.tan(SUN_RADIUS),pitch=.5,steps=24
 const half=(horizonSize-1)/2,pad=half+steps+1,width=pad*2+1
 const h=new Float32Array(width*width)
 const axis=Int32Array.from({length:width},(_,i)=>(N-1)/2+indexAt((i-pad)*pitch,true))
 const direction=Math.hypot(sun.x,sun.y),slope=sun.z/direction
 const rays=[]
 for(let i=1;i<=steps;i++){
  const x=i*sun.x/direction,y=-i*sun.y/direction
  const a=Math.floor(x),b=Math.floor(y)
  rays.push({offset:a+b*width,u:x-a,v:y-b,inverse:1/(pitch*i)})
 }
 return (base,mask)=>{
  // 50 cm is an exact multiple of both near intervals. Wheel marks
  // and individual rocks remain in the ordinary shadow map.
  for(let j=0;j<width;j++)for(let i=0;i<width;i++)h[j*width+i]=base[axis[j]*N+axis[i]]
  for(let j=0;j<horizonSize;j++)for(let i=0;i<horizonSize;i++){
   const k=(j+pad-half)*width+i+pad-half,z=h[k]
   let gap=radius
   for(const {offset,u,v,inverse} of rays){
    const a=k+offset
    const near=h[a]+u*(h[a+1]-h[a]),far=h[a+width]+u*(h[a+width+1]-h[a+width])
    gap=Math.min(gap,slope-(near+(far-near)*v-z)*inverse)
    if(gap<=-radius)break
   }
   const f=gap/radius
   const visible=f>=1?1:f<=-1?0:.5+(Math.asin(f)+f*Math.sqrt(1-f*f))/Math.PI
   mask[j*horizonSize+i]=Math.round(255*visible)
  }
 }
}
