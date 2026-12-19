// World seconds. Quotes assume rated power. Active ETAs hold the current
// electrical and cooling fractions fixed until the next HUD update.
import {DT,G,ROVER,PLANT,specs,kits,count,track,future,distances,vertical,carrying,payload,rates} from './sim.mjs'
import {SOIL,E_SIEVE,E_SINTER,E_ASSEMBLE,E_DEGAS,launch,cruise,wheel} from './physics.mjs'
import {SCALE,strip} from './terrain.mjs'
import {unroll} from './power.mjs'

const seconds=(joules,kw)=>kw>0?joules/(1000*kw):Infinity
export const sinterSeconds=kg=>seconds(kg*E_SINTER,PLANT.print)
export const sieveSeconds=(kg,w)=>seconds(kg*E_SIEVE,w.equipment.sieve*PLANT.sieve+count(w,'mill')*specs.mill.kw)
export const digSeconds=kg=>kg/(ROVER.scoop.w*ROVER.scoop.d*ROVER.scoop.v*SOIL.rho)

// Estimate the current route on level ground, without changing the path.
// Use full-slip thrust for acceleration and solve H = Rc for cruising slip.
function roverSeconds(r,grid){
 if(!grid)return Infinity
 const g=r.grade,{wheels,D,b,scoop,yaw}=ROVER,mass=ROVER.mass+r.load
 const load=mass*G/wheels,{H,Rc}=wheel(load,1,D,b),accel=(H-Rc)*wheels/mass
 let lo=0,hi=1
 for(let i=0;i<12;i++){
  const slip=(lo+hi)/2
  if(wheel(load,slip,D,b).H<Rc)lo=slip
  else hi=slip
 }
 const precise=g||r.goal?.id===-4
 const rim=ROVER.vmax*grid,speed=rim*(1-hi)*(precise?.55:1)
 const turn=angle=>Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))/yaw
 // Accelerate, cruise if there is room, then brake to rest.
 const travel=(d,v=0)=>{
  v=Math.min(v,speed)
  const peak=Math.min(speed,Math.sqrt(d*accel+v*v/2))
  if(!peak||peak<v)return v/accel
  return (2*peak-v)/accel+Math.max(0,d-(peak*peak-v*v/2)/accel)/peak
 }
 let t=0,heading=r.a
 if(r.goal){
  const goal=r.goal,radius=precise?.08:goal.id===-1?.75:.67
  let prev=r,length=0
  for(const p of [...(r.path||[]),goal]){
   const dx=p.x-prev.x,dy=p.y-prev.y,d=Math.hypot(dx,dy)
   // Skip waypoints inside the controller's capture radius.
   const capture=goal.tight?ROVER.D/2:.55
   if(p!==goal&&(d<capture||Math.hypot(p.x-goal.x,p.y-goal.y)<capture))continue
   if(p===goal&&d<radius)break
   const angle=Math.atan2(dy,dx)
   t+=turn(angle-heading);heading=angle;length+=d;prev=p
  }
  t+=travel(Math.max(0,length-radius),Math.abs(r.v))
 }
 if(!g)return t
 // Push north at the blade feed rate, then return directly to the start
 // of the next strip. Future cuts and possible detours are unknown.
 const feed=Math.min(scoop.v,rim),height=(g.end-g.first)/SCALE
 t+=turn(Math.PI/2-heading)+(g.end-g.row)/SCALE/feed
 let center=g.center
 for(let pass=g.pass+1;;pass++){
  const next=strip({...g,pass},scoop)
  if(next.span<=0)break
  const dx=next.center-center
  t+=2*turn(Math.atan2(-height,dx)-Math.PI/2)+travel(Math.hypot(height,dx))+height/feed
  center=next.center
 }
 return t
}

