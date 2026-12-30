// Overshoe cut over an asymmetric last. The ankle pivot is 150 mm above
// the tread. Coordinates of the patterns and outsole profiles are in mm.
import {box,rod} from './mesh.mjs'
import {rigid,patch,tuckedCloth,round,chalk,alloy,seal,rad} from './suit-cut.mjs'
import {courses} from './suit-weave.mjs'

const {sin,cos,PI,exp,abs,max,min}=Math
const turn=2*PI,fade=x=>exp(-x*x)
const outsole='242526',rand='363839',binding='c8cbc9'

// Medial arch and flat heel. Let the sole project beyond the gaiter
// at the ball of the foot, then sweep it in towards the big toe.
function last(side,x,y){
 const medial=max(0,-side*x/82)
 return x*(1-.123*fade((y-4)/45)*medial-.068*fade((y+61)/36))-
  side*5.8*fade((y-190)/53)
}
// A rocker with a short flat contact patch below the metatarsals.
// In the folded pose shift the point of support 8 mm along the same
// horizontal ground plane as the previous square toe (y=197, z=-150).
function rocker(side,x,y){
 const heel=4.2*max(0,(-y-70)/31)**2
 const arch=(5-3.6*side*x/83)*max(0,1-((y-11)/58)**2)**2
 return arch+heel+8*Math.tan(49*rad)*max(0,(y-118)/87)**2
}
// Keep the same reference height as the shin, except on the tread
// itself, where the recesses follow the rocker instead of the ground.
export function bootDust(x,y,z,side,roughness,metal){
 const height=150+z*1000
 if(abs(roughness-.68)<.001){
  const h=height-rocker(side,1000*x,1000*y)
  if(h<4.9)return .52+.4*min(1,h/2.7)
  // Fines collect in the recessed moulding and at the welt. The
  // interrupted outer rib and the load-bearing pads rub clean.
  const bed=fade((h-13)/2.6)+.81*fade((h-22.4)/2.7)+.76*fade((h-27)/1.7)
  let slot=0
  if(h<11){
   // Undo the medial inset to locate rubber below the outer rim.
   const X=1000*x,Y=1000*y
   const outer=X+X-last(side,X,Y)
   const inset=1-abs(outer/82)**(2/.71)-abs((Y-52)/155)**(2/.71)
   slot=min(.52,max(0,8*inset))
  }
  return .42+.1*cos(136*x+94*y)+.55*bed+slot
 }
 const inside=max(0,-x*side/.08),rear=max(0,-y/.087)
 const transfer=.11*inside+.09*rear
 const flex=sin(92*x+17*y+side)*cos(113*y-37*z-1.5*side)
 const dust=.627+.00266*(150-height)+transfer+.084*flex
 return dust*(metal>.5?.49:1)
}
function shoe(side,a,row,h=0,power=.71){
 const [z,w,d,c,l=1]=row
 const y=c+(d+h)*round(sin(a),power),x=last(side,(w+h)*round(cos(a),power),y)
 const rise=rocker(side,x,y)*min(1,max(0,(-z-47)/71))
 return [x*.001,y*.001,(z+rise)*.001,l]
}

// Cut 2.7 mm deep transverse sipes into a single sheet of rubber.
// The profile runs all the way round each side, including the grooves.
function tread(parts,side){
 const rows=[[-100.9,0],[-100.6,0],[-99,0],[-96,0]]
 for(let j=0;j<24;j++)for(const [offset,depth] of [[0,0],[1.2,2.7],[3.3,2.7],[4.6,0]]){
  rows.push([-92+12.4*j+offset,depth])
 }
 rows.push([201,0],[203.5,0],[204.7,0],[205,0])
 const sole=(u,j)=>{
  const [y,d]=rows[j],k=Math.round(u*8)
  const q=[1,.993,.964,.49,0,-.49,-.964,-.993,-1][k]
  const width=80*(1-abs((y-52)/153.1)**(2/.71))**(.71/2)
  const x=last(side,q*width,y)
  const bevel=abs(q)===1?6.6:abs(q)>.98?.74:0
  const z=-150+rocker(side,x,y)+bevel+(bevel<5?d:.64*d)
  return [x*.001,y*.001,z*.001,bevel>5?.88-.11*d:1-.24*d]
 }
 // Keep independent normals at the lip of each bevel.
 for(const [start,width] of [[0,1],[1,1],[2,4],[6,1],[7,1]]){
  parts.push(patch('rubber',outsole,width,rows.length-1,(u,v,j)=>sole((start+u*width)/8,j)))
 }
 for(const end of [false,true]){
  parts.push(patch('rubber',outsole,8,1,(u,v)=>{
   const p=sole(end?u:1-u,end?rows.length-1:0)
   if(v){
    p[1]+=(end?1:-1)*.00065
    p[2]=.001*(rocker(side,p[0]*1000,p[1]*1000)-142)
   }
   return p
  }))
 }
}

