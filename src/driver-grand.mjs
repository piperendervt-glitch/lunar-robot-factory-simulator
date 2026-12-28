// The wide coil line. Its cross-section grows with the bore, but bolts,
// handrails, ladders, racks and cables keep the size of the hands and
// machines that use them. SI, with b the bore over the first one of 0.7 m.
import {box as B,cyl as C,rod as R,group,along,lathe,loft} from './mesh.mjs'
import {driverShoulder} from './driver-physics.mjs'
import {bolts,cable} from './works-shapes.mjs'

const {max,min,floor,ceil,round,hypot,PI}=Math
const sides=[-1,1],white='f2f0e6',shell='dcdddb',iron='586574',dark='3a424c',black='17202c',alu='bdc4c8',steel='c3c5c1',
 copper='bc8260',orange='de511b',sea='377c94',slab='999b99',stone='ad9988',bed='958677',grate='7e858b'
const beam=(a,b,w,h,color)=>along(a,b,d=>B(0,0,d/2,w,h,d,color))
const wrap=(lo,hi,r0,r1,tint,n)=>lathe([[lo,r0],[lo,r1],[hi,r1],[hi,r0],[lo,r0]],tint,n,-.22,PI+.44)
export const grandStep=b=>10/max(1,round(10/b))
// Rack modules of the real installed count on this step of the track.
export const grandBanks=(count,i,steps)=>floor((i+1)*count/steps)-floor(i*count/steps)

