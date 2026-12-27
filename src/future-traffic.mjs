// Fixed launch times make cuts to another filming mark repeatable.
// Each vertex represents a small unresolved group of ballistic grains.
import * as T from 'three'
import {traffic,emitters,rideCar,speed} from './future-ride.mjs'
import {plan,futureGround,rideAt} from './future-plan.mjs'
import {roadDust} from './future-tracks.mjs'
import {shutter} from './optical-scale.mjs'
import {car} from './future-car.mjs'
import {MOON} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {heavyView} from './heavy-view.mjs'
import {initializeChassis} from './heavy.mjs'
import {access} from './future-vehicle-visibility.mjs'
import {excavationFinish} from './future-digger.mjs'
import {shiftFinish} from './future-machine-finish.mjs'
import {fillFactor,heightSpeed,grainTraces,patterns} from './future-dust.mjs'
import {scattering} from './future-scatter.mjs'

// Each grouser and drum corner tests the ground separately. On the
// straight fired ramp the lower and upper grade envelopes coincide
// throughout the lane. Evaluate that same surveyed segment directly,
// stopping before the junction where the next road overlaps the bed.
const ramp=plan.roads[1],base=ramp[0],crest=ramp.at(-1)
const straight=ramp.every(q=>q.x===base.x&&q.y===base.y+q.s)
export function machineryBed(x,y){
 if(straight&&Math.abs(x-base.x)<=plan.road.width/2&&
    y>=base.y-plan.excavators[0].length&&y<=crest.y-6)
  return rideAt(y-base.y,ramp).z
 return futureGround(x,y)
}

