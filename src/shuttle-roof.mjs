import {basis,mix,plus} from './cargo-lander-geometry.mjs'
import {barrel,mark} from './shuttle-service.mjs'

const {PI,sin,cos}=Math,tau=2*PI,sides=[-1,1]
const radial=q=>(r,z,t=0)=>[r*cos(q)-t*sin(q),r*sin(q)+t*cos(q),z]
const around=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n,i))

function lock(b){
 const {fine,rod,box}=b
 const profile=[[9.13,1.64],[9.27,1.64,'dark'],[9.32,1.61,'steel'],[9.32,1.43,'paint'],
  [9.39,1.39,'brushed'],[9.46,1.38,'alloy'],[9.47,1.34,'dark'],[9.97,1.29,'silver'],
  [10.04,1.37,'brushed'],[10.09,1.37,'dark'],[10.122,1.35,'steel'],[10.122,1.17,'alloy'],
  [10.18,1.16,'carbon'],[10.284,1.17,'brushed'],[10.306,1.15,'steel'],[10.306,1.01,'alloy'],
  [10.31,.975,'rubber'],[10.315,.918,'dark'],[10.275,.906,'brushed'],[10.12,.894,'black'],
  [10.067,.843,'alloy'],[10.067,0,'paint']]
 barrel(b,[0,0,0],[0,0,1],fine?profile:profile.filter((_,i)=>[0,1,3,6,7,9,11,13,16,20,21].includes(i)),fine?72:24)
 around(12,(a,i)=>{
  const at=radial(a)
  if(i%4===1){
   box(at(1.09,10.398),[.139,.30,.216],'titanium',.035,a)
   rod(at(.98,10.469),at(1.183,10.469),.056,'dark',12)
  }
  if(!fine)return
  rod(at(1.51,9.32),at(1.39,10.031),.053,'black',10)
  rod(at(1.49,9.437),at(1.431,9.766),.078,'brushed',14)
  box(at(1.411,10.034),[.191,.23,.148],'alloy',.016,a)
  for(const s of sides){
   rod(at(1.248,10.11,s*.103),at(1.248,10.143,s*.103),.032,'steel',6)
   rod(at(1.531,9.3,s*.202),at(1.531,9.369,s*.202),.041,'dark',6)
  }
  box(at(.82,10.102),[.18,.059,.066],'steel',.007,a)
 })
 if(fine)for(const s of sides)box([s*.36,0,10.089],[.049,1.32,.041],'alloy',.01)
}

// A two-sided parabolic dish with a trunnion, rear ribs and a feed tripod.
// Use the same rib construction as the L27's smaller steerable antenna.
function reflector(b){
 const {fine,rod,ball,box,pipe}=b,c=[3.24,-.62,10.712]
 const [u,v,w]=basis([0,0,0],[.231,.88,.415])
 const p=h=>plus(c,w,h)
 const at=(r,a,h)=>plus(plus(p(h),u,r*cos(a)),v,r*sin(a))
 const root=[3.24,-.69,9.13]
 rod([3.24,-.69,8.96],[3.24,-.69,9.36],.345,'alloy',24,.28)
 rod(root,p(-.195),.143,'dark',16)
 ball(p(-.177),.214,'brushed',18)
 rod(p(-.27),p(.028),.186,'titanium',18,.298)
 const n=fine?64:20
 for(const s of sides)b.grid(n,fine?14:5,(x,t)=>{
  b.vert(at(1.203*t,tau*x,.321*t*t+.019*s),s===1?'ivory':'alloy')
 },s>0)
 const lip=around(n,a=>at(1.203,a,.321))
 pipe([...lip,lip[0]],.031,'brushed',8)
 around(3,a=>rod(at(1.039,a,.243),p(1.065),.026,'alloy',8))
 rod(p(.944),p(1.209),.144,'dark',18,.104)
 if(!fine){
  for(const s of sides){
   const seat=plus(root,[.416*s,0,0])
   box(seat,[.24,.47,.164],'brushed')
   rod(seat,p(-.226),.055,'steel',6)
  }
  return
 }
 rod(p(1.026),p(1.182),.146,'gold',20,.122)
 rod(p(1.196),p(1.246),.111,'brushed',24)
 rod(p(1.246),p(1.25),.093,'glass',20)
 around(16,a=>{
  const rib=Array.from({length:8},(_,i)=>at(.23+.137*i,a,.221*(.23+.137*i)**2-.028))
  pipe(rib,.021,'steel',6)
  rod(at(1.141,a,.241),at(1.141,a,.317),.03,'alloy',6)
 })
 for(const s of sides){
  const seat=plus(root,[.416*s,0,0])
  box(seat,[.24,.47,.164],'brushed',.018)
  rod(seat,p(-.226),.051,'steel',12)
 }
 pipe([plus(root,[0,-.15,-.075]),plus(root,[.214,-.15,.182]),[3.42,-.83,10.36],p(-.122)],.029,'rubber',8)
}