// A handrail along x at height z: posts, two rails and a toe board.
function railing(length,y,z,l){
 const n=max(1,round(length/1.7))
 for(let i=0;i<n;i++)R([length*(i+.5)/n,y,z],[length*(i+.5)/n,y,z+1.1],.021,copper,l>1?8:4)
 for(const h of l>1?[.55,1.1]:[1.1])R([0,y,z+h],[length,y,z+h],.021,copper,l>1?8:4)
 if(l>1)B(length/2,y,z+.07,length,.012,.13,alu)
}
export function ladder(h,l,w=.44){
 for(const i of sides)R([0,i*w/2,0],[0,i*w/2,h],.022,alu,6)
 if(l>1)for(let z=.3;z<h;z+=.3)R([0,-w/2,z],[0,w/2,z],.014,steel,6)
}
function module(storage,switching,l){
 if(storage==='flywheel'){
  C(-.212,0,.254,.172,.4,alu,l>1?18:8,l>1?.022:0)
  if(l>1){
   for(const h of [.108,.412])C(-.212,0,h,.179,.04,iron,18)
   C(-.212,0,.473,.11,.04,iron,14);bolts(-.212,0,.455,8,.145,.011)
  }
 }else for(const a of sides)for(const c of sides){
  C(-.211+a*.086,.088*c,.25,.08,.39,steel,l>1?12:6)
  if(l>1)C(-.211+a*.086,.088*c,.455,.03,.03,copper,8)
 }
 B(.177,0,.251,.328,.31,.402,shell,l>1?.02:0,l>1?.01:0)
 B(.177,0,.41,.332,.314,.03,switching==='local'?sea:orange)
 if(l<2)return
 for(let i=0;i<6;i++)B(.177,0,.1+i*.034,.333,.315,.012,iron)
 for(const i of sides){
  R([.177+.09*i,-.165,.33],[.177+.09*i,.165,.33],.012,black,6)
  C(.177+.08*i,0,.475,.024,.05,copper,8)
 }
}
function racks(length,b,n,d,l){
 const inner=.6*b,z=-.945*b,deep=.42,cols=max(1,floor((length-.12)/.9)),pitch=length/cols
 for(const [k,side] of sides.entries()){
  const mine=k?floor(n/2):ceil(n/2),y=side*(inner+deep/2)
  if(!mine)continue
  const tiers=ceil(mine/cols),high=tiers*.62+.1
  for(let i=0;i<=cols;i++){
   const x=min(length-.03,max(.03,i*pitch))
   for(const s of l>1?sides:[0])B(x,y+s*.19,z+high/2,.05,l>1?.05:.4,high,iron)
  }
  for(let t=0;t<=tiers;t++)for(const s of sides)B(length/2,y+s*.2,z+.05+t*.62,length,.04,.055,iron)
  for(let i=0;i<mine;i++)group([(i%cols+.5)*pitch,y,z+.08+.62*floor(i/cols)],0,()=>module(d.storage,d.switching,l))
  // Pulse feeders climb from the racks to the coil terminals.
  if(l>1)for(let i=0;i<min(6,mine);i++){
   const x=length*(.5+.055*(i-2.5))
   cable([[x,side*(inner+.05),z+high-.05],[x,side*(inner+.05),z+high+.18],[x,side*.52*b,z+high+.18],[x,side*.52*b,-.2*b]],.028,black)
  }
 }
}
// One coil bay between two joints: x runs down the line from 0 to length.
function coilBay(length,gap,b,n,d,l,finished){
 const mid=length/2,L=length
 for(const side of sides){
  // Box girders with flanges, stiffeners and spliced ends.
  const y=side*.469*b
  B(mid,y,-.775*b,L,.07*b,.3*b,iron)
  for(const z of [-.93,-.62])B(mid,y,z*b,L,.17*b,.028*b,alu)
  if(l>1){
   const m=max(2,round(L/.8))
   for(let i=0;i<m;i++)for(const s of sides)B((i+.5)*L/m,y+s*.055*b,-.775*b,.025,.045*b,.28*b,steel)
   for(const x of [.16,L-.16])for(const s of sides){
    B(x,y+s*.038*b,-.775*b,.3,.018,.22*b,steel)
    for(const h of [-.06,0,.06])for(const t of [-.08,.08])R([x+t,y+s*.038*b,(-.775+h)*b],[x+t,y+s*(.038*b+.026),(-.775+h)*b],.019,iron,6)
   }
  }
  // Guide channel, its running strip and the feed conductors.
  const g=side*.445*b
  B(mid,g,-.048*b,L,.07*b,.23*b,iron)
  B(mid,g,.079*b,L,.088*b,.024*b,alu)
  for(const s of sides)B(mid,g+s*.022*b,.101*b,L-gap,.018*b,.018*b,copper)
  B(mid,side*.312*b,-.216*b,L,.071*b,.05*b,steel)
  B(mid,side*.312*b,-.262*b,L,.018*b,.05*b,iron)
  for(const [i,h] of [-.05,-.09,-.13,-.17].entries())R([0,side*.512*b,h*b],[L,side*.512*b,h*b],.0105*b,i%2?alu:copper,l>1?10:5)
  if(l>1)for(let x=.25;x<L;x+=.6)B(x,side*.506*b,-.11*b,.05,.045*b,.16*b,dark)
 }
 // The winding pack: a former, many turns and a clamp at each end.
 const w=.4*L,N=l>1?36:14
 along([0,0,0],[1,0,0],()=>{
  wrap(mid-w,mid+w,.358*b,.412*b,iron,N)
  for(const s of sides)wrap(mid+s*w-.05,mid+s*w+.05,.349*b,.458*b,shell,N)
  const m=l>1?max(6,round(2*w/.17)):5
  for(let i=0;i<m;i++){
   const c=mid-w+.1+(2*w-.2)*(i+.5)/m,h=(2*w-.2)/m*.37
   wrap(c-h,c+h,.354*b,.438*b,i%6===5?copper:alu,N)
  }
 })
 for(const x of [mid-w*.72,mid+w*.72]){
  // Saddles carry the coil on the deck. The middle stays open for the cart.
  B(x,0,-.545*b,.09*b,1.3*b,.09*b,finished?slab:'d8c8ae',.01)
  for(const side of sides){
   B(x,side*.462*b,-.42*b,.075*b,.1*b,.22*b,iron)
   B(x,side*.45*b,-.27*b,.13*b,.17*b,.11*b,steel,.02,.01)
   if(l<2)continue
   beam([x,side*.62*b,-.5*b],[x,side*.52*b,-.24*b],.03*b,.022*b,steel)
   for(const t of sides)for(const s of sides)C(x+t*.045*b,side*.45*b+s*.055*b,-.205*b,.03,.05,iron,6)
  }
 }
 for(const side of sides)for(const s of sides){
  // Terminal boxes at both lips of the winding.
  const x=mid+s*w*.5
  B(x,side*.493*b,-.03*b,.09*b,.075*b,.22*b,finished?shell:orange,.012,.006)
  if(l<2)continue
  B(x,side*.493*b,.09*b,.11*b,.085*b,.022*b,iron,.01)
  for(const t of [-1,0,1])C(x+t*.03*b,side*.493*b,.118*b,.012*b,.035*b,t?copper:steel,10)
  for(const h of [-.09,-.05,-.01])B(x,side*.532*b,h*b,.07*b,.005,.012*b,iron)
 }
 // The installed feeds and the coolant pipes lie under the cart's path.
 const feeds=min(12,(d.feeds||1)*2)
 B(mid,0,-.935*b,L,.05*feeds+.2,.03,grate)
 for(const s of sides)B(mid,s*(.025*feeds+.1),-.935*b+.06,L,.02,.13,grate)
 for(let i=0;i<feeds;i++)R([0,.05*(i-(feeds-1)/2),-.935*b+.04],[L,.05*(i-(feeds-1)/2),-.935*b+.04],.019,i%4<2?black:dark,l>1?8:4)
 for(const s of sides)R([0,s*.2*b,-.87*b],[L,s*.2*b,-.87*b],.028*b,s>0?steel:alu,l>1?14:6)
 if(l>1)for(const s of sides)for(const x of [L*.25,L*.75]){
  B(x,s*.2*b,-.915*b,.08,.075*b,.06*b,iron)
  C(x,s*.2*b,-.835*b,.045,.05,copper,10)
 }
 racks(L,b,n,d,l)
 // Walkway outside the racks, where the bed is wide enough for a person.
 const free=b-.6*b-.5
 for(const side of sides){
  if(free>.55)B(mid,side*(b-.06-free/2),-.925*b,L,free-.08,.035,grate)
  if(free>.55&&l>1)for(let x=.2;x<L;x+=.4)B(x,side*(b-.06-free/2),-.925*b+.02,.03,free-.1,.012,steel)
  railing(L,side*(b-.07),-.945*b,l)
 }
}

