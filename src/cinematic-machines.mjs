// The moon base camera has a 37 degree vertical field at normal zoom.
// Distances below are visual LOD assumptions in metres. Zero selects
// the original cuts, including their original VR and tour thresholds.
import {lensScale} from './cinematic-flight.mjs'
import {box as B,cyl as C,rod as R,group,lathe} from './mesh.mjs'

export const machineOptics=fov=>Math.max(.25,lensScale(fov))

// Keep the three pre-existing mesh keys. At 1080p with the normal lens
// a 45 mm vehicle rail spans 2.1 pixels at a distance of 34 metres.
// Extend close range more than far range so a zoom does not promote the
// entire distant plant. Preserve the respective entry and exit margins.
export function machineLevel(d,scale,near,far,previous){
 if(d*scale<near+(previous===2?near*.115:0))return 2
 return d*Math.sqrt(scale)<far+(previous?far*.09:0)?1:0
}

// Physical details for locally made replacements. Earth equipment uses
// its own photographed geometry and its own fixed visibility attribute.
// All dimensions are illustrative within the existing joint clearances.
const both=[-1,1],alloy='989491',steel='c3c5c1',iron='586574',dark='242d38'
export function localFittings(kind){
 if(kind==='builder'){
  // Retainers at the rotating shoulder. The motor feeds pass beneath
  // the flange, staying above the crossing gear.
  for(let i=0;i<12;i++)group([0,0,0],i*Math.PI/6,()=>C(.153,0,.292,.009,.012,steel,6))
  for(const s of both){
   for(let j=0;j<6;j++)B(-.19,(.172+j*.023)*s,.334,.114,.008,.008,iron)
   B(.225,.29*s,.298,.09,.054,.011,dark,.004)
   R([.225,.29*s,.301],[.225,.19*s,.301],.008,alloy,8)
   R([.225,.19*s,.301],[.122,.102*s,.265],.008,alloy,8)
  }
  return
 }
 // Removable ceramic side shields behind the bin, latched between
 // the existing upright straps. The rocker plates still move outside.
 for(const s of both){
  for(const [x,w] of [[-.302,.141],[-.018,.341],[.278,.168]]){
   B(x,.355*s,.442,w,.01,.111,iron,.004)
   B(x,.36*s,.442,w-.014,.006,.098,'d0c1aa',.002)
   B(x,.363*s,.469,.052,.005,.02,dark)
   B(x,.366*s,.469,.031,.004,.009,steel)
  }
  // Tube clamps and mounting feet on the two existing mast braces.
  const x=.231+s*.144
  R([x,.292,.555],[x-.015*s,.292,.598],.015,iron,10)
  C(x,.292,.581,.022,.012,steel,10)
 }
 for(const z of [.718,.856,.952]){
  C(.231,.293,z,.032,.018,iron,14)
  B(.207,.292,z,.064,.018,.011,steel)
 }
}

export function wheelFittings(){
 // Rolled edges on the circular hub, lock screws inside the two caps.
 // Leave the spring webs, soil contact and tooth radius untouched.
 for(const s of both){
  lathe([[.056,.039],[.057,.042],[.061,.042],[.063,.034],[.058,.034]]
   .map(([z,r])=>[s*z,r]),alloy,24,0,s*2*Math.PI)
  for(let i=0;i<6;i++)group([0,0,0],(i+.5)*Math.PI/3,()=>{
   C(.033,0,s*.06,.004,.006,dark,6)
   C(.033,0,s*.063,.003,.002,steel,6)
  })
 }
}
