// Floating origin at the stowed lander. Everything in the foreground uses
// metres. Only the astronomical distances go to the background ray shader.
import * as T from 'three'
import {launcher,jets,mount} from './launcher.mjs'
import {spaceSky} from './planets.mjs'
import {SENSOR} from './exposure.mjs'
import {EARTH,MOON,density,clamp} from './physics.mjs'
const V=(...v)=>new T.Vector3(...v),radians=Math.PI/180
// One camera pose in local coordinates on both sides of the switch to the
// terrain mesh. Look up past the ship until the nearby hills enter frame.
export const approachCamera={az:-.2,alt:-.43,distance:19.85}
function frame(forward,north){
 return new T.Matrix4().makeBasis(forward,north,forward.clone().cross(north))
}

export function flightView(environment,stars){
 const scene=new T.Scene(),sky=spaceSky(stars),camera=new T.PerspectiveCamera(37,1,.18,1800)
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
 scene.add(root,pad,payload,sun,sun.target,fill,ambient,sky.mesh)
 scene.environment=environment
 function pose(f,aspect,lite){
  const {seconds:s,altitude:h,part:p,time:t,engine,scale}=f
  vehicle.resize(scale)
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
  vehicle.fire(engine,density(h)/EARTH.rho,t,h)
  exhaust(engine==='main',0,t,h)
  const atmosphere=f.body==='earth'?Math.exp(-h/18000):0
  const shadow=[f.earth,f.moon].some((xyz,i)=>{
   const q=V(...xyz),d=q.dot(light),b=q.cross(light).length()
   return d>0&&b<(i?MOON.radius:EARTH.radius)
  })
  const close=engine==='belly'?clamp((p-.68)/.32):0
  sun.intensity=shadow?0:5.3+2.14*close
  sun.target.position.copy(forward).multiplyScalar(s<25?-26:0)
  sun.position.copy(sun.target.position).addScaledVector(light,160)
  fill.position.copy(up)
  fill.color.set(0xb8dfff).multiplyScalar(1-close)
  fill.intensity=.42+1.16*atmosphere-.23*close
  ambient.intensity=shadow?.5:.15-.095*close
  scene.environmentIntensity=.26+atmosphere*.34-.195*close
  for(const source of [sun,fill,ambient])source.intensity*=SENSOR/6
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
  }else if(s<15.5)track(31,157,-32+(s-8.5)*6,10+(s-8.5)*2,-9)
  else if(s<19.5)track(32,108,12+p*16,12+6*p,-13)
  else if(s<26.5)track(33,78+3*(s-19.5),-33+5*(s-19.5),10,8)
  else if(s<30.5)track(55,47+10*p,16-30*p,8+6*p,-8)
  else if(s<34)track(46,64,-26+45*p,13,-14)
  else if(s<38.5)track(48,61+7*p,31-49*p,18-6*p,11)
  else if(s<42.5)track(41,84,22-41*p,16,-11)
  else if(s<46.5)track(57,34-11*p,19-34*p,9,6)
  else if(s<51)astern(f.earth,42-17*p,1,13)
  else if(s<55)astern(f.moon,5,-1,-12)
  else if(s<59)astern(f.moon,5+37*p**3,-1,-12)
  else if(s<62.5)track(origin,33,28-30*p,16,14)
  // Look ahead toward the approaching terminator on the far-side pass.
  else if(s<66)track(origin,24,12-46*p,20+3*p,-14)
  else if(s<69.5)track(origin,22,-22,11,-8)
  else{
   const portrait=clamp((1.28-aspect)*1.35)
   const {az,alt,distance}=approachCamera
   fov+=6*portrait*close
   const d=Math.max(distance*(1+1.04*portrait),7.56/(aspect*Math.tan(.5*fov*radians)))
   track(origin,31,-18,15,-9)
   const approach=east.multiplyScalar(Math.cos(az)*Math.cos(alt))
    .addScaledVector(north,Math.sin(az)*Math.cos(alt)).addScaledVector(up,Math.sin(alt))
   eye.lerp(approach.multiplyScalar(d),close)
   camera.up.lerp(up,close)
  }
  camera.position.copy(eye);camera.lookAt(goal)
  camera.fov=fov;camera.aspect=aspect
  camera.setViewOffset(aspect,1,offset*Math.min(aspect,1.65),.033*(1-close),aspect,1)
  camera.updateProjectionMatrix()
  const at=point=>V(...point).sub(eye)
  const earth=at(f.earth)
  if(pad.visible)earth.addScaledVector(up,-origin-8)
  sky.update(camera,earth,at(f.moon),light,EARTH.spin*t,lite,V(...f.lunarAxis))
 }
 return {scene,camera,payload,pose}
}