// Horizontal courses follow the knuckle of the toe, arch, then ankle.
// The ankle cloth passes into the returned edge of the trouser leg.
const vamp=[
 [-122,76,148,51,.45],[-118,78,149,51,.62],[-114,78,149,51,.84],
 [-110,78,149,51],[-105,78,148,51],[-100,78,147,51],[-95,78,146,50],
 [-91,78,145,49],[-87,78,143,48],[-83,77,141,47],[-80,77,139,45],
 [-78,77,137,43],[-76,77,135,41],[-74,76,133,39],[-72,76,131,37],
 [-70,76,129,35],[-68,75,126,33],[-66,75,123,31],[-64,74,120,29],
 [-62,74,117,27],[-60,73,114,25],[-58,73,111,23],[-56,72,108,21],
 [-54,72,105,19],[-52,71,102,17],[-49,70,98,15],[-45,69,94,13],
 [-41,68,90,11],[-37,67,86,9],[-33,66,83,7],[-29,65,80,5],
 [-25,64,78,3],[-21,64,76,2],[-17,64,75,1],[-13,65,74,0],
 [-9,66,74,0],[-5,67,74,0],[-1,69,75,0],[4,71,76,0,.95],
 [10,74,77,0,.86],[19,76,78,0,.77],[41,72,73,0,.83],
 [54,64,65,0,.87],[67,50,51,0,.86],[77,33,34,0,.76],[83,10,11,0,.64]]
function courseAt(z){
 const i=vamp.findIndex(row=>row[0]>=z),a=vamp[i-1],b=vamp[i]
 const t=(z-a[0])/(b[0]-a[0])
 return [z,...[1,2,3,4].map(k=>(1-t)*(a[k]??1)+t*(b[k]??1))]
}
const webY=98
const exponent=z=>.71+.21*min(1,max(0,(z+114)/74))
function spat(side,a,row,offset=0){
 const [z,w,d,c,l=1]=row
 const x=cos(a)*side,y=sin(a)
 // Bias folds fan out from the strap anchor and heel stay.
 const power=exponent(z),along=c+d*round(y,power)
 const across=side*round(x,power)
 const slack=min(1,max(0,(z+113)/23))*min(1,max(0,(29-z)/19))*
  min(1,max(0,(webY-12-along)/39))
 const pleat=(t,width)=>.68*fade((t+width*1.6)/(width*1.68))-fade(t/width)
 const rear=slack*(
  5.8*pleat(z+62+29*y-6*x-3*side,5.8)*fade((y+.04)/.72)
  +5.6*pleat(z+42+16*y+12*y*y-5*side*x,4.6)*fade((y+.15)/.54)
  +7.8*pleat(z+82+28*y+11*x*side,5.8)*fade((y+1)/.36)
  +7.2*pleat(z+14-13*y+12*x+3*side,5.1)*fade((y+.78)/.59))
 // The last changes direction quickly over the arch. Work along the
 // surface in millimetres to turn the excess cloth up, then outwards.
 // Pin the webbing itself and both ends of the rubber toe facing.
 const pinned=min(1,max(0,(abs(along-webY-7*across)-11)/8))
 const apron=pinned*max(y,0)**2
 const ankle=apron*fade((z+9)/23)*(
  9.5*pleat(z+9-17*x+6*x*x+2*side,4.6)*fade((x+.19)/.73)
  +6.8*pleat(z+3+14*x-5*side,3.9)*fade((x-.51)/.44))
 // Bend over the metatarsals. Each tuck wraps a little farther
 // around one side and dies out before reaching the toe facing.
 const fore=apron*min(1,max(0,(z+89)/10))*(
  5.5*pleat(along-124-9*x+7*x*x+2*side,5.7)*fade((x+.27)/.67)
  +6.2*pleat(along-145+4*x+9*x*x+3*side,6.5)*fade((x-.1)/.86)
  +4.3*pleat(along-165+10*x+9*x*x+side,5.3)*fade((x-.32)/.46))
 const fold=rear+ankle+fore
 const h=offset+rear+ankle+.31*fore
 const p=shoe(side,a,[z,w,d,c],h,power)
 p[2]+=.001*(slack*(3*x+2*sin(3*a+z*.068))+.32*ankle+.82*fore)
 // Use up to four percent of the recess budget on the broad creases.
 p[3]=l*(.985+max(-.025,min(.015,.0075*fold)))
 return p
}

