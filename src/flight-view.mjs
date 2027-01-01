// Floating origin at the stowed lander. Everything in the foreground uses
// metres. Only the astronomical distances go to the background ray shader.
import * as T from 'three'
import {launcher,jets,mount} from './launcher.mjs'
import {photoFinish} from './photo-finish.mjs'
import {cinematicHardware} from './cinematic-hardware.mjs'
import {spaceSky} from './planets.mjs'
import {flightLight} from './cinematic-flight.mjs'
import {SENSOR} from './exposure.mjs'
import {EARTH,MOON,density,clamp} from './physics.mjs'
import {galactic} from './galaxy.mjs'
import {flightMatrix} from './star-view.mjs'
import {rangeLongitude} from './globes.mjs'
const V=(...v)=>new T.Vector3(...v),radians=Math.PI/180
// flightState holds the launch meridian at the first ascent sample
// throughout the countdown. Keep the sea under the range on that sample.
export const earthRotation=time=>EARTH.spin*Math.max(0,time)-rangeLongitude*radians
// One camera pose in local coordinates on both sides of the switch to the
// terrain mesh. Look up past the ship until the nearby hills enter frame.
export const approachCamera={az:-.2,alt:-.43,distance:19.85}
function frame(forward,north){
 return new T.Matrix4().makeBasis(forward,north,forward.clone().cross(north))
}

// Exposure bracketing for the film only. Estimate the lit part of each
// planet in a central, circular field from its angular radius and phase.
// Silhouette and cloud occlusion are still applied to each individual ray.
export function litField(radius,angle,halfView,cosPhase){
 const diameter=clamp(radius/halfView)
 const inFrame=clamp((radius+halfView-angle)/(2*halfView))
 return diameter*diameter*inFrame*clamp((1+cosPhase)/2)
}
export function skyBracket(lit,sunAngle,halfDiagonal,air,deep=0){
 const shield=clamp((sunAngle-halfDiagonal)/(.2*halfDiagonal))
 // The incident-light limit prevents a sunlit hull from clipping in
 // a mostly black frame. Retain the original long star integration
 // in the wide transit field, fading it out as either planet grows.
 return 2**((15-8*clamp(air)+6.4*deep)*shield/(1+5*lit))
}
function fieldGain(camera,earth,moon,light,air,film){
 const sight=camera.getWorldDirection(V()),half=camera.fov*radians*.5
 const diagonal=Math.atan(Math.tan(half)*Math.hypot(1,camera.aspect))
 const disk=(position,radius)=>{
  const angle=Math.asin(clamp(radius/position.length()))
  const centre=position.clone().normalize()
  return litField(angle,sight.angleTo(centre),half,-centre.dot(light))
 }
 const lit=disk(earth,EARTH.radius)+disk(moon,MOON.radius)
 const nearby=film?Math.max(EARTH.radius/earth.length(),MOON.radius/moon.length()):1
 const deep=1-T.MathUtils.smoothstep(nearby,.04,.16)
 const gain=skyBracket(lit,sight.angleTo(light),diagonal,air,deep)
 // Meter nearby stars at the same short integration as the moving
 // launcher. Restore the long integration on the deep-space coast.
 const short=film?T.MathUtils.smoothstep(EARTH.radius/earth.length(),.08,.34):0
 return gain**(1-.73*short)
}

