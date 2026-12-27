// Single scattering by the unresolved fraction of each tyre spray.
// Integrate compact 3D kernels along the ray. Their support is bounded
// by the fast ballistic trajectories, not by the view direction.
import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {MOON,SOIL,SUN_RADIUS,clamp} from './physics.mjs'
import {speed} from './future-ride.mjs'
import {plan} from './future-plan.mjs'
import {fillFactor} from './future-dust.mjs'
import {SENSOR} from './exposure.mjs'
import {grainShadow} from './grain-shadow.mjs'

const smooth=x=>clamp(x)**2*(3-2*clamp(x))
// A second, low spray comes from the fines caught in the wire wheel.
// Release at the trailing edge, 30 cm aft of the contact. After hitting
// a wire, assume a grain retains about a third of the rim velocity in
// the axle frame. In the ground frame it still travels FORWARDS.
const offset=.30,radius=plan.car.radius,arm=Math.sqrt(radius**2-offset**2)
const frequency=12,slots=24,perSlot=2*plan.car.wheels.length
// Equivalent loose layer 8 micrometres, solid grains of radius 25 um,
// density 3,000 kg/m³. Area per kg = pi r² / (4 pi r³ rho / 3).
const section=plan.car.tread*8e-6*SOIL.rho*3/(4*25e-6*3000)
// The fine coating released from a wire scatters as isolated particles.
// Invert the two-stream diffuse reflectance of a semi-infinite layer:
// R=(1-sqrt(1-w))/(1+sqrt(1-w)). The distant, mixed-size banks retain
// their existing effective reflectance and angular distribution.
export const singleGrain=r=>4*r/(1+r)**2
const diffuse=[.132,.130,.126],forward=[.172,.116,.088]
export function meshRelease(q,v,pitch,roll,retained=.32){
 const forward=v*(1-retained*arm/radius),out=q.side*.155*v
 const grade=Math.tan(pitch)
 return {
  x:q.x-offset*q.c,y:q.y-offset*q.s,z:q.z+radius-arm-offset*grade,
  vx:forward*q.c-out*q.s,vy:forward*q.s+out*q.c,
  vz:v*retained*offset/radius+forward*grade+out*Math.tan(roll),
  area:section*v*fillFactor(q)/frequency
 }
}

// Irregular banks of fines along the route. Both vehicles encounter
// the same material even after a seek or a change of frame rate.
export function fineBank(s){
 const load=Math.sin(.0855*s-2.21)+.37*Math.sin(.043*s+2.27)+.15*Math.sin(.26*s)
 return smooth((load+.61)/1.12)
}

// Effective spread of launch velocities represented by the wheel
// samples. The top is the fastest grain, the bottom is truncated by
// the local grade. No air drag, turbulent acceleration or levitation.
export function fanBounds(t,rise,up=6,width=.42,spread=.38){
 const high=.022+t*(up-.5*MOON.g*t)-rise
 if(high<=0||t<=0)return
 return {height:high*.5,across:width+t*spread,along:.63+.4*t}
}

// One soft patch per 2.4 m of road, at a repeatable irregular
// position in that interval. Test the swept tread, not the camera.
export function pocket(a,b){
 const step=2.4
 for(let i=Math.floor(a/step);i<=Math.floor(b/step);i++){
  let seed=Math.imul(i+233,0x9e3779b1)
  seed^=seed>>>16
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const chain=step*(i+.23+.54*rand())
  if(chain<=a||chain>b)continue
  // Stratify the sampling between the left and right strips. Random
  // runs of launches on just one tyre leave the other track bare.
  const up=4+Math.floor(3*rand()),side=i%2?1:-1,slip=rand()
  // The loose material at the edge leaves obliquely. The portion
  // hooked by the mesh has more speed along the track instead.
  return {chain,side,up,back:.31+.24*up+.74*slip,extraBack:.36*slip,out:(rand()*.61-.21)*(.39+.14*up),
   width:.38+.29*rand(),spread:.28+.21*rand(),amount:.14+.86*rand(),
   edge:.78+.69*rand(),seed:64*rand()}
 }
}

// Group launch speeds, not heights. Each centre follows its own
// parabola. Assume a common exponential distribution of kinetic
// energy per unit mass (mean 3.125 J/kg) truncated at each pocket's
// launch limit. Integrate between successive speed midpoints.
const energy=v=>Math.exp(-v*v/6.25)
const sprayBands=Array.from({length:5},(_,i)=>{
 const speed=.86-.18*i
 const hi=i?speed+.09:1,lo=i===4?0:speed-.09
 return {speed,shares:[4,5,6].map(v=>(energy(lo*v)-energy(hi*v))/(1-energy(v)))}
})

