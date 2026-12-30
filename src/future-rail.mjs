// The excursion train has no connection to a running factory or save.
// The front of each vehicle is +X, the centre of its axle pair is X=0.
import * as T from 'three'
import {shield} from './future-machine-finish.mjs'
import {yardZero} from './future-ride.mjs'
import {clamp} from './physics.mjs'
import {box as B,cyl as C,rod as R,group,loft,sheet,tilt} from './mesh.mjs'
import {steel,alloy,edge,dark,rim,seal,white,safety,both,beam} from './heavy-geometry.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {access} from './future-vehicle-visibility.mjs'
import {SENSOR} from './exposure.mjs'

const {abs,atan2,hypot,min,max,sin,cos,PI}=Math
const enamel='7e807e',radiator='222323',fin='323638',latch='d69421'
const paintRed=(parseInt(enamel.slice(0,2),16)/255)**2.17
const spacing=6.6,speed=2.2,radius=.335,axle=1.78,railTop=.028
const start=speed/.016,brake=speed/.065,empty=speed/.08
// From rest, cruise, then brake to rest. The loaded uphill start is
// limited by adhesion on the engine's own axles.
function travel(t,duration,distance,up,down){
 if(t<0)return [0,0]
 if(t<up)return [.5*speed*t*t/up,speed*t/up]
 if(t<duration-down)return [(t-up/2)*speed,speed]
 const left=max(0,duration-t)
 return [distance-.5*speed*left*left/down,speed*left/down]
}
// Times relative to the stop. The same cycle drives both the freight
// movement and the platform's dispatch board, including the two dwells.
export function trainSchedule(plan,t){
 const line=plan.rail,west=line.cars*spacing+4,east=line.length-4
 const d=east-west,loaded=d/speed+(start+brake)/2,light=d/speed+empty
 const mark=(645-420+line.offset-west)/speed+start/2
 // The shuttle clears the level crossing six seconds before stopping.
 // The train enters it 3.2 seconds later and reaches x=645 at t=4.
 const period=86400/4,u=((t-4+mark)%period+period)%period
 const back=u-loaded-1800
 const inbound=u<loaded||back>=light
 const depart=inbound?t-u+(back>=light?period:0):t-back
 const [run,v]=back<0?travel(u,loaded,d,start,brake):travel(back,light,d,empty,empty)
 const front=back<0?west+run:east-run
 return {front,v:back<0?v:-v,loaded,period,u,back,inbound,depart}
}
export function trainAt(plan,t){
 const {front,v,loaded,period,u,back}=trainSchedule(plan,t),line=plan.rail
 return Array.from({length:line.cars+1},(_,i)=>{
  const s=front-spacing*i,a=line.sample(s-axle),b=line.sample(s+axle)
  const yaw=atan2(b.y-a.y,b.x-a.x),pitch=atan2(b.z-a.z,hypot(b.x-a.x,b.y-a.y))
  const load=i?back<0?clamp((loaded+i*300-u)/300):clamp(1+(u-period+(line.cars-i)*300)/300):0
  return {s,v,load,yaw,pitch,x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2+railTop}
 })
}

