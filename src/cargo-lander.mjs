// L27. SI dimensions, local Z up. Both the parked and the in-flight
// instances draw the same indexed parts and share the same finish.
import * as T from 'three'
import {frame,gear} from './cargo-lander-struts.mjs'
import {instruments,service} from './cargo-lander-systems.mjs'
import {builder,plus} from './cargo-lander-geometry.mjs'
import {LABELS,finish} from './cargo-lander-finish.mjs'
import {mast,crane,cargoPose} from './cargo-lander-crane.mjs'
import {cargo} from './cargo-lander-pod.mjs'
import {tank} from './cargo-lander-tanks.mjs'
import {engine,shield} from './cargo-lander-thrust.mjs'
import {flight} from './future-flight.mjs'
export {cargoPose,LABELS}
const {PI,cos,sin,min,abs}=Math
const sides=[-1,1],tau=2*PI
const around=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n,i))
const polar=(q,r,z,t=0)=>[r*cos(q)-t*sin(q),r*sin(q)+t*cos(q),z]
export const FEET=around(4,q=>polar(q+PI/4,7.8,0))
export const LIGHTS=around(4,q=>polar(q,4.21,6.01))
export const ENGINES=around(3,q=>polar(q-PI/2,1.34,1.21))
export const HEIGHT=13.67
export const TANKS=around(8,(q,i)=>({
 x:2.94*cos(q),y:2.94*sin(q),z:4.2,r:i%2?.92:1.04,length:i%2?3.20:3.44,fluid:i%2?'CH4':'LOX'
}))

