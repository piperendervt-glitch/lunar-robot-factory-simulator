// The operator requests one ordinary order at a time. Reuse the same
// prospecting, charging, sorting and construction tasks as the task desk.
import {canAutoBase} from './auto-access.mjs'
import {earthDisplay} from './earth.mjs'
import {frame,mount,working,reactor} from './easy-build.mjs'
import {feed,fit,need,refused,sent} from './easy-kit.mjs'
import {rates,kits} from './power.mjs'
import {role} from './machines.mjs'
import {roverModel,vehicle} from './rover.mjs'
import {spareMass} from './contracts.mjs'
import {route,passable,dirs,foundation} from './sim.mjs'

// Keep the hopper approach open. Fit feet to the highest corner, down
// to the centimetre the operator can select, instead of cantilevering.
function height(w,c,dir){
 const [dx,dy]=dirs[dir],x=c.x+dx,y=c.y+dy
 if(y<0&&x<=0||y<-2||w.cells.some(p=>p.x===x&&p.y===y))return 0
 const gap=foundation({x,y,z:c.z,h:1},w).low
 return Math.min(150,100+Math.round(gap*100))/100
}

function frameScore(q){
 // Allow half the 1 cm adjustment for seating a foot. Leave a safety
 // margin at the joints for the next loaded carriage crossing the base.
 if(q.load>.78||q.warnings.some(k=>k!=='loose'&&!(k==='soil'&&q.foundation?.low>=-.005)))return Infinity
 return 20*q.load+50*q.tilt+.03*Math.hypot(q.dest.x+2,q.dest.y-2)
}

export function restoreAutoBase(w){
 if(!canAutoBase(w))delete w.autoBase
}

export function setAutoBase(w,on){
 if(typeof on!=='boolean')return 'invalid'
 if(on&&!canAutoBase(w))return 'lock'
 if(on&&w.tip)return 'down'
 if(!on){
  if(w.autoBase)w.autoBase.enabled=false
  return ''
 }
 if(w.autoBase?.enabled)return ''
 w.span=null
 w.autoBase={enabled:true,reason:'wait',built:w.autoBase?.built||0,frames:earthDisplay(w).cells.length,at:0}
 return ''
}

// Closing the three exits next to the lander with machines strands the
// builder. Keep an open rail and never disconnect an existing branch.
function keepRail(w,c){
 if(!c.id||c.y===0&&c.x>0||c.x===0&&c.y<0)return true
 const test={...w,cells:w.cells.filter(p=>p.id!==c.id)}
 return test.cells.some(p=>passable(p)&&route(w,p.id)&&!route(test,p.id))
}

function next(w,a,ctx){
 const j=w.jobs[0]
 if(j){
  a.reason=j.k==='film'?'film':j.k?'workshop':'frame'
  return working(w,ctx)
 }
 if(w.realism.remote&&w.equipment.reactor&&!w.fission?.running){
  a.reason='power'
  return reactor.next(w,a,ctx)
 }
 if(w.assembly||w.progress){
  a.reason='rover'
  // A manual reservation can precede the first kilogram of feed.
  // Once assembly starts the plant has already debited both stores.
  if(w.progress)return
  const design=roverModel(w.roverSpec)
  if(w.spares<design.parts)return need('Order more workshop spares or cancel the rover order.',
   '交換部品が不足しています。地球から補給するか、増車予約を取り消してください。')
  return feed(w,a,ctx,design.kit)
 }
 const film=w.cells.filter(c=>c.k==='film').length
 if(w.cargo.film&&w.cells.length>film+1){
  a.reason='film'
  return mount(w,a,ctx,'film')
 }
 const missing=kits.find(k=>!w.cells.some(c=>!c.factory&&role(c.k)===k))
 if(missing&&w.equipment.parts&&w.spares>=spareMass(missing)){
  a.reason='workshop'
  ctx.keepRail=c=>keepRail(w,c)
  return mount(w,a,ctx,missing)
 }
 const design=roverModel(w.roverSpec)
 if(!missing&&!w.made&&w.spares>=design.parts){
  a.reason='rover'
  return feed(w,a,ctx,design.kit)||{do:['assemble',[true]]}
 }
 a.reason='frame'
 return frame(w,a,ctx)
}

// Called only at solver boundaries. While tools move, inspect no more
// than once per simulated second. Idle spans already wake at completion.
export function runAutoBase(world,tick,keys,command){
 const a=world.autoBase
 if(!canAutoBase(world)||world.tip){a.enabled=false;return}
 if(tick<a.at)return
 delete a.issue
 a.at=tick+30
 if(keys[0]||keys[1]||world.teleop?.active||world.radio?.queue.length||world.uplink?.length){
  a.reason='wait'
  return
 }
 const w=earthDisplay(world)
 if(w.t<a.after||w.radio&&!w.radio.mbps){a.reason='wait';return}
 a.built+=Math.max(0,w.cells.length-a.frames)
 a.frames=w.cells.length
 let bus
 const ctx={height,maxHeight:1.5,frameScore,get bus(){return bus??=rates(w)},
  onFeed:coming=>{a.reason=coming?'sieve':'soil'}}
 // One hopper, one hauler. Another rover remains available for driving
 // and can take over if the first is unavailable.
 if(w.rovers.length>1){
  const i=w.rovers.findIndex((r,n)=>fit(w,n)&&vehicle(r).width&&!r.quarry)
  if(i>=0)ctx.held=new Set(w.rovers.map((r,n)=>n).filter(n=>n!==i))
 }
 const order=next(w,a,ctx)
 if(!order)return
 if(order.need){
  a.issue=order.say
  a.reason=order.fix?.[0]==='easy:start:power'?'power':'blocked'
  if(a.reason==='blocked')a.at=tick+30*600
  return
 }
 if(order.do){
  const [cmd,args]=order.do
  if(cmd==='request')a.reason=args[3]==='film'?'film':args[3]?'workshop':'frame'
  if(cmd==='target'||cmd==='field'||cmd==='retry')a.reason='soil'
  if(cmd==='configure'&&args[0]==='sieve')a.reason='sieve'
  const error=command(world,...order.do)
  if(error){
   refused(a,order,error)
   a.reason='blocked'
   a.at=tick+30*60
  }else{
   sent(a,order)
   if(world.downlink)a.after=world.t+1
  }
 }
}
