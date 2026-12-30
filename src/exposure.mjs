// Display only. Y is linear luminance in units of solar illuminance per sr.
// Keep even the faintest diffuse features representable in the half-float buffer.
import {clamp} from './physics.mjs'
import {ZERO_FLUX,starFlux} from './stars.mjs'

export const SENSOR=3072
export const defaultOptics={photo:false,speed:1,limit:1.5,bloom:1,glare:1}
export function filmDensity(light){
 const e=Math.max(0,light)**1.2
 return clamp((63.5+175.5*e/(1+e)-66)/172)**.72
}
export const maxEV=21
export const meterSize=[64,36]

// Solid angle per pixel on the optical axis. Sigma includes detector sampling
// and a fixed angular blur. The PSF integrates to unity regardless of zoom.
export function optics(height,fov){
 const f=.5*height/Math.tan(fov*Math.PI/360)
 const sigma=Math.hypot(.51,.00031*f)
 const peak=ZERO_FLUX*f*f/(2*Math.PI*sigma*sigma)
 return {f,sigma,peak}
}
export function sensorBin(y){
 return clamp(Math.round(8*(Math.log2(Math.max(y,2**-30))+30)),0,255)
}
export function histogram(bytes,width=meterSize[0],height=meterSize[1]){
 const bins=new Float64Array(256)
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=(2*i+1)/width-1,y=(2*j+1)/height-1
  bins[bytes[4*(i+j*width)]]+=1/(1+3*(x*x+y*y))
 }
 return bins
}
export function exposureTarget(bins,disc=0){
 let total=0,sum=0
 for(let i=0;i<bins.length;i++)if(bins[i]){
  total+=bins[i]
  const y=2**(i/8-30)
  sum+=bins[i]*Math.sqrt(clamp((y-1e-7)/.015))
 }
 // The tiny solar disc can fall between meter samples. Its veiling light
 // reduces contrast across the pupil even when no ground is in view.
 const bright=sum/total+.09375*disc
 return bright?clamp(2.25*Math.log2(.75/bright),0,maxEV):maxEV
}
// A reflected-light meter cannot know the albedo. Express radiance as
// the illuminance on an ideal white Lambertian card (E = pi L).
// In a dim field retain a lower midtone on the same print curve.
// A broad bright area, not an isolated fitting, restores the day meter.
// Against a low Sun, narrow sunlit streaks lie across deep shade. There
// the streaks are the subject: print the upper decile well up the curve
// and allow the film its full speed.
export const filmLimit={plain:512,streaks:2896}
export function printAim(dayEV,midLux,brightLux){
 if(midLux<=0||brightLux>=3000)return dayEV
 let streaks=clamp((Math.log2(brightLux/midLux)-4)/2.5)
 streaks*=streaks*(3-2*streaks)
 const key=clamp(.14+.05*Math.log10(midLux/300),.09,.19)
 // High-contrast fields need a highlight reading. Protect the upper
 // decile at the white-card level, without metering isolated glints.
 const contrast=clamp((brightLux/midLux-2)/6)
 const dim=2*key+(Math.min(.19,2*key)-2*key)*contrast
 const limit=dim+(.75-dim)*streaks
 const ev=Math.min(dayEV,Math.log2(key*Math.PI*136000/midLux),
  Math.log2(limit*Math.PI*136000/brightLux))
 const t=clamp(Math.log10(brightLux/2400)/Math.log10(3000/2400))
 // When the broad highlight is two stops above the median, approach
 // the existing 512x ceiling smoothly. Blend the noise floor in
 // quadrature, fading it out for flat fields and daylight.
 const reserve=clamp(Math.log2(brightLux/midLux)-1)
 const limited=-Math.log2(Math.hypot(2**-ev,reserve/(filmLimit.plain+(filmLimit.streaks-filmLimit.plain)*streaks)))
 return limited+(dayEV-limited)*t*t*(3-2*t)
}
// A lit room has its own key: the luminance in cd/m² that is printed as
// middle grey. The view moves it only in part, so that a dark corner
// stays darker than the table under its lamp.
export function indoorTarget(bytes,key,share=.35){
 let sum=0,n=0
 for(let k=0;k<bytes.length;k+=4)if(bytes[k]>40){sum+=bytes[k];n++}
 const seen=n?sum/n/8-30:Math.log2(key/136000)
 return Math.log2(.18)-(share*seen+(1-share)*Math.log2(key/136000))
}
export function adapt(ev,target,dt,speed=1){
 const tau=target<ev?.16:2.6
 return target+(ev-target)*Math.exp(-dt*speed/tau)
}

// Visit only. The meter records an angular weight in the blue byte.
// In the descending cabin it records only unobstructed rays through
// glass. Elsewhere it excludes open space. No mask goes to the print.
export const visitTau=mode=>mode===2?.56:mode===1?1.45:2.6
export function visitAdapt(ev,target,dt,speed,mode){
 const tau=target<ev?.16:visitTau(mode)
 return target+(ev-target)*Math.exp(-dt*speed/tau)
}
function ramp(lo,hi,x){
 const t=clamp((x-lo)/(hi-lo))
 return t*t*(3-2*t)
}
export function visitField(bytes,mode,room){
 let weight=0,dim=0,centre=0
 const key=room?Math.log2(room.key/136000):0
 for(let i=0;i<bytes.length;i+=4){
  const w=bytes[i+2],b=bytes[i]
  weight+=w
  dim+=w*(1-ramp(98,137,b))
  if(room)centre+=w*clamp(b/8-30-key,-3,3)
 }
 const coverage=weight/(255*bytes.length/4),shade=weight?dim/weight:0
 const field=mode===2?1-ramp(.004,.032,coverage):
  ramp(.56,.90,shade)*ramp(.10,.153,coverage)
 // Keep the room's calibrated grey for an occluded meter. Otherwise
 // give equal log distance to highlights and shadows about this key.
 const indoor=room?Math.log2(.18)-key-(room.share??.35)*(weight?centre/weight:0):null
 return {coverage,shade,field,indoor}
}
export function visitAim(aim,mode,field,limit){
 // The low-sun exit already reaches 2^11.5 while the floor prints
 // at 3/255. Reserve another three stops for a broad dark field,
 // easing back to the same daylight ceiling as before.
 const base=Math.min(limit,aim)
 const dark=mode===2?Math.min(11.4,limit):Math.min(14.5,base+3)
 return base+field*(dark-base)
}

// The full-resolution surround supplies the local adaptation term.
// The shoulder limits spill from bright terrain. The toe affects every pixel.
export function response(ev,{limit,photo},peak){
 const gain=6*2**ev
 const knee=peak*starFlux(limit)*2**(-ev/3)
 return {gain,knee,eye:photo?0:1}
}
export function mapLuminance(y,local,{gain,knee,eye}){
 const surround=Math.sqrt(y*local)
 const x=6*y+(gain-6)*y/(1+eye*(gain-6)*surround/.06)
 const r=y/knee,t=clamp(r-.24)
 const toe=eye*.012*r/(1+r)*t*t*(3-2*t)/(1+100*x)
 return x/(.78+x)+toe
}
