// Renderer. Draws the simulation state and decides nothing. Light comes from where the world layer
// puts the Sun, Earth and stars. The sky has no atmospheric glow.
import {made} from './loading.mjs'
import * as T from 'three'
import {futureView} from './future-view.mjs'
import {seenUtc} from './future-date.mjs'
import {powderLight} from './powder-light.mjs'
import {groundRange} from './gestures.mjs'
import {ascentCabin} from './resident-view.mjs'
import {helmetView} from './helmet.mjs'
import {wearerMap,wearerReceiver} from './wearer-shadow.mjs'
import {remoteView} from './remote-view.mjs'
import {tag,tagBase,inspect,envelope,sockets,chartFocus} from './selection.mjs'
import {plans} from './build-plans.mjs'
import {breaks,deckPoint} from './construction.mjs'
import {roverWrist} from './actuation.mjs'
import {trayPose,hubGround} from './collector.mjs'
import {scoopView} from './scoop-view.mjs'
import {roverLights,roverRig,trayWalls,trayGate,bedDepth,bedSoil,loadBed,leadPair,socketAt,connectLead} from './rover-view.mjs'
import {shower,fragments,intakeScale} from './discharge-view.mjs'
import {SENSOR} from './exposure.mjs'
import {sensor} from './sensor.mjs'
import {headset} from './graphics.mjs'
import {prepareView} from './prepare-view.mjs'
import {photoSoil} from './photo-soil.mjs'
import {localLight,photoFlag} from './photo-light.mjs'
import {photoSky} from './photo-sky.mjs'
import {starField,flightMatrix,skyIrradiance,hemisphereGain} from './star-view.mjs'
import {skyMatrix} from './stars.mjs'
import {ICE_BASIN} from './terrain.mjs'
import {geometry,withDetail,box as B,cyl as C,rod as R,mix} from './mesh.mjs'
import * as H from './hardware.mjs'
import {landerDetail} from './lander-detail.mjs'
import {ground,terrainDelta,terrainNodes,clamp,cell,G,track,HOME,BAY,PLANT,freightBatch,dirs} from './sim.mjs'
import {builderHome} from './builder-berths.mjs'
import {crossDrive,CLEAR} from './carriage.mjs'
import {lampIntensity} from './lighting.mjs'
import {SCALE,eachNode,changedNodes,groundRev,inField,lastEdit} from './terrain.mjs'
import {pressureChanges} from './sim-bridge.mjs'
import {ejectaSample} from './impact.mjs'
import {pack as packGeometry,scoopAt,boomAt,updateNormals} from './assemblies.mjs'
import {surfaces} from './surface.mjs'
import {scanSet,scanLevel} from './scan-assets.mjs'
import {prepareRocks} from './scan-rocks.mjs'
import {attachCharts,retainPose} from './surface-chart.mjs'
import {useFinish,scuff,settledDust} from './microstructure.mjs'
import {stain as deposit,DESCENT_JETS,trailingAxle,onGarageFloor,supplyRing,scour,EJECTA} from './deposition.mjs'
import {weatherVertices,attachedDeposit} from './weather-vertices.mjs'
import {attachRecess} from './weathering.mjs'
import {terrainLight,horizon,EARTH_DIR,SOLAR,SOIL,RAIL,terminal,SUPPLY,supplyHeight,panel} from './physics.mjs'
import {SERVICE,tileCentre} from './services.mjs'
import {reactorView} from './reactor-view.mjs'
import {metalWorks,fitWheels,bedJob} from './metal-view.mjs'
import {machineWorks,fitBody,stockGuard} from './machine-view.mjs'
import {foldout,opticalTracker,planarReflection,iceLighting} from './optical-view.mjs'
import {portView} from './service-view.mjs'
import {deckPanel,deckWidth} from './deck-panel.mjs'
import {spaceportView} from './port-view.mjs'
import {driverSlot,driverView,loadHatch,HATCH,capsule,cargoScale} from './driver-view.mjs'
import {packing} from './driver-load.mjs'
import {receiverView,landerSites} from './receiver-view.mjs'
import {flightView,approachCamera} from './flight-view.mjs'
import {cinematicHardware} from './cinematic-hardware.mjs'
import {lensScale} from './cinematic-flight.mjs'
import {machineOptics} from './cinematic-machines.mjs'
import {ryuguView,landedPods,samplePod,updateSamplePod} from './ryugu-view.mjs'
import {podOnGround} from './town-space.mjs'
import {findPod} from './ryugu-pickup.mjs'
import {distantEarth,surfaceSky} from './planets.mjs'
import {jets} from './launcher.mjs'
import {RECEIVER,mirrorBeam,filmOffset} from './solar.mjs'
import {unroll,rates} from './power.mjs'
import {armTime,docked} from './realism.mjs'
import {fitProgress,JOINT} from './masonry.mjs'
import {member,memberKey,brokenMember,fittingTool,stays} from './masonry-view.mjs'
const pi=Math.PI,V=(...p)=>new T.Vector3(...p),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const loc=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);return o}
const tipRotation=({nx,ny,angle})=>new T.Quaternion().setFromAxisAngle(V(-ny,nx,0),angle)
// Rigging changes node positions, never topology. Keep reference coordinates,
// material, occlusion and coating on their original vertices.
function articulate(mesh,fn){
 const g=mesh.geometry,p=g.attributes.position
 retainPose(g)
 const data=geometry(g.userData.detailed?()=>withDetail(fn):fn)
 if(data.length!==6*p.count)throw new Error('Articulation changed the mesh topology')
 for(let i=0;i<p.count;i++)p.setXYZ(i,data[i*6],data[i*6+1],data[i*6+2])
 p.needsUpdate=true
 updateNormals(g)
 g.computeBoundingSphere()
}
// Display frames may share a fixed-step wrist pose. As on the builder,
// geometry changes clear this key when the detail level is switched.
function poseScoop(tool,point,yaw=0){
 if(!tool.visible)return
 const width=tool.userData.width
 const key=[...point,yaw,width].join()
 if(tool.userData.pose===key)return
 articulate(tool,()=>scoopAt(point,yaw,width))
 tool.userData.pose=key
}
function label(str,size=74,color='#151f28'){
 const c=document.createElement('canvas');c.width=1024;c.height=144
 let x=c.getContext('2d');x.fillStyle=color;x.textAlign='center';x.font='bold '+size+'px Arial';x.fillText(str,512,104)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return new T.Mesh(new T.PlaneGeometry(2.23,.32),new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.6}))
}
function glowTexture(){
 const c=document.createElement('canvas');c.width=c.height=64
 const q=c.getContext('2d'),g=q.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#fff');g.addColorStop(.16,'#ffffff77');g.addColorStop(.45,'#ffffff19');g.addColorStop(1,'#ffffff00')
 q.fillStyle=g;q.fillRect(0,0,64,64);return new T.CanvasTexture(c)
}
// The impact curtain is an analytic snapshot, even when a frame spans the
// strike or a saved game resumes in mid-flight. A separate sample stream
// keeps wheels, terrain and the camera from changing the grain trajectories.
function impactView(scene,map){
 const light=new T.PointLight(0xffbd76,0)
 const flare=(r,g,b)=>new T.Sprite(new T.SpriteMaterial({map,color:new T.Color(r,g,b).multiplyScalar(SENSOR/6),
  transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 const core=flare(16,12,8),glare=flare(1.8,.87,.34)
 scene.add(light,core,glare)
 const age={value:0}
 const material=new T.PointsMaterial({vertexColors:true,size:.27,transparent:true,depthWrite:false})
 material.onBeforeCompile=sh=>{
  sh.uniforms.age=age
  sh.vertexShader='uniform float age;attribute vec4 motion;\n'+sh.vertexShader
   .replace('#include <begin_vertex>',`vec3 transformed=position+age*motion.xyz;
    transformed.z-=${G*.5}*age*age;`)
   .replace('gl_PointSize = size;', 'gl_PointSize = size * motion.w;')
  sh.fragmentShader=sh.fragmentShader.replace('#include <map_particle_fragment>',
   'diffuseColor.a*=1.-smoothstep(.2,.5,length(gl_PointCoord-.5));')
 }
 let current,curtain
 function cast(h,fraction){
  if(curtain){curtain.removeFromParent();curtain.geometry.dispose()}
  const n=Math.round(fraction*Math.min(60000,Math.ceil(h.ejecta/14)))
  const p=new Float32Array(3*n),c=new Float32Array(3*n),v=new Float32Array(4*n)
  let seed=Math.round(h.t*30)
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<n;i++){
   // Sample more finely in the fast tail. Each of these tracers then
   // represents less material and subtends a smaller solid angle.
   const u=(i+.5)/n,{speed,origin}=ejectaSample(h,u**3),s=speed*Math.SQRT1_2
   const a=random()*2*pi,x=Math.cos(a),y=Math.sin(a),b=.18+1.55*random()**2
   p.set([origin*x,origin*y,0],3*i)
   v.set([s*x,s*y,s,(.52+u)*(.5+random())],4*i)
   c.set([b,b*.94,b*.86],3*i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('motion',new T.BufferAttribute(v,4))
  g.setAttribute('color',new T.BufferAttribute(c,3))
  curtain=loc(new T.Points(g,material),h.x,h.y,h.z)
  curtain.frustumCulled=false
  scene.add(curtain)
  current={time:h.t,fraction}
 }
 return (h,now,illumination,fraction)=>{
  const dt=h?now-h.t:-1
  core.visible=glare.visible=false;light.intensity=0
  if(curtain)curtain.visible=false
  if(dt<0||!inField(h.x,h.y)||dt>Math.sqrt(2*h.reach/G)+3)return
  if(h.t!==current?.time||fraction!==current.fraction)cast(h,fraction)
  // The terrain depth buffer hides descending grains as they cross the
  // actual bowl and rim. No wind, buoyancy or wall-clock fading.
  age.value=dt;curtain.visible=dt>0
  const flash=h.mass/2300*(h.speed/2500)**2*Math.exp(-dt/.055)
  material.color.setScalar(illumination+flash*3*SENSOR/6)
  if(flash<.002)return
  light.intensity=1700*flash*SENSOR/6;light.distance=3*h.radius
  loc(light,h.x,h.y,h.z+.2*h.radius)
  for(const o of [core,glare]){
   o.visible=true;o.material.opacity=flash
   o.scale.setScalar(h.radius*(o===core?.72:2.1))
   loc(o,h.x,h.y,h.z+.05*h.radius)
  }
 }
}
// Common deck-space azimuth convention for tracking faces and optical rays.
function faceNormal(face,n){
 const x=V(-n.y,n.x,0)
 if(x.lengthSq()<1e-24)x.set(0,1,0)
 x.normalize()
 face.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,n.clone().cross(x),n))
}
// A selection annotation. Rocks at these temperatures do not glow visibly.
function thermometer(){
 const c=document.createElement('canvas');c.width=288;c.height=108
 const ctx=c.getContext('2d'),map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 const tag=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,depthTest:false}))
 tag.center.set(.5,0);tag.renderOrder=5
 let last
 tag.update=(kelvin,dist)=>{
  tag.scale.set(dist*.096,dist*.036,1)
  const k=Math.round(kelvin)
  if(k===last)return
  last=k
  const ink=k>=293?'#ffb84a':'#82f5ec'
  ctx.clearRect(0,0,c.width,c.height)
  ctx.beginPath();ctx.roundRect(4,4,280,80,20)
  ctx.fillStyle='#09151ef2';ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
  ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(126,84);ctx.lineTo(144,108);ctx.lineTo(162,84);ctx.fill()
  ctx.lineWidth=10;ctx.lineCap='round'
  ctx.beginPath();ctx.moveTo(43,24);ctx.lineTo(43,57);ctx.stroke()
  ctx.beginPath();ctx.arc(43,57,13,0,2*pi);ctx.fill()
  ctx.font='bold 55px monospace';ctx.fillStyle='#f3fafc';ctx.fillText(k+' K',79,63)
  map.needsUpdate=true
 }
 return tag
}
import {lunar} from './regolith.mjs'
import {solarShader,solarMaps,contactField,rimBounce,basinShadows,spread as solarSpread} from './shadows.mjs'
import {xrGround} from './vr-ground.mjs'
import {gravelShader,surfaceDetail,surveyDetail,soilTexture,strata,soilReady} from './gravel.mjs'
import {reliefFunctions,reliefSurface,missionRelief} from './soil-shader.mjs'
import {terrainMesh,N,putHeight,drawnHeight,ringHeight,faceNormals,centreChanges} from './ground-grid.mjs'
import {stoneField} from './stones.mjs'
import {roughView} from './rough-view.mjs'
import {rayDevice,RayScene,probe} from './ray-trace.mjs'
import {opaque} from './ray-scene.mjs'
import {distantRelief,surveyNormals,terrainSurvey,surveySchedule} from './winter-relief.mjs'
import {winterView} from './winter-view.mjs'
import {parkView} from './park-view.mjs'
import {giantShips} from './giant-ship-view.mjs'
import {heavyView,chassisPose} from './heavy-view.mjs'
import {mappingView} from './mapping-view.mjs'
import {parkClimb,parkRack} from './park-pose.mjs'
import {cabOf,cabTurn} from './heavy-seat.mjs'
import {lineView} from './line-view.mjs'
import {townView} from './town-view.mjs'
import {openTrench} from './underground-view.mjs'
import {deckGround} from './building-space.mjs'
import {townTour} from './town-walk.mjs'
import {yardOf,everyCell} from './yards.mjs'
import {inHand} from './yard-build.mjs'
import {printing,trackShader,pressureMap,trackRange} from './track-surface.mjs'
import {earthShader,earthLighting} from './earth-shader.mjs'
import {workingSurface} from './earth-surface.mjs'
import {missionSoil} from './mission-soil.mjs'
import {cinematicSurvey} from './cinematic-soil.mjs'
function landscape(s,grade,start,channel,renderer,cinematic=false){
 s.userData.lunarGround=true
 const layers=strata()
 const put=(o,x,y,z)=>{s.add(o);return loc(o,x,y,z)}
 const load=(name,srgb)=>{const t=new T.TextureLoader().load(name);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5.5,5.5);t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t}
 const mid=(N-1)/2,{mesh:g,xy}=terrainMesh(!!grade)
 const p=g.attributes.position
 let base=new Float32Array(p.count)
 const disturbed=new T.BufferAttribute(new Float32Array(p.count),1)
 g.setAttribute('disturbed',disturbed)
 // Keep the 10 cm mesh under the subject even on a remote haul.
 const origin={value:new T.Vector2()}
 let ox=0,oy=0
 let slopes=new Float32Array(2*p.count)
 function normals(){
  faceNormals(g)
  surveyNormals(g,undefined,slopes)
  site.normals(slopes)
 }
 const survey=terrainSurvey(g,xy,grade)
 function centre(x0,y0,next){
  ox=x0;oy=y0;origin.value.set(ox,oy)
  if(next.horizon){
   const spare={base,slopes}
   base=next.base;slopes=next.slopes
   for(const name of ['position','normal','uv']){
    spare[name]=g.attributes[name].array
    g.attributes[name].array=next[name]
   }
   channel.recycle(spare)
  }else{
   // A grid from the survey worker has already received this pass.
   if(cinematic)cinematicSurvey(next)
   base.set(next.base);slopes.set(next.slopes)
   p.array.set(next.position.array)
   g.attributes.uv.array.set(next.uv.array)
   g.attributes.normal.array.set(next.normal.array)
  }
  disturbed.array.fill(0)
  g.boundingSphere=next.bounds.clone()
  g.attributes.uv.needsUpdate=true
  upload(0,p.count-1)
 }
 // Send the vertices between the first and the last change, not all 148,225.
 // Pending ranges add up until the next draw, so a full pass must add its own.
 function upload(first,last){
  for(const a of [p,g.attributes.normal,disturbed,site.bed]){
   a.addUpdateRange(first*a.itemSize,(last-first+1)*a.itemSize)
   a.needsUpdate=true
  }
 }
 const surfaceHeight=grade||ground
 const marks=pressureMap(trackRange,renderer),site=workingSurface(g,marks,surfaceHeight),fragments=site.fragments(s)
 // Only the main mission opens at the origin. Start the excursion
 // survey under its actual launch position and reuse it at first draw.
 const x0=start?Math.round(start.x/10)*10:0,y0=start?Math.round(start.y/10)*10:0
 // The tour can survey the launch grid while the works and dwellings
 // are being assembled. Keep the original synchronous fallback for an
 // immediate entry, a missing worker, or a late response.
 function launchGrid(){
  centre(x0,y0,channel?.poll(x0,y0)??survey(x0,y0,null,true,!!grade))
 }
 if(channel)channel.poll(x0,y0)
 else launchGrid()
 const prints=printing(renderer)
 const padUniform={value:new T.Vector4()}
 const slot=driverSlot()
 const cut={value:new T.Vector3()}
 function clipCut(sh){
  sh.uniforms.uCut=cut
  sh.fragmentShader='uniform vec3 uCut;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',
   '$&\nif(uCut.z>0.&&all(lessThan(abs(vWorld.xy-uCut.xy),vec2(.995))))discard;\n')
 }
 const depth=slot.depth.onBeforeCompile
 slot.depth.onBeforeCompile=sh=>{depth(sh);clipCut(sh)}
 const contact=contactField(),basin=basinShadows()
 const nearDetail={value:new T.Vector3()}
 const sunlight={value:new T.Vector4()},relief={value:soilTexture()}
 const groundMat=new T.MeshStandardMaterial({map:load('regolith.jpg',true),normalMap:load('relief.jpg'),roughness:1,metalness:0})
 // These two textures belong to this site, but are only reachable
 // through shader uniforms. They are not part of Material.map.
 groundMat.addEventListener('dispose',()=>{
  relief.value.dispose()
  layers.value?.dispose()
 })
 const xrBed=grade&&xrGround(relief)
 groundMat.userData.soil=true
 if(cinematic)groundMat.defines.CINEMATIC_SOIL=1
 groundMat.color.setRGB(.232,.2285,.221) // times the 0.58 mean of the map: normal albedo 0.13
 // One program and a single world-space field through the outer rings.
 groundMat.onBeforeCompile=sh=>{
  const grains=groundMat.defines.PHOTO_TILES
  // Three can reactivate a cached program with the last compiled
  // variant's uniform list. Keep the array sampler across Low → High.
  sh.uniforms.uStrata=layers
  sh.uniforms.uOrigin=origin;sh.uniforms.uTrack={value:marks.texture}
  prints.bind(sh)
  sh.vertexShader='attribute vec4 bedForm;varying vec4 vBed;attribute float disturbed;varying float deltaZ;varying vec3 vWorld;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvBed=bedForm;deltaZ=disturbed;vWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
  sh.uniforms.uPad=padUniform
  sh.uniforms.uDetail=nearDetail
  sh.uniforms.uSunSoil=sunlight;sh.uniforms.uRelief=relief
  sh.fragmentShader=trackShader+earthShader+'uniform vec2 uOrigin;uniform vec4 uPad;varying float deltaZ;varying vec3 vWorld;\n'+lunar(sh.fragmentShader)
   .replace('#include <map_fragment>',`vec4 sampledDiffuseColor=readGround(map,vMapUv);
    float fine=readGround(map,vMapUv*9.7+.37).g;
    vec3 trail=pressureField(vWorld.xy-uOrigin);
    float tr=smoothstep(.0,1.53,trail.x);
    float moved=smoothstep(0.,.064,abs(deltaZ));
    float fresh=smoothstep(.0,.16,abs(vBed.x));
    float treadReturn=0.;
    // Slightly darker dry regolith newly exposed by the drum. Do not
    // tint the pressure history: compaction changes the grain relief.
    vec3 soilTone=mix(vec3(1.),vec3(.875,.879,.89),fresh);
    diffuseColor.rgb*=mix(vec3(.58),sampledDiffuseColor.rgb,.65)*mix(1.,fine/.58,.38)*soilTone;
    // Thin sintered mosaics lie on the actual terrain triangles. Unroll
    // each section in the same serpentine order the arm installs it.
    bool paved=false;
    vec2 pad=(vWorld.xy-uPad.xy)/uPad.w+1.5;
    if(min(pad.x,pad.y)>=0. && max(pad.x,pad.y)<3.){
     vec2 tile=floor(pad),q=abs(fract(pad)-.5);
     float idx=3.*tile.y+(tile.y==1.?2.-tile.x:tile.x);
     if(idx<abs(uPad.z)){
      paved=true;
      float gap=max(q.x,q.y);
      vec2 seam=abs(fract(pad*5.)-.5);
      float value=gap>.49?.22:gap>.46?1.95:max(seam.x,seam.y)>.469?.53:1.;
      vec2 offset=abs(pad-1.5);
      if(abs(length(offset)-1.26)<.025)value=2.4;
      diffuseColor.rgb=vec3(.22,.24,.26)*value*(.7+.5*fine)*(uPad.z<0.?.24:1.);
     }
    }`)
   .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
    `vec3 mapN=readGround(normalMap,vNormalMapUv).xyz*2.-1.;
    vec3 mapD=readGround(normalMap,vNormalMapUv*9.7+.37).xyz*2.-1.;
    vec2 tg=paved?vec2(0.):clamp(trail.yz,vec2(-3.),vec2(3.))*
      (1.-smoothstep(.3,1.,trail.x))*(1.-smoothstep(.012,.052,length(fwidth(vWorld.xy))))*(1.-fresh);
    // At 10 kPa peak pressure, use 18 mm nominal loaded sinkage for relief.
    float reliefFade=1.-.62*smoothstep(.03,.5,length(fwidth(vWorld.xy)));
    ${grains?(groundMat.defines.PHOTO_MISSION?missionRelief:reliefSurface):surfaceDetail+surveyDetail}
    ${earthLighting}
    mapN=normalize(vec3(reliefFade*(.05*mapN.xy+mapD.xy*.039)+.34*grit.xy+tg*.018,1.));`))
   // Unresolved grains have a spread of inclinations. Integrate the
   // positive part smoothly and preserve the response on steep slopes.
   .replace('float disk=',`float plain=dot(normalize(vNormal),directLight.direction);
    float rise=mix(plain,dot(geometryNormal,directLight.direction),${grains?'.34':'.46'});
    float grainNL=.5*(rise+sqrt(.0016+rise*rise));
    float disk=smoothstep(-.012,.012,plain)*`)
   .replace('2.*dotNL/max(1e-6,dotNL+mu)','2.*grainNL/max(1e-6,grainNL+mu)')
   .replace('#include <aomap_fragment>',`$&
    // Keep the intensity of bounced light. Reduce isolated colour spikes
    // from a handful of paths hitting saturated parts in the dark.
    vec3 bounce=reflectedLight.indirectDiffuse;
    reflectedLight.indirectDiffuse=mix(bounce,vec3(luminance(bounce)),${grains?'.89':'.56'})*soilReturn;
    #if NUM_HEMI_LIGHTS > 0
     reflectedLight.indirectDiffuse+=hemisphereLights[0].groundColor*RECIPROCAL_PI*
       material.diffuseColor*treadReturn;
    #endif
    #ifdef PHOTO_TILES
     // The unresolved ground sees more of the sunlit bank opposite
     // an incline. Let broad slopes and the existing pressure field
     // modulate this return even in the absence of a direct beam.
     vec3 facing=inverseTransformDirection(normalize(vNormal),viewMatrix);
     float grade=dot(facing.xy,uSunSoil.xy);
     float slopeView=smoothstep(.015,.145,-grade);
     float bankView=clamp(1.+1.18*(soilReturn-1.)-3.2*grade+.34*fresh,.52,2.65);
     reflectedLight.indirectDiffuse*=bankView;
     #if NUM_HEMI_LIGHTS > 0
      reflectedLight.indirectDiffuse+=hemisphereLights[0].groundColor*RECIPROCAL_PI*
       material.diffuseColor*(.033+.91*slopeView+fresh*(.48+2.14*slopeView))*bankView;
     #endif
    #endif`)
  sh.fragmentShader=(grains?reliefFunctions:gravelShader)+sh.fragmentShader
  solarShader(sh,true);wearerReceiver(sh)
  // The visit never writes the mission's contact plate. The local suit
  // and vehicle shadows already use their own surveyed receivers here.
  if(!cinematic)contact.bind(sh,groundMat.defines.PHOTO_CONTACT)
  // Only the playable site updates the 20 m ice-basin shadow. On
  // the tour use that sampler slot for the regional solar survey.
  if(!grade)basin.bind(sh)
  // The tour has its own finished guideway and no open excavation.
  // Retain early depth rejection on this opaque surface and its shadow.
  if(!grade){slot.bind(sh);clipCut(sh)}
  localLight(sh,groundMat)
 }
 const terrain=put(new T.Mesh(g,groundMat));terrain.receiveShadow=terrain.castShadow=true
 if(!grade)terrain.customDepthMaterial=slot.depth
 else terrain.userData.xrBed=xrBed
 const distant=distantRelief(terrain,grade),stones=stoneField(s,relief,sunlight,layers,cinematic)
 const blocks=!grade&&roughView(s,stones.material)
 const drawn=(x,y)=>{
  const r=Math.max(Math.abs(x-ox),Math.abs(y-oy))
  if(r<=48)return drawnHeight(p,x-ox,y-oy,!!grade)
  if(!grade&&field?.rough)return r<50?ground(x,y,{terrain:field}):support(x,y,0)
  return support(x,y,surfaceHeight(x,y))
 }
 let field=null,version,edited=new Set(),craters=0,workRev=0
 function reshape(w,goal,density,wide,eye,soft,enhanced,lens,headset=false,sliceTracks=false){
  photoFlag(groundMat,'PHOTO_TILES',!!(enhanced&&soilReady&&layers.value))
  if(xrBed)xrBed.move(eye,headset&&!groundMat.defines.PHOTO_TILES)
  photoFlag(groundMat,'BROAD_BANKS',!!(lens&&w.treads))
  photoFlag(stones.material,'PHOTO_TILES',!!groundMat.defines.PHOTO_TILES)
  sunlight.value.set(w.sun.x,w.sun.y,w.sun.z,soft===false?0:solarSpread)
  const began=headset?performance.now():0
  shape(w,goal,density,wide,!!(lens&&w.treads),headset,sliceTracks)
  stones.update(w,ox,oy,density,drawn,true,eye,lens,headset&&performance.now()-began>1,p)
  if(blocks)blocks.update(w,ox,oy,eye,drawn,lens)
  fragments(eye,density,drawn,w.terrain)
 }
 const shift=surveySchedule(survey,distant,channel)
 const neighbours=grade&&centreChanges()
 function shape(w,goal,density,wide,roadDetail,headset,sliceTracks){
  const next=shift(w,ox,oy,goal,wide,headset)
  if(next){
   centre(next.x,next.y,next)
   field=null;edited.clear()
  }
  distant(wide,ox,oy,w,next?.horizon)
  slot.update(w.driver)
  const trench=openTrench(w.lineWork)
  cut.value.set(trench?.x||0,trench?.y||0,trench?1:0)
  const pad=w.port
  padUniform.value.set(pad.x,pad.y,pad.tiles*(pad.damage?-1:1),SERVICE.tile)
  const source=w.terrain.pressure
  prints.update(source,goal,density,w,roadDetail||!!groundMat.defines.PHOTO_TILES,headset,sliceTracks)
  marks.update(w.terrain,ox,oy,pressureChanges.get(source))
  const ready=!!grade&&!field
  const staged=headset||!!next?.horizon||ready
  const surface=site.begin(w,ox,oy,pressureChanges.get(source),!!next||ready,staged)
  const same=field===w.terrain&&version===field.rev
  if(same&&!surface.full&&!surface.dirty.size)return
  const hits=w.terrain.impacts?.length||0
  // Worker replies replace the terrain record after every cut, but keep the
  // same height field. Only a different field or impact needs the full mesh.
  const known=same?{}:field&&field.dz===w.terrain.dz?changedNodes(w.terrain,version):null
  const works=w.terrain.workRev||0,large=works!==workRev||works&&(!field||w.terrain.dz!==field.dz)
  const patch=large&&field&&field.dz===w.terrain.dz&&lastEdit(w.terrain,version)
  const rebuild=surface.full||hits!==craters||hits&&w.terrain!==field&&!known||large&&!patch
  workRev=works
  const local=known&&!rebuild
  field=w.terrain;version=field.rev;craters=hits
  const active=local?edited:new Set(),dirty=neighbours?neighbours.reset():new Set()
  const lift=(i,dz)=>{
   if(!putHeight(p,disturbed,base,i,site.write(i,dz))&&!surface.dirty.has(i))return
   dirty.add(i).add(i-1).add(i+1).add(i-N).add(i+N)
  }
  // Crater profiles span stretched rows. Resample those only on impact
  // or reload. Subsequent scoop cuts still update just their own nodes.
  const refresh=i=>lift(i,terrainDelta(p.getX(i),p.getY(i),w))
  if(rebuild){
   // The full resample also sees all the edits. Remember the affected
   // nodes directly instead of enumerating the excavation archive twice.
   for(let i=0;i<p.count;i++){
    const dz=next?.delta?next.delta[i]:terrainDelta(p.getX(i),p.getY(i),w)
    putHeight(p,disturbed,base,i,site.write(i,dz))
    if(dz!==0)active.add(i)
   }
   edited=active
   normals();upload(0,p.count-1)
   return
  }
  if(grade&&!hits&&!works&&!w.terrain.rev)for(const i of surface.dirty)lift(i,0)
  else for(const i of surface.dirty)refresh(i)
  if(patch){
   const {x,y,radius}=patch
   // The fine grid has fixed strides. A change on a stretched row
   // needs real triangle normals, including the transition to the rings.
   if(Math.max(Math.abs(x-ox),Math.abs(y-oy))+radius>=12.8){
    for(let i=0;i<p.count;i++)
     if(Math.abs(p.getX(i)-x)<=radius&&Math.abs(p.getY(i)-y)<=radius)refresh(i)
    normals();upload(0,p.count-1)
    return
   }
   for(let j=Math.ceil((y-oy-radius)*SCALE);j<=(y-oy+radius)*SCALE;j++)
    for(let i=Math.ceil((x-ox-radius)*SCALE);i<=(x-ox+radius)*SCALE;i++)refresh(mid+i+(mid-j)*N)
  }
  eachNode(local?known:w.terrain.dz,(a,b,dz)=>{
   if(Math.abs(a-ox*SCALE)>13*SCALE||Math.abs(b-oy*SCALE)>13*SCALE)return
   const i=mid+a-ox*SCALE+(mid-b+oy*SCALE)*N
   lift(i,hits||works?terrainDelta(a/SCALE,b/SCALE,w):dz)
   active.add(i)
  })
  if(!local)for(const i of edited)if(!active.has(i))refresh(i)
  edited=active
  if(!dirty.size)return
  const n=g.attributes.normal
  for(const i of dirty){
   if(staged&&(next||ready)&&!disturbed.getX(i))continue
   const nx=(p.getZ(i-1)-p.getZ(i+1))/(p.getX(i+1)-p.getX(i-1))
   const ny=(p.getZ(i+N)-p.getZ(i-N))/(p.getY(i-N)-p.getY(i+N)),len=Math.hypot(nx,ny,1)
   n.setXYZ(i,nx/len,ny/len,1/len)
  }
  site.normals(slopes,dirty)
  let first=Infinity,last=0
  for(const i of dirty){first=Math.min(first,i);last=Math.max(last,i)}
  upload(first,last)
 }
 // Behind the terrain. Its centre follows the camera without parallax.
 const earth=distantEarth(1000*Math.tan(.95*pi/180))
 put(earth)
 const support=(x,y,z)=>ringHeight(p,terrain.children[0]?.geometry.attributes.position,x-ox,y-oy,z,!!grade)
 const busy=blocks?()=>stones.busy()||blocks.busy():stones.busy
 return {terrain,earth,reshape,contact,nearDetail,basin,support,channel,busy,stoneMaterial:stones.material,lightStones:stones.light,
  origin,drawn,launchGrid,prepareFragments:fragments.prepare,get base(){return base}}
}
export function view(canvas){
 let seed=554;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
 const remote=remoteView(renderer,articulate)
 let remoteActive=false
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,1,.047,1400)
 cam.up.set(0,0,1);scene.background=new T.Color(0)
 if(__QA__)globalThis.rtScene={renderer,scene,cam,T,rayDevice,RayScene,probe,opaque}
 const suitView=helmetView(scene,renderer)
 const withWearer=wearerMap(renderer)
 const {terrain,earth,reshape,contact,nearDetail,basin,support,stoneMaterial,origin,drawn,busy:terrainBusy}=landscape(scene)
 const siteDetail=missionSoil(terrain.material,stoneMaterial)
 let prepare,lighting,warm,goggles=false
 // Drawing for a headset, or getting its programs ready beforehand.
 const headed=()=>goggles||renderer.xr.isPresenting
 const soilSettings=photoSoil(terrain.material),surround=photoSky(renderer,()=>prepare||warm)
 const stars=starField(),sky=surfaceSky(stars.sky),detector=sensor(renderer)
 scene.add(sky.mesh)
 // What polished metal sees: bright ground below, nothing above.
 {const env=new T.Scene();env.add(new T.Mesh(new T.SphereGeometry(5,32,16),new T.ShaderMaterial({side:T.BackSide,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;void main(){gl_FragColor=vec4(vec3(smoothstep(.04,-.1,normalize(d).z)),1.);}'})))
  const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(env,.02).texture;pm.dispose()}
 const sun=new T.DirectionalLight(0xfffbf5,1);sun.target.position.set(-1,-2,0)
 const bounce=new T.HemisphereLight(0x000000,0xfffaf2,0),scatter=new T.AmbientLight(0xfffaf2,0)
 bounce.position.set(0,0,1)
 const shine=new T.DirectionalLight(0x9fc2ff,0);shine.position.set(...EARTH_DIR)
 const earthScatter=new T.AmbientLight(shine.color,0)
 const stellar=new T.HemisphereLight(0xd9e6ff,0,0)
 scene.add(sun,sun.target)
 const maps=solarMaps(scene,sun,renderer.capabilities.maxTextureSize)
 scene.add(bounce,scatter,shine,earthScatter,stellar)
 const glowMap=glowTexture(),halos=[]
 const impact=impactView(scene,glowMap)
 const halo=(color,size,gain=1)=>{let s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.scale.setScalar(size);halos.push([s,gain]);return s}
 const uGlow={value:1}
 const layer=new T.Plane(V(0,0,-1),0)
 renderer.localClippingEnabled=true
 const hardware=surfaces(uGlow,layer,renderer)
 const scans=scanSet(renderer)
 let scanQueued=false,scanPending=false
 const {metal,bind,assembly,enable,detail,build,wirePrint,prepareMaps}=hardware
 let weather=false,qaSpin=0,inspection=0
 const optics={weather:()=>weather,...(__QA__?{dustView:()=>inspection}:{})}
 function stain(g,kind,owner,opt){
  deposit(g,kind,owner,opt)
  if(weather)weatherVertices(g,kind,owner,opt)
 }
 // Do this before Three uploads geometry. A newly installed machine may
 // first appear outside a quality switch. Ignore stone, icons and low LODs.
 function* prepareSurfaces(subject=scene){
  yield* prepareMaps()
  const pending=new Set()
  subject.traverseVisible(o=>{
   const g=o.geometry
   if(g?.userData.detailed&&(!g.attributes.chart||weather&&!g.userData.packedRecess)&&o.material?.isMeshPhysicalMaterial&&o.material.userData.hardware)
    pending.add(g)
  })
  let start=performance.now()
  for(const g of [...pending].sort((a,b)=>a.attributes.position.count-b.attributes.position.count)){
   const at=__QA__?performance.now():0
   attachCharts(g)
   if(weather)attachRecess(g)
   if(__QA__)performance.measure('surface charts',{start:at,end:performance.now()})
   if(performance.now()-start>9){yield;start=performance.now()}
  }
 }
 const pack=fn=>build(()=>packGeometry(fn))
 const soil=new T.MeshStandardMaterial({color:new T.Color(.1375,.1345,.1295),roughness:1});soil.onBeforeCompile=sh=>{sh.fragmentShader=lunar(sh.fragmentShader);solarShader(sh)}
 const add=(p,o,...v)=>{p.add(o);return loc(o,...v)}
 const group3=(p,...v)=>add(p,new T.Group(),...v)
 const mesh=(p,g,...v)=>{let o=add(p,new T.Mesh(g,metal),...v);o.castShadow=o.receiveShadow=true;return o}
 const make=(p,fn,...v)=>mesh(p,pack(fn),...v)
 const base=tagBase(add(scene,assembly('lander-open')))
 const {legs,garage,shutter,noseDeck,hopper,bed}=base.parts
 const radiators=['port','starboard'].map(k=>base.getObjectByName('hatch-'+k))
 const drawLander=landerDetail(base,radiators,make,stain,soil,hardware.landerMetal)
 let decal=add(base,label('01',103),-4.83,-1.492,1.642)
 decal.rotation.x=pi/2;decal.scale.set(.57,.86,1)
 // 30% radiant efficiency, a circular cone per beam and inverse-square falloff.
 const output=(key,angle)=>SENSOR*lampIntensity(key,angle)/SOLAR
 const work=add(base,new T.PointLight(0x7ceeff,0,4,2),-2.31,-.1,2.05)
 const flood=add(base,new T.SpotLight(0xfff0dc,0,26,.95,.55,2),-3.45,-1.51,2.8)
 add(base,flood.target,-1.6,-6.5,0);flood.castShadow=true;flood.shadow.mapSize.set(1024,1024);flood.shadow.bias=-.0004
 Object.assign(flood.shadow.camera,{near:.5,far:26})
 const mast=add(noseDeck,new T.PointLight(0xfff0dc,0,15,2),0,-1.38,1.08)
 const floodGlow=add(base,halo(0xfff0dc,.5,.7),-3.45,-1.51,2.8)
 const mastGlow=add(noseDeck,halo(0xfff0dc,.34,.7),0,-1.34,1.02)
 const bellyJets=jets(base,DESCENT_JETS,.16,.176,3.8,true,.16)
 function fire(parent,x,y,z){
  const o=group3(parent,x,y,z)
  for(let j=0;j<3;j++){
   const plume=new T.CylinderGeometry(.168-.046*j,.032-.01*j,1,12,1,true)
   add(o,new T.Mesh(plume,new T.MeshBasicMaterial({color:[0x336fff,0x5deaff,0xffffff][j],side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,opacity:.31+j*.19,depthWrite:false})),0,-.5,0)
  }
  o.rotation.x=pi/2
  add(o,halo(0x72cfff,1.15,3))
  return o
 }
 // A yard keeps its own attitude. Its parts hang from a group of their own.
 const decks=new Map(),yardPlan=group3(scene),firstSeat=new T.Object3D()
 const lattice=group3(base),boxes=new Map(),tileGeom=new T.BoxGeometry(.975,.975,1)
 const tileMat=new T.MeshBasicMaterial({visible:false})
 let cargo=pack(H.cargo),wingGeom=pack(H.wing)
 // Share the surface maps. Local UVs travel with a raised or tilted tray.
 const looseSoil=new T.MeshStandardMaterial({map:terrain.material.map,normalMap:terrain.material.normalMap,
  color:terrain.material.color,roughness:1})
 looseSoil.onBeforeCompile=soil.onBeforeCompile
 function heapGeometry(){
  const g=pack(H.loadHeap),p=g.attributes.position
  const uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i),p.getY(i))
  return g.setAttribute('uv',uv)
 }
 let heapGeom=heapGeometry()
 const crown=add(hopper,new T.Mesh(heapGeom,looseSoil),-2.7,-1.54,1.2305)
 crown.castShadow=crown.receiveShadow=true
 const stakeGeom=pack(()=>{C(0,0,.3,.011,.6,'a3acb8',6);B(.085,0,.545,.15,.006,.095,'af532e');C(0,0,.61,.02,.02,'a3acb8',8)})
 const frames=new Map()
 for(const [name,g] of [['cargo',cargo],['wing',wingGeom],['stake',stakeGeom]])bind(name,[new T.Mesh(g)])
 // Prepare the articulated parts only when a player installs that hardware.
 const components=new Map()
 function component(name){
  if(!components.has(name)){
   const g=pack(H[name])
   if(name==='reflector'){
    const {position:p,surf}=g.attributes
    for(let i=0;i<p.count;i++)if(p.getZ(i)===0)surf.setXYZ(i,.6,.18,0)
   }
   bind(name,[new T.Mesh(g)])
   components.set(name,g)
  }
  return components.get(name)
 }
 // Folded service array and two optional 6 m² trackers. Their short
 // edges lie along the north flank even at low Sun elevation.
 const arrays=[]
 let science
 // Recessed bays in the cylindrical hull. Only the service faces project
 // through the skin. Doors, bridge and collector lane stay unobstructed.
 const bays={}
 function socket(kind,x){
  const width=deckWidth(kind)
  const panel=make(base,()=>deckPanel(kind),x,-1.43,1.295)
  bind('socket-'+kind,[panel])
  tag(panel,'equipment',kind)
  const status=add(panel,new T.Mesh(new T.BoxGeometry(width*.74,.015,.014),
   new T.MeshBasicMaterial({color:0x69ffdb})),0,-.106,.204)
  return {panel,status}
 }
 function shipEquipment(w,sun,ramp){
  const e=w.equipment
  const bus=!w.tip&&(e.rack||e.extractor)?rates(w):null
  for(const [k,x] of Object.entries(sockets)){
   const fitted=e[k]||k==='methane'&&w.port.empty
   if(!fitted&&!bays[k])continue
   const {panel,status}=bays[k]??=socket(k,x)
   if(weather&&fitted){
    if(k==='rack'&&w.health?.rack)weatherVertices(panel.geometry,k,w.health.rack)
    else attachedDeposit(panel.geometry,'ship',w,x,-1.43,1.295)
   }
   panel.visible=!!fitted
   status.visible=!!(k==='rack'?bus?.rackDraw:k==='extractor'&&bus?.extractor)
  }
  if(e.science&&!science)science=tag(mesh(garage,component('scienceCamera'),-1,-2.1,0),'equipment','science')
  if(science){
   science.visible=!!e.science&&ramp(6.4,7.3)>0
   science.position.z=1.033+.6*ramp(6.4,7.3)
  }
  const arm=ramp(7.25,8.2),unfold=ramp(8.2,9)
  const x=V(-sun.y,sun.x,0).normalize()
  if(!x.lengthSq())x.set(1,0,0)
  const aim=new T.Matrix4().makeBasis(x,sun.clone().cross(x),sun)
  for(let i=0;i<3;i++){
   const show=arm>0&&(i===0?!e.reactor||w.realism.remote:e.solar>=i)
   let a=arrays[i]
   if(!a&&show){
    const root=group3(base,[-1.93,-4.43,-7.55][i],i?1.32:.86,i?1.91:1.13)
    tag(root,'equipment','solar'+i)
    const boom=mesh(root,component('powerBoom')),hub=group3(root)
    const riser=mesh(root,component('powerBoom'))
    riser.rotation.x=pi/2
    // The two halves fold independently but share one panel exposure.
    const wing=component('wingLeaf').clone()
    const leaves=[-1,1].map(side=>{
     const joint=group3(hub)
     mesh(joint,wing,side*.75,0,0).scale.x=side*.5
     return joint
    })
    if(!i)hub.scale.setScalar(Math.sqrt(PLANT.base/(6*panel({vis:1}))))
    a=arrays[i]={root,boom,hub,riser,leaves,wing}
   }
   if(!a)continue
   a.root.visible=show
   if(!show)continue
   stain(a.wing,'array',w.arrays?.[i]||{})
   a.boom.scale.y=(i?1.45:1.21)*arm
   a.riser.position.y=a.boom.scale.y
   a.riser.scale.y=(i?.16:1.33)*arm
   a.hub.visible=arm===1
   loc(a.hub,0,a.boom.scale.y,a.riser.scale.y)
   a.hub.quaternion.identity().slerp(new T.Quaternion().setFromRotationMatrix(aim),unfold)
   a.leaves.forEach((leaf,j)=>leaf.rotation.y=(1-2*j)*(pi/2-.025)*(1-unfold))
  }
 }
 const reading=add(noseDeck,thermometer())
 const opening=group3(base)
 function blanket(o){
  // Each sheet retains its own dust samples. Only the one in the gripper
  // needs to change shape during deployment.
  o.sheet=mesh(o,component('blanket').clone())
  o.bar=mesh(o,component('drawbar'),0,3,0)
 }
 function deployFilm(j){
  opening.visible=j?.phase==='lock'&&j.k==='film'&&unroll(j)>0&&!j.fixed&&j.q>PLANT.place
  if(!opening.visible)return
  if(!opening.sheet)blanket(opening)
  const d=j.dest,len=3*clamp((j.q-PLANT.place)/unroll(j))
  loc(opening,d.x,d.y+filmOffset(d),d.z)
  const p=opening.sheet.geometry.attributes.position,full=component('blanket').attributes.position
  retainPose(opening.sheet.geometry,full.array)
  if(opening.job!==j){
   // A recovered roll keeps the dust already on each portion of the tape.
   p.copyArray(full.array);stain(opening.sheet.geometry,'plant',j);opening.job=j
  }
  // Preserve the pitch of the rows as the sheet feeds out of the cassette.
  if(weather)weatherVertices(opening.sheet.geometry,'plant',j)
  for(let i=0;i<p.count;i++)p.setY(i,Math.max(0,full.getY(i)-3+len))
  p.needsUpdate=true;opening.bar.position.y=len
  opening.sheet.geometry.computeBoundingSphere()
 }
 const equipment=new Map(),fallen=new Map(),reflectors=[]
 const tracker=(parent,k)=>opticalTracker(parent,k,{add,make,group3,faceNormal,...optics})
 const part=q=>q.carriage!=null?'carriage'+q.carriage:q.k||(q.shape?memberKey(q):'frame'+q.h)
 const shape=(q,clip)=>q.carriage!=null?H.carriage(q.carriage):q.k?H.plant(q.k):
  q.shape?member(q,clip?{drive:0,print:true}:undefined):H.frame(q.h)
 // Keep movable equipment separate from the sintered lattice. Dropped
 // objects use world coordinates and do not inherit further deck motion.
 function coat(o,d){
  if(d.carriage==null)stain(o.geometry,d.k?'plant':'frame',d)
 }
 function setup(o,d,clip=false){
  if(o.userData.kind!==part(d)){
   o.geometry.dispose()
   o.geometry=d.cracked&&!d.k?brokenMember(d):pack(()=>shape(d,clip))
   o.userData.kind=part(d)
   delete o.userData.work
   const name=d.shape&&!d.k?part(d)+(clip?'_bed':''):!d.k&&d.h===1?'frame':part(d)
   bind(name,[o],clip)
  }
  coat(o,d)
 }
 function discard(o){
  o.tracker?.dispose()
  if(o.face?.userData.detached)o.face.geometry.dispose()
  o.removeFromParent();o.geometry.dispose();o.sheet?.geometry.dispose();o.wing?.geometry.dispose()
 }
 function poseDeck(o,b){
  o.position.set(0,0,-(b.sink||0));o.rotation.set(b.roll||0,b.pitch||0,0)
  if(b.tip){
   const pivot=V(b.tip.x,b.tip.y,b.tip.z),q=tipRotation(b.tip)
   o.position.sub(pivot).applyQuaternion(q).add(pivot)
   o.quaternion.premultiply(q)
  }
  o.position.add(V(b.x,b.y,b.z));o.updateMatrixWorld()
 }
 function yardDecks(w){
  for(const [id,o] of decks)if(!w.yards?.some(y=>y.id===id)){o.removeFromParent();decks.delete(id)}
  for(const y of w.yards||[]){
   if(!decks.has(y.id)){
    const o=group3(scene)
    o.lattice=group3(o);decks.set(y.id,o)
   }
   poseDeck(decks.get(y.id),y)
  }
 }
 const seatOf=(w,c)=>decks.get(yardOf(w,c.id)?.id)||noseDeck
 const frameOf=(w,c)=>({...c,k:'',shape:w.realism.structure||c.metal||c.localTie||c.fiberTie?c.shape||'frame':null})
 function frameMesh(w,c){
  let f=frames.get(c.id)
  if(!f){f=tag(make(seatOf(w,c),()=>{}),'cell',c.id);frames.set(c.id,f)}
  setup(f,frameOf(w,c))
  return f
 }
 function installPart(cache,parent,d,attached){
  const previous=cache.get(d.id)
  if(previous)discard(previous)
  const o=make(typeof parent==='function'?parent(d):parent,()=>{})
  setup(o,d);cache.set(d.id,o)
  tag(o,attached?'cell':'debris',d.id)
  if(foldout(d.k))o.tracker=tracker(o,d.k)
  if(d.k==='solar')o.wing=mesh(o,wingGeom.clone(),0,0,1.94)
  if(d.k==='film')blanket(o)
  if(d.k==='mirror'){
   mesh(o,component('mirrorMast'))
   o.face=mesh(o,component('reflector'),0,0,1.94)
  }
  return o
 }
 function syncParts(cache,parent,list,attached){
  const stale=new Set(cache.keys())
  for(const d of list){
   if(attached&&!d.k)continue
   stale.delete(d.id)
   let o=cache.get(d.id)
   if(!o||o.userData.kind!==part(d))o=installPart(cache,parent,d,attached)
   else coat(o,d)
   if(o.sheet)stain(o.sheet.geometry,'plant',d)
   if(o.wing)stain(o.wing.geometry,'array',d)
   if(weather&&o.face){
    if(!o.face.userData.detached){
     o.face.geometry=o.face.geometry.clone()
     o.face.userData.detached=true
    }
    weatherVertices(o.face.geometry,'mirror',d)
   }
   const mount=attached&&d.k==='film'?filmOffset(d):0
   loc(o,d.x+(d.slide?.x||0),d.y+(d.slide?.y||0)+mount,d.z)
   if(!attached){
    o.rotation.set(d.roll||0,d.pitch||0,0)
    // World position already includes the pivot displacement at release.
    if(d.tip)o.quaternion.premultiply(tipRotation(d.tip))
    o.tracker?.pose(0,V(0,0,1),d)
   }
  }
  for(const id of stale){
   discard(cache.get(id));cache.delete(id)
  }
 }
 const intakeGlow=add(hopper,halo(0x46edff,.16),-2.7,-1.84,1.08)
 const worker=i=>tag(add(base,assembly('builder',i%2)),'builder',i)
 const workers=[0,1].map(worker)
 // Service fittings stay attached to the wrist. Follow the same powered
 // stroke on a parked carriage or the short collector arm.
 const brush=make(scene,()=>{
  C(0,0,-.046,.031,.092,'a3acb8')
  B(0,0,-.092,.31,.082,.047,'ffa128',.012)
  for(let i=-8;i<=8;i++)B(.017*i,0,-.144,.011,.072,.065,'edb84d')
 })
 const cartridge=make(scene,H.maintenanceCartridge)
 const towLine=make(scene,()=>C(0,0,0,.012,1,'edb84d',8))
 const jumper=make(scene,leadPair)
 const fixedParts=[]
 function fixedPart(parent,fn,...v){
  const mesh=make(parent,fn,...v)
  fixedParts.push({mesh,fn})
  return mesh
 }
 const antenna=fixedPart(base,H.antenna,-.43,-2.7,1.75)
 tag(antenna,'equipment','radio')
 const stopped=add(base,new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(.69,.93,.3)),new T.LineBasicMaterial({color:0xff581f,depthTest:false,transparent:true,opacity:.95})))
 const spark=add(base,halo(0xfff0c8,.9,4))
 // Ray guides are an overlay. In vacuum only the illuminated receiver
 // shines. Use the same successful paths as the nine-ray heat integral.
 const beamGeometry=new T.BufferGeometry()
 const rays=add(noseDeck,new T.LineSegments(beamGeometry,new T.LineBasicMaterial({
  color:0xffcf75,transparent:true,opacity:.52,depthWrite:false,blending:T.AdditiveBlending})))
 rays.frustumCulled=false
 const focus=add(noseDeck,halo(0xffbd48,1.6),...RECEIVER)
 const relay=iceLighting(noseDeck)
 function mirrors(w,bus,j,sun){
  let power=0,n=0
  reflectors.length=0
  relay.reset()
  for(const c of w.cells)if(c.k==='mirror'||foldout(c.k)){
   const o=equipment.get(c.id),duty=bus.tracking[c.id]
   const beam=(duty||j?.salvage===c.id&&c.k==='reflector')&&mirrorBeam(w,c)
   const normal=c.k==='pv'?sun:beam?V(...beam.normal):V(0,0,1)
   if(o.tracker){
    const f=j?.salvage===c.id&&j.phase==='lock'?1-clamp((j.q-PLANT.place)/unroll(j)):1
    o.tracker.pose(f,normal,c)
    if(o.tracker.mirror&&f===1)reflectors.push(o.tracker)
   }else faceNormal(o.face,normal)
   if(!duty||!beam?.kw)continue
   if(c.aim==='ice')relay.collect(o,beam.target,beam.kw*duty)
   else power+=beam.kw*duty
   let p=beamGeometry.attributes.position
   if(!p){
    // 180 is the construction limit. Each successful ray has two endpoints.
    p=new T.BufferAttribute(new Float32Array(180*9*2*3),3).setUsage(T.DynamicDrawUsage)
    beamGeometry.setAttribute('position',p)
   }
   for(const pt of beam.points){p.setXYZ(n++,...pt);p.setXYZ(n++,...beam.target)}
  }
  rays.visible=n>0;focus.visible=power>0
  if(n){
   beamGeometry.setDrawRange(0,n)
   beamGeometry.attributes.position.needsUpdate=true
  }
  if(power){
   focus.material.opacity=clamp(power/2,.15,1)
   focus.scale.setScalar(.65+Math.sqrt(power)*.65)
  }
  return power
 }
 // The part in the furnace is full size from the first layer. A clip plane at the sinter line reveals it.
 const material=make(base,()=>{}),carrier=make(base,()=>{}),driver=make(base,()=>{})
 tag(material,'equipment','furnace')
 function actuate(o,d,progress){
  const key=[progress.drive,progress.tighten].join()
  if(o.userData.work===key)return
  o.userData.work=key
  articulate(o,()=>member(d,progress))
 }
 function toolAt(job,p,drive,tighten,release,travel=0,staged=false,tool=driver){
  tool.visible=true
  loc(tool,p[0],p[1],p[2]-.069)
  const kit=staged&&job.tie
  const kind=['tool',memberKey(job),job.access,kit].join(':'),work=[drive,tighten,release,travel].join()
  const makeTool=()=>{
   fittingTool(job,drive,tighten,release,travel)
   if(kit)stays(job,0)
  }
  if(tool.userData.kind!==kind){
   tool.geometry.dispose()
   tool.geometry=pack(makeTool)
   bind(kind,[tool])
   tool.userData.kind=kind
  }else if(tool.userData.work!==work)articulate(tool,makeTool)
  tool.userData.work=work
 }
 // The crew arm on the rover. It holds the part ahead of its shoulder on the
 // road, turns it into the frame's axes, lets it down and drives the keys.
 const held=make(scene,()=>{}),heldTool=make(scene,()=>{})
 function crewArm(hand,o,v,rest){
  const d=hand.part,top=d.k?0:d.h,[offset,grip]=H.grasp(d),s=hand.step
  const hold=[v[0]+.72,0,v[2]+.62+top]
  let at=hold,turn=new T.Quaternion(),p
  const shown=!hand.off||s<.4
  if(hand.yard){
   // Before the first frame is down there is only the place meant for it.
   const deck=decks.get(hand.yard.id)||firstSeat
   if(deck===firstSeat)poseDeck(firstSeat,hand.yard)
   o.updateMatrixWorld()
   const film=d.k==='film'?filmOffset(d):0
   const to=o.worldToLocal(deck.localToWorld(V(d.x,d.y+film,d.z))).toArray()
   const end=o.quaternion.clone().invert().multiply(deck.quaternion),f=clamp(s/.4)
   at=via([hold,[to[0],to[1],Math.max(hold[2],to[2]+.35)],to],f)
   turn.slerp(end,smooth(f))
  }
  const wrist=at=>V(offset,0,grip-top).applyQuaternion(turn).add(V(...at)).toArray()
  p=wrist(at)
  if(s>.7)p=via([p,[p[0],p[1],p[2]+.3],rest],(s-.7)/.3)
  held.visible=shown
  if(held.parent!==o)o.add(held,heldTool)
  if(held.tracker&&(!shown||d.k!==held.tracker.kind)){held.tracker.dispose();delete held.tracker}
  const work=clamp((s-.4)/.3)
  if(shown){
   setup(held,d)
   loc(held,...at);held.quaternion.copy(turn)
   if(d.shape&&!d.k&&d.links?.length)actuate(held,d,{drive:clamp(2*work),tighten:clamp(2*work-1)})
   if(foldout(d.k))(held.tracker??=tracker(held,d.k)).pose(work,V(0,0,1),d)
  }
  if(d.shape&&!d.k&&s<=.7){
   toolAt(d,p,clamp(2*work),clamp(2*work-1),0,0,false,heldTool)
   heldTool.quaternion.copy(turn)
  }
  return p
 }
 let door=0
 // Point at fraction s of the way along a polyline, by length.
 const via=(pts,s)=>{
  const at=[0];for(let i=1;i<pts.length;i++)at.push(at[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]))
  const u=clamp(s)*at[at.length-1];let k=1;while(k<pts.length-1&&at[k]<u)k++
  return mix(pts[k-1],pts[k],smooth((u-at[k-1])/(at[k]-at[k-1]||1)))
 }
 const highlight=add(base,new T.LineSegments(new T.EdgesGeometry(tileGeom),new T.LineBasicMaterial({color:0xffc554,depthTest:false,transparent:true,opacity:.98})))
 const ghost=add(base,new T.Mesh(tileGeom,new T.MeshBasicMaterial({color:0x51ffd6,opacity:.135,transparent:true,depthWrite:false})))
 // A construction drawing has no physical reflection or shadow. Shade its
 // normals in view space in one pass. Compiling two transparent PBR variants
 // here used to block the first placement on the GL program info queries.
 const preview=add(base,new T.Mesh(new T.BufferGeometry(),new T.MeshMatcapMaterial({
  color:0x51ffd6,opacity:.59,transparent:true,side:T.DoubleSide,forceSinglePass:true})))
 const previewTie=add(preview,new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0xffb43f})))
 const previewExtras=group3(preview)
 const scheduledParts=group3(base)
 const drawingInk=new T.MeshBasicMaterial({color:0x57c6ff,transparent:true,opacity:.43,depthWrite:false})
 drawingInk.color.multiplyScalar(SENSOR/6)
 function drawPlans(w,visible){
  const orders=visible?plans(w):[]
  for(let i=0;i<Math.max(orders.length,scheduledParts.children.length);i++){
   const d=orders[i]?.dest
   const mesh=scheduledParts.children[i]||add(scheduledParts,new T.Mesh(new T.BufferGeometry(),drawingInk))
   mesh.visible=!!d
   if(!d)continue
   if(mesh.userData.kind!==part(d)){
    mesh.geometry.dispose()
    mesh.geometry=pack(()=>shape(d))
    mesh.userData.kind=part(d)
   }
   loc(mesh,d.x,d.y+(d.k==='film'?filmOffset(d):0),d.z)
  }
 }
 // The whole rectangle of a separate frame, as it will come to rest.
 function drawYardPlan(q){
  const cells=q?.yard?.cells||[]
  yardPlan.visible=cells.length>0
  if(!cells.length)return
  poseDeck(yardPlan,{...q.yard,...q.pose})
  yardPlan.ink??=new T.MeshBasicMaterial({transparent:true,opacity:.4,depthWrite:false})
  yardPlan.ink.color.set(q.err?0xff3523:q.warnings.length?0xffa321:0x38ff89).multiplyScalar(SENSOR/6)
  const kind=part(cells[0])
  if(yardPlan.kind!==kind){
   yardPlan.shape?.dispose()
   yardPlan.shape=pack(()=>shape(cells[0]));yardPlan.kind=kind
  }
  for(let i=0;i<Math.max(cells.length,yardPlan.children.length);i++){
   const o=yardPlan.children[i]||add(yardPlan,new T.Mesh(yardPlan.shape,yardPlan.ink)),c=cells[i]
   o.visible=!!c;o.geometry=yardPlan.shape
   if(c)loc(o,c.x,c.y,c.z)
  }
 }
 // Reuse the same geometry as installed equipment. No new physical part
 // exists and these drawings have no pick identity for inspection.
 function previewPart(d,normal){
  if(preview.userData.kind!==part(d)){
   preview.geometry.dispose()
   preview.geometry=pack(()=>shape({...d,tie:false}))
   previewTie.visible=!!d.tie&&!d.k
   if(previewTie.visible){
    previewTie.geometry.dispose()
    previewTie.geometry=pack(()=>stays(d,1))
   }
   previewExtras.clear()
   const attachment=(g,...p)=>add(previewExtras,new T.Mesh(g,preview.material),...p)
   if(d.k==='film'){
    attachment(component('blanket'))
    attachment(component('drawbar'),0,3,0)
   }else if(d.k==='mirror'||foldout(d.k)){
    attachment(component('mirrorMast'))
    attachment(d.k==='pv'?wingGeom:component('reflector'),0,0,1.94)
   }else if(d.k==='solar')attachment(wingGeom,0,0,1.94)
   preview.userData.kind=part(d)
  }
  if(d.k==='mirror'||d.k==='solar'||foldout(d.k))faceNormal(previewExtras.children.at(-1),normal)
  loc(preview,d.x,d.y+(d.k==='film'?filmOffset(d):0),d.z)
  preview.material.color.copy(ghost.material.color).multiplyScalar(SENSOR/6)
 }
 const outline=add(ghost,new T.LineSegments(new T.EdgesGeometry(tileGeom),new T.LineBasicMaterial({color:0x73ffe7,transparent:true,opacity:.92})))
 const fleet=[],stakes=new Map(),setRoverLights=roverLights(scene)
 function addRover(){
  const o=add(scene,assembly('rover')),{wheels}=o.parts
  tag(o,'rover',fleet.length)
  const tray=group3(o),walls=make(tray,trayWalls),gate=make(tray,trayGate)
  const floor=make(tray,()=>B(.278,0,-.012,.556,.563,.024,'586574'))
  const fill=add(tray,new T.Mesh(bedSoil(),looseSoil),.28)
  fill.castShadow=fill.receiveShadow=true
  const jacks=[-1,1].map(s=>make(o,()=>{
   C(0,0,.5,.022,1,'a3acb8',10)
   C(0,0,.18,.032,.36,'de511b',10)
  },-.31,s*.226,.531))
  // The enclosed screw feeds the existing inlet roller. Its telescoping
  // pickup follows the right-hand end of the scoop during a forward cut.
  const bearing=[.474,-.338,.656]
  const bearings=make(o,()=>{
   for(const x of [.136,.45]){
    B(x,-.321,.6,.041,.046,.09,'586574')
    B(x,-.321,.67,.061,.112,.109,'edb84d',.016)
   }
  })
  const intake=make(o,()=>{
   for(const t of [.07,.41,.92])C(0,0,t,.056,.042,'edb84d',12)
  },...bearing)
  const feed=scoopView(o,intake,bearing,looseSoil)
  const crate=mesh(o,cargo,-.25,0,.7)
  caseScale(crate)
  const lenses=[-1,1].map(sign=>add(o,halo(0xdff3ff,.16),.615,.23*sign,.42))
  const beam=add(o,new T.SpotLight(0xeaf4ff,0,15,.57,.48,2),.615,0,.42)
  add(o,beam.target,3.2,0,-.1)
  const task=add(o,new T.SpotLight(0xffefce,0,8,.79,.48,2),.38,.35,1.18)
  add(o,task.target,1.35,0,0)
  const lampBody=add(o,new T.Mesh(new T.BoxGeometry(.035,.076,.042),soil),.362,.35,1.16)
  const taskGlow=add(o,halo(0xffefce,.13),.38,.35,1.16)
  const lead=tag(make(scene,leadPair),'rover',fleet.length)
  fleet.push({o,wheels,tray,walls,gate,floor,fill,jacks,intake,bearings,feed,crate,beam,lenses,task,taskGlow,lampBody,lead,equip:roverRig(o,make)})
 }
 const boundary=new T.BufferGeometry(),edgePoints=new T.BufferAttribute(new Float32Array(4*64*3),3)
 boundary.setAttribute('position',edgePoints)
 const gradeOutline=add(scene,new T.LineLoop(boundary,new T.LineBasicMaterial({color:0x67f6fc})))
 gradeOutline.frustumCulled=false
 // Unlit guides and overlays were authored at the reference daylight gain.
 for(const guide of [stopped,highlight,reading,previewTie,gradeOutline,rays])guide.material.color.multiplyScalar(SENSOR/6)
 // Keep one rig per landing site. The original painted supply pods sit
 // outboard of the pallet, leaving the northbound egress lane unobstructed.
 const landers=[]
 // Extend the legs farther on the low side of a sloping site. Leave
 // clearance below both pod nozzles and under the aft tank supports.
 function shipLevel({x,y},k,road){
  let z=road(x,y)
  for(const s of [-1,1])
   z=Math.max(z,road(x+s*1.02*k,y+.25*k)-.04*k,road(x+s*.946*k,y-.807*k)-.15*k)
  return z
 }
 function supplyRig(){
  const o=group3(scene),pods=[],jacks=[]
  mesh(o,component('shipletDeck'))
  for(const side of [-1,1]){
   const pod=add(o,assembly('supply'),side*1.02,.25,0)
   pod.scale.setScalar(.59)
   pods.push(pod)
   jacks.push(mesh(o,component('shipletJack'),side*.946,-.807,.41))
  }
  const ramp=mesh(o,component('shipletRamp'),0,.75,.6)
  const jib=mesh(o,component('cargoJib'),0,-1.29,2.68)
  const line=mesh(o,component('cargoLine'))
  return {o,pods,jacks,ramp,jib,line,plume:fire(o,0,0,.14),cases:[]}
 }
 // A packed rover and a case stay the same size in all three vehicles.
 const caseScale=(box,k=1)=>box.scale.set(1.3/k,1.3/k,2.03/k)
 function showManifest(rig,ship,k,w,index,road){
  const {o,jib,line,cases}=rig,waiting=ship.items.rover>0
  if(ship.crew&&!rig.ascent)rig.ascent=make(o,ascentCabin)
  if(rig.ascent){
   rig.ascent.visible=!!ship.crew
   rig.ascent.scale.setScalar(1/k)
   rig.ascent.position.z=.6-.6/k
  }
  const rolling=w.rovers.some(r=>r.ramp?.index===index)
  if(waiting&&!rig.stowed){
   rig.stowed=add(o,assembly('rover'))
   rig.equip=roverRig(rig.stowed,make)
   rig.bin=make(rig.stowed,()=>{trayWalls();trayGate()},-.53,0,.6)
  }
  if(rig.stowed){
   rig.stowed.visible=waiting&&!rolling
   if(rig.stowed.visible){
    const {m,wrist}=rig.equip({spec:ship.roverSpecs?.[0]??ship.roverSpec},w.sun,true)
    rig.bin.scale.z=bedDepth(m.cap)
    poseScoop(wrist,[.67,-.11,.55])
   }
   rig.stowed.rotation.z=pi/2
   rig.stowed.scale.setScalar(1/k)
   loc(rig.stowed,0,0,.6-.02/k)
  }
  // One case represents one actual trip. Draw the exposed stacks on
  // the lift, keeping the central lane free until the last rover leaves.
  const cols=Math.floor(1.3*k/.63),rows=waiting||rolling?1:Math.floor(1.94*k/.63)
  const layers=Math.floor(1.93*k/.62),room=cols*rows*layers,left={...ship.items}
  let n=0
  while(n<room){
   const batch=freightBatch(left)
   if(!batch.mass)break
   for(const [key,num] of Object.entries(batch.items))left[key]-=num
   n++
  }
  while(cases.length<n)cases.push(mesh(o,cargo))
  for(const [i,box] of cases.entries()){
   box.visible=i<n
   if(!box.visible)continue
   const layer=Math.floor(i/cols)%layers,row=Math.floor(i/(cols*layers))
   loc(box,(i%cols-(cols-1)/2)*.63/k,-1.21+(.315+row*.63)/k,.6+layer*.62/k)
   caseScale(box,k);box.rotation.set(0,0,0)
  }
  const i=w.rovers.findIndex(r=>r.loading?.index===index)
  line.visible=n>0&&i>=0
  jib.rotation.z=0;jib.scale.y=.66
  if(n&&i<0){portHardware.lift(w,ship,cases[n-1],jib,line,road);return}
  if(!line.visible)return
  // Raise the package clear, slew and extend to the actual stopped
  // collector (including its attitude), then lower it onto the rim.
  const box=cases[n-1],truck=fleet[i].o,p=w.rovers[i].loading.p
  const bin=o.worldToLocal(truck.localToWorld(V(-.25,0,.7)))
  const lift=smooth(p/.24),reach=smooth((p-.24)/.46),lower=smooth((p-.7)/.3)
  const v=box.position
  v.z+=(2.53-.62/k-v.z)*lift
  v.x+=(bin.x-v.x)*reach;v.y+=(bin.y-v.y)*reach
  v.z+=(bin.z-v.z)*lower
  box.quaternion.slerp(truck.quaternion,lower)
  jib.rotation.z=-Math.atan2(v.x,v.y-jib.position.y)
  jib.scale.y=Math.hypot(v.x,v.y-jib.position.y)
  loc(line,v.x,v.y,jib.position.z)
  line.rotation.z=box.rotation.z
  line.scale.z=jib.position.z-v.z-.54/k
 }
 const drawReactor=reactorView({scene,add,make:fixedPart,group3,label,metal})
 const drawWinter=winterView({scene,base,add,make,group3,label,faceNormal,metal,...optics})
 const drawPark=parkView({scene,metal,looseSoil,base,support})
 const powder=powderLight(sun,scene.children.find(o=>o.isDirectionalLight&&o!==sun&&o!==shine),flood)
 const drawHeavy=heavyView({scene,metal,looseSoil,support,powder})
 const drawMapping=mappingView({scene,metal,support,origin,drawn})
 const drawLines=lineView(scene,metal,soil,base)
 const giantFleet=giantShips({scene,metal})
 const portHardware=spaceportView(scene,metal,shipLevel)
 const drawDriver=driverView(scene,metal),drawReceivers=receiverView(scene,metal)
 const loadPort=tag(mesh(base,pack(loadHatch)),'driver'),parcel=tag(mesh(base,pack(capsule)),'driver')
 const drawPods=landedPods(scene,metal)
 // Use the same shell from the surface, with its feet stowed in the
 // cradle. The two arm timers stop whenever the rover loses power.
 function podHandling(w,f,r,road,film){
  const id=r.freight?.pod??r.loading?.pod
  if(f.pod)f.pod.visible=false
  if(id==null)return
  const p=findPod(w,id)
  if(!p||p.stored!=null)return
  const {o}=f,loading=r.loading?.pod===id
  const bed=[-.25,0,.603],stow=[.67,-.11,.55]
  const progress=loading?r.loading.p:r.unloading?r.unloading/(PLANT.place*armTime(w)):1
  const start=loading?o.worldToLocal(V(p.x,p.y,road(p.x,p.y)+.12)).toArray():[.93,0,.42]
  const mount=f.pod??=make(o,samplePod)
  updateSamplePod(mount,film)
  mount.visible=!loading||progress>.2
  if(progress>=1){loc(mount,...bed);return}
  // Lift clear of the chassis, swing over the tray, lower to the bed.
  // On delivery the same stroke runs in reverse to the receiving hatch.
  const u=loading?clamp((progress-.2)/.63):clamp(progress/.83)
  const pos=via([start,[start[0],start[1],.843],[bed[0],0,.843],bed],u)
  loc(mount,...pos)
  const a=pi*clamp((start[0]-pos[0])/(start[0]-bed[0]))
  const grip=[pos[0]-.2*Math.cos(a),pos[1]-.2*Math.sin(a),pos[2]+.21]
  return mix(stow,grip,smooth(Math.min(loading?progress/.2:1,(1-progress)/.17)))
 }
 const drawTown=townView(scene,metal,SENSOR/6)
 let tour
 const drawFoundry=metalWorks({scene,base,add,group3,make:fixedPart,pack,wirePrint,weather:optics.weather,attachedDeposit})
 const drawMachines=machineWorks({scene,add,group3,make:fixedPart,pack})
 const drawStock=stockGuard({base,make:fixedPart})
 // Shared components are used by multiple deployed leaves and supply
 // flights. Restore independent dust buffers on each exposed surface.
 function rebuildHardware(){
  const swaps=new Map()
  function replace(old,g){
   old.dispose()
   swaps.set(old,g)
   return g
  }
  for(const {mesh,fn} of fixedParts)mesh.geometry=replace(mesh.geometry,pack(fn))
  for(const [name,g] of [...components]){
   components.delete(name)
   replace(g,component(name))
  }
  cargo=replace(cargo,pack(H.cargo))
  heapGeom=replace(heapGeom,heapGeometry())
  wingGeom=replace(wingGeom,pack(H.wing))
  for(const [name,g] of [['cargo',cargo],['wing',wingGeom]])bind(name,[new T.Mesh(g)])
  for(const array of arrays)if(array)array.wing=replace(array.wing,component('wingLeaf').clone())
  if(opening.sheet)replace(opening.sheet.geometry,component('blanket').clone())
  for(const o of [...equipment.values(),...fallen.values()])delete o.userData.kind
  scene.traverse(o=>{
   if(swaps.has(o.geometry))o.geometry=swaps.get(o.geometry)
  })
  for(const o of [...frames.values(),material,carrier,preview])delete o.userData.kind
  for(const rig of landers)rig.stand=null
  delete opening.job
  prev=''
 }
 const {visitor,umbilical,reel}=portView({scene,garage,add,make,group3,label,shipLevel,metal})
 let beltBoxes=[],pulse=add(base,halo(0xffc25c,1,2))
 const reflect=planarReflection({renderer,scene,sky,stars,earth},[rays,reading,ghost,preview,highlight,stopped,pulse,gradeOutline])
 // Dust is thrown, not blown: with no air each grain flies a parabola under 1.62 m/s² and stops where it lands.
 const DUST=1600,dustG=new T.BufferGeometry(),pt=new Float32Array(DUST*3).fill(-99),vel=new Float32Array(DUST*3)
 dustG.setAttribute('position',new T.BufferAttribute(pt,3))
 const dust=add(scene,new T.Points(dustG,new T.PointsMaterial({size:.045,map:glowMap,color:0x8a8378,transparent:true,opacity:.75,depthWrite:false})))
 dust.frustumCulled=false
 dust.material.onBeforeCompile=powder.compile
 dust.onBeforeRender=powder.refresh
 dust.material.color.setScalar(.05)
 // Resolve the fast sheet at its actual age, independent of frame rate.
 // Sweep the intervening terrain so a skipped frame cannot put grains
 // behind the crest which stopped them. The far field is sub-pixel.
 const burstGeometry=new T.BufferGeometry(),burstPoints=new T.BufferAttribute(new Float32Array(768*3),3)
 burstGeometry.setAttribute('position',burstPoints)
 const burst=add(scene,new T.Points(burstGeometry,dust.material))
 burst.onBeforeRender=powder.refresh
 burst.frustumCulled=false
 let lastBurst,front=0,plumeRays=[]
 function landingBurst(w,road){
  const source=w.plumes?.at(-1),v=source?.v||EJECTA.speed,d=source&&(w.t-source.t)*v
  burst.visible=!!source&&d>=0&&d<140
  if(!burst.visible)return
  if(source!==lastBurst||d<front){
   lastBurst=source;front=0
   plumeRays=Array.from({length:Math.min(burstPoints.count,Math.floor(256*source.kg/EJECTA.kg))},(_,i)=>{
    const a=i*Math.PI*(3-Math.sqrt(5))
    return {x:Math.cos(a),y:Math.sin(a),s:(source.a||EJECTA.slope)*((i*73)%257)/257+(source.a?(source.gx||0)*Math.cos(a)+(source.gy||0)*Math.sin(a):0)}
   })
  }
  let count=0
  for(const ray of plumeRays){
   if(ray.hit)continue
   for(let r=front;r<d;r+=r<12?.1:.5){
    const z=source.z+ray.s*r-G*r*r/(2*v*v)
    if(z<=road(source.x+ray.x*r,source.y+ray.y*r)){ray.hit=true;break}
   }
   if(!ray.hit)burstPoints.setXYZ(count++,source.x+ray.x*d,source.y+ray.y*d,
    source.z+ray.s*d-G*d*d/(2*v*v))
  }
  front=d;burstGeometry.setDrawRange(0,count);burstPoints.needsUpdate=true
 }
 let grain=0,particleShare=1,emission=0
 const throwDust=(x,y,z,vx,vy,vz)=>{
  emission+=particleShare
  if(emission<1)return
  emission--
  const i=grain*3;grain=(grain+1)%DUST;pt[i]=x;pt[i+1]=y;pt[i+2]=z;vel[i]=vx;vel[i+1]=vy;vel[i+2]=vz
 }
 // Allocate one reusable draw call per simultaneous stream, on demand.
 const grainShape=new T.IcosahedronGeometry(.0024),grainMatrix=new T.Matrix4(),streams=[]
 function makeStream(){
  const grains=add(scene,new T.InstancedMesh(grainShape,soil,144*fragments(1)))
  grains.frustumCulled=false;grains.receiveShadow=true
  grains.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const color=new T.Color()
  for(let i=0;i<grains.count;i+=2){
   color.setScalar(1+.37*Math.sin(24.1*i))
   grains.setColorAt(i,color);grains.setColorAt(i+1,color)
  }
  return grains
 }
 function discharge(w){
  const k=intakeScale(w.raw)
  crown.visible=k>0&&!w.tip
  if(crown.visible)crown.scale.set(k*.39/.268,k*.21/.268,k*.1/.216)
  let n=0
  for(const r of w.rovers)if(r.tipping?.air.length){
   const grains=streams[n++]??=makeStream()
   grains.visible=true;grains.castShadow=particleShare>=.5;grains.count=0
   const emit=(x,y,z,size)=>{
    grainMatrix.makeScale(size,size,size)
    grainMatrix.setPosition(x,y,z)
    grains.setMatrixAt(grains.count++,grainMatrix)
   }
   for(const p of r.tipping.air)shower(p,w.t-p.start,fragments(particleShare),emit)
   grains.instanceMatrix.clearUpdateRanges()
   grains.instanceMatrix.addUpdateRange(0,16*grains.count)
   grains.instanceMatrix.needsUpdate=true
  }
  for(;n<streams.length;n++)streams[n].visible=false
 }
 let soilReady=false,titleQueued=false
 const flightEye=V()
 let flight,expedition,launchLinks,tileLinks,primedFrame,primedGraphics
 // The soil worker can finish just after the first landing image. Link
 // the two fine relief variants against the title's actual surface lights
 // without waiting for those images or blocking the next moving frame.
 function primeTerrain(){
  const materials=[terrain.material,stoneMaterial]
  if(tileLinks||materials[0].defines.PHOTO_TILES||!renderer.extensions.has('KHR_parallel_shader_compile'))return
  for(const m of materials)photoFlag(m,'PHOTO_TILES',true)
  try{
   detector.prime(scene,cam,materials.map(m=>new T.Mesh(terrain.geometry,m)))
   tileLinks=materials.map(m=>renderer.properties.get(m).currentProgram)
  }finally{
   for(const m of materials)photoFlag(m,'PHOTO_TILES',false)
  }
 }
 // On a parallel driver, submit the flight shaders while the player
 // reads the title screen. The regular draw path can take over as soon
 // as it needs them. No clock, world, exposure or audio is advanced.
 function primeFlight(graphics,f){
  const film=!headed()&&cinematicHardware(graphics)
  if(launchLinks){
   if(launchLinks.some(p=>p.program&&!p.isReady()))return false
   if(film)for(const p of launchLinks)if(p.program)p.getUniforms()
   launchLinks=null
  }
  // A title preview can already have created the launcher on another
  // preset. Wait for the actual first frame to get the flight reflection
  // map and light rig, even if title preparation was interrupted.
  if(film){
   if(!f||f===primedFrame&&graphics===primedGraphics)return
   if(detail(graphics.density,graphics.texture,graphics))rebuildHardware()
  }else if(flight||!fleet[0]||!renderer.extensions.has('KHR_parallel_shader_compile'))return
  flight??=flightView(scene.environment,stars.sky)
  flight.finish(graphics)
  const parts=fleet[0]?[base,fleet[0].o]:[base]
  const shadows=renderer.shadowMap.enabled
  function submit(){
   const first=renderer.info.programs.length
   detector.prime(flight.scene,flight.camera)
   // The fairing cut is the first close view of the unprojected shell.
   // Compile its material without changing the visible LOD or pose.
   if(film&&graphics.density>=2)detector.prime(flight.scene,flight.camera,
    [new T.Mesh(base.parts.hull.geometry,hardware.landerMetal())])
   launchLinks=renderer.info.programs.slice(first)
  }
  flight.payload.add(...parts)
  try{
   if(film){
    renderer.shadowMap.enabled=graphics.shadow!==0
    detector.configure(flight.scene,graphics)
    surround.withMap(flight.scene,graphics,{f},submit)
    primedFrame=f;primedGraphics=graphics
   }else submit()
  }finally{
   renderer.shadowMap.enabled=shadows
   scene.add(...parts)
  }
  return !launchLinks.length
 }
 function expose(world,camera,light,rotation,dt,u,viewport,settings=lighting){
  if(prepare){
   if(!lighting)detector.configure(world,u.graphics)
   return prepare(world,camera,detector.hdr)
  }
  const peak=stars.draw(renderer,camera,rotation,u.graphics,viewport)
  const result=detector.draw(world,camera,light,peak,dt,u,__QA__&&u.manual&&!u.benchmark,viewport,settings,warm)
  if(__QA__&&!warm)u.exposure=result
 }
 let prev='',W=0,Ht=0,Q,resolution,cameraPos=null,aim=null,lastT=-1,lastIntro=0
 const ray=new T.Raycaster()
 let surfaceSites=[],pads=[]
 const project=vec=>{let v=vec.clone().project(cam);return [(v.x+1)*W/2,(1-v.y)*Ht/2,v.z<1&&v.z>-1]}
 const post=(x,y,z)=>project(base.localToWorld(V(x,y,z)))
 function viewport(u){
  if(W===innerWidth&&Ht===innerHeight&&Q===u.lite&&resolution===u.renderScale)return
  W=innerWidth;Ht=innerHeight;Q=u.lite;resolution=u.renderScale
  const ratio=Math.min(resolution/100,renderer.capabilities.maxTextureSize/Math.max(W,Ht))
  if(!renderer.xr.isPresenting&&!prepare&&!warm){renderer.setPixelRatio(ratio);renderer.setSize(W,Ht,false)}
  cam.aspect=W/Ht;renderer.shadowMap.enabled=!Q
  metal.needsUpdate=soil.needsUpdate=terrain.material.needsUpdate=true
 }
 // One picture of world w with view state u, dt seconds after the last. Ryugu,
 // the indoor walk and the remote screen return early with their own scenes.
 // Then in order: ship and equipment, frame and yards, builders, rovers, supply
 // and dust, the camera, and last the light and the passes.
 function draw(w,u,dt){
  lighting=undefined
  if(__QA__){renderer.info.autoReset=false;renderer.info.reset()}
  if(u.ryugu?.mission&&u.observe?.startsWith('ryugu')&&!renderer.xr.isPresenting){
   if(remoteActive){remoteActive=false;W=0;canvas.style.objectFit=''}
   viewport(u)
   cameraPos=null;u.offline=false
   expedition??=ryuguView(renderer,stars.sky,scene.environment,expose,articulate,surround)
   expedition.draw(u,dt)
   const hidden=()=>[0,0,false]
   return {project:hidden,post:hidden,ground:hidden,r:hidden()}
  }
  expedition?.hide()
  if(u.observe==='walk'&&u.walk){
   if(prepare)return
   remoteActive=true
   tour??=townTour(renderer)
   tour(u.remote?u.remote.report:w,u,dt)
   const hidden=()=>[0,0,false]
   return {project:hidden,post:hidden,ground:hidden,r:hidden()}
  }
  if(u.remote||renderer.xr.isPresenting&&!u.helmet){
   remoteActive=true
   const r=u.remote
   const chart=remote.render(r?.external&&r.report?
    {...r,inspectFocus:chartFocus(r.report,u)??r.inspectFocus,grade:u.grade,linePreview:u.linePreview,buildPreview:u.clean?null:u.buildPreview}:r||{},dt,u.graphics,prepare)
   const hidden=()=>[0,0,false]
   return chart||{project:hidden,post:hidden,ground:hidden,r:hidden()}
  }
  if(remoteActive){
   remoteActive=false;W=0;cameraPos=null;canvas.style.objectFit=''
  }
  let t=u.intro,land=t>=9,j=w.jobs[0],clock=w.t,aspect=innerWidth/innerHeight
  const f=u.flight,space=f?.axis!=null&&!f.local,approaching=f?.local
  const {density=2,reach=14,texture=2}=u.graphics||{}
  particleShare=(u.graphics?.particles??100)/100
  dust.visible=particleShare>0
  const graphics=headed()?null:u.graphics
  const film=cinematicHardware(graphics)
  weather=graphics?.level==='photoreal'&&!!graphics.weathering
  soilSettings(graphics)
  siteDetail(!!graphics?.cinematic,!headed())
  if(detail(density,texture,graphics))rebuildHardware()
  nearDetail.value.set([0,.55,1,1.45][density],reach,[2,1,0,0][texture])
  enable.value.set(u.graphics?.ao===false||__QA__&&u.ao===false?0:1,__QA__&&u.dust===false?0:1,smooth((t-4.01)/1.46))
  const road=(x,y)=>deckGround(x,y,w)
  pads=[w.port,...w.aprons||[]]
  const task=land&&w.maintenance?.active
  if(task?.actor){
   const type=task.actor.startsWith('builder')?'builder':'rover'
   for(const node of [cartridge,brush,towLine,jumper])tag(node,type,Number(task.actor.slice(type.length)))
  }
  if(j)for(const node of [carrier,opening,driver])tag(node,'builder',j.who)
  antenna.visible=land&&!!w.equipment.mast
  brush.visible=cartridge.visible=towLine.visible=jumper.visible=false
  function servicePose(node,rest,carriage){
   const {x,y,z}=task.point,p=task.progress
   const cleaning=task.action==='clean'
   const to=V(x+(cleaning?.085*Math.sin(10*pi*p):0),y,z+(cleaning?.175:.158))
   const f=smooth(Math.min(p,1-p)*5)
   const tip=node.worldToLocal(to)
   const at=V(...rest).lerp(tip,f)
   const mobile=!carriage,pivot=mobile?V(.29,-.13,.635):V(...carriage).add(V(0,0,.37))
   at.sub(pivot).clampLength(0,mobile?.8:2.4).add(pivot)
   const tool=cleaning?brush:cartridge
   tool.visible=task.action!=='inspect'&&task.action!=='jump'
   tool.position.copy(node.localToWorld(at.clone()))
   return at.toArray()
  }
  const patch=u.grade||w.rovers[0]?.grade
  gradeOutline.visible=!!patch&&land&&!u.clean
  if(gradeOutline.visible){
   const {x,y,width,height}=patch
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
   for(let i=0;i<4;i++)for(let j=0;j<64;j++){
    const [a,b]=mix(corners[i],corners[(i+1)%4],j/64),X=x+a*width/2,Y=y+b*height/2
    edgePoints.setXYZ(i*64+j,X,Y,road(X,Y)+.018)
   }
   edgePoints.needsUpdate=true
  }
  viewport(u)
  // Fixed units throughout the HDR scene. The meter never controls a source.
  const s=w.sun,up=clamp(s.z),direction=V(s.x,s.y,s.z)
  sun.target.position.set(-1,-2-(approaching?f.downrange:0),approaching?f.altitude-terminal(0).altitude:0)
  sun.position.copy(direction).multiplyScalar(60).add(sun.target.position)
  const busState=rates(w),lights=busState.lights
  const basePower=land?lights.base:0
  const bus=output('base',flood.angle)*basePower
  flood.intensity=bus*(w.equipment.rails?.8:1)
  mast.intensity=output('base')*basePower*.2
  uGlow.value=0
  for(const [h,gain] of halos)h.material.opacity=gain*SENSOR*.01
  intakeGlow.material.opacity=basePower*SENSOR*.001
  floodGlow.material.opacity=mastGlow.material.opacity=basePower*SENSOR*.012
  earth.material.uniforms.uSun.value.copy(direction)
  earth.material.uniforms.uGain.value=SENSOR*.3
  earth.material.uniforms.uLite.value=Q
  earth.userData.cinematicEarth(film)
  earth.rotation.y=w.t/86164*2*pi
  // Horizontal terminal descent. The four belly bells stay parallel to Z.
  // Each ramp moves a rigid assembly, including when scrubbing the film in QA.
  const ramp=(a,b)=>smooth((t-a)/(b-a)),height=space?0:f?.altitude??terminal(t).altitude
  const align=ramp(7.14,7.65)
  base.position.set(0,0,height-(w.sink||0));base.rotation.set(w.roll,w.pitch,0)
  if(w.tip){
   const {x,y,z}=w.tip,pivot=V(x,y,z),q=tipRotation(w.tip)
   base.position.sub(pivot).applyQuaternion(q).add(pivot)
   base.quaternion.premultiply(q)
  }
  bellyJets(space?f.engine==='belly':t<3.85,0,f?.time??t,f?.altitude??height,film)
  // Clear the moving arm and cargo before the transfer. The rails stay open
  // along the whole centre line, including above the tallest printed frame.
  const ready=q=>q?smooth((q.p-.61)/.17):0
  let retract=ready(j)
  if(j?.phase==='back')retract=Math.max(smooth(j.s/.8),ready(w.jobs[1]))
  // Slats follow the curved guide and park under the roof.
  const step0=clamp(clock-(draw.last??clock),0,1);draw.last=clock
  const want=w.rovers.some(r=>Math.hypot(r.x-BAY.x,r.y-BAY.y)<1.5&&(r.hold||0)<PLANT.hoist-.2)
  if(!w.rovers.length)door=0
  else if(!land)door=ramp(6.38,7.49)
  else if(lastT<0)door=want||!clock?1:0
  else if(!w.tip)door=clamp(door+(want?1:-1)*step0/1.5)
  base.deploy(t,door,retract)
  const e=w.equipment
  base.equip(e)
  mast.visible=mastGlow.visible=!!e.rails
  const wear=(id,part)=>scuff(w.health?.[id]?.parts[part])
  useFinish(bed.geometry,0,wear('furnace','lining'))
  useFinish(base.parts.furnace.geometry,0,wear('furnace','lining'))
  useFinish(hopper.geometry,wear('sieve','mesh'))
  if(weather){
   if(w.health?.furnace)weatherVertices(base.parts.furnace.geometry,'furnace',w.health.furnace)
   else if(bed.visible)attachedDeposit(base.parts.furnace.geometry,'ship',w)
   // The fixed guides are on the hull. The moving bridge and the
   // traverser extend beyond its receivers into the rail network.
   if(base.parts.guides.visible)attachedDeposit(base.parts.guides.geometry,'ship',w)
   // Sample each slide in its deployed pose, even during deployment.
   // The sieve supports sit below the hopper, inside the hull receivers.
   attachedDeposit(base.parts.slideStops.geometry,'garage',w)
   base.parts.slides.forEach((o,k)=>attachedDeposit(o.geometry,'garage',w,0,.092-.708*k,.351+.03*k))
   if(hopper.visible){
    base.parts.intakeRails.forEach((o,k)=>attachedDeposit(o.geometry,'ship',w,0,.04-.56*k,.398+.037*k))
    base.parts.intakeJacks.forEach((o,k)=>attachedDeposit(o.geometry,'ship',w,0,-1.066,.567+.193*k))
   }
   if(e.cable)attachedDeposit(reel.geometry,'garage',w,-1.83,-2.46,.8)
   if(antenna.visible)attachedDeposit(antenna.geometry,'garage',w,-.43,-2.7,1.75)
   for(const o of radiators)weatherVertices(o.geometry,'radiator',w.health?.radiator)
  }
  if(bed.visible)stain(bed.geometry,'ship',w,{intro:t})
  for(const {root,shoe} of legs){
   stain(root.geometry,'leg',w,{...root.position,intro:t})
   stain(shoe.geometry,'foot',w,{...root.position.clone().add(shoe.position),intro:t})
  }
  stain(garage.geometry,'garage',w)
  shutter.forEach((o,index)=>stain(o.geometry,'shutter',w,{index}))
  stain(hopper.geometry,'hopper',w)
  yardDecks(w)
  const all=everyCell(w),hand=land&&w.yards||land&&w.lineWork?.frame?inHand(w):null
  held.visible=heldTool.visible=false
  // A part on its way off is drawn in the gripper, not in its old place.
  const lifted=hand?.off&&hand.step<.4?hand.part:null
  const sig=all.map(c=>[c.id,c.x,c.y,c.z,part(frameOf(w,c))].join(':')).join(',')
  if(sig!==prev){
   prev=sig;lattice.clear();boxes.clear()
   for(const o of decks.values())o.lattice.clear()
   for(const [id,o] of frames)if(!cell(w,id)){
    o.removeFromParent();o.geometry.dispose();frames.delete(id)
   }
   for(const c of all){
    const f=frameMesh(w,c)
    loc(f,c.x,c.y,c.z)
    let o=add(seatOf(w,c).lattice||lattice,new T.Mesh(tileGeom,tileMat),c.x,c.y,c.z-c.h/2)
    o.scale.z=c.h;o.userData.id=c.id;boxes.set(c.id,o)
   }
  }
  for(const c of all){
   const f=frames.get(c.id)
   f.visible=lifted!==c||!!c.k
   stain(f.geometry,'frame',c)
  }
  syncParts(equipment,d=>seatOf(w,d),all,true)
  for(const [id,o] of equipment)o.visible=lifted?.id!==id
  syncParts(fallen,scene,w.debris,false)
  deployFilm(j)
  // Arrays face the Sun while any of the disc is up, then park flat.
  const n=!w.tip?V(s.x,s.y,s.z).normalize().applyQuaternion(base.quaternion.clone().invert()):V(0,0,1)
  const incident=mirrors(w,busState,j,n)
  relay.render(u.graphics)
  if(u.clean)rays.visible=false
  // Each yard tracks the Sun in its own axes.
  const sunward=new Map([[noseDeck,n]])
  for(const y of w.yards||[]){
   const o=decks.get(y.id)
   sunward.set(o,y.tip?V(0,0,1):V(s.x,s.y,s.z).normalize().applyQuaternion(o.quaternion.clone().invert()))
   for(const c of y.cells)equipment.get(c.id)?.tracker?.pose(1,sunward.get(o),c)
  }
  for(const o of equipment.values())if(o.wing)faceNormal(o.wing,sunward.get(o.parent)||n)
  shipEquipment(w,n,ramp)
  let sel=cell(w,u.sel)||w.cells[0]
  const seat=sel?seatOf(w,sel):noseDeck,rail=seat===noseDeck?base:seat
  if(highlight.parent!==rail)rail.add(highlight,ghost,preview)
  if(reading.parent!==seat)seat.add(reading)
  drawYardPlan(land&&!u.observe&&!u.clean?u.buildPreview:null)
  drawPlans(w,land&&!u.clean&&!u.observe)
  preview.visible=false
  highlight.visible=ghost.visible=land&&!u.clean&&!w.tip&&u.mode==='build'&&!!sel
  reading.visible=highlight.visible&&sel.k==='block'&&Number.isFinite(sel.kelvin)
  if(reading.visible){
   loc(reading,sel.x+(sel.slide?.x||0),sel.y+(sel.slide?.y||0),sel.z+.38)
   reading.update(sel.kelvin,u.dist)
  }
  if(highlight.visible){
   loc(highlight,sel.x,sel.y,sel.z-sel.h/2);highlight.scale.set(1.04,1.04,sel.h+.045)
   const q=u.preview,d=q?.dest
   if(!d||!u.detached&&(j&&u.sel===j.id&&q.dir===j.dir&&q.k===j.k||q.k&&q.k===sel.k))ghost.visible=false
   else{
    const volume=envelope(d),normal=q.k==='mirror'||q.k==='reflector'?V(...mirrorBeam(w,d).normal):sunward.get(seat)||n
    ghost.quaternion.identity()
    loc(ghost,volume.x,volume.y,volume.z)
    ghost.scale.set(volume.width,volume.depth,volume.h)
    if(q.k==='mirror'||foldout(q.k))faceNormal(ghost,normal)
    ghost.material.color.set(breaks(q)?0xff3523:q.rail==='gap'||q.rail==='side'?0xffa321:q.err||q.issue?0xff3523:0x38ff89);outline.material.color.copy(ghost.material.color)
    preview.visible=true
    ghost.material.opacity=.19
    outline.material.opacity=.94
    previewPart(d,normal)
    ghost.material.color.multiplyScalar(SENSOR/6)
    outline.material.color.multiplyScalar(SENSOR/6)
   }
  }
  const BED=1.376
  // A second print may finish before the first carriage returns. Leave
  // it on the bed until its own pickup and keep the transfer lane clear.
  const stage=drawStock(w,j,land)
  const print=bedJob(w.jobs)||stage
  const layerFraction=print?print.p*(j?.phase==='grip'?smooth((j.q-2.5)/1.5):1):0
  spark.visible=!w.tip&&layerFraction>0&&layerFraction<1&&print.cost>0
  material.visible=layerFraction>0
  work.color.setHex(incident?0xffbe65:0x7ceeff)
  work.position.set(...(incident?RECEIVER:[-2.31,-.1,2.05]))
  work.intensity=SENSOR*((spark.visible?(3+Math.sin(clock*30))*.0016:0)+incident/6)
  if(print){
   setup(material,print,true)
   const top=print.k==='solar'?1.94:print.k==='block'?.3:print.k==='mirror'?.25:print.k?.78:print.h+(print.shape?.028:.018)
   const z=BED+top*layerFraction
   loc(material,-2.7,0,BED+(print.k?0:print.h))
   layer.setFromNormalAndCoplanarPoint(V(0,0,-1).applyQuaternion(base.quaternion),base.localToWorld(V(0,0,z)))
   loc(spark,-2.7+.42*Math.sin(24*clock),.4*Math.sin(7.3*clock),z+.02)
  }
  carrier.visible=!!j&&j.p>=1&&j.phase!=='fetch'&&j.phase!=='park'&&(j.salvage!=null?j.fixed:!j.fixed)
  if(carrier.tracker&&(!carrier.visible||j.k!==carrier.tracker.kind)){
   carrier.tracker.dispose();delete carrier.tracker
  }
  stopped.visible=driver.visible=false
  while(workers.length<e.builder)workers.push(worker(workers.length))
  // An arm on the deck works from this pose, so it is set before the arm.
  const stance=({o,wheels},r,x,y,a)=>{
   // Fit one plane to all six contact patches, including the depression left
   // by the scoop. Preserve the axle coordinates in rover space.
   const hx=Math.cos(a),hy=Math.sin(a)
   const from=r.ramp&&w.landers[r.ramp.index]
   // A giant ship sets the rover down on the ground in its box.
   const ship=from?.tier==='giant'?null:from
   const scale=ship&&SUPPLY[ship.tier].scale
   const deck=ship&&shipLevel(ship,scale,road)+.6*scale
   const toe=ship&&road(ship.x,ship.y+2.75*scale)
   let z=0,pitch=0,roll=0
   for(const wheel of wheels){
    const {x:u,y:v}=wheel.position,X=x+hx*u-hy*v,Y=y+hy*u+hx*v
    const h=ship&&Y<=ship.y+2.75*scale?deck+(toe-deck)*clamp(((Y-ship.y)/scale-.75)/2):
     hubGround(X,Y,road(X,Y))
    z+=h;pitch+=u*h;roll+=v*h
   }
   loc(o,x,y,z/6+garage.position.z+height-.02-r.sink)
   o.rotation.set(Math.atan(roll/(6*.457**2)),-Math.atan(pitch/(4*.418**2)),a,'ZYX')
  }
  const drive=w.driver,feeding=drive?.shot,lift=feeding?.who!=null&&packing(drive,feeding)
  loadPort.visible=!!(drive&&e.rails&&(drive.feeders==null||drive.feeder>=drive.feeders))
  parcel.visible=false
  workers.forEach((o,i)=>{
   o.visible=i<e.builder&&!w.lost.includes(i)
   if(!o.visible)return
   const ride=w.rovers.find(r=>r.lineBuilder===i)
   if(!ride&&o.parent!==base)base.add(o)
   if(o.original||w.metal.builders?.[i])fitBody(o,w.metal.builders?.[i],'builder',pack,bind,film&&density>=2)
   if(!e.rails&&!o.bracket)o.bracket=mesh(o,component('builderBracket'))
   if(o.bracket)o.bracket.visible=!e.rails
   o.parts.cross.position.z=CLEAR
   const side=i===0?-1:1,park=ramp(7.65,9)
   let v=[.24*(1-align)-1.23*park,side*HOME,1.19+.32*(1-align)]
   v[0]-=w.maintenance?.parks?.['builder'+i]||0
   if(i>=2){const {x,y,z}=builderHome(w,i);v=[x,y,z]}
   const job=w.jobs.find(k=>k.who===i)
   o.rotation.set(0,0,0)
   const rest=()=>[v[0]-.014,v[1],v[2]+.59]
   let p=rest()
   if(ride){
    v=[-.22,0,.82+parkRack(ride,w.lineWork)]
    const job=w.lineWork,truck=hand&&fleet[w.rovers.indexOf(ride)]
    if(truck){
     stance(truck,ride,ride.x,ride.y,ride.a)
     p=crewArm(hand,truck.o,v,rest())
    }else if(job?.park&&job.phase==='assemble'){
     const unit=w.park?.units.find(t=>t.id===job.id)
     if(unit&&parkClimb(unit)!=null){
      // Local travel is up the rail. Reach the splice shoe after the
      // hoist clears the previous bay, then withdraw to climb past it.
      const p0=unit.progress
      const press=smooth((p0-.53)/.23)*(1-smooth((p0-.91)/.09))
      p=mix(rest(),[v[0]+.562,.414,v[2]+.044],press)
     }else p=rest()
    }else if(job?.town&&!ride.goal&&['unload','assemble'].includes(job.phase)){
     const bay=job.bays[0],a=Math.atan2(bay.y-ride.y,bay.x-ride.x)-ride.a
     const hand=job.phase==='unload'?.38:.43+1.48*job.q
     p=mix(rest(),[1.13*Math.cos(a),1.13*Math.sin(a),hand],Math.sin(pi*job.q))
    }else p=mix(rest(),[-1.21,-.28,.25],!ride.goal&&job?.phase==='seat'?Math.sin(pi*job.q):0)
   }
   if(!job&&w.pilot?.kind==='builder'&&w.pilot.who===i){
    const d=w.pilot.arm||0,a=w.pilot.wrist||0
    p[0]+=d*Math.cos(a);p[1]+=d*Math.sin(a)
   }
   const [offset,grip]=job?H.grasp(job):[0,0],pick=[-2.7+offset,0,BED+grip]
   if(job===j&&j&&j.p>=1){
    const d=j.dest,path=track(w,j),at=[0]
    for(let k=1;k<path.length;k++)at.push(at[k-1]+Math.hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1],path[k][2]-path[k-1][2]))
    let k=1;while(k<path.length-1&&at[k]<j.s)k++
    const f=clamp((j.s-at[k-1])/(at[k]-at[k-1]||1))
    v=mix(path[k-1],path[k],f)
    let gripped=0
    if(k>=3&&Math.hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1])>.01){
     // Until the leading axle reaches the seam both axles are on one level.
     const edge=(at[k]+at[k-1])/2,crossing=clamp(.5+(j.s-edge)/(2*RAIL.half))
     v[2]=path[k-1][2]+crossing*(path[k][2]-path[k-1][2])
    }else if(Math.abs(path[k][2]-path[k-1][2])>.02){
     const climb=smooth(f*4)*smooth((1-f)*4)
     v[0]+=.61*climb
     o.rotation.y=pi/2*climb
     gripped=climb
    }
    // The body keeps its heading. The jacks trade one wheel set for the
    // other. On a climbing face the clamps hold it with that set raised.
    const {drop,lift}=crossDrive(j.a)
    o.parts.cross.position.z=drop+gripped*(CLEAR-drop)
    v[2]+=lift*(1-gripped)
    // Carry inboard of the shoulder, never directly over it. Keep .6 m
    // lateral clearance when slewing a frame from one side to the other.
    const high=[v[0]+.62+offset,v[1]-.58*side,v[2]+grip+(j.k?.65:.621)]
    const liftOffset=j.k||j.carriage!=null?0:j.h
    const deploying=unroll(j)
    const progress=fitProgress(j),work=(j.fit?.units||j.undo||0)+deploying
    const to=[d.x+offset,d.y+(j.k==='film'&&deploying?filmOffset(d):0),d.z+grip-liftOffset]
    if(j.fit)to[2]+=(j.dir===5?-1:1)*JOINT.stroke*(1-progress.insert)
    let payloadPoint,travel=0
    if(j.phase==='grip'){
     const lift=Math.min(high[2],3.257)
     p=via([pick,[pick[0],0,lift],[-1.86+offset,0,high[2]],high],j.q/PLANT.grip)
    }else if(j.phase==='out')p=j.salvage!=null?rest():high
    else if(j.phase==='lock'){
     const over=[to[0],to[1],high[2]],reach=[high]
     if((to[1]-v[1])*side>.3)reach.push([v[0]+.72,v[1],high[2]])
     if(j.access!=null){
      const [dx,dy]=dirs[j.access]
      const bay=[d.x+1.06*dx,d.y+1.06*dy,d.z+.069-JOINT.stroke]
      const clear=[bay[0],bay[1],high[2]]
      const elapsed=j.q-PLANT.place-work
      if(j.reclaim&&!j.fixed){
       p=via([rest(),clear,bay,[bay[0],bay[1],to[2]]],j.q/PLANT.place)
       travel=1.06*smooth((j.q/PLANT.place-.8)*5)
      }else if(!j.reclaim&&j.fixed){
       travel=1.06*(1-smooth(elapsed/.35))
       p=via([[bay[0],bay[1],to[2]],clear,rest()],(elapsed-.35)/(PLANT.release-PLANT.place-.35))
      }else{
       // The carriage is above the anchor. Keep the wrist outside the
       // stack and feed the load in horizontally before lifting it home.
       payloadPoint=j.reclaim?via([to,[to[0],to[1],bay[2]],bay,clear,high],elapsed/(PLANT.release-PLANT.place)):
        via([...reach,clear,bay,to],j.q/PLANT.place)
       if(payloadPoint[2]<=to[2]+1e-6)
        travel=clamp((bay[0]-payloadPoint[0])*dx+(bay[1]-payloadPoint[1])*dy,0,1.06)
       p=[payloadPoint[0]+travel*dx,payloadPoint[1]+travel*dy,payloadPoint[2]]
      }
     }else if(j.salvage!=null){
      p=j.fixed?via([to,over,high],(j.q-PLANT.place-work)/(PLANT.release-PLANT.place)):via([rest(),over,to],j.q/PLANT.place)
     }else if(j.q<=PLANT.place)p=via([...reach,over,to],j.q/PLANT.place)
     else if(work&&!j.fixed)p=to
     else{
      const leave=smooth((j.q-PLANT.place-work)/(PLANT.release-PLANT.place)),dx=to[0]-v[0],dy=to[1]-v[1]
      const a=Math.atan2(dy,dx),az=a+((a<0?-pi:pi)-a)*smooth((leave-.25)/.75)
      const radius=.014+(Math.hypot(dx,dy)-.014)*(1-smooth((leave-.25)/.75))
      const clear=to[2]+.25*smooth(leave/.25)
      p=[v[0]+radius*Math.cos(az),v[1]+radius*Math.sin(az),clear+(rest()[2]-clear)*smooth((leave-.45)/.55)]
     }
    }else p=carrier.visible?high:rest()
    if(carrier.visible){
     setup(carrier,j)
     if(j.fit)actuate(carrier,j,progress)
     else if(j.reclaim&&j.shape)actuate(carrier,j,{drive:0,tighten:0})
     const point=payloadPoint||p
     loc(carrier,point[0]-offset,point[1],point[2]-grip+liftOffset)
     if(foldout(j.k)){
      const rig=carrier.tracker??=tracker(carrier,j.k)
      const f=j.phase==='lock'&&!j.salvage?clamp((j.q-PLANT.place)/deploying):0
      rig.pose(f,rig.mirror?V(...mirrorBeam(w,d).normal):n,j)
     }
    }
    if(j.fit||j.reclaim&&j.shape){
     const leave=j.fixed?smooth((j.q-PLANT.place-work)/.23):0
     if(j.reclaim){
      const undo=j.fixed?1:j.phase==='lock'?clamp((j.q-PLANT.place)/(j.undo||1)):0
      progress.tighten=clamp(1-2*undo)
      progress.drive=clamp((1-undo)*(j.tie?2:1))
      const source=frames.get(j.salvage)
      if(source)actuate(source,j,progress)
      toolAt(j,p,progress.drive,progress.tighten,j.phase==='out'?1:j.fixed?0:1-smooth(j.q/PLANT.place),travel)
     }else if(j.phase!=='back'||!j.fixed)toolAt(j,p,progress.drive,progress.tighten,leave,travel)
    }
    if(j.stuck){
     stopped.visible=!u.clean;stopped.rotation.copy(o.rotation)
     loc(stopped,v[0],v[1],v[2]+.15)
    }
   }else if(i<2&&job&&(job===j||j.phase==='back')){
    const approach=Math.min((job.p-.76)/.24,job===j?1:1-j.s/.95)
    p=via([rest(),[v[0]-.4,v[1]-.15*side,pick[2]+.185],[pick[0],0,pick[2]+.185],pick],approach)
    // Finished anchors travel in the tool from the hold to the furnace.
    // They are never revealed by the ceramic sintering plane.
    if(job.fit)toolAt(job,p,0,0,1-smooth((approach-.94)/.06),0,true)
   }
   if(lift&&feeding.who===i&&!lift.idle){
    // Take the packed shell off the furnace bed and lower it into the hatch.
    const [x,y,z]=HATCH,grip=.215,from=[-2.7,0,BED+grip],over=1.92,to=[x,y,z+.02+grip]
    const up=[from[0],from[1],over],down=[to[0],to[1],over],size=cargoScale(lift.kg)
    const a=lift.t/.3,b=(lift.t-.3)/.45,c=(lift.t-.75)/.25
    p=a<1?via([rest(),up,from],a):b<1?via([from,up,down,to],b):via([to,down,rest()],c)
    parcel.visible=c<=.12
    const at=a<1?from:b<1?p:[to[0],to[1],to[2]-4*Math.max(0,c)]
    parcel.position.set(at[0],at[1],at[2]-grip)
    parcel.scale.x=size
   }
   if(task?.actor==='builder'+i&&task.point&&['work','pickup'].includes(task.phase))p=servicePose(base,rest(),v)
   loc(o,...v)
   const {arm}=o.parts
   for(const mesh of o.meshes){
    settledDust(mesh.geometry,w.health?.['builder'+i]?.coating)
    if(weather)weatherVertices(mesh.geometry,'builder')
   }
   useFinish(o.parts.body.geometry,wear('builder'+i,'wheels'))
   useFinish(arm.geometry,wear('builder'+i,'joints'))
   // The spreader remains deck-aligned while the carriage climbs.
   const local=V(...p).sub(o.position).applyQuaternion(o.quaternion.clone().invert())
   const key=[...local.toArray(),o.rotation.y,o.rotation.z].join()
   if(arm.userData.pose!==key){
    arm.userData.pose=key
    arm.quaternion.copy(o.quaternion).invert()
    articulate(arm,()=>boomAt(V(0,0,.37).applyEuler(o.rotation).toArray(),V(...p).sub(o.position).toArray(),i))
   }
  })
  // Mission time that passed since the last frame drives everything that flies or leaves a mark.
  const step=land?clamp(lastT<0?0:w.t-lastT,0,.6):clamp(t-lastIntro,0,.1)
  lastT=land?w.t:-1;lastIntro=t
  while(fleet.length<w.rovers.length)addRover()
  fleet.forEach((f,i)=>{
   const {o,wheels,crate,beam}=f
   // Only the lead collector rides the exposed bay. Additional units
   // leave the hold as part of the cut to the deployed surface world.
   const r=w.rovers[i];o.visible=!!r&&(land||i===0)
   f.lead.visible=false
   if(!o.visible)return
   if(o.original||r.machine)fitBody(o,r.machine,'rover',pack,bind,film&&density>=2)
   if(f.earth||r.metal?.wheel||r.machine)fitWheels(f,r.metal?.wheel||r.machine,pack,bind,film&&density>=2)
   const rollOut=ramp(7.5,9)
   let {x,y,a}=r
   if(!land){y=BAY.y+garage.position.y+(y-BAY.y)*rollOut;a=-pi/2}
   const hx=Math.cos(a),hy=Math.sin(a),ship=r.ramp&&w.landers[r.ramp.index]
   stance(f,r,x,y,a)
   const {m,shell,wrist:tool,pv}=f.equip(r,s,!land)
   if(weather&&pv)weatherVertices(pv.geometry,'array')
   if(land&&docked(r)){
    const source=base.localToWorld(V(-2.7,-.415,.302))
    connectLead(f.lead,source,socketAt(o,source))
   }
   stain(shell.geometry,'rover',r)
   if(weather){
    const depth=bedDepth(m.cap)
    attachedDeposit(f.floor.geometry,'rover',r,-.53,0,.6)
    for(const o of [f.walls,f.gate])attachedDeposit(o.geometry,'rover',r,-.53,0,.6,depth)
    attachedDeposit(f.bearings.geometry,'rover',r)
   }
   for(const wheel of wheels){
    wheel.rotation.z=-r.wheel+(1-rollOut)*1.55/(m.D/2)
    if(__QA__)wheel.rotation.z+=qaSpin
    stain(wheel.geometry,'wheel',r)
    useFinish(wheel.geometry,wear('rover'+i,'wheels'))
   }
   useFinish(tool.geometry,wear('rover'+i,'blade'))
   stain(tool.geometry,'scoop',r)
   f.intake.visible=f.bearings.visible=!!m.width
   f.lampBody.visible=m.lamps
   const bed=trayPose(r.tipping?.progress||0)
   loc(f.tray,bed.x,0,bed.z)
   f.tray.rotation.y=bed.angle
   for(const jack of f.jacks){
    const end=V(.22,jack.position.y,-.012).applyQuaternion(f.tray.quaternion).add(f.tray.position)
    const axis=end.sub(jack.position)
    jack.scale.z=axis.length()
    jack.quaternion.setFromUnitVectors(V(0,0,1),axis.normalize())
   }
   const kit=r.service==='steel'||w.port.localLine&&(r.service==='connect'||r.service==='disconnect')
   const tower=r.service==='tower'&&w.winter?.towers.at(-1)
   if(crate.userData.transferring){
    loc(crate,-.25,0,.7);crate.quaternion.identity();delete crate.userData.transferring
   }
   const laying=r.lineBuilder!=null
   if(laying){
    const builder=workers[r.lineBuilder]
    if(builder.parent!==o)o.add(builder)
    if(!f.bridge)f.bridge=make(o,()=>{
     for(const d of [-1,1]){
      B(-.22,.41*d,.797,.708,.072,.046,'586574')
      for(const k of [-1,1])B(-.22+.208*k,.35*d,.676,.041,.18,.222,'989491')
     }
    })
   }
   if(f.bridge){
    f.bridge.visible=laying
    f.bridge.position.z=parkRack(r,w.lineWork)
   }
   const payload=laying&&r.load-(w.lineWork?.builderKg??w.lines.find(l=>l.id===w.lineWork?.id)?.builderKg??60)
   const podWrist=podHandling(w,f,r,road,film)
   crate.visible=!!(r.tools||r.freight&&r.freight.pod==null||r.installing||payload>.01&&!(laying&&hand)||(tower||kit||r.service==='lay'||r.service==='freightLay'||r.service==='reactor'&&!w.fission?.work?.soil)&&r.load)
   if(crate.visible){
    caseScale(crate,kit?1.6:r.tools&&r.load<10?2.5:1)
    if(laying)crate.scale.z=.36
   }
   const {head,work}=land?lights.rovers[i]:{head:0,work:0}
   beam.intensity=output('head',beam.angle)*head
   f.task.intensity=output('work',f.task.angle)*work
   for(const lens of f.lenses)lens.material.opacity=head*SENSOR*.02
   f.taskGlow.material.opacity=work*SENSOR*.02
   const pushing=r.grade?.phase==='push',bladeX=x+hx*.88+hy*.11,bladeY=y+hy*.88-hx*.11
   const stroke=r.dig&&r.stroke!=null
   const fixing=task?.actor==='rover'+i&&task.point&&['work','pickup','warm'].includes(task.phase)
   const serving=tower?!r.goal&&tower.progress>0:r.service==='maintenance'?fixing:r.service==='reactor'?!r.goal&&w.fission?.work?.progress>0:r.service&&w.port.work?.phase==='arm'
   const engaged=r.lift&&!pushing&&!r.service&&!r.dig&&!r.remote
   // The wrist has to put the teeth at the depth actually swept, not
   // ride the untouched surface or stretch across an unreachable gap.
   const wrist=engaged&&(r.cutDepth?r.cutWrist:clamp(o.worldToLocal(V(bladeX,bladeY,road(bladeX,bladeY))).z+.125,.01,.55))
   const scoop=engaged?mix([.67,-.11,.55],[.76,-.11,wrist],r.lift):[.67,-.11,.55]
   const mass=f.feed.update(r,scoop)
   loadBed(f,r,m,mass,crate.visible||laying||r.loading||r.freight?.pod!=null)
   const inlet=V(scoop[0],scoop[1]-m.width/2+.051,scoop[2]).sub(f.intake.position)
   f.intake.scale.z=inlet.length()
   f.intake.quaternion.setFromUnitVectors(V(0,0,1),inlet.normalize())
   if(podWrist){
    poseScoop(tool,podWrist)
    tool.userData.active=true
   }else if(r.remote){
    poseScoop(tool,roverWrist(r.arm),r.wrist)
    tool.userData.active=true
   }else if(engaged){
    poseScoop(tool,scoop)
    tool.userData.active=true
   }else if(pushing||r.installing||serving||stroke||r.unloading&&!r.tipping||(r.grip>0&&r.load>0)||tool.userData.active||!tool.userData.pose){
    const k=r.unloading&&!r.tipping?Math.sin(pi*r.unloading/(PLANT.place*armTime(w))):r.load?Math.sin(r.grip*pi):0
    tool.userData.active=pushing||!!r.installing||serving||stroke||k>0
    const stow=[.67,-.11,.55]
    let b=r.dig?mix(stow,[.76,-.11,.115],k):via([stow,[.75,-.11,.89],[.33,-.11,1.19],[-.21,-.11,1.04]],k)
    if(stroke){
     const z=clamp(o.worldToLocal(V(bladeX,bladeY,road(bladeX,bladeY))).z+.125,.01,.55)
     b=via([stow,[.76,-.11,z],[.75,-.11,.89],[.33,-.11,1.19],[-.21,-.11,1.04],[.33,-.11,1.19],stow],r.grip)
    }else if(fixing){
     b=servicePose(o,stow)
    }else if(serving){
     const p=tower?tower.progress:r.service==='reactor'?w.fission.work.progress:w.port.work.progress
     b=via([stow,[.73,-.11,.83],[.74,-.1,.29]],Math.min(1,p*2,(1-p)*3))
    }else if(r.installing){
     // Engage the final case on the docked collector's rack. As with
     // loading, stop the arm when its circuit loses power.
     const p=clamp(r.fitTime/PLANT.place)
     b=via([stow,[.69,-.13,1.06],[.18,-.13,1.36],[.035,-.13,1.25]],Math.min(1,p*2,(1-p)*3))
    }else if(pushing){
     // The cutting edge sits 12.5 cm below and 12 cm ahead of the wrist.
     const z=r.grade.edge??Math.max(r.grade.z,road(bladeX,bladeY)-r.grade.cut)
     b=[.76,-.11,Math.min(.55,o.worldToLocal(V(bladeX,bladeY,z)).z+.125)]
    }
    poseScoop(tool,b)
   }
   if(!land||ship)return
   // Slipping wheels throw soil backwards at up to rim speed.
   const spin=Math.abs(r.slip*r.w)*(r.dustFactor??1)
   for(let n=Math.min(12,Math.floor(spin*900*step+rnd()));n>0;n--){
    const side=rnd()<.5?-1:1,back=-(.3+rnd()*.7)*Math.abs(r.w)*Math.sign(r.w||1),out=(rnd()-.5)*.5
    const axle=trailingAxle(r.v),X=x+hx*axle-hy*side*.457,Y=y+hy*axle+hx*side*.457
    if(onGarageFloor(X,Y))continue
    throwDust(X,Y,road(X,Y)+.04,hx*(back+r.v)-hy*out,hy*(back+r.v)+hx*out,(.25+rnd()*.75)*Math.abs(r.w))
   }
   if(r.dig&&(!stroke||r.grip>.08&&r.grip<.18)||r.cutDepth>0||pushing&&r.grade.cut>0&&r.v>0){
    for(let n=Math.floor(6*step*30+rnd());n>0;n--){
     const q=rnd()*pi*2,sp=.3+rnd()*.9,cross=(rnd()-.5)*m.width
     const X=bladeX-hy*cross,Y=bladeY+hx*cross
     throwDust(X,Y,road(X,Y)+.05,Math.cos(q)*sp*.5+hx*.3,Math.sin(q)*sp*.5+hy*.3,sp)
    }
   }
  })
  setRoverLights(fleet,land&&!headed()&&graphics?.level!=='vr')
  discharge(w)
  // Stakes follow the current surface. Excavated sites persist in w.terrain.
  drawFoundry(w,land,busState.metal?.use||0,fleet)
  drawMachines(w,land,road,busState.metal?.use||0,ramp(7.66,9))
  const surveyed=surfaceSites=w.rovers.length?w.sites:[]
  for(let [id,o] of stakes)if(!surveyed.some(a=>a.id===id)){o.removeFromParent();stakes.delete(id)}
  for(let a of surveyed){
   if(!stakes.has(a.id))stakes.set(a.id,tag(mesh(scene,stakeGeom),'site',a.id))
   // Ice coordinates are survey overlays. No physical stakes were delivered.
   stakes.get(a.id).visible=!a.ice
   loc(stakes.get(a.id),a.x+.95,a.y+.2,road(a.x+.95,a.y+.2)-.02)
  }
  // Touchdown changes the manifest's owner. It leaves the rig on site
  // even when acceleration skips the entire visible part of the descent.
  const sites=land?[...w.landers]:[]
  if(land&&w.order?.left<=7)sites.push(w.order)
  if(land&&w.port.extra?.left<=7)sites.push(w.port.extra)
  if(land&&w.t-w.order?.departure<7)sites.push({...w.order,left:w.t-w.order.departure,items:{}})
  if(land&&w.t-w.port.extra?.departure<7)sites.push({...w.port.extra,left:w.t-w.port.extra.departure,items:{}})
  const guest=w.port.guest
  const present=land&&guest&&guest.left<=7
  visitor.visible=!!present&&!guest.crew
  if(present)sites.push(guest)
  if(land&&w.driver)sites.push(...landerSites(w.driver,w.t))
  portHardware.draw(land?w:null,road)
  while(landers.length<sites.length)landers.push(supplyRig())
  landers.forEach((rig,i)=>{
   const {o,pods,jacks,plume,ramp}=rig,ship=sites[i]
   // The giant class is a design of its own, drawn below.
   o.visible=!!ship&&ship.tier!=='giant'
   if(!o.visible){
    // Three engines 1.2 m over the ground drive a flat sheet, far wider
    // than under a pod. On a fired pad almost nothing comes loose.
    const h=ship?supplyHeight(ship.left||0):0
    if(h>0&&h<24)for(let n=Math.floor(90*step*30*(1-h/24)*scour(w,ship)+rnd());n>0;n--){
     const q=rnd()*pi*2,sp=9+rnd()*26,d=4+rnd()*8,x=ship.x+Math.cos(q)*d,y=ship.y+Math.sin(q)*d
     throwDust(x,y,road(x,y)+.05,Math.cos(q)*sp,Math.sin(q)*sp,sp*(.01+rnd()*.05))
    }
    return
   }
   if(ship===guest||ship===w.port.extra)tag(o,'port')
   else if(ship.receiver)tag(o,'driver')
   else tag(o,'lander',Math.min(i,w.landers.length))
   const {x,y,tier}=ship,left=(ship===guest||ship.crew)&&ship.departure?w.t-ship.departure:ship.left||0
   const k=SUPPLY[tier].scale,z=shipLevel(ship,k,road),h=supplyHeight(left)
   loc(o,x,y,z+h);o.scale.setScalar(k)
   if(ship===guest)loc(visitor,x,y,z+h)
   const drop=.6+(z-road(x,y+2.75*k))/k
   ramp.rotation.x=pi/2-(pi/2+Math.atan2(drop,2))*smooth(1-left/2.5)
   ramp.scale.y=Math.hypot(2,drop)/2
   for(const jack of jacks){
    const p=jack.position
    jack.scale.z=(p.z+(z-road(x+k*p.x,y+k*p.y))/k)*(.2+.8*smooth(1-left/2.5))
   }
   // Each snapshot from the simulation worker describes the ship with a
   // new object. Refit the legs when the stand or the ground changes.
   const stand=[x,y,tier,groundRev(w.terrain,x,y,5*k)].join()
   for(const pod of pods){
    pod.deploy(left)
    if(rig.stand===stand)continue
    const X=x+pod.position.x*k,Y=y+pod.position.y*k,d=k*pod.scale.x
    for(const [index,leg] of pod.parts.legs.entries())
     articulate(leg,()=>H.shipletLeg(index,(a,b)=>(road(X+a*d,Y+b*d)-z)/d))
   }
   rig.stand=stand
   showManifest(rig,ship,k,w,i,road)
   plume.visible=h>0;plume.scale.y=Math.min(1.4,h/k+.15)
   if(h>0&&h<4)for(let n=Math.floor(40*step*30*(1-h/4)*scour(w,ship)+rnd());n>0;n--){
    const q=rnd()*pi*2,sp=2+rnd()*7,d=supplyRing(k)
    throwDust(x+Math.cos(q)*d,y+Math.sin(q)*d,road(x,y)+.05,Math.cos(q)*sp,Math.sin(q)*sp,sp*(.05+rnd()*.2))
   }
  })
  if(sites.some(s=>s.tier==='giant')||giantFleet.live){
   giantFleet(sites,w,road,cam.position,density)
   giantFleet.live=sites.some(s=>s.tier==='giant')
  }
  landingBurst(w,road)
  if(burst.visible)burstGeometry.setDrawRange(0,Math.floor(burstGeometry.drawRange.count*particleShare))
  umbilical(w,land,road)
  drawReactor(w,land,road)
  drawWinter(w,land,road,direction,fleet,ramp(7.66,9))
  if(task?.phase==='tow'){
   const pin=id=>fleet[Number(id.slice(5))].o.localToWorld(V(0,0,.38))
   const a=pin(task.actor),b=pin(task.target)
   towLine.visible=true;towLine.position.copy(a).lerp(b,.5)
   towLine.scale.z=a.distanceTo(b)
   towLine.lookAt(b)
  }else if(task?.phase==='jump'){
   const a=fleet[Number(task.actor.slice(5))].o,b=fleet[Number(task.target.slice(5))].o
   connectLead(jumper,socketAt(a,b.position),socketAt(b,a.position))
  }
  pulse.visible=w.pulse>.01&&!!j
  if(pulse.visible){loc(pulse,j.dest.x-.44,j.dest.y-.44,j.dest.z+.06);pulse.scale.setScalar(w.pulse*2)}
  const belts=w.cells.filter(a=>a.k==='belt')
  while(beltBoxes.length<belts.length)beltBoxes.push(mesh(base,cargo))
  beltBoxes.forEach((o,i)=>{
    let b=belts[i];o.visible=!!b&&w.progress>0&&!w.tip
   if(b)tag(o,'cell',b.id)
    if(b){o.scale.setScalar(.55);loc(o,b.x+(b.slide?.x||0)+(clock*.44%1-.5)*.718,b.y+(b.slide?.y||0),b.z+.29)}
  })
  // The actual closed assembly, including the first frame, builders and
  // collector, rides the adapter. Keep its local coordinates for deployment.
  const payload=(space||approaching)&&(w.rovers.length?[base,fleet[0].o]:[base])
  if(space){
   // A replay can jump from the grounded ship back to the launch stack.
   flight??=flightView(scene.environment,stars.sky)
   flight.pose(f,aspect,Q,graphics)
   // The camera orbits the payload, while the factory's own LOD tests
   // work in site coordinates. Resolve the eye before moving the parts.
   const eye=film?flight.payload.worldToLocal(flightEye.copy(flight.camera.position)):cam.position
   drawLander(eye,film?density:0,w,t,road,film,film?lensScale(flight.camera.fov):1)
   flight.payload.add(...payload)
   if(film&&!prepare)for(const _ of prepareSurfaces(flight.payload)){}
   const ray=V(...f.sunlight)
   surround.withMap(flight.scene,graphics,{f},()=>expose(flight.scene,flight.camera,ray,flightMatrix(ray,V(...f.lunarAxis)),dt,u))
   scene.add(...payload)
   return
  }
  if(approaching){
   const pivot=V(-3.5,0,height+1.61)
   const pitch=new T.Quaternion().setFromAxisAngle(V(0,1,0),f.axis-f.theta-pi/2)
   for(const part of payload){
    part.position.sub(pivot).applyQuaternion(pitch).add(pivot)
    part.position.y-=f.downrange
    part.quaternion.premultiply(pitch)
   }
  }
  // Engine plume: grains leave fast and low and travel far.
  if(t<3.85&&height<3)for(let n=Math.floor(360*step*ramp(1.5,3)+rnd());n>0;n--){
   const q=rnd()*pi*2,sp=3+rnd()*9,[x,y]=DESCENT_JETS[n%4]
   throwDust(x+Math.cos(q)*.24,y+Math.sin(q)*.24,.05,Math.cos(q)*sp,Math.sin(q)*sp,sp*(.04+rnd()*.12))
  }
  if(step>0){
   for(let i=0;i<DUST*3;i+=3){
    if(pt[i+2]<-50)continue
    pt[i]+=vel[i]*step;pt[i+1]+=vel[i+1]*step;pt[i+2]+=(vel[i+2]-.5*G*step)*step
    vel[i+2]-=G*step
    if(vel[i+2]<0&&pt[i+2]<road(pt[i],pt[i+1]))pt[i+2]=-99
   }
   dustG.attributes.position.needsUpdate=true
  }
  const latest=land&&w.impacts?.at(-1)
  const r=w.rovers[u.rover||0],m=u.mode,build=m==='build'
  let a=u.az,b=u.alt,dist=u.dist
  let goal=base.localToWorld(u.homeScene?V(-3.44,-1.42,2.48):V(-3.44,-3.12,1.48))
  if(u.follow&&r)goal=V(r.x,r.y,.5+road(r.x,r.y))
  if(m==='base'&&u.rack)goal=base.localToWorld(V(sockets.rack-.43,-1.5,1.32))
  const serviceSite=w.port.receiver==='own'||w.port.work?.kind==='reuse'?w.port.own:w.port
  const pad=m==='base'&&(u.port?serviceSite:w.landers[u.supply]||(u.supply===w.landers.length&&w.order))
  if(pad){
   const k=SUPPLY[pad.tier].scale
   goal=pad.tier==='giant'?V(pad.x,pad.y+2,road(pad.x,pad.y)+6):V(pad.x,pad.y+.75*k,road(pad.x,pad.y)+1.36*k)
  }
  if(m==='base'&&w.rovers[u.truck])goal=fleet[u.truck].o.localToWorld(V(0,0,.67))
  if(m==='base'&&u.service&&task){
   const p=task.point
   if(task.actor.startsWith('rover'))goal=fleet[Number(task.actor.slice(5))].o.localToWorld(V(.34,0,.66))
   else if(p)goal=V(p.x,p.y,p.z+.28)
  }
  const site=m==='base'&&u.impact
  if(site&&inField(site.x,site.y)){
   const {x,y}=site
   const z=latest&&latest.x===x&&latest.y===y?latest.z:road(x,y)
   goal=V(x,y,z+Math.min(3,dist*.11)*Math.cos(b))
  }
  if(u.outpost)goal=V(u.outpost.x,u.outpost.y,road(u.outpost.x,u.outpost.y)+.75)
  if(land&&!u.observe){
   const p=u.inspectFocus
   if(p)goal=V(p.x,p.y,p.z??road(p.x,p.y)+.75)
   u.subject={x:goal.x,y:goal.y,z:goal.z}
   if(u.pan)goal.add(V(u.pan.x,u.pan.y,u.pan.z||0))
  }
  const wearer=suitView.step(land?w:null,u,prepare||warm?0:dt)
  let cabFrame
  if(__QA__&&u.focus)goal=V(...u.focus)
  if(land){
   if(u.helmet){
    u.helmet.visor=w.crew.eva.visor
    goal=suitView.position(w,u)
   }
   if(u.observe==='ice')goal=V(ICE_BASIN.x,ICE_BASIN.y,road(ICE_BASIN.x,ICE_BASIN.y)+.65)
   if(u.observe==='rim')goal=V(8,-7,road(8,-7)+1.4)
   if(u.observe==='rover'&&fleet[w.camera])goal=fleet[w.camera].o.localToWorld(V(.243,.35,1.125))
   if(u.observe==='mast'&&science)goal=science.localToWorld(V(0,0,.522))
   if(u.observe==='heavy'){
    const t=w.heavy?.find(t=>t.id===u.heavyCab?.id)
    if(t){
     const pose=chassisPose(t,road,support)
     cabFrame=pose.level||pose.frame
     goal=V(...cabOf(t)).applyMatrix4(cabFrame)
     a+=cabTurn(t)-Math.PI/2
    }
   }
   sun.position.sub(sun.target.position).add(goal)
   sun.target.position.copy(goal)
  }
  if(!land){
   const approach=ramp(0,4.1),settle=ramp(4.2,9)
   goal=V(-2.95-.49*settle,-1.42*settle,1.09+height+1.39*settle)
   a=-.52+.89*approach+.03*settle;b=-.12+.27*approach+.16*settle;dist=14.85+1.65*settle
   if(approaching){
    const blend=1-smooth(f.part)
    goal.y-=f.downrange;goal.x-=.55*blend;goal.z+=.52*blend
    a+=(approachCamera.az-a)*blend;b+=(approachCamera.alt-b)*blend
    dist+=(approachCamera.distance-dist)*blend
   }
  }
  let portrait=clamp((1.28-aspect)*1.35)
  dist*=1+portrait*1.04
  cam.fov=37+portrait*6
  let offsetX=0,offsetY=land?.026*Ht:0
  // Keep both ends of the horizontal ship in frame on a narrow screen.
  if(!land)dist=Math.max(dist,(7.56-1.36*ramp(5.45,9))/(aspect*Math.tan(cam.fov*pi/360)))
  // At the horizon stop lowering the orbit. Pitch about the eye from
  // there on, so even the zenith never requires a camera underground.
  const fixed=land&&u.observe
  const forward=V(-Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),-Math.sin(b))
  if(cabFrame)forward.transformDirection(cabFrame)
  const orbit=land?Math.max(0,b):b
  let eye=goal.clone().addScaledVector(V(Math.sin(a)*Math.cos(orbit),-Math.cos(a)*Math.cos(orbit),Math.sin(orbit)),dist)
  if(fixed){
   eye.copy(goal)
   if(u.observe==='rover'||u.observe==='mast')eye.addScaledVector(forward,.17)
   cam.fov=u.fov
   offsetX=offsetY=0
  }
  eye.z=Math.max(eye.z,road(eye.x,eye.y)+.5)
  const target=fixed||land&&b<0?eye.clone().addScaledVector(forward,dist):goal
  if(!cameraPos||u.snap||fixed){cameraPos=eye;aim=target;u.snap=false}
  else{let amt=land?1-Math.exp(-dt*6.5):1;cameraPos.lerp(eye,amt);aim.lerp(target,amt)}
  cam.position.copy(cameraPos)
  if(land)cam.position.z=Math.max(cam.position.z,road(cam.position.x,cam.position.y)+.5)
  const detailedSurface=['high','ultra','photoreal'].includes(graphics?.level)
  drawLander(cam.position,detailedSurface?density:0,w,t,road,film)
  cam.up.set(0,0,1)
  if(land&&b<0)cam.up.set(-Math.sin(a)*Math.sin(b),Math.cos(a)*Math.sin(b),Math.cos(b))
  if(cabFrame)cam.up.transformDirection(cabFrame)
  cam.lookAt(aim)
  const wide=land
  cam.far=wide?13000:1400
  // At 13 m a 47 mm near plane can no longer resolve the quarter-mm
  // separation of a PV coating and its backing. Keep the original near
  // plane on all fixed optics, during landing and for close inspection.
  cam.near=land&&!fixed?clamp(dist/72,.047,.36):.047
  if(tileLinks?.length&&tileLinks.every(p=>!p?.program||p.isReady()))tileLinks=[]
  const waiting=tileLinks?.length&&!prepare&&!warm&&!u.manual&&graphics?.level==='high'
  reshape(w,land?goal:{x:0,y:0},density,wide,cam.position,u.graphics?.soft,detailedSurface&&!waiting,
   detailedSurface&&!headed()?cam:null,false,land&&!headed()&&!prepare&&!warm)
  drawLines(land?w:null,land&&!fixed&&!u.clean?u.linePreview:null,cam.position,road)
  const opticsScale=film&&density>=2?machineOptics(cam.fov):0
  drawPark(land?w:null,cam.position,road,direction,density,workers,fleet,opticsScale)
  drawHeavy(land?w:null,cam.position,road,density,particleShare,dust.material,fleet,1,opticsScale)
  drawMapping(land?w:null,cam.position,density,opticsScale)
  drawDriver(land?w:null,cam.position,road,goal,graphics,opticsScale)
  drawReceivers(land?w:null,cam.position,road)
  drawPods(land?w.ryuguLog?.landings?.filter(p=>podOnGround(p)&&
   !w.rovers.some(r=>r.loading?.pod===p.id&&r.loading.p>.2)):null,road,film)
  drawTown(land?w:null,land&&!fixed&&!u.clean?u.buildPreview:null,cam.position,road,wearer,portHardware.hooks,graphics,u.helmet?.debug?.plot,opticsScale)
  let light=s.vis,high=s.vis,earthlit=s.earthVis
  if(land){
   const z=road(goal.x,goal.y)+.5
   light=terrainLight(s,goal.x,goal.y,z,w)
   const tower=w.winter?.towers.find(t=>t.ready&&Math.hypot(goal.x-t.x,goal.y-t.y)<3)
   high=light===1?1:terrainLight(s,goal.x,goal.y,z+Math.max(4.5,(tower?.height||0)+1.44),w)
   if(high<1&&w.park?.units.length){
    for(const t of w.park.units){
     if(t.fallen||!t.ready&&!t.stages)continue
     high=Math.max(high,terrainLight(s,t.x,t.y,t.baseZ+(t.ready?34:t.builtHeight),w))
     if(high===1)break
    }
   }
   earthlit=s.earthEl>horizon(goal.x,goal.y,z,Math.atan2(s.earthDir[0],s.earthDir[1]),w)
  }
  sun.intensity=SENSOR*(Q?light:high)
  // The descent is traced too once the ship and the ground are prepared, but
  // it never starts a change of lighting itself.
  const traced=!!u.graphics?.rayTracing&&(land||detector.rays.state.admitted)&&!Q&&detector.rays.begin()
  const grounded=land||film&&t>=3.85
  const solar=high>0&&!Q
  maps(direction,solar,headed()?{...u.graphics,solarDisc:false,traced}:
   {...u.graphics,traced:traced&&!!(detector.rays.state.features&2),
    surfaceNight:land&&!Q&&!u.homeScene&&graphics?.level!=='vr'},land&&w.park?.units,land&&!headed()?w:null)
  if(grounded&&!Q)basin.update(w,goal,u.graphics.soft)
  contact.update(w,goal,fleet,grounded&&(!__QA__||u.contact!==false),density>=2&&!headed())
  const indirect=u.graphics?.bounce!==false
  // Sample the visible ground around the subject as well as the centre.
  // A camera aimed into one small shadow must not extinguish all bounce.
  let fill=light
  if(land&&indirect&&light<1){
   for(const [dx,dy] of [[6,0],[-6,0],[0,6],[0,-6]]){
    const x=goal.x+dx,y=goal.y+dy
    fill+=(1-light)*.16*terrainLight(s,x,y,road(x,y)+.15,w)
   }
  }
  const reflected=indirect?fill*SOIL.albedo*(up+.12):0
  // Divide the available ground return between a lower hemisphere and
  // diffuse light from neighbouring slopes. Do not add an independent
  // fraction of the unoccluded Sun on top of the ground budget.
  // During the film the unfolded factory already occupies this site.
  // Resolve the same local reflections and occlusion before handing over.
  const lit=land||traced||film
  const measured=lit&&graphics?.screenBounce&&indirect
  const slopes=measured?.055*SOIL.albedo*fill:0
  bounce.intensity=SENSOR*(reflected-slopes)
  const earthshine=earthlit&&u.graphics?.earth!==false?1.19e-4*s.earth:0
  shine.position.set(...s.earthDir)
  shine.intensity=SENSOR*earthshine
  // The stellar hemisphere follows the sky. Normalize its zenith response
  // so a level receiver sees the catalogue's cosine-weighted irradiance.
  const rotation=new T.Matrix3().set(...skyMatrix(clock))
  const moment=stellar.position.copy(stars.moment).applyMatrix3(rotation)
  const flux=skyIrradiance(moment.z,u.optics?.photo)
  moment.normalize()
  stellar.intensity=SENSOR*flux*hemisphereGain(moment.z)
  earthScatter.intensity=.055*shine.intensity
  scatter.intensity=SENSOR*((measured?slopes:.055*fill)+(indirect&&grounded?rimBounce(w,goal):0))
  scene.environmentIntensity=SENSOR*(reflected/pi+.17*earthshine)
  scene.userData.groundFlux=lit?bounce.intensity:null
  scene.userData.rays=traced?{sun:direction,disc:u.graphics.soft===false?0:solarSpread,
   sunlight:sun.color.toArray().map(x=>x*sun.intensity),glow:uGlow.value,earth:new T.Vector3(...s.earthDir),
   earthlight:shine.color.toArray().map(x=>x*shine.intensity),
   below:bounce.groundColor.toArray().map(x=>x*bounce.intensity),around:scatter.color.toArray().map(x=>x*scatter.intensity),
   // The traced ground is smooth between its nodes. Assume its finer slopes
   // see 0.4 percent of a hemisphere of ground in the prevailing light.
   ambient:earthScatter.color.toArray().map(x=>x*earthScatter.intensity+.004*SENSOR*SOIL.albedo*fill)}:null
  scene.userData.distant=land&&cam.position.z-goal.z>32
  powder.update(bounce.intensity+3.2*shine.intensity)
  impact(latest,w.t,.115*sun.intensity+.16*shine.intensity,particleShare)
  earth.scale.setScalar(wide?11:1)
  earth.position.set(...s.earthDir).multiplyScalar(1000*earth.scale.x).add(cam.position)
  cam.setViewOffset(W,Ht,offsetX,offsetY,W,Ht)
  cam.updateProjectionMatrix()
  const sight=terrainLight(s,cam.position.x,cam.position.y,cam.position.z,w)
  scene.userData.solarSight=sight
  sky.update(cam,direction,Q,sight)
  if((graphics?.photoFinish||weather)&&!prepare)for(const _ of prepareSurfaces()){}
  lighting=detector.configure(scene,headed()?headset(u.graphics):graphics)
  // A polished part in a mirror sees the same ground and sky as in the
  // main view. Sharing the PMREM layout also avoids a second set of links.
  const sharedSky=lit&&graphics?.photoFinish&&graphics.localSky&&!fixed&&!u.helmet
  if(!sharedSky)reflect(reflectors,cam,direction,rotation,u.graphics,prepare)
  const noLink=w.radio&&(!w.radio.mbps||w.radio.report)
  u.offline=!!fixed&&(u.observe==='rover'?!!noLink||!busState.camera||!!w.radio&&!w.radio.local[w.camera]:u.observe==='mast'&&
   (!!noLink||w.tip||w.opticsDamage>=1||!busState.loads.some(l=>l.id==='science'&&l.fraction===1)))
  // Sunlight and ground light at the wearer's visor, for what lies inside it.
  suitView.update(w,u,cam,prepare||warm?0:dt,u.helmet&&{sun:direction,sunlight:sun.color.toArray().map(x=>x*sun.intensity/SENSOR),
   around:bounce.groundColor.toArray().map(x=>x*Math.max(0,bounce.intensity)/(pi*SENSOR))})
  if(u.offline)renderer.clear()
  else surround.withMap(scene,graphics,lit?{w,goal,fill,earthshine}:null,()=>{
   if(sharedSky)reflect(reflectors,cam,direction,rotation,u.graphics,prepare)
   if(u.helmet)withWearer(wearer,direction,!prepare&&solar&&sun.castShadow,u.graphics,()=>suitView.draw(u,cam,(eye,viewport)=>{
    sky.update(eye,direction,Q,sight)
    expose(scene,eye,direction,rotation,viewport?dt/2:dt,u,viewport)
    if(!prepare&&!warm)u.helmet.debug?.draw(renderer,scene,w,eye,viewport)
   }))
   else{
    // Give the title the whole compiler queue. The tour card starts
    // its own optical links when the visitor opens it.
    if(!titleQueued&&u.homeScene&&!prepare&&!warm&&!u.manual&&
       renderer.extensions.has('KHR_parallel_shader_compile')){
     titleQueued=true
     const job=prepareView(renderer)
     job.collect(scene,cam,detector.hdr)
     const links=job.submit(null,true)
     links.next()
     links.return() // render() below consumes those same programs
    }
    expose(scene,cam,direction,rotation,dt,u)
    if(u.homeScene&&!prepare&&!warm&&!u.manual&&graphics?.level==='high')primeTerrain()
   }
  })
  // A preview, geometry collection or an offscreen dry run is not the
  // first playable image. Hand the completed picture to the compositor
  // before starting either decoder. The tour has its own entry point.
  if(!scanQueued&&!u.homeScene&&!prepare&&!warm&&!headed()&&!u.offline&&scanLevel(graphics)){
   scanQueued=true
   requestAnimationFrame(()=>{
    if(renderer.xr.isPresenting){scanQueued=false;return}
    scanPending=true
    Promise.all([scans.prepare(),prepareRocks(renderer)]).finally(()=>{scanPending=false})
   })
  }
  // The faceted ridge at the cutting edge needs a separate program.
  // Submit it alongside the tray and falling soil while looking around.
  // Compile against the surface lights without drawing a fictitious load.
  if(!prepare&&land&&!soilReady&&!u.helmet&&renderer.extensions.has('KHR_parallel_shader_compile')){
   soilReady=true
   if(!streams.length){
    const stream=makeStream()
    stream.visible=false
    streams.push(stream)
   }
   const materials=[crown,streams[0]]
   if(fleet.length)materials.push(fleet[0].feed.ridge)
   detector.prime(scene,cam,materials)
  }
  function panDelta(a,b){
   const at=p=>{
    ray.setFromCamera(new T.Vector2(2*p.x/W-1,1-2*p.y/Ht),cam)
    const {origin,direction}=ray.ray
    const range=groundRange(origin.z-road(goal.x,goal.y),direction.z)
    if(range!=null)return ray.ray.at(range,V())
   }
   const p=at(a),q=at(b)
   return p&&q&&p.sub(q)
  }
  return {project,post,panDelta,ground:(x,y,h)=>project(V(x,y,road(x,y)+h)),r:r?project(fleet[u.rover||0].o.localToWorld(V(0,0,1.44))):[0,0,false]}
 }
 // The first view of a developed site also builds the visibility maps
 // for installed equipment and a pair of painted pods per supply ship.
 // Complete one independent object at a time. Cancellation leaves only
 // fully constructed cache entries, which the regular draw can reuse.
 function* models(w){
  yardDecks(w)
  const all=[...everyCell(w)].length
  let n=0
  for(const c of everyCell(w))if(++n&&!frames.has(c.id)){frameMesh(w,c);made('build',n,2*all);yield}
  for(const c of everyCell(w))if(++n&&c.k&&!equipment.has(c.id)){installPart(equipment,d=>seatOf(w,d),c,true);made('build',n,2*all);yield}
  for(const [k,x] of Object.entries(sockets))if(!bays[k]&&w.equipment[k]){
   bays[k]=socket(k,x)
   yield
  }
  while(fleet.length<w.rovers.length){addRover();yield}
  while(workers.length<w.equipment.builder){workers.push(worker(workers.length));yield}
  while(landers.length<w.landers.length){landers.push(supplyRig());yield}
 }
 // Linking the headset's programs on its first frame would leave the wearer
 // in the dark for seconds. The head turns, so take what is out of view too.
 function* prepareHeadset(w,u){
  const job=prepareView(renderer,true)
  const passes=detector.link()
  passes.next()
  goggles=true;prepare=job.collect
  try{
   // Already worn, between two of its pictures: there is no head to follow,
   // so collect the view of the monitor.
   const {xr}=renderer,{enabled,isPresenting}=xr
   xr.enabled=xr.isPresenting=false
   try{draw(w,u,0)}
   finally{prepare=null;xr.enabled=enabled;xr.isPresenting=isPresenting}
   yield
   yield* job.submit(function*(){})
   yield* passes
  }finally{goggles=false;resolution=null}
 }
 function* prepareGraphics(w,u){
  const worn=renderer.xr.isPresenting
  if(worn&&!u.helmet?.headset||!renderer.extensions.has('KHR_parallel_shader_compile'))return
  if(w&&u.intro>=9&&!u.observe){
   const {density,texture}=u.graphics
   if(detail(density,texture,u.graphics))rebuildHardware()
   // Build the lamp rig before the first links. With conventional
   // lighting the driver can then compile the long links while we
   // construct the rest of the site. The normal pass still checks
   // every variant, including any late changes to visible lights.
   if(w.heavy?.length&&u.graphics.level==='high'&&!u.graphics.photoFinish&&
      !u.graphics.rayTracing&&!u.graphics.screenBounce&&!u.graphics.localSky&&
      w.sun.vis&&!w.rovers.some(r=>r.installing)){
    while(fleet.length<w.rovers.length){addRover();yield}
    setRoverLights(fleet,!worn)
    drawFoundry(w,true,rates(w).metal?.use||0,fleet)
    maps(V(w.sun.x,w.sun.y,w.sun.z),!u.lite,u.graphics,w.park?.units,w)
    const shape=new T.BufferGeometry()
    detector.prime(scene,cam,[new T.InstancedMesh(shape,metal,1),new T.Mesh(shape,metal),
     new T.Mesh(shape,looseSoil),base.parts.hull,...(fleet.length?[fleet[0].o.parts.body]:[])])
    yield
   }
   let start=performance.now()
   for(const _ of models(w))if(performance.now()-start>16){yield;start=performance.now()}
  }
  // The programs of the flat view are no use in the headset.
  if(worn&&!u.graphics.rayTracing){yield* prepareHeadset(w,u);return}
  const rays=w&&u.graphics?.rayTracing?detector.rays:null
  if(rays)yield* rays.known()
  made('build',1,1)
  const job=prepareView(renderer)
  // Include both printer programs in the same light, environment and
  // clipping pass as real jobs. No geometry is submitted to the scene
  // during play, and the first frame or workshop can start immediately.
  const prints=[]
  if(!worn&&w&&u.intro>=9&&!u.observe&&!u.homeScene&&u.graphics.level!=='vr'){
   const shape=new T.BufferGeometry()
   for(const m of hardware.printMaterials()){
    const probe=new T.Mesh(shape,m)
    probe.frustumCulled=false
    prints.push(probe)
    scene.add(probe)
   }
  }
  prepare=job.collect
  if(rays)rays.state.preparing=true
  try{draw(w,u,0)}
  finally{
   for(const probe of prints)probe.removeFromParent()
   prepare=null;resolution=null;if(rays)rays.state.preparing=false
  }
  yield
  // Set up textures before the shader dictionary is created. Geometry
  // can then be charted while the links are running in the background.
  if(u.graphics?.photoFinish||weather)yield* prepareMaps()
  const cold=yield* job.submit(u.graphics?.photoFinish||weather?prepareSurfaces:null)
  // The trees were being built in the worker meanwhile.
  if(rays){made('rays');yield* rays.finish(scene);rays.state.admitted=rays.state.ready}
  if(u.helmet?.headset&&(!u.graphics.rayTracing||rays?.state.ready))yield* prepareHeadset(w,u)
  if(!cold||remoteActive||u.helmet||renderer.xr.isPresenting)return
  made('draw')
  // The driver can still specialize programs on their first draw.
  // Exercise the real linear passes without replacing the canvas or
  // metering a partial image. Release the fence even on cancellation.
  warm=true
  try{draw(w,u,0)}
  finally{warm=false;resolution=null}
  const gl=renderer.getContext()
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!fence)return
  try{
   gl.flush()
   do{yield}while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
  }finally{gl.deleteSync(fence)}
 }
 let future,pendingView,retired,pendingStyle,cancelBuild
 // Preparation can yield between model batches. An early entry drains
 // the same iterator, so the first rendered frame has the whole site.
 function excursion(incremental=false,preview,prime=false){
  // Another date for the visitor. The view before it is drawn, in the dark,
  // until the new one stands, and is then taken down.
  const cinematic=!!preview?.cinematic,lookout=!!preview?.lookout
  const style=(lookout?'lookout':cinematic?'film':'standard')+(lookout?'':seenUtc())
  if(pendingView&&pendingStyle!==style){
   pendingView.return();pendingView=null;cancelBuild?.();cancelBuild=null
  }
  if(future&&(future.cinematic!==cinematic||future.lookout!==lookout)){
   retire();future.dispose();future=null
  }
  if(future&&!lookout&&future.utc!==seenUtc()){
   retired?.dispose();retired=future
   future=pendingView=null
  }
  if(future)return future
  pendingStyle=style
  pendingView??=futureView({renderer,hardware,preview,prime,landscape,stars,detector,expose,viewport,
   onCancel(f){cancelBuild=f},
   detail(g){
    if(detail(g.density,g.texture,g))rebuildHardware()
    enable.value.set(1,1,1)
   }})
  do{
   const step=pendingView.next()
   if(step.done){future=step.value;pendingView=null;cancelBuild=null}
  }while(!future&&!incremental)
  return future
 }
 function retire(){
  retired?.dispose();retired=null
 }
 return {draw,primeFlight,retire,prepareGraphics,excursion,rays:detector.rays.state,setAnimationLoop:remote.setAnimationLoop,startXR:remote.startXR,endXR:remote.endXR,
  get terrainPending(){return !!terrainBusy()},
  get surfacePending(){return scanPending||!!tileLinks?.length},
  buildRay(x,y,yard){
   const frame=yard==null?base:decks.get(yard)
   if(remoteActive||!frame)return null
   ray.setFromCamera(new T.Vector2(2*x/W-1,1-2*y/Ht),cam)
   const line=ray.ray.clone().applyMatrix4(frame.matrixWorld.clone().invert())
   return z=>deckPoint(line.origin,line.direction,z)
  },
  get xr(){return renderer.xr.isPresenting},get session(){return renderer.xr.getSession()},
  get xrSpace(){return renderer.xr.getReferenceSpace()},
  info:__QA__?renderer.info:null,...(__QA__?{manufacture(options){
   qaSpin=options.spin||0
   inspection=options.debug||0
   hardware.manufacture(options)
  }}:{}),iconRenderer:renderer,iconHeap(){
   const material=looseSoil.clone()
   material.onBeforeCompile=looseSoil.onBeforeCompile
   return new T.Mesh(heapGeometry(),material)
  },pick(x,y,build,groundOnly=false){
  if(remoteActive)return remote.pick(x,y,build,groundOnly)
  ray.setFromCamera(new T.Vector2(2*x/W-1,1-2*y/Ht),cam)
  if(build&&!groundOnly){
   const hits=ray.intersectObjects([...boxes.values()],false)
   if(hits.length)return {id:hits[0].object.userData.id}
   if(ghost.visible&&(ray.intersectObject(ghost,false).length||ray.intersectObject(preview).length))return {place:true}
  }
  const soil=ray.intersectObject(terrain,false)[0],p=soil?.point
  if(!build&&!groundOnly){
   const hit=inspect(ray,scene,soil?.distance)
   if(hit)return hit
   // A player can point into the hollow centre of a frame. Prefer any
   // actual visible part, then the frame itself over the ground behind.
   const frame=ray.intersectObjects([...boxes.values()],false)[0]
   if(frame&&(!soil||frame.distance<=soil.distance))
    return {kind:'cell',id:frame.object.userData.id,x:frame.point.x,y:frame.point.y}
   if(!p)return null
   // The visitor's paving is drawn directly in the terrain shader. Test
   // only the tiles actually installed, in the same order as the arm.
   for(const [index,pad] of pads.entries())for(let i=0;i<pad.tiles;i++){
    const t=tileCentre(pad,i)
    if(Math.max(Math.abs(t.x-p.x),Math.abs(t.y-p.y))<=SERVICE.tile/2)
     return {kind:'port',id:index?'supply':'port',x:p.x,y:p.y}
   }
   for(const s of surfaceSites)if(Math.hypot(s.x-p.x,s.y-p.y)<=.95)
    return {kind:'site',id:s.id,x:s.x,y:s.y}
  }
  return p?{x:p.x,y:p.y}:null
 }}
}
