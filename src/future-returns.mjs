// The north and side elevations of the terrace workshops. The original
// retaining boxes and thresholds stay intact: these are the backing rails,
// removable heat shields and fixed services fastened to the outside.
// Local -Y faces out, +Z is up. All the parts share the structural
// stock's material, triangle batches, depth pass and solar survey.
import {box as B,group,tilt,rod as R,along,sheet} from './mesh.mjs'
import {envelope} from './future-terraces.mjs'

const {min,max,round,ceil,PI}=Math
const iron='3f474a',steel='989491',dark='1c1e20',edge='a3acb8',rust='995534'
const coats=['9d9e98','858986','aaa8a2','696b6a','b1aea2','7a807f','a2a4a3']
const both=[-1,1]

// Split a party wall at its neighbour's actual setbacks. Above the
// neighbour, leave room for the established parapet and roof services.
// The east faces of the tall blocks already carry the deep pipe chase
// and folded shields. Do not bury their valves under a second skin.
export function returnSpans(rows){
 const stock=rows.map(envelope),spans=[]
 for(const q of stock){
  const {x,y,z,width:w,length:d,height:h}=q
  const front=y-d/2,back=y+d/2
  const put=(side,u,v,width,base)=>{
   const height=z+h-base
   if(width>1.9&&height>2)
    spans.push({q,side,x:u,y:v,z:base,width:width-.10,height,angle:side?side*PI/2:PI})
  }
  put(0,x,back,w,z)
  for(const side of both){
   const wall=x+side*w/2
   const neighbor=stock.find(p=>p.tier===q.tier&&p.x-side*p.width/2===wall)
   // Keep clear of shutter tracks, including the full depth of the
   // high loading floor where there is no continuous side wall.
   const start=front+(q.hangar?10.3:.39)
   const strip=(a,b,low=z)=>put(side,wall,(a+b)/2,b-a,low)
   if(side>0&&q.tier>1&&h>15){
    // Where a taller neighbour suppresses pipeChase, a recessed end
    // can still reveal the back corner. Start beyond the existing
    // sun baffles that run along the first 56% of the block.
    if(neighbor)strip(max(front+d*.56+.4,neighbor.y+neighbor.length/2+.34),back)
    continue
   }
   if(!neighbor){strip(start,back);continue}
   const a=max(start,neighbor.y-neighbor.length/2)
   const b=min(back,neighbor.y+neighbor.length/2)
   if(a>=b){strip(start,back);continue}
   strip(start,a-.34)
   strip(b+.34,back)
   strip(a,b,max(z,neighbor.z+neighbor.height+max(.65,neighbor.extra||0)))
  }
 }
 return spans
}

// No new low obstacle on the existing 20 cm walk grid. The backing
// panels fit inside the suit's stand-off from the solid wall. Deep
// hardware clears the uphill side of the bank, not just the slab datum.
function overhead(s,ground){
 const {x,y,z,width:w,side}=s
 const n=ceil(w/1.5)
 let high=z
 for(let i=0;i<=n;i++){
  const u=w*(i/n-.5)
  for(const v of [0,.6,1.2]){
   high=max(high,ground(x+(side?side*v:u),y+(side?u:v)))
  }
 }
 return high-z+2.9
}

function diagonal(x0,z0,x1,z1,y,size,colour){
 along([x0,-y,z0],[x1,-y,z1],length=>B(0,0,length/2,size,size*.72,length,colour),[0,1,0])
}

// Extrude only the exposed profile between jambs: the cut ends sit
// inside the uprights, and the rear face would be inside the rebate.
function fold(x,w,profile,colour){
 sheet(profile.map(([y,z])=>[[x-w/2,-y,z],[x+w/2,-y,z]]),colour)
}

// A dark backing behind the pitched radiator leaves. The pair of
// cheeks carries each fin; a folded cap shades the upper weld.
function bank(x,z,w,h,d){
 const t=min(.18,h*.11)
 B(x,-.072,z,w,.184,h,dark)
 for(const side of both)B(x+side*(w/2-t*.5),-d*.48,z,t,d,h,iron)
 const rows=h<1.7?3:5
 for(let i=0;i<rows;i++){
  const level=z+h*((i+.45)/rows-.5)
  const a=d*.335,b=h/rows*.16
  tilt([x,-d*.66,level],.32,()=>fold(0,w-t,[[-a,-b],[a,-b],[a,b],[-a,b],[-a,-b]],i===rows-1?edge:'808784'))
 }
 B(x,-.51*d,z+h/2,w+.12,d*1.1,t,steel)
}

// Where the rear wall is low enough to approach, use shallow inspection
// panels at hand height. Clips are inset to leave both panel edges free.
function cover(x,z,w,h,seed){
 const a=min(1.93,w*.78),b=min(1.33,h*.74)
 B(x,-.065,z,a,.096,b,dark)
 B(x,-.108,z,a-.116,.054,b-.114,'586574')
 const stripe=z+b*.22
 fold(x,a-.13,[[.131,stripe-.054],[.147,stripe-.054],[.147,stripe+.054],[.131,stripe+.054]],seed%3?rust:edge)
 for(const side of both){
  const u=x+side*(a/2-.194)
  B(u,-.142,z-.075,.094,.048,.39,steel)
  for(const offset of [-.145,.145])B(u,-.151,z-.075+offset,.154,.058,.063,iron)
 }
 // Thumb recess and a small stamped catch plate under the band.
 B(x,-.139,z-.17,.39,.047,.19,dark)
 B(x,-.16,z-.092,.402,.059,.078,steel)
}