export function curtain(sun,grains,cloud){
 const hz=24,span=Math.ceil(13/MOON.g*hz)+2,full=100,wheels=6
 const g=new T.BufferGeometry(),n=span*wheels*full
 const attr=(name,size)=>{
  const a=new T.BufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a)
  return a
 }
 const xyz=attr('position',3),velocity=attr('launch',4),limit=attr('expiry',1)
 // Keep the complete ballistic ring, but submit only wheel batches
 // that still have airborne fines. Each eye reuses the same indices.
 const fast=3,landing=new Float64Array(span*wheels),sizes=new Uint8Array(span*wheels)
 const indices=new T.BufferAttribute(new Uint32Array(n),1).setUsage(T.DynamicDrawUsage)
 g.setIndex(indices)
 const now={value:0},height={value:1080},share={value:1}
 const exposure={value:0},viewer={value:new T.Vector3()}
 const traces={value:grainTraces()}
 const mat=new T.ShaderMaterial({uniforms:{...grains?.uniforms,traces,exposure,viewer,now,height,share,source:{value:new T.Vector3(sun.x,sun.y,sun.z)}},transparent:true,depthWrite:false,
  vertexShader:`${grains?.vertex??''}
   uniform float now,height,share,exposure;uniform vec3 source,viewer;varying float spread;attribute vec4 launch;attribute float expiry;varying vec2 scatter,axis;varying vec3 split;
   void main(){
    float t=now-launch.w;
    float h=t*(launch.z-${MOON.g*.5}*t);
    if(t<0.||t>expiry||launch.z>=2.25){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;axis=scatter=vec2(0.);return;
    }
    vec3 p=position+t*launch.xyz;
    p.z=position.z+h;
    vec4 q=modelViewMatrix*vec4(p,1.);
    // Project the tangent of this parabola onto the image plane. The
    // point texture has Y down, unlike a direction in the camera.
    vec3 v=mat3(modelViewMatrix)*(launch.xyz-viewer-vec3(0.,0.,${MOON.g}*t));
    vec2 motion=v.xy+q.xy*v.z/max(.28,-q.z);
    axis=normalize(motion*vec2(1.,-1.)+vec2(.0001,0.));
    gl_Position=projectionMatrix*q;
    // Each packet represents one narrow strand leaving the wire mesh.
    // Its width only grows by the transverse launch-speed dispersion.
    float fine=fract(dot(launch.xyz,vec3(15.71,12.79,131.67)));
    float r=.007+.007*fine+.004*t;
    float diameter=r*height*projectionMatrix[1][1]/max(.28,-q.z);
    // Adjacent mesh wires shed a packet over about an eighth of a
    // launch interval. Add the shutter sweep along the same tangent.
    float variant=fract(dot(launch.xyz,vec3(129.37,379.81,159.29)));
    float duration=(.5+variant)*${1/(8*hz)};
    spread=1.+(duration+exposure)*length(motion)/(2.*r);
    gl_PointSize=clamp(1.68*diameter*spread,1.,102.);
    spread=min(spread,max(1.,gl_PointSize/(1.68*diameter)));
    float area=min(1.,diameter*diameter);
    float mass=1.-.54*smoothstep(.66,1.,launch.z);
    float alpha=min(.32,.16*share*mass*area*.000121/(r*r*spread));
    alpha*=smoothstep(.38,1.86,-q.z)*smoothstep(0.,.106,expiry-t);
    float forward=max(0.,dot(normalize(p-cameraPosition),source));
    // The projected cross section of a spherical grain is one quarter
    // of its surface. Only active packets sample the two solar windows.
    // The phase function averages one over a sphere. Only the forward
    // lobe grows, leaving cross-lit and back-lit soil nearly unchanged.
    scatter=vec2(alpha,.25*grainLight(p)*(.88+1.2*pow(forward,4.)));
    // Where adjacent trails become closer than one pixel, resolve the
    // packet along its velocity. Length times width stays constant.
    float size=gl_PointSize/spread;
    float aspect=min(102./gl_PointSize,1.+smoothstep(1.,4.,size)*(1.-smoothstep(5.,16.,size)));
    gl_PointSize*=aspect;
    spread*=aspect*aspect;
    float level=log2(gl_PointSize/(8.*spread));
    split=vec3(clamp(level,0.,3.),floor(variant*${patterns}.),max(0.,2.35-level));
   }`,
  fragmentShader:`uniform highp sampler2DArray traces;
  varying float spread;varying vec2 scatter,axis;varying vec3 split;void main(){
   vec2 v=gl_PointCoord*2.-1.;
   float along=dot(v,axis),across=dot(v,vec2(-axis.y,axis.x))*spread;
   if(max(abs(across),abs(along))>1.)discard;
   // Keep a consistent filter footprint as the motion vector rotates.
   vec4 pattern=textureLod(traces,vec3(.5+.5*vec2(across,along),split.y),split.z);
   vec4 mixWidth=max(vec4(0.),1.-abs(split.x-vec4(0.,1.,2.,3.)));
   float profile=4.*dot(pattern,mixWidth);
   // Integrate optical depth as for the shadow of the airborne sheet.
   gl_FragColor=vec4(vec3(.132,.130,.126)*${(SENSOR/Math.PI).toFixed(2)}*scatter.y,1.-exp(-scatter.x*profile));
  }`})
 const root=new T.Points(g,mat)
 const viewport=new T.Vector4()
 root.onBeforeRender=renderer=>{
  grains?.refresh()
  height.value=renderer.getCurrentViewport(viewport).w
 }
 root.frustumCulled=false
 let last=-Infinity,batch=0
 function update(t,density=3,motion=false,ride){
  exposure.value=motion?shutter:0
  if(motion&&ride)viewer.value.set(ride.v*Math.cos(ride.yaw),ride.v*Math.sin(ride.yaw),0)
  else viewer.value.set(0,0,0)
  const countPerWheel=density<2?44:full
  if(batch!==countPerWheel){
   batch=countPerWheel
   share.value=72/batch
   last=-Infinity
  }
  const tick=Math.floor(hz*t)
  now.value=t
  if(tick===last)return cloud?.update(t,machineryBed)
  const first=last>tick?tick-span+1:Math.max(last+1,tick-span+1)
  for(let k=first;k<=tick;k++){
   const time=k/hz,vehicles=time>0?{...traffic(time),car:rideCar(time)}:null
   const origins=vehicles?emitters(vehicles,plan.car):[]
   cloud?.launch(k,time,origins,vehicles)
   // Decorrelate adjacent emission ticks and distribute launches
   // across the interval so fine grains do not form dotted trails.
   let seed=Math.imul(k+73583,0x9e3779b1)
   // Multiplication alone leaves a constant angular increment between
   // the first grains in consecutive ticks. Fold high bits into low.
   seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
   seed^=seed>>>16
   const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
   for(let j=0;j<wheels;j++){
    const q=origins[j],slot=wheels*((k%span+span)%span)+j,offset=batch*slot
    // Both cars cross the same banks of fine material. Driving slowly
    // releases less per second, especially on the fired haul road.
    const fill=q?fillFactor(q):0
    const size=q?Math.round(batch*fill*q.v/speed):0
    sizes[slot]=size
    landing[slot]=-Infinity
    const rise=q?machineryBed(q.x+q.c*q.v/hz,q.y+q.s*q.v/hz)-q.z:0
    for(let i=0;i<batch;i++){
     const id=offset+i
     if(!q||i>=size){limit.setX(id,-1);continue}
     // Most material comes off at a shallow angle. A few fast grains
     // from the outer edges reach the full 4–6 m/s launch speeds.
     // Most of the visible mass returns to level ground after 0.39
     // to 1.22 s. The faster, optically sparse grains fly independently.
     const up=i<fast?4+i:.32+(heightSpeed-.32)*rnd()**1.48
     const side=q.side*(rnd()*.61-.21)*(.39+.14*up),back=.31+.24*up+.74*rnd()
     const dx=-q.c*back-q.s*side,dy=-q.s*back+q.c*side
     const lag=rnd()/hz,x=q.x+q.c*q.v*lag,y=q.y+q.s*q.v*lag,z=q.z+.022+lag*hz*rise
     let end=2*up/MOON.g
     // Intersect the parabola with the grade to the provisional
     // landing point. Update the grade again on uneven ground.
     for(let pass=0;pass<5;pass++){
      const h=machineryBed(x+end*dx,y+end*dy)
      const relative=up-(h-z+.022)/end
      const old=end
      end=(relative+Math.sqrt(relative*relative+.044*MOON.g))/MOON.g
      if(Math.abs(end-old)<.001)break
     }
     xyz.setXYZ(id,x,y,z)
     velocity.setXYZW(id,dx,dy,up,time+lag)
     limit.setX(id,end)
     if(i>=fast)landing[slot]=Math.max(landing[slot],time+lag+end)
    }
   }
  }
  last=tick
  cloud?.update(t,machineryBed)
  // Test a conservative time bound once per wheel. Keep the original
  // blending order and leave exact take-off and landing to the shader.
  let active=0
  for(let b=0;b<sizes.length;b++)if(landing[b]>=(tick-1)/hz){
   for(let i=fast;i<sizes[b];i++)indices.array[active++]=b*batch+i
  }
  g.setDrawRange(0,active)
  indices.clearUpdateRanges()
  if(active){
   indices.addUpdateRange(0,active)
   indices.needsUpdate=true
  }
  // Upload only the new part of the ring, including wrap-around.
  const pos=(first%span+span)%span,count=tick-first+1
  const head=Math.min(count,span-pos),tail=count-head
  for(const attr of [xyz,velocity,limit]){
   const stride=wheels*batch*attr.itemSize
   attr.clearUpdateRanges()
   attr.addUpdateRange(pos*stride,head*stride)
   if(tail)attr.addUpdateRange(0,tail*stride)
   attr.needsUpdate=true
  }
 }
 return {root,update}
}

