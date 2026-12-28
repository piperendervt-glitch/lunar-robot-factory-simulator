import {dock} from './realism.mjs'
import {dist as distance} from './line-physics.mjs'
import {E_SINTER} from './physics.mjs'
import {PLANT} from './power.mjs'
import {bore,headKg} from './driver-profile.mjs'

// The 100 kg rack train goes back empty for every new lift. On a wider
// track the whole train is larger, its load and motors with it. At the end
// of each lift the laid part carries the train to the new work face.
export function loadTrain(d){
 const j=d.job
 j.phase='out'
 j.load=(j.seg.kg-(d.length?0:headKg(d)))/j.trips
 j.stored=Math.max(0,j.stored-j.load)
}
export function workLeg(d){
 const j=d.job
 if(!j||j.phase==='deliver')return
 const at=j.at??d.length,span=j.work==='bucket'?0:100,size=bore(d),haulKW=.6*size**3,layKW=6*size**2
 const end=at+span*j.trip/j.trips,to=at+span*(j.trip+1)/j.trips
 switch(j.phase){
  case 'out':return {from:0,to:end,seconds:60+end/.5,kw:haulKW}
  case 'lay':return {from:end,to,seconds:j.seg.work*3600/(layKW*j.trips),kw:layKW}
  case 'back':return {from:to,to:0,seconds:60+to/.5,kw:haulKW}
 }
}
// Counted as 8 kW circuits. A wider line has room for thicker feeders.
// Only pairs wired all the way to the end of the connected line carry
// charging current. Adding an inverter alone supplies no extra power.
export function parallelFeeds(d){
 const size=bore(d)**2
 if(!d.sections?.length)return (d.feeds||1)*size
 let n=Infinity
 for(const a of d.sections){
  if(a.broken)break
  n=Math.min(n,a.feeds??d.feeds??1)
 }
 return n===Infinity?0:n*size
}
export const charger=d=>Math.min(8*parallelFeeds(d),d.switching==='local'?(d.rotaryKW??.35*d.banks*d.length/100):Infinity)
// Loose feed, ingots and machines ride in a shell fired from sieved
// soil. A wall about 3 mm thick grows with the surface of its load.
export const cask=kg=>.3*Math.cbrt(kg)**2
// The largest solid load whose shell still fits within a packed mass.
export function netFor(packed){
 let lo=0,hi=packed
 for(let i=0;i<60;i++){
  const mid=(lo+hi)/2
  if(mid+cask(mid)>packed)hi=mid
  else lo=mid
 }
 return lo
}
// One 42 kg trough of belt, rollers and side rails spans up to 5 m.
export const FEEDER=5
// From the dock to the first pier. A run that meets a lander or a building
// turns at corners, where one belt drops its pack onto the next.
const legs=d=>[...d.bends||[],{x:d.x,y:d.y}].reduce((all,b)=>[...all,[all.at(-1)?.[1]??dock,b]],[])
export const haul=d=>legs(d).reduce((sum,[a,b])=>sum+distance(a,b),0)
export const feederModules=d=>legs(d).flatMap(([a,b])=>{
 const metres=distance(a,b),n=Math.max(1,Math.ceil(metres/FEEDER-1e-9)),dx=(b.x-a.x)/metres,dy=(b.y-a.y)/metres
 return Array.from({length:n},(_,i)=>{
  const f=(i+.5)/n
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,length:metres/n,dx,dy}
 })
})
export const feederCount=d=>feederModules(d).length
// Shortest way on a 1 m grid beyond the ship's side, then pulled straight
// between corners. blocked(a,b) tests the ground between two points.
export function feederBends(line,blocked){
 const end={x:line.x,y:line.y}
 if(!blocked(dock,end))return []
 const pad=14,x0=Math.floor(Math.min(dock.x,line.x))-pad,x1=Math.ceil(Math.max(dock.x,line.x))+pad
 const y0=line.y-pad,y1=-3,W=x1-x0+1,open=new Map(),done=new Map()
 const key=p=>p.x-x0+W*(p.y-y0)
 for(let x=Math.floor(dock.x)-3;x<=dock.x+4;x++)for(let y=y1;y>=y1-3;y--){
  const p={x,y}
  if(!blocked(dock,p))open.set(key(p),{p,g:distance(dock,p),from:null})
 }
 let last
 while(open.size&&!last){
  let best,k
  for(const [i,n] of open){
   const f=n.g+distance(n.p,end)
   if(!best||f<best){best=f;k=i}
  }
  const n=open.get(k)
  open.delete(k);done.set(k,n)
  if(n.p.x===end.x&&n.p.y===end.y){last=n;break}
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const p={x:n.p.x+dx,y:n.p.y+dy},i=key(p),g=n.g+Math.hypot(dx,dy)
   if(p.x<x0||p.x>x1||p.y<y0||p.y>y1||done.has(i)||open.get(i)?.g<=g||blocked(n.p,p))continue
   open.set(i,{p,g,from:n})
  }
 }
 if(!last)return null
 const path=[]
 for(let n=last;n;n=n.from)path.unshift(n.p)
 path.unshift(dock)
 const bends=[]
 for(let i=0;i<path.length-1;){
  let j=path.length-1
  while(j>i+1&&blocked(path[i],path[j]))j--
  if(j<path.length-1)bends.push({x:path[j].x,y:path[j].y})
  i=j
 }
 return bends
}
export const PACK=40
// Weight that has reached the cart after so many seconds.
export function loadedKg(d,kg,elapsed){
 const oneWay=haul(d)/.25,trip=2*PACK+oneWay,period=steady(d)?PACK:2*trip-80
 return Math.min(kg,100*Math.max(0,1+Math.floor((elapsed-trip)/period)))
}
// The buried dock conveyor and the head hoist handle the same 100 kg
// packs as the erector. The empty feeder returns between lifts.
export const liftCount=kg=>Math.ceil(kg/100)
// The larger loading bay has a second hoist and a store above the hatch.
// The belt there never waits. Packs follow each other every 40 s.
export const steady=d=>bore(d)>1
export function loadingSeconds(d,kg){
 const trips=liftCount(kg),oneWay=haul(d)/.25
 if(steady(d))return PACK*(trips+1)+oneWay
 return 80*trips+(2*trips-1)*oneWay
}
// The arm needs 40 s to set a pack on the conveyor and the hoist another
// 40 s to push it onto the cart. Where the arm stands within its 40 s.
export function packing(d,s){
 if(s?.phase!=='load')return null
 const period=steady(d)?PACK:80+2*haul(d)/.25
 const n=Math.min(liftCount(s.kg)-1,Math.floor(s.elapsed/period)),t=(s.elapsed-n*period)/PACK
 return {n,t:Math.min(1,t),kg:Math.min(100,s.kg-100*n),idle:t>=1}
}
export function legFor(d){
 const j=workLeg(d)
 if(j)return j
 const s=d.shot
 if(!s)return
 // The kiln has its own feed. The driver itself is idle meanwhile.
 if(s.phase==='cask')return {kw:0,seconds:s.cask*E_SINTER/(1000*PLANT.print)}
 if(s.phase==='load')return {kw:.5,seconds:loadingSeconds(d,s.kg)}
 if(s.phase==='charge'){
  // A motor-generator controls the firing sequence, the pulse itself
  // is supplied by the distributed banks.
  const kw=charger(d)
  return {kw,seconds:3600*s.energy/kw}
 }
}
export function driverLoads(w,load){
 const d=w.driver
 if(d)load('driver','driver',legFor(d)?.kw||0)
}
