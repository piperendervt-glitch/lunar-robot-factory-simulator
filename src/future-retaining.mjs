// Retaining buildings on the surveyed benches. All geometry is static
// in the survey frame. The moving train and the viewpoint are independent.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt} from './mesh.mjs'
import {solarBox} from './future-batches.mjs'
import {wallRuns} from './future-wall-cut.mjs'
import {processing} from './future-processing.mjs'
import {skyline} from './future-skyline.mjs'
import {SENSOR} from './exposure.mjs'
import {terracePower,solarJoists} from './future-solar.mjs'
import {facades} from './future-facade.mjs'
import {returnSpans,returnStock} from './future-returns.mjs'
import {hangars,loadingBay} from './future-hangars.mjs'
import {solarShader} from './shadows.mjs'
import {serviceCourt,shelfLevels,envelope,serviceRows,inspection,inspectionRows,compressorLights} from './future-terraces.mjs'
import {profileEdges,structuralFinish} from './future-cladding.mjs'
import {laneLights} from './future-lane-lights.mjs'
import {occupied,lampScale,garageRoof,serviceDeck,screenFittings,roofService} from './future-service-detail.mjs'
import {cargoPallet} from './future-airlock.mjs'
import {futureGround} from './future-plan.mjs'
import {roomOptics} from './future-task-lights.mjs'
import {panels,diffuser} from './future-emitters.mjs'

const iron='505354',steel='989491',aluminium='a3acb8',soot='353738',dust='5d5c57'
// Facing blocks and removable, paint-coated spandrels. These values
// decode in pack() to 0.10–0.12 and 0.30–0.48 respectively.
const cast=['5e5b56','999d9c','5a5956','aba798','605e59','b3b3ad']
const both=[-1,1]

