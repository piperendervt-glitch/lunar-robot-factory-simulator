// Cosmetic fittings in the local coordinates of the corresponding parts.
// They follow existing telemetry and never enter the flight/thermal model.
import {cyl as C,box as B,rod as R,lathe,group,loft} from './mesh.mjs'
import {wrap,pipe} from './plant-detail.mjs'

const alloy='bdc4c8',steel='c3c5c1',titanium='989491',seal='292622',graphite='242d38'
const brass='b99f63',silver='d9d7cf',foil='e8aa42'
const sides=[-1,1],origin=[0,0,0],tau=2*Math.PI

// Profile of a turned retaining collar, with the load face and its two
// chamfers on the same 24 chords as the capsule wall.
function collar(z,r,h,c,n=24){
 const a=z-h/2,b=z+h/2,d=h*.23
 lathe([[a,r-.01],[a,r-d],[a+d,r],[b-d,r],[b,r-d],[b,r-.01]],c,n)
}

export function podTrim(){
 // Rolled lips at the shell joints and a separate gasket at the cover.
 for(const z of [.175,.386,.579])for(const s of sides)collar(z+s*.024,.189,.008,steel)
 collar(.615,.181,.011,graphite)
 collar(.624,.178,.009,alloy)
 collar(.677,.134,.012,steel)
 lathe([[.673,.102],[.673,.129],[.681,.129],[.681,.102]],graphite,24)
 collar(.708,.094,.012,seal)
 collar(.734,.08,.008,steel,16)
 lathe([[.736,.064],[.742,.06],[.742,.046],[.736,.044]],titanium,24)
 C(0,0,.739,.043,.006,graphite,24)
 // The six existing vertical reservoirs share a manifold. The release
 // catches sit between the reservoirs, clear of the arms below the deck.
 for(let i=0;i<6;i++)group(origin,i*tau/6,()=>{
  for(const z of [.231,.537]){
   B(.173,0,z,.037,.051,.018,alloy,.006,.003)
   C(.176,0,z,.016,.03,brass,8,.003)
  }
  pipe([[.176,0,.537],[.199,0,.557],[.198,0,.595],[.149,0,.645]],.004,steel)
  group(origin,tau/12,()=>{
   B(.182,0,.603,.019,.046,.07,graphite,.005,.003)
   B(.196,0,.611,.012,.032,.059,steel,.004,.002)
   for(const h of [.59,.631])R([.189,0,h],[.207,0,h],.006,brass,6)
   C(.116,0,.686,.009,.01,titanium,6)
   C(.116,0,.692,.004,.004,seal,6)
   // Return the exposed edges of the removable enamel access panel.
   for(const s of sides)B(.179,s*.032,.48,.006,.006,.126,alloy)
   for(const h of [.423,.539])R([.17,0,h],[.185,0,h],.005,steel,6)
  })
 })
}

export function busTrim(){
 // An insulated jacket held by the oven's existing two compression bands.
 group([0,-.66,0],0,()=>{
  wrap([[.546,.179],[.57,.187],[.647,.186],[.735,.187],[.791,.181],[.805,.178]],30,.006,silver,2,7)
  for(const h of [.48,.54,.808,.868])collar(h,.195,.012,titanium)
  collar(.954,.135,.012,steel)
  for(let i=0;i<10;i++)group(origin,i*tau/10,()=>{
   C(.116,0,.96,.009,.01,titanium,6)
   R([.184,0,.557],[.184,0,.79],.006,brass,6)
  })
  for(const h of [.514,.57]){
   R([-.193,0,h],[-.24,0,h],.022,brass,6)
   R([-.511,0,h],[-.553,0,h],.018,graphite,8)
   R([-.553,-.005,h],[-.553,.027,h],.019,titanium,8)
  }
 })
 for(const s of sides){
  // Return-cradle shoes, tray tie-downs and the two camera bezels.
  B(-.626,.02+s*.194,.414,.12,.043,.048,graphite,.008,.004)
  for(const t of sides)C(-.626+.04*t,.02+s*.194,.44,.011,.011,steel,6)
  B(.5,.261*s,.591,.243,.009,.018,alloy)
  for(const t of sides)R([.5+t*.106,.246*s,.59],[.5+t*.106,.271*s,.59],.01,brass,6)
  const y=.344+s*.08
  R([-.27,y,1.18],[-.257,y,1.18],.049,alloy,16)
  for(const t of sides)B(-.347,y+t*.047,1.245,.124,.012,.014,graphite)
 }
 pipe([[-.322,.34,.58],[-.313,.344,.68],[-.313,.344,1.069],[-.35,.344,1.143]],.008,seal)
 for(const z of [.72,.92,1.08])B(-.328,.344,z,.055,.029,.022,titanium,.005)
}

export function transferTrim(){
 // The existing longitudinal bottles stand proud of the ship's jacket.
 // Leave the central identification band exposed.
 for(const [i,a,b] of [[0,-1.637,-1.218],[1,-1.143,-.693]]){
  wrap([[a,.525],[a+.032,.536],[(a+b)/2,.539],[b-.036,.537],[b,.525]],32,.008,i?silver:foil,2,7*i)
 }
 for(const z of [-1.803,-1.672,-.659,-.453])collar(z,.545,.023,steel,32)
 for(let j=0;j<8;j++)group(origin,tau*j/8,()=>{
  for(const h of [-1.656,-.667]){
   C(.51,0,h,.101,.037,steel,14,.006)
   R([.597,0,h],[.62,0,h],.014,titanium,6)
  }
  group(origin,tau/16,()=>{
   R([.538,0,-1.78],[.538,0,-.465],.012,alloy,8)
   for(const h of [-1.665,-1.18,-.66])B(.544,0,h,.04,.086,.036,graphite,.008)
  })
  R([.123,0,-2.226],[.265,0,-2.678],.008,brass,6)
 })
 collar(-2.682,.278,.021,steel)
 collar(-2.199,.234,.023,titanium)
}

export function wheelTrim(){
 for(const s of sides){
  const axle=(x,z,y,a,r,c,n)=>R([x,y*s,z],[x,a*s,z],r,c,n)
  axle(0,0,.046,.052,.043,titanium,14)
  axle(0,0,.052,.058,.02,steel,10)
  axle(0,0,.058,.061,.011,seal,6)
  for(let i=0;i<6;i++)axle(.032*Math.cos(tau*i/6),.032*Math.sin(tau*i/6),.051,.056,.004,brass,6)
 }
}

// Keep the payload attached to the scoop throughout its three stages.
// Irregular fracture planes replace the seven identical pentagonal plugs.
export function chips(){
 for(let j=0;j<7;j++){
  const centre=[.023*Math.cos(j*5),.041*(j-3),.008*Math.sin(j)]
  group(centre,1.9*j,()=>{
   const section=(r,h)=>Array.from({length:6},(_,k)=>{
    const a=tau*k/6,s=r*(1+.16*Math.sin(2*a+j))
    return [s*Math.cos(a),s*Math.sin(a),h+s*.27*Math.cos(a+.6*j)]
   })
   loft([section(.016,-.018),section(.025,0),section(.012,.017)],['504949','413f3c','4b4642'][j%3])
  })
 }
}