function mark(b,c,yaw,w,h,label){
 const row=LABELS.indexOf(label)
 b.grid(1,1,(u,v)=>b.vert(plus(c,polar(yaw,0,h*(v-.5),w*(u-.5))),'ink',1,u,1-(row+1-v)/LABELS.length))
}
// One continuous sheet in each open bay, lapped at the sill.
function wall(b,q,phase){
 b.grid(b.fine?63:1,b.fine?12:1,(u,v,i,k)=>{
  if(b.fine)v=[0,.008,.019,.041,.086,.17,.32,.52,.73,.86,.94,.984,1][k]
  const t=3.26*u,edge=sin(PI*u)
  const sag=.005*edge*sin(6.5*u+phase+v)
  const crown=sin(PI*v)*(.007+.002*edge*sin(t*9+phase+v*3))
  const d=b.fine?.011+crown+.013*Math.exp(-v*28):.019
  b.vert(polar(q,3.913+d,6.304+1.049*v+sag,t-1.63),'fabric',1,t,v)
 })
}
// Shingled lower blankets wrap under the octagonal load beam. The
// displaced edge returns to the beam instead of ending on a plane.
function apronFoil(b,q,i){
 const m='copper',at=(x,v,r=0)=>polar(q,3.937+r,5.88+v*.422,x)
 if(!b.fine){
  b.box(polar(q,3.842,6.078),[.268,3.27,.448],m,0,q)
  return
 }
 const split=.23+.42*sin(7.2*i+.26)
 for(const [left,right,layer] of [[-1.627,split+.037,0],[split,1.627,1]]){
  function point(u,v,d=0){
   const x=left+u*(right-left),t=i*6+x
   const gather=.005*sin(t*17+v*6)+.003*cos(x*37-7*v+i)
   const fold=.005*cos(9*v+sin(5*x+3*i))+gather
   const curl=.035*layer*(1-u)**17*(1-v)**6
   const z=.023*sin(5*t)*sin(PI*u)+.036*sin(PI*u)**2
   const p=at(x,v,d+layer*.012+.015+fold*(.26+.74*sin(PI*v))+.019*sin(PI*v)+curl)
   p[2]-=z*(1-v)+curl
   return p
  }
  const n=Math.ceil((right-left)*21)
  b.grid(n,8,(u,v)=>{
   const s=.5+(left+u*(right-left))/3.254
   b.vert(point(u,v),'flashing',.84+.16*sin(PI*v),i%2?1-s:s,(8+128*v)/144)
  })
  b.grid(n,1,(u,v)=>b.vert(v?point(u,0):at(left+u*(right-left),.09,-.16),m,.8))
  if(layer){
   // The titanium edge is caught under an amber splice at the foot
   // of the open lap. Keep it flush along the irregular folded lip.
   b.grid(2,12,(u,v)=>b.vert(point(u*.019,v,.004),i%3?'silver':'bronze'))
   b.grid(4,2,(u,v)=>b.vert(point(u*.072,.14+.064*v+.029*u,.006),'bronze'))
   b.grid(1,1,(u,v)=>b.vert(point(u*.064,.72+v*.081,.007),'alloy'))
  }
 }
}
// Pressure bottles hang outside the lanes. Each has two saddles, a
// relief valve above the jacket and a return line to the manifold.
function bottle(b,q,t,base,length,r){
 const {rod,box,fine}=b
 const at=(z,x=0,d=0)=>polar(q,4.024+r+d,base+z,t+x)
 const span=length-2*r
 const seg=fine?9:3
 b.grid(fine?36:9,fine?32:7,(u,v,i,j)=>{
  const a=tau*u,k=(fine?32:7)-j
  const arc=(min(j,seg)-min(k,seg))*PI/(2*seg)
  const y=(j-seg)/(fine?14:1)
  const z=r+r*sin(arc)+span*Math.max(0,min(1,y))
  const crease=.005*cos(15*a+7*z+t)+.008*sin(21*z+2*sin(4*a-3*z)+q)
  const d=(r+(fine?crease:0))*cos(arc)
  b.vert(at(z,d*sin(a),d*cos(a)),'gold',.9+.1*cos(3*a+q))
 })
 for(const z of [.31,length-.32]){
  box(at(z,0,-r-.024),[.159,.315,.137],'alloy',.019,q)
  if(!fine)continue
  rod(at(z-.018),at(z+.018),r+.009,'brushed',36,r+.009,false)
  for(const s of sides){
   box(at(z,s*.129,-r*.74),[.136,.045,.094],'dark',.01,q)
   rod(at(z,s*.129,-.09),at(z,s*.129,-.061),.026,'steel',6)
  }
 }
 rod(at(.057),at(-.061),.068,'brushed',32)
 if(fine){
  rod(at(-.054),at(-.097),.049,'dark',6)
  rod(at(length-.041),at(length+.038),.062,'steel',32)
  rod(at(length+.038),at(length+.074),.039,'alloy',6)
 }else rod(at(length-.047),at(length+.073),.06,'brushed',6,.042,false)
 b.pipe([at(-.084),at(-.146),at(-.168,-.025,-.027),at(-.168,-.08,-.192),
  at(-.121,-.135,-.304),at(-.077,-.151,-.34)],.022,'brushed',10)
 b.pipe([at(length+.062),at(length+.11),at(length+.139,.028),at(length+.139,.126),
  at(length+.046,.201),at(.323,.22,-.024),at(.206,.217,-.165),at(.206,.217,-.348)],.013,'steel')
}