// The distant cut has identical stock and geometry across the fleet.
// Keep all rig transforms (including independent tyre contact heights)
// and submit each part just once per eye. Restore source visibility
// before posing the next frame, even for a parked rig that skips posing.
export function distantDiggers(group,capacity){
 const batches=new Map(),hidden=[]
 group.addEventListener('childadded',({child})=>{
  const key=child.name.match(/^heavy-\d+-(chassis|upper|wheel|arm|pins|motor|screw|drum)0$/)?.[1]
  if(!key)return
  if(!batches.has(key)){
   const count=capacity*(child.instanceMatrix?.count??1)
   const mesh=new T.InstancedMesh(child.geometry,child.material,count)
   mesh.visible=false
   mesh.castShadow=mesh.receiveShadow=true
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   batches.set(key,{mesh,parts:[]})
   group.add(mesh)
  }
  batches.get(key).parts.push(child)
 })
 return {
  restore(){
   for(const o of hidden)o.visible=true
   hidden.length=0
  },
  show(active){
   for(const {mesh,parts} of batches.values()){
    mesh.visible=false
    if(!active)continue
    let n=0
    for(const o of parts)if(o.visible){
     if(o.isInstancedMesh){
      mesh.instanceMatrix.array.set(o.instanceMatrix.array.subarray(0,16*o.count),16*n)
      n+=o.count
     }else mesh.setMatrixAt(n++,o.matrix)
     hidden.push(o)
     o.visible=false
    }
    if(!n)continue
    mesh.visible=true
    mesh.count=n
    mesh.instanceMatrix.needsUpdate=true
    mesh.boundingBox=mesh.boundingSphere=null
   }
  }
 }
}

