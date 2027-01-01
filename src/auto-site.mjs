import {checkBay} from './auto-bay.mjs'
import {foundry} from './auto-foundry.mjs'
import {nextRig,stepParts,rigNames} from './erection.mjs'
import {townQuote} from './town.mjs'
import {base} from './easy-base.mjs'
import {feed,leadReady,need,unstick} from './easy-kit.mjs'
import {leadIndex,leadOnAuto} from './site-lead.mjs'
import {vehicle} from './rover.mjs'
import {PLANT} from './power.mjs'
import {location} from './apron.mjs'
import {road} from './auto-road.mjs'
import {colony} from './auto-colony.mjs'

// Keep the landing pad and hopper clear. Each row faces the factory,
// leaving a through lane between successive rows for the delivery rover.
function site(w,kind){
 const landing=location(w)
 for(let y=-11;y>=-89;y-=6){
  // With wheel slip enabled the west hollow can trap a loaded rover
  // returning from the south. Keep the longer runs by the east road.
  const row=!w.realism.drive?[10,14,-8,-12,-4]:y===-11?[10,14,-8,-12,-4]:
   y===-17?[10,14,-8,-4]:[10,14,6,2,18]
  for(const x of row){
   if(Math.hypot(x-landing.x,y-landing.y)<6||w.aprons?.some(p=>Math.hypot(x-p.x,y-p.y)<6))continue
   if(w.buildings.some(b=>b.x===x&&b.y===y))continue
   for(const rot of [2,0,1,3]){
    const p={kind,x,y,rot},q=townQuote(w,p)
    if(['site','taken','space','grade','route','slope','steep'].includes(q.err)||q.stress>=1)continue
    if(q.rampGrade<=.2)return {p,q}
   }
  }
 }
}

// A delivery estimate is valid only for gathering. Get a new terrain
// and route quote after the last load, before ordering any construction.
function collect(w,a,ctx){
 const more=Math.max(0,a.bill.tailings-w.tailings)*PLANT.yield/(1-PLANT.yield)
 return feed(w,a,ctx,Math.max(a.bill.feed+w.packedFeed,w.feed+more))
}

// Plan backwards from the next physical operation. Every item must still
// be present when the order reaches the crew, even on a delayed link.
function equip(w,a,ctx,step,i){
 const s=w.workshop,parts=stepParts(step)
 const metal=foundry(w,a,ctx,parts.beam||0,parts.jackKit||0)
 if(metal)return metal
 const gather=feed(w,a,ctx,(parts.feed||0)+w.packedFeed)
 if(gather)return gather
 const busy=leadReady(w,a,ctx,i)
 if(busy)return busy
 a.reason='rig'
 const choices=s?[[s.x,s.y]]:[[8,-5],[8,-6],[16,-9],[18,-9],[12,-6],[-13,-5],[-15,-7]]
 for(const [x,y] of choices){
  const p={kind:'rig',x,y,step,course:s?.mast||0},q=townQuote(w,p)
  if(!q.err)return {do:['town',[p]]}
  if(q.err==='rover'||q.err==='busy')return {wait:true}
  if(s)return need('Check the workbench and access ('+q.err+').',rigNames[step][1]+'の資材・搬入路を確認してください（'+q.err+'）。')
 }
 return need('Place the bench on a clear site.','建築の「建設機械」で平らな空き地に作業台を設置してください。')
}

export function expand(w,a,ctx,plan){
 a.expanding=true
 const kind=plan.building,i=leadIndex(w)
 // The player may choose a carrier without a scoop. It is reserved
 // from mining, but it must still be eligible for site deliveries.
 ctx.held?.delete(i)
 // Installation counts update before the last carrier is back. Wait for
 // that return trip once, then leave all colony jobs to their own planner.
 const step=nextRig(w.workshop)
 const prepare=step&&(plan.next||!a.colony?.finished)&&(step!=='mill'||plan.hangars+plan.stores>0)
 if(!prepare&&!plan.next&&(a.colony||!w.lineWork&&!w.port.work))return colony(w,a,ctx)
 if(w.lineWork||w.port.work){
  a.reason=w.port.work?'pad':w.lines?.some(l=>l.kind==='road'&&l.id===w.lineWork.id)?'road':
   w.lineWork.plan?.kind==='rig'?'rig':w.lineWork.plan?.kind==='store'?'store':w.lineWork.plan?.kind==='hangar'?'hangar':'wait'
  if(w.rovers[i]?.stalled)return unstick(w,i,a)||need('The delivery rover is stuck. Check its route.','建設資材の輸送経路を確認してください。')
  return
 }
 if(!vehicle(w.rovers[i]).arm)return need('Choose a construction rover with an arm.',
  'アーム付きのローバーを建設用に指定してください。')
 if(leadOnAuto(w))return need('Stop automatic digging on rover 01 or select a different construction rover.',
  'ローバー01の自動採掘を止めるか、別のローバーを建設用に指定してください。')
 if(prepare&&step==='mill'){
  const check=checkBay(w,a,ctx,i)
  if(check)return check
 }
 if(prepare)return equip(w,a,ctx,step,i)
 if(plan.next==='road'){
  a.reason='road'
  const order=road(w,a,ctx,plan)
  if(order)return order
  if(!kind)return need('No clear route for another road. Check the lanes between buildings.',
   '道路を延ばせる経路がありません。建物の間の通路を確認してください。')
 }
 a.reason=kind
 if(kind==='pad')return base.pad.next(w,a,ctx)
 if(a.bill?.kind===kind){
  const order=collect(w,a,ctx)
  if(order)return order
 }
 delete a.bill
 const busy=leadReady(w,a,ctx,i)
 if(busy)return busy
 const option=site(w,kind)
 if(!option)return need('No accessible building site was found. Check the approach lanes.','建設車両が入れる空き地がありません。搬入経路を確認してください。')
 const {p,q}=option
 if(q.err==='stock'){
  a.bill={kind,x:p.x,y:p.y,feed:q.parts.feed,tailings:q.parts.tailings||0}
  return collect(w,a,ctx)
 }
 if(q.err==='busy'||q.err==='rover')return
 if(q.err==='builder')return need('A free builder and a rover that can carry it are required.',
  '空いている建設ロボットと、それを運べる積載量のローバーが必要です。')
 if(q.err==='furnace')return need('The furnace is required to sinter building parts.',
  '建材を焼結するには炉が必要です。')
 if(q.err)return need('Check the construction site and equipment ('+q.err+').',
  '建設用地と設備を確認してください（'+q.err+'）。')
 return {do:['town',[p]]}
}