function radiator(b,s){
 const {box,rod,fine,pipe}=b,q=s*.295,at=radial(q)
 const seat=(x,y,z)=>at(x-3,z,y+s*1.489)
 box(seat(0,0,9.935),[.198,2.804,1.355],'dark',.045,q)
 for(const k of sides){
  box(seat(0,k*1.393,9.926),[.26,.095,1.41],'brushed',.02,q)
  box(seat(0,0,9.922+k*.679),[.266,2.845,.081],'paint',.013,q)
  rod(seat(0,k*1.321,9.31),seat(.072,k*1.321,8.962),.076,'alloy',10)
  if(!fine)continue
  for(let i=0;i<23;i++){
   const t=(i-11)*.12
   box(seat(.115*k,t,9.932),[.057,.106,1.274],i%6?'paint':'alloy',.009,q)
   box(seat(.149*k,t,9.932),[.035,.013,1.251],'brushed',.006,q)
  }
  pipe([seat(.12,1.38*k,10.45),seat(.226,1.38*k,10.45),seat(.287,1.21*k,10.28),
   seat(.287,1.21*k,9.42),seat(.54,1.21*k,9.29)],.036,'steel',10)
  rod(seat(.287,1.21*k,9.53),seat(.287,1.21*k,9.65),.058,'dark',10)
 }
}

