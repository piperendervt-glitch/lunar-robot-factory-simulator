// The excursion train has no connection to a running factory or save.
// The front of each vehicle is +X, the centre of its axle pair is X=0.
import * as T from 'three'
import {rideDuration} from './future-ride.mjs'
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
export function trainAt(plan,t){
 const line=plan.rail,west=line.cars*spacing+4,east=line.length-4
 const d=east-west,loaded=d/speed+(start+brake)/2,light=d/speed+empty
 const mark=(645-420+line.offset-west)/speed+start/2
 const period=86400/4,u=((t-12+mark)%period+period)%period
 const back=u-loaded-1800
 const [run,v]=back<0?travel(u,loaded,d,start,brake):travel(back,light,d,empty,empty)
 const front=back<0?west+run:east-run
 return Array.from({length:line.cars+1},(_,i)=>{
  const s=front-spacing*i,a=line.sample(s-axle),b=line.sample(s+axle)
  const yaw=atan2(b.y-a.y,b.x-a.x),pitch=atan2(b.z-a.z,hypot(b.x-a.x,b.y-a.y))
  const load=i?back<0?clamp((loaded+i*300-u)/300):clamp(1+(u-period+(line.cars-i)*300)/300):0
  return {s,v:back<0?v:-v,load,yaw,pitch,x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2+railTop}
 })
}

