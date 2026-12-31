// The upper benches remain outside the close-detail range. Preserve
// the open silhouettes and put the entire steelwork in one shadow draw.
import * as T from 'three'
import {box as B,cyl as C,group,lathe,along,loft} from './mesh.mjs'
import {beam,both,steel,rim,alloy,dark,seal,edge} from './heavy-geometry.mjs'
import {lunarSky} from './future-sky.mjs'
import {pressureLock,lockLights} from './future-hatch.mjs'
import {structuralFinish,panelGeometry} from './future-cladding.mjs'
import {solarShader} from './shadows.mjs'
import {solarBox} from './future-batches.mjs'
import {SENSOR} from './exposure.mjs'

const {PI,hypot}=Math
const sand='b2aca0',orange='754626',oxidised='503526',glass='204968'
const pos=q=>[q.x,q.y,q.z]
const mid=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
function railing(x,y,z,length){
 const n=Math.ceil(length/3.5)
 for(let i=0;i<=n;i++)B(x+length*(i/n-.5),y,z+.52,.084,.089,1.06,steel)
 for(const h of [.47,1.04])B(x,y,z+h,length,.079,.075,rim)
}

function tower(q,lit){
 group(pos(q),0,()=>{
  if(lit)lockLights(false)
  else{
   B(0,0,2.13,6.51,5.7,4.26,dark,.44)
   B(0,-3.44,4.64,4.18,.34,.89,steel)
   pressureLock(true)
  }
 })
 group(pos(q),q.yaw,()=>{
  if(lit){
   C(4.65,.6,40.79,.27,.42,'ff3521',6)
   for(const s of both)B(6.42*s,-6.31,37.75,1.73,.13,.16,'ffdfa6')
   for(const x of [-5.45,-2.4,2.15,6.55])B(x,2.83,36.24,1.08,.085,.19,'826953')
   return
  }
  // A folded tripod with an internal service lift. The front two
  // buttresses leave the lift shaft accessible from the lock.
  const feet=[[-7,-2.7,0],[6.3,-2.7,0],[.1,3.2,0]]
  const head=[[-3.7,-1.85,29],[3.3,-1.85,29],[.1,2.58,29]]
  for(let i=0;i<3;i++){
   const a=feet[i],b=head[i],c=feet[(i+1)%3],d=head[(i+1)%3]
   C(a[0],a[1],.19,1.11,.38,steel,8)
   beam(mid(a,b,.008),b,1.21,1.65,sand)
   for(const t of [.46,.73,.98])beam(mid(a,b,t),mid(c,d,t),.53,.38,dark)
   beam(mid(a,b,.46),mid(c,d,.73),.38,.34,steel)
   beam(mid(c,d,.73),mid(a,b,.98),.38,.34,alloy)
   beam(mid(a,b,.81),[a[0]*1.22,a[1]*1.68,29],.75,.69,edge)
  }
  B(-1.22,.3,14.5,2.5,2.2,29,steel,.33)
  // Lift guide rails, lower landing, and a pair of vertical heat risers.
  for(const x of [-2.27,-.17])B(x,-.83,18.96,.21,.23,18.95,dark)
  for(let j=0;j<4;j++)B(-1.2,-.87,12.13+4.09*j,1.89,.22,.32,edge)
  for(const x of [1.21,1.61])C(x,.41,14.5,.17,29,alloy,6)
  B(.15,-.66,19.44,11.3,6.4,.51,dark,.8)
  railing(.1,-3.82,19.67,10.2)
  // Two unequal, chamfered decks overhang the bearing ring. Deep
  // eaves shield the blue-green slanted windows from low summer sun.
  B(0,0,28.65,16.9,9.8,1.56,dark,1.25)
  B(0,-.29,29.71,18.7,11.45,.6,edge,1.8)
  B(0,-.19,30.71,17.83,10.74,1.45,sand,1.37)
  // The observation slot is open between mullions. Recess the
  // consoles behind the sill and leave an unobstructed sight fan.
  B(0,0,32.95,16.99,10.7,2.99,dark,1.37)
  B(0,4.32,35.97,17.3,.68,3.25,glass,.29)
  for(const s of both)B(s*8.46,-.33,35.97,.55,9.87,3.19,glass)
  for(const x of [-5.4,-2.6,2.59,5.51]){
   B(x,-2.21,35.03,2.1,1.21,1.08,seal)
   B(x,-2.53,35.98,1.82,.36,1.24,dark)
   B(x,-2.77,35.98,1.43,.15,.74,glass)
  }
  group([0,0,3],0,()=>{
  for(let i=-5;i<=5;i++)beam([1.42*i,-5.57,31.42],[1.47*i,-5.93,34.57],.17,.19,dark)
  for(const s of both){
   for(let j=0;j<5;j++)beam([s*8.67,-3.96+j*1.86,31.42],
    [s*8.92,-4.19+j*1.92,34.56],.17,.21,seal)
   B(s*8.97,-.32,30.77,.18,6.73,.59,steel)
   B(s*6.1,-5.68,30.51,1.94,.29,.82,edge)
   B(s*6.1,-5.86,30.46,1.62,.1,.36,dark)
   B(s*7.45,-4.68,35.65,.37,.39,1.8,alloy)
  }
  B(0,-5.81,33.46,14.25,.21,.14,seal)
  B(0,-5.65,31.5,14.66,.39,.2,rim)
  B(0,-6.17,29.79,14.93,.34,.22,dark)
  B(0,-.55,34.72,18.75,11.48,.51,dark,1.52)
  B(0,-.35,35.36,18.54,11.09,.92,sand,1.48)
  railing(0,-5.64,35.82,14.97)
  })
  for(const x of [-5.75,2.53,4.65]){
   const top=x>4?40.77:x>0?39.2:39.79
   C(x,.6,19.3+(top/2),.121,top-38.6,dark,6)
   C(x,.6,38.99,.242,.69,alloy,6)
  }
  B(4.65,.6,39.1,2.68,.13,.18,alloy)
  B(4.65,.6,40.1,1.27,.15,.09,steel)
 },q.height/41)
}