// Shielded coax down the dish pedestal. The reserve loop and coolant
// returns all terminate at bulkhead fittings on the two roof hoops.
function harness(b){
 const {box,rod,pipe}=b
 const mount=(x,y,z,r)=>{
  rod([x,y,z-.123],[x,y,z],r*1.48,'dark',18)
  rod([x,y,z-.028],[x,y,z+.032],r*1.51,'brushed',18)
  rod([x,y,z+.029],[x,y,z+.074],r,'titanium',10)
  for(let i=0;i<6;i++){
   const u=x+1.236*r*cos(i*PI/3),v=y+1.236*r*sin(i*PI/3)
   rod([u,v,z+.029],[u,v,z+.048],.013,'alloy',6)
  }
 }
 mount(2.418,-.25,9.277,.128)
 for(const k of [-1,0,1]){
  const y=.068*k
  pipe([[3.296,-.77+y,9.29],[3.315,-.77+y,9.465],[3.54,-.58+y,9.505],
   [3.617,-.24+y,9.335],[3.574,.019+y,9.25],[3.384,.198+y,9.226],
   [3.068,.249+y,9.262],[2.69,.144+y,9.315],[2.45,-.063+y,9.41],[2.418,-.25+y,9.34]],.031,
   ['black','silver','rubber'][k+1],10)
 }
 for(const [x,y,z] of [[3.413,.164,9.23],[2.959,.212,9.28]]){
  box([x,y,z-.073],[.082,.329,.155],'dark',.017)
  box([x,y,z+.027],[.075,.333,.055],'brushed',.007)
  for(const t of sides)rod([x,y+t*.14,z+.05],[x,y+t*.14,z+.067],.015,'alloy',6)
 }
 for(const s of sides){
  const q=s*.295,at=radial(q)
  for(const k of sides){
   const t=s*1.489+.82*k
   const z=k===s?9.204:9.301
   mount(...at(-1.404,z,t),.134)
   pipe([at(-1.36,9.21,t),at(-1.404,z+.108,t),at(-1.6,z+.161,t+.092*k),
    at(-1.84,z+.157,t+.18*k),at(-2.214,9.32,t+.304*k),at(-2.46,9.29,t+.39*k)],.043,'silver',10)
   rod(at(-2.16,9.31,t+.276*k),at(-2.093,9.32,t+.25*k),.059,'dark',10)
   // Lock the end of the heat exchanger to a gusset below its pivot.
   rod(at(-2.975,9.622,s*1.489+1.306*k),at(-2.336,9.063,t+.344*k),.047,'brushed',10)
   box(at(-2.337,9.073,t+.344*k),[.22,.225,.178],'alloy',.022,q)
   for(let j=0;j<4;j++){
    const r=-3.025+.035*k,h=9.445+.317*j
    rod(at(r,h,s*1.489+1.435*k),at(r,h,s*1.489+1.464*k),.023,'titanium',6)
   }
  }
 }
 // Optical head on its own three-point bench, clear of the handrail.
 const q=.833,at=radial(q)
 box(at(2.887,9.225),[.83,.72,.166],'dark',.028,q)
 box(at(2.893,9.328),[.78,.677,.055],'brushed',.012,q)
 for(const s of sides)for(const t of sides){
  const p=at(2.895+.313*s,9.347,.263*t)
  rod(p,plus(p,[0,0,.047]),.034,'titanium',8)
 }
 box(at(2.885,9.525),[.53,.513,.35],'silver',.038,q)
 const start=at(3.094,9.521),end=at(3.646,9.595)
 barrel(b,start,end,[[0,.184],[.097,.184,'dark'],[.109,.149,'steel'],
  [.155,.148,'titanium'],[.178,.17,'brushed'],[.361,.196,'dark'],[.371,.175,'brushed'],
  [.214,.139,'black'],[.21,.115,'alloy'],[.199,.11,'rubber'],[.212,0,'glass']],24)
 for(const s of sides){
  pipe([at(2.65,9.52,s*.114),at(2.461,9.52,s*.114),at(2.292,9.443,s*.227),
   at(2.03,9.378,s*.283),at(1.426,9.483,s*.284)],.033,'black')
  rod(at(2.603,9.52,s*.114),at(2.669,9.52,s*.114),.062,'brushed',8)
 }
}

export function roof(b,lamps){
 const {fine,rod,box,pipe}=b
 lock(b)
 if(fine)harness(b)
 else{
  const at=radial(.833)
  box(at(2.885,9.436),[.555,.542,.508],'silver',0,.833)
  rod(at(3.094,9.521),at(3.462,9.57),.18,'dark',8)
 }
 for(const s of sides){
  const f=radial(s*PI*.62)
  const spot=f(5.02,8.37)
  rod(f(4.836,8.37),spot,.144,'dark',16)
  rod(spot,f(5.092,8.37),.132,'brushed',16)
  rod(f(5.092,8.37),f(5.105,8.37),.105,'ivory',16)
  lamps.push({p:f(5.107,8.37),d:f(1,0),r:.096})
 }
 reflector(b)
 for(const s of sides)radiator(b,s)
 for(const [q,h] of [[2.27,12.42],[-1.37,11.73],[1.54,10.36]]){
  const on=z=>radial(q)(3.92,z)
  rod(on(8.944),on(9.72),.081,'dark',16,.066)
  box(on(9.66),[.262,.279,.281],'alloy',.028,q)
  rod(on(9.72),on(h),.035,'steel',12,.013)
  rod(on(h-.12),on(h),.026,'accent',10)
  if(fine){
   rod(on(9.701),on(9.952),.048,'brushed',12)
   const a=radial(q)
   for(const s of sides)rod(a(3.81,8.97,.205*s),on(9.49),.026,'steel',10)
   pipe([a(3.569,9.049),a(3.79,9.26),a(3.8,9.64),on(9.66)],.021,'black')
  }
 }
 // Stanchions are inboard of the blanket roll. Leave an access gap
 // beside the antenna and along the radiator hinge line.
 for(const i of [0,1,2,4,6,7]){
  const c=i*PI/4
  const a=t=>c+t*.312
  const rail=(t,h)=>radial(a(t))(4.312,h)
  const path=[rail(-1,8.877),rail(-1,9.412),rail(-.952,9.482),rail(-.81,9.501),
   rail(0,9.501),rail(.81,9.501),rail(.952,9.482),rail(1,9.412),rail(1,8.877)]
  pipe(path,.03,'brushed',8)
  rod(rail(0,8.89),rail(0,9.504),.025,'alloy',8)
  if(!fine){
   for(const t of [-1,0,1])rod(rail(t,8.918),rail(t,9.094),.068,'dark',6)
   continue
  }
  pipe([-1,-.5,0,.5,1].map(t=>rail(t,9.259)),.016,'steel',6)
  for(const t of [-1,0,1]){
   rod(rail(t,8.918),rail(t,9.066),.069,'dark',12)
   rod(rail(t,9.056),rail(t,9.094),.071,'steel',12)
   rod(rail(t,9.092),rail(t,9.14),.041,'accent',10)
  }
 }
}
    