const front=q=>q.y-q.length/2
export function bays(plan){
 const rows=[]
 let seed=40741
 const sample=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 for(const q of plan.terraces)for(let x=q.x-q.width/2+3;x<q.x+q.width/2;x+=6){
  const i=rows.length,open=sample()
  rows.push({q,x,y:front(q),z:q.z,i,h:q.height,d:q.length,
   lift:q.tier===1?(x===685||x===607?5:open<.47?0:open<.71?sample()*3.6+.2:5):0,
   panel:sample(),lights:sample(),kit:sample()})
 }
 for(const bay of rows)if(bay.q.tier===1&&[448,516,578].includes(bay.x)){bay.lift=5;bay.kit=.4}
 for(const bay of rows)bay.available=bay.lift===5&&bay.kit<.65&&bay.x!==685
 return rows
}
function joinHall(){
 // South cap of the hall, with a service passage at each springing.
 for(const s of both){
  for(let i=0;i<6;i++){
   const y=-2095.9+i*2,w=24.45-Math.sqrt(23**2-(y+2083)**2)
   B(640+s*(24-w/2),y,-193.2,w,2.01,13.25,dust)
  }
  B(640+s*21.5,-2097,-188.13,5.45,.54,3.26,iron)
  B(640+s*21.5,-2097.38,-186.59,5.7,1.5,.49,aluminium)
  // Distribution headers turn through the wall at the springing.
  for(const level of [-191.56,-188.64,-187.68]){
   R([640+s*17,-2098,level],[640+s*24,-2098,level],.26,steel,7)
   for(const d of [17.2,20.46,23.76])
    R([640+s*(d-.1),-2098,level],[640+s*(d+.1),-2098,level],.344,iron,7)
  }
  // Feed and return follow the curvature of the shell. Leave both the
  // entrance and the overhead door guides clear at the inner ends.
  for(let i=1;i<7;i++){
   const a=s*(.559+.132*i)
   group([640,-2083,-192.5],a,()=>{
    for(const level of [2.95,8.52]){
     B(0,-23.91,level,3.32,2.05,.32,iron)
     B(0,-24.94,level+.13,3.32,.24,.19,steel)
     for(const t of [.59,1.14])B(0,-24.84,level+t,3.32,.084,.078,steel)
     B(-1.57,-24.84,level+.66,.11,.11,1.17,iron)
     R([-1.56,-24.83,level-.17],[-1.56,-22.93,level-1.75],.119,dust,5)
     for(const j of [0,1]){
      const t=level+.51+j*.73
      R([-1.62,-23.71,t],[1.62,-23.71,t],.314,j?steel:iron,8)
     }
     B(1.36,-23.73,level+.84,.2,.82,1.44,dust)
    }
    if((i+(s>0?1:0))%3!==2){
     B(0,-23.6,6.41,3.14,1.27,2.52,soot)
     for(let j=0;j<4;j++)B(0,-24.34,5.49+j*.55,3.09,.57,.156,j===3?steel:dust)
    }
   })
  }
 }
}
// Thermal baffles stand clear of the manifolds. These also protect
// the maintenance doors against grains swept up during loading.
function omitShelf(q,j){
 return (Math.floor(q.x/3)+j)%3===1||(q.hangar&&j===3)
}
function baffles(q,bottom){
 const {x,z,width:w}=q,a=front(q),end=x+w/2
 const n=Math.floor(bottom/8),rise=bottom/n
 // Side screens on the heat exchangers. The low sun enters under a
 // horizontal canopy, so the headers need a vertical shade on the east.
 if(q.tier===2){
  for(const s of both){
   const u=x+w*(s<0?-.13:.42),depth=s<0?5.73:7.64
   const lo=z+bottom*(s<0?.12:.21),hi=z+bottom-(s<0?8.3:.7)
   if(hi-lo<7)continue
   B(u,a-depth/2,(hi+lo)/2,.59,depth,hi-lo,iron)
   B(u,a-depth,(hi+lo)/2,.76,.72,hi-lo,'424341')
   if(s>0&&(q.x===408||q.x===471))screenFittings(u,a-depth*.54,lo,hi-lo)
   for(let j=0;j<2;j++){
    const line=a-depth*(.24+.45*j)
    C(u+.537,line,(hi+lo)/2,.151,hi-lo-.32,j?iron:steel,7)
    for(let v=lo+.91;v<hi;v+=5.3){
     C(u+.537,line,v,.19,.164,iron,7)
     B(u+.37,line,v,.238,.49,.29,steel)
    }
   }
   for(let v=lo+.6;v<hi;v+=5.3){
    B(u,a-depth/2,v,.86,depth+.29,.24,dust)
    B(u,a-depth-.33,v,.92,.16,.31,steel)
   }
   R([u,a-depth,lo],[u,a,lo-3.3],.28,iron,6)
  }
 }
 for(let j=0;j<n;j++){
  if(omitShelf(q,j))continue
  const level=z+bottom-(j+.4)*rise+1.85
  const depth=1.83+((x+7*j)%4)*.44
  const width=w*(.34+.078*((x+j)%4))
  const u=x+((x+j)%2?1:-1)*(w/2-width/2-4.4)
  B(u,a-depth,level,width,.74,2.97,soot)
  B(u,a-depth-1.05,level+1.42,width+.6,2.49,.38,steel)
  for(const s of both){
   B(u+s*width*.493,a-depth-.78,level,.32,1.38,3.09,dust)
   R([u+s*width*.45,a-depth-.18,level-.9],[u+s*width*.45,a-depth-2.03,level+1.24],.126,iron,5)
  }
  for(let k=0;k<4;k++)
   B(u,a-depth-.71,level-1.14+k*.621,width-.44,.74,.178,k===1?'7e796c':'474a49')
  if(j%2===1){
   const reach=q.length*.56
   B(end+.81,a+reach/2,level,1.8,reach,2.67,iron)
   B(end+1.04,a+reach/2,level+1.42,2.25,reach+.57,.44,steel)
   for(const t of [-.81,.08,.97])B(end+1.76,a+reach/2,level+t,.68,reach,.22,dust)
  }
 }
}
// The main spans are unpressurised. Only short volumes such as the
// observation gallery project in front of the broad plate field.
function industrial(q){
 const {x,y,z,width:w,length:d,height:h,tier,extra=0}=q
 const a=front(q),roof=z+h
 // Recess the service deck behind the eave, alternate the side
 // of the lift shaft and let it shade the equipment behind it.
 const reach=1.65+(x%5)*1.13
 const service=roof-Math.min(8.64,h*.39)
 const sign=x%4>1?1:-1
 const spine=x+sign*(.5*w-2.32)
 const inset=serviceCourt(q)
 const tile=cast[x%6]
 if(!inset)B(x,y,z+h*.5,w,d,h,tile)
 else{
  const {depth,low,high,width}=inset
  const span=high-low,mid=z+(low+high)/2
  B(x,y,z+low/2,w,d,low,tile)
  B(x,y,z+(h+high)/2,w,d,h-high,tile)
  B(x,y+depth/2,mid,w,d-depth,span,tile)
  for(const s of both){
   B(x+s*(w+width)/4,a+depth/2,mid,(w-width)/2,depth,span,tile)
   for(let i=0;i<3;i++){
    const u=x+s*(width/2-1.41),v=a+1.56+i*1.34
    R([u,v,z+low],[u,v,z+high],.44,i===0?steel:iron,12)
    for(let level=low+1;level<high;level+=5.4){
     C(u,v,z+level,.54,.22,iron,12)
     B(u+s*.79,v,z+level,1.38,.52,.35,iron)
     for(const t of both)B(u+s*(.68+t*.27),v-.3,z+level,.093,.09,.093,steel)
    }
   }
  }
  const lift=low+span*.52
  B(x,a+depth/2,z+lift,width,depth,.62,iron)
  B(x,a+.15,z+lift+.25,width,.69,.51,steel)
  // Header connections lie behind the service walk. Set the chain
  // block off-centre so the operator can still use the inspection deck.
  const deck=z+high-6.4
  B(x,a+4,deck,width,1.86,.22,steel)
  for(let i=-4;i<=4;i++)B(x+i*2,a+3.12,deck+.59,.072,.072,1.19,iron)
  for(const h of [.59,1.17])B(x,a+3.12,deck+h,width,.078,.076,steel)
  for(let i=0;i<5;i++){
   const v=deck+1.86+.57*i,t=a+depth-1.5
   R([x-9,t,v],[x+9,t,v],.225,i===1?'654228':steel,9)
   for(const s of [-6,-2,5])R([x+s,t,v],[x+s+.19,t,v],.282,iron,9)
  }
  B(x,a+2,z+high-.44,width,.68,.8,iron)
  B(x+2,a+2,z+high-1.12,2.47,1.39,.76,'82471d')
  for(const s of both){
   R([x+2+s*.74,a+2,z+high-1.32],[x+2+s*1.13,a+2,deck-2.31],.048,steel,6)
   B(x+2+s*1.13,a+2,deck-2.77,.16,1.91,1.89,iron)
  }
  B(x+2,a+2,deck-2.77,3.18,1.84,1.78,'414840')
  for(let j=-2;j<=2;j++){
   B(x+j*3.11,a+depth-2.33,z+low+2.35,2.69,3.86,4.66,iron)
   for(let k=0;k<5;k++)B(x+j*3.11,a+depth-4.32,z+low+.71+k*.8,2.37,.44,.26,dust)
  }
 }
 B(x,a-.45,roof-.52,w,1.04,.92,dust)
 B(x,a-.21,roof-.052,w+.08,1.47,.104,steel)
 for(const [v,length,offset] of [[service,w,reach],[z+h*.38,w*.78,1.54]]){
  B(x,a-offset/2,v,length,offset,.34,iron)
  B(x,a-offset,v+.19,length,.24,.19,steel)
  for(const dz of [.44,1.1])B(x,a-offset,v+dz,length,.083,.073,steel)
  const n=Math.ceil(length/4.5)
  for(let k=0;k<=n;k++)B(x+length*(k/n-.5),a-offset,v+.63,.1,.13,1.09,iron)
 }
 if(h>15){
  serviceDeck(q)
  B(spine,a-reach*.54,z+h*.48,3.93,reach*1.12,h*.96,'8a949d')
  B(spine,a-1.12*reach,z+h*.48,2.15,.4,h*.96,soot)
  for(const s of both){
   B(spine+s*1.28,a-reach*1.16,z+h*.48,.22,.69,h*.96,steel)
   B(spine+s*1.84,a-reach*1.14,z+h*.48,.68,.39,h*.96,dust)
  }
  B(spine,a-1.15*reach,service-1.68,3.56,2.72,3.34,dust)
  B(spine,a-1.15*reach-1.46,service-2.31,3.48,.34,.45,'995124')
  // Longitudinal heat loops and a common vertical chase.
  for(let k=0;k<4;k++){
   const u=x-sign*(.5*w-2.14-k*.58)
   const shade=k%2?iron:k===0?steel:'b9b9b3'
   R([u,a-.49,z],[u,a-.49,roof-.88],.224,shade,7)
   R([x-.5*w,a-1.14,service+1.55+k*.54],[x+.5*w,a-1.14,service+1.55+k*.54],.218,shade,6)
  }
  for(let i=1;i<6;i++)B(x-sign*(.5*w-3),a-.51,z+i*h/6,3.5,1.13,.28,iron)
  const u=x-w*.13*sign
  B(u,a-1.26,service+4.19,w*.52,3.78,1.54,iron)
  B(u,a-1.34,service+5.08,w*.52+.42,3.98,.3,steel)
  // A jib hinged to the service level lifts pumps up to the catwalk.
  R([spine,a,roof-1.4],[spine-3*sign,a-7,service+3.1],.17,iron,6)
  R([spine,a,service+3.1],[spine-3*sign,a-7,service+3.1],.34,'9b451c',6)
  R([spine-3*sign,a-7,service+3.1],[spine-3*sign,a-7,service-1.56],.058,iron,5)
 }
 if(extra>1.8&&tier===2){
  const n=Math.max(3,Math.floor(w/3.5))
  for(let j=0;j<n;j++){
   tilt([x+(j-(n-1)/2)*2.03,a+5.2,roof],-.25,()=>{
    B(0,0,extra*.48,1.87,.38,extra*.96,iron)
    B(0,-.2,extra*.48,1.62,.08,extra*.78,'293236')
   })
  }
 }
}
function observation(plan,kit){
 const windows=kit.mesh(()=>{
  for(const q of plan.terraces){
   const court=serviceCourt(q)
   if(court)for(const s of [-1,0,1])B(q.x+s*6,front(q)+court.depth-2,q.z+court.high-.83,1.4,.47,.19,'ffebcb')
  }
  occupied(plan,true)
 },false)
 const {position:p,color:c}=windows.geometry.attributes
 const n=lampScale(roomOptics.window),m=lampScale(roomOptics.entry)
 // Each lens is one outward-facing quad, with no luminous sides.
 for(let i=0;i<c.count;i+=6){
  if(c.getZ(i)>.4)continue // original service court strips
  const k=p.getZ(i+2)-p.getZ(i)>.2?n:m
  for(let j=i;j<i+6;j++)c.setXYZ(j,k*c.getX(j),k*c.getY(j),k*c.getZ(j))
 }
 windows.name='observation-slits'
 windows.material=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color().setScalar(1260*SENSOR/136000)})
 windows.castShadow=windows.receiveShadow=false
 return windows
}
function tankFarm(plan){
 for(const q of plan.terraceTanks||[]){
  const {x,y,z,width:w,height:h,length:d}=q
  const n=q.count,pitch=w/n,r=q.radius
  B(x,y,z-1.2,w,d,2.4,dust)
  for(let j=0;j<n;j++){
   const u=x+(j-(n-1)/2)*pitch
   C(u,y,z+h*.46,r,h*.91,j%3===0?steel:dust,14,Math.min(r*.38,h*.22))
   for(const f of [.24,.69])C(u,y,z+h*f,r+.05,.143,iron,14)
   C(u,y,z+h*.94,r*.27,h*.12,iron,8)
   R([u,y-r,z+.2],[u,y-r,z+h*.81],.134,steel,7)
   R([u,y-r,z+h*.81],[u,y,z+h*.81],.134,steel,7)
  }
  for(let j=0;j<2;j++)R([x-w/2,y-r-.24,z+.52+j*.37],[x+w/2,y-r-.24,z+.52+j*.37],.15,j?steel:iron,6)
 }
}
// Sun shields on the exposed return. Leave a passage between the
// pipe shoes and the back of each shield for inspection and repair.
function pipeChase(q,neighbor){
 const w=q.width,a=front(q),side=q.x+w/2
 const span=neighbor?front(neighbor)-a:q.length
 const short=span>=6||!neighbor
 const d=short?Math.min(q.length,span):q.length,b=a+d
 const z=short?q.z:Math.max(q.z,neighbor.z+neighbor.height+1)
 const h=q.z+q.height-z
 if(h<6)return
 const rise=h/Math.max(2,Math.round(h/7.5))
 const offset=(q.x%5)*.031
 const lines=q.hangar?4:3
 for(let j=0;j<lines;j++){
  const v=a+d*(q.hangar?.72:.38)+j*.63
  C(side+.68,v,z+h*.48,.238,h*.94,j%3?iron:steel,8)
  for(let t=1;t<h*.94;t+=5.73){
   C(side+.68,v,z+t,.295,.16,dust,8)
   B(side+.28,v,z+t,.47,.22,.22,iron)
  }
 }
 for(let k=0;k<h/rise;k++){
  const level=z+k*rise
  const reach=1.2+.63*((q.x+k)%4)
  const v=a+.37*d
  B(side+.51,v,level+.16,.91,.72*d,.31,iron)
  B(side+.95,v,level+.42,.14,.72*d,.26,steel)
  const shift=(q.x+k)%3===2?3.64:1.23
  B(side+reach/2,a+shift,level+rise*.5,reach,.23,rise,iron)
  B(side+reach,a+shift,level+rise*.51,.22,.36,rise*.95,dust)
  for(let i=0;i<3;i++){
   const u=level+.93+i*.51
   R([side+.43,a,u],[side+.43,b,u],.164,i===2?'7c786f':steel,7)
   for(let t=2.1+offset;t<d;t+=4.91)R([side+.43,a+t,u],[side+.43,a+t+.17,u],.206,iron,7)
  }
  // Edge lips of the staggered cooling panels cast shadows across
  // the next panel at low solar elevations.
  if((q.x+k)%3!==1){
   const y=a+d*.61
   B(side+.38,y,level+rise*.58,.57,d*.35,rise*.46,iron)
   for(let j=-2;j<=2;j++)B(side+.74,y,level+rise*.58+j*.66,.58,d*.35+.11,.16,steel)
  }
 }
}
function inspectionRails(plan,lit){
 for(const {x,y,z,n,span,yaw=0,watts} of serviceRows(plan)){
  group([x,y,z],yaw,()=>rail(n,span,yaw,watts))
 }
 function rail(n,span,yaw,watts){
  const doors=span===6
  if(!doors&&!lit){
   // Cantilevers meet the printed spring line. Keep the swept width
   // of the vehicle opening clear, including all grab-rail stanchions.
   B(5,.94,.235,14.4,1.92,.18,iron)
   for(const h of [.83,1.37])B(5,0,h,14.4,.078,.08,steel)
   for(let j=0;j<7;j++)B(-2+j*2.33,0,.82,.085,.1,1.13,iron)
   for(const d of [1.4,8.6]){
    B(d,1.7,.01,.18,3.54,.29,steel)
    R([d,.21,.06],[d,3.23,-1.13],.099,iron,7)
   }
   for(const h of [.56,1.14])R([-2,1.22,h],[12,1.22,h],.17,steel,8)
  }
  for(let j=0;j<n;j++){
   const u=j*span,w=doors?3.64:2.17
   if(!lit){
    B(u,0,.104,w+.22,.52,.199,iron)
    if(doors){
     B(u,.81,3.08,2.61,.31,.14,steel)
     for(const s of both)B(u+s*1.23,.81,2.63,.11,.14,.91,iron)
    }else{
     // Raise the inspection bar above the rail to see the far
     // surfaces of the lines without looking into the doorway.
     for(const side of both)B(u+side,0,2.22,.089,.16,2.19,steel)
     B(u,0,3.42,w+.18,.37,.39,iron)
    }
   }else{
    lit(u,0,0,w,.409,.036,diffuser([0,0,-1],watts*120))
    if(doors)lit(u,.81,2.99,2.32,.193,.049,diffuser([0,0,-1],225*120,0xffe4bf))
    else lit(u,.24,3.42,w,.131,.226,diffuser([-Math.sin(yaw),Math.cos(yaw),0],1300*120,0xfff6ea))
   }
  }
 }
}
function structure(plan,cells){
 occupied(plan,false)
 // Reuse the lock's strapped loads on the edges of the apron, off
 // the central ramp and between the swept paths into the garage.
 for(const [x,y,n] of [[663,-2101.5,2],[663,-2102.74,1],[676,-2101.68,2],[676,-2102.74,1],[689,-2099.6,2],[689,-2100.8,2]]){
  const slope=Math.atan(futureGround(x,y+.5)-futureGround(x,y-.5))
  tilt([x,y,futureGround(x,y)-.041],slope,()=>cargoPallet(0,0,1,n))
 }
 inspectionRails(plan,false)
 for(const {x,y,z} of compressorLights(plan.terraces)){
  B(x,y,z+.396,3.46,.79,.27,iron)
  B(x,y+.34,z+.13,3.36,.105,.28,steel)
 }
 for(const {x,y,z,reach,count,foot} of inspectionRows(plan.terraces)){
  for(let i=0;i<count;i++){
   const u=x+6*i
   if(foot){
    B(u,y-reach,z-.448,3.46,.79,.203,iron)
    for(const side of both)B(u+1.41*side,y-reach/2,z-.322,.135,reach+.2,.183,steel)
    continue
   }
   B(u,y-reach,z-.448,2.41,.52,.203,iron)
   B(u,y-1.1*reach,z+1.47,2.41,.17,.28,iron)
  }
 }
 processing(plan)
 laneLights(plan,false)
 solarJoists(plan.terraceSolar)
 for(const q of plan.terraces){
  const {x,y,z,width:w,length:d,height:h,tier}=q
  const a=front(q),roof=z+h
  B(x,y,z-4.12,w,d,8.21,dust)
  if(tier>1&&h>=20)roofService(q)
  B(x,y,z-.21,w,d+.35,.42,'807e77')
  B(x,a-.46,z-1.34,w+1,.94,2.6,'756e66')
  if(tier>1&&h>15)
   pipeChase(envelope(q),plan.terraces.find(r=>r.tier===tier&&r.x-r.width/2===x+w/2))
  // Work levels below the suspended loading floor. No backing plates
  // in front of the clear opening or the two travel rails.
  if(h>=35){
   const bottom=h-(loadingBay(q)?23:12)
   baffles(q,bottom)
   for(const {z:landing,reach:shelf} of shelfLevels(q)){
    B(x,a-.54*shelf,landing,w,1.16*shelf,.69,iron)
    B(x,a-1.13*shelf,landing+.28,w,.33,.28,steel)
    for(const t of [.82,1.47])B(x,a-1.1*shelf,landing+t,w,.081,.083,steel)
    for(let k=0;k<w;k+=3){
     B(x-w/2+k+.25,a-1.1*shelf,landing+.86,.098,.115,1.31,iron)
     if(k%6===0){
      const u=x-w/2+k+.27
      R([u,a,landing-2.56],[u,a-shelf,landing],.16,steel,6)
      B(u,a-.159,landing-2.52,.51,.16,.93,iron)
      for(const t of both)B(u,a-.27,landing-2.52+t*.33,.14,.11,.12,steel)
     }
    }
    for(let k=0;k<3;k++){
     const u=a-1.3,ln=landing+1.15+k*.84
     R([x-w/2,u,ln],[x+w/2,u,ln],.352,k===0?steel:dust,7)
    }
   }
  }
  if(tier>1&&h>14){
   const period=3*(2+x%2)
   for(let i=1;i*period<w;i++){
    const u=x-w*.5+period*i
    const bottom=z+(i%2?1.47:4.11),top=roof-(q.hangar?23.8:9)
    if(top-bottom<5||serviceCourt(q)&&Math.abs(x-u)<10)continue
    // The side of a deep web needs stiffeners as well as end flanges.
    const stand=1.13+(i%3)*1.2
    if(stand>2){
     B(u+.142,a-stand*.57,(top+bottom)/2,.175,.235,top-bottom,steel)
     for(let t=bottom+1.01;t<top;t+=3.4){
      B(u+.14,a-stand*.81,t,.166,.82,.57,iron)
      B(u+.238,a-stand*.81,t,.091,.69,.32,(t-bottom<2)?'80502e':dust)
     }
    }
    B(u,a-stand/2,(top+bottom)/2,.185,stand,top-bottom,iron)
    B(u,a-stand,(top+bottom)/2,.36,.327,top-bottom,dust)
    for(let v=bottom+.55;v<top;v+=3.4){
     B(u,a-stand*.52,v,.58,stand+.48,.136,steel)
     B(u+.29,a-stand,v,.15,.27,.28,iron)
    }
   }
  }
  if(loadingBay(q))continue
  if(tier!==1){industrial(envelope(q));continue}
  garageRoof(q)
  B(x,a+d-.30,z+h*.5,w,.6,h,dust)
  B(x,y,roof-.25,w,d,.5,cast[Math.floor(x)%6])
  // Shallow laps in the pressure-free garage roof retain a line
  // of dust on the uphill lip. Keep the inspection strip clear.
  const courses=Math.ceil(d/2.8),pitch=d/courses
  for(let j=0;j<courses;j++){
   const line=a+(j+.5)*pitch
   for(let k=0;k<w/6;k++){
    const u=x+.5*(6-w)+6*k
    const lot=(k+3*j+Math.floor(x))%4
    const tint=['989491','9a9992','5e5b56','8a949d'][lot]
    tilt([u,line,roof],(.2+.1*lot)*Math.PI/180,()=>{
     B(0,0,-.035,5.974,pitch-.02,.097,tint)
     B(0,.5*pitch-.041,.02,5.98,.08,.06,'77736b')
    })
   }
  }
  for(let j=1;j<w;j+=.74){
   const u=x-w/2+j,v=a+2.71+.24*Math.sin(j*.46)+(Math.floor(j/.74)%2?.12:-.12)
   B(u,v,roof+.019,.297,.143,.019,'4a4944')
  }
  B(x,y,z+(h+5.04)/2,w,d-.12,h-5.04,iron)
  B(x,a-.13,z+5.39,w,.88,.74,dust)
  B(x,a-.71,z+5.86,w+.14,1.82,.25,steel)
  // External distribution tray at lintel height. Its soffit stays
  // above the swept height of a five metre shutter.
  B(x,a-1.13,z+6.01,w,2.58,.28,iron)
  B(x,a-2.39,z+6.03,w,.29,.21,'8b877f')
  for(const j of [0,1]){
   const t=z+6.34+j*.412
   R([x-w/2,a-1.9,t],[x+w/2,a-1.9,t],.192,j?'7e827d':iron,7)
  }
 }
 for(const {q,x,y,z,h,d,lift,i} of cells)if(q.tier===1){
  for(const s of both)B(x+2.75*s,y+d/2,z+2.54,.5,d,5.12,cast[i%6])
  if(lift<5)B(x,y+.38,z+2.5+lift/2,5,.16,5-lift,'6e6e69')
  B(x,y-.24,z+6.46,5.62,.18,.97,soot)
  B(x,y-.46,z+6.94,5.85,.86,.23,steel)
  B(x,y-.25,z+h-.23,5.98,.54,.41,cast[i%6])
 }
 joinHall()
 tankFarm(plan)
 returnStock(returnSpans(plan.terraces),futureGround)
}
// Fabrication jigs are shared between the pressure bays. Batching by
// pattern keeps ladders and roof rails out of the per-frame model walk.
function fittings(root,kit,cells){
 function copies(name,sites,draw){
  if(!sites.length)return
  const part=kit.mesh(draw,false)
  const m=solarBox(new T.InstancedMesh(part.geometry,part.material,sites.length))
  m.name=name
  for(const [j,[x,y,z,scale=1]] of sites.entries())
   m.setMatrixAt(j,new T.Matrix4().makeScale(1,1,scale).setPosition(x,y,z))
  m.castShadow=m.receiveShadow=true
  root.add(m)
 }
 const stands=[],flights=[],trays=[],stacks=[],tanks=[]
 for(const {q,x,y,z,i,h,kit:k,panel} of cells){
  if(q.tier===1){
   if(i%2)flights.push([x+2.87,y+7,z+h])
   if(k<.3)stacks.push([x-1.7,y+6,z+h])
   if(panel>.68&&q.extra>=4)stands.push([x,y+5,z+h,q.extra/8.3])
   else if(k>.52&&q.extra>=3)tanks.push([x,y+4,z+h,q.extra/5])
  }
  // The east garage returns its services directly to the tall bridge
  // behind it. End the roof tray at the tank pair by the solar array.
  if(q.tier===1&&(q.x===676||q.x===712&&x>712))continue
  if(q.extra>=3.15)trays.push([x,y+.54,z+h])
  else if(q.extra>=1.9&&q.tier===1)trays.push([x,y+.54,z+h,.6])
 }
 // Spare cartridges tucked into the interstices of the eastern tanks.
 for(const q of new Set(cells.map(c=>c.q)))if(q.tier===1&&q.x>650){
  for(const u of [-1,1])stacks.push([q.x+u*(.5*q.width-1.53),front(q)+9.81,q.z+q.height])
 }
 copies('pipe-gallery',trays,()=>{
  for(const x of [-2.95,.05]){
   B(x,0,1.42,.14,1.66,2.84,iron)
   B(x,0,2.63,.18,2.17,.16,steel)
   B(x,0,1.84,.18,2.17,.16,steel)
   B(x,-1,.51,.051,.049,1.02,aluminium)
  }
  for(const [j,r] of [.21,.16,.12,.085].entries()){
   const y=j*.52-.79,z=2.71+r
   R([-3,y,z],[3,y,z],r,[aluminium,steel,'57493a',dust][j],7)
   R([.12,y,z],[.27,y,z],r+.046,iron,7)
  }
  for(const z of [1, .47])B(0,-1,z,6,.05,.055,'b58e5e')
  B(0,-.33,1.99,6,1.14,.15,soot)
  B(0,-.86,2.08,6,.07,.088,steel)
 })
 copies('hoist',stands,()=>{
  for(const s of both){
   B(1.67*s,0,2.87,.24,2.1,5.74,iron)
   B(1.67*s,-.87,5.9,.25,.35,4.26,aluminium)
   R([1.67*s,-.73,5.9],[1.67*s,2.1,.18],.105,iron,6)
   B(0,s*1.21,5.58,3.95,.17,.38,steel)
   for(let j=0;j<9;j++)B(1.04*s,-1.18,.48+j*.53,.48,.12,.064,dust)
  }
  B(0,0,4.26,2.91,2.18,1.98,steel)
  B(0,-1.13,4.4,2.3,.12,1.14,'303a40')
  B(0,-1.15,3.33,3.17,.28,.16,'983e18')
  B(0,0,8.07,3.69,2.32,.23,iron)
  B(0,-1.13,7.77,3.7,.21,.48,'b95c20')
  for(const x of [-.45,.45])R([x,0,8],[x,0,5],.05,iron,5)
 })
 copies('accumulator',tanks,()=>{
  for(const s of both){
   C(s*1.1,0,2.23,.99,4.26,s<0?steel:aluminium,12,.28)
   C(s*1.1,0,4.47,.33,.41,iron,8)
   for(const z of [1.02,1.42,3.59])C(s*1.1,0,z,1.031,.14,iron,12)
   R([s*1.1,0,4.72],[s*1.1,-1.58,4.72],.12,dust,7)
   R([s*1.1,-1.54,4.72],[s*1.1,-1.54,.12],.12,dust,7)
  }
 })
 copies('loading-stage',flights,()=>{
  B(0,-.88,1.69,1.54,1.85,.18,iron)
  for(const s of both){
   B(.59*s,-1.44,.84,.112,.112,1.68,steel)
   B(.6*s,-1.38,2.26,.055,.055,.95,'b88349')
   B(.6*s,-3.74,1.48,.055,.055,.96,'b88349')
   R([s*.6,-1.35,2.75],[s*.6,-4.65,1.03],.042,'c68b44',5)
   R([s*.53,-1.68,1.61],[s*.53,-4.58,.08],.075,iron,6)
  }
  for(let j=0;j<9;j++)B(0,-4.48+j*.32,.12+j*.183,1.19,.355,.1,steel)
 })
 copies('bins',stacks,()=>{
  for(let j=0;j<3;j++){
   const x=j===1?.62:-.68,z=j===2?1.35:.45
   B(x,0,z,1.24,1.36,.87,j===0?dust:iron,.052)
   for(const s of both)B(x+s*.39,0,z,.08,1.4,.89,aluminium)
   B(x,-.7,z,.45,.018,.26,j?steel:'b56a32')
  }
 })
}
// The way up to the oxygen plant: a lock for people, set in the closed
// front of the third dock. Its square door is the one seen from inside.
export const plantDoor={x:454,y:-2050,z:-203}
function plantLock({x,y,z}){
 const shell='a9a698',leaf='9a8f74',frame='c0bbab'
 group([x,y,z],0,()=>{
  // Jambs, head and a threshold round the leaf, 60 cm deep.
  for(const s of both){
   B(1.56*s,-.02,1.62,.42,.62,3.24,shell,.04)
   B(1.20*s,-.24,1.42,.34,.24,2.84,frame,.03)
   B(1.72*s,-.36,2.30,.05,.06,1.7,iron)
   for(const l of [.28,1.36,2.44])B(1.60*s,-.36,l,.26,.08,.12,iron,.02)
  }
  B(0,-.02,3.10,3.54,.62,.42,shell,.04)
  B(0,-.24,2.72,2.74,.24,.30,frame,.03)
  B(0,-.12,1.30,2.12,.22,2.58,leaf,.08)
  for(const l of [.5,1.28,2.06])B(0,-.27,l,1.86,.09,.10,leaf)
  for(const s of both)for(const l of [.5,2.06])B(.96*s,-.30,l,.22,.10,.12,steel,.02)
  // A port with a deep rim, and the wheel that draws the dogs.
  group([0,-.24,1.67],0,()=>tilt([0,0,0],Math.PI/2,()=>{C(0,0,.02,.21,.06,iron,24);C(0,0,.055,.15,.012,'1b2529',24)}))
  let last
  for(let i=0;i<=20;i++){
   const t=i*Math.PI/10,p=[.24*Math.cos(t),-.38,1.04+.24*Math.sin(t)]
   if(last)R(last,p,.017,'9b451c',7)
   last=p
  }
  for(let i=0;i<3;i++)R([0,-.38,1.04],[.24*Math.cos(2.094*i+.5),-.38,1.04+.24*Math.sin(2.094*i+.5)],.012,steel,6)
  R([0,-.22,1.04],[0,-.40,1.04],.035,iron,10)
  // Rails to hold while the lock is filled.
  for(const s of both){
   for(const l of [.82,1.62])R([1.32*s,-.34,l],[1.32*s,-.62,l],.022,iron,8)
   R([1.32*s,-.62,.78],[1.32*s,-.62,1.66],.02,steel,10)
  }
  // Pressure plate, call box and the grating at the sill.
  B(1.78,-.35,1.52,.20,.07,.30,iron,.02);B(1.78,-.39,1.56,.13,.02,.13,'1b2529')
  B(-1.78,-.35,1.38,.18,.08,.26,'9b451c',.03)
  B(0,-.80,.06,2.5,.98,.05,iron)
  for(let i=0;i<9;i++)B(0,-.36-.11*i,.092,2.44,.045,.016,steel)
  // The hooded board above. Its face is lit from within.
  B(0,-.30,3.92,2.86,.16,.62,iron,.03)
  B(0,-.44,4.26,2.94,.44,.045,iron)
 })
}
function workshops(cells){
 for(const {q,x,y,z,h,kit:k,i,lights,panel,lift,available} of cells){
  if(q.tier!==1)continue
  const accent=panel<.39?iron:steel
  const wing=1.42+2.57*k
  group([x,y,z],0,()=>{
   B(2.78,-wing*.5,h*.49,.34,wing,h*.98,dust)
   B(2.78,-wing,.5*h,.41,.22,h,iron)
   for(const l of [1.14,4.25,6.35,h-.95])
    B(2.78,-wing-.09,l,.44,.28,.24,l>3?accent:aluminium)
   B(-1.36,-.51,5.4,2.03,.14,.75,iron)
   B(.98,-.59,5.46,2.34,.32,.36,soot)
   for(const s of both){
    B(s*2.42,-.06,2.53,.18,.27,5.06,iron)
    B(s*2.41,-.21,.98,.16,.06,1.74,accent)
    B(s*2.41,-.23,1.47,.17,.07,.12,aluminium)
    B(s*2.42,-.36,6.44,.12,.22,1.16,steel)
   }
   B(0,-.37,6.04,5.61,.62,.19,accent)
   B(0,-1.53,5.96,6,.16,.12,iron)
   for(const side of both){
    R([side*2.27,-1.49,5.83],[side*2.27,-.22,5.23],.061,steel,6)
    B(side*2.13,-.22,4.42,.21,.22,.64,steel)
   }
   if(!lift)for(let j=0;j<4;j++){
    const t=.59+j*1.19
    B(0,.148,t,4.73,.25,.18,iron)
    B(0,.033,t+.089,4.73,.08,.046,steel)
   }
   for(let j=0;j<7;j++)B(-2.25+.75*j,-.418,6.46,.095,.28,.85,steel)
   B(0,-.38,6.84,5.14,.26,.094,steel)
   if(h>7){
    B(0,-.56,h-.56,5.68,.18,.68,cast[i%6])
    for(let j=0;j<4;j++)B(-2.09+j*1.39,-.691,h-.56,.078,.18,.68,iron)
   }
   if(!lift||available)return
   const s=lights>.45?1:-1
   // A service trolley with a removable drive and a rack for tools.
   const b=3.63+panel*2.5
   B(k*s,b,.52,2.24,2.68,.31,steel,.11)
   B(k*s,b,.87,1.85,2.47,.43,accent)
   for(const a of both){
    for(const j of both)R([k*s+a*.82,b+j*.87,.36],[k*s+a*1.16,b+j*.87,.36],.34,soot,10)
    C(1.89*a,b+2,1.33,.33,2.64,steel,10,.18)
    B(a*2.34,b+1,1.83,.23,5.71,.25,iron)
    B(.81*a,b,4.76,.65,3.14,.18,iron)
   }
   if(k<.62){
    R([k*s,b-1,1.59],[k*s,b+.8,1.59],.61,aluminium,12)
    for(let j=0;j<4;j++)R([k*s,b-.95+j*.5,1.59],[k*s,b-.89+j*.5,1.59],.648,iron,12)
    R([k*s,b-1.03,1.59],[k*s,b-1.29,1.59],.26,iron,10)
   }else{
    B(k*s,b,1.74,1.47,2.16,1.4,steel,.14)
    for(let j=0;j<6;j++)B(k*s,b-1.08,1.37+j*.15,1.2,.12,.05,iron)
   }
   B(-s*1.81,2,.81,.91,1.6,1.62,accent,.08)
   for(let j=0;j<6;j++)B(-s*1.81,1.17,.33+j*.214,.78,.11,.084,steel)
  })
 }
}

