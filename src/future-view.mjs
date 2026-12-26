// The title excursion owns its scene, ground contacts and clock. There
// is deliberately no mission parameter, save slot, command or tick here.
import * as T from 'three'
import {terrainState} from './terrain.mjs'
import {bounceField} from './future-bounce.mjs'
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
import {tourCar} from './future-car.mjs'
import {fixtureLight} from './future-visor.mjs'
import {concourse} from './future-concourse.mjs'
import {streetlights} from './future-lighting.mjs'
import {railway} from './future-rail.mjs'
import {haul} from './future-haul.mjs'
import {crew} from './future-crew.mjs'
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
import {detailScale} from './optical-scale.mjs'
import {scanSet,scanLevel} from './scan-assets.mjs'
import {prepareRocks} from './scan-rocks.mjs'

const V=(...v)=>new T.Vector3(...v)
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

// All rings outside the two solar projections can be omitted from the
// depth pass. The terrain starts at the origin, ordered from the centre
// outwards. Changing the survey location preserves that index order.
function limitTourDepth(terrain){
 const g=terrain.geometry,p=g.attributes.position
 // The larger XR projection reaches hypot(280,240,48) m from the
 // observer. Allow for grid recentering (11 m on each axis) and rounding.
 const last=g.index.array.findIndex(i=>Math.max(Math.abs(p.getX(i)),Math.abs(p.getY(i)))>400)
 const count=last<0?Infinity:last-last%3
 let clip=false
 terrain.onBeforeShadow=()=>{if(clip)g.setDrawRange(0,count)}
 terrain.onAfterShadow=()=>{if(clip)g.setDrawRange(0,Infinity)}
 return graphics=>{
  clip=!!graphics.tourVR&&graphics.distance<=240
  for(const o of terrain.children)if(o.material===terrain.material)o.castShadow=!clip
 }
}

