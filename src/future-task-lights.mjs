// Electrical schedule for the completed tour only. Shared with the
// illuminance volume and the offline estimate. Coordinates in metres.
const both=[-1,1]
export const jigs=[[1.7,-10],[2.5,4],[0,20],[.78,75]]
export const serviceRows=Array.from({length:14},(_,j)=>7*j-46)
// Shared by the bake and the actual brackets and diffusers. Each end
// bracket follows the curved shell, 6.9 m from the next along the arc.
export const hallEnd=Array.from({length:6},(_,j)=>{
 const a=(j-2.5)*.54,u=Math.sin(a),v=Math.cos(a)
 return {x:12.8*u,y:30+12.8*v,u,v}
})
export const bayRows=Array.from({length:25},(_,j)=>7*(j-12))
export const eaves=[3.5,10.5,17.5,24.5,31.5]
const ends=5.37
// The last module of a 32-cell linear optic feeds the outward prism.
// Hall: a 6 degree half-width and the rake of the end lens over the case.
const aisleGuide=[[0,-1,-.31/2.994,128,-1.482]]
// The works prism divides that cell equally between the inspection
// lamp's target and its reflection across the loading lane. The two
// 3 degree half-width lobes pick out the running gear on either side.
export const inspectionFoot=[-11,146,.3]
function bridgeGuide(x,y,z){
 const [a,b,c]=inspectionFoot
 return both.map(s=>[s*a-x,b-y,c-z,512,0])
}
export function roomBeams(lamp){
 const [x,y,z,a,b,c,k,n,guide]=lamp
 if(!guide)return [lamp]
 return [[x,y,z,a,b,c,k*31/32,n],
  ...guide.map(([u,v,w,m,dy])=>[x,y+dy,z,u,v,w,k/(32*guide.length),m])]
}
// x,y,z, axis towards the lit area, electrical kW, cosine exponent.
// The gantries and the two close inspection floods use live spots.
function sources(hall){
 const lights=[]
 if(hall)for(const {x,y,u,v} of hallEnd){
  // Broad forward and upward lobes for the end of the runway. The
  // opposite heads on the same bracket graze down the curved wall.
  lights.push([x,y,16.17,.29*u,.29*v,1,.24,2])
  lights.push([x,y,15.73,.96*u,.96*v,-1,.42,4])
 }
 for(const s of both){
  if(hall){
   for(const y of serviceRows)lights.push([s*6.36,y,10.27,-s*.28,0,-1,.16,6,aisleGuide])
   for(let i=-5;i<=5;i++){
    lights.push([s*14.41,i*ends,14.91,-s*.54,0,-1,.12,4])
    lights.push([s*15.61,i*ends,5.19,-s*.48,0,-1,.024,3])
    // Light the vault from the fixed runway, clear of the travelling crane.
    if(!(i%2))lights.push([s*15.37,i*ends,16.27,-s*.81,0,1,.96,3])
   }
   // Central heads light the inspection face of the drum, outer
   // pair covers the traffic lane under the lintel.
   lights.push([s*3.462,-54.97,12.61,-s*3.462,15,-5,.42,6])
   lights.push([s*7.251,-54.97,12.61,0,.18,-1,.12,5])
   continue
  }
  for(const [i,y] of bayRows.entries()){
   // Aim alternating service bays down the centre of the traffic
   // lane to light the path from the rear jigs to the exit.
   lights.push([s*10.68,y,16.36,-s*.63,i%2?.41:-.22,-1,.18,9,bridgeGuide(s*10.68,y,16.36)])
   lights.push([s*31.94,y,11.52,-s*.73,0,-1,.16,5,bridgeGuide(s*31.94,y,11.52)])
   lights.push([s*21,y,20.12,0,0,-1,.24,6,bridgeGuide(s*21,y,20.12)])
   // A wide reflector mounted beside each pendant picks out the
   // underside of the roof and the next set of transverse stiffeners.
   lights.push([s*20.43,y,20.83,-s*.54,-.55,1,.06,1])
   // Cross-light the moving hoist and the sunbreak from alternate
   // brackets. Angle the hoist beams along the runway towards the load.
   if(!(i%2)){
    lights.push([s*9.91,y,16.13,-s*9.91,-6,1.1,.18,7])
    lights.push([s*29.79,y,11.44,s*2.21,-5,8.56,.1,4])
   }
  }
  // Paired work lights on the jigs, facing the actual frame being built.
  for(const [x,y] of jigs)lights.push([s*4.824,y+s*4.971,6.88,x-s*4.824,-s*4.971,-5.5,.095,8])
  // Outriggers on the front portals wash the nameplates and the truss.
  for(const x of eaves){
   lights.push([x*s,93.5,18.5,0,-4,4,.1,4])
   // The lower heads cross-light the arriving loads and the front
   // faces of the two machine shops from beyond the roof line.
   lights.push([x*s,93.5,17.84,-s*4,-14,-9,.15,4])
   lights.push([x*s,93.5,16.68,-s*2,-17,-15,.12,4])
  }
  lights.push([10.5*s,93.5,18.98,-s*9,-5,4.5,.15,5])
  lights.push([10.68*s,90.8,12.3,-s,-.38,-1.04,.12,5])
 }
 return lights
}
export const worksLamps=sources(false),hallLamps=sources(true)
// The five 600 W heads in each handling bay replace a 2 kW circuit.
export const shedWatts=600
export const efficiency=150000 // lm/kW
// Separate circuits in occupied ends and the existing observation
// cabins only. Each window sees part of one work light through the
// baffle, a diffuser and the coated pressure pane.
export const roomOptics={
 window:{watts:90,share:.32,w:1.02,h:.54},
 entry:{watts:12,share:.48,w:.34,h:.12}
}
export const paneCd=({watts,share,w,h})=>watts*efficiency*.001*share/(Math.PI*w*h)
export const cabin=q=>q.tier>1&&!q.hangar&&q.height>=16
export function occupiedKW(p){
 const rooms=(p.homes||[]).filter(q=>!q.building).length+(p.terraces||[]).filter(cabin).length
 return rooms*(6*roomOptics.window.watts+roomOptics.entry.watts)/1000
}
// Seven projectors on cantilever arms outside the hall. The sign is
// beyond the volume's near plane, so evaluate their lobes on the enamel.
export const hallSignLamps=Array.from({length:7},(_,i)=>[2*(i-3),-4.10,13.20,0,1,1,.64,5])

// Separate inspection optics built into the fixed brackets, travelling
// cranes, loading apron and machinery status lights. Watts per head.
export const auxiliary={jig:60,bridge:110,inspection:30000,hall:160,crane:120}
const rated=lamps=>lamps.reduce((p,lamp)=>p+lamp[6],0)
export const workKW=rated(worksLamps)+(2*(auxiliary.jig+auxiliary.bridge+auxiliary.inspection)+35*100)/1000
export const hallKW=rated(hallLamps)+(2*(auxiliary.hall+auxiliary.crane)+6*100)/1000
