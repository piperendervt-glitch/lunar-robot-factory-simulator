// Exterior fittings on completed buildings. All dimensions in metres.
// The survey and collision envelope remain the reference geometry.
import {box as B,rod as R,group,sheet,tilt} from './mesh.mjs'
import {pressed} from './terrain.mjs'
import {weatherVertices} from './weather-vertices.mjs'

const edge='586574',metal='bdc4c8',dark='242d38',iron='8a949d',sides=[-1,1]
const ceramic=['dcdddb','d4d6d6','e0dfdb'],steel=['989491',iron,'c3c5c1']
const panel=(p,i)=>p.material==='glass'?'578e9e':p.material==='iron'?steel[i%3]:
 p.material==='fiber'?'c2c4c2':ceramic[i%3]
export const facing=p=>panel(p,0)

// Negative selects the original meshes, including previews and remote
// instruments. Use hysteresis on both distances to avoid rebuilding at rest.
export function buildingLevel(g,range,previous){
 if(!['high','ultra','photoreal'].includes(g?.level)||g.density<2)return -1
 if(range<(g.level==='high'?13:17)+(previous===2?2:0))return 2
 return range<(previous>0?30:26)?1:0
}

// Width and pitch are repeatable for a given bay, wall and course.
export function courses(p){
 const seed=p.x*13+p.y*17+(p.rot||0)*7+(p.level||0)*29
 const z=[.064,.372,1.139,1.943,2.574,2.937]
 const joint=[-.136,.164,-.029,.101,-.164]
 return joint.flatMap((x,j)=>{
  const split=x+.048*Math.sin(seed+j)
  return sides.map((s,k)=>{
   const i=j*2+k,r=seed+53*i
   const angle=s*(.35+.15*Math.sin(3.1*r+1))*Math.PI/180
   return {x:(split+s*.937)/2,z:(z[j]+z[j+1])/2,w:.931-s*split,h:z[j+1]-z[j]-.006,
    angle,tint:panel(p,Math.abs(seed+i)),index:i}
  })
 })
}

// The dark insulated backing is continuous. Each cover has a turned-over
// lower lip covering the gap to the next course. Positive Y faces inside.
export function cladding(p,close){
 B(0,-.997,1.5,1.98,.046,2.99,edge)
 for(const {x,z,w,h,angle,tint,index} of courses(p)){
  tilt([x,-1.028,z],angle,()=>{
   const skin=index===7&&p.material==='ceramic'?'adafae':tint
   B(0,0,0,w,.019,h,skin,close?.005:0,close?.003:0)
   if(!close)return
   B(0,-.011,-.5*h,w-.008,.01,.022,index%2?iron:metal)
   if(index===3||index===6||index===7){
    // Long raised ribs have inclined, folded ends. The surrounding
    // face stays flat so the creases respond separately to grazing light.
    for(const d of sides)sheet([[-.45,0],[-.382,1],[.382,1],[.45,0]].map(([f,t])=>
     [[-.028,0],[-.013,1],[.013,1],[.028,0]].map(([u,r])=>[.21*w*d+u,-.009-.012*t*r,h*f])),skin)
   }
   if(index===5){
    // Single inspection cover and small etched plate at hand height.
    B(.074,-.014,.018,.379,.015,.454,edge,.007)
    B(.074,-.019,.018,.366,.011,.441,'b4b7b5',.005)
    B(.074,-.026,.165,.116,.007,.026,dark,.003)
    B(.074,-.027,-.13,.122,.008,.067,iron)
    for(let j=0;j<4;j++)B(.059,-.032,-.149+.011*j,.073-.006*(j%2),.003,.004,metal)
    for(const s of sides)B(.257,-.028,.018+s*.149,.031,.02,.069,metal,.004)
   }
   if(index>=8){
    // A separate load strip keeps the upper fixings clear of the lip.
    B(0,-.011,.026,w-.038,.008,.029,iron)
    for(let j=-2;j<=2;j++){
     const u=(w-.18)*j/4
     R([u,-.014,.026],[u,-.021,.026],.011,metal,5)
    }
   }
   for(const s of sides){
    const u=s*(w*.5-.037)
    for(const t of sides)R([u,-.009,t*(h*.5-.038)],[u,-.015,t*(h*.5-.038)],.011,edge,6)
    if(h>.4)for(const t of sides)R([u,-.009,t*h*.17],[u,-.015,t*h*.17],.009,iron,6)
   }
  })
 }
 if(!close)return
 // Corner stile with lapped splice plates and a pair of lifting eyes.
 for(const s of sides){
  const u=s*.899
  B(u,-1.049,1.5,.038,.022,2.906,iron,.005)
  for(const h of [.35,1.137,1.939,2.573])B(u,-1.061,h,.054,.012,.062,metal,.004)
  R([u,-1.093,1.02],[u,-1.093,1.342],.012,metal,8)
  for(const z of [1.02,1.342])R([u,-1.057,z],[u,-1.093,z],.015,iron,6)
 }
}

