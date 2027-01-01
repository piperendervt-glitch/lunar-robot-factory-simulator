// Shared pieces of the automatic tasks ("Leave it to us" / おまかせ).
// A task only reads the received report `w` and answers with one of five
// things. It never changes the world and never sees anything the player
// could not see. The orders it asks for are the ones behind the buttons.
import {vehicle,capacity} from './rover.mjs'
import {available} from './reliability.mjs'
import {PLANT,rule,scheduled} from './power.mjs'
import {dock,docked} from './realism.mjs'
import {busy} from './field-orders.mjs'

// `say` is [English, Japanese], `hold` a list of rovers the task is waiting
// for, and `fix` [control, English, Japanese] a button that removes the cause.
export const send=(cmd,args,i,say,more={})=>({do:[cmd,args,i??null],say,...more})
export const wait=(en,ja,more={})=>({wait:true,say:[en,ja],...more})
export const done=(en,ja)=>({done:true,say:[en,ja]})
export const need=(en,ja,fix,more={})=>({need:true,say:[en,ja],fix,...more})

export const two=i=>String(i+1).padStart(2,'0')
export const roverName=i=>['Rover '+two(i),'ローバー '+two(i)]
export const kg=x=>Math.round(x).toLocaleString('en-US')+' kg'
// A length of time in words, for both languages.
export const span=s=>s<5400?[Math.max(1,Math.ceil(s/60))+' min',Math.max(1,Math.ceil(s/60))+' 分']:
 s<172800?[(s/3600).toFixed(1)+' h',(s/3600).toFixed(1)+' 時間']:[(s/86400).toFixed(1)+' days',(s/86400).toFixed(1)+' 日']
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

// A rover the player is driving, or that another task waits for, is left alone.
export const mine=(w,i,ctx)=>ctx.helm!==i&&!ctx.held?.has(i)
// Fit for work, whether or not it is working at the moment.
export function fit(w,i){
 const r=w.rovers[i]
 return !!r&&!r.stale&&!r.coldBoard&&!(r.damage>=1)&&available(w,'rover'+i)&&!r.remote&&
  !(!i&&w.aiAuto)&&w.teaching?.run?.i!==i&&w.teaching?.recording?.i!==i
}
export const resting=(w,i)=>fit(w,i)&&!busy(w.rovers[i])&&!w.rovers[i].fieldTask&&!w.rovers[i].queue?.length&&
 !w.rovers[i].freight&&!w.rovers[i].tipping&&!w.rovers[i].quarry&&!w.rovers[i].stalled&&!w.rovers[i].recharging
export const low=r=>!docked(r)&&r.kwh<=.25*capacity(r)
export const cargoAshore=w=>w.landers.some(l=>Object.values(l.items||{}).some(n=>n>0))