export function flightView(environment,stars){
 const scene=new T.Scene(),sky=spaceSky(stars),camera=new T.PerspectiveCamera(37,1,.18,1800)
 camera.userData.bracketed=true
 const vehicle=launcher(),{root,pad,first,upper,halves}=vehicle
 const payload=new T.Group()
 const axial=new T.Group()
 axial.position.set(-9.6,0,1.61)
 axial.rotation.y=Math.PI/2
 payload.add(axial)
 const exhaust=jets(axial,[[0,0]],0,.97,16,true)
 const sun=new T.DirectionalLight(0xfff3e4),fill=new T.HemisphereLight(0xb8dfff,0xc9deff)
 const ambient=new T.AmbientLight(0xcbd9f6)
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-64,right:64,top:64,bottom:-64,near:1,far:320})
 sun.shadow.bias=-.00016;sun.shadow.normalBias=.032
 const bank=new T.DirectionalLight(0xe2edff,0)
 bank.visible=false
 scene.add(bank)
 const lightRig=flightLight(sun,fill,ambient,camera,bank)
 scene.add(root,pad,vehicle.lights,payload,sun,sun.target,fill,ambient,sky.mesh)
 scene.environment=environment
 function finish(graphics){
  // The stages, fairing and tower share this one material.
  const film=cinematicHardware(graphics)
  bank.visible=film
  sky.finish(film)
  vehicle.finish(film)
  photoFinish(first.material,graphics,'launcher')
  return film
 }
 function pose(f,aspect,lite,graphics){
  const {seconds:s,altitude:h,part:p,time:t,engine,scale}=f
  const cinematic=finish(graphics)
  vehicle.resize(scale,lite)
  const shift=(scale-1)*mount.deck,origin=mount.seat-mount.shoulder-3.5+shift
  const up=V(...f.up),east=V(...f.along),north=V(...f.pole)
  const forward=V(...f.forward),light=V(...f.sunlight)
  payload.quaternion.setFromRotationMatrix(frame(forward,north))
  // The belly thrust axis stays fixed during the final quarter-turn. In
  // the descending pass the orbit normal points east, along-track south.
  if(engine==='belly')payload.rotateZ(Math.PI/2*clamp(p/.65))
  payload.position.set(3.5,0,-1.61).applyQuaternion(payload.quaternion)
  root.quaternion.copy(payload.quaternion).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2))
  root.position.copy(forward).multiplyScalar(-origin)
  root.visible=s<46.5
  pad.visible=s<8.5
  pad.quaternion.setFromRotationMatrix(frame(east,north))
  pad.position.copy(up).multiplyScalar(-origin-h)
  first.position.z=-f.firstGap
  first.visible=f.firstGap<400
  upper.position.z=-f.upperGap
  halves.forEach((half,i)=>{
   half.position.set((2*i-1)*f.fairingGap,0,shift-f.fairingLag)
   half.visible=f.fairingLag<300
  })
  vehicle.fire(engine,density(h)/EARTH.rho,t,h,f.firstGap,f.upperGap,cinematic)
  exhaust(engine==='main',0,t,h,cinematic)
  const atmosphere=f.body==='earth'?Math.exp(-h/18000):0
  const shadow=[f.earth,f.moon].some((xyz,i)=>{
   const q=V(...xyz),d=q.dot(light),b=q.cross(light).length()
   return d>0&&b<(i?MOON.radius:EARTH.radius)
  })
  const turn=engine==='belly'?clamp((p-.46)/.54):0
  const close=turn*turn*(3-2*turn)
  sun.intensity=shadow?0:5.3+2.14*close
  sun.target.position.copy(forward).multiplyScalar(s<25?-26:0)
  sun.position.copy(sun.target.position).addScaledVector(light,160)
  fill.position.copy(up)
  fill.color.set(0xb8dfff).multiplyScalar(1-close)
  fill.intensity=shadow?.17+.07*atmosphere:.37-.19*close
  ambient.intensity=shadow?.023:.097-.048*close
  scene.environmentIntensity=shadow?.09:.23-.165*close
  lightRig(cinematic,f,up,light,atmosphere,close)
  for(const source of [sun,fill,ambient,bank])source.intensity*=SENSOR/6
  scene.environmentIntensity*=SENSOR/6
  // Rotate the same ground reflection map into the local orbital frame.
  scene.environmentRotation.setFromQuaternion(new T.Quaternion().setFromUnitVectors(north,up))

  // Camera crane, then tracking views from the local south side. Anchor
  // distances on the stack are always measured from the first bell.
  const goal=V(),eye=V()
  let fov=37,offset=0
  camera.up.copy(up)
  function track(z,distance,azimuth,elevation,bank=0){
   const a=azimuth*radians,b=elevation*radians
   // Keep the tower as a fixed ruler in the pad shot. Follow the smaller
   // stages after liftoff, then the full-size lander after separation.
   if(s>=8.5&&s<46.5){
    z+=Math.min(z,mount.deck)*(scale-1)
    distance*=1+(scale-1)*(s<26.5?.66:s<42.5?.36:0)
   }
   const portrait=Math.max(1,(s<8.5?.44:s<15.5?.66:1.26)/aspect)
   const length=distance*portrait
   goal.copy(forward).multiplyScalar(z-origin)
   eye.copy(goal).addScaledVector(east,length*Math.cos(b)*Math.sin(a))
    .addScaledVector(north,-length*Math.cos(b)*Math.cos(a)).addScaledVector(up,length*Math.sin(b))
   camera.up.applyAxisAngle(eye.clone().sub(goal).normalize(),bank*radians)
  }
  // Telephoto reverse angles preserve the apparent diameter of each planet.
  function astern(center,angle,side,roll){
   fov=angle
   const width=Math.max(18,27/aspect)
   const d=.5*width/Math.tan(fov*radians/2)
   const back=V(...center).normalize().negate()
   const lateral=V().crossVectors(north,back).normalize()
   eye.copy(back).multiplyScalar(d).addScaledVector(lateral,side*width*Math.min(.68,aspect*.40))
   camera.up.copy(north).applyAxisAngle(back,roll*radians)
   offset=side*.20
  }
  if(s<8.5){
   const a=s/8.5
   track(32,162,19-42*a,-9+17*a)
  }else if(s<15.5)track(26,173,-31+(s-8.5)*4,4+(s-8.5)*1.3,-12)
  else if(s<19.5)track(30,128,13+p*11,3+2*p,-13)
  else if(s<26.5)track(33,91+1.6*(s-19.5),46-1.8*(s-19.5),3,8)
  else if(s<30.5)track(55,47+10*p,16-30*p,8+6*p,-8)
  else if(s<34)track(46,64,-26+45*p,13,-14)
  else if(s<38.5)track(48,61+7*p,31-49*p,18-6*p,11)
  else if(s<42.5)track(41,84,22-41*p,16,-11)
  else if(s<46.5)track(57,34-11*p,19-34*p,9,6)
  else if(s<51){
   // Pan over the day side along the receding limb before the reverse
   // angle on the crescent. Angular radius comes from the current orbit.
   const reverse=clamp((s-47.42)/1.57)
   const smooth=reverse*reverse*(3-2*reverse)
   fov=46-17*p
   const horizon=Math.asin(EARTH.radius/Math.hypot(...f.earth))
   const tilt=.88*horizon+smooth*.25
   const aim=(1-smooth)*1.16
   const line=up.clone().multiplyScalar(Math.cos(tilt))
    .addScaledVector(east,Math.sin(tilt)*Math.cos(aim))
    .addScaledVector(north,-Math.sin(tilt)*Math.sin(aim))
   eye.copy(line).multiplyScalar(Math.max(17,22/aspect)/Math.sin(fov*radians*.5)*.64)
   camera.up.copy(north).applyAxisAngle(line,.22)
   offset=.185
  }
  else if(s<55){
   // Wide shot on the outbound coast. Look down the outer arm across
   // Orion and Canis Major with the Sun behind the camera.
   const sky=flightMatrix(light,V(...f.lunarAxis)),longitude=(207+11*p)*radians
   const out=V(...galactic[0]).multiplyScalar(Math.cos(longitude))
    .addScaledVector(V(...galactic[1]),Math.sin(longitude)).applyMatrix3(sky)
   eye.copy(out).multiplyScalar(-(31+9*p)*Math.max(1,1.25/aspect))
   camera.up.copy(V(...galactic[2]).applyMatrix3(sky)).applyAxisAngle(out,.42)
   offset=-.145
   fov=49
  }
  else if(s<59)astern(f.moon,5+37*p**3,-1,-12)
  else if(s<62.5)track(origin,33,28-30*p,16,14)
  // Look ahead toward the approaching terminator on the far-side pass.
  else if(s<66)track(origin,34,12-38*p,9+2*p,-14)
  else if(s<69.5)track(origin,31,-22,6,-8)
  // Look aft from the day side of the ship with the Sun behind us.
  else if(p<.46)track(origin,31,-130+15*p,-13+5*p,8)
  else{
   const portrait=clamp((1.28-aspect)*1.35)
   const {az,alt,distance}=approachCamera
   fov+=6*portrait*close+8*(1-close)
   const d=Math.max(distance*(1+1.04*portrait),7.56/(aspect*Math.tan(.5*fov*radians)))
   track(origin,32,7+(83+az/radians)*close,16+(alt/radians-16)*close,-9*(1-close))
   eye.setLength(eye.length()*(1-close)+d*close)
  }
  camera.position.copy(eye);camera.lookAt(goal)
  camera.fov=fov;camera.aspect=aspect
  camera.setViewOffset(aspect,1,offset*Math.min(aspect,1.65),.033*(1-close),aspect,1)
  camera.updateProjectionMatrix()
  const at=point=>V(...point).sub(eye)
  const earth=at(f.earth)
  if(pad.visible)earth.addScaledVector(up,-origin-8)
  const moon=at(f.moon)
  sky.update(camera,earth,moon,light,earthRotation(t),lite,V(...f.lunarAxis),fieldGain(camera,earth,moon,light,atmosphere,cinematic),cinematic,t)
 }
 return {scene,camera,payload,pose,finish}
}