function strap(parts,side,far){
 // Traverse the rounded last in a plane of constant y. Calculate
 // the actual course height and vary the strap normal from +Z at
 // its crest to +/-X at the two attachment points.
 const band=far?[[-14,4,1],[14,4,1]]:[
  [-15,-2,.31],[-15,1,.44],[-14.5,2.5,.78],[-13.5,3.1,1],[-12,2.6,.42],[-11,3.3,1],
  [-6,3.4,1],[6,3.4,1],[11,3.3,1],[12,2.6,.42],[13.5,3.1,1],[14.5,2.5,.78],[15,1,.44],[15,-2,.31]]
 function strapAt(u,edge,h,l){
  const q=2*u-1,y=webY+edge+7*side*q
  const front=([z,w,d,c])=>d+c
  const top=vamp.findIndex(row=>front(row)<y)
  const lo=vamp[top-1],hi=vamp[top]
  const crest=lo[0]+(hi[0]-lo[0])*(front(lo)-y)/(front(lo)-front(hi))
  const z=crest-(crest+110)*abs(q)**(2/.86)
  const row=courseAt(z)
  const angle=Math.acos(max(0,min(1,((y-row[3])/row[2])**(1/exponent(z)))))
  const p=spat(side,PI/2-Math.sign(q)*angle,row)
  const out=h+1.1-6*abs(q)**22+.34*cos(23*q+edge*.21)
  p[0]+=.001*out*sin(q*PI/2)
  p[2]+=.001*out*cos(q*PI/2)
  p[3]=l*(.96+.04*cos(18*q+edge*.17))
  return p
 }
 parts.push(patch('cloth',binding,far?10:36,band.length-1,(u,v,j)=>strapAt(u,...band[j])))
 if(far)return
 for(const sign of [-1,1])for(let i=0;i<34;i++){
  parts.push(patch('cloth','e2dfd5',1,2,(u,v)=>
   strapAt(.049+.0265*i+.018*u,sign*12+1.25*(v-.5),3.48+.37*sin(v*PI),1)))
 }
 // Feed the webbing round a floating roller, double it back and
 // secure the tail across the strap with a transverse bar tack.
 const tail=[[0,1,.28],[1.5,5.6,.56],[7,8.8,.87],[12,8.1,.94],[18,5.4,.81],
  [21,5.6,.94],[24,5,.37],[26,5.5,1],[28,4.7,.67],[28.6,1.5,.32]]
 const tab=(u,d,h,l)=>{
  const q=.897-d*.006
  return strapAt(.5+.5*side*q,26*side*(u-.5),h-3.1*(2*u-1)**12,l)
 }
 parts.push(tuckedCloth('bdb8ac',13,tail.length-1,(u,v,j)=>tab(u,...tail[j])))
 for(let i=0;i<13;i++)parts.push(patch('cloth','ede9dd',1,2,(u,v)=>
  tab(.05+.069*i+.048*u,23.5+v,5.5+.3*sin(PI*v),1)))
 const buckle=rigid('metal',()=>{
  for(const s of [-1,1]){
   rod([0,s*.017,-.009],[0,s*.017,.009],.0018,alloy,10)
   rod([0,-.017,s*.009],[0,.017,s*.009],.0018,alloy,10)
   rod([0,s*.015,0],[0,s*.019,0],.0032,seal,10)
  }
  rod([side*.002,-.015,0],[side*.002,.015,0],.0024,'858b8d',12)
  box(-.0028*side,0,0,.003,.032,.017,seal,.0012,.0004)
 })
 buckle[1].rotateY(-.13*side).rotateZ(.14*side).translate(.078*side,(webY+6)*.001,-.087)
 parts.push(buckle)
}

