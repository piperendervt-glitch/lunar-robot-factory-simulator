// One roll and one rover per expansion. Require approval or a standing
// order from the player. Count installed equipment after reloading too.
import {nextLanding} from './auto-landing.mjs'
import {base} from './easy-base.mjs'
import {mount} from './easy-build.mjs'
import {cargoAshore,need,resting} from './easy-kit.mjs'
import {roverModel} from './rover.mjs'
import {BAY,plan} from './sim.mjs'
import {flights,shippingQuote} from './supply.mjs'

const films=w=>w.cells.filter(c=>c.k==='film').length
const goal=w=>({film:films(w)+1,rovers:w.rovers.length+1})
function missing(w,m){
 const items={}
 if(films(w)<m.film&&!w.cargo.film)items.film=1
 if(w.rovers.length<m.rovers&&w.spares<roverModel(w.roverSpec).parts)items.spares=1
 return items
}
const busy=w=>w.jobs.length||w.assembly||w.progress||w.lineWork||w.port.work||w.maintenance?.active
const cargo=w=>w.order||cargoAshore(w)||w.rovers.some(r=>r.freight||r.loading||r.installing||r.goal?.id===-4)

export function solarQuote(w){
 const m=w.autoBase?.solar||goal(w),tier='small',items=missing(w,m)
 const q=shippingQuote(w,tier,items)
 // The operator may build on the suggested site between seeing the
 // price and ordering. A different landing point needs fresh approval.
 const occupied=busy(w)||cargo(w)
 const site=!occupied&&q.mass?nextLanding(w):null
 const err=occupied?'busy':!q.mass?'have':!site?'site':q.err
 return {...q,tier,items,err,site,cost:q.total,seconds:flights[tier].flight,
  args:err?null:[tier,items,null,site]}
}

// Park a newly assembled rover before offering the next flight. Prefer
// the far end of the eastern lane so the hoist stays accessible.
function clearBay(w,m){
 const i=m.rovers-1,r=w.rovers[i]
 if(!r)return
 if(r.hold||r.goal)return {wait:true}
 if(Math.hypot(r.x-BAY.x,r.y-BAY.y)>1.5)return
 if(resting(w,i)&&!r.load)for(const y of [-3.5,-5,-7])for(const x of y===-3.5?[9,7,5,3,1,13,15]:[9,7,5,3,1]){
  if(w.workshop&&Math.hypot(x-w.workshop.x,y-w.workshop.y)<2.5||w.rovers.some(o=>Math.hypot(x-o.x,y-o.y)<1.8)||!plan(w,r,{x,y}))continue
  return {do:['field',[i,{kind:'move',x,y}],i]}
 }
 return need('Clear the rover assembly exit.','ローバーの組立口を空けてください。')
}

export function solar(w,a,ctx,unload){
 let m=a.solar??=goal(w)
 a.reason='solarBuild'
 if(busy(w))return {wait:true}
 if(films(w)>=m.film&&w.rovers.length>=m.rovers){
  const order=clearBay(w,m)
  if(order)return order
  m=a.solar=goal(w)
  // Add a serviced bay for the larger fleet before ordering another
  // flight. Store every third expansion under a covered roof.
  if(w.workshop?.mill){
   a.extraBays=(a.extraBays||0)+1
   return {wait:true}
  }
 }
 const items=missing(w,m)
 if(cargo(w)){
  const needed=stock=>items.film&&stock?.film||items.spares&&stock?.spares
  if(needed(w.order?.items)||w.landers.some(l=>needed(l.items))||w.rovers.some(r=>needed(r.freight)))
   return unload(w,a,ctx)
  a.issue=['Waiting for the other delivery.','別の補給便の荷下ろしを待っています。']
  return {wait:true}
 }
 if(items.film||items.spares){
  a.reason='solarSupply'
  if(a.autoOrders){
   const q=solarQuote(w)
   if(q.args)return {do:['order',q.args]}
   if(q.err==='fund')return need('Insufficient expansion funds.','次の増設便にあと '+Math.ceil(q.cost-w.credits)+' Cr 必要です。')
  }
  m.site??=nextLanding(w)
  if(!m.site)return need('Choose a clear landing site with a route to the hopper.',
   'ホッパーまで往復できる空き着陸地点を選んでください。')
  const key=Number(!!items.film)+2*Number(!!items.spares)
  if(m.quote!==key){
   m.quote=key
   m.cost=shippingQuote(w,'small',items).total
  }
  if(w.credits<m.cost)a.issue=['More credits are needed for the next flight.','次の補給便の資金が不足しています。']
  return {wait:true}
 }
 if(films(w)<m.film)return mount(w,a,ctx,'film')
 return base.rover.next(w,m,ctx)
}
