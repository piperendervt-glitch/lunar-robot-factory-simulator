import {Vector3,MathUtils} from 'three'
import {EARTH,MOON,SUN_RADIUS} from './physics.mjs'

// Apparent solar radius. The edge of each occulting globe traverses a
// finite disc, so a frame on the terminator is not a binary light switch.
export function sunFraction(xyz,radius,light){
 const [x,y,z]=xyz,d=Math.hypot(x,y,z)
 const a=Math.acos(MathUtils.clamp((x*light.x+y*light.y+z*light.z)/d,-1,1))
 const edge=a-Math.asin(Math.min(1,radius/d))
 return MathUtils.smoothstep(edge,-SUN_RADIUS,SUN_RADIUS)
}

// LOD thresholds are calibrated for the 37 degree surface camera.
// Long lenses can fill the screen with a distant craft on lunar approach.
export const lensScale=fov=>Math.min(1,Math.tan(fov*Math.PI/360)/Math.tan(37*Math.PI/360))

// Use a single directional shadow map. The local range lamps and
// engine travel on their own mounts.
export function flightLight(sun,sky,bounce,camera,bank){
 const moon=new Vector3(),earth=new Vector3(),rangeKey=new Vector3(),north=new Vector3()
 let applied=false
 return (film,f,up,light,air,close)=>{
  const lens=sun.shadow.camera
  if(!film&&!applied)return
  const span=!film||f.seconds<19.5?64:f.seconds<26.5?47:f.seconds<42.5?33:f.seconds<46.5?23:12
  if(lens.right!==span||applied!==film){
   Object.assign(lens,{left:-span,right:span,bottom:-span,top:span})
   lens.updateProjectionMatrix()
   sun.shadow.normalBias=.032*span/64
   sun.shadow.bias=-.00016*span/64
  }
  applied=film
  if(bank){
   bank.intensity=0
   bank.visible=film
  }
  if(!film){
   delete camera.userData.flightLimit
   sun.color.setHex(0xfff3e4)
   sky.groundColor.setHex(0xc9deff)
   return
  }
  const fraction=Math.min(sunFraction(f.earth,EARTH.radius,light),sunFraction(f.moon,MOON.radius,light))
  const nearEarth=f.body==='earth'
  const earthSize=EARTH.radius/Math.max(EARTH.radius,Math.hypot(...f.earth))
  earth.fromArray(f.earth).normalize()
  // Match the low silver light on the range water and cloud deck. Leave
  // this local frame behind during ascent. At separation the light is
  // once again on the actual lunar bearing, even inside Earth's shadow.
  const low=nearEarth?1-MathUtils.smoothstep(f.altitude,550,64000):0
  const reflector=nearEarth?moon.fromArray(f.moon).normalize():earth
  if(low){
   rangeKey.fromArray(f.along).multiplyScalar(.22)
    .addScaledVector(north.fromArray(f.pole),.97).addScaledVector(up,.213).normalize()
   reflector.lerp(rangeKey,low).normalize()
  }
  const eclipse=(1-fraction)*(nearEarth?.53+.25*low:.21)
  const direct=(5.3+2.14*close)*fraction
  // At the penumbra keep the true incident axis until the Sun sets.
  const source=direct>eclipse?light:reflector
  sun.position.copy(sun.target.position).addScaledVector(source,160)
  sun.intensity=Math.max(direct,eclipse)
  sun.color.setHex(direct>eclipse?0xfff3e4:nearEarth?0xd6e6ff:0xa3c6ff)
  sky.position.copy(up)
  sky.color.setHex(0xb4cdf5)
  sky.groundColor.setHex(nearEarth?0x9299a3:0x98938b)
  sky.intensity=((1-fraction)*(.034+.047*air)+fraction*(.058+.095*air))*(1-close)
  if(nearEarth){
   sky.intensity*=.16+.21*low
   if(bank&&low){
    // Sky reflected off the cloud bank on the seaward side. Retain a
    // broad vertical highlight on the cylinder after it clears the
    // searchlights. Fixed to the range axes, independent of the shot.
    bank.position.fromArray(f.along).multiplyScalar(-.85)
     .addScaledVector(north,-.55).addScaledVector(up,.14)
    bank.intensity=(.105+.079*MathUtils.smoothstep(f.altitude,0,82))*low*(1-fraction)
   }
  }
  bounce.intensity=0
  // Unitless photographic headroom. Use one exposure for sky, emissive
  // jets and the vehicle. Do not amplify the white enamel in deep space.
  // Spot the reflected sky when the Earth is in the background.
  // A backlit vehicle can expose one stop further into the shoulder.
  const arc=1-MathUtils.smoothstep(Math.abs(light.dot(earth)),.24,.96)
  const shoulder=MathUtils.smoothstep(earthSize,.025,.38)*arc*fraction
  camera.userData.flightLimit=Math.log2(1/(.076+.515*fraction+.056*air))+1.08*shoulder
 }
}