function structure(){
 const n=64,data=new Uint8Array(n**3)
 let seed=37127
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  data[i]=seed>>>24
 }
 const tex=new T.Data3DTexture(data,n,n,n)
 tex.format=T.RedFormat
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

const vertex=`
 attribute vec4 centreTau,axes,heading;
 varying vec3 delta;
 flat varying vec4 ball,dir,origin;
 void main(){
  ball=axes;
  dir=heading;
  origin=centreTau;
  vec3 p=position*axes.xyz;
  if(axes.w>0.)p.xy+=vec2(-.24,heading.z)*p.z;
  p.xy=mat2(heading.xy,vec2(-heading.y,heading.x))*p.xy;
  delta=p+(centreTau.xyz-cameraPosition);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*delta,1.);
 }`

// Dust close to the lens can magnify one shadow texel to many pixels.
// Integrate the solar disc once on a plane through the eye normal to
// the beam. Distant blockers change little in depth near the eye.
// Near blockers still get a separate depth comparison on each chord.
const discSize=128,discSpan=16
const discShader=`
 #include <packing>
 uniform vec3 slice;
 uniform vec2 pitch;
 uniform float extent;
 uniform sampler2D grainNear;
 const vec2 metre=1./vec2(32.,18.);
 const float limb=${Math.tan(SUN_RADIUS)};
 float gap(vec2 uv){
  return (slice.z-unpackRGBAToDepth(textureLod(grainNear,uv,0.)))*extent;
 }
 float distant(float d){return smoothstep(12.,24.,d);}
 void main(){
  vec2 q=slice.xy+(gl_FragCoord.xy-${discSize/2}.)*pitch;
  // Search for the mean depth on the sunward side of this plane.
  // The search radius grows outwards to include thin distant rails.
  const mat2 turn=mat2(-.73736888,.67549029,-.67549029,-.73736888);
  vec2 dir=vec2(1.,0.);
  vec2 moments=vec2(0.);
  for(int i=0;i<12;i++){
   float d=gap(q+dir*metre*(.05*float(i)));
   moments+=vec2(d,1.)*distant(d);
   dir=turn*dir;
  }
  float shadow=0.;
  if(moments.y>0.){
   vec2 radius=metre*limb*(moments.x/moments.y);
   // Equal areas in the projected disc. Interleave neighbouring
   // samples so a thin edge cannot line up with the spiral.
   float angle=6.2831853*fract(dot(floor(q/pitch),vec2(.75487767,.56984029)));
   dir=vec2(cos(angle),sin(angle));
   for(int i=0;i<48;i++){
    shadow+=distant(gap(q+radius*dir*sqrt((float(i)+.5)/48.)));
    dir=turn*dir;
   }
  }
  gl_FragColor=vec4(shadow/48.);
 }`