export function futureView({renderer,hardware,landscape,stars,detector,expose,viewport,detail}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.055,13000)
 scene.userData.lensHood=true
 scene.background=new T.Color(0)
 camera.up.set(0,0,1)
 const helmet=helmetView(scene,renderer)
 const ground=landscape(scene,futureGround),soil=photoSoil(ground.terrain.material)
 const depthLimit=limitTourDepth(ground.terrain)
 const s=lunarSky(plan.utc),direction=V(s.x,s.y,s.z),sky=surfaceSky(stars.sky)
 const rotation=new T.Matrix3().set(...skyMatrix(Date.parse(plan.utc)/1000))
 const site={terrain:terrainState(),port:{x:0,y:0,tiles:0},sun:{...s,vis:1},cleared,rovers:[],heavy:[]}
 site.footings=[plan.hall,...plan.homes,...plan.greenhouses]
 const sun=new T.DirectionalLight(0xfffbf5,SENSOR)
 const shine=new T.DirectionalLight(0x9fc2ff,SENSOR*.000119*s.earth)
 shine.position.set(...s.earthDir)
 scene.add(sun,sun.target,shine,sky.mesh)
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
 const fieldLight=bounceField(renderer,scene,sun,futureGround,direction,plan)
 const metal=hardware.tourMetal(fieldLight.tune)
 const scans=scanSet(renderer)
 const kit={metal,scans,slabs:[],terrain:ground.terrain.material,ground:futureGround,mesh(fn,fine=true){
  const g=fine?withDetail(()=>pack(fn)):pack(fn)
  openGround(g)
  const f=g.attributes.finish
  for(let i=0;i<f.count;i++)f.setX(i,f.getX(i)|64)
  const mesh=new T.Mesh(g,metal)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
 }}
 const lock=airlock(plan.airlock,kit),auto=tourCar(plan.car,kit)
 const drive=scene.userData.drive={root:auto.root,radius:plan.car.radius}
 const traffic=convoy(scene,site,kit,place)
 drive.lead=traffic.fleet.children[0]
 kit.lock=lock.root
 const works=factories(plan,kit)
 scene.add(works.root)
 const base=shells(plan,kit),equipment=machines(plan,kit)
 const docks=ports(plan,kit)
 const power=field(plan,kit)
 const flood=streetlights(plan,kit)
 const village=[concourse(plan,kit),crew(plan,kit),railway(plan,kit),haul(plan,kit)]
 for(const part of village)scene.add(part.root)
 scene.add(base.root,equipment.root,docks.root,power.root)
 scene.add(place(lock.root,plan.airlock),auto.root)
 scene.traverse(o=>{
  if(o.material?.userData.hardware)openGround(o.geometry)
  fixtureLight(o)
  if(o.material!==metal)fieldLight.install(o.material)
 })
 lock.root.name='airlock';auto.root.name='car'
 const models={airlock:lock.root,car:auto.root,fleet:traffic.fleet,excavators:traffic.dig}
 Object.assign(models,{shells:base.root,equipment:equipment.root,docks:docks.root})
 models.field=power.root
 models.concourse=village[0].root;models.crew=village[1].root
 models.train=village[2].root;models.haul=village[3].root
 for(const name of ['stage1','stage2','stage3','stage4','factory']){
  models[name]=works.root.getObjectByName(name)
 }
 const start=plan.airlock
 let quality
 function layout(u){
  const {frame,graphics:g}=u
  const {car:p,door}=frame
  const flat=u.camera
  const motion=u.blur&&scanLevel(g)&&(!u.freeze||flat?.shutter)
  drive.speed=motion?p.v:0
  drive.leadSpeed=motion?frame.lead.v:0
  drive.onboard=!flat&&frame.seated
  camera.fov=flat?.fov||60
  const lod=detailScale(camera.fov,g.tourVR)
  camera.position.set(...(flat?.eye||(frame.seated?frame.rear:[start.x-5,start.y+1.65,start.z+1.64])))
  const eye=camera.position
  place(auto.root,p)
  auto.select(g,eye,lod)
  auto.root.traverse(o=>{if(o.material?.userData?.optical)fieldLight.install(o.material)})
  updateTracks(site,frame)
  const other=rideAt(Math.min(plan.route.at(-1).s,p.s+3))
  auto.roll(p.s,Math.atan2(Math.sin(other.yaw-p.yaw),Math.cos(other.yaw-p.yaw)),p)
  lock.open(door,p.s,g.tourVR&&eye.distanceToSquared(lock.root.position)>140**2)
  auto.cabin?.(start,door)
  viewport(u)
  if(g!==quality){
   quality=g
   soil(g)
   detail(g)
   for(const m of kit.slabs)if(scanLevel(g)!==!!m.defines.SURFACE_SCANS){
    if(scanLevel(g))m.defines.SURFACE_SCANS=1
    else delete m.defines.SURFACE_SCANS
    m.needsUpdate=true
   }
   ground.nearDetail.value.set([0,.55,1,1.45][g.density],g.reach,[2,1,0][g.texture])
  }
  flood(eye,frame,g)
  traffic.update(eye,frame,g,lod,motion,drive.onboard)
  works.update(eye,frame,g)
  base.update(eye,frame,g,lod)
  equipment.update(eye,frame,g,lod)
  docks.update(eye,frame,g)
  if(flat)camera.lookAt(...flat.target)
  else camera.rotation.set(Math.PI/2+u.alt,0,u.az,'ZXY')
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  const goal=flat?.focus?V(...flat.focus):eye.clone()
  goal.z=futureGround(goal.x,goal.y)+2
  power.update(eye,frame,g,goal)
  for(const part of village)part.update(eye,frame,g,lod)
  const inside=Math.abs(eye.x-start.x)<10&&Math.abs(eye.y-start.y)<3.4&&eye.z-start.z<6
  ground.reshape(site,goal,g.density,true,eye,g.soft,g.microRelief,scanLevel(g)?camera:null,!!g.tourVR)
  depthLimit(g)
  earth.position.set(...s.earthDir).multiplyScalar(11000).add(eye)
  sun.target.position.copy(goal)
  sun.position.copy(goal).addScaledVector(direction,600)
  maps(direction,true,g)
  const path=Math.max(0,(start.x+start.length/2-eye.x)/direction.x)
  const visible=!inside||Math.abs(eye.y-start.y+direction.y*path)<2.35*door&&eye.z-start.z+direction.z*path<4.54
  const trail=!inside&&distanceFromTrail(eye.x,eye.y)<55&&eye.z-goal.z<24
  // The meter must retain detail in the sunlit mouth while the doors
  // open, even when almost all of the metering window is in shadow.
  const hall=plan.hall
  const inHall=Math.hypot(eye.x-hall.x,Math.max(0,Math.abs(eye.y-hall.y)-30),Math.max(0,eye.z-hall.z-8))<20
  camera.userData.maxFilmGain=inside?(visible?110:385)+1250*(1-door):inHall&&!g.tourVR?132:trail?74:52
  if(__QA__)camera.userData.fixedPrint=flat?.gain
  camera.userData.printScale=inside?1+.76*(1-door):trail?1.48:1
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
  if(scanLevel(u.graphics))yield* fieldLight.prepare()
  const job=prepareView(renderer,true)
  detector.configure(scene,u.graphics)
  job.collect(scene,camera,detector.hdr)
  yield* job.submit(u.graphics.photoFinish?materials:null)
  draw(u,0)
 }
 // The card already linked the light rig for the headset. Queue the
 // flat-screen variants together while that rig still draws the journey.
 // Capture every variant before changing defines back to the preview.
 function* screenPrograms(u){
  if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
  layout(u)
  detector.configure(scene,u.graphics)
  const job=prepareView(renderer,true)
  job.collect(scene,camera,detector.hdr)
  yield* job.submit(null,true)
 }
 function draw(u,dt){
  if(__QA__){frames++;renderer.info.autoReset=false;renderer.info.reset()}
  layout(u)
  const light=detector.configure(scene,renderer.xr.isPresenting?null:u.graphics)
  function render(eye,viewport){
   eye.userData.maxFilmGain=camera.userData.maxFilmGain
   eye.userData.printScale=camera.userData.printScale
   sky.update(eye,direction,false,scene.userData.solarSight)
   if(!viewport?.eye)fieldLight.update(camera.position,u.graphics,u.frame.door)
   // The two solar projections are fixed to the observer's ground
   // position. Neither the sun nor the machines move between eyes.
   const shadow=renderer.shadowMap,auto=shadow.autoUpdate
   const matrices=scene.matrixWorldAutoUpdate
   if(viewport?.eye===1){
    shadow.autoUpdate=false
    if(u.graphics.tourVR)scene.matrixWorldAutoUpdate=false
   }
   // Shade a smaller HDR buffer before resolving the two native eye rectangles.
   if(viewport&&u.graphics.tourVR)viewport.sceneScale=.72
   try{expose(scene,eye,direction,rotation,viewport?dt/2:dt,u,viewport,light)}
   finally{shadow.autoUpdate=auto;scene.matrixWorldAutoUpdate=matrices}
  }
  if(renderer.xr.isPresenting)helmet.draw(u,camera,render)
  else render(camera)
 }
 return {prepare,draw,screenPrograms,preload:g=>{if(scanLevel(g))return Promise.all([scans.prepare(true),prepareRocks(renderer)])},
  ...(__QA__?{scene,camera,models,ground,faces,renderer,frameCount:()=>frames}:{})}
}
