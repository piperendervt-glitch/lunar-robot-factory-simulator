// Earth-supplied luminaires on the lander's service harness and in each
// collector kit. Switch values are commands, independent of available power.
export const LAMP_WATTS={base:40,head:15,work:15}
export const LAMP_EFF=.3
// Nominal radiant intensity (W/sr) for a uniform cone, or the full sphere.
export const lampIntensity=(key,angle=Math.PI)=>LAMP_EFF*LAMP_WATTS[key]/(2*Math.PI*(1-Math.cos(angle)))
export const defaultLights=()=>({base:true,head:'linked',work:'linked'})
export function switchLamp(w,kind,on,index=0){
 if(typeof on!=='boolean'&&on!=='linked')return false
 if(kind==='all'){
  w.lights={base:on!==false,head:on,work:on}
  for(const r of w.rovers)r.lights={head:on,work:on}
 }else if(kind==='base'&&on!=='linked')w.lights.base=on
 else if((kind==='head'||kind==='work')&&Number.isInteger(index)&&w.rovers[index]&&w.rovers[index].spec?.lamps!==false)w.rovers[index].lights[kind]=on
 else return false
 w.span=null
 return true
}
export function switchCamera(w,index){
 if(!Number.isInteger(index)||index!==-1&&(!w.rovers[index]||w.rovers[index].spec?.camera===false))return false
 if(w.camera!==index){w.camera=index;w.span=null}
 return true
}

// A linked lamp shares the relevant motor contactor. An explicit ON
// bypasses the contactor, never the vehicle's circuit breaker.
export const lampRequest=(setting,operating,vis)=>setting==='linked'?operating?1-vis:0:Number(setting)
export const roverLampWatts=(head,work)=>LAMP_WATTS.head*head+LAMP_WATTS.work*work
// Longer stereo integration in shade reduces the sampling frequency
// of the motion controller. The encoder loop still works without a camera.
export const cameraRate=(vis,lamp)=>.5+.5*Math.min(1,vis+lamp)
export function lightingBudget(base,rovers){
 let watts=LAMP_WATTS.base*base
 for(const {head,work} of rovers)watts+=roverLampWatts(head,work)
 return {base,rovers,watts,heat:(1-LAMP_EFF)*watts}
}