const fragment=grainShadow+`
 uniform sampler2D penumbra;
 uniform vec3 slice;
 uniform float extent;
 float dustSun(vec3 p,float t){
  if(extent<=0.||t>=${discSpan/2}.)return grainSun(p);
  vec3 q=(grainLocal*vec4(p,1.)).xyz;
  vec2 offset=(q.xy-slice.xy)*vec2(32.,18.)/${discSpan}.;
  float farShade=textureLod(penumbra,offset+.5,0.).r;
  vec2 size=vec2(textureSize(grainNear,0)),f=fract(q.xy*size-.5);
  vec2 a=q.xy-f/size,b=a+1./size;
  vec4 z=vec4(unpackRGBAToDepth(textureLod(grainNear,a,0.)),
              unpackRGBAToDepth(textureLod(grainNear,vec2(b.x,a.y),0.)),
              unpackRGBAToDepth(textureLod(grainNear,vec2(a.x,b.y),0.)),
              unpackRGBAToDepth(textureLod(grainNear,b,0.)));
  vec4 shade=step(z,vec4(q.z-grainBias));
  vec4 local=shade*(1.-smoothstep(vec4(12.),vec4(24.),(slice.z-z)*extent));
  float nearShade=mix(mix(local.x,local.y,f.x),mix(local.z,local.w,f.x),f.y);
  float point=mix(mix(shade.x,shade.y,f.x),mix(shade.z,shade.w,f.x),f.y);
  float margin=max(t/${discSpan}.,max(abs(offset.x),abs(offset.y)));
  return 1.-mix(min(1.,nearShade+farShade),point,smoothstep(.375,.5,margin));
 }
 uniform highp sampler3D cells;
 uniform sampler2D surfaceZ;
 uniform vec4 lens;
 uniform vec3 beam;
 varying vec3 delta;
 flat varying vec4 ball,dir,origin;
 float field(vec3 p){return textureLod(cells,p/64.,0.).r;}
 float fines(vec3 r,float seed){
  // Coordinates expand with the velocity spread. At a diameter
  // of two the three correlation lengths are 1/2, 1/5 and 1/12
  // of the width. Rotate the lattices to avoid parallel edges.
  const mat3 spin=mat3(2.,2.,-1.,-1.,2.,2.,2.,-1.,2.)/3.;
  vec3 p=spin*r;
  float pores=field(6.*r+seed);
  float n=field(p+seed)+.5*field(2.5*spin*p-seed)+.25*pores;
  float support=smoothstep(.68,1.13,n-.08*dot(r,r));
  // Keep the gaps between the smallest packets even in the core,
  // where the support already saturates. This can only remove mass.
  return support*(.2+.8*smoothstep(.30,.70,pores));
 }
 void main(){
  vec3 ray=normalize(delta);
  vec2 side=vec2(-dir.y,dir.x);
  vec3 v=cameraPosition-origin.xyz;
  // Invert the same shear for the eye ray. The lofted grains spread
  // to the sides at the launch angle of their own lobe.
  vec2 rake=ball.w>0.?vec2(.24,-dir.z):vec2(0.);
  vec3 a=vec3(vec2(dot(v.xy,dir.xy),dot(v.xy,side))+rake*v.z,v.z)/ball.xyz;
  vec3 b=vec3(vec2(dot(ray.xy,dir.xy),dot(ray.xy,side))+rake*ray.z,ray.z)/ball.xyz;
  float inv=1./dot(b,b);
  float mid=-dot(a,b)*inv;
  vec3 perp=a+b*mid;
  float w=1.-dot(perp,perp);
  if(w<=0.)discard;
  float span=sqrt(w*inv);
  float z=textureLod(surfaceZ,gl_FragCoord.xy*lens.xy,0.).r;
  float bound=lens.z/((1.-z*lens.w)*max(.001,-dot(ray,vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z))));
  float entry=max(.055,mid-span),exitAt=min(bound,mid+span);
  if(exitAt<=entry)discard;
  // Exact integral of (1-r²) through the clipped chord. Shorten the
  // chord continuously at the tyre, glove, stone or ground surface.
  float u=(entry-mid)/span,f=(exitAt-mid)/span;
  float path=w*(exitAt-entry)*(1.-(f*f+u*f+u*u)/3.);
  // Approximate the centre of mass along a clipped chord. For a
  // half chord, integrating r*(1-r²) places it 3/8 from the centre.
  // A regular grid along the ray washes out gaps in the fine ejecta.
  float at=mix(clamp(mid,entry,exitAt),.5*(entry+exitAt),.75);
  float nearWeight=ball.w>0.?1.-smoothstep(2.4,4.,at):0.;
  float clump=0.;
  if(ball.w>0.){
   vec3 r=a+b*at;
   clump=fines(r,dir.w);
   if(nearWeight>0.){
    // Packets from the mesh spread farther along the track than
    // vertically. They share the same expanding velocity frame.
    // Repartition each pair of neighbouring strands with complementary
    // weights. Half a texture period over, the difference reverses sign,
    // so the mean stays one. Coordinates travel with the expanding spray.
    vec3 filament=vec3(r.xy*vec2(3.,7.),(r.z+.16*r.x)*32.)+dir.w;
    float contrast=field(filament)-field(filament+32.);
    float strand=1.+clamp(contrast/.17,-1.,1.);
    clump=mix(clump,(.58+.42*clump)*strand,nearWeight);
   }
  }
  // Sample light and abundance together. A shadow crossing a single
  // filament must not darken an entire column of foreground dust.
  vec2 sum=vec2(0.);
  for(int i=0;i<4;i++){
   float t=mix(entry,exitAt,(float(i)+.5)*.25);
   vec3 p=cameraPosition+ray*t;
   vec3 d=(a+b*t)*ball.xyz;
   float rho;
   if(ball.w< -2.){
    // Sunlit, optically unresolved mesh fines. Sample the occluder
    // at the particle, even when the tyre or the ground behind it
    // is in shadow. Lose the visible fan smoothly in the umbra.
    vec3 tip=a+b*t;
    float localFill=field(tip*vec3(2.,3.,2.)+dir.w);
    sum+=vec2(grainSun(p)*(.35+.65*localFill));
    continue;
   }else if(ball.w<0.){
    d.x+=dir.z;
    rho=.17*(.6+.8*field(d*vec3(1.2,1.6,1.9)))*w;
   }else{
    rho=clump*smoothstep(0.,4.,t);
   }
   sum+=vec2(dustSun(p,t),1.)*rho;
  }
  sum*=.25*origin.w*path*w;
  // Mixture of isotropic and normalised Henyey-Greenstein scattering.
  // The forward lobe is warmer than the wide-angle mineral return.
  const float g=.66;
  float lobe=(1.-g*g)*pow(1.+g*g-2.*g*dot(ray,beam),-1.5);
  vec3 albedo;
  if(ball.w< -2.){
   // The 25 um grains are large compared with visible wavelengths.
   // Integrate their diffuse component over the visible sunlit cap of
   // a Lambert sphere. Its phase integral over mu is 3 pi / 4, hence
   // 8/(3 pi) for unit mean over 4 pi. Keep the forward lobe separate.
   float mu=clamp(dot(ray,beam),-1.,1.);
   float phase=${8/(3*Math.PI)}*(sqrt(1.-mu*mu)-mu*acos(mu));
   albedo=.68*vec3(${diffuse.map(singleGrain)})*phase+.32*vec3(${forward.map(singleGrain)})*lobe;
  }else albedo=.68*vec3(${diffuse})+.32*vec3(${forward})*lobe;
  gl_FragColor=vec4(albedo*(${SENSOR/(4*Math.PI)}*sum.x),sum.y);
 }`

