// The title excursion owns its scene, ground contacts and clock. There
// is deliberately no mission parameter, save slot, command or tick here.
import * as T from 'three'
import {terrainState} from './terrain.mjs'
import {SENSOR} from './exposure.mjs'
import {surfaceSky} from './planets.mjs'
import {skyMatrix} from './stars.mjs'
import {solarMaps} from './shadows.mjs'
import {photoSoil} from './photo-soil.mjs'
import {prepareView} from './prepare-view.mjs'
import {helmetView} from './helmet.mjs'
import {pack} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {attachCharts} from './surface-chart.mjs'
import {attachRecess} from './weathering.mjs'
import {airlock} from './future-airlock.mjs'
import {car} from './future-car.mjs'
import {convoy} from './future-traffic.mjs'
import {factories} from './future-factory.mjs'
import {shells} from './future-shell.mjs'
import {machines} from './future-machines.mjs'
import {ports} from './future-ports.mjs'
import {field} from './future-field.mjs'
import {plan,futureGround,rideAt,cleared} from './future-plan.mjs'
import {lunarSky} from './future-sky.mjs'
import {distanceFromTrail} from './future-relief.mjs'
import {firedRoad} from './future-road.mjs'
import {updateTracks} from './future-tracks.mjs'

const V=(...v)=>new T.Vector3(...v)
// Estimate the part of the lower hemisphere occupied by sunlit soil.
// Each of the two annuli carries half the diffuse projected solid angle.
// The distant horizon is common to the lit southeast slope. Short rays
// account for local crater walls and reverse slopes on the wheel trail.
export function reflectedSun(x,y,s){
 let sum=0
 for(let i=0;i<24;i++){
  const a=i*2.39996323,r=i%2?3.6:10.5,u=x+r*Math.cos(a),v=y+r*Math.sin(a)
  const z=futureGround(u,v)
  const dx=futureGround(u+.5,v)-futureGround(u-.5,v)
  const dy=futureGround(u,v+.5)-futureGround(u,v-.5)
  const cosine=(s.z-dx*s.x-dy*s.y)/Math.hypot(1,dx,dy)
  if(cosine<=0)continue
  let f=1
  for(let d=1;d<84;d*=1.86){
   const rise=(z+.018-futureGround(u+d*s.x,v+d*s.y))/d+s.z
   f=Math.min(f,Math.max(0,.5+rise/.0093))
   if(!f)break
  }
  sum+=cosine*f
 }
 return .145*sum/24
}
export function place(o,p){
 o.position.set(p.x,p.y,p.z)
 o.rotation.set(p.roll||0,-(p.pitch||0),p.yaw||0,'ZYX')
 return o
}
export function faces(o){
 let n=0
 o.traverseVisible(q=>{if(q.isMesh)n+=(q.geometry.index||q.geometry.attributes.position).count/3*(q.count??1)})
 return n
}
// Generic attribute values are shared across VAOs. A packed mesh without
// a visibility bake must see open ground even after a visor or a lamp
// used the same attribute location for a different purpose.
export function openGround(g){
 const a=g.attributes
 if(a.visibility&&a.stowed)return
 const open=a.visibility||new T.BufferAttribute(new Uint8Array(a.position.count*2).fill(255),2,true)
 if(!a.visibility)g.setAttribute('visibility',open)
 if(!a.stowed)g.setAttribute('stowed',open)
}