// Run only the speed controller along each straight, with a stop and a
// turn at corners. No world mutations or speculative settlement solves.
function carriageSeconds(w,j){
 const back=j.fixed||j.phase==='back'
 if(j.stuck||!back&&j.warnings?.includes('rail'))return Infinity
 if(!back&&j.phase==='lock')return PLANT.place+unroll(j)-j.q
 const pts=track(w,j)
 if(back)pts.reverse()
 const at=distances(pts),mass=PLANT.carriage+(carrying(j)?payload(j):0)
 const accel=Math.min(PLANT.adhesion*G,PLANT.motor/mass)
 const direction=i=>pts[i].map((p,k)=>(p-pts[i-1][k])/(at[i]-at[i-1]))
 let t=back?(j.phase==='lock'?PLANT.release+unroll(j)-j.q:0):PLANT.place+unroll(j)+(j.phase==='out'?0:PLANT.grip-(j.q||0))
 let s=back?at.at(-1)-j.s:j.s||0,v=Math.abs(j.v||0),heading=j.a||0
 for(let i=1;i<pts.length;i++){
  if(s>=at[i]-1e-6)continue
  const d=direction(i),up=vertical(pts[i-1],pts[i])
  if(!up){
   // The carriage may travel either way on a pair of rails.
   const angle=Math.atan2(d[1],d[0])
   t+=Math.abs(Math.asin(Math.sin(angle-heading)))/PLANT.spin
   heading=angle
  }
  while(i+1<pts.length){
   const n=direction(i+1)
   if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<.999)break
   i++
  }
  while(s<at[i]){
   ;[s,v]=cruise(s,v,at[i],up?PLANT.climb:PLANT.rail,accel,DT)
   t+=DT
  }
 }
 return t
}

export function estimates(w,q){
 const active=[]
 const add=(kind,seconds,who)=>active.push({kind,seconds,who})
 const {lineKw,sieve,degas,charge,builder,rovers,print}=rates(w)
 const j=w.jobs[0],printing=w.jobs.find(b=>b.p<1)
 if(j?.p>=1)add(j.fixed||j.phase==='back'?'return':'place',builder?carriageSeconds(w,j)/builder:Infinity,j.who)
 if(printing)add('print',seconds(printing.cost*(1-printing.p)*E_SINTER,print),printing.who)
 if(w.progress||lineKw)add('assembly',seconds((1-w.progress)*PLANT.kit*E_ASSEMBLE,lineKw)||Infinity)
 const sieving=seconds(w.raw*E_SIEVE,sieve)
 if(w.raw)add('sieve',sieving)
 // Only unsieved material remains available to the extractor.
 if(w.free&&degas)add('degas',Math.min(sieving,seconds(w.fresh*E_DEGAS,degas)))
 if(charge)add('launch',seconds(launch(PLANT.canister)/PLANT.launchEff-w.export,charge))
 if(w.order)add('flight',w.tip?Infinity:w.order.left||Infinity)
 for(const [i,r] of w.rovers.entries()){
  const grid=rovers[i]
  if(r.installing)add('fit',grid?(r.installing.length*PLANT.place-r.fitTime)/grid:Infinity,i)
  else if(r.loading)add('loading',grid?(1-r.loading.p)*PLANT.grip/grid:Infinity,i)
  else if(r.grade||r.goal)add(r.grade?'grade':'travel',roverSeconds(r,grid),i)
  else if(r.dig){
   const kg=Math.min(ROVER.cap-r.load,w.sites.find(s=>s.id===r.dig)?.m||0)
   if(kg>0)add('dig',digSeconds(kg)/grid,i)
  }
 }
 const lines=Math.max(1,Math.min(...kits.map(k=>count(w,k))))
 const assembly=seconds(PLANT.kit*E_ASSEMBLE,lines*kits.reduce((sum,k)=>sum+specs[k].kw,0))
 return {active,assembly,flight:PLANT.flight,print:q&&sinterSeconds(q.cost),
  place:q?.path?carriageSeconds(w.jobs.length?future(w):w,q):undefined}
}