export function scattering(sun,grains){
 const box=new T.BoxGeometry(2,2,2)
 const g=new T.InstancedBufferGeometry()
 g.index=box.index
 g.setAttribute('position',box.attributes.position)
 function field(key){
  // 33 time slots per vehicle, two launch directions per speed
  // group and two additional low plumes for the latest five slots.
  const a=new T.InstancedBufferAttribute(new Float32Array(((33*sprayBands.length+5)*4+slots*perSlot)*4),4)
  g.setAttribute(key,a.setUsage(T.DynamicDrawUsage))
  return a
 }
 const centre=field('centreTau'),axes=field('axes'),heading=field('heading')
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const disc=new T.WebGLRenderTarget(discSize,discSize,{format:T.RedFormat,depthBuffer:false})
 const slice={value:new T.Vector3()},extent={value:0}
 const pitch={value:new T.Vector2(discSpan/32/discSize,discSpan/18/discSize)}
 const sunlight=new FullScreenQuad(new T.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms:{...grains.uniforms,slice,extent,pitch},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:discShader
 }))
 const surfaceZ={value:null},lens={value:new T.Vector4()},cells={value:null}
 const m=new T.ShaderMaterial({transparent:true,side:T.BackSide,depthTest:false,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  uniforms:{...grains.uniforms,surfaceZ,lens,cells,penumbra:{value:disc.texture},slice,extent,beam:{value:new T.Vector3(sun.x,sun.y,sun.z)}},
  vertexShader:vertex,fragmentShader:fragment})
 const mesh=new T.Mesh(g,m)
 mesh.frustumCulled=false
 const resolve=new FullScreenQuad(new T.ShaderMaterial({
  depthTest:false,depthWrite:false,transparent:true,premultipliedAlpha:true,
  uniforms:{fog:{value:target.texture}},
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 st;uniform sampler2D fog;
   void main(){
    vec4 a=texture2D(fog,st);
    float t=1.-exp(-a.a);
    gl_FragColor=vec4(a.rgb*(t/max(1.e-8,a.a)),t);
   }`
 }))
 const history=Array(66),last=[null,null],meshHistory=Array(slots*perSlot)
 let n=0,skyCount=0,now,vehicles
 function launch(tick,time,origins,s){
  now=time
  vehicles=s
  if(tick%2===0){
   // Register the four actual tyre contacts, including the steering
   // angle and each wheel's own suspension stroke, at 12 Hz.
   const start=perSlot*((tick/2%slots+slots)%slots)
   meshHistory.fill(null,start,start+perSlot)
   let j=start
   for(const owner of ['car','lead']){
    const body=s?.[owner]
    if(!body?.v||!body.wheels)continue
    for(const [index,q] of body.wheels.entries()){
     if(body.s<plan.airlock.length&&q.x-offset*q.c<=plan.airlock.x+plan.airlock.length/2)continue
     const phase=body.s*32/radius+q.side
     const drop=meshRelease(q,body.v,body.pitch,body.roll,.32+.02*Math.sin(phase))
     meshHistory[j++]=Object.assign(drop,{time,c:q.c,s:q.s,seed:phase%64,owner,index})
    }
   }
  }
  if(tick%6)return
  // One launch per axle per quarter second, covering a 1.04 m
  // section of tread travel at cruising speed. Independent of LOD.
  for(let i=0;i<2;i++){
   const slot=2*((tick/6%33+33)%33)+i
   const p=origins.find(q=>q.source===(i?'lead':'car'))
   history[slot]=null
   if(!p){last[i]=null;continue}
   const distance=i?s.lead.s:s.car.s
   const from=last[i]?.tick===tick-6?last[i].distance:distance-p.v/4
   last[i]={tick,distance}
   const burst=pocket(from,distance),load=fineBank(burst?.chain??distance)
   if(!load)continue
   const {c}=p
   if(burst)burst.lag=(distance-burst.chain)/p.v
   history[slot]={time,c,s:p.s,x:p.x+1.075*p.side*p.s,y:p.y-1.075*p.side*c,
    z:p.z,load:load*p.v/speed,chain:distance,burst}
  }
 }
 function update(t,ground){
  n=0
  for(const slot of history){
   if(!slot)continue
   const {time,c,s,x,y,z,load,chain}=slot,age=t-time
   if(age<=0||age>8)continue
   if(slot.burst)for(let edge=0;edge<2;edge++){
    const q=slot.burst,tau=age+q.lag
    const scale=edge?.60:q.up/6,h=.14*q.up*tau
    // The patch of loose fines extends past the individual mesh
    // contact on both sides. Let neighbouring sprays overlap.
    const a=Math.max(h/1.48,scale*(.63+.4*tau)),b=Math.max(h/1.48,scale*(q.width+.32+tau*q.spread))
    const lateral=q.side*(edge?q.edge:q.out)
    const area=.1625*(edge?.28:.72)*load*q.amount*smooth(age/.64)
    for(let i=0;i<sprayBands.length;i++){
     const band=sprayBands[i],vz=band.speed*q.up,centreZ=z+.022+tau*(vz-.5*MOON.g*tau)
     // The deepest drop sampled under the complete set of launch
     // paths is 3.97 m. Leave another metre beyond it before culling.
     if(centreZ+h<z-5)break
     const seed=q.seed+13*i+23*edge
     // The angular spread and sideways kicks are fixed at launch.
     const side=lateral+.045*q.up*Math.sin(seed*5.41)
     const back=q.back+(edge?0:q.extraBack)-.24*(q.up-vz)
     const d=chain-q.chain+tau*back,r=q.side*1.075+side*tau
     const u=x-c*d-s*r,v=y-s*d+c*r
     const height=centreZ-ground(u,v)
     if(height+h<=0)continue
     // The unit-disc integral of (4/3)(1-r²)^(5/2) is 8 pi / 21.
     // Distribute the original projected area between the two
     // directions and the five speeds before applying local losses.
     const mass=area*band.shares[q.up-4]*smooth((height+h)/(2*h))
     centre.setXYZW(n,u,v,centreZ,mass*21/(8*Math.PI*a*b*h))
     axes.setXYZW(n,a,b,h,tau)
     heading.setXYZW(n,c,s,side/q.up,seed)
     n++
    }
   }
   // Low-speed ejecta from the two treads stay separate. Their
   // maximum elevation follows the original 0.99 m/s trajectory.
   if(age<1.22)for(const side of [-1,1]){
    const r=1.075+age*.085
    const px=x-1.04*age*c-r*s*side,py=y-1.04*age*s+r*c*side
    const groundZ=ground(px,py),top=.022+age*(.99-.812*age)
    const depth=.117*load*smooth(age/.16)*smooth((1.22-age)/.42)
    centre.setXYZW(n,px,py,groundZ+.37*top,depth)
    axes.setXYZW(n,1.85,.45+.40*age,.63*top,-age)
    heading.setXYZW(n,c,s,chain,side)
    n++
   }
  }
  skyCount=n
  for(const q of meshHistory){
   if(!q)continue
   const age=t-q.time
   if(age<=0||age>=slots/frequency)continue
   const x=q.x+age*q.vx,y=q.y+age*q.vy,z=q.z+age*(q.vz-.5*MOON.g*age)
   const car=vehicles[q.owner],wheel=car.wheels[q.index]
   const behind=(wheel.x-x)*wheel.c+(wheel.y-y)*wheel.s+(t-now)*car.v
   if(behind<=offset||behind>=2)continue
   // Fixed ground under a fixed launch path. Cache each crossing of
   // a quarter-second interval, including the end beyond the next tick.
   const step=Math.floor(4*age)
   if(step!==q.step){
    const bed=i=>ground(q.x+q.vx*i/4,q.y+q.vy*i/4)
    q.low=step===q.step+1?q.high:bed(step)
    q.high=bed(step+1)
    q.step=step
   }
   const above=z-(q.low+(q.high-q.low)*(4*age-step))
   // Velocity dispersion grows the packet in three axes. Reduce its
   // surviving fraction as the lower trajectories meet the actual grade.
   const a=.105+.10*age,b=plan.car.tread/2+.40*age,h=.024+.30*age
   // The broad, older stream is already represented by the loose-bank
   // spray. Only resolve the compact fan within the first two metres.
   // Trim at its limits without concentrating the cut-off material.
   const reach=Math.min(a,behind-offset,2-behind),rise=Math.min(h,.49-above)
   const mass=q.area*smooth(age*frequency)*smooth((above+h)/(2*h))
   if(mass<=0||rise<=0)continue
   centre.setXYZW(n,x,y,z,mass*21/(8*Math.PI*a*b*h))
   axes.setXYZW(n,reach,b,rise,-2-age)
   heading.setXYZW(n,q.c,q.s,0,q.seed)
   n++
  }
  g.instanceCount=n
  if(n)centre.needsUpdate=axes.needsUpdate=heading.needsUpdate=true
 }
 const clear=new T.Color()
 function draw(renderer,camera,hdr,vr){
  if(!n)return
  grains.refresh()
  cells.value??=structure()
  const scale=vr?6:4
  target.setSize(Math.ceil(hdr.width/scale),Math.ceil(hdr.height/scale))
  surfaceZ.value=hdr.depthTexture
  lens.value.set(1/target.width,1/target.height,camera.near,1-camera.near/camera.far)
  const auto=renderer.autoClear,alpha=renderer.getClearAlpha()
  renderer.getClearColor(clear)
  renderer.autoClear=false
  try{
   const {grainBias,grainLocal}=grains.uniforms
   extent.value=0
   if(grainBias?.value>0){
    const q=slice.value.copy(camera.position).applyMatrix4(grainLocal.value)
    // Keep a fixed sampling lattice in light space. A distant camera
    // can look outside the detailed window and has no near dust.
    q.x=Math.round(q.x/pitch.value.x)*pitch.value.x
    if(Math.abs(q.x-.5)<.18&&Math.abs(q.y-.5)<.15)for(let i=0;i<skyCount;i++){
     const d=Math.hypot(centre.getX(i)-camera.position.x,centre.getY(i)-camera.position.y,centre.getZ(i)-camera.position.z)
     const shear=axes.getW(i)>0?axes.getZ(i)*(.24+Math.abs(heading.getZ(i))):0
     if(d>discSpan/2+Math.hypot(axes.getX(i),axes.getY(i),axes.getZ(i))+shear)continue
     q.y=.5
     // Solar maps encode 4 mm of ray bias in normalised depth.
     extent.value=.004/grainBias.value
     renderer.setRenderTarget(disc)
     sunlight.render(renderer)
     break
    }
   }
   renderer.setRenderTarget(target)
   renderer.setClearColor(0,0)
   renderer.clear(true,false,false)
   renderer.render(mesh,camera)
   renderer.setRenderTarget(hdr)
   resolve.render(renderer)
  }finally{
   renderer.setClearColor(clear,alpha)
   renderer.autoClear=auto
  }
 }
 return {launch,update,draw}
}