function relay(q,lit){
 group(pos(q),q.yaw||0,()=>{
  const h=q.height
  if(lit){C(0,0,h-.12,.156,.24,'ff3619',6);return}
  C(0,0,.34,1.26,.68,steel,8)
  C(0,0,h*.5,.22,h-.44,alloy,7)
  for(const s of both){
   beam([.6,s*.81,.44],[0,0,h*.51],.13,.15,dark)
   B(.36,s*.56,h-1.33,.27,.73,1.42,steel)
  }
  B(.34,0,h-2.97,.99,.61,.67,sand)
  B(.93,0,h-2.97,.23,.51,.42,seal)
  B(0,0,h-3.59,2.21,1.51,.16,dark)
 })
}

function reflector(q,axis,r){
 // Revolve a thin parabolic shell. The feed lies at its actual focus.
 group(pos(q),0,()=>{
  const h=6.34,f=r*.91
  C(0,0,.33,2.2,.66,steel,10)
  C(0,0,2.93,.83,5.06,sand,8)
  C(0,0,5.14,1.05,.45,dark,10)
  beam([0,0,4.8],[0,0,h],1.24,.82,edge)
  along([0,0,h],axis.map((v,i)=>v+(i===2?h:0)),()=>{
   const z=d=>d*d/(4*f)
   const skin=Array.from({length:5},(_,i)=>[z(i*r/4),i*r/4])
   lathe([...skin.map(([a,b])=>[a-.14,b]),...skin.reverse()],rim,18)
   C(0,0,-.27,1.18,.7,dark,9)
   C(0,0,f,.37,.59,steel,7)
   for(let i=0;i<6;i++)group([0,0,0],i*PI/3,()=>{
    beam([.45,0,-.51],[r,0,z(r)-.15],.137,.172,edge)
    if(!(i%2))beam([r*.84,0,z(.84*r)],[0,0,f],.095,.1,dark)
   })
  })
 },q.height/12)
}