function bent(a,f,point,b,l){
 const z=a.z-a.ground,h=z-.985*b,leg=.09*b,wide=.62*b,half=.3*b
 // Every leg stands on the soil at its own side of the span.
 const stand=[-half,half].map(x=>{const p=f(a.s+x);return {p,low:-(p.z-p.ground)}})
 const at=(i,y,z)=>point(stand[i].p,y,z)
 if(!l){
  for(const i of [0,1])for(const s of sides)beam(at(i,s*wide,stand[i].low),at(i,s*wide,-.98*b),leg,leg,stone)
  return
 }
 const n=max(1,round(h/(1.25*b))),node=(i,s,k)=>at(i,s*wide,stand[i].low+(-1.02*b-stand[i].low)*k/n)
 for(const i of [0,1]){
  for(const s of sides){
   beam(node(i,s,0),node(i,s,n),leg,leg,stone)
   const q=node(i,s,0)
   C(q[0],q[1],q[2]+.03*b,.2*b,.12*b,'988679',l>1?24:10,.02*b)
   if(l>1){
    B(q[0],q[1],q[2]+.105*b,.2*b,.2*b,.035,steel);bolts(q[0],q[1],q[2]+.105*b+.03,8,.082*b,.03)
    for(let k=1;k<=n;k++){const c=node(i,s,k);B(c[0],c[1],c[2]-.05*b,leg+.05,leg+.05,.1*b,steel,.01)}
   }
  }
  for(let k=1;k<=n;k++)beam(node(i,-1,k),node(i,1,k),.045*b,.045*b,alu)
  for(let k=0;k<n;k++){R(node(i,-1,k),node(i,1,k+1),.011*b,steel,6);R(node(i,1,k),node(i,-1,k+1),.011*b,steel,6)}
 }
 for(const s of sides){
  for(let k=1;k<=n;k++)beam(node(0,s,k),node(1,s,k),.045*b,.045*b,alu)
  for(let k=0;k<n;k++){R(node(0,s,k),node(1,s,k+1),.011*b,steel,6);R(node(1,s,k),node(0,s,k+1),.011*b,steel,6)}
  beam(at(0,s*.469*b,-1.02*b),at(1,s*.469*b,-1.02*b),.16*b,.07*b,iron)
 }
 for(const i of [0,1])beam(at(i,-b,-1.02*b),at(i,b,-1.02*b),.09*b,.08*b,iron)
 if(l>1){
  // The way up for whoever services the coils, outside one pair of legs.
  const lo=at(1,wide+leg/2+.16,stand[1].low),hi=at(1,wide+leg/2+.16,-1.06*b)
  along(lo,hi,d=>{
   ladder(d,l)
   for(let z=2.4;z<d;z+=.9)for(let k=0;k<4;k++){
    const u=k*PI/3,v=u+PI/3
    if(k<3)R([.36*Math.sin(u),-.36*Math.cos(u)*.62,z],[.36*Math.sin(v),-.36*Math.cos(v)*.62,z],.012,copper,5)
   }
   for(const k of [1,2])if(d>3)R([.36*Math.sin(k*PI/3),-.36*Math.cos(k*PI/3)*.62,2.4],[.36*Math.sin(k*PI/3),-.36*Math.cos(k*PI/3)*.62,d],.012,copper,5)
  })
 }
}