// Top cover: five tray planks for a bare roof. A loaded tray supports a
// separate retainer and the granular surface at the specified depth.
export function roof(p,close){
 const h=p.sand||0
 B(0,0,3.025,1.981,1.981,.046,edge)
 if(!h)for(let i=0;i<5;i++){
  const u=(i-2)*.384
  tilt([u,0,3.052],(.0036+.0011*i)*(i%2?1:-1),()=>B(0,0,0,.378,1.917,.018,panel(p,i),.007,.004))
  if(close)B(u-.184,0,3.066,.019,1.918,.014,iron,.004)
 }
 if(h){
  const top=3.06+h
  B(0,0,3.047+h/2,1.971,1.971,h+.009,'787875')
  // Tailings settle a little more at the perimeter. No new load is
  // introduced when the empty tray or a different sand depth is chosen.
  const n=close?8:4
  sheet(Array.from({length:n+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
   const taper=Math.sin(i*Math.PI/n)*Math.sin(j*Math.PI/n)
   return [1.966*(i/n-.5),1.966*(j/n-.5),top-.007+.013*taper*(1+.59*Math.sin(4*i+j+p.x-p.y))]
  })),'868583')
 }
 for(let i=0;i<4;i++)group([0,0,0],i*Math.PI/2,()=>{
  B(0,-.984,3.032,1.983,.032,.071,iron)
  B(0,-.997,3.006,1.96,.017,.018,metal)
  if(h){
   B(0,-.991,3.06+h/2,1.973,.013,h,panel(p,i))
   B(0,-.991,3.06+h,1.994,.034,.018,edge)
   for(let j=1;j<Math.ceil(h/.23);j++)B(0,-.998,3.06+h*j/Math.ceil(h/.23),1.996,.013,.016,iron)
  }
  if(!close)return
  for(let j=-2;j<=2;j++){
   const u=.46*j
   B(u,-1.006,3.044+h/2,.033,.022,.065+h,iron,.004)
   B(u,-.969,3.065+h,.032,.101,.013,metal)
   R([u,-1.01,3.036],[u,-1.026,3.036],.011,metal,6)
  }
  // Inset knee brace below the eaves, kept clear of the pressure dome.
  if(p.habitat!=null)for(const s of sides)
   R([s*.98,-.993,2.766],[s*.79,-.993,2.993],.016,metal,6)
 })
}

export function bracket(){
 // Centreline remains at the surveyed column. Keep service runs on
 // the outside of the coaming, with a clip about every 30 cm.
 for(const i of sides){
  B(-1+i*.043,-1.056,1.5,.018,.016,2.598,iron)
  R([-1+i*.012,-1.071,.174],[-1+i*.012,-1.071,2.837],.008,i===1?dark:metal,6)
 }
 for(let j=0;j<9;j++)B(-1,-1.073,.276+.31*j,.064,.024,.018,edge,.004)
 B(-1,-1.08,1.351,.095,.044,.146,metal,.011)
 B(-1,-1.105,1.351,.072,.009,.082,dark)
 for(let j=0;j<3;j++)B(-1,-1.111,1.334+.017*j,.052-.005*j,.004,.005,metal)
}

// Grit displaced by a pad above its buried lower lip. Do not move the
// top of the seat when sinking the buried part into the survey surface.
export function skirt(x,y,z,r){
 const ring=(scale,dz)=>Array.from({length:13},(_,j)=>{
  const a=j*Math.PI/6,f=.93+.047*Math.sin(x+5*a)+.026*Math.cos(y+3*a)
  return [x+r*scale*f*Math.cos(a),y+r*scale*f*Math.sin(a),z+dz*f]
 })
 sheet([ring(1.56,-.023),ring(1.27,.016),ring(.97,.012)],'777775')
}

// Buildings have no historical dust ledger. Use pressure at the four
// approaches and the positions of landed craft as a local exposure proxy.
export function apronDust(w,p){
 let pa=0,fall=0
 for(const side of sides)for(const x of [-.8,0,.8]){
  pa=Math.max(pa,pressed(w,p.x+x,p.y+1.3*side),pressed(w,p.x+1.3*side,p.y+x))
 }
 for(const l of w.landers||[])if(!l.left){
  const d2=(p.x-l.x)**2+(p.y-l.y)**2
  if(d2<225)fall+=1/(1+d2/30)
 }
 return Math.min(.42,.12*Math.min(1,pa/10000)+.084*fall+.045*Math.log1p(p.shots||0))
}

export function dustFoot(g,w,seat,base){
 const state=g.userData,rev=w.terrain?.trackRev
 let landed=0
 for(const l of w.landers||[])if(!l.left)landed++
 if(state.apron!=null&&state.rev===rev&&state.landed===landed&&state.shots===seat.shots)return
 const amount=apronDust(w,seat)
 Object.assign(state,{rev,landed,shots:seat.shots})
 if(state.apron===amount)return
 state.apron=amount
 const {position:a,dust}=g.attributes
 for(let i=0;i<a.count;i++){
  const t=Math.max(0,Math.min(1,(a.getZ(i)-base)/.35))
  dust.setX(i,amount*(1-t)**2)
 }
 dust.needsUpdate=true
 weatherVertices(g,'foundation',seat)
}