// Aim each flat mirror at the nearest greenhouse receiver. Its normal
// bisects the directions to the Sun and to that receiver.
function collectors(plan,sun){
 for(const r of plan.terraces){
  if(r.tier!==3||r.extra<6||[plan.terraceTower,...plan.terraceDishes].some(q=>Math.abs(r.x-q.x)<r.width/2))continue
  // Leave a half-diagonal clear of the parapet as the mirrors track.
  // The receiver sits below the taller hangar, beyond its north edge.
  const count=Math.floor(r.width/6),pitch=(r.width-7.1)/Math.max(1,count-1)
  for(let j=0;j<count;j++){
   const x=r.x+(j+.5-count/2)*pitch,y=r.y+r.length/2-3.55,z=r.z+r.height
   const range=q=>hypot(q.x-x,q.y-y)
   const target=plan.greenhouses.reduce((a,b)=>range(a)<range(b)?a:b)
   const dx=target.x-x,dy=target.y-y,dz=target.z+target.height-z-3.46
   const d=hypot(dx,dy,dz)
   group([x,y,z],0,()=>{
    C(0,0,1.73,.245,3.46,dark,6)
    B(0,0,3.31,.86,.86,.77,steel)
    along([0,0,3.46],[sun.x+dx/d,sun.y+dy/d,3.46+sun.z+dz/d],()=>{
     B(0,0,0,5.47,4.33,.23,edge)
     B(0,0,.13,5.26,4.11,.041,'c9cfd3')
     B(0,0,-.15,.21,4.27,.19,alloy)
     for(const s of both){
      B(0,s*1.72,-.19,5.37,.14,.19,rim)
      beam([-2.4,s*1.69,-.22],[2.4,-s*1.69,-.22],.14,.16,steel)
     }
    })
   })
  }
 }
}

function gantry(q,lit){
 const car=q.x<600?-6:5
 group(pos(q),0,()=>{
  if(lit){
   for(const s of both)B(s*14.65,-1.09,11.72,.28,.31,.32,'ff3022')
   B(car,-1.37,8.9,.69,.29,.26,'ffdea1')
   return
  }
  for(const s of both){
   B(s*13,0,.13,.56,11,.26,dark)
   B(s*12.51,-1.04,9.13,1.33,1.11,.26,oxidised)
   B(s*14.65,-1.04,10.67,.44,.48,1.94,steel)
   for(const t of both){
    B(s*13,t*4,.49,.83,1.91,.65,oxidised)
    beam([s*13,t*4,.65],[s*12.4,t*.98,9.52],.79,.75,orange)
    beam([s*13,t*3.47,2.24],[s*8.76,t*.98,9.52],.32,.39,oxidised)
   }
   B(0,s*1.04,9.67,30,.62,.85,orange)
   B(0,s*1.04,11.49,30,.41,.41,orange)
   for(let i=0;i<12;i++){
    const pitch=29.66/12,x=-14.83+pitch*i,h=i%2?10.06:11.43
    beam([x,s*1.04,h],[x+pitch,s*1.04,21.49-h],.215,.23,orange)
   }
  }
  B(0,-1.43,9.28,29.94,.34,.27,oxidised)
  B(0,-1.34,11.24,29.95,.16,.18,dark)
  B(car,0,10.59,3.13,3.17,2.35,oxidised)
  B(car,-1.66,10.47,2.89,.22,1.04,dark)
  B(car,-1.51,11.87,3.57,.87,.24,alloy)
  B(car,-1.21,9.36,2.56,1.09,.88,dark)
  for(const s of both){
   B(car+s*1.02,-1.81,10.45,.54,.32,.65,steel)
   B(car+s*1.49,0,3.52,.26,1.28,.67,seal)
  }
  for(const s of both)B(car+s*.81,0,6.47,.08,.08,5.98,seal)
  B(car,0,3.53,4.14,1.17,.52,orange)
 },q.width/30)
}

