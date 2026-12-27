import {SUN_RADIUS} from './physics.mjs'
import {N,indexAt} from './ground-grid.mjs'

// First bounce from actual opposing fractures. Each depth texel in
// light space gives the first sunlit face, with area already projected
// onto the solar beam. Four 5 cm patches subtend a 10 cm clod. Reject
// the up-sun blocker and surfaces beyond the immediate neighbourhood.
export function clodReturn(depth,normal){
 let light=0
 for(let i=0;i<4;i++){
  const x=i%2===0?-.025:.025,y=i<2?.025:.075,d=depth[i]
  const r2=x*x+y*y+d*d
  const view=Math.max(0,normal[0]*x+normal[1]*y-normal[2]*d)*Math.max(0,d)/r2
  const t=Math.max(0,Math.min(1,(d-.24)/.18))
  light+=view*.0025/(Math.PI*r2+.0025)*(1-t*t*(3-2*t))
 }
 return .12*light
}
export const clodLight=`
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS >= 2
  vec3 beam=directLight.direction*mat3(viewMatrix);
  vec3 here=vDirectionalShadowCoord[0].xyz;
  if(sunDisk.w>=2.&&beam.z>0.&&max(abs(here.x-.5),abs(here.y-.5))<.485
      &&directLight.color.r<directionalLight.color.r){
   vec3 across=normalize(vec3(-beam.y,beam.x,0.));
   vec3 receiving=(geometryNormal*mat3(viewMatrix))*mat3(across,cross(beam,across),beam);
   float reflected=0.;
   for(int i=0;i<4;i++){
    vec2 tap=vec2(i%2==0?-.025:.025,i<2?.025:.075);
    float d=-blockerGap(directionalShadowMap[0],here,tap/vec2(32.,18.));
    vec3 ray=vec3(tap,-d);
    float r2=dot(ray,ray);
    float view=max(0.,dot(receiving,ray))*max(0.,d)/r2;
    reflected+=view*.0025/(3.14159*r2+.0025)*(1.-smoothstep(.24,.42,d));
   }
   reflectedLight.indirectDiffuse+=(directionalLight.color-directLight.color)*
     material.diffuseColor*(.12*reflected*RECIPROCAL_PI);
  }
 #endif
`

// Loose fines partially screen a fracture at its foot. Above that
// layer use the geometric facet to bound the finer optical grains,
// including the sunward wall of a clod at shallow incidence.
export function stoneResponse(source){
 return source.replace('directLight.color=min(directLight.color,directionalLight.color*soilSun);',clodLight+'$&')
  .replace('reflectedLight.directDiffuse += directLight.color *',`
   float above=dot(directLight.direction,viewMatrix[2].xyz);
   ${source.includes('varying vec3 vBed;')?`
    float crust=dot(directLight.direction,normalize(vNormal));
    vec3 localSun=directLight.direction*mat3(viewMatrix);
    above=dot(localSun,normalize(vec3(-vBed.xy,1.)));
    // A footprint wider than the exposed face takes in the ground
    // behind it. Use the supporting slope for the unresolved part.
    float width=max(.003,length(fwidth(vStone)));
    above=mix(above,crust,smoothstep(width,.013+width,vBed.z));`:''}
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