export function grandway(d,lo,hi,level,road,f,finished=false){
 const b=d.bore,step=level?grandStep(b):10,steps=round(100/step)
 const yaw=PI/2-d.az*PI/180,u=Math.cos(yaw),v=Math.sin(yaw)
 const point=(p,y,z)=>[p.x-y*v,p.y+y*u,p.z+z]
 const gap=(d.gap||4)*.001
 for(let i=round(lo/step);i*step<hi-1e-6;i++){
  const s=i*step,t=min(hi,s+step),p=f(s),q=f(t),L=t-s
  const frame=(y,z,w,h,c)=>beam(point(p,y,z),point(q,y,z),w,h,c)
  const seg=d.sections[floor(s/100+1e-9)]??d.job?.seg,fill=seg?.fillHeight??1
  const banked=min(p.z-p.ground,q.z-q.ground)<=b+fill+.05
  if(banked){
   const toe=a=>b+driverShoulder(a.z-a.ground,fill,b)
   const at=(a,side)=>{const [x,y]=point(a,side*toe(a),0);return (level?road(x,y):a.ground)-a.z}
   for(const side of sides){
    const face=a=>{
     const e=side*toe(a),h=at(a,side)
     return [point(a,side*b-.05,-b),point(a,side*b+.05,-b),point(a,e+.05,h),point(a,e-.05,h)]
    }
    loft([face(p),face(q)],bed)
   }
  }
  if(seg?.broken){
   // The failed span and its coils lie on the bench or on the soil below.
   const down=a=>a.z-a.ground<=b+fill?-.9*b:a.ground-a.z+.1*b
   if(banked)frame(0,-.975*b,2*b,.05*b,stone)
   for(const k of sides){
    // Bent girders with their flanges torn off, scorched where they failed.
    const e=(a,j)=>point(a,k*(.42+.13*((j*5+(k>0?2:0))%3))*b,down(a)+((j*3+(k>0?1:0))%4)*.045*b)
    const g=e(p,i),h=e(q,i+1),m=g.map((x,j)=>(x+h[j])/2+(j===2?.05*b:k*.06*b*(i%2?1:-1)))
    beam(g,m,.07*b,.27*b,iron);beam(m,h,.07*b,.27*b,iron)
    if(!level)continue
    for(const [x,y] of [[g,m],[m,h]])for(const z of [-.14,.14])beam([x[0],x[1],x[2]+z*b],[y[0],y[1],y[2]+z*b],.15*b,.024*b,z>0?'6d5148':steel)
    cable([[g[0],g[1],g[2]+.16*b],[m[0]+k*.3*b*v,m[1]-k*.3*b*u,m[2]+.02*b],[h[0],h[1],h[2]+.17*b]],.02,black)
   }
   if(level){
    const a=f(s+L*.4),[x,y,z]=point(a,(i%3-1)*.5*b,down(a)+.12*b)
    along([x,y,z],[x+u+.3*(i%2),y+v,z+.12],()=>{wrap(-.2*L,.15*L,.36*b,.42*b,'8a6a58',level>1?28:12);wrap(-.05*L,.02*L,.35*b,.455*b,iron,level>1?28:12)})
    for(let k=0;k<4;k++){const m=point(a,(((i*7+k*5)%9)/4.5-1)*b,down(a)+.02*b);B(m[0],m[1],m[2],.3+.12*k,.35,.2,k%2?dark:shell,.04)}
   }
   continue
  }
  // Fired slabs on the bank, a ribbed steel deck between the piers.
  frame(0,-.972*b,2*b,.05*b,banked?stone:slab)
  if(!banked){
   for(const k of sides)frame(k*.965*b,-1.02*b,.05*b,.12*b,iron)
   if(level)for(const x of [.25,.75]){const a=f(s+x*L);beam(point(a,-.95*b,-1.02*b),point(a,.95*b,-1.02*b),.03*b,.06*b,steel)}
  }else if(level>1)for(const k of sides)for(const x of [.02,.52]){
   const a=point(f(s+x*L),-b,-.9465*b),c=point(f(s+x*L),b,-.9465*b);if(k>0)beam(a,c,.02,.004,'857a70')
  }
  if(!banked&&abs10(s)&&p.pier!==false)bent(p,f,point,b,level)
  const count=grandBanks(seg?.banks??d.banks??1,i,steps)
  if(!level){
   for(const k of sides){
    frame(k*.469*b,-.773*b,.113*b,.387*b,iron)
    frame(k*.431*b,-.12*b,.15*b,.32*b,'7d8791');frame(k*.445*b,.09*b,.09*b,.03*b,copper)
    if(count)frame(k*(.6*b+.21),-.945*b+.031*ceil(count/22)*10,.42,.62*ceil(count/22),dark)
   }
   frame(0,-.4*b,.86*b,.1*b,iron)
   continue
  }
  const start=point(f(s+gap/2),0,0),end=point(f(t-gap/2),0,0)
  along(start,end,l=>along([0,0,0],[0,-1,0],()=>coilBay(l,gap,b,count,{...d,feeds:seg?.feeds??d.feeds},level,finished),[1,0,0]))
 }
}
const abs10=s=>Math.abs(s-10*round(s/10))<.01