// A shallow, glazed transfer passage above two open steel trusses.
// Long members share the same batched geometry as the control tower.
function gallery(q,lit){
 const {a,b,span:d,deck,reach}=q
 const wall='5f5e5b',chord='989491',soffit='464b4c'
 const n=Math.round(d/5),step=d/n
 if(!lit)for(const p of [a,b]){
  B(p.x,p.y+reach/2,deck+1.58,3.5,reach,3.16,wall)
  B(p.x,p.y+reach/2,deck+3.23,3.88,reach,.24,chord)
  B(p.x,p.y+reach/2,deck-.12,3.55,reach,.4,soffit)
  for(const s of both)beam([p.x+s*1.38,p.y+reach,deck-2.81],
   [p.x+s*1.38,p.y+.57,deck-.32],.39,.52,chord)
 }
 group([a.x,a.y,deck],Math.atan2(b.y-a.y,b.x-a.x),()=>{
  if(!lit){
   B(d/2,.51,1.61,d+2.6,2.48,3.22,wall)
   B(d/2,-1.21,.62,d+2.6,1.08,1.24,wall)
   B(d/2,-1.21,2.84,d+2.6,1.08,.76,wall)
   B(d/2,0,3.28,d+2.91,4.14,.24,chord)
   B(d/2,0,-.04,d+2.88,3.82,.38,soffit)
   B(d/2,-.79,1.84,d-.57,.12,1.29,'141a1e')
   B(d/2,-1.72,2.43,d,.43,.11,soffit)
   B(d/2,-1.89,1.22,d,.31,.14,'5d5f5d')
   B(d/2,-2.06,3.33,d+2.89,.12,.15,'666663')
   for(const side of both)B(d/2,side*1.48,-2.27,d+.18,.34,.31,chord)
   for(let i=0;i<=n;i++){
    const x=i*step
    if(i<n){
     const tint=['989491','a6aaa8','5f5c56','939392'][(i+Math.round(a.x))%4]
     B(x+.5*step,-1.78,.64,step-.032,.064,1.105,tint)
     B(x+.5*step,-1.81,2.85,step-.018,.134,.67,tint)
     B(x+.5*step,-1.97,3.171,step,.39,.074,'716f66')
     B(x+.5*step,-1.835,.988,step*.72,.052,.082,'4a4742')
    }
    B(x,0,-2.28,.24,3.16,.29,chord)
    B(x,-1.48,-1.21,.23,.28,2.04,chord)
    B(x,-1.34,1.81,.28,1.01,1.33,chord)
    if(i<n)for(const s of [-1,1]){
     B(x+(.5+s*.16)*step,-1.62,1.84,.081,.36,1.24,soffit)
     B(x+(.5+s*.16)*step,-1.83,1.84,.06,.08,1.16,steel)
    }
    if(i<n)beam([x,-1.48,i%2?-.19:-2.25],[x+step,-1.48,i%2?-2.25:-.19],.27,.24,chord)
   }
  }else{
   let seed=(a.x*3287+b.x)>>>0
   for(let i=0;i<n;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    if(seed/4294967296>=.40)continue
    const tone=['ffcb8a','b7aaaa','e4a861','a07958'][seed>>9&3]
    for(const j of [-1,0,1]){
     if(j===1&&seed&16)continue
     B((i+.5+j*.298)*step,-.88,2.16,step*.21,.045,.14,tone)
     B((i+.5+j*.298)*step,-.86,1.58,step*.223,.022,.36,'68472e')
    }
   }
  }
 })
}

