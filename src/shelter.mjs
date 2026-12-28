// Permanent rooms of the base and the printed shell over them. SI, kg, kW.
// A shell is built in courses of half a metre by cranes that carry a
// sintering head: the inner skin and the webs first, then the hexagonal
// tiles outside, then loose soil between them. Kept clear of the crane and
// crew modules, because the power system and the shelter test read it.
import {SOIL,clamp} from './physics.mjs'
import {leadLoss,leadLength,connected} from './paver-power.mjs'
import {ground} from './terrain.mjs'

// Outside sizes follow NASA's reference habitat (NTRS 20220013669): a
// metal lower floor 4.4 m across and 2.6 m high, two floors above it 6.5 m
// across and 5.2 m high together. Iron plate of 8 mm here, no fabric.
export const HOME={pitch:10,lower:{r:2.2,h:2.6},upper:{r:3.25,h:5.2},porch:10,lock:7,dock:11.2,trial:30*86400}
export const HEAP=120000
// Walls 3 m thick over a hall 10 m wide. Heat for fired soil in the open is
// an assumption: 1.5 kWh of electricity for each kilogram.
export const SHELL={outer:8,inner:5,wall:5,skin:.3,tile:.15,web:.1,grid:1.5,rho:2200,fill:SOIL.rho,
 course:.5,courses:26,kwh:1.5,tileKg:.866*1.5**2*.15*2200}
// Seven of the paver's sources and one cable reel. The crane keeps its own
// battery warm from the same lead with half a kilowatt.
export const HEAD={kw:120,kg:2275,tile:180,tileKW:8,pour:12,pourKW:15,off:14.5,gear:2.4,wear:6000,idle:.5,parts:{magnetron:7,cableReel:1}}
const {PI,sqrt,max,min}=Math
const halfWidth=(R,z)=>z<SHELL.wall?R:sqrt(max(0,R*R-(z-SHELL.wall)**2))
export const shellWidth=z=>halfWidth(SHELL.outer,z)
export const shellLength=n=>2*SHELL.outer+HOME.pitch*(n-1)
// Two flat sides, two round ends. Each printing place serves one stretch.
export const stretch=t=>shellLength(t.units)/t.units
export const place=(t,i)=>(i-(t.units-1)/2)*stretch(t)
const bills=new Map()
export function shellBill(n){
 if(bills.has(n))return bills.get(n)
 const L=HOME.pitch*(n-1),N=50,{course,courses,outer,inner,skin,tile,web,grid,rho,wall}=SHELL,rows=[]
 const area=(R,z)=>{const r=halfWidth(R,z);return 2*r*L+PI*r*r}
 for(let i=0;i<courses;i++){
  let volume=0,inside=0,outside=0
  for(let k=0;k<N;k++){
   const z=(i+(k+.5)/N)*course,h=course/N
   volume+=(area(outer,z)-area(inner,z))*h
   for(const R of [inner,outer])if(z<wall+R){
    // Height element along a wall that leans over: ds = dz R / r.
    const r=halfWidth(R,z),s=(2*L+2*PI*r)*(z<wall?1:R/r)*h
    if(R===inner)inside+=s*skin
    else outside+=s*tile
   }
  }
  const webs=2*web/grid*(volume-inside-outside)
  rows.push({print:(inside+outside+webs)*rho,fill:(volume-inside-outside-webs)*SHELL.fill,tiles:outside*rho/SHELL.tileKg})
 }
 const sum=k=>rows.reduce((s,r)=>s+r[k],0)
 const bill={rows,print:sum('print'),fill:sum('fill'),tiles:sum('tiles')}
 bill.soil=bill.print+bill.fill;bill.kwh=bill.print*SHELL.kwh
 bills.set(n,bill)
 return bill
}
// Share of a course that belongs to each stretch, by length of wall.
export function share(n,i){
 if(n===1)return 1
 const l=shellLength(n)/n,R=SHELL.outer,all=2*HOME.pitch*(n-1)+2*PI*R
 return (i===0||i===n-1?PI*R+2*(l-R):2*l)/all
}
const parts=['print','tile','fill']
// Amount of the part that is being made on a stretch now.
export function portion(t,i){
 const s=t.stretches[i]
 if(s.course>=SHELL.courses)return 0
 const r=shellBill(t.units).rows[s.course],k=share(t.units,i)
 return k*(s.part==='print'?r.print:s.part==='tile'?r.tiles:r.fill)
}
export const shellHeight=(t,i)=>t.stretches?t.stretches[i].course*SHELL.course:0
export function shellDone(t){
 if(!t.stretches)return 0
 const bill=shellBill(t.units)
 return clamp((t.printed+t.filled)/bill.soil)
}
export function initializeShelter(t){
 return Object.assign(t,{closed:false,soil:0,printed:0,filled:0,tiles:0,kwh:0,
  stretches:Array.from({length:t.units},()=>({course:0,part:'print',q:0,by:null}))})
}
export const thicknessKg=(()=>{
 const {skin,tile,web,grid,rho,fill,outer,inner}=SHELL,k=2*web/grid
 return (skin+tile)*rho+(outer-inner-skin-tile)*(k*rho+(1-k)*fill)
})()
// A finished shell protects what stands inside its outer face.
export function shellOver(w,x,y){
 for(const t of w.heavy||[])if(t.kind==='shelter'&&t.closed){
  const L=HOME.pitch*(t.units-1)/2
  if(Math.hypot(max(0,Math.abs(x-t.x)-L),y-t.y)<SHELL.outer-.5)return t
 }
}
export const shellSand=thicknessKg/SOIL.rho

