// The operator requests one ordinary order at a time. Reuse the same
// prospecting, charging, sorting and construction tasks as the task desk.
import {canAutoBase} from './auto-access.mjs'
import {autoPlan} from './auto-plan.mjs'
import {expand} from './auto-site.mjs'
import {earthDisplay} from './earth.mjs'
import {frame,mount,working,reactor} from './easy-build.mjs'
import {feed,fit,need,refused,sent} from './easy-kit.mjs'
import {rates,kits} from './power.mjs'
import {role} from './machines.mjs'
import {roverModel,vehicle} from './rover.mjs'
import {leadIndex} from './site-lead.mjs'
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

const merit=(load,tilt,dest)=>20*load+50*tilt+.03*Math.hypot(dest.x+2,dest.y-2)
// The final load is at least the approach load, and tilt is nonnegative.
// An equal score keeps the earlier candidate in the same search order.
const discard=(approach,dest,best=Infinity)=>!approach.ok||merit(approach.stress,0,dest)>=best
const maxLoad=.78
function frameScore(q){
 this.lightest=Math.min(this.lightest,q.load)
 // Allow half the 1 cm adjustment for seating a foot. Leave a safety
 // margin at the joints for the next loaded carriage crossing the base.
 if(q.load>maxLoad||q.warnings.some(k=>k!=='loose'&&!(k==='soil'&&q.foundation?.low>=-.005)))return Infinity
 return merit(q.load,q.tilt,q.dest)
}

// Only describe options actually evaluated on Earth. A rejected approach
// or an inaccessible rail has no full load estimate.
function noSite(){
 const [en,ja]=this.machine||['another frame','追加の土台']
 const space=this.tight?' Some sites lack clearance.':''
 const gap=this.tight?'既設の土台に設置空間が足りない箇所があります。':''
 if(Number.isFinite(this.lightest)&&this.lightest>maxLoad){
  const pct=(this.lightest*100).toFixed(1),limit=100*maxLoad
  return [`Cannot install ${en}.${space} The lowest estimated load for a frame extension is ${pct}% of capacity, above the automatic limit of ${limit}%.`,
   `${ja}を設置できません。${gap}土台の延長候補で最も低い推定負荷も約${pct}%で、自動建設の上限${limit}%を超えます。`]
 }
 return [`Cannot install ${en}.${space} No safe frame extension was found.`,
  `${ja}を設置できません。${gap}安全に延長できる場所が見つかりません。`]
}

export function restoreAutoBase(w){
 if(!canAutoBase(w))delete w.autoBase
}

export function setAutoBase(w,on,autoOrders){
 if(typeof on!=='boolean')return 'invalid'
 if(on&&!canAutoBase(w))return 'lock'
 if(on&&w.tip)return 'down'
 if(!on){
  if(w.autoBase)w.autoBase.enabled=false
  return ''
 }
 if(autoOrders!=null&&typeof autoOrders!=='boolean')return 'invalid'
 if(w.autoBase?.enabled){
  if(autoOrders!=null)w.autoBase.autoOrders=autoOrders
  return ''
 }
 w.span=null
 const prior=w.autoBase
 w.autoBase={enabled:true,autoOrders:autoOrders??prior?.autoOrders??false,reason:'wait',built:prior?.built||0,expanding:!!prior?.expanding,
  frames:earthDisplay(w).cells.length,at:0}
 if(prior?.colony)w.autoBase.colony=prior.colony
 if(prior?.extraBays)w.autoBase.extraBays=prior.extraBays
 if(prior?.bayCheck)w.autoBase.bayCheck=prior.bayCheck
 if(prior?.solar)w.autoBase.solar=prior.solar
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
 const plan=autoPlan(w)
 if(w.realism.remote&&w.equipment.reactor&&!w.fission?.running){
  a.reason='reactor'
  return reactor.next(w,a,ctx)
 }
 const missing=kits.find(k=>!w.cells.some(c=>!c.factory&&role(c.k)===k))
 if(!w.progress&&!w.equipment.parts&&(missing||w.assembly||plan.rovers<2))
  return need('Order the workshop parts package from Earth.',
   '工場設備の部品セットがありません。地球から補給してください。')
 if(w.progress||w.assembly&&!missing){
  a.reason='rover'
  // A manual reservation can precede the first kilogram of feed.
  // Once assembly starts the plant has already debited both stores.
  if(w.progress)return
  const design=roverModel(w.roverSpec)
  if(w.spares<design.parts)return need('Order more workshop spares or cancel the rover order.',
   '交換部品が不足しています。地球から補給するか、増車予約を取り消してください。')
  return feed(w,a,ctx,design.kit)
 }
 if(plan.film<plan.filmTarget){
  ctx.machine=['the solar film','太陽電池膜']
  if(!w.cargo.film)return need('Order replacement solar film from Earth.',
   '太陽電池膜が不足しています。地球から補給してください。')
  if(w.cells.length<=plan.film+1){
   a.reason='frame'
   return frame(w,a,ctx)
  }
  a.reason='film'
  return mount(w,a,ctx,'film')
 }
 if(missing){
  if(w.spares<spareMass(missing))return need('Order more workshop spares to install the next machine.',
   '次の工場設備に必要な交換部品が不足しています。地球から補給してください。')
  a.reason='workshop'
  ctx.keepRail=c=>keepRail(w,c)
  return mount(w,a,ctx,missing)
 }
 const design=roverModel(w.roverSpec)
 if(plan.rovers<2){
  if(w.spares<design.parts)return need('Order more workshop spares to assemble the second rover.',
   '2台目のローバーを組み立てる交換部品が不足しています。地球から補給してください。')
  a.reason='rover'
  return feed(w,a,ctx,design.kit)||{do:['assemble',[true]]}
 }
 if(plan.ready||a.expanding)return expand(w,a,ctx,plan)
 const reserve=feed(w,a,ctx,plan.target+(w.packedFeed||0))
 a.reason='reserve'
 return reserve
}