function bay(b,i){
 const {fine,box,rod}=b
 const q=i*PI/4,at=(r,h,t=0)=>polar(q,r,h,t)
 const panel=(t,w,m)=>{
  box(at(3.902,6.822,t),[.105,w,1.058],m,.012,q)
  if(!fine)return
  for(const s of sides){
   const x=t+s*(w/2-.048)
   for(const z of [6.349,6.825,7.29]){
    rod(at(3.954,z,x),at(3.958,z,x),.018,'titanium',16,.017,false)
    rod(at(3.957,z,x),at(3.966,z,x),.014,'alloy',6)
    rod(at(3.966,z,x),at(3.968,z,x),.014,'brushed',6,.012)
   }
   for(const z of [6.361,7.291])box(at(3.958,z,t+s*(w/2-.155)),[.016,.092,.037],'alloy',.005,q)
  }
 }
 apronFoil(b,q,i)
 box(at(3.913,7.493),[.142,3.25,.281],'paint',.015,q)
 box(at(3.921,7.667),[.146,3.264,.066],'brushed',.008,q)
 if(fine){
  box(at(3.92,7.354),[.102,3.25,.034],'dark',.007,q)
  box(at(3.9,6.298),[.123,3.25,.029],'brushed',.005,q)
  for(let k=-5;k<=5;k++){
   const t=k*.301
   rod(at(3.982,7.587,t),at(3.999,7.587,t),.016,'steel',6)
   if(k%2===0)rod(at(3.982,7.395,t),at(3.996,7.395,t),.014,'alloy',6)
  }
 }
 if(i===2||i===6){
  panel(-.264,2.682,i===2?'enamel':'ivory')
  panel(1.368,.567,i===2?'silver':'alloy')
  // Access cover. The number shares the paint between the hinge
  // leaves and the two quarter-turn hold-downs.
  if(i===2)mark(b,at(3.956,6.848,-.178),q,1.092,.44,'L27')
  if(i===2&&!fine)b.pipe([at(4.031,7.42,1.331),at(4.036,7.2,1.312),
   at(4.004,7.013,1.16),at(4.004,6.5,1.16),at(3.93,6.392,1.17)],.017,'dark',4)
  if(i===2&&fine){
   for(const s of sides){
    const t=-.264+s*.991
    box(at(3.959,7.28,t),[.012,.213,.108],'alloy',.005,q)
    for(let k=-1;k<=1;k++)
     rod(at(3.967,7.326,t+k*.069-.032),at(3.967,7.326,t+k*.069+.032),.024,k?'brushed':'dark',16)
    for(const u of sides)rod(at(3.964,7.253,t+u*.076),at(3.974,7.253,t+u*.076),.012,'steel',6)
    const z=6.419
    rod(at(3.951,z,t),at(3.958,z,t),.064,'dark',32)
    rod(at(3.958,z,t),at(3.963,z,t),.055,'brushed',32)
    box(at(3.966,z,t),[.009,.082,.016],'black',.003,q)
   }
   // Inspection lead pinned against the narrow foil bay.
   const lead=[[4.029,7.422,1.331],[4.05,7.301,1.331],[4.051,7.196,1.312],
    [4.04,7.123,1.209],[4.003,7.015,1.159],[4.003,6.495,1.159],[3.92,6.395,1.173]]
   for(const s of sides)b.pipe(lead.map(([r,h,t])=>at(r,h,t+.014*s)),.011,s<0?'carbon':'steel',8)
   for(const h of [6.59,7.013]){
    box(at(3.979,h,1.16),[.093,.137,.032],'brushed',.008,q)
    rod(at(4.023,h,1.2),at(4.035,h,1.2),.013,'dark',6)
   }
   rod(at(3.981,7.42,1.331),at(4.043,7.42,1.331),.048,'brushed',6)
  }
  if(i===6&&fine){
   for(let j=-3;j<=3;j++)
    box(at(3.969,6.826+.08*j,.266),[.036,1.04,.042],'alloy',.007,q)
  }
 }else if(i===3||i===5){
  // Exposed diagonals leave a gap to the foil inner bulkhead.
  box(at(3.778,6.827),[.08,3.144,1.146],i===3?'copper':'gold',.016,q)
  for(const s of sides){
   rod(at(3.919,6.325,1.566*s),at(3.919,7.328,.22*s),.049,'brushed')
   if(fine)for(const z of [6.365,7.273]){
    const t=s*(z<7?1.49:.297)
    box(at(3.941,z,t),[.074,.206,.162],'brushed',.014,q)
    rod(at(3.967,z,t),at(3.997,z,t),.034,'dark',6)
   }
  }
 }else if(i===0||i===4){
  panel(-1.144,.935,'paint')
  panel(.178,1.697,i?'paint':'ivory')
  panel(1.319,.571,'silver')
  if(!fine)box(at(4.01,6.86,i?.16:-.57),[.11,.214,1.208],'alloy',0,q)
  if(fine){
   const atX=(d,z,x)=>at(d,z,i?.16+x:-.57+x)
   box(atX(3.968,6.826,0),[.052,.22,1.055],'dark',.009,q)
   for(const t of [-.056,.008,.069]){
    rod(atX(4.012,6.233,t),atX(4.012,7.463,t),.026,'brushed',12)
    for(const z of [6.362,7.317])rod(atX(4.012,z,t),atX(4.012,z+.049,t),.033,'alloy',6)
   }
   for(const z of [6.224,7.465]){
    box(atX(4.013,z,0),[.106,.274,.088],'alloy',.011,q)
    for(const s of sides)rod(atX(4.065,z,s*.104),atX(4.077,z,s*.104),.013,'steel',6)
   }
   box(atX(4.026,6.924,0),[.094,.243,.633],'paint',.028,q)
   for(const z of [6.639,7.194])box(atX(4.074,z,0),[.009,.223,.035],'brushed',.003,q)
  }
 }else{
  wall(b,q,i)
 }
 // One shared corner cap, rather than two intersecting flange ends.
 box(polar(q+PI/8,4.254,6.827),[.099,.121,1.065],'brushed',.009,q+PI/8)
 if(i===0)bottle(b,q,.787,6.403,1.676,.218)
 if(i===1)bottle(b,q,1.092,6.384,1.379,.175)
 if(i===5)bottle(b,q,-1.117,6.355,1.532,.202)
}

