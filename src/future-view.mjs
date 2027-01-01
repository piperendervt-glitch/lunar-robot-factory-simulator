// The title excursion owns its scene, ground contacts and clock. There
// is deliberately no mission parameter, save slot, command or tick here.
import {made} from './loading.mjs'
import * as T from 'three'
import {boarder} from './future-boarder.mjs'
import {tourDisplay} from './tour-display.mjs'
import {boarding,boardSeconds} from './future-board.mjs'
import {terrainState} from './terrain.mjs'
import {bounceField} from './future-bounce.mjs'
import {SENSOR,filmLimit} from './exposure.mjs'
import {surfaceSky,planet,planetFromMoon} from './planets.mjs'
import {orbitAvailable} from './orbit-atlas.mjs'
import {skyMatrix} from './stars.mjs'
import {solarMaps,groundWindow,solarShader} from './shadows.mjs'
import {tourShadowCache,tourShadowMaterials,anchorSun} from './future-shadow.mjs'
import {groundPatch} from './vr-ground-patch.mjs'
import {surveyWindow,convoyCrop} from './future-frustum.mjs'
import {wallRuns} from './future-wall-cut.mjs'
import {brokenBlocks} from './future-blocks.mjs'
import {photoSoil} from './photo-soil.mjs'
import {photoFlag} from './photo-light.mjs'
import {collectVisit} from './visit-warm.mjs'
import {outsidePicture,outsideSun} from './visit-picture.mjs'
import {prepareView} from './prepare-view.mjs'
import {helmetView} from './helmet.mjs'
import {wearerMap} from './wearer-shadow.mjs'
import {ownSuit,litGrips} from './trial-suit.mjs'
import {litDoors} from './trial-doors.mjs'
import {pack} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {attachCharts} from './surface-chart.mjs'
import {attachRecess} from './weathering.mjs'
import {airlock,cover} from './future-airlock.mjs'
import {lockBright} from './future-lock-bright.mjs'
import {tourSurvey} from './future-survey.mjs'
import {groundSun} from './future-ground-sun.mjs'
import {gravelLane} from './future-gravel.mjs'
import {stationSigns} from './future-signs.mjs'
import {changeover} from './future-lock-atlas.mjs'
import {tourCar} from './future-car.mjs'
import {fixtureLight} from './future-visor.mjs'
import {lookoutRail} from './future-lookout.mjs'
import {concourse} from './future-concourse.mjs'
import {arrivalSite} from './arrival-site.mjs'
import {streetlights} from './future-lighting.mjs'
import {railway} from './future-rail.mjs'
import {haul} from './future-haul.mjs'
import {crew,walkingPath} from './future-crew.mjs'
import {pressedByBoot} from './future-dressing.mjs'
import {convoy} from './future-traffic.mjs'
import {factories} from './future-factory.mjs'
import {fixedLayout} from './future-batches.mjs'
import {shells} from './future-shell.mjs'
import {terraceBuildings} from './future-retaining.mjs'
import {growingHouses} from './future-dome.mjs'
import {lightVisitor} from './room-dome.mjs'
import {machines} from './future-machines.mjs'
import {ports} from './future-ports.mjs'
import {field} from './future-field.mjs'
import {lightingLayout} from './future-network.mjs'
import {plan as sitePlan,futureGround,cleared} from './future-plan.mjs'
import {buildSite} from './future-build-site.mjs'
import {distantPhase,distantGlobe,earthDistance} from './future-sky.mjs'
import {seenUtc,daylightAt,earthSpin,rideDay} from './future-date.mjs'
import {cinematicDay,cinematicFov,lookoutStart} from './cinematic.mjs'
import {distanceFromTrail,gradedApron} from './future-relief.mjs'
import {screenedAlbedo} from './future-sun-grid.mjs'
import {firedRoad} from './future-road.mjs'
import {sunPatches,apronLight} from './future-apron-light.mjs'
import {stoneResponse,horizonSize} from './future-trail-light.mjs'
import {updateTracks} from './future-tracks.mjs'
import {detailScale} from './optical-scale.mjs'
import {scanSet,scanLevel} from './scan-assets.mjs'
import {prepareRocks} from './scan-rocks.mjs'

const plan=lightingLayout(sitePlan,futureGround)
const V=(...v)=>new T.Vector3(...v)
// The smooth tour has a point source in the ordinary depth maps.
// Specialise only materials that already switch programs between
// unscanned preview geometry and the detailed flat-screen view.
const pointSun=g=>!!g?.tourVR&&g.soft===false
// The same metal is used on complete machines and on instanced parts.
// Group the two program variants within each opaque material. Otherwise
// every change repeats the program lookup and light uniform upload.
function opaqueOrder(a,b){
 return a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||a.material.id-b.material.id||
  Number(!!a.object.isInstancedMesh)-Number(!!b.object.isInstancedMesh)||a.z-b.z||a.id-b.id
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

// All rings outside the two solar projections can be omitted from the
// depth pass. The terrain starts at the lock, ordered from the centre
// outwards. Changing the survey location preserves that index order.
export function limitTourDepth(terrain,origin,sun){
 const g=terrain.geometry,p=g.attributes.position,all=g.index
 const {x,y}=origin
 // The larger XR projection reaches hypot(280,240,48) m from the
 // observer. Allow for grid recentering (11 m on each axis) and rounding.
 const last=all.array.findIndex(i=>Math.max(Math.abs(p.getX(i)-x),Math.abs(p.getY(i)-y))>400)
 const count=last<0?Infinity:last-last%3
 // The narrow solar camera's horizontal axis lies in the survey plane.
 // Only triangles spanning its 32 m strip can contribute, whatever
 // changes in tyre impressions, heights or normals. Keep a 5 m
 // guard for grid recentering, then a margin for the convoy crop.
 const n=Math.hypot(sun.x,sun.y),dx=-sun.y/n,dy=sun.x/n
 const offset=new Float32Array(p.count),indices=all.array
 for(let i=0;i<p.count;i++)offset[i]=(p.getX(i)-x)*dx+(p.getY(i)-y)*dy
 let size=0,tail=all.count
 const selected=new Uint32Array(all.count)
 for(let i=0;i<all.count;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2]
  const low=Math.min(offset[a],offset[b],offset[c]),high=Math.max(offset[a],offset[b],offset[c])
  if(low>31||high< -31)continue
  if(low>21||high< -21){
   selected[--tail]=c;selected[--tail]=b;selected[--tail]=a
  }else{
   selected[size++]=a;selected[size++]=b;selected[size++]=c
  }
 }
 selected.copyWithin(size,tail)
 const strip=new T.BufferAttribute(selected.slice(0,size+all.count-tail),1)
 const bed=terrain.userData.xrBed
 const patch=bed&&(bed.patch=groundPatch(terrain,origin,strip,bed.centre.value))
 const windowIndex=surveyWindow(terrain,origin,patch?.cover)
 const cuts=patch?[windowIndex,strip,patch.cover]:[windowIndex,strip]
 // The closed lock hides the survey, and the shuttle starts above
 // the narrow shadow strip. Neither first frame uses both cuts.
 terrain.userData.visitGeometry=()=>cuts.map(i=>new T.BufferGeometry().setIndex(i))
 // Draw the expensive soil once opaque structures have filled depth.
 terrain.renderOrder=1
 function limitHorizon(renderer,mesh,camera,light){
  // Extent of this orthographic light frustum on the two survey axes.
  // The first 32 bands of the horizon are square, with a 16 m pitch
  // and 128 quads per side. Never truncate a band intersecting a corner.
  const e=light.matrixWorld.elements,d=(light.far+light.near)*.5
  const u=(light.left+light.right)*.5,v=(light.bottom+light.top)*.5
  const extent=i=>Math.abs(e[i+12]+u*e[i]+v*e[i+4]-d*e[i+8]-(i?origin.y:origin.x))
   +(light.right-u)*Math.abs(e[i])+(light.top-v)*Math.abs(e[i+4])+(d-light.near)*Math.abs(e[i+8])
  const reach=Math.max(extent(0),extent(1))+.1
  if(reach<1280)this.geometry.setDrawRange(0,Math.max(0,Math.ceil((reach-768)/16))*128*4*6)
 }
 function restoreHorizon(){this.geometry.setDrawRange(0,Infinity)}
 let clip=false
 terrain.onBeforeShadow=(renderer,mesh,camera,light)=>{
  const shift=Math.abs((light.position.x-origin.x)*dx+(light.position.y-origin.y)*dy+.5*(light.left+light.right))
  if(Math.abs(light.right-light.left-32)<1e-6&&shift<14.99){
   g.setIndex(strip)
   if(shift<4.99)g.setDrawRange(0,size)
  }else{
   if(patch)g.setIndex(patch.cover)
   if(clip)g.setDrawRange(0,count)
  }
 }
 terrain.onAfterShadow=()=>{
  g.setIndex(all)
  g.setDrawRange(0,Infinity)
 }
 return graphics=>{
  patch?.update()
  clip=!!graphics.tourVR&&graphics.distance<=240
  for(const o of terrain.children)if(o.material===terrain.material){
   // Even the first horizon ring (768 m) is beyond the XR light volumes.
   o.castShadow=o.receiveShadow=!clip
   o.renderOrder=1
   o.onBeforeShadow=limitHorizon
   o.onAfterShadow=restoreHorizon
  }
 }
}