// Called only at solver boundaries. While tools move, inspect no more
// than once per simulated second. Idle spans already wake at completion.
export function runAutoBase(world,tick,keys,command){
 const a=world.autoBase
 if(!canAutoBase(world)||world.tip){a.enabled=false;return}
 if(tick<a.at)return
 delete a.issue
 a.at=tick+30
 if(world.radio?.queue.length||world.uplink?.length){
  a.reason='radio'
  return
 }
 if(keys[0]||keys[1]||world.teleop?.active){
  a.reason='wait'
  return
 }
 const w=earthDisplay(world)
 if(w.t<a.after||w.radio&&!w.radio.mbps){a.reason='radio';return}
 a.built+=Math.max(0,w.cells.length-a.frames)
 a.frames=w.cells.length
 let bus
 const ctx={height,maxHeight:1.5,frameScore,noSite,lightest:Infinity,discard,get bus(){return bus??=rates(w)},
  onFeed:coming=>{a.reason=coming?'sieve':'soil'}}
 // One hopper, one hauler. Another rover remains available for driving
 // and can take over if the first is unavailable.
 if(w.rovers.length>1){
  const lead=leadIndex(w),canDig=(r,n)=>fit(w,n)&&vehicle(r).width&&!r.quarry
  const i=canDig(w.rovers[lead],lead)?lead:w.rovers.findIndex(canDig)
  if(i>=0)ctx.held=new Set(w.rovers.map((r,n)=>n).filter(n=>n!==i))
 }
 let order=next(w,a,ctx)
 // The default lander needs five consecutive extensions to seat its
 // first machine without stranding the builder. Bound repeated failures
 // per installation, not the number of spare frames already on the map.
 if(order?.do?.[0]==='request'&&!order.do[1][3]&&a.extensions>=8)
  order=need('Repeated rail extensions found no safe site. Check the rails and free frames, then resume.',
   '延長を繰り返しても安全な設置場所がありません。レールの経路と空き土台を確認後、再開してください。')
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
  if(a.reason!=='reserve'&&a.reason!=='bayCheck'){
   if(cmd==='target'||cmd==='field'||cmd==='retry')a.reason='soil'
   if(cmd==='configure'&&args[0]==='sieve')a.reason='sieve'
  }
  const error=command(world,...order.do)
  if(error){
   refused(a,order,error)
   a.issue=['Order failed: '+cmd+' ('+error+').','指示を実行できません（'+cmd+'・'+error+'）。']
   a.reason='blocked'
   a.at=tick+30*60
  }else{
   if(cmd==='request')a.extensions=args[3]?0:(a.extensions||0)+1
   sent(a,order)
   if(world.downlink)a.after=world.t+1
  }
 }
}
