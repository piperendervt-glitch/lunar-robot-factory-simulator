// Fixed launch times make cuts to another filming mark repeatable.
// Each vertex represents a small unresolved group of ballistic grains.
import * as T from 'three'
import {traffic,emitters,rideCar,speed} from './future-ride.mjs'
import {plan,futureGround} from './future-plan.mjs'
import {roadDust} from './future-tracks.mjs'
import {shutter} from './optical-scale.mjs'
import {car} from './future-car.mjs'
import {MOON} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {heavyView} from './heavy-view.mjs'
import {initializeChassis} from './heavy.mjs'
import {access} from './future-vehicle-visibility.mjs'
import {excavationFinish} from './future-digger.mjs'

export function curtain(sun){
 const hz=24,span=Math.ceil(13/MOON.g*hz)+2,full=100,wheels=6
 const g=new T.BufferGeometry(),n=span*wheels*full
 const attr=(name,size)=>{
  const a=new T.BufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a)
  return a
 }
 const xyz=attr('position',3),velocity=attr('launch',4),limit=attr('expiry',1)
 const now={value:0},height={value:1080},share={value:1}
 const exposure={value:0},viewer={value:new T.Vector3()}
 const mat=new T.ShaderMaterial({uniforms:{exposure,viewer,now,height,share,source:{value:new T.Vector3(sun.x,sun.y,sun.z)}},transparent:true,depthWrite:false,
  vertexShader:`uniform float now,height,share,exposure;uniform vec3 source,viewer;varying float spread;attribute vec4 launch;attribute float expiry;varying vec2 scatter,axis;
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
    float r=.034+.008*t;
    float diameter=r*height*projectionMatrix[1][1]/max(.28,-q.z);
    spread=1.+exposure*length(motion)/max(.01,2.*r);
    gl_PointSize=clamp(1.68*diameter*spread,1.,102.);
    float area=min(1.,diameter*diameter);
    float mass=1.-.68*smoothstep(.78,1.24,launch.z);
    float alpha=min(.79,.61*share*mass*area*.001156/(r*r*spread));
    alpha*=smoothstep(.38,1.86,-q.z)*smoothstep(0.,.106,expiry-t);
    float forward=max(0.,dot(normalize(p-cameraPosition),source));
    // The projected cross section of a spherical grain is one quarter
    // of its surface. A packet emerges into sunlight as it recedes
    // from the tread and can then be seen over the shadow on the road.
    float clear=mix(.53,.74,smoothstep(.01,.39,t));
    scatter=vec2(alpha,.25*clear*(.88+.36*pow(forward,5.)));
   }`,
  fragmentShader:`varying float spread;varying vec2 scatter,axis;void main(){
   vec2 v=gl_PointCoord*2.-1.;
   float across=dot(v,vec2(-axis.y,axis.x));
   float f=max(0.,1.-dot(v,v)-(3.2*spread*spread-1.)*across*across);
   float profile=f*f;
   gl_FragColor=vec4(vec3(.132,.130,.126)*${(SENSOR/Math.PI).toFixed(2)}*scatter.y,scatter.x*profile);
  }`})
 const root=new T.Points(g,mat)
 const viewport=new T.Vector4()
 root.onBeforeRender=renderer=>{height.value=renderer.getCurrentViewport(viewport).w}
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
   g.setDrawRange(0,span*wheels*batch)
   last=-Infinity
  }
  const tick=Math.floor(hz*t)
  now.value=t
  if(tick===last)return
  const first=last>tick?tick-span+1:Math.max(last+1,tick-span+1)
  for(let k=first;k<=tick;k++){
   const time=k/hz,origins=time<=0?[]:emitters({...traffic(time),car:rideCar(time)},plan.car)
   // Decorrelate adjacent emission ticks and distribute launches
   // across the interval so fine grains do not form dotted trails.
   let seed=Math.imul(k+73583,0x9e3779b1)
   // Multiplication alone leaves a constant angular increment between
   // the first grains in consecutive ticks. Fold high bits into low.
   seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
   seed^=seed>>>16
   const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
   for(let j=0;j<wheels;j++){
    const q=origins[j],offset=batch*(wheels*((k%span+span)%span)+j)
    // Both cars cross the same banks of fine material. Driving slowly
    // releases less per second, especially on the fired haul road.
    const fill=q?.65+.24*Math.sin(q.x*.57+q.y*.72)+.11*Math.sin(q.x*.77-q.y*.37):0
    const size=q?Math.round(batch*fill*q.v/speed):0
    const rise=q?futureGround(q.x+q.c*q.v/hz,q.y+q.s*q.v/hz)-q.z:0
    for(let i=0;i<batch;i++){
     const id=offset+i
     if(!q||i>=size){limit.setX(id,-1);continue}
     // Most material comes off at a shallow angle. A few fast grains
     // from the outer edges reach the full 4–6 m/s launch speeds.
     // Most of the visible mass returns to level ground after 0.55
     // to 1.53 s. The faster, optically sparse grains fly independently.
     const up=i<3?4+i:.45+.79*rnd()**1.38
     const side=q.side*(rnd()*.83-.26)*(.47+.16*up),back=.31+.24*up+.74*rnd()
     const dx=-q.c*back-q.s*side,dy=-q.s*back+q.c*side
     const lag=rnd()/hz,x=q.x+q.c*q.v*lag,y=q.y+q.s*q.v*lag,z=q.z+.022+lag*hz*rise
     let end=2*up/MOON.g
     // Intersect the parabola with the grade to the provisional
     // landing point. Update the grade again on uneven ground.
     for(let pass=0;pass<5;pass++){
      const h=futureGround(x+end*dx,y+end*dy)
      const relative=up-(h-z+.022)/end
      const old=end
      end=(relative+Math.sqrt(relative*relative+.044*MOON.g))/MOON.g
      if(Math.abs(end-old)<.001)break
     }
     xyz.setXYZ(id,x,y,z)
     velocity.setXYZW(id,dx,dy,up,time+lag)
     limit.setX(id,end)
    }
   }
  }
  last=tick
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
 const dust=curtain(site.sun),fleet=new T.Group()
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
  fixedDisplay:id=>!plan.excavators[id-1].moving,
  looseSoil:new T.MeshStandardMaterial({map:kit.terrain.map,roughness:1})})
 site.heavy=plan.excavators.map(({x,y,yaw:a},i)=>Object.assign(
  initializeChassis({id:i+1,kind:'excavator',x,y,a}),{dust:i?.24:.04,hours:i?4:0}))
 function update(eye,frame,g,lod=1,motion=false,onboard=false){
  const {column,lead:p}=frame
  place(lead.root,p)
  lead.roll(p.metres,p.steer,p)
  for(const [i,h] of column.entries())Object.assign(site.heavy[i],{x:h.x,y:h.y,a:h.yaw,phase:h.v?'drive':'ready',kw:h.v?.86:0,
   v:h.v,sink:roadDust,wheelAngle:h.angle,metres:h.s})
  site.t=frame.time
  grouped.restore()
  work(site,eye,futureGround,g.density,0,dust.root.material,[],lod)
  grouped.show(g.tourVR&&frame.stopped)
  dust.update(frame.elapsed,g.density,motion,onboard&&frame.car)
 }
 return {fleet,dig,update}
}