export function convoy(scene,site,kit,place){
 const lead=car(plan.car,kit,true,false,true),empty=car(plan.car,kit,false,false)
 const cloud=scattering(site.sun,kit.grains)
 scene.userData.airborne=cloud.draw
 const dust=curtain(site.sun,kit.grains,cloud),fleet=new T.Group()
 fleet.add(lead.root)
 for(const pos of plan.cars.slice(2)){
  const o=place(empty.root.clone(),pos)
  o.position.z-=plan.car.sink
  fleet.add(o)
 }
 scene.add(dust.root,fleet)
 const dig=new T.Group()
 dig.addEventListener('childadded',({child})=>{
  const part=child.name.match(/^heavy-\d+-(chassis|upper|wheel|arm)\d$/)?.[1]
  if(!part)return
  excavationFinish(child.geometry,part)
  if(part!=='arm')access(child.geometry,'excavator',part)
 })
 scene.add(dig)
 const grouped=distantDiggers(dig,plan.excavators.length)
 const work=heavyView({scene:dig,metal:kit.metal,support:(x,y,z)=>z,
  fieldFinish:shiftFinish,
  // Each returning machine passes the shuttle. Keep the same drum,
  // wire mesh and tire profile throughout the approach and turn.
  minimumDetail:id=>plan.excavators[id-1].moving?2:0,
  fixedDisplay:id=>!plan.excavators[id-1].moving||site.heavy[id-1].unchanged,
  looseSoil:new T.MeshStandardMaterial({map:kit.terrain.map,roughness:1})})
 site.heavy=plan.excavators.map(({x,y,yaw:a},i)=>Object.assign(
  initializeChassis({id:i+1,kind:'excavator',x,y,a}),{dust:i?.24:.04,hours:i?4:0}))
 function update(eye,frame,g,lod=1,motion=false,onboard=false){
  const {column,lead:p}=frame
  place(lead.root,p)
  lead.roll(p.metres,p.steer,p)
  for(const [i,h] of column.entries()){
   const unit=site.heavy[i]
   const unchanged=!h.v&&unit.v===0&&unit.x===h.x&&unit.y===h.y&&unit.a===h.yaw&&unit.wheelAngle===h.angle
   Object.assign(unit,{x:h.x,y:h.y,a:h.yaw,phase:h.v?'drive':'ready',kw:h.v?.86:0,
    v:h.v,sink:roadDust,wheelAngle:h.angle,metres:h.s,unchanged})
  }
  site.t=frame.time
  grouped.restore()
  work(site,eye,machineryBed,g.density,0,dust.root.material,[],lod)
  grouped.show(frame.stopped)
  kit.sheets.update(frame.dust)
  dust.update(frame.elapsed,g.density,motion,onboard&&frame.car)
 }
 return {fleet,dig,update}
}