export function* futureView({renderer,hardware,landscape,stars,detector,expose,viewport,detail,preview,prime,onCancel}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.055,13000)
 const cinematic=!!preview?.cinematic,lookout=!!preview?.lookout
 // A style change can cancel the generator at its very first yield.
 let channel,helmet,gravel,project
 onCancel?.(dispose)
 scene.userData.cinematic=camera.userData.cinematic=cinematic
 scene.userData.lensHood=true
 scene.background=new T.Color(0)
 camera.up.set(0,0,1)
 const entry=lookout?lookoutStart:{x:plan.airlock.x-5,y:plan.airlock.y+1.65}
 if(!prime)yield
 const utc=lookout?rideDay:seenUtc(),own=cinematic||utc!==plan.utc
 // Only the default day uses the film Sun. A date chosen with T keeps its real sky.
 const day=cinematic&&utc===rideDay?cinematicDay():daylightAt(utc),s=day.sky
 const direction=V(...day.direction),sky=surfaceSky(stars.sky)
 const rotation=new T.Matrix3()
 if(own){
  direction.lit=day.lit
  const [a,b,c]=s.equator
  rotation.set(a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2])
 }else rotation.set(...skyMatrix(Date.parse(utc)/1000))
 const site={terrain:terrainState(),port:{x:0,y:0,tiles:0},sun:{...s,vis:1,lit:day.lit},cleared,trail:distanceFromTrail,rovers:[],heavy:[]}
 site.footings=[plan.hall,...plan.homes,...plan.greenhouses]
 site.underBoot=pressedByBoot(plan,walkingPath(plan))
 site.clodAlbedo=(x,y)=>Math.abs(x-gradedApron.x)<gradedApron.halfWidth&&
  Math.abs(y-gradedApron.y)<gradedApron.halfLength?screenedAlbedo:.12
 const sun=new T.DirectionalLight(0xfffbf5,SENSOR*(own?Math.max(day.lit,1e-6):1))
 scene.userData.visorShadow=sun.shadow
 const shine=new T.DirectionalLight(0x9fc2ff,SENSOR*.000119*s.earth)
 shine.position.set(...s.earthDir)
 scene.add(sun,sun.target,shine,sky.mesh)
 const maps=solarMaps(scene,sun,renderer.capabilities.maxTextureSize,true)
 const distantSun=scene.children.find(o=>o.isDirectionalLight&&!o.intensity)
 tourShadowCache(scene,sun,distantSun,day)
 const receivers=tourShadowMaterials(distantSun)
 const previousTarget=V()
 const depths=plan.route.map(p=>direction.dot(p))
 const depthOrigin=direction.clone().multiplyScalar((Math.min(...depths)+Math.max(...depths))/2)
 let lastPair=-Infinity,nearTurn=false,farTime=-Infinity,farQuality
 let parkedQuality,parkedTime=-Infinity
 const fieldLight=bounceField(renderer,scene,sun,futureGround,direction,plan,cinematic)
 const metal=hardware.tourMetal(fieldLight.tune)
 // The lock is seen from arm's length. Its metal keeps the photographs.
 const lockMetal=hardware.tourMetal(fieldLight.tune,true)
 const boardMetal=hardware.tourMetal(fieldLight.tune)
 boardMetal.defines.PLANE_RECEIVER=1
 boardMetal.defines.SIGN_BACK=1
 const scans=scanSet(renderer)
 // The close crew and the specimen rocks can first arrive after
 // the initial traversal, while either solar projection is active.
 function install(m){
  receivers.add(m)
  if(m!==metal&&m!==boardMetal&&m!==lockMetal)fieldLight.install(m)
 }
 const kit={cinematic,utc,sky:s,metal,boardMetal,scans,slabs:[],grains:fieldLight.grains,sheets:fieldLight.sheets,install,
  ground:futureGround,mesh(fn,fine=true){
  const g=fine?withDetail(()=>pack(fn)):pack(fn)
  openGround(g)
  const f=g.attributes.finish
  // This material has no projected assembly photograph. Reserve bit 5
  // for shiftFinish, which already accounts for the full dust column.
  for(let i=0;i<f.count;i++)f.setX(i,(f.getX(i)&31)|64)
  const mesh=new T.Mesh(g,metal)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
 }}
 // A visitor can put on the headset at any yield of the card. Once
 // presenting, hand the thread back between the major builds so the
 // waiting room can render. Keep the same order and early program links.
 const presenting=()=>renderer.xr.isPresenting
 if(!prime||presenting())yield
 const lock=airlock(plan.airlock,kit)
 if(presenting())yield
 const auto=tourCar(plan.car,kit)
 if(presenting())yield
 lock.root.traverse(o=>{if(o.material===metal)o.material=lockMetal})
 const bright=lockBright(lock.root,scans)
 const drive=scene.userData.drive={root:auto.root,radius:plan.car.radius}
 const signs=changeover(stationSigns(plan,kit,renderer))
 scene.add(place(lock.root,plan.airlock),auto.root,signs.root)
 if(presenting())yield
 function finish(o){
  if(o.material?.userData.hardware)openGround(o.geometry)
  // Large workshop shells are cast as single sheets in site coordinates.
  // Prepare their conservative cuts once, before any eye submits them.
  if(o.material===metal&&o.isMesh&&!o.isSkinnedMesh&&!o.isBatchedMesh&&
     !o.morphTargetInfluences&&!o.userData.wallRuns&&o.geometry.attributes.position?.count>=49152)
   wallRuns(o)
  fixtureLight(o)
  install(o.material)
 }
 // Link the pressure vessel, its light rig, passengers and displays
 // while the buildings outside are still being made. The outer cover
 // gets the final soil shader only after the road has been graded.
 const indoor=[lock.root,auto.root,signs.root]
 const insideSign=o=>o.name==='lock'||o.name==='exit'||o.name==='check'
 if((prime||preview)&&renderer.extensions.has('KHR_parallel_shader_compile')){
  // The visit card already specifies the headset cut and its scanned
  // liner. Start the long metal and passenger links while the terrain
  // and workshops are still being made. A flat choice selects its own cut.
  const common=prime&&(!preview||preview.tourVR&&!preview.soft)
  if(common){
   sun.castShadow=distantSun.castShadow=true
   receivers.sync(preview)
  }
  else{
   detail(preview)
   maps(direction,true,preview)
   receivers.sync(preview)
   if(!preview.tourVR&&preview.density>=2)auto.select(preview,camera.position)
  }
  const objects=[]
  // Only the three internal displays share the initial camera's
  // volume. Compiling the timetable and exterior instanced poles here
  // would queue two long links ahead of the first interior picture.
  for(const root of [auto.root,lock.root,...signs.root.children.filter(insideSign)])root.traverseVisible(o=>{
   if(!o.material)return
   finish(o)
   // Without a known cut, only prime programs common to both choices.
   if(common&&(o.material===metal||o.material===lockMetal||o.material.userData.optical))return
   objects.push(o)
  })
  if(!common)for(const m of [metal,lockMetal])photoFlag(m,'TOUR_POINT_SUN',pointSun(preview))
  detector.prime(scene,camera,objects)
  renderer.getContext().flush()
  yield
 }
 helmet=helmetView(scene,renderer)
 channel=tourSurvey(cinematic?direction:null)
 site.gravel=gravel=gravelLane()
 // Give the compositor the card and its exit action before surveying
 // the first terrain mesh, even when the title already linked the cab.
 if(prime)yield
 // Survey the exterior in parallel with the slowest link, the optical
 // material in the cab. The regolith cover needs this same road shader.
 const ground=landscape(scene,futureGround,entry,channel,renderer,cinematic),soil=photoSoil(ground.terrain.material)
 if(presenting())yield
 // Give small fragments at the tyre tracks both solar windows and the
 // site survey before the material traversal. Shared terrain stays local.
 const clods=ground.prepareFragments()
 clods.material.onBeforeCompile=sh=>solarShader(sh)
 if(presenting())yield
 fieldLight.prepareRooms(channel)
 if(presenting())yield
 kit.terrain=ground.terrain.material
 kit.terrain.color.setRGB(.21,.207,.201)
 const skin=cover(plan.airlock,kit)
 lock.root.add(skin)
 const {earth}=ground
 if(own)distantGlobe(earth,s,SENSOR,earthSpin(rotation,utc),cinematic&&orbitAvailable?planetFromMoon:planet,day.lit<.05)
 else distantPhase(earth,s,SENSOR)
 // Both the surveyed rock samples and their distant substitutes share
 // the film response of the fines around them on this excursion.
 const bankActive={value:false}
 ground.lightStones(m=>{
  install(m)
  const compile=m.onBeforeCompile
  m.onBeforeCompile=(shader,renderer)=>{
   compile(shader,renderer)
   shader.uniforms.trailRegolith={value:ground.terrain.material.map}
   shader.fragmentShader=stoneResponse(shader.fragmentShader)
   if(shader.fragmentShader.includes('varying vec3 vBed;')){
    shader.uniforms.bankHorizon={value:bankDisc.horizon}
    shader.uniforms.earlyBed={value:bankDisc.early.texture}
    shader.uniforms.bankOrigin=ground.origin
    shader.uniforms.bankActive=bankActive
    shader.vertexShader=bankDisc.early.ridge+'uniform sampler2D earlyBed; uniform vec4 uSunSoil; uniform bool bankActive; uniform sampler2D bankHorizon; uniform vec2 bankOrigin; varying float bedDisc;\n'+shader.vertexShader
     // A shared edge of two chipped faces has two different normals.
     // Moving each receiver by the full terrain bias can separate
     // their shadow coordinates by several rows. Keep both within
     // half a near-map row of the physical contact.
     .replace('#include <shadowmap_vertex>',`
      #ifdef USE_INSTANCING
       ${T.ShaderChunk.shadowmap_vertex.replace('directionalLightShadows[ i ].shadowNormalBias',
        '(UNROLLED_LOOP_INDEX == 0 ? 9. / directionalLightShadows[ i ].shadowMapSize.y : directionalLightShadows[ i ].shadowNormalBias)')}
      #else
       #include <shadowmap_vertex>
      #endif
     `)
     .replace('vStone=position;vBed=bed;',`$&
      #ifdef USE_INSTANCING
       vec3 up=instanceMatrix[2].xyz;
       vStone=(instanceMatrix*vec4(position,1.)).xyz;
       vBed=vec3(-up.xy/max(1.e-9,up.z),bed.z*length(up));
      #endif
     `)
     .replace('#include <fog_vertex>',`$&
      vec2 b=vStone.xy-bankOrigin;
      float edge=max(abs(b.x),abs(b.y));
      bedDisc=1.;
      if(bankActive&&edge<16.&&vBed.z<.05){
       float groundSun=textureLod(bankHorizon,.5+b*vec2(2.,-2.)/${horizonSize}.,0.).r;
       // Fragments smaller than the relief map's vertical range share
       // the surveyed horizon of the patch that supports them.
       bedDisc=mix(groundSun,1.,max(smoothstep(13.,16.,edge),smoothstep(.022,.05,vBed.z)));
       ${bankDisc.early.stone.replaceAll('position.xy','vStone.xy').replaceAll('bed.xy','vBed.xy').replaceAll('bed.z','vBed.z')}
      }`)
    shader.fragmentShader='varying float bedDisc;\n'+shader.fragmentShader.replace(
     'directionalLight.color*soilSun','directionalLight.color*min(soilSun,bedDisc)')
   }
   kit.stonePool?.(shader)
  }
 })
 yield
 const traffic=convoy(scene,site,kit,place)
 drive.lead=traffic.fleet.children[0]
 kit.lock=lock.root
 yield
 const works=factories(plan,kit)
 scene.add(works.root)
 if(presenting())yield
 const base=shells(plan,kit)
 if(presenting())yield
 const equipment=machines(plan,kit)
 scene.userData.machineEye=equipment.selectEye
 yield
 const terraces=terraceBuildings(plan,kit)
 if(presenting())yield
 const domes=growingHouses(plan,kit)
 scene.add(terraces.root,domes)
 yield
 const passages=concourse(plan,kit)
 if(presenting())yield
 const sunlight=sunPatches(direction,fieldLight.survey,[
  terraces.root,domes,passages.root,...base.root.children.filter(unit=>unit.isGroup).map(unit=>unit.children[1]),
  works.root.getObjectByName('stage6'),works.root.getObjectByName('shed')
 ],undefined,cinematic)
 if(presenting())yield
 const banks=[]
 const levels=apronLight(fieldLight.survey,plan,sunlight,banks)
 fieldLight.facades(sunlight.patches.concat(banks),levels,cinematic?sunlight.shaded:undefined)
 if(presenting())yield
 let landing
 const bankDisc=firedRoad(ground.terrain,plan,direction,fieldLight.sheets,levels,channel?.takeBeds())
 yield
 const docks=ports(plan,kit)
 if(presenting())yield
 const power=field(plan,kit)
 if(presenting())yield
 const flood=streetlights(plan,kit)
 yield
 const village=[passages,crew(plan,kit,install)]
 if(presenting())yield
 village.push(railway(plan,kit))
 if(presenting())yield
 village.push(haul(plan,kit),signs)
 if(presenting())yield
 if(channel)ground.launchGrid()
 const depthLimit=limitTourDepth(ground.terrain,ground.origin.value,direction)
 const people=village[1]
 for(const part of village)scene.add(part.root)
 scene.add(base.root,equipment.root,docks.root,power.root,lookoutRail(plan,kit,futureGround))
 scene.add(place(lock.root,plan.airlock),auto.root)
 if(presenting())yield
 scene.traverse(finish)
 for(const root of [base.root,signs.root,...traffic.fleet.children.slice(1)])fixedLayout(root)
 if(presenting())yield
 const blocks=brokenBlocks(scene,ground,direction,plan)
 if(presenting())yield
 lock.root.name='airlock';auto.root.name='car'
 const models={airlock:lock.root,car:auto.root,fleet:traffic.fleet,excavators:traffic.dig}
 Object.assign(models,{shells:base.root,equipment:equipment.root,docks:docks.root})
 models.field=power.root
 models.terraces=terraces.root
 models.domes=domes
 models.concourse=village[0].root;models.crew=village[1].root
 models.train=village[2].root;models.haul=village[3].root
 models.signs=signs.root
 camera.userData.sunbreak=plan.factory
 camera.userData.moving=[drive.lead,traffic.dig,models.crew,models.train,models.haul,equipment.root,...works.moving]
 // The port and greenhouse posts animate inside otherwise fixed
 // buildings. Reproject just the suits alongside the factory pair.
 for(const site of [domes,docks.root])site.traverse(o=>{
  if(o.userData.inspect)camera.userData.moving.push(o)
 })
 camera.userData.sunBeam=direction
 for(const name of ['stage1','stage2','stage3','stage4','stage5','stage6','factory']){
  models[name]=works.root.getObjectByName(name)
 }
 const start=plan.airlock
 let quality,measured=0,visitor
 const lap=boarding(boardSeconds,plan.car.seats[2])
 let lapFitted=false
 function prepareVisitor(){
  if(visitor)return
  visitor=boarder(kit)
  visitor.root.traverse(finish)
  visitor.root.visible=false
  auto.root.add(visitor.root)
 }
 // The trial's visitor on foot: own body, instruments and breath. Nothing
 // of it exists until somebody walks, so the film of the ride is unchanged.
 const withWearer=wearerMap(renderer)
 let guest,worn=null
 const warmed=root=>root.traverse(o=>{for(const m of [o.material].flat())lightVisitor(m)})
 function adopt(){
  // Fittings made on first use get this scene's light like all others.
  for(const o of scene.children)if(!guest.known.has(o)){
   guest.known.add(o);o.userData.worn=true;warmed(o)
   o.traverse(q=>{if(q.isMesh&&q.material?.lights)finish(q)})
  }
 }
 function hostGuest(){
  if(guest)return
  guest={...ownSuit(),grips:litGrips(),doors:litDoors(),known:new Set(scene.children)}
  scene.add(guest.root,guest.doors.root)
  auto.root.add(guest.grips.root)
  adopt()
  warmed(guest.root)
 }
 // MeshStandardMaterial has no .lights flag. Wire the XR suit directly
 // to the same fixtures, enclosure and soil as the passengers.
 function lightWalker(mesh){
  fixtureLight(mesh)
  install(mesh.material)
  lightVisitor(mesh.material)
 }
 function walk(u,dt){
  if(!u.walker){worn=null;guest?.wear(null);if(guest)guest.grips.root.visible=guest.doors.root.visible=false;return}
  hostGuest()
  guest.light(renderer.xr.isPresenting,lightWalker)
  worn=helmet.step(u.walker.w,u,dt)
  if(worn)u.frame.eye=helmet.position(u.walker.w,u).toArray()
  guest.wear(worn)
  site.crew=u.walker.w.crew
  guest.doors.update(u.frame.elapsed,true)
  guest.grips.update(u.frame.time,u.grips,Math.abs(auto.root.position.x-start.x)<10,dt)
 }
 function instruments(u,dt){
  const lit=camera.position.distanceToSquared(lock.root.position)<8**2?.12:1
  // The Sun does not reach the visor behind the windows of the shuttle.
  helmet.update(u.walker.w,u,camera,dt,u.helmet&&{sun:direction,sunlight:u.frame.arrival?.inside?[0,0,0]:sun.color.toArray(),
   // In the headset let the shadow-tested beam illuminate the film.
   // A constant daylight estimate also glowed behind the terminal.
   around:renderer.xr.isPresenting?[0,0,0]:[.0125,.0123,.0119].map(x=>x*lit)})
  adopt()
 }
 const reachIn=new T.Matrix4(),palm=V(),reachAt=V(),seatRoot=new T.Group()
 scene.add(seatRoot)
 function seatedHands(u,host){
  reachIn.copy(host.matrixWorld).invert()
  const local=p=>palm.set(...p).applyMatrix4(reachIn).toArray()
  const hands=['left','right'].map((k,i)=>{
   if(!u.hands[k])return lap.hands[i]
   const p=local(u.hands[k]),control=u.hands.controllers?.[k]
   if(control?.orientation)p.orientation=new T.Quaternion().setFromRotationMatrix(reachIn).multiply(control.orientation)
   p.fingers=control?.fingers
   return p
  })
  visitor.pose({...lap,eye:local(u.frame.eye),hands},true)
 }
 function layout(u){
  // Per-frame QA traces otherwise outlive every stop and every seek.
  // Keep a bounded window, clearing only the two owned measurements.
  if(__QA__&&measured===4096){
   performance.clearMeasures('tour terrain')
   performance.clearMeasures('tour tracks')
   measured=0
  }
  if(__QA__)measured++
  const {frame,graphics:g}=u
  const {car:p,door}=frame
  const flat=u.camera
  const motion=u.blur&&scanLevel(g)&&(!u.freeze||flat?.shutter)
  drive.speed=motion?p.v:0
  drive.leadSpeed=motion?frame.lead.v:0
  drive.onboard=!flat&&frame.seated&&!frame.boarding
  camera.fov=flat?.fov||(cinematic&&!scene.userData.room&&!frame.arrival?.inside?cinematicFov(u.snapshot?.aspect||innerWidth/innerHeight):60)
  const lod=detailScale(camera.fov,g.tourVR)
  camera.position.set(...(flat?.eye||frame.eye||(frame.seated?frame.rear:[entry.x,entry.y,start.z+1.64])))
  const eye=camera.position
  place(auto.root,p)
  const chair=!flat&&frame.arrival?.chair
  if(visitor){
   const host=chair?seatRoot:auto.root
   if(visitor.root.parent!==host){host.add(visitor.root);lapFitted=false}
  }
  if(chair&&(renderer.xr.isPresenting||u.alt<-.19)){
   // The same sitting body, on a seat of the shuttle.
   prepareVisitor()
   if(visitor.root.parent!==seatRoot){seatRoot.add(visitor.root);warmed(visitor.root)}
   visitor.root.visible=true
   seatRoot.rotation.z=chair.yaw
   seatRoot.position.set(...lap.eye).applyAxisAngle(camera.up,chair.yaw).negate().add(reachAt.set(...frame.rear))
   seatRoot.updateMatrixWorld()
   if(u.hands){
    seatedHands(u,seatRoot)
    lapFitted=false
   }else{if(!lapFitted)visitor.pose(lap,true);lapFitted=true}
  }else if(frame.boarding?.hip){
   prepareVisitor()
   lapFitted=false
   visitor.root.visible=true
   visitor.cabin?.(start,door)
   visitor.pose(frame.boarding,!flat)
  }else if(!flat&&frame.seated&&(!frame.boarding||frame.boarding.inSeat)&&
    (renderer.xr.isPresenting||u.alt<-.19)){
   // Retain the lap and belt when looking down after boarding. Headset
   // pitch comes from the eyes, so it cannot use the flat view shortcut.
   prepareVisitor()
   visitor.root.visible=true
   visitor.cabin?.(start,door)
   if(u.hands){
    // Tracked hands of a seated visitor. The rest stays on the saddle.
    auto.root.updateMatrixWorld()
    seatedHands(u,auto.root)
    lapFitted=false
   }else{
    if(!lapFitted)visitor.pose(lap,true)
    lapFitted=true
   }
  }else if(visitor)visitor.root.visible=false
  auto.select(g,eye,lod)
  const wheelTime=__QA__?performance.now():0
  updateTracks(site,frame)
  // Own footprints need a finer map than the ruts of a passing tender.
  if(worn)site.treads.printMetres=16
  if(__QA__)performance.measure('tour tracks',{start:wheelTime,end:performance.now()})
  auto.roll(p.s,p.steer,p)
  // The rear cap closes the full bore. Beyond 225 m on its dry side
  // the interior plumbing is behind opaque stock, even with the door open.
  const rear=eye.x<start.x-start.length/2
  // Opening the leaves disoccludes the road even with a fixed head.
  camera.userData.aperture=door
  camera.userData.rideTime=frame.time
  // A wire attached to the cab translates with the observer. Supply
  // its rigid frame to the temporal pass without moving the camera.
  camera.userData.carriage=drive.onboard?auto.root.matrixWorld:null
  // Only the active cut, excluding fixed panels and the boarding suit.
  camera.userData.controls=auto.root.visible&&!frame.boarding?auto.moving:null
  camera.userData.walkingExposure=motion
  lock.open(door,p.s,(g.tourVR||rear)&&eye.distanceToSquared(lock.root.position)>(g.tourVR?140:225)**2)
  auto.cabin?.(start,door,drive.lead.matrixWorld)
  viewport(u)
  if(g!==quality){
   quality=g
   soil(g)
   detail(g)
   for(const m of [metal,lockMetal,boardMetal,ground.terrain.material,...kit.slabs]){
    photoFlag(m,'TOUR_POINT_SUN',pointSun(g))
   }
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
  domes.userData.update(eye,frame.time)

  docks.update(eye,frame,g)
  if(frame.arrival&&!landing){
   kit.finish=o=>o.traverse(finish)
   landing=arrivalSite(kit);scene.add(landing.root);kit.finish(landing.root)
   models.arrival=landing.root;camera.userData.moving.push(landing.craft)
  }
  landing?.update(eye,frame,g)
  if(flat)camera.lookAt(...flat.target)
  else camera.rotation.set(Math.PI/2+u.alt,0,u.az,'ZXY')
  camera.aspect=u.snapshot?.aspect||innerWidth/innerHeight
  camera.updateProjectionMatrix()
  equipment.update(eye,frame,g,lod,g.tourVR?null:camera)
  // Use one eye's native height and vertical projection for both eyes,
  // including asymmetric XR frusta. A flat preview uses the canvas.
  const lens=renderer.xr.isPresenting&&renderer.xr.getCamera().cameras[0]
  const pixelsPerRad=lens?.viewport?.w?lens.viewport.w*lens.projectionMatrix.elements[5]/2:
   renderer.domElement.height*camera.projectionMatrix.elements[5]/2
  base.update(eye,frame,g,lod,pixelsPerRad)
  const goal=flat?.focus?V(...flat.focus):eye.clone()
  goal.z=futureGround(goal.x,goal.y)+2
  power.update(eye,frame,g,goal)
  for(const part of village)part.update(eye,frame,g,lod)
  const inside=Math.abs(eye.x-start.x)<10&&Math.abs(eye.y-start.y)<3.4&&eye.z-start.z<6
  const terrainTime=__QA__?performance.now():0
  site.liveSurvey=!u.freeze&&!u.manual
  ground.reshape(site,goal,g.density,true,eye,g.soft,g.microRelief,scanLevel(g)?camera:null,!!g.tourVR)
  bankActive.value=scanLevel(g)
  if(bankActive.value)bankDisc(ground)
  depthLimit(g)
  earth.position.set(...s.earthDir).multiplyScalar(earthDistance).add(eye)
  sun.target.position.copy(goal)
  // Preserve the wide projection while bringing the narrow one
  // down from eye level to the visible receivers.
  // The construction camera can look down from above the entire
  // 128 m shadow window. Keep the wide map on its surveyed work site.
  if(eye.z>goal.z+7&&!(u.construction&&flat?.focus)){
   camera.getWorldDirection(sun.target.position).multiplyScalar(18).add(eye)
  }
  sun.position.copy(sun.target.position).addScaledVector(direction,600)
  maps(direction,true,g,null,null,g.tourVR&&renderer.xr.isPresenting&&!scene.userData.room?outsideSun(eye,start):1)
  receivers.sync(g)
  const crop=sun.castShadow&&!flat&&frame.seated&&(!g.tourVR||renderer.xr.isPresenting)?
   convoyCrop(sun.shadow,direction,eye,frame.lead,u.az+(renderer.xr.isPresenting?u.helmet?.yaw||0:0),u.alt):0
  blocks(eye,crop)
  if(__QA__)performance.measure('tour terrain',{start:terrainTime,end:performance.now()})
  if(sun.castShadow&&eye.z>goal.z+7)groundWindow(sun,camera,direction,futureGround,eye.z-goal.z)
  if(sun.castShadow){
   anchorSun(sun,direction,depthOrigin)
   anchorSun(distantSun,direction,depthOrigin)
  }
  const path=Math.max(0,(start.x+start.length/2-eye.x)/direction.x)
  const visible=!inside||Math.abs(eye.y-start.y+direction.y*path)<2.35*door&&eye.z-start.z+direction.z*path<4.54
  // One meter for the whole excursion. Sight of the solar disc
  // controls flare alone. The same sensitivity limit applies indoors.
  // On a night of the visitor's choice the eye has had time to adapt.
  camera.userData.maxFilmGain=day.lit<.05?4096:filmLimit.streaks
  scene.userData.solarSight=visible?day.lit:0
  scene.userData.distant=eye.z-goal.z>32
  sky.update(camera,direction,false,scene.userData.solarSight)
 }
 const prepared=new WeakSet()
 let frames=0
 function* materials(){
  yield* hardware.prepareMaps()
  const todo=new Set()
  scene.traverseVisible(o=>{
   if((o.material===metal||o.material===lockMetal)&&o.geometry.userData.detailed&&!prepared.has(o.geometry))todo.add(o.geometry)
  })
  // Many fittings already have charts, e.g. the printed body. Group
  // those cheap checks rather than waiting a refresh for each one.
  let start=performance.now()
  for(const g of todo){
   if(!g.attributes.weather)weatherVertices(g,'foundation',{})
   attachCharts(g);attachRecess(g);prepared.add(g)
   if(performance.now()-start>7){yield;start=performance.now()}
  }
 }
 // While both leaves meet, the camera in the closed vessel cannot see
 // the landscape or other traffic. Keep both the real work lights and
 // their integrated return. Restore the scene before yielding control.
 function sealed(u){
  return (u.graphics.tourVR||u.cabinPreview)&&!u.camera&&u.frame.door===0&&
   camera.position.distanceToSquared(lock.root.position)<8**2
 }
 function cabinOnly(fn){
  const hidden=scene.children.filter(o=>o.visible&&!o.isLight&&!o.userData.worn&&!indoor.includes(o))
  if(skin?.visible)hidden.push(skin)
  // Only the three signs fixed to the inside of the pressure shell
  // can be seen here. In particular, never wait for the instanced
  // vestibule housings and their rims to link before showing the cab.
  for(const o of signs.root.children)if(o.visible&&!insideSign(o))hidden.push(o)
  for(const o of hidden)o.visible=false
  try{return fn()}
  finally{for(const o of hidden)o.visible=true}
 }
 function exteriorPrograms(){
  // No loose fines on the steel floor. The first front tyre crosses
  // its sill at 10 - 1.55 m, bringing a plain instanced material into
  // the eye pass for the first time. Compile that actual mesh with the
  // exterior lighting now. The contact solver alone sets visibility.
  return [...people.programs(),clods]
 }
 const atlas=groundSun(scene,renderer,models,ground.terrain,works.root,day)
 // The caller can start building the suit as soon as the view returns.
 if(presenting())yield
 function* prepare(u,desktop,entryReady,visit){
  // The suit, the driver and the cars take a second or two each to build.
  if(u.walker){walk(u,0);yield}
  const boarding=u.walker||!u.frame.seated
  if(boarding)prepareVisitor()
  // Same seated mesh on later visits. Reset the key before collecting
  // any reused scene, including a return to the ordinary road tour.
  if(visitor)photoFlag(visitor.root.children[0].material,'TOUR_SHUTTLE_SEAT',!!(visit&&u.frame.arrival))
  if(boarding)yield
  if(u.walker)walk(u,0)
  layout(u)
  if(!visit)yield* atlas.prepare()
  if(visit&&u.frame.arrival)fieldLight.terminal(landing.root)
  if(u.walker){
   // The trial card collects before XR starts, without drawing.
   // Avoid building the monitor's raised arms or linking its walking
   // material. Each entrance still prepares its own instruments.
   if(entryReady&&u.graphics.tourVR&&!u.cabinPreview&&!renderer.xr.isPresenting)guest.light(true,lightWalker)
   else instruments(u,0)
  }
  yield
  layout(u)
  detector.configure(scene,u.graphics)
  if(visit){
   yield* collectHeadset(visit,u)
   return
  }
  if(entryReady&&sealed(u)&&!renderer.xr.isPresenting){
   const passes=detector.link()
   passes.next()
   const entry=prepareView(renderer,true)
   // The VR cab uses the lighter passengers. Submit the wearer's suit
   // too, before the first step or a fade can bring it into view.
   if(u.graphics.tourVR)prepareVisitor()
   cabinOnly(()=>entry.collect(scene,camera,detector.hdr,
    u.graphics.tourVR?[visitor.root.children[0]]:[]))
   if(u.cabinPreview){
    // The interior has already been queued. Submit the exterior on
    // the same HDR target while those links run. Reflection can wait
    // for the first interior frame, so don't block entry on it.
    function* cabinSurfaces(){
     if(renderer.extensions.has('KHR_parallel_shader_compile')){
      const exterior=prepareView(renderer,true)
      exterior.collect(scene,camera,detector.hdr,exteriorPrograms())
      // Stop at the yield after submission. The final pass below
      // collects again after weather charts and the visitor exist.
      const early=exterior.submit(function*(){yield},true)
      early.next()
      early.return()
      renderer.getContext().flush()
      if(__QA__)performance.mark('tour exterior submitted')
     }
     yield* surfaces()
    }
    if(__QA__)performance.mark('tour links submitted')
    yield* entry.submit(cabinSurfaces,true)
    yield* passes
    if(__QA__)performance.mark('tour cabin ready')
    entryReady()
    yield
    // A turn at the open door can see either side of the road. Wait
    // for every exterior link, including those already submitted.
    const rest=prepareView(renderer,true)
    rest.collect(scene,camera,detector.hdr,exteriorPrograms())
    yield* rest.submit(null,true)
    if(__QA__)performance.mark('tour departure ready')
    return
   }
   // Link the exterior surface concurrently. Only the cabin programs
   // and the irradiance grids must be ready to enter the closed lock.
   if(renderer.extensions.has('KHR_parallel_shader_compile'))detector.prime(scene,camera,[ground.terrain])
   yield* entry.submit(fieldLight.prepare,true)
   yield* passes
   entryReady()
   yield
  }
  const job=prepareView(renderer,true)
  job.collect(scene,camera,detector.hdr,!u.graphics.tourVR&&u.graphics.density>=2?exteriorPrograms():[])
  // Build the close cab once while the preview programs are linking.
  // Restore the preview cut before the next yield, including on the
  // headset path. A cancelled preparation cannot leave both cuts live.
  function* cab(){
   auto.select(desktop,camera.position)
   auto.select(u.graphics,camera.position)
   yield
  }
  // Integrate the room grid while ANGLE is linking the card's shaders.
  // The first eye and the lightweight screen preview both need this grid.
  function* surfaces(){
   if(!u.frame.seated){prepareVisitor();yield}
   if(u.graphics.photoFinish)yield* materials()
   // The headset keeps the light cut of the cab. Built between two of its
   // pictures, the close one would hold them up for seconds.
   else if(desktop?.density>=2&&!renderer.xr.isPresenting)yield* cab()
   if(scanLevel(u.graphics)||camera.position.distanceToSquared(lock.root.position)<18**2)
    yield* fieldLight.prepare()
  }
  yield* job.submit(surfaces,!!desktop&&!u.graphics.tourVR)
  made('draw')
  yield
  // XR has no valid eye pose between frames. The waiting sign runs
  // the first draw, including the lock mirrors, on a tracked frame.
  if(!renderer.xr.isPresenting)draw(u,0)
 }
 // The card already linked the light rig for the headset. Queue the
 // flat-screen variants together while that rig still draws the journey.
 // Capture every variant before changing defines back to the preview.
 function* screenPrograms(u){
  if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
  // Present the prepared rig immediately and let its clock run before
  // submitting the independent flat-screen programs.
  yield
  yield
  layout(u)
  detector.configure(scene,u.graphics)
  const job=prepareView(renderer,true)
  job.collect(scene,camera,detector.hdr,exteriorPrograms())
  yield* job.submit(null,true)
 }
 function draw(u,dt){
  if(__QA__){frames++;renderer.info.autoReset=false;renderer.info.reset()}
  kit.construction=!renderer.xr.isPresenting&&!u.graphics.tourVR&&!u.construction?.complete?u.construction:null
  walk(u,dt)
  layout(u)
  if(!kit.construction)return paint(u,dt)
  project??=buildSite(scene,kit,plan,models,works.root,traffic.dust)
  try{
   project.apply(kit.construction)
   return paint(u,dt)
  }finally{
   project.restore()
   kit.construction=null
  }
 }
 function paint(u,dt){
  if(u.walker)instruments(u,dt)
  // Enter can interrupt the card at any yield. Finish remaining slices
  // before metering a closed cabin, including immediate headset entry.
  if(camera.position.distanceToSquared(lock.root.position)<18**2){
   for(const _ of fieldLight.prepare()){}
  }
  scene.userData.meterEntry=dt===0
  const light=detector.configure(scene,renderer.xr.isPresenting||u.snapshot?.headset?null:u.graphics)
  // A distant XR shadow texel spans 23 cm. The truck travels 5.8 cm
  // per refresh. Interleave the two depth passes when stationary, and
  // keep the near map at the headset rate when travelling. A seek,
  // a late frame or a quality switch always refreshes both windows.
  let reuse,holdFar=false
  const {frame}=u
  // The cars stay more than two shadow volumes apart. A cut to the
  // leading rear seat moves the depth grid but never the observer.
  const inLead=camera.position.distanceToSquared(drive.lead.position)<25
  drive.near=inLead?drive.lead:drive.root
  fieldLight.cabLight(drive.near,sun.castShadow&&frame.door>0&&camera.position.distanceToSquared(drive.near.position)<25,
   camera,inLead?drive.leadSpeed:drive.speed)
  if(renderer.xr.isPresenting&&u.graphics.tourVR){
   const elapsed=frame.time-lastPair
   if(elapsed>=0&&elapsed<(frame.stopped?.033:.022)&&previousTarget.distanceToSquared(sun.target.position)<.01){
    if(nearTurn)reuse=distantSun.shadow
    else if(frame.stopped)reuse=sun.shadow
    nearTurn=!nearTurn
   }
   // A stopped headset has the same fixed distant projection as the
   // platform. Its 480 m / 2048 texels allow 43 ms of motion (9.5 cm
   // for the train, 18 cm even at 15 km/h). Keep the near cadence.
   const fixed=frame.stopped&&!u.freeze&&!u.camera&&u.graphics.shadow===1&&u.graphics.distance===240
   if(fixed){
    holdFar=farQuality===u.graphics&&previousTarget.equals(sun.target.position)&&
     elapsed>0&&elapsed<.022&&frame.time-farTime<.043&&!!distantSun.shadow.map
    if(reuse===distantSun.shadow)reuse=null
    if(!holdFar)farTime=frame.time
   }
   farQuality=fixed?u.graphics:null
   lastPair=frame.time
   previousTarget.copy(sun.target.position)
  }else{lastPair=-Infinity;farQuality=null}
  function render(eye,viewport){
   eye.userData.shutterFade=u.frame.fade??(u.frame.boarding?.fade||0)
   eye.userData.maxFilmGain=camera.userData.maxFilmGain
   sky.update(eye,direction,false,scene.userData.solarSight)
   if(!viewport?.eye)fieldLight.update(camera.position,u.graphics,u.frame.door,u.frame.time,u.frame.car.s)
   // The two solar projections are fixed to the observer's ground
   // position. Neither the sun nor the machines move between eyes.
   const shadow=renderer.shadowMap,auto=shadow.autoUpdate
   const matrices=scene.matrixWorldAutoUpdate
   if(viewport?.eye===1){
    shadow.autoUpdate=false
    if(u.graphics.tourVR)scene.matrixWorldAutoUpdate=false
   }
   // Shade a smaller HDR buffer before resolving the two native eye rectangles.
   if(viewport&&u.graphics.tourVR&&!u.snapshot)outsidePicture(viewport,u,camera.position,start,scene.userData.room)
   try{expose(scene,eye,direction,rotation,viewport?dt/2:dt,u,viewport,light)}
   finally{shadow.autoUpdate=auto;scene.matrixWorldAutoUpdate=matrices}
  }
  // While walking at the stop the far projection remains snapped. At
  // 2.2 m/s, 40 ms of travel is 8.8 cm (60 ms is 13.2 cm at the 800 m
  // film setting). The near map, stills and seeks get current depth.
  const parked=!renderer.xr.isPresenting&&frame.stopped&&!u.freeze&&!u.camera&&
   u.graphics.distance>=600&&u.graphics.shadow>=2&&distantSun.castShadow
  if(parked){
   // The film Sun is fixed. Invalidate against the far map's own
   // snapped origin, independent of the much finer live near cascade.
   const age=frame.time-parkedTime,target=cinematic?distantSun.target.position:sun.target.position
   if(parkedQuality===u.graphics&&age>0&&age<(cinematic?.060:.040)&&previousTarget.equals(target)&&
     !distantSun.shadow.needsUpdate&&!renderer.shadowMap.needsUpdate){
    reuse=distantSun.shadow
   }else parkedTime=frame.time
   previousTarget.copy(target)
   parkedQuality=u.graphics
  }else parkedTime=-Infinity
  const auto=reuse?.autoUpdate,farAuto=distantSun.shadow.autoUpdate
  if(reuse?.map)reuse.autoUpdate=false
  if(holdFar)distantSun.shadow.autoUpdate=false
  renderer.setOpaqueSort(opaqueOrder)
  try{
   const show=()=>{
    // Behind closed doors the base outside may still be linking.
    if(renderer.xr.isPresenting)sealed(u)?cabinOnly(()=>helmet.draw(u,camera,render)):helmet.draw(u,camera,render)
    else{
     if(u.walker)helmet.draw({...u,helmet:{...u.helmet,stereo:false}},camera,()=>{})
     if(sealed(u))cabinOnly(()=>render(camera))
     else render(camera,u.snapshot)
    }
   }
   if(worn)withWearer(worn,direction,sun.castShadow,u.graphics,show)
   else show()
  }finally{
   renderer.setOpaqueSort(null)
   if(reuse)reuse.autoUpdate=auto
   if(holdFar)distantSun.shadow.autoUpdate=farAuto
  }
  // After the picture, when the shadows of this frame exist.
  bright.look(renderer,scene,frame.door,camera.position.distanceToSquared(lock.root.position)<18**2)
 }
 function dispose(){
  project?.dispose()
  scene.userData.visitBounds?.dispose()
  channel?.close();gravel?.close()
  scene.userData.sunSurvey?.stop()
  helmet?.dispose?.()
  const done=new Set()
  const free=x=>{if(x?.dispose&&!done.has(x)){done.add(x);x.dispose()}}
  scene.traverse(o=>{
   free(o.geometry)
   for(const m of [o.material].flat())if(m&&!done.has(m)){
    for(const v of Object.values(m))if(v?.isTexture&&!v.userData?.shared)free(v)
    free(m)
   }
   if(o.isLight)o.shadow?.map&&free(o.shadow.map)
  })
  scene.clear()
 }
 function* collectHeadset(job,u){
  // The trial has already laid out the outside rig. Start one normal
  // batch of long links while the CPU builds the two seated suits.
  // The complete visit job below collects and waits for them too.
  if(u.walker&&renderer.extensions.has('KHR_parallel_shader_compile')){
   const early=prepareView(renderer,true)
   early.collect(scene,camera,detector.hdr)
   const batch=early.submit(function*(){yield})
   batch.next()
   batch.return()
   renderer.getContext().flush()
   yield 'build'
  }
  for(const _ of auto.seatParts(u.graphics))yield 'build'
  if(u.graphics.rideCab||u.graphics.rideCrew)yield 'build'
  power.prepareVisit(!!u.walker)
  prepareVisitor()
  layout(u)
  const target=detector.hdr
  collectVisit(job,scene,camera,target,exteriorPrograms())
  const passes=[fieldLight.sheets.pass]
  if(u.frame.arrival){
   const depth=new T.MeshDepthMaterial({depthPacking:T.RGDepthPacking,side:T.DoubleSide})
   passes.push(Object.assign(Object.create(guest.root.children[0]),{material:depth}))
  }
  if(u.walker)for(const m of detector.roomPasses())passes.push(new T.Mesh(new T.BufferGeometry(),m))
  job.collect(new T.Scene(),camera,target,passes)
  // The cab's depth image is shared by both pupils, including the
  // driver and passengers. Prepare the same casts while stationary.
  fieldLight.cabLight(auto.root,true,camera)
  fieldLight.cabLight(auto.root,false,camera)
 }
 // One finished picture of the base for a remote monitor indoors.
 function capture(u,{eye,target:to,fov,width,height}){
  const out=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false}),xr=renderer.xr,{enabled,isPresenting}=xr
  const old=renderer.getRenderTarget(),fade=u.frame.fade
  out.texture.anisotropy=4
  xr.enabled=xr.isPresenting=false;u.frame.fade=0
  try{
   draw({...u,walker:null,hands:null,camera:{eye,target:to,fov},graphics:{...u.graphics,aa:4},helmet:null,
    snapshot:{x:0,y:0,width,height,aspect:width/height,target:out,headset:isPresenting}},0)
  }finally{xr.enabled=enabled;xr.isPresenting=isPresenting;u.frame.fade=fade;renderer.setRenderTarget(old)}
  return out
 }
 // Draw just the frustum through the tower glass. No second exposure,
 // extra XR submission, or change to the indoor walker's local position.
 capture.window=(u,lens,target,anchor)=>{
  const old=renderer.getRenderTarget(),xr=renderer.xr,enabled=xr.enabled
  const auto=renderer.shadowMap.autoUpdate,matrices=scene.matrixWorldAutoUpdate
  const far=distantSun.shadow,refresh=far.autoUpdate
  xr.enabled=false
  try{
   if(anchor){
    const flat={...u,walker:null,hands:null,camera:anchor,helmet:null}
    walk(flat,0)
    layout(flat)
    fieldLight.update(camera.position,u.graphics,u.frame.door,u.frame.time,u.frame.car.s)
    fieldLight.cabLight(drive.root,false,camera,drive.speed)
    renderer.shadowMap.autoUpdate=true
    if(anchor.shadow.reuse(u,camera.position,sun.target.position,far,
     xr.isPresenting&&distantSun.castShadow&&!renderer.shadowMap.needsUpdate))far.autoUpdate=false
   }else{
    renderer.shadowMap.autoUpdate=false
    scene.matrixWorldAutoUpdate=false
   }
   sky.update(lens,direction,false,scene.userData.solarSight)
   renderer.setOpaqueSort(opaqueOrder)
   renderer.setRenderTarget(target)
   renderer.render(scene,lens)
   scene.userData.airborne?.(renderer,lens,target,!!u.graphics.tourVR)
  }finally{
   renderer.setOpaqueSort(null)
   renderer.setRenderTarget(old)
   far.autoUpdate=refresh
   scene.matrixWorldAutoUpdate=matrices
   renderer.shadowMap.autoUpdate=auto
   xr.enabled=enabled
  }
 }
 return {prepare,draw,capture,collectVisit(job,u){for(const _ of collectHeadset(job,u)){}},screenPrograms,dispose,utc,cinematic,lookout,scene,host:{renderer,expose,viewport,detector},prepareLighting:fieldLight.prepare,
  display:tourDisplay(renderer.getContext()),
  preload:g=>{if(scanLevel(g))return Promise.all([scans.prepare(true),prepareRocks(renderer)])},
  ...(__QA__?{fieldLight,scene,camera,models,ground,faces,renderer,frameCount:()=>frames}:{})}
}
