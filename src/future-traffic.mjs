// Fixed launch times make cuts to another filming mark repeatable.
// Each vertex represents a small unresolved group of ballistic grains.
import * as T from 'three'
import {traffic,emitters} from './future-ride.mjs'
import {plan,futureGround} from './future-plan.mjs'
import {roadDust} from './future-tracks.mjs'
import {car} from './future-car.mjs'
import {MOON} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {heavyView} from './heavy-view.mjs'
import {initializeChassis} from './heavy.mjs'

export function curtain(sun){
 const hz=24,span=Math.ceil(13/MOON.g*hz)+2,batch=160
 const g=new T.BufferGeometry(),n=span*4*batch
 const attr=(name,size)=>{
  const a=new T.BufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a)
  return a
 }
 const xyz=attr('position',3),velocity=attr('launch',4),limit=attr('expiry',1)
 const now={value:0},height={value:1080}
 const mat=new T.ShaderMaterial({uniforms:{now,height,source:{value:new T.Vector3(sun.x,sun.y,sun.z)}},transparent:true,depthWrite:false,
  vertexShader:`uniform float now,height;uniform vec3 source;attribute vec4 launch;attribute float expiry;varying float alpha;
   void main(){
    float t=now-launch.w;
    if(t<0.||t>expiry){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;alpha=0.;return;}
    vec3 p=position+t*launch.xyz;
    p.z-=${MOON.g*.5}*t*t;
    vec4 q=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*q;
    // A packet of fine grains close to the tread is denser than the
    // small number of grains reaching the tops of the long arcs.
    float low=1.-smoothstep(1.45,3.65,launch.z);
    float diameter=(.006+.092*low)*height*projectionMatrix[1][1]/max(.28,-q.z);
    gl_PointSize=clamp(diameter,1.25,mix(1.65,20.,low));
    // The narrow forward scattering lobe becomes bright only when the
    // observer is looking through the curtain towards the Sun.
    float forward=max(0.,dot(normalize(p-cameraPosition),source));
    float mass=.035+.965*low*low;
    alpha=(.037+.092*pow(forward,6.))*mass*smoothstep(.14,1.5,-q.z)*min(1.,diameter*diameter/1.5625);
   }`,
  fragmentShader:`varying float alpha;void main(){
   vec2 v=gl_PointCoord*2.-1.;
   float profile=max(0.,1.-dot(v,v));
   gl_FragColor=vec4(vec3(.041,.039,.037)*${SENSOR.toFixed(1)},alpha*profile*profile*profile);
  }`})
 const root=new T.Points(g,mat)
 const viewport=new T.Vector4()
 root.onBeforeRender=renderer=>{height.value=renderer.getCurrentViewport(viewport).w}
 root.frustumCulled=false
 let last=-Infinity
 function update(t){
  const tick=Math.floor(hz*t)
  now.value=t
  if(tick===last)return
  const first=last>tick?tick-span+1:Math.max(last+1,tick-span+1)
  for(let k=first;k<=tick;k++){
   const time=k/hz,origins=emitters(traffic(time),plan.car)
   // Decorrelate adjacent emission ticks and distribute launches
   // across the interval so fine grains do not form dotted trails.
   let seed=Math.imul(k+73583,0x9e3779b1)
   // Multiplication alone leaves a constant angular increment between
   // the first grains in consecutive ticks. Fold high bits into low.
   seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
   seed^=seed>>>16
   const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
   for(let j=0;j<4;j++){
    const q=origins[j],offset=batch*(4*((k%span+span)%span)+j)
    // The lead vehicle crosses fine deposits between compacted tracks.
    const size=q?Math.round(batch*(.07+.93*Math.max(0,Math.sin(q.x*.57+q.y*.72)))):0
    const rise=q?futureGround(q.x+q.c*q.v/hz,q.y+q.s*q.v/hz)-q.z:0
    for(let i=0;i<batch;i++){
     const id=offset+i
     if(!q||i>=size){limit.setX(id,-1);continue}
     // Most material comes off at a shallow angle. A few fast grains
     // from the outer edges reach the full 4–6 m/s launch speeds.
     const up=i<3?4+i:.45+5.55*rnd()**2.6
     const side=q.side*(rnd()*1.21-.36)*(.45+.16*up),back=.17+.16*up+.66*rnd()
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
   const stride=4*batch*attr.itemSize
   attr.clearUpdateRanges()
   attr.addUpdateRange(pos*stride,head*stride)
   if(tail)attr.addUpdateRange(0,tail*stride)
   attr.needsUpdate=true
  }
 }
 return {root,update}
}

export function convoy(scene,site,kit,place){
 const lead=car(plan.car,kit,true,false),empty=car(plan.car,kit,false,false)
 const dust=curtain(site.sun),fleet=new T.Group()
 fleet.add(lead.root)
 for(const pos of plan.cars.slice(2)){
  const o=place(empty.root.clone(),pos)
  o.position.z-=plan.car.sink
  fleet.add(o)
 }
 scene.add(dust.root,fleet)
 const dig=new T.Group()
 scene.add(dig)
 const work=heavyView({scene:dig,metal:kit.metal,support:(x,y,z)=>z,
  looseSoil:new T.MeshStandardMaterial({map:kit.terrain.map,roughness:1})})
 site.heavy=plan.excavators.map(({x,y,yaw:a},i)=>Object.assign(
  initializeChassis({id:i+1,kind:'excavator',x,y,a}),{dust:i?.24:.04,hours:i?4:0}))
 function update(eye,frame,g){
  const {column,lead:p}=frame
  place(lead.root,p)
  lead.roll(p.metres,p.steer,p)
  for(const [i,h] of column.entries())Object.assign(site.heavy[i],{x:h.x,y:h.y,a:h.yaw,phase:h.v?'drive':'ready',kw:h.v?.86:0,
   v:h.v,sink:roadDust,wheelAngle:h.angle,metres:h.s})
  site.t=frame.time
  work(site,eye,futureGround,g.density,0,dust.root.material,[])
  dust.update(frame.elapsed)
 }
 return {fleet,dig,update}
}