// A continuous supply and return on the upper service floor. The ends
// disappear into the header cabinets, with slip joints at the saddles.
function header(w,z,n){
 const a=w/2-.39
 for(const sign of both){
  const rise=z+sign*.25
  R([-a,-.39,rise],[a,-.39,rise],.159,sign>0?steel:'836852',8)
  B(sign*a,-.31,z,.55,.66,1.13,iron)
  B(sign*a,-.654,z,.32,.065,.8,edge)
 }
 for(let j=1;j<n;j++){
  const x=w*(j/n-.5)
  B(x,-.32,z,.144,.674,1.08,iron)
  B(x,-.679,z,.22,.082,1.11,steel)
 }
 B(0,-.35,z+.63,w,.78,.13,iron)
}

// A deep web at each major joint. Let it taper on its way back to the
// original foot so a walker can stand directly under the upper bank.
function rib(x,z,h,d){
 B(x,-d*.49,z+.5*h,.27,d,h,iron)
 B(x,-d,z+.5*h,.43,.14,h,steel)
 along([x,-.056,z-.84],[x,-d,z+.06],l=>B(0,0,l*.5,.25,.15,l,iron),[1,0,0])
}

function face(s,ground){
 const {q,width:w,height:h,side}=s
 const small=q.tier===1||h<=12
 const clad=q.tier>1&&side>0
 const seed=q.x+3*q.tier+side+1
 const n=max(1,round(w/(small?3.55:5.55))),pitch=w/n
 const clear=overhead(s,ground)
 const top=h-.31
 const big=!small&&top-clear>5.4
 const depth=top-clear>.14?(small?.49:1.09):.11
 const rows=max(1,round(top/(small?2.3:5.21))),rise=top/rows
 // Single-profile corner shoes and removable courses on a dark rebate.
 if(!clad)B(0,-.004,top*.5,w,.038,top,dark)
 for(let i=0;i<n;i++){
  const x=(i+.5)*pitch-w/2,lot=seed+i*7
  if(!clad)for(let j=0;j<rows;j++){
   const part=(lot*3+j*3+(i+j)%4)%coats.length
   const z=rise*(j+.5)
   const plate=.053+.012*((i+seed+j*2)%3)
   const lo=z-rise*.5+.046,hi=z+rise*.5-.046
   fold(x,pitch-.121,[[.018,lo],[plate,lo],[plate,hi],[.018,hi]],coats[part])
  }
  if(small){
   const z=top-.5*rise
   if(clad){
    cover(x,z,pitch,rise,lot)
   }else if((i+seed)%3===1){
    if(z-rise*.38>=clear)bank(x,z,pitch-.53,rise*.69,.45)
    else cover(x,z,pitch,rise,lot)
   }else if((i+seed)%3===2){
    for(const a of both)diagonal(x+a*(pitch*.5-.19),z-rise*.43,x,z+rise*.42,.095,.117,steel)
   }else{
    // A shallow protected bank above the uphill walkway.
    B(x,-.063,z,pitch-.49,.062,rise*.51,'233440')
    for(const a of both)B(x+a*(pitch*.5-.31),-.104,z,.168,.142,rise*.54,steel)
    for(const a of [-2,-1,0,1,2]){
     const level=z+a*rise*.097
     fold(x,pitch-.61,[[.088,level-.08],[.171,level+.008],[.171,level+.061],[.088,level+.061]],a===2?edge:iron)
    }
    B(x+.18*pitch,-.108,z,.114,.146,rise*.49,iron)
   }
   if((i+seed)%2===1)cover(x,z-rise,pitch,rise,lot)
  }else if(big){
   const bottom=clear+1.14,levels=max(1,round((top-bottom)/9.4)),step=(top-bottom)/levels
   const duct=(i+seed)%4===0
   if(duct){
    const a=min(2.24,pitch*.48),z=(top+bottom)/2
    B(x,-.345,z,a,.74,top-bottom,'777d7c')
    B(x,-.725,z,a*.57,.098,top-bottom,iron)
    for(const sign of both)B(x+sign*a*.44,-.751,z,.162,.194,top-bottom,edge)
   }
   for(let j=0;j<levels;j++){
    const z=bottom+step*(j+.5)
    if(duct){
     B(x,-.415,z,pitch*.55,.97,.39,iron)
     B(x,-.924,z,1.04,.113,.21,rust)
    }else if((i+seed+j)%3===1){
     bank(x,z,pitch-.86,step*.56,.84)
    }else{
     const a=.5*pitch-.22,b=step*.43*(j%2?1:-1)
     diagonal(x-a,z-b,x+a,z+b,.249,.26,iron)
     for(const sign of both)B(x+sign*a,-.155,z+sign*b,.61,.34,.84,steel)
    }
   }
  }
 }
 for(let i=0;i<=n;i++){
  const x=i===0?.109-w/2:i===n?w/2-.109:w*(i/n-.5)
  B(x,-.05,top*.5,.201,.151,top,iron)
  B(x,-.119,top*.5,.095,.08,top,steel)
  if(big&&(i%2===seed%2||i===0||i===n)){
   const d=i===0||i===n?.67:.92
   rib(x,clear+1.14,top-clear-1.14,d)
  }
 }
 if(big){
  header(w,clear+.46,n)
  for(let j=1;j<rows;j++){
   const z=rise*j
   if(z>clear+1.74)B(0,-.20,z,w,.48,.237,steel)
  }
 }else{
  B(0,-.069,top-rise,w,.173,.146,iron)
  B(0,-.145,top-rise,w,.039,.058,edge)
 }
 B(0,-depth*.47,h-.18,w,depth,.31,iron)
 B(0,-depth*.96,h-.104,w,.088,.119,edge)
}

export function returnStock(spans,ground){
 for(const s of spans)group([s.x,s.y,s.z],s.angle,()=>face(s,ground))
}