export function futureView({renderer,hardware,environment,landscape,stars,detector,expose,viewport,detail}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.055,13000)
 scene.background=new T.Color(0);scene.environment=environment
 camera.up.set(0,0,1)
 const helmet=helmetView(scene,renderer)
 const ground=landscape(scene,futureGround),soil=photoSoil(ground.terrain.material)
 const s=lunarSky(plan.utc),direction=V(s.x,s.y,s.z),sky=surfaceSky(stars.sky)
 const rotation=new T.Matrix3().set(...skyMatrix(Date.parse(plan.utc)/1000))
 const site={terrain:terrainState(),port:{x:0,y:0,tiles:0},sun:{...s,vis:1},cleared,rovers:[],heavy:[]}
 site.footings=[plan.hall,...plan.homes,...plan.greenhouses]
 const sun=new T.DirectionalLight(0xfffbf5,SENSOR),bounce=new T.HemisphereLight(0,0xfffaf2,SENSOR*.018)
 const scatter=new T.AmbientLight(0xe0e8ff,SENSOR*.009),shine=new T.DirectionalLight(0x9fc2ff,SENSOR*.000119*s.earth)
 shine.position.set(...s.earthDir);bounce.position.set(0,0,1)
 scene.environmentIntensity=SENSOR*.018/Math.PI
 scene.add(sun,sun.target,bounce,scatter,shine,sky.mesh)
 const maps=solarMaps(scene,sun,renderer.capabilities.maxTextureSize)
 const {earth}=ground
 earth.material.uniforms.uSun.value.copy(direction)
 earth.material.uniforms.uGain.value=SENSOR*.3
 // The night-side urban return of the orbital close-up overwhelms a
 // narrow crescent at this phase on the surface. Mask that return only.
 earth.material.fragmentShader=earth.material.fragmentShader.replace('uGain*c,1.',
  'uGain*c*mix(.045,1.,smoothstep(-.035,.04,dot(a,uSun))),1.')
 earth.scale.setScalar(11)
 firedRoad(ground.terrain,plan)
 const kit={metal:hardware.metal,terrain:ground.terrain.material,ground:futureGround,mesh(fn,fine=true){
  const g=fine?withDetail(()=>pack(fn)):pack(fn)
  openGround(g)
  const f=g.attributes.finish
  for(let i=0;i<f.count;i++)f.setX(i,f.getX(i)|64)
  const mesh=new T.Mesh(g,hardware.metal)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
 }}
 const lock=airlock(plan.airlock,kit),auto=car(plan.car,kit,true,true,true)
 const traffic=convoy(scene,site,kit,place)
 kit.lock=lock.root
 const works=factories(plan,kit)
 scene.add(works.root)
 const base=shells(plan,kit),equipment=machines(plan,kit)
 const docks=ports(plan,kit)
 const power=field(plan,kit)
 scene.add(base.root,equipment.root,docks.root,power.root)
 scene.add(place(lock.root,plan.airlock),auto.root)
 scene.traverse(o=>{if(o.material?.userData.hardware)openGround(o.geometry)})
 lock.root.name='airlock';auto.root.name='car'
 const models={airlock:lock.root,car:auto.root,fleet:traffic.fleet,excavators:traffic.dig}
 Object.assign(models,{shells:base.root,equipment:equipment.root,docks:docks.root})
 models.field=power.root
 for(const name of ['stage1','stage2','stage3','stage4','factory']){
  models[name]=works.root.getObjectByName(name)
 }
 const start=plan.airlock
 let quality,patch='',reflected=.018
 function layout(u){
  const {frame,graphics:g}=u
  const {car:p,door}=frame
  place(auto.root,p)
  updateTracks(site,frame)
  const other=rideAt(Math.min(plan.route.at(-1).s,p.s+3))
  auto.roll(p.s,Math.atan2(Math.sin(other.yaw-p.yaw),Math.cos(other.yaw-p.yaw)),p)
  lock.open(door,p.s)
  auto.cabin?.(start,door)
  viewport(u)
  if(g!==quality){
   quality=g
   soil(g)
   detail(g)
   ground.nearDetail.value.set([0,.55,1,1.45][g.density],g.reach,[2,1,0][g.texture])
  }
  const flat=u.camera
  camera.position.set(...(flat?.eye||(frame.seated?frame.rear:[start.x-5,start.y+1.65,start.z+1.64])))
  const eye=camera.position
  traffic.update(eye,frame,g)
  works.update(eye,frame,g)
  base.update(eye,frame,g)
  equipment.update(eye,frame,g)
  docks.update(eye,frame,g)
  if(flat)camera.lookAt(...flat.target)
  else camera.rotation.set(Math.PI/2+u.alt,0,u.az,'ZXY')
  camera.fov=flat?.fov||60
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  const goal=flat?.focus?V(...flat.focus):eye.clone()
  goal.z=futureGround(goal.x,goal.y)+2
  power.update(eye,frame,g,goal)
  const inside=Math.abs(eye.x-start.x)<10&&Math.abs(eye.y-start.y)<3.4&&eye.z-start.z<6
  ground.reshape(site,goal,g.density,true,eye,g.soft,g.microRelief)
  earth.position.set(...s.earthDir).multiplyScalar(11000).add(eye)
  sun.target.position.copy(goal)
  sun.position.copy(goal).addScaledVector(direction,600)
  maps(direction,true,g)
  const path=Math.max(0,(start.x+start.length/2-eye.x)/direction.x)
  const visible=!inside||Math.abs(eye.y-start.y+direction.y*path)<2.35*door&&eye.z-start.z+direction.z*path<4.54
  // The liner cuts the ground hemisphere down to the solid angle of
  // the aperture. Keep direct rays through the actual moving leaves.
  const aperture=inside?.035+.14*door+.18*door/(1+.092*path*path):1
  const trail=!inside&&distanceFromTrail(eye.x,eye.y)<55&&eye.z-goal.z<24
  const patchKey=Math.round(goal.x/2)+'/'+Math.round(goal.y/2)
  if(trail&&patch!==patchKey){
   patch=patchKey
   reflected=reflectedSun(goal.x,goal.y,s)
  }
  const albedo=trail?reflected:.018
  // The meter must retain detail in the sunlit mouth while the doors
  // open, even when almost all of the metering window is in shadow.
  camera.userData.maxFilmGain=inside?(visible?110:385)+1250*(1-door):trail?74:52
  camera.userData.printScale=trail?1.48:1
  scatter.intensity=SENSOR*aperture*(g.level==='photoreal'?.008:.012)
  scene.userData.groundFlux=bounce.intensity=SENSOR*albedo*aperture
  scene.environmentIntensity=bounce.intensity/Math.PI
  scene.userData.solarSight=visible?1:0
  scene.userData.distant=eye.z-goal.z>32
  sky.update(camera,direction,false,scene.userData.solarSight)
 }
 const prepared=new WeakSet()
 let frames=0
 function* materials(){
  yield* hardware.prepareMaps()
  const todo=new Set()
  scene.traverseVisible(o=>{
   if(o.material===kit.metal&&o.geometry.userData.detailed&&!prepared.has(o.geometry))todo.add(o.geometry)
  })
  for(const g of todo){
   if(!g.attributes.weather)weatherVertices(g,'foundation',{})
   attachCharts(g);attachRecess(g);prepared.add(g)
   yield
  }
 }
 function* prepare(u){
  layout(u)
  const job=prepareView(renderer,true)
  detector.configure(scene,u.graphics)
  job.collect(scene,camera,detector.hdr)
  yield* job.submit(u.graphics.photoFinish?materials:null)
  draw(u,0)
 }
 function draw(u,dt){
  if(__QA__){frames++;renderer.info.autoReset=false;renderer.info.reset()}
  layout(u)
  const light=detector.configure(scene,renderer.xr.isPresenting?null:u.graphics)
  function render(eye,viewport){
   eye.userData.maxFilmGain=camera.userData.maxFilmGain
   eye.userData.printScale=camera.userData.printScale
   sky.update(eye,direction,false,scene.userData.solarSight)
   // The two solar projections are fixed to the observer's ground
   // position. Neither the sun nor the machines move between eyes.
   const shadow=renderer.shadowMap,auto=shadow.autoUpdate
   if(viewport?.eye===1)shadow.autoUpdate=false
   try{expose(scene,eye,direction,rotation,viewport?dt/2:dt,u,viewport,light)}
   finally{shadow.autoUpdate=auto}
  }
  if(renderer.xr.isPresenting)helmet.draw(u,camera,render)
  else render(camera)
 }
 return {prepare,draw,...(__QA__?{scene,camera,models,ground,faces,renderer,frameCount:()=>frames}:{})}
}