// Human-size fittings of the wide loading bay. x runs down the line, the
// door is at x=0, the pad at z=-b. The hull itself is the scaled small one.
export function grandBay(b,l){
 const deck=-.35*b,roof=.51*b,back=-1.54*b,front=-.62*b,side=.53*b
 const rails=(z,x0,x1,y)=>{
  const post=(x,y)=>R([x,y,z],[x,y,z+1.1],.021,copper,l>1?8:4),bar=(p,q,h)=>R([...p,z+h],[...q,z+h],.021,copper,l>1?8:4)
  for(const s of sides){
   const n=max(2,round((x1-x0)/1.6));for(let i=0;i<=n;i++)post(x0+(x1-x0)*i/n,s*y)
   for(const h of [.55,1.1])bar([x0,s*y],[x1,s*y],h)
  }
  const n=max(2,round(2*y/1.6));for(let i=1;i<n;i++)post(x0,-y+2*y*i/n)
  for(const h of [.55,1.1])bar([x0,-y],[x0,y],h)
 }
 rails(roof,back+.06*b,front-.02*b,side*.94)
 rails(deck,back,-.08*b,.655*b)
 // Ladders from the soil to the deck and on to the roof.
 for(const [z0,z1,x] of [[-b,deck+1,back-.12],[deck,roof+1,-1.545*b]])group([x,.3*b,z0],0,()=>ladder(z1-z0,l))
 for(const s of sides){
  // Service door, its lamp and the plate with the line's warning stripes.
  const x=-1.44*b
  B(-.8*b,s*.572*b,deck+1.1,1.05,.1,2.1,shell,.06,.02)
  B(-.8*b,s*.572*b+s*.055,deck+1.55,.42,.02,.42,black,.05)
  R([-.8*b+.36,s*.572*b+s*.09,deck+.9],[-.8*b+.36,s*.572*b+s*.09,deck+1.2],.02,copper,8)
  B(-.8*b,s*.572*b+s*.09,deck+2.32,.5,.2,.08,iron,.02)
  if(l>1)for(let i=0;i<9;i++)B(-.8*b-.44+.11*i,s*.572*b+s*.056,deck+.22,.055,.012,.24,i%2?black:copper)
  // Coolant loops and the power conduits along the plinth.
  for(let i=0;i<3;i++)cable([[x,s*(.69*b+.02),-b+.3+.16*i],[-.35*b,s*(.69*b+.02),-b+.3+.16*i],[-.12*b,s*.6*b,-b+.3+.16*i],[0,s*.6*b,-b+.3+.16*i]],.045,i===1?steel:dark)
  if(l>1)for(let q=0;q<5;q++)B(x+.3+q*.26*b,s*(.675*b),-b+.46,.06,.12,.55,iron)
 }
 // The second hoist and the bin that keeps the belt from waiting.
 const hx=-1.24*b
 group([hx,-.2*b,roof],0,()=>{
  C(0,0,.42*b,.17*b,.42*b,shell,l>1?32:12,.02*b)
  lathe([[.08*b,.06*b],[.21*b,.17*b],[.21*b,.15*b],[.08*b,.04*b],[.08*b,.06*b]],steel,l>1?32:12)
  C(0,0,.64*b,.15*b,.03*b,iron,l>1?32:12);C(0,0,.67*b,.05*b,.05*b,steel,16)
  if(l>1){for(const z of [.24,.42,.6])C(0,0,z*b,.176*b,.018*b,steel,32);bolts(0,0,.66*b,12,.13*b,.025)}
  for(const x of sides)for(const y of sides)R([x*.15*b,y*.15*b,0],[x*.15*b,y*.15*b,.4*b],.016*b,iron,8)
 })
 group([hx,.22*b,roof],0,()=>{
  for(const x of sides)for(const y of sides)R([x*.13*b,y*.13*b,0],[x*.11*b,y*.11*b,.7*b],.014*b,copper,8)
  for(let k=0;k<3;k++)for(const s of sides){
   R([-.13*b,s*.125*b,k*.23*b],[.13*b,s*.125*b,(k+1)*.23*b],.008*b,steel,6)
   R([s*.125*b,-.13*b,k*.23*b],[s*.125*b,.13*b,(k+1)*.23*b],.008*b,steel,6)
  }
  B(0,0,.71*b,.34*b,.34*b,.035*b,iron,.02)
  R([0,-.1*b,.79*b],[0,.1*b,.79*b],.06*b,steel,l>1?24:10)
  for(const s of sides){C2(s*.11*b,.79*b,b);B(.13*b,s*.06*b,.76*b,.09*b,.07*b,.07*b,shell,.02)}
  for(const s of sides)R([.055*b,s*.03*b,.78*b],[.055*b,s*.03*b,0],.012,dark,6)
 })
 beam([hx,.12*b,roof+.62*b],[hx,-.1*b,roof+.66*b],.1*b,.03*b,grate)
}
const C2=(y,z,b)=>R([0,y-.012*b,z],[0,y+.012*b,z],.085*b,iron,20)