function serviceLighting(root,kit,cells,plan){
 const lit=cells.filter(a=>a.q.tier===1)
 const sculpt=solarBox(kit.mesh(()=>{
  workshops(lit)
  plantLock(lit.find(c=>c.x===plantDoor.x)||plantDoor)
  for(const {x,y,z,d,lift,panel} of lit){
   if(!lift)continue
   B(x,y+d/2,z+.025,4.98,d,.04,'736e67')
   B(x,y+d-.633,z+2.36,4.99,.06,4.7,steel)
   for(const s of both){
    B(x+2.47*s,y+d/2,z+2.54,.06,d-.04,5,cast[Math.floor(6*panel)])
    B(x+1.87*s,y+d/2,z+.05,.092,d,.016,'bd8234')
   }
  }
 },false))
 // Each triangle belongs to a single bay. Carry the actual two lamp
 // positions in the mesh so the footprint follows changes in site grade.
 const g=sculpt.geometry,p=g.attributes.position,local=new Float32Array(p.count*3)
 for(let j=0;j<p.count;j+=3){
  const x=(p.getX(j)+p.getX(j+1)+p.getX(j+2))/3
  const c=lit[Math.max(0,lit.findIndex(v=>Math.abs(v.x-x)<=3))]
  for(let a=j;a<j+3;a++)local.set([p.getX(a)-c.x,p.getY(a)-c.y,p.getZ(a)-c.z],a*3)
 }
 g.setAttribute('bayPoint',new T.BufferAttribute(local,3))
 const m=sculpt.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.77})
 m.defines.PLANE_RECEIVER=1
 if(kit.scans)profileEdges(g,plan.terraces)
 kit.slabs?.push(m)
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  structuralFinish(sh,kit.scans,m.defines.SURFACE_SCANS)
  sh.vertexShader='attribute vec3 bayPoint; varying vec3 shop;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\nshop=bayPoint;')
  sh.fragmentShader='varying vec3 shop;\n'+sh.fragmentShader.replace('#include <lights_fragment_maps>',`$&
   {
    vec3 normalG=geometryNormal*mat3(viewMatrix);
    // 2 kW, 120 lm/W. Lambertian ceiling panels and a hooded door strip.
    bool apron=shop.y<0.;
    for(int i=0;i<2;i++){
     vec3 v=apron?vec3(.98,-.76,5.43):vec3(i==0?-.81:.81,4.86,4.65);
     vec3 l=v-shop;
     float d=dot(l,l)+.54;
     float c=max(0.,dot(l,normalG))*max(0.,l.z);
     float lumens=apron?24000.:96000.;
     irradiance+=vec3(1.,.81,.54)*${(SENSOR/(136000*Math.PI)).toFixed(7)}*lumens*c/(d*d);
    }
   }`)
 }
 sculpt.name='service-shops'
 root.add(sculpt)
 const lamps=panels(kit,'inspection-lighting',0xfff6e7,lens=>{
  inspectionRails(plan,lens)
  // The two 96 klm shop heads and the 48 klm doorway share 2 kW.
  for(const {x,y,z,lift} of lit){
   lens(x+.98,y-.79,z+5.39,2.07,.055,.14,diffuser([0,0,-1],48000,0xfff2cf))
   if(lift)for(const s of both)
    lens(x+.81*s,y+4.86,z+4.653,.58,3.06,.065,diffuser([0,0,-1],96000,0xffdc9a))
  }
 },{nits:3800,draw(){
  // Keep the separately metered cylindrical markers and service windows.
  laneLights(plan,true)
  for(const {x,y,z,lights,panel} of lit){
   if(lights>.74)for(let j=1;j<4;j++){
    const lamp=Math.sin(lights*61+j*2.25)
    if(lamp<-.24)continue
    B(x-1.875+.75*j,y-.363,z+6.44,.65,.05,.68,lamp<.36?'76583b':panel<.32?'72b3ba':'d79a58')
   }
  }
 }})
 root.add(lamps)
 const rows=inspectionRows(plan.terraces)
 if(!rows.length)return
 // These axes and fluxes also drive courtLight and servicePools.
 const {width,under,rail,efficacy}=inspection
 const strips=solarBox(panels(kit,'service-deck-strips',0xfff4df,lens=>{
  const down=watts=>diffuser([0,0,-1],watts*efficacy)
  for(const {x,y,z} of compressorLights(plan.terraces))
   lens(x,y,z+.13,3.2,.44,.26,down(inspection.foot))
  for(const {x,y,z,reach,count,foot} of rows)for(let i=0;i<count;i++){
   if(foot){
    lens(x+6*i,y-reach,z-.697,3.2,width*.4*inspection.foot/(under*3.2)-.30,.30,down(inspection.foot))
    continue
   }
   lens(x+6*i,y-reach,z-.558,width,.4,.022,down(under))
   lens(x+6*i,y-1.1*reach+.095,z+1.47,width,.022,.4*rail/under,diffuser([0,1,0],rail*efficacy))
  }
 }))
 root.add(strips)
}
export function terraceBuildings(plan,kit){
 const root=new T.Group(),cells=bays(plan)
 root.name='terraces'
 function add(name,draw){
  const m=solarBox(kit.mesh(draw,false))
  m.name=name
  root.add(m)
  return m
 }
 const walls=add('retaining-walls',()=>structure(plan,cells))
 const skin=walls.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
 skin.defines.PLANE_RECEIVER=1
 skin.defines.SERVICE_COURTS=1
 if(kit.scans)profileEdges(walls.geometry,plan.terraces)
 kit.slabs?.push(skin)
 skin.onBeforeCompile=sh=>{
  solarShader(sh)
  structuralFinish(sh,kit.scans,skin.defines.SURFACE_SCANS)
 }
 fittings(root,kit,cells)
 serviceLighting(root,kit,cells,plan)
 if(typeof document!=='undefined')root.add(facades(cells,kit))
 root.add(skyline(plan,kit),terracePower(plan,kit),hangars(plan.terraces,kit),observation(plan,kit))
 // Fixed survey coordinates, including the batched fittings. The eye
 // carries the shadow projections. No attachment here moves with it.
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  o.matrixAutoUpdate=o.matrixWorldAutoUpdate=false
  if(o.isMesh&&o.material?.defines?.PLANE_RECEIVER)wallRuns(o)
 })
 return {root}
}
