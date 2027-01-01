// Operate on the latest received station report. As with manual orders,
// each flight, crate, cut and melt is submitted through the command desk.
import {location} from './apron.mjs'
import {unload} from './auto-colony.mjs'
import {nextLanding} from './auto-landing.mjs'
import {shelter} from './building-space.mjs'
import {base} from './easy-base.mjs'
import {leadReady,need} from './easy-kit.mjs'
import {planStep} from './easy-make.mjs'
import {homeKit} from './easy-people.mjs'
import {leadIndex} from './site-lead.mjs'
import {flights,incomingFittings,shippingQuote} from './supply.mjs'
import {townQuote} from './town.mjs'

const machines=['mre','extruder','lathe']
function needsSpare(w,items){
 if(w.realism.preset==='intro'||w.accounts.paid.stockpile||w.equipment.processor||
    w.chipStore.vault.some(t=>t.key==='processor')||!machines.every(id=>items[id]))return false
 const bill=shippingQuote(w,'medium',items).total
 const pad=w.accounts.paid.pad?0:w.economy.contracts.pad
 const earnings=['foundry','iron','oxygen','hangar','road','lunarTie']
  .reduce((sum,id)=>sum+(w.accounts.paid[id]?0:w.economy.contracts[id]),0)
 const available=w.credits+pad-bill
 return available>=w.economy.prices.processor&&available+earnings<shippingQuote(w,'large',homeKit(w)).total
}
function missing(w){
 const items={}
 for(const id of machines)if(!w.equipment[id])items[id]=1
 if(!w.equipment.jackKit&&!w.workshop?.hoist)items.jackKit=1
 // Standard and Realistic lack the Intro grant. Include one spare for
 // the shielded-storage contract on the main machine shipment only.
 if(w.metal.anode<.02&&!w.equipment.anode&&w.metal.job?.id!=='anode')items.anode=1
 if(needsSpare(w,items))items.processor=1
 return items
}
const inbound=(w,items)=>Object.keys(items).some(id=>w.order?.items?.[id]||incomingFittings(w,id))

function quote(w,items){
 const small=shippingQuote(w,'small',items)
 const tier=['mass','volume'].includes(small.err)?'medium':'small'
 const q=tier==='small'?small:shippingQuote(w,tier,items)
 return {...q,tier,items,cost:q.total,seconds:flights[tier].flight}
}
export function foundryQuote(w){
 const items=missing(w)
 const q=quote(w,items),tier=q.tier
 const busy=w.order||inbound(w,items)
 // Keep the main freight apron usable by the heavier habitat flight.
 const site=!busy&&!q.err?nextLanding(w,tier,location(w)):null
 const err=busy?'busy':!q.mass?'have':q.err||(!site?'site':'')
 return {...q,site,err,args:err?null:[tier,items,null,site]}
}

function acquire(w,a,ctx,items){
 if(inbound(w,items))return unload(w,a,ctx)||{wait:true}
 if(w.order){a.reason='flight';return {wait:true}}
 a.reason='foundrySupply'
 const automatic=w.autoBase?.autoOrders
 const q=automatic?foundryQuote(w):quote(w,items)
 // Complete the paving contract before asking for a flight the
 // player cannot afford. Only the actual order needs consent.
 if(q.err==='fund'&&!w.accounts.paid.pad&&!w.port.paved){
  a.reason='pad'
  return base.pad.next(w,a,ctx)
 }
 if(!automatic){
  a.issue=['Review the missing workshop equipment before ordering.',
   '金属加工と昇降装置に不足する機材を確認し、補給便を発注してください。']
  return {wait:true}
 }
 if(q.err==='fund'){
  return need('The equipment flight requires '+Math.ceil(q.cost)+' Cr. Complete a contract.',
   '工場機材の補給には '+Math.ceil(q.cost)+' Cr 必要です。契約の達成で資金を確保してください。')
 }
 if(q.err)return need('Check the freight site and available mounts ('+q.err+').',
  '補給船の着陸地点と機材の取付場所を確認してください（'+q.err+'）。')
 return {do:['order',q.args]}
}

function produce(w,a,ctx,id){
 a.reason='metal'
 if(w.metal.job){
  if(w.metal.paused)return need('Resume the paused metal workshop.',
   '一時停止中の金属加工を再開してください。')
  return {wait:true}
 }
 // Replan after every ordinary metal operation. In particular, finish
 // dumping slag or swapping a spent anode before trying another charge.
 const action=planStep(w,id,a,ctx)
 if(action.do)return {do:action.do}
 return action
}

// The caller passes the number of usable beams needed on the rack now.
// Do not keep a parallel production tally: a player can spend a beam or
// finish the next order manually while automation is stopped.
export function foundry(w,a,ctx,beamCount,kitCount=0){
 const short=w.metal.stock.beam<beamCount
 if(!short&&(w.equipment.jackKit||0)>=kitCount)return
 if(w.lineWork||w.port.work)return {wait:true}
 if(w.metal.job)return produce(w,a,ctx,'beam')
 const items=missing(w)
 if(Object.keys(items).length)return acquire(w,a,ctx,items)
 if(!short)return need('Check the lift kit in store.','昇降装置の精密部品の在庫を確認してください。')
 return produce(w,a,ctx,'beam')
}

// Call only to close a funding gap. No financial transaction occurs here:
// the normal contract ledger pays once, after verified work on the Moon.
export function additionalContract(w,a,ctx){
 if(w.lineWork||w.port.work)return {wait:true}
 const paid=w.accounts.paid
 if(!paid.stockpile&&w.equipment.processor&&w.chipStore.dock.some(t=>t.key==='processor')){
  for(const door of w.buildings){
   if(door.kind!=='door'||door.broken||door.level||!shelter(w,door)?.store)continue
   const p={kind:'stow',x:door.x,y:door.y,processor:1,precision:0}
   const q=townQuote(w,p)
   if(q.err&&q.err!=='rover')continue
   a.reason='store'
   return leadReady(w,a,ctx,leadIndex(w))||{do:['town',[p]]}
  }
 }
 if(!paid.lunarTie&&!w.metal.tiesMade&&machines.every(id=>w.equipment[id]))
  return produce(w,a,ctx,'tie')
}