function track(line,fine){
 const {sample,piers,length,crossing:p,gate,offset}=line
 const at=(q,y,z)=>[q.x-y*sin(q.yaw),q.y+y*cos(q.yaw),q.z+z]
 for(const q of piers)group([q.x,q.y,q.z-q.rise],q.yaw,()=>{
  if(!fine){
   B(0,0,.43,.91,2.35,.91,edge)
   return
  }
  B(0,0,.05,1.3,2.56,.25,steel,.12)
  B(0,0,q.height/2,.78,2.12,q.height,edge,.16)
  B(0,0,q.height-.075,1.1,2.64,.15,alloy,.12)
 })
 for(let s=.4;s<length;s+=fine?1.45:2.9){
  const q=sample(s)
  if(abs(q.x-p.x)<p.width/2||q.x>gate.x-1&&abs(q.y-gate.y)<gate.width/2)continue
  group([q.x,q.y,q.z],q.yaw,()=>{
   B(0,0,-.17,.254,2.63,.14,'77746e',.021)
   if(fine)for(const j of both){
    B(0,j*.9,-.103,.27,.32,.07,dark)
    if(abs(q.x-p.x)<38)for(const side of both)
     C(0,j*.9+side*.123,-.055,.039,.038,rim,6)
   }
  })
 }
 // Lay the rail in short chords on the bend and long lengths on the
 // straight. Solid abutments take over from the piers at either end.
 let a=sample(0)
 while(a.s<length){
  const bend=a.s>=238+offset&&a.s<279+offset
  const step=(bend?.85:a.s<171+offset?3:5)*(fine?1:3)
  const b=sample(min(length,a.s+step,
   ...[203,213,223,227,237,238,239,282].map(q=>q+offset).filter(s=>s>a.s)))
  for(const j of both){
   const y=j*.9
   const span=(z,w,d,col)=>beam(at(a,y,z),at(b,y,z),w,d,col)
   if(fine){
    span(.011,.067,.034,rim)
    span(-.048,.016,.094,dark)
    span(-.09,.12,.019,steel)
    span(-.246,.29,.068,edge)
   }else span(-.126,.18,.308,steel)
   if(min(a.rise,b.rise)<.91&&max(a.rise,b.rise)>.25)span(-.595,.44,.75,steel)
  }
  a=b
 }
 // The street before the works crosses the straight beside the court.
 // The same planks lie here, with a painted edge at either kerb.
 group([gate.x,gate.y,gate.z],-PI/2,()=>{
  const step=fine?1:2
  for(let i=0;i<gate.width;i+=step){
   const x=i+step/2-gate.width/2,k=i%3?'847f79':'908c87'
   group([x,0,0],-PI/2,()=>{
    B(0,0,-.018,1.58,step-.016,.076,k,.015)
    for(const j of both){
     B(1.61*j,0,-.018,1.305,step-.016,.076,k,.015)
     if(fine)for(const a of [-.34,.34])for(const u of [.65,1.12,1.98])
      C(u*j,a,.018,.038,.007,dark,8)
     if(i%2||!fine)B(2.135*j,0,.022,.12,.92,.005,'d2af7f')
    }
   })
  }
 })
 // Shared level crossing for the two traffic lanes, with flangeways.
 group([p.x,p.y,p.z],0,()=>{
  const step=fine?1:2
  // Continue the buried approach on the low abutment with a solid
  // ballast curb. The ties previously broke through the sloping
  // shoulder individually as the deck dipped below sleeper depth.
  const west=-p.width/2
  // At 0.88 m of rise the pier-supported deck takes over. Continue
  // the solid approach down the 3.7% grade to that transition.
  const toe=west-1-.88*19/1.16
  const level=x=>sample(p.x+x-420+offset).z-p.z
  const course=x=>[[-2.42,-.92],[2.42,-.92],[2.42,-.198],[-2.42,-.198]]
   .map(([y,z])=>[x,y,z+level(x)])
  // Hide the discontinuous sleeper ends inside a continuous ballast
  // shoulder, including the shallow section before the first pier.
  loft([course(toe),course(west-10),course(west)],edge)
  for(const sign of both){
   // Retaining upstand with a battered outside face and a sloping
   // cap. Allow a full metre beside the loaded wagon on either side.
   const end=west-.12,section=(x,h)=>{
    const ring=[[2.42,-.92],[2.99,-.92],[2.97,-.12],[2.79,h-.075],
     [2.68,h],[2.46,h],[2.42,h-.04]].map(([y,z])=>[x,sign*y,z+level(x)])
    return sign>0?ring:ring.reverse()
   }
   // The low sill retains the ballast below the running surface.
   // Taper the last two metres into the flush crossing.
   loft([section(toe,.07),section(toe+.94,.097),section(west-10,.097),
    section(west-2.1,.097),section(end,.012)],'746f66')
   if(fine)for(let i=0;i<6;i++){
    const x=west-2*i-2.99
    const grade=Math.atan((level(x+.97)-level(x-.97))/1.94)
    group([x,2.566*sign,.097+level(x)],-PI/2,()=>tilt([0,0,0],grade,()=>{
     B(0,0,.012,.232,1.945,.031,'969189',.012)
     for(const y of [-.78,.78])C(0,y,.036,.039,.024,steel,6)
    }))
   }
  }
  for(let i=0;i<p.width;i+=step){
   const x=i+step/2-p.width/2,k=i%3?'847f79':'908c87'
   const l=level(x-step/2),r=level(x+step/2)
   group([x,0,(l+r)/2],-PI/2,()=>tilt([0,0,0],Math.atan((r-l)/step),()=>{
    B(0,0,-.018,1.58,step-.016,.076,k,.015)
    for(const j of both){
     B(1.61*j,0,-.018,1.305,step-.016,.076,k,.015)
     if(fine)for(const a of [-.34,.34])for(const u of [.65,1.12,1.98])
      C(u*j,a,.018,.038,.007,dark,8)
     if(i%2||!fine)B(2.135*j,0,.022,.12,.92,.005,'d2af7f')
    }
   }))
  }
 })
}
function chassis(engine){
 if(engine)B(0,0,.641,5.8,2.25,.249,dark,.11)
 else for(const j of both)B(j*2.129,0,.641,1.54,2.25,.249,dark,.11)
 for(const j of both){
  B(0,j*.972,.643,5.8,.23,.217,dark)
  B(0,j*1.136,.652,5.79,.155,.191,'39434a',.04)
  B(0,j*1.18,.711,5.77,.069,.052,alloy)
  B(j*3.01,0,.48,.702,.225,.209,seal,.04)
  B(j*3.204,0,.505,.244,.316,.219,steel,.055)
  for(const s of both){
   B(j*axle,s*1.053,.41,.447,.156,.278,'555755',.075)
   for(const k of both){
    C(j*axle+k*.348,s*1.05,.448,.095,.277,seal,8)
    for(const z of [.38,.443,.506])C(j*axle+k*.348,s*1.05,z,.105,.024,steel,8)
   }
   R([j*axle,s*1.123,.343],[j*axle,s*1.174,.343],.113,steel,12)
   R([j*axle,s*1.164,.343],[j*axle,s*1.196,.343],.068,'674631',8)
   B(j*2.805,s*.85,.39,.12,.58,.45,dark,.034)
  }
 }
 if(!engine)return
 // Low, uncrewed tractor. Replaceable battery drawers, radiator fins,
 // service walkway, armoured camera and a pair of marker lights.
 B(.03,0,.835,6.14,2.65,.182,enamel,.15,.03)
 B(-.42,0,1.379,5.07,2.17,.951,edge,.16,.055)
 B(-.42,0,1.899,5.18,2.31,.113,enamel,.104,.018)
 B(2.068,0,1.482,1.826,2.284,1.193,enamel,.221,.07)
 B(2.22,0,2.126,1.547,2.198,.157,dark,.185,.035)
 B(2.183,0,2.238,1.714,2.33,.084,rim,.145,.03)
 C(2.485,0,2.355,.182,.175,steel)
 C(2.485,0,2.482,.21,.114,seal)
 C(2.485,0,2.557,.227,.061,white)
 B(2.992,0,1.328,.118,1.675,.569,dark,.04)
 for(let i=0;i<6;i++)B(3.055,0,1.135+.073*i,.034,1.3,.023,steel)
 for(const j of both){
  B(2.33,j*1.152,1.382,1.14,.04,.585,alloy)
  B(2.33,j*1.183,1.324,1.056,.026,.397,enamel)
  // A shallow crown in the camera shield reflects the lamp pool
  // across the lower edge and sky at the upper edge.
  B(2.33,j*1.161,1.842,1.065,.031,.292,seal,.013)
  sheet(Array.from({length:7},(_,k)=>{
   const t=(k-3)/3
   return both.map(s=>[2.33-.506*s*j,(1.198-.014*t*t)*j,1.842+.124*t])
  }),'112333')
  for(const x of [1.926,2.424])R([x,j*1.207,1.724],[x,j*1.207,1.968],.028,edge,6)
  B(3.033,j*.936,1.774,.103,.276,.299,dark,.04)
  for(let i=0;i<4;i++){
   const x=-2.344+i*.957
   B(x,j*1.106,1.367,.902,.09,.788,enamel,.04,.015)
   B(x,j*1.155,1.407,.763,.027,.477,radiator)
   for(let h=0;h<6;h++)B(x,j*1.18,1.22+h*.073,.697,.044,.021,fin)
   B(x-.287,j*1.17,1.071,.187,.031,.053,latch)
   R([x,j*1.29,.92],[x,j*1.29,1.627],.023,enamel,6)
  }
  for(const z of [1.311,1.635])R([-2.69,j*1.29,z],[1.25,j*1.29,z],.022,rim,6)
  B(-.73,j*.529,1.976,3.798,.803,.056,radiator,.023)
  for(let i=0;i<24;i++)B(-2.51+i*.154,j*.529,2.015,.045,.79,.054,fin)
 }
}
function wheels(){
 tilt([0,0,0],-PI/2,()=>{
  C(0,0,0,.086,2.15,dark,8)
  for(const j of both){
   C(0,0,.9*j,radius-.016,.138,'494647',24)
   C(0,0,.899*j,radius-.0015,.099,'45494a',32,.004)
   // Only the 67 mm rail head scours a polished band. The neighbouring
   // shoulders and the flange carry the same dark dust as the web.
   C(0,0,.9*j,radius,.067,rim,36,.002)
   C(0,0,.967*j,radius-.024,.018,steel,24)
   C(0,0,.821*j,radius+.026,.027,dark,20)
   C(0,0,.972*j,.269,.032,'312f2b',16)
   for(let a=0;a<PI;a+=PI/3)group([0,0,.992*j],a,()=>B(0,0,0,.53,.044,.053,edge))
  }
 })
}
const ring=(x,y,z)=>[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]]
// One rolled outer skin, welded to the ribs. A loader impact flexes
// the sheet between supports, leaving the inner volume and rim intact.
const skin='606566',exposed='92999c',cols=60,rows=13
const faceRed=hex=>(parseInt(hex.slice(0,2),16)/255)**2.17
const skinRed=faceRed(skin),bareRed=faceRed(exposed)
function sideSheet(side){
 const at=(u,t)=>{
  const f=u-Math.floor(u),seed=1.77*side+3.58*Math.floor(u)
  const dx=(f-.49-.13*sin(seed))/.25,dz=(t-.53-.14*cos(seed))/.19
  const flex=sin(PI*f)**2*sin(PI*clamp((t-.09)/.78))**2
  const hit=.024*Math.exp(-dx*dx-dz*dz)
  const bend=flex*(hit+.006*sin(4*t+seed))
  return [side*(1-u/3)*(2.37+.508*t),side*(.953+.339*t-bend),.724+1.163*t]
 }
 const grid=Array.from({length:rows+1},(_,v)=>
  Array.from({length:cols+1},(_,h)=>at(6*h/cols,v/rows)))
 sheet(grid,skin)
 // Chips scraped down from the loading lip and the sill. Their edges
 // taper along the length of a pass and break up below a pixel.
 for(let i=0;i<12;i++){
  const upper=i%3,seed=i*4.78+side*1.96
  const start=.08+4.98*(.5+.5*sin(seed)),width=.09+.56*(.5+.5*cos(seed*3.1))
  const h=(upper?.923:.048)+.026*sin(seed*1.39)
  sheet(both.map(s=>Array.from({length:9},(_,k)=>{
   const t=k/8,q=h+.012*(t-.5)+.003*sin(3.16*k+seed)
   const point=at(start+width*t,q+s*(.008+.004*cos(1.91*k+seed))*(.08+.92*sin(t*PI)))
   point[1]+=side*.003
   return point
  })),exposed)
 }
}
function hopper(){
 chassis(false)
 // The inner frustum holds 9.55 cubic metres, with 3.78 above the
 // rim. At 1.50 tonnes per cubic metre the heaped payload is 20 t.
 const bottom=ring(2.37,.953,.724),top=ring(2.878,1.292,1.887)
 const floor=ring(2.1,.71,.88),lip=ring(2.79,1.207,1.887)
 for(let i=0;i<4;i++){
  const j=(i+1)%4
  if(i%2)loft([[bottom[i],bottom[j],floor[j],floor[i]],[top[i],top[j],lip[j],lip[i]]],skin)
  else{
   sideSheet(i===0?-1:1)
   sheet([[floor[j],floor[i]],[lip[j],lip[i]]],skin)
   sheet([[top[i],top[j]],[lip[i],lip[j]]],skin)
   sheet([[floor[i],floor[j]],[bottom[i],bottom[j]]],skin)
  }
 }
 // Twin discharge doors, longitudinal hinge shaft and two links per
 // door. The lugs clear the flanges even at full suspension travel.
 for(const j of both){
  B(0,j*.404,.806,4.72,.797,.147,'413f3a')
  R([-1.264,j*.833,.687],[1.264,j*.833,.687],.088,steel,8)
  for(const k of both){
   B(1.061*k,.465*j,.644,.131,.784,.214,dark)
   B(.918*k,1.12*j,.487,.102,.139,.271,steel)
   R([1.109*k,1.229*j,.419],[.188*k,1.229*j,.612],.041,rim,8)
   R([.641*k,1.229*j,.521],[.143*k,1.229*j,.623],.081,'91502e',8)
   R([1.109*k,.83*j,.42],[1.109*k,1.286*j,.42],.072,dark,8)
   beam([1.086*k,1.165*j,.421],[1.066*k,1.161*j,.724],.137,.113,edge)
  }
 }
 for(const j of both){
  B(0,j*1.299,1.901,5.9,.082,.133,rim)
  B(j*2.906,0,1.902,.086,2.536,.132,edge)
  B(j*2.371,0,.843,.11,2.29,.197,safety)
  for(let i=-3;i<=3;i++){
   beam([i*.78,j*.973,.749],[i*.91,j*1.287,1.86],.11,.076,edge)
   B(i*.91,j*1.331,1.899,.261,.022,.104,i%2?steel:alloy)
  }
  // Exposed seam beads at the panel overlaps. The steel beneath the
  // top rail wears where a loaded bucket passed over the side.
  for(const z of [.829,1.732]){
   const a=(z-.724)/1.163,x=2.37+.508*a,y=j*(.953+.339*a)
   R([-x,y,z],[x,y,z],.011,exposed,8)
  }
  for(const x of [-2.35,2.35]){
   B(x,j*1.196,.974,.224,.158,.186,edge,.026)
   R([x,j*1.21,.965],[x,j*1.3,.965],.056,seal,8)
  }
  for(const k of both)beam([j*2.386,k*1,.742],[j*2.889,k*1.266,1.856],.11,.12,steel)
 }
}
// Cast serial plates. Number the tractor 00 and the wagons 01 to 06
// with recessed strokes. The reverse side reads from the opposite end.
function serial(number){
 const patterns=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg']
 const bars=[['a',0,1],['b',1,.5],['c',1,-.5],['d',0,-1],['e',-1,-.5],['f',-1,.5],['g',0,0]]
 for(const j of both){
  const centre=number?[1.26,1.176*j,1.348]:[2.329,1.204*j,1.319]
  group(centre,j===1?PI:0,()=>tilt([0,0,0],number?.284:0,()=>{
   B(0,0,0,.606,.042,.462,dark)
   B(0,-.024,0,.563,.021,.417,number?'b6b3a6':'969991')
   for(const s of both){
    const mask=patterns[s===1?number:0]
    for(const [code,u,v] of bars)if(mask.includes(code)){
     B(.134*s+.085*u,-.039,v*.152,u?.034:.168,.013,u?.154:.034,number?'282624':'07090a')
    }
   }
  }),number?1:.78)
 }
}
const nx=28,ny=12
function load(i){
 // Repeated bucket drops leave a different crest on each wagon.
 // Integrate the two triangles of each cell so every crest has the
 // same bulk volume. Coarse grains sit partly embedded in the fines.
 const grid=[],phase=3.76*i
 const rise=(u,v)=>(1-abs(u)**5)*(1-abs(v)**3)*(
  1+.067*sin(8*u+phase)*cos(3*v+phase)+.045*cos(45*u+57*v+phase)+.052*sin(38*v-16*u+phase))
 let sum=0
 for(let j=0;j<=ny;j++){
  const row=grid[j]=[]
  for(let k=0;k<=nx;k++){
   const u=2*k/nx-1,v=2*j/ny-1
   row.push([2.765*u,1.197*v,rise(u,v)])
   if(!k||!j)continue
   const prev=grid[j-1]
   sum+=2*(prev[k-1][2]+row[k][2])+prev[k][2]+row[k-1][2]
  }
 }
 const scale=3.78*6*nx*ny/(5.53*2.394*sum)
 for(const row of grid)for(const p of row)p[2]*=scale
 sheet(grid,'4d4a46')
 for(let n=1;n<=32;n++){
  const u=.849*sin(n*83.53+phase),v=.727*cos(n*7.52+phase)
  group([u*2.765,v*1.197,scale*rise(u,v)-.039],n,()=>tilt([0,0,0],.48*sin(n),()=>{
   const a=.092+.067*sin(n*5)
   loft([ring(a,.7*a,-.091),ring(.73*a,.61*a,.033),ring(.27*a,.23*a,.094)],n%3?'53504c':'64625c')
  }))
 }
}
// Share normals across the two triangles of each heap cell, leaving
// the separate coarse grains and the measured fill volume untouched.
function crest(g){
 const {position:p,normal:n}=g.attributes
 const sums=Array.from({length:(nx+1)*(ny+1)},()=>new T.Vector3())
 const corners=new Uint16Array(6*nx*ny)
 const v=new T.Vector3()
 for(let i=0;i<corners.length;i++){
  const x=Math.round(nx*(.5+p.getX(i)/5.53)),y=Math.round(ny*(.5+p.getY(i)/2.394))
  const cell=corners[i]=x+(nx+1)*y
  sums[cell].add(v.fromBufferAttribute(n,i))
 }
 for(const q of sums)q.normalize()
 for(let i=0;i<corners.length;i++){
  const q=sums[corners[i]]
  n.setXYZ(i,q.x,q.y,q.z)
 }
}
function worn(mesh,hopper=false,rolling=false){
 const g=mesh.geometry,{position:p,dust,finish,normal,color,surf}=g.attributes
 // Join duplicate vertices only in the rolled sheet. Keep weld crowns
 // and the folds at the ends sharp.
 const sums=[],points=[],keys=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),up=normal.getZ(i)
  // Specify the finish for the unpainted custom steel shades too.
  // Treating the broad inclined sheets as matte paint overexposes
  // their sunward side and loses the contrast at the seam welds.
  const kind=finish.getX(i)&31
  const red=color.getX(i)
  if(hopper&&kind===16&&(abs(red-skinRed)<.00001||abs(red-bareRed)<.00001)){
   const bare=abs(red-bareRed)<.00001
   const t=clamp((z-.724)/1.163),side=Math.sign(p.getY(i))
   if(!bare&&normal.getY(i)*side>.83){
    const row=Math.round(rows*t),col=Math.round(.5*cols*(1-side*x/(2.37+.508*t)))
    const id=(col+(cols+1)*row)*2+(side===1?1:0)
    const n=sums[id]??=new T.Vector3()
    n.x+=normal.getX(i);n.y+=normal.getY(i);n.z+=up
    points.push(i);keys.push(id)
   }
   // Brushed steel under worn grey paint. Dust collects on the seam
   // and washes down in narrow streaks from each bucket spill.
   const spill=max(0,cos(6*x+side*1.93+.37*sin(17*x)))**4
   const grit=.023+.11*t**8+.14*t**3*spill+.09*clamp(1-abs(z-1.739)*19)
   finish.setX(i,(finish.getX(i)&~31)|(bare?23:22))
   finish.setY(i,bare?223:0)
   surf.setXY(i,bare?.92:.49,bare?.32:.54)
   dust.setX(i,bare?.018:grit)
   continue
  }
  if(kind===16&&abs(color.getX(i)-paintRed)<.00001){
   surf.setXY(i,.07,.53)
   finish.setX(i,(finish.getX(i)&~31)|21)
  }else if(kind===9){
   shield(color,surf,i)
  }else if(kind===16&&color.getX(i)<.04){
   surf.setXY(i,.08,.74)
   finish.setX(i,(finish.getX(i)&~31)|12)
  }else if(kind===16&&abs(color.getX(i)-color.getZ(i))<.062){
   surf.setXY(i,.89,.61)
   finish.setX(i,(finish.getX(i)&~31)|2)
  }
  if(rolling){
   const tread=abs(abs(p.getY(i))-.9)<=.0336&&hypot(x,z)>radius-.0003&&abs(normal.getY(i))<.4
   finish.setX(i,(finish.getX(i)&~31)|(tread?23:2))
   finish.setY(i,tread?255:12)
   dust.setX(i,tread?.008:.34+.11*(.5+.5*cos(37*x-19*z)))
   surf.setXY(i,tread?.97:.79,tread?.14:.62)
   if(tread)color.setXYZ(i,.49,.51,.52)
   else color.setXYZ(i,.11,.115,.118)
   continue
  }
  // Sand thrown tangentially from the wheels reaches the spring boxes
  // and lower edge of the sill. Directional streaks use the brushed
  // sheet stock, with local coverage highest beside each leading axle.
  if(!hopper){
   const axleDust=clamp(1.-abs(abs(x)-axle)/1.3)
   const bank=clamp((1.69-z)*.94)
   const housing=clamp((.65-z)*4)
   const spray=clamp(1-abs(abs(x+.34*(z-.34))-axle)/.85)*clamp((.92-z)*4)
   if(z<.745&&abs(p.getY(i))>.88&&kind!==9){
    finish.setX(i,(finish.getX(i)&~31)|22)
    surf.setXY(i,.66,.58)
   }
   const amount=kind===9?.012:
    .029+.07*max(up,0)+bank*(.44+.24*axleDust+.13*max(up,0))*(1-.48*housing)+.24*spray
   dust.setX(i,amount*(.92+.08*cos(7.8*x+z*14)))
   finish.setY(i,Math.round(255*.4*bank))
   continue
  }
  const bank=clamp((z-1.15)*1.22)
  const age=(.83+.13*cos(17*x+z*3))*(.011+.25*clamp(1-z)+.15*bank)
  dust.setX(i,age*(1+.41*up))
  finish.setY(i,Math.round(176*age))
 }
 for(const n of sums)if(n)n.normalize()
 for(let j=0;j<points.length;j++){
  const n=sums[keys[j]]
  normal.setXYZ(points[j],n.x,n.y,n.z)
 }
 dust.needsUpdate=true
 weatherVertices(g,'heavy',{})
 if(!hopper){
  const {weather}=g.attributes
  for(let i=0;i<p.count;i++)weather.setX(i,dust.getX(i))
 }
 return mesh
}
function stock(engine){
 B(0,0,.595,6.15,2.28,.335,dark)
 for(const j of both)R([axle*j,-1.14,radius],[axle*j,1.14,radius],radius,steel,8)
 if(engine){
  B(0,0,1.335,6.11,2.37,1.158,enamel,.135)
  B(2.157,0,2.05,1.674,2.25,.387,dark)
  C(2.47,0,2.386,.21,.333,rim,8)
  for(const j of both){
   B(-.721,j*1.2,1.395,3.587,.101,.537,radiator)
   B(.01,j*1.198,.879,6.069,.133,.196,enamel)
  }
 }else{
  loft([ring(2.37,.953,.724),ring(2.878,1.292,1.887)],skin)
  for(const j of both){
   B(0,j*1.24,1.9,5.847,.153,.126,rim)
   for(let i=-1;i<=1;i++)beam([i*1.51,j*.971,.749],[i*1.81,j*1.292,1.857],.138,.106,edge)
  }
 }
}
export function railway(plan,kit){
 const root=new T.Group()
 const road=kit.mesh(()=>track(plan.rail,true),false),far=kit.mesh(()=>track(plan.rail,false),false)
 const span=plan.rail.points.filter((_,i)=>i%24===0)
 root.add(road,far)
 const motor=worn(kit.mesh(()=>chassis(true))),wagon=worn(kit.mesh(hopper),true)
 const small=[false,true].map(e=>worn(kit.mesh(()=>stock(e),false),!e).geometry)
 const axleMesh=worn(kit.mesh(wheels),false,true)
 for(const [i,body] of [wagon,motor].entries()){
  access(body.geometry,'rail',i?'motor':'hopper')
  access(small[i],'rail',i?'motor':'hopper')
 }
 access(axleMesh.geometry,'rail','wheel')
 const lamps=kit.mesh(()=>{
  for(const s of both)B(3.091,s*.936,1.781,.025,.207,.146,white)
 },false)
 lamps.material=new T.MeshBasicMaterial({color:new T.Color(0xfff1d7).multiplyScalar(SENSOR*.61)})
 lamps.castShadow=false
 const cars=Array.from({length:plan.rail.cars+1},(_,i)=>{
  const body=i?wagon.clone():motor,pile=i?kit.mesh(()=>load(i),false):lamps
  if(i)crest(pile.geometry)
  const wheels=both.map(j=>{
   const o=axleMesh.clone()
   o.position.set(j*axle,0,radius)
   body.add(o)
   return o
  })
  const plate=kit.mesh(()=>serial(i),false)
  // Alternate the two outer skins across the consist. Counter-reflect
  // the serial plate so the cast number still reads from either side.
  if(i%2)body.scale.y=plate.scale.y=-1
  plate.castShadow=false
  body.add(pile,plate)
  root.add(body)
  return {body,wheels,pile,plate,detail:body.geometry}
 })
 root.userData.visitGeometry=()=>small.concat(cars.map(q=>q.detail))
 function update(eye,frame,g,lod=1){
  const low=g.density<2
  root.visible=hypot(eye.x-567,eye.y+2190)<(low?453:900)
  if(!root.visible)return
  // The elevated grade is visible end-on before reaching the bend.
  // Preserve all sleepers, both rails and the loaded car silhouettes
  // across the approach, including the first view through the shed.
  road.visible=!low
  far.visible=!road.visible
  far.castShadow=low&&span.some(p=>eye.distanceToSquared(p)<51**2)
  const poses=trainAt(plan,(frame.elapsed??yardZero+12)-yardZero)
  for(const [i,{body,wheels,pile,plate,detail}] of cars.entries()){
   const q=poses[i]
   body.position.set(q.x,q.y,q.z)
   body.rotation.set(0,-q.pitch,q.yaw,'ZYX')
   const d=eye.distanceTo(body.position),near=!low||d*lod<30
   body.geometry=near?detail:small[+!i]
   plate.visible=near
   body.castShadow=!low||d<54
   for(const wheel of wheels){
    wheel.rotation.y=q.s/radius
    wheel.visible=near
    wheel.castShadow=!low
   }
   if(i){
    pile.visible=q.load>0&&near
    pile.position.z=.88+1.007*q.load
    pile.scale.set(.75+.25*q.load,.59+.41*q.load,min(1,3*q.load))
    pile.castShadow=!low
   }
  }
 }
 return {root,update}
}