// Fittings of the wide cart and shell, in the units of the small ones.
export function grandSled(){
 for(let i=-4;i<=4;i++)B(i*.1,0,-.139,.012,.5,.03,alu)
 for(const k of sides){
  for(let i=-4;i<=4;i++){
   R([i*.1,k*.317,-.1],[i*.1,k*.325,-.1],.009,iron,6)
   B(i*.1+.05,k*.256,-.115,.012,.02,.11,steel)
  }
  for(const s of sides)R([s*.38,k*.2,-.13],[s*.27,k*.2,-.07],.012,steel,10)
  B(0,k*.32,-.15,.86,.006,.02,copper)
 }
}
export function grandShell(){
 along([-.31,0,.041],[.31,0,.041],()=>{
  lathe([[0,0],[0,.14],[.04,.183],[.502,.183],[.58,.143],[.62,.07],[.62,0]],white,48)
  for(const s of [.09,.271,.452]){C(0,0,s,.1855,.022,steel,48);for(let i=0;i<24;i++){const a=i*PI/12;C(.186*Math.cos(a),.186*Math.sin(a),s,.0035,.012,iron,6)}}
  C(0,0,.13,.1845,.018,orange,48)
  for(let i=0;i<8;i++){const a=(i+.5)*PI/4,x=Math.cos(a),y=Math.sin(a);beam([.1845*x,.1845*y,.05],[.1845*x,.1845*y,.49],.006,.004,alu)}
  for(const i of sides)for(const s of [.18,.36])B(0,i*.186,s,.03,.012,.02,iron)
  C(0,0,.607,.086,.029,steel,32);bolts(0,0,.622,12,.066,.0035)
 })
}
export function grandTrain(b,l=2){
 // Platform rail, lamp bar, hydraulic lines and a ladder on the erector.
 for(const s of sides){
  group([-.62*b,s*.58*b,.31*b],0,()=>railing(.62*b,0,0,l))
  cable([[-.05*b,s*.4*b,.5*b],[.11*b,s*.42*b,.62*b],[.5*b,s*.42*b,1.12*b],[.9*b,s*.42*b,.68*b]],.03,black)
  B(.02*b,s*.36*b,.66*b,.2,.4,.26,black,.03)
  for(let i=0;i<4;i++)R([(-.5+i*.33)*b,s*.56*b,.1*b],[(-.5+i*.33)*b,s*.62*b,.1*b],.075*b,steel,18)
 }
 beam([.51*b,-.48*b,1.087*b],[.51*b,.48*b,1.087*b],.07*b,.07*b,iron)
 beam([.94*b,-.48*b,.36*b],[.94*b,.48*b,.36*b],.06*b,.1*b,copper)
 group([-.6*b,0,.3*b],0,()=>ladder(.42*b+.6,l))
 for(let i=0;i<5;i++)B(-.31*b,0,(.36+.055*i)*b,.555*b,.8*b,.012*b,iron)
}