function deck(b){
 const {box,rod,fine}=b
 const disk=(z,h,r,m)=>rod([0,0,z],[0,0,z+h],r,m,32)
 disk(5.99,.29,3.93,'copper')
 disk(6.23,1.22,3.83,'dark')
 disk(7.42,.231,3.98,'alloy')
 // Eight load-bearing bays on top of the circular thrust structure.
 for(let i=0;i<8;i++){
  const q=i*PI/4
  b.grid(1,1,(u,v)=>b.vert(polar(q,v*3.974,7.654,v*(.5-u)*3.292),'dark'))
 }
 // The two roller beds under each pod share its shoe spacing. The
 // outboard pair stops short of the bevel, the inboard pair of the mast.
 function track(x,y0,y1){
  const len=y1-y0,y=.5*(y0+y1)
  box([x,y,7.659],[.25,len,.009],'black',.003)
  for(const side of sides){
   const edge=x+.105*side
   box([edge,y,7.676],[.04,len,.044],'alloy',.005)
   box([edge-side*.009,y,7.698],[.013,len-.021,.004],'steel',.001)
  }
  for(let i=-5;i<=9;i++){
   const h=.41*i
   if(h>y1-.064)continue
   const axle=dx=>[x+dx,h,7.659]
   rod(axle(-.065),axle(.065),.041,'brushed',16,.041,false)
   for(const side of sides){
    // The outer ends retain their black bushings. Only the strip in
    // contact with the shoe is burnished through to bare metal.
    rod(axle(.065*side),axle(.09*side),.041,'dark',16,.041,false)
    rod([x+side*.114,h,7.697],[x+side*.114,h,7.7],.009,'dark',6)
   }
   if(h+.3<y1)box([x,h+.206,7.666],[.171,.232,.02],'dark',.005)
  }
 }
 const plate=(x,y,w,d)=>box([x,y,7.67],[w,d,.032],fine?'tread':'alloy',.005)
 plate(0,.67,.412,6.43)
 for(const s of sides){
  for(const t of sides){
   plate(s*1.609,t*1.15,2.27,2.286)
   plate(s*1.053,t*3.10,1.153,1.586)
   // Cut the exposed walkway on the same diagonal as the edge beam.
   b.grid(1,1,(u,v)=>{
    const x=1.646+1.097*u
    b.vert([s*x,t*(2.307+v*(3.23-x)),7.686],fine?'tread':'alloy')
   },s!==t)
   if(fine){
    box([s*1.636,t*3.1,7.68],[.03,1.586,.033],'steel',.006)
    for(const k of sides)
     box([s*(1.053+.525*k),t*3.10,7.685],[.021,1.55,.009],'brushed',.003)
   }
  }
  if(fine){
   track(s*.34,-2.55,3.90)
   track(s*2.88,-2.45,2.45)
  }else{
   box([s*.34,.675,7.675],[.25,6.45,.05],'steel')
   box([s*2.88,0,7.675],[.25,4.9,.05],'steel')
  }
  for(const y of [-1.71,-.57,.57,1.71])plate(s*3.343,y,.651,1.135)
 }
 
 for(let i=0;i<8;i++)bay(b,i)
 for(const s of sides){
  for(const t of sides){
   const y=t*2.08
   box([s*3.117,y,7.81],[.206,.29,.265],'dark',.024)
   box([s*.106,y,7.78],[.195,.253,.2],'steel',.02)
   if(fine){
    // Open forks leave the entire vertical path of the shoe clear.
    for(const k of sides){
     box([s*3.12,y+k*.104,7.869],[.183,.049,.177],'brushed',.014)
     rod([s*3.126,y+k*.126,7.867],[s*3.126,y+k*.16,7.867],.041,'alloy',12)
     rod([s*3.126,y+k*.16,7.867],[s*3.126,y+k*.169,7.867],.025,'dark',6)
    }
    rod([s*3.126,y-.106,7.867],[s*3.126,y+.106,7.867],.032,'steel',12)
    box([s*3.078,y,7.88],[.123,.14,.19],'alloy',.013)
    box([s*3.06,y,7.973],[.097,.156,.024],'accent',.006)
    box([s*.134,y,7.884],[.127,.117,.046],'dark',.009)
    rod([s*.143,y-.109,7.886],[s*.143,y+.109,7.886],.023,'steel',12)
   }else box([s*3.067,y,7.86],[.111,.214,.25],'accent')
  }
  for(const y of [-2.31,-1.19,0,1.19,2.31]){
   rod([s*3.5,y,7.65],[s*3.5,y,8.32],.032,'steel',8)
   if(fine)rod([s*3.5,y,7.64],[s*3.5,y,7.81],.063,'dark',10)
  }
  for(const h of [7.98,8.32])rod([s*3.5,-2.32,h],[s*3.5,2.32,h],.033,'steel',8)
 }
 mast(b)
}