export function fittings(b){
 const {box,rod,fine,pipe}=b
 // Tethered emergency ladder, alongside the bridge hood. The first
 // step is above the compression zone, clear of both jets and members.
 const at=(z,s)=>[5.033+.112*(5.3-z),2.227+s*.304,z]
 for(const s of sides){
  rod(at(.475,s),at(5.68,s),.034,'brushed',10)
  pipe([at(5.619,s),[4.94,2.227+s*.304,5.817],[4.44,2.227+s*.304,5.817]],.032,'steel',8)
  for(const h of [1.52,4.967])rod(at(h,s),[h<2?4.155:4.28,2.21+s*.29,h],.034,'alloy',8)
 }
 for(let j=0;j<17;j++){
  const z=.62+j*.292
  rod(at(z,-1),at(z,1),.026,'steel',fine?10:5)
  if(fine)for(const s of sides){
   rod(at(z-.043,s),at(z+.043,s),.044,'alloy',8)
   rod(at(z,.754*s),at(z,.9*s),.027,s>0?'dark':'carbon',8)
  }
 }
 box([4.914,2.3,5.284],[.523,.86,.073],'tread',.012)
 for(let i=0;i<4;i++){
  const q=PI/4+i*PI/2,a=radial(q),s=cos(q)>0?Math.sign(sin(q)):-Math.sign(sin(q))
  const p=a(5.661,4.754,.424*s),d=a(.445,-1,-.097*s)
  rod(a(5.26,4.81,.26*s),p,.064,'brushed',10)
  if(fine){
   box(a(5.353,4.773,.36*s),[.218,.142,.121],'dark',.011,q)
   for(const k of sides)rod(a(5.351,4.75,(.364+.093*k)*s),a(5.662,4.788,.424*s),.035,'alloy',8)
  }
  barrel(b,p,plus(p,d),[[-.118,.11],[-.028,.164,'dark'],[.063,.179,'titanium'],
   [.089,.183,'brushed'],[.104,.168,'steel'],[.104,.14,'dark'],[.079,.124,'black']],fine?24:10)
  b.lamps.push({p:plus(p,d,.092),d,r:.138})

 }
 // A stereo pair and a smaller laser receiver, canted to the pad.
 const f=radial(-PI/2)
 box(f(4.881,4.579),[.391,1.27,.474],'dark',.041,-PI/2)
 for(const t of [-.411,0,.411]){
  const p=f(5.042,4.544,t)
  if(fine)barrel(b,p,f(5.31,4.34,t),[[0,.15],[.084,.138,'steel'],[.099,.149,'dark'],[.193,.139,'carbon'],
   [.206,.125,'brushed'],[.206,.107,'dark'],[.131,.103,'black'],[.154,0,'glass']],24)
  else rod(p,f(5.201,4.414,t),.141,'dark',8)
 }
 if(fine)mark(b,[5.18,2.078,5.29],0,.24,.065,'CAUTION')
}