function track(line,fine){
 const {sample,piers,length,crossing:p,offset}=line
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
  if(abs(q.x-p.x)<p.width/2)continue
  group([q.x,q.y,q.z],q.yaw,()=>{
   B(0,0,-.17,.195,2.63,.14,steel)
   if(fine)for(const j of both)B(0,j*.9,-.103,.27,.32,.07,dark)
  })
 }
 // Lay the rail in short chords on the bend and long lengths on the
 // straight. Solid abutments take over from the piers at either end.
 let a=sample(0)
 while(a.s<length){
  const bend=a.s>=238+offset&&a.s<279+offset
  const step=(bend?.85:a.s<171+offset?3:5)*(fine?1:3)
  const b=sample(min(length,a.s+step,
   ...[203,213,238,239].map(q=>q+offset).filter(s=>s>a.s)))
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
 // Shared level crossing for the two traffic lanes, with flangeways.
 group([p.x,p.y,p.z],0,()=>{
  const step=fine?1:2
  for(let i=0;i<p.width;i+=step){
   const x=i+step/2-p.width/2,k=i%3?'847f79':'908c87'
   B(x,0,-.018,step-.01,1.58,.076,k)
   for(const j of both){
    B(x,1.61*j,-.018,step-.01,1.305,.076,k)
    if(i%2||!fine)B(x,2.135*j,.022,.92,.12,.005,'d2af7f')
   }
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
   C(0,0,.899*j,radius,.099,rim,24,.005)
   C(0,0,.967*j,radius-.024,.018,rim,24)
   C(0,0,.821*j,radius+.026,.027,dark,20)
   C(0,0,.972*j,.269,.032,'312f2b',16)
   for(let a=0;a<PI;a+=PI/3)group([0,0,.992*j],a,()=>B(0,0,0,.53,.044,.053,edge))
  }
 })
}
const ring=(x,y,z)=>[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]]
function hopper(){
 chassis(false)
 // The inner frustum holds 9.55 cubic metres, with 3.78 above the
 // rim. At 1.50 tonnes per cubic metre the heaped payload is 20 t.
 const bottom=ring(2.37,.953,.724),top=ring(2.878,1.292,1.887)
 const floor=ring(2.1,.71,.88),lip=ring(2.79,1.207,1.887)
 for(let i=0;i<4;i++){
  const j=(i+1)%4
  loft([[bottom[i],bottom[j],floor[j],floor[i]],[top[i],top[j],lip[j],lip[i]]],'7a7771')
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
   if(i<3&&i!==1){
    const x=i+.5
    tilt([.867*x,1.183*j,1.49],-j*.285,()=>{
     B(0,0,0,.68,.048,.273,'605e59')
     B(0,.031*j,0,.61,.019,.211,'6b6963')
     for(const s of both)B(.24*s,.042*j,0,.034,.019,.184,steel)
    })
   }
  }
  // Exposed seam beads at the panel overlaps. The steel beneath the
  // top rail wears where a loaded bucket passed over the side.
  for(const z of [.829,1.732]){
   const a=(z-.724)/1.163,x=2.37+.508*a,y=j*(.953+.339*a)
   R([-x,y,z],[x,y,z],.018,steel,6)
  }
  for(let i=-2;i<=2;i++){
   const x=i*.893-.442
   // Small deposits sit on the bead and collect below the outer lip.
   tilt([x,j*1.239,1.719],-j*.284,()=>{
    for(let k=0;k<3;k++){
     const f=.5+.5*cos(i*4.831+k*5.138)
     B(k*.081-.104,j*.011,.084-.094*f,.033+.035*f,.017,.099+.19*f,'544f49')
    }
   })
   group([x,j*1.234,1.937],i,()=>loft([
    ring(.136,.085,0),ring(.091,.051,.057+.032*sin(i)),ring(.027,.021,.102)
   ],'514c46'))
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
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),up=normal.getZ(i)
  // Specify the finish for the unpainted custom steel shades too.
  // Treating the broad inclined sheets as matte paint overexposes
  // their sunward side and loses the contrast at the seam welds.
  const kind=finish.getX(i)&31
  if(kind===16&&abs(color.getX(i)-paintRed)<.00001){
   surf.setXY(i,.07,.53)
   finish.setX(i,(finish.getX(i)&~31)|21)
  }else if(kind===9){
   // Silver-coated outer layer over a dark camera housing. Its
   // principal return is the reflected ray into the terrain survey.
   color.setXYZ(i,.18,.192,.194)
   surf.setXY(i,.915,.088)
  }else if(kind===16&&color.getX(i)<.04){
   surf.setXY(i,.08,.74)
   finish.setX(i,(finish.getX(i)&~31)|12)
  }else if(kind===16&&abs(color.getX(i)-color.getZ(i))<.062){
   surf.setXY(i,.89,.61)
   finish.setX(i,(finish.getX(i)&~31)|2)
  }
  // The tractor takes ejecta from the leading axles. Its running boards
  // catch dust on top and underneath. Wheel wear follows the flange,
  // not the height of the wheel when it was modelled.
  if(!hopper){
   const axleDust=clamp(1.-abs(abs(x)-axle)/1.3)
   const bank=clamp((1.69-z)*.94)
   const edge=clamp((hypot(x,z)-radius+.038)*29)
   const housing=clamp((.65-z)*4)
   const amount=rolling?.38-.33*edge:kind===9?.012:
    .029+.07*max(up,0)+bank*(.44+.24*axleDust+.13*max(up,0))*(1-.48*housing)
   dust.setX(i,amount*(.92+.08*cos(7.8*x+z*14)))
   finish.setY(i,Math.round(255*(rolling?.64*edge:.4*bank)))
   continue
  }
  const bank=clamp((z-1.15)*1.22)
  const age=(.83+.13*cos(17*x+z*3))*(.011+.25*clamp(1-z)+.15*bank)
  dust.setX(i,age*(1+.41*up))
  finish.setY(i,Math.round(176*age))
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
  loft([ring(2.37,.953,.724),ring(2.878,1.292,1.887)],'7a7771')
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
  plate.castShadow=false
  body.add(pile,plate)
  root.add(body)
  return {body,wheels,pile,plate,detail:body.geometry}
 })
 function update(eye,frame,g,lod=1){
  const low=g.density<2
  root.visible=hypot(eye.x-567,eye.y+2190)<(low?453:900)
  if(!root.visible)return
  road.visible=!low&&span.some(p=>eye.distanceToSquared(p)*lod*lod<116**2)
  far.visible=!road.visible
  far.castShadow=low&&span.some(p=>eye.distanceToSquared(p)<51**2)
  const poses=trainAt(plan,(frame.elapsed??rideDuration()+12)-rideDuration())
  for(const [i,{body,wheels,pile,plate,detail}] of cars.entries()){
   const q=poses[i]
   body.position.set(q.x,q.y,q.z)
   body.rotation.set(0,-q.pitch,q.yaw,'ZYX')
   const d=eye.distanceTo(body.position),near=d*lod<(low?30:96)
   body.geometry=near?detail:small[+!i]
   plate.visible=near
   body.castShadow=d<(low?54:105)
   for(const wheel of wheels){
    wheel.rotation.y=q.s/radius
    wheel.visible=near
    wheel.castShadow=!low&&d<60
   }
   if(i){
    pile.visible=q.load>0&&near
    pile.position.z=.88+1.007*q.load
    pile.scale.set(.75+.25*q.load,.59+.41*q.load,min(1,3*q.load))
    pile.castShadow=!low&&d<65
   }
  }
 }
 return {root,update}
}