function hull(b){
 frame(b,TANKS,tank)
 shield(b,ENGINES)
 deck(b)
 instruments(b,mark)
 service(b,mark)
 around(4,q=>gear(b,q+PI/4))
 for(const p of ENGINES)engine(b,p)
}
const caches=new WeakMap()
function parts(kit,fine){
 if(!caches.has(kit))caches.set(kit,new Map())
 const cache=caches.get(kit)
 return (name,draw)=>{
  const id=name+Number(fine)
  if(!cache.has(id)){
   const b=builder(fine,name==='L27')
   draw(b)
   cache.set(id,b.geometry())
  }
  const mesh=new T.Mesh(cache.get(id),finish(kit,name.startsWith('cargo-')?name:''))
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
 }
}
function loader(root,kit,fine){
 const make=parts(kit,fine)
 const boxes=[0,1].map(i=>make('cargo-'+i,b=>cargo(b,i,mark)))
 root.add(...boxes)
 const pose=crane(make,root)
 return t=>{
  pose(t).boxes.forEach((v,i)=>boxes[i].position.fromArray(v))
 }
}
export function cargoLander(p,kit,fine=false,approach=false){
 const body=parts(kit,fine)('L27',hull)
 body.rotation.z=p.yaw||0
 if(approach){
  const move=loader(body,kit,fine)
  move(0)
  body.userData.flight=(t,height)=>{
   move(t)
   for(const child of body.children)if(child.name.startsWith('cargo-')&&child.isMesh)child.position.z-=t>=160?height:0
  }
 }
 return body
}
export function unloading(apron,p,origin,kit){
 const root=new T.Group()
 root.name='unloading'
 root.position.set(origin.x-p.x,origin.y-p.y,0)
 root.rotation.z=origin.yaw||0
 apron.add(root)
 let detailed=false,move=loader(root,kit,false),cuts
 move(0)
 // Keep the two boxes first under the active root. The cabin survey
 // reads their positions even when the crane itself is out of view.
 root.userData.visitGeometry=session=>{
  if(!cuts){
   const spare=new T.Group(),alternate=loader(spare,kit,!detailed)
   cuts=new Map([[detailed,{children:root.children.slice(),move}],
    [!detailed,{children:spare.children.slice(),move:alternate}]])
   session?.addEventListener('end',()=>{cuts=null},{once:true})
  }
  const stock=[]
  for(const o of cuts.get(!detailed).children)o.traverse(c=>{if(c.geometry)stock.push(c.geometry)})
  return stock
 }
 return (time,fine=false)=>{
  if(detailed!==fine){
   root.clear()
   detailed=fine
   if(cuts){
    const cut=cuts.get(fine)
    root.add(...cut.children)
    move=cut.move
   }else move=loader(root,kit,fine)
  }
  move(flight(time).t)
 }
}