// Open ground beside the way to the hopper.
const aside=[{x:4,y:-8.5},{x:3,y:-6},{x:1,y:-9}]
const HOPPER=-1
// Who bars the way of loaded rover i at the hopper: one that rests there, or
// one that wants to unload as well and got just as far.
function barring(w,i){
 const r=w.rovers[i]
 if(r.stalled?.id!==HOPPER)return -1
 return w.rovers.findIndex((o,j)=>j!==i&&scheduled(w,'rover'+j)&&(!o.load&&docked(o)&&resting(w,j)||
  o.stalled?.id===HOPPER&&fit(w,j)&&near(o,dock)<3&&(near(o,dock)>near(r,dock)||near(r,dock)>=3)))
}
// Start a stalled rover again. After a few tries on the same spot it needs help.
export function unstick(w,i,memo){
 const r=w.rovers[i],name=roverName(i),tries=memo.tries??={}
 let t=tries[i]
 if(!t||near(t,r)>1.5)t=tries[i]={n:0,x:r.x,y:r.y}
 if(t.n>=5)return null
 t.n++
 const j=t.n<4?barring(w,i):-1
 const at=j>=0&&aside.find(p=>w.rovers.every(o=>near(p,o)>2)&&!w.landers.some(l=>near(p,l)<4))
 if(at){
  t.cleared=true
  return send('field',[j,{kind:'move',...at}],j,[roverName(j)[0]+' makes room at the hopper.',roverName(j)[1]+'をどかして、ホッパーの前を空けます。'])
 }
 // Now that the way is free, plan it afresh. A second try along the old way
 // would creep, and a loaded rover needs its speed on the slope.
 if(t.cleared){t.cleared=false;return send('stop',[i],i,[name[0]+' takes a new way.',name[1]+'が道を選び直します。'])}
 return send('retry',[],i,[name[0]+' is stuck. Trying again.',name[1]+'が止まったので、もう一度動かします。'])
}
// What one rover should do next to bring soil in. Null while it is busy.
function digger(w,i,memo){
 const r=w.rovers[i],m=vehicle(r),name=roverName(i)
 if(r.stalled)return unstick(w,i,memo)
 if(!resting(w,i))return null
 if(low(r))return send('field',[i,{kind:'charge'}],i,[name[0]+' goes back to charge.',name[1]+'を充電に戻します。'])
 if(docked(r)&&r.kwh<.6*capacity(r)&&!r.load)return null
 // Two loaded rovers nose to nose at the hopper cannot get past each other.
 // The second one waits until the first has tipped its load.
 if(r.load>=.45*m.cap||r.load>1&&memo.empty)
  return w.rovers.some((o,j)=>j!==i&&fit(w,j)&&o.load&&near(o,dock)<6&&(o.goal||o.stalled)?.id===HOPPER)?null:send('target',[i,'dock'],i,[name[0]+' takes '+kg(r.load)+' to the hopper.',name[1]+'が砂 '+kg(r.load)+' をホッパーへ運びます。'])
 return send('target',[i,'rock'],i,[name[0]+' goes to dig.',name[1]+'が砂を掘りに行きます。'])
}
// Hours until the battery is empty. The sieve never takes the last of it,
// because the radio and the heaters need it too.
export const lasts=(w,bus)=>bus.cap&&bus.draw>bus.gen?w.store/(bus.draw-bus.gen):Infinity
export const lowPower=['easy:start:power','Get more power','電力を増やす']
// More soil than the sieve can sort in some hours only wears the rovers.
const pile=600
// Orders for all free rovers with a bucket. `enough` stops the digging, not
// the trips that are already loaded.
export function gather(w,memo,ctx,enough=false){
 enough||=w.raw>pile
 if(!w.equipment.sieve)return need('There is no sieve to sort the soil.','砂を分けるふるいがありません。',['easy:start:bring/basics','Order from Earth','地球から取り寄せる'])
 const sieve=rule(w,'sieve'),off=sieve.when==='off',bus=ctx.bus
 const rich=bus.grid>=.995&&(!bus.cap||w.store>.4*bus.cap||bus.gen>=bus.draw+(off?PLANT.sieve:0))
 if(!off&&w.raw>0&&(bus.grid<.995||lasts(w,bus)<3))
  return send('configure',['sieve',sieve.rank,'off'],null,['Power is low. Resting the sieve.','電力が足りないので、ふるいを休ませます。'])
 if(w.raw>0&&off&&rich)
  return send('configure',['sieve',sieve.rank,'all'],null,['Switching the sieve on.','ふるいの電源を入れます。'])
 const own=w.rovers.map((r,i)=>i).filter(i=>fit(w,i)&&vehicle(w.rovers[i]).width&&!w.rovers[i].quarry)
 const on=own.filter(i=>scheduled(w,'rover'+i))
 if(!enough&&!on.length&&own.length)
  return send('configure',['rover'+own[0],1,'all'],own[0],['Switching on rover '+two(own[0])+'.','ローバー '+two(own[0])+' の電源を入れます。'])
 const away=w.rovers.some((r,i)=>r.remote||ctx.held?.has(i)&&available(w,'rover'+i))
 if(!enough&&(!own.length||own.every(i=>ctx.held?.has(i)))&&away)return wait('Waiting for a free rover.','ローバーの手が空くのを待っています。')
 if(!enough&&!own.length)return need('No rover can dig now.','いま掘れるローバーがありません。',w.rovers.length?
  ['easy:start:mend','Repair the rovers','ローバーを直す']:['easy:start:bring/rover','Order from Earth','地球から取り寄せる'])
 // A landed cargo is fetched by a rover that has nothing else to do.
 const spare=w.freightRoute?.mode==='repeat'&&cargoAshore(w)?on.filter(i=>mine(w,i,ctx)).at(-1):null
 for(const i of on){
  if(!mine(w,i,ctx)||i===spare&&!w.rovers[i].load)continue
  if(enough&&!w.rovers[i].load)continue
  const order=digger(w,i,enough?{...memo,empty:true}:memo)
  if(order)return order
 }
 if(ctx.helm!=null&&on.length===1&&on[0]===ctx.helm)return wait('Waiting while you drive the rover.','あなたが運転している間は待ちます。')
 const list=on.map(i=>w.rovers[i])
 if(list.length&&list.every(r=>r.stalled))return need('The rover cannot move on.','ローバーが動けません。',['easy:start:mend','Help the rover','ローバーを助ける'])
 if(list.some(r=>r.unloading||r.tipping||r.aligning))return wait('Unloading at the hopper.','ホッパーに砂を降ろしています。')
 if(list.some(r=>r.dig||r.operation==='cut'))return wait('Digging.','砂を掘っています。')
 if(list.some(r=>r.goal?.id>0))return wait('Driving to the digging place.','掘る場所へ向かっています。')
 if(list.some(r=>r.goal&&r.load))return wait('Taking soil to the hopper.','砂をホッパーへ運んでいます。')
 if(w.raw>0&&off)return need('Power is too low for the sieve. It starts again by itself.','電力が足りず、ふるいを休ませています。戻れば自動で動かします。',lowPower)
 if(w.raw>0)return wait('The sieve is sorting '+kg(w.raw)+' of soil.','ふるいで砂 '+kg(w.raw)+' を分けています。')
 if(list.some(r=>docked(r)))return wait('Charging a rover.','ローバーを充電しています。')
 return wait('Waiting for a free rover.','ローバーの手が空くのを待っています。')
}
// The rover that carries things for site work has to stand empty and still.
export function leadReady(w,memo,ctx,lead){
 const hold=[lead],r=w.rovers[lead]
 if(!r)return need('There is no rover for site work.','工事に使えるローバーがありません。',['easy:start:bring/rover','Order from Earth','地球から取り寄せる'])
 if(!fit(w,lead))return need(roverName(lead)[0]+' cannot work.',roverName(lead)[1]+'が動けません。',['easy:start:mend','Repair it','直す'],{hold})
 if(!scheduled(w,'rover'+lead))return send('configure',['rover'+lead,1,'all'],lead,['Switching on rover '+two(lead)+'.','ローバー '+two(lead)+' の電源を入れます。'],{hold})
 if(!mine(w,lead,ctx))return wait('Waiting for '+roverName(lead)[0]+'.',roverName(lead)[1]+'の手が空くのを待っています。',{hold})
 if(r.stalled)return unstick(w,lead,memo)||need(roverName(lead)[0]+' cannot move on.',roverName(lead)[1]+'が動けません。',['easy:start:mend','Help the rover','助ける'],{hold})
 if(!resting(w,lead))return wait('Waiting for '+roverName(lead)[0]+' to finish.',roverName(lead)[1]+'の今の作業が終わるのを待っています。',{hold})
 if(r.load)return send('target',[lead,'dock'],lead,[roverName(lead)[0]+' empties its tray first.','先に'+roverName(lead)[1]+'の荷台を空にします。'],{hold})
 return null
}
// What a task remembers about the orders it sent.
export function refused(memo,order,err){
 (memo.refused??={})[order.do[0]]=err
 if(order.mark)delete memo[order.mark]
}
export function sent(memo,order){
 if(memo.refused)delete memo.refused[order.do[0]]
 if(order.mark)memo[order.mark]=true
 if(order.count)memo[order.count]=(memo[order.count]||0)+1
}
// Collect until this much sinter feed is in stock.
export function feed(w,memo,ctx,want){
 if(w.feed>=want)return null
 const coming=w.feed+w.raw*PLANT.yield>=want
 ctx.onFeed?.(coming)
 return gather(w,memo,ctx,coming)
}
