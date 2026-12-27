// Single scattering by the unresolved fraction of each tyre spray.
// Integrate compact 3D kernels along the ray. Their support is bounded
// by the fast ballistic trajectories, not by the view direction.
import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {MOON,clamp} from './physics.mjs'
import {speed} from './future-ride.mjs'
import {SENSOR} from './exposure.mjs'
import {grainShadow} from './grain-shadow.mjs'

const smooth=x=>clamp(x)**2*(3-2*clamp(x))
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

const fragment=grainShadow+`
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
    float strand=field(vec3(r.xy*vec2(3.,7.),(r.z+.16*r.x)*32.)+dir.w);
    clump=mix(clump,(.58+.42*clump)*(.6+.8*strand),nearWeight);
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
   if(ball.w<0.){
    d.x+=dir.z;
    rho=.17*(.6+.8*field(d*vec3(1.2,1.6,1.9)))*w;
   }else{
    rho=clump*smoothstep(0.,4.,t);
   }
   sum+=vec2(grainSun(p),1.)*rho;
  }
  sum*=.25*origin.w*path*w;
  // Mixture of isotropic and normalised Henyey-Greenstein scattering.
  // The forward lobe is warmer than the wide-angle mineral return.
  const float g=.66;
  float lobe=(1.-g*g)*pow(1.+g*g-2.*g*dot(ray,beam),-1.5);
  vec3 albedo=.68*vec3(.132,.130,.126)+.32*vec3(.172,.116,.088)*lobe;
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
  const a=new T.InstancedBufferAttribute(new Float32Array((33*sprayBands.length+5)*2*2*4),4)
  g.setAttribute(key,a.setUsage(T.DynamicDrawUsage))
  return a
 }
 const centre=field('centreTau'),axes=field('axes'),heading=field('heading')
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const surfaceZ={value:null},lens={value:new T.Vector4()},cells={value:null}
 const m=new T.ShaderMaterial({transparent:true,side:T.BackSide,depthTest:false,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  uniforms:{...grains.uniforms,surfaceZ,lens,cells,beam:{value:new T.Vector3(sun.x,sun.y,sun.z)}},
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
 const history=Array(66),last=[null,null]
 let n=0
 function launch(tick,time,origins,s){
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