// Elevate shared services between the rounded pressure envelopes.
// Supports terminate on the local slope rather than a common datum.
function rack(q,lit,ground){
 const {x,y,z,width:w,height:h,panels}=q
 const length=w/2,deck=h-1.15,skin='53514e',rail='5d5e59',web='353938'
 group(pos(q),0,()=>{
  if(lit){
   for(const s of both)B(s*(length-1),-1.34,deck+.76,1.06,.15,.18,s<0?'ffcb86':'dcbd91')
   return
  }
  for(const s of both){
   const a=s*(length-1),foot=ground(x+a,y)-z-.17
   B(a,0,foot*.5,.58,.75,-foot,web)
   B(a,0,foot+.18,1.01,.98,.36,skin)
   if(foot< -2)beam([a,0,-1.92],[a-2*s,0,.12],.24,.28,rail)
   // Tall service bridges need braced legs, with the vertical
   // insulated mains tucked inside the two longitudinal chords.
   if(foot< -6){
    B(a,-.98,foot*.5,.32,.35,-foot,rail)
    const count=Math.ceil(-foot/3.8)
    for(let i=0;i<count;i++){
     const u=foot*i/count,v=foot*(i+1)/count
     beam([a,i%2?0:-.98,u],[a,i%2?-.98:0,v],.12,.17,rail)
     B(a,-.49,v+.08,.38,1.46,.16,web)
    }
    C(a,-.98,foot+.16,.37,.32,skin,6)
    if(!panels)C(a-s*.55,-.71,(foot+deck)*.5,.219,deck-foot,rail,8)
   }
   B(a,0,deck*.5,.36,2.38,deck,skin)
   B(a,-1.27,deck+.72,1.33,.24,.38,web)
  }
  B(0,0,.19,w,2.32,.38,web)
  B(0,0,deck-.09,w,2.61,.18,skin)
  for(const dz of [.5,1.04])B(0,-1.22,deck+dz,w,.083,.076,rail)
  const n=Math.ceil(w/3.3)
  for(let i=0;i<=n;i++)B((i/n-.5)*(w-.1),-1.22,deck+.51,.095,.075,1.06,rail)
  if(panels){
   const m=Math.floor((w-2)/1.9),step=(w-2)/m
   for(let i=0;i<m;i++){
    const u=(i+.5-m/2)*step
    B(u,-.31,deck*.5+.13,step-.17,.31,deck-.29,web)
    B(u,-.51,deck*.5+.13,step-.33,.15,deck-.43,'252a2c')
    for(const v of [-.28,.28])B(u+v*step,-.63,deck*.5+.13,.09,.17,deck-.32,skin)
   }
  }else{
   const n=deck>1.55?3:1
   for(let i=0;i<n;i++){
    const height=.32+(i+.5)*(deck-.48)/n
    // Insulated feed, narrow instrument conduit and the return.
    // Offset the split collars so that adjacent bolts are accessible.
    const r=Math.min([.28,.119,.207][i],(deck-.49)/n*.46)
    along([-length,-.71,height],[length,-.71,height],d=>{
     C(0,0,d*.5,r,d,['716c62','844a2f','aaa49b'][i],8)
     for(let t=1.4+.54*i;t<d-.8;t+=3.9)C(0,0,t,r+.055,.18,web,8)
     if(!i)for(const t of [1.6,d-1.6])C(0,0,t,r+.079,.55,'7f4a31',8)
    })
   }
  }
 })
}

export function skyline(plan,kit){
 const root=new T.Group(),sun=kit.cinematic&&kit.sky||lunarSky(plan.utc)
 root.name='skyline'
 for(const lit of [false,true]){
  const mesh=kit.mesh(()=>{
   tower(plan.terraceTower,lit)
   for(const p of [...plan.radioPoles,...plan.watchPoles])relay(p,lit)
   for(const q of plan.terraceCranes)gantry(q,lit)
   for(const q of plan.galleries)gallery(q,lit)
   for(const q of plan.terraceRacks)rack(q,lit,kit.ground)
   if(lit)return
   reflector(plan.terraceDishes[0],sun.earthDir,4.79)
   reflector(plan.terraceDishes[1],[-.52,-.71,.47],4.32)
   collectors(plan,sun)
  },false)
  if(lit){
   mesh.material=new T.MeshBasicMaterial({vertexColors:true,
    color:new T.Color(1,1,1).multiplyScalar(SENSOR*1850/136000)})
   mesh.castShadow=mesh.receiveShadow=false
  }else{
   // Use the common polished glazing finish with a blue-green tint.
   const {finish,color}=mesh.geometry.attributes
   for(let i=0;i<color.count;i++)if((finish.getX(i)&31)===9)color.setXYZ(i,.003,.037,.042)
   const skin=mesh.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.73})
   skin.defines.PLANE_RECEIVER=1
   panelGeometry(mesh.geometry,[...plan.galleries,...plan.terraceRacks,plan.terraceTower],skin,kit)
   kit.slabs?.push(skin)
   skin.onBeforeCompile=sh=>{
    solarShader(sh)
    structuralFinish(sh,kit.scans,skin.defines.SURFACE_SCANS)
   }
   solarBox(mesh)
  }
  root.add(mesh)
 }
 return root
}