// ---- the heads on the supply --------------------------------------------
const job=(w,t)=>{
 const e=w.heavy.find(a=>a.id===t.print?.shelter),s=e?.stretches?.[t.print.at]
 return s&&s.by===t.id&&s.course<SHELL.courses?{e,s}:null
}
export const printing=t=>t.kind==='crane'&&t.ready&&!t.fault&&t.phase==='print'&&t.print?.stage==='work'
const need=s=>s.part==='print'?HEAD.kw:s.part==='tile'?HEAD.tileKW:HEAD.pourKW
// Where the head is. Each part of a course follows the wall once, from one
// end of the stretch to the other: along a side, round an end, back again.
export function headAt(t,i){
 const s=t.stretches[i],z=Math.min(SHELL.courses-1,s.course)*SHELL.course+.25,q=portion(t,i),f=q?clamp(s.q/q):0
 const l=stretch(t),R=SHELL.outer-.2,r=Math.max(.6,s.part==='print'?halfWidth(R,z):halfWidth(s.part==='tile'?R:R-1.4,z)),mid=place(t,i)
 const first=i===0,last=i===t.units-1,a=first?mid-l/2+SHELL.outer:mid-l/2,b=last?mid+l/2-SHELL.outer:mid+l/2
 const legs=[[b-a,d=>[a+d,r]]]
 if(last)legs.push([PI*r,d=>[b+r*Math.sin(d/r),r*Math.cos(d/r)]])
 legs.push([b-a,d=>[b-d,-r]])
 if(first)legs.push([PI*r,d=>[a-r*Math.sin(d/r),-r*Math.cos(d/r)]])
 // The west end alone starts on the far side, so the wall is one line.
 if(first&&!last)legs.push(legs.shift())
 let d=f*legs.reduce((n,[m])=>n+m,0)
 for(const [m,at] of legs){
  if(d<=m||at===legs.at(-1)[1]){const [u,v]=at(min(d,m));return {x:t.x+u,y:t.y+v,z}}
  d-=m
 }
}
// The boom follows the head exactly. No swing at centimetres a minute.
export function aimHead(w,t,e){
 const p=headAt(e,t.print.at),a=Math.atan2(p.y-t.y,p.x-t.x)-t.a
 t.slew=Math.atan2(Math.sin(a),Math.cos(a));t.reach=Math.hypot(p.x-t.x,p.y-t.y)
 t.hook=p.z+HEAD.gear+ground(e.x,e.y,w)-ground(t.x,t.y,w)
}
const drawn=(j)=>j.s.part==='tile'||j.e.soil>0?need(j.s):0
export function shelterLoads(w,load){
 for(const t of w.heavy)if(printing(t)&&connected(w,t)){
  const j=job(w,t)
  if(!j)continue
  const kw=drawn(j)+HEAD.idle
  load('printer'+t.id,'printer',kw+leadLoss(kw,leadLength(t)))
 }
}
// Rate per second at the power that arrives.
const speed=(s,kw)=>s.part==='print'?kw/3600/SHELL.kwh:kw/need(s)*(s.part==='tile'?1/HEAD.tile:HEAD.pour)
// What reaches the crane at the end of its lead.
export function headFeed(w,s,t){
 const l=s.rates.loads.find(l=>l.id==='printer'+t.id)
 if(!l||!printing(t))return 0
 const input=l.kw*l.fraction,k=leadLoss(1,leadLength(t))
 return 2*input/(1+sqrt(1+4*k*input))
}
const waiting=(w,e)=>w.heavy.filter(t=>t.phase==='queue'&&t.job?.shelter===e.id)
export function shelterInterval(w,s,until){
 const drain=new Map()
 for(const t of w.heavy||[])if(printing(t)){
  const l=s.rates.loads.find(l=>l.id==='printer'+t.id),j=job(w,t)
  if(!l||!j)continue
  const input=l.kw*l.fraction,kw=Math.min(drawn(j),max(0,headFeed(w,s,t)-HEAD.idle))
  const rate=speed(j.s,kw),left=portion(j.e,t.print.at)-j.s.q
  if(!rate)continue
  until(max(1/30,left/rate))
  if(j.s.part!=='tile')drain.set(j.e,(drain.get(j.e)||0)+rate)
  ;(s.printers??=[]).push({id:t.id,shelter:j.e.id,at:t.print.at,part:j.s.part,q:j.s.q,left,rate,kw,input,
   hours:t.hours,wear:t.wear})
 }
 for(const [e,rate] of drain){
  until(max(1/30,e.soil/rate))
  for(const t of waiting(w,e))if(e.soil>HEAP-t.load)until(max(1/30,(e.soil-HEAP+t.load)/rate))
 }
 if(s.printers)s.shelters=[...new Set(s.printers.map(a=>a.shelter))].map(id=>{
  const {soil,printed,filled,tiles,kwh}=w.heavy.find(t=>t.id===id)
  return {id,soil,printed,filled,tiles,kwh}
 })
}
export function shelterStep(w,s,dt,end){
 for(const o of s.shelters||[])Object.assign(w.heavy.find(t=>t.id===o.id),o)
 for(const a of s.printers||[]){
  const t=w.heavy.find(t=>t.id===a.id),e=w.heavy.find(t=>t.id===a.shelter),q=e.stretches[a.at]
  const soil=a.part==='tile'?Infinity:max(0,e.soil),done=min(a.left,a.rate*dt,soil)
  q.q=a.q+done
  if(a.part==='print'){e.printed+=done;e.soil-=done}
  else if(a.part==='fill'){e.filled+=done;e.soil-=done}
  else e.tiles+=done
  e.kwh+=a.input*dt/3600
  t.hours=a.hours+dt/3600
  if(w.realism.wear)t.wear=a.wear+dt/3600/HEAD.wear
  if(!end)continue
  aimHead(w,t,e)
  e.soil=max(0,e.soil)
  if(e.soil<1e-6)e.soil=0
  if(a.left-done>1e-6)continue
  q.q=0
  q.part=parts[(parts.indexOf(a.part)+1)%3]
  if(q.part==='print'){q.course++;q.by=null;t.print.stage='next';w.rev++}
 }
 if(!end||!s.shelters)return
 for(const o of s.shelters){
  const e=w.heavy.find(t=>t.id===o.id)
  for(const t of waiting(w,e))if(e.soil<=HEAP-t.load+1e-6)t.phase='dump'
  if(!e.closed&&e.stretches.every(q=>q.course>=SHELL.courses)){e.closed=true;e.closedAt=w.t;w.rev++}
 }
}