export function boot(far,side){
 const parts=[],n=far?16:64
 // 27 mm sole, including the fluted wear layer. The bonded
 // rubber rand rolls up another 7–18 mm onto the fabric at each end.
 // Recess the cap clear of the channels as they climb the arch.
 const sole=far?[[-150,78,153,52],[-144,82,155,52],[-126,82,155,52]]:
  [[-138,61,138,52],[-146,76,151,52,.69],[-145,82,155,52,.86],
   [-140,83.8,157,52,1.16],[-138,81,154.5,52,.37],[-136.5,81,154.5,52,.23],
   [-135,82.5,155.8,52,.78],[-131.5,83.3,156.6,52,1.24],
   [-129,81,154,52,.32],[-126,81,154,52,.25]]
 // Angled flex slots break the lower rib into 30 heel and toe lugs.
 // Stagger their mouths with respect to the wider upper sealing bead.
 parts.push(patch('rubber',outsole,far?n:120,sole.length-1,(u,v,j)=>{
  if(far)return shoe(side,u*turn,sole[j])
  const i=Math.round(u*120),k=i%4
  const a=(Math.floor(i/4)+[0,.136,.313,.449][k]+.017*j)*turn/30
  const slot=(k===1||k===2)?[0,-2,-3.6,-3.6,-.48,0,0,0,0,0][j]:0
  const p=shoe(side,a,sole[j],slot)
  if(slot)p[3]*=.46
  return p
 },true,'start'))
 if(!far)tread(parts,side)
 const wall=far?[[-128,82,155,52],[-115,81,153,51],[-115,76,145,51]]:
  [[-128.5,80,153,52,.22],[-128,82.6,156,52,.38],[-126.5,83.2,156.4,52,.94],
   [-124.3,83,156,52],[-123,81.8,154.8,52,.42],[-122,82.8,155.7,52,.91],
   [-116,82.4,154.6,51],[-114.6,80.8,153,51,.56],[-115,75,145,51,.23]]
 parts.push(patch('rubber',rand,n,wall.length-1,(u,v,j)=>{
  const a=u*turn,p=shoe(side,a,wall[j])
  p[2]+=.001*(7*max(0,sin(a))**8+11*max(0,-sin(a))**6)*min(1,(j/max(1,wall.length-3))**2)
  return p
 },true))
 // Carry the overshoe under the trouser hem and over the ankle
 // bladder, which is exposed behind the calf in the kneeling pose.
 const rows=far?[0,5,9,14,20,26,31,37,41,43,45].map(i=>vamp[i]):vamp
 const gaiter=patch('cloth',chalk,n,rows.length-1,(u,v,j)=>spat(side,u*turn,rows[j]),true,'end')
 parts.push(far?gaiter:courses(gaiter,'boot',side,n,rows.length-1))
 strap(parts,side,far)
 if(far)return parts
 // A rubber facing with a double return seam. A few broad rubbed
 // flats on the leading edge interrupt the fine moulded highlights.
 const toe=(u,d,h,l,t=1)=>{
  const a=PI*.5+(u-.5)*1.98
  const z=-121+t*(6+27*sin(PI*u)**1.24+4*side*sin(PI*2*u)+d)
  const x=(u-.5)*145
  const wear=fade((x+7*side)/45)*fade((z+93)/22)
  const scrape=wear*(.83*fade((z+96-.18*x+side)/5)
   +.69*fade((z+85+.13*x-4*side)/4)+.42*fade((z+87-.23*x)/2.8))
  const p=spat(side,a,courseAt(z),h-1.65*scrape)
  p[3]*=l*(1-.21*scrape)
  return p
 }
 const bias=Array.from({length:6},(_,i)=>[-2,min(2.35,.45+i*.82),i<2?.57:.97,i/6])
 bias.push([-2,2.35,.9],[0,2,.48],[1.4,2.6,.94],[3,2.45,1],[4,2,.49],
  [5.7,2.7,.98],[7.4,2.4,.78],[8,1,.38],[8.7,-.9,.26])
 parts.push(patch('resin','c2c2bf',40,bias.length-1,(u,v,j)=>toe(u,...bias[j])))
 for(let i=0;i<43;i++)for(const d of [0,4]){
  parts.push(patch('cloth','e9e6dd',1,2,(u,v)=>
   toe(.07+.02*i+.013*u,d+1.07*(v-.5),2.56+.36*sin(PI*v),1)))
 }
 return parts
}
