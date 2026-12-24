// Whole expeditions to Ryugu: launch from Earth, sampling, the flight back
// and the pickup on the Moon. Dates come from the same candidates as the
// expedition desk. Work on Ryugu is sent only after the desk's own forecast
// has run through without a fault.
import {DAY,windows} from './ryugu-orbit.mjs'
import {defaultSite,delivery,launchQuote,returnClear} from './ryugu.mjs'
import {payloadCapacity} from './ryugu-flight.mjs'
import {craftDraft} from './ryugu-craft.mjs'
import {craftEstimate} from './ryugu-estimate.mjs'
import {launcherOptions,newDraft} from './ryugu-ui.mjs'
import {available,forecast} from './ryugu-surface.mjs'
import {WORLD,distance,nearby} from './ryugu-world.mjs'
import {findPod,pickupIssue,podJob} from './ryugu-pickup.mjs'
import {scheduled} from './power.mjs'
import {done,mine,need,roverName,send,span,unstick,wait} from './easy-kit.mjs'

const over=m=>!m||m.phase==='lost'||m.phase==='home'
const calendar=(from,back)=>windows(from,back,!back)
// A few weeks on the ground are enough for the work and the radio delay.
const stay=25*DAY
let cache={}
const cached=(key,make)=>{
 if(cache.key!==key[0])cache={key:key[0],map:new Map()}
 const id=key.slice(1).join('/')
 if(!cache.map.has(id))cache.map.set(id,make())
 return cache.map.get(id)
}
// First flight home that can carry a useful sample.
function homeward(from,reserve,kit,least=.05){
 return calendar(from,true).map(leg=>({leg,cap:payloadCapacity(reserve,leg.dv,kit)}))
  .filter(a=>a.cap>=least).sort((a,b)=>a.leg.end-b.leg.end)[0]
}
function options(w,example){
 const t=w.t+4*DAY
 return cached([Math.floor(w.t/DAY),'out',example,Math.floor(w.credits)],()=>calendar(t,false).map(leg=>{
  const draft={...newDraft(w.t),route:'earth',...craftDraft(example),day:leg.start/DAY,days:leg.days}
  const tier=launcherOptions(w,draft).tier,q=launchQuote(w,{...draft,tier})
  return {leg,draft:{...draft,tier},q,fee:q.upper?.fee??Infinity,err:q.err}
 }).filter(a=>!a.err||a.err==='fund'))
}
const plans={
 cheap:{example:'efficient',sort:(a,b)=>a.fee-b.fee||a.leg.end-b.leg.end},
 soon:{example:'efficient',sort:(a,b)=>a.back.leg.end-b.back.leg.end||a.fee-b.fee,all:true},
 rich:{example:'heavy',sort:(a,b)=>a.fee-b.fee||a.leg.end-b.leg.end}
}
export const trips=Object.keys(plans)
// Dates, price and expected sample of one of the ready-made expeditions.
export function trip(w,id){
 const p=plans[id]
 return cached([Math.floor(w.t/DAY),'trip',id,Math.floor(w.credits)],()=>{
  let list=options(w,p.example)
  if(list.some(a=>!a.err))list=list.filter(a=>!a.err)
  if(!p.all)list=list.slice().sort(p.sort).slice(0,3)
  list=list.map(a=>({...a,back:homeward(a.leg.end+stay,a.draft.reserve,a.q.kit)})).filter(a=>a.back)
  const best=list.sort(p.sort)[0]
  return best?{...best,cargo:craftEstimate(best.draft,best.back.leg).cargo}:null
 })
}
const day=t=>Math.round(t/DAY).toLocaleString('en-US')
const command=(action,o,say,more)=>send('ryugu',[action,o],null,say,more)

// Loose ground within reach of the arm. Each place holds only so much.
function around(s){
 const list=[],metre=180/Math.PI/WORLD.radius,east=metre/Math.max(.05,Math.cos(s.lat*Math.PI/180))
 for(const [r,n] of [[0,1],[1.3,6],[2.4,8],[3.6,12]])for(let i=0;i<n;i++){
  const a=2*Math.PI*i/n,point={lat:s.lat+r*Math.cos(a)*metre,lon:s.lon+r*Math.sin(a)*east}
  if(r&&distance(s,point)>s.kit.reach-.05)continue
  const {key,kg}=available(s,point)
  if(kg>.1&&!list.some(p=>p.key===key))list.push({key,kg,point})
 }
 return list
}
// One packet of work: land, hold a rock, then dig, close the bag and heat it.
function sampling(r,due,cuts){
 const now=forecast(r,due,[]).end,kit=now.kit,orders=[]
 let end=now
 if(end.failure)return null
 if(end.phase==='hover'){
  orders.push({action:'touch',speed:.02})
  end=forecast(r,due,orders).end
 }
 if(!end.fixed){
  const rock=nearby(end,kit.reach)[0]
  if(!rock||!kit.claw)return null
  orders.push({action:'grip',id:rock.id})
 }
 const full=Math.min(kit.oven??kit.bag,kit.bag,90)/.9,spots=around(end)
 const best={cargo:now.cargo}
 for(const pause of [0,2,4])for(const watts of kit.mirror?[0,100]:[100,200])for(let n=cuts;n>0;n=n>1?1:0){
  const list=orders.slice(),left=spots.map(p=>({...p}))
  if(pause)list.push({action:'wait',seconds:3600*pause})
  for(let i=0;i<n;i++){
   const p=left.find(p=>p.kg>=full-1e-6)||left.sort((a,b)=>b.kg-a.kg)[0]
   if(!(p?.kg>=.05*full))break
   const kg=Math.floor(100*Math.min(full,p.kg))/100
   p.kg-=kg
   if(i||now.closed)list.push({action:'open'})
   list.push({action:'mine',kg,point:p.point},{action:'seal'},{action:'heat',temperature:900,seconds:DAY,watts})
  }
  const f=forecast(r,due,list)
  if(!f.end.failure&&f.rows.every(a=>!a.reason||a.reason==='limited')&&f.end.cargo>best.cargo+.001)return {orders:list,cargo:f.end.cargo}
 }
 return null
}
const waiting=r=>r.pending||r.sent?.length
function atWork(w,r){
 if(r.pending)return wait('Sending the instructions.','指示を送っています。')
 const next=r.schedule?.findLast(q=>!q.reported)
 if(waiting(r)||next&&next.end>w.t-7200&&!next.reported){
  const [en,ja]=span(Math.max(60,(next?.end||w.t)-w.t))
  return wait('The robot is at work. The next report is due in about '+en+'.','機体が作業しています。結果はおよそ'+ja+'後に分かります。')
 }
 return null
}
// How much this flight can still bring home.
function goal(w,m){
 const s=m.surface
 const back=homeward(w.t+3*DAY,m.reserve,m.kit,Math.max(.05,Math.min(s.cargo,.5)))
 return {back,want:Math.min(m.kit.pod,back?.cap??0)}
}
function collect(w,memo){
 const r=w.ryuguReport,m=r.mission,s=m.surface
 if(s.failure)return null
 const {want}=goal(w,m)
 if(s.cargo>=.97*want&&s.fixed)return null
 if((memo.packets||0)>=8)return null
 const due=Math.max(delivery(w.t,16,m.kit),r.sent?.at(-1)?.due+1/30||0)
 const plan=cached([Math.floor(w.t/DAY),'work',m.id,r.t,Math.floor(w.t/600)],()=>sampling(r,due,4))
 if(!plan)return null
 return command('plan',{orders:plan.orders},s.cargo?['Digging and heating more ground.','続けて地面を掘り、気体を取り出します。']:
  ['Landing, holding a rock, then digging and heating.','着地して岩をつかみ、掘った砂を温めて気体を取り出します。'],{count:'packets'})
}
function leave(w,memo){
 const r=w.ryuguReport,m=r.mission,s=m.surface
 if(m.back)return wait('The return flight is planned for day '+day(m.back.start)+'.',day(m.back.start)+' 日目に出発する予定です。')
 if(!(s.cargo>0))return need('There is no sample to bring home yet.','持ち帰る試料がまだありません。',['easy:start:rySample','Take samples','試料を採る'])
 if(!s.fixed)return need('The robot has to hold a rock before it can leave.','出発するには、機体が岩をつかんでいる必要があります。',['easy:start:rySample','Take samples','試料を採る'])
 const {back}=goal(w,m)
 if(!back)return need('The fuel is not enough for any flight home.','どの日程でも、帰りの燃料が足りません。',['detail:ryugu','See the dates','日程を見る'])
 const site=[defaultSite,{x:-24,y:-46},{x:-32,y:-38},{x:-32,y:-50},{x:24,y:-46},{x:-40,y:-60}].find(p=>returnClear(w,p))
 if(!site)return need('No free landing place was found on the Moon.','月面に空いた着地点が見つかりません。',['detail:ryugu','Choose a place','着地点を選ぶ'])
 const kg=s.cargo>back.cap?Math.floor(back.cap*1000)/1000:0
 return command('return',{day:back.leg.start/DAY,days:back.leg.days,kg,site},['Planning the flight home for day '+day(back.leg.start)+'.',day(back.leg.start)+' 日目に月へ向けて出発するよう指示します。'],{mark:'leaving'})
}
// The nearest free rover fetches the sealed container.
function pickup(w,memo,ctx){
 const p=w.ryuguLog?.landings?.findLast(p=>p.stored==null)
 if(!p)return null
 const i=w.rovers.findIndex(r=>podJob(r)===p.id)
 if(i>=0){
  if(w.rovers[i].stalled){const a=unstick(w,i,memo);if(a)return {...a,hold:[i]}}
  return wait(roverName(i)[0]+' brings the container in.',roverName(i)[1]+'が容器を運んでいます。',{hold:[i]})
 }
 let reason=''
 for(let i=0;i<w.rovers.length;i++){
  if(!mine(w,i,ctx))continue
  const issue=pickupIssue(w,findPod(w,p.id),i)
  if(issue==='podBusy'||issue==='podFull')reason='busy'
  if(issue||memo['no'+i])continue
  if(!scheduled(w,'rover'+i))return send('configure',['rover'+i,1,'all'],i,['Switching on '+roverName(i)[0]+'.',roverName(i)[1]+'の電源を入れます。'],{hold:[i]})
  return send('collectPod',[p.id,i],i,[roverName(i)[0]+' fetches the container.',roverName(i)[1]+'が容器を取りに行きます。'],{hold:[i]})
 }
 return reason?wait('Waiting for a free rover.','ローバーの手が空くのを待っています。'):
  need('No rover can fetch the container now.','いま容器を取りに行けるローバーがありません。',['detail:fleet','See the rovers','ローバーを見る'])
}
const lost=m=>({...done('The spacecraft was lost.','機体を失いました。'),fail:true,reason:m.failure})
// What the mission in progress needs next, from launch to the store.
function follow(w,memo,ctx,{work=true,home=true}={}){
 const r=w.ryuguReport,m=r.mission
 const days=t=>span(Math.max(60,t-w.t))
 if(m.phase==='lost')return lost(m)
 if(m.phase==='home')return pickup(w,memo,ctx)||done('The sample from Ryugu is in the store.','リュウグウの試料が倉庫に入りました。')
 if(m.phase==='missed')return need('The loading was late and the flight was missed.','積み込みが間に合わず、出発を逃しました。',['detail:ryugu','Book another flight','別の便を予約する'])
 if(m.phase==='preparing')return wait('Lift-off in '+days(m.start)[0]+'.','打ち上げまであと'+days(m.start)[1]+'です。')
 if(m.phase==='out')return wait('Flying to Ryugu. Arrival in '+days(m.out.end)[0]+'.','リュウグウへ向かっています。到着まであと'+days(m.out.end)[1]+'です。')
 if(m.phase==='back')return wait('On the way to the Moon. Landing in '+days(m.back.end)[0]+'.','月へ戻っています。着陸まであと'+days(m.back.end)[1]+'です。')
 if(m.phase!=='surface')return wait('Waiting for the next report.','次の報告を待っています。')
 if(m.surface.failure)return {...done('The robot has stopped working.','機体が動かなくなりました。'),fail:true,reason:m.surface.failure}
 const busy=atWork(w,r)
 if(busy)return busy
 if(m.back)return leave(w,memo)
 if(memo.leaving&&home)return wait('Waiting for the answer from Ryugu.','リュウグウからの返事を待っています。')
 const dig=work&&collect(w,memo)
 if(dig)return dig
 if(home)return leave(w,memo)
 return m.surface.cargo>0?done('Samples: '+m.surface.cargo.toFixed(2)+' kg in the sealed pod.','試料を '+m.surface.cargo.toFixed(2)+' kg 採りました。'):
  need('No safe way to take a sample was found from here.','ここから安全に試料を採る手順が見つかりません。',['ryView:ryugu','Give the orders yourself','自分で指示する'])
}
const names={
 cheap:['Cheapest expedition','いちばん安い遠征'],
 soon:['Earliest return','いちばん早く戻る遠征'],
 rich:['Bring back a lot','たくさん持ち帰る遠征']
}
const goTrip={
 title:id=>names[id],
 gives:()=>['Launches a robot from Earth, lands it, takes samples, flies them to the Moon and stores them.','地球から機体を打ち上げ、着地・採取・月への帰還・倉庫への搬入まで行います。'],
 trip,
 next(w,memo,ctx){
  const m=w.ryuguReport?.mission,active=!over(m)
  if(memo.booked)return m?follow(w,memo,ctx):wait('Waiting for the confirmation.','予約の返事を待っています。')
  if(active)return need('Another expedition is under way.','別の遠征が進行中です。')
  const p=trip(w,memo.arg)
  if(!p)return need('No flight fits this spacecraft in the coming years.','この先数年、この機体を運べる便がありません。',['detail:ryugu','Look for dates','日程を探す'])
  if(p.err==='fund')return need('This costs '+Math.ceil(p.fee)+' Cr. There is not enough money.','費用は '+Math.ceil(p.fee)+' Cr です。資金が足りません。',['contracts','See the jobs that pay','稼げる仕事を見る'],{trip:p})
  const {day,days,tier,g,craft,brace,braces,reserve,gear,mirror,route}=p.draft
  return command('launch',{day,days,tier,g,route,craft:{...craft},brace,braces,reserve,gear,mirror},['Booking the launch for day '+day.toLocaleString('en-US')+'.',day.toLocaleString('en-US')+' 日目の打ち上げを予約します。'],{mark:'booked',trip:p})
 }
}
const here=w=>w.ryuguReport?.mission.phase==='surface'
const nobody=()=>need('There is no robot on Ryugu now.','いまリュウグウに機体はいません。',['ryugu','Plan an expedition','遠征を計画する'])
const ryTrip={
 title:['Leave this expedition to us','この遠征を最後まで任せる'],
 gives:['Samples, the flight home and the pickup on the Moon follow one after another.','試料の採取、月への帰還、容器の回収まで順に進めます。'],
 ends:['rySample','ryHome'],
 next:(w,memo,ctx)=>w.ryuguReport?follow(w,memo,ctx):nobody()
}
const rySample={
 title:['Take samples','岩をつかんで試料を採る'],
 gives:['The robot lands, holds a rock, digs, closes the bag and heats it to collect water and carbon gases.','着地して岩をつかみ、掘った砂を袋で温め、水と炭素を含む気体を集めます。'],
 facts:w=>here(w)?[[['Samples so far','採った試料'],w.ryuguReport.mission.surface.cargo.toFixed(2)+' kg']]:[],
 ends:['ryTrip'],
 next:(w,memo,ctx)=>here(w)?follow(w,memo,ctx,{home:false}):nobody()
}
const ryHome={
 title:['Fly the samples to the Moon','試料を月へ持ち帰る'],
 gives:['Picks the first date the fuel allows and a free landing place, then a rover brings the container in.','燃料が足りるいちばん早い日と、空いた着地点を選びます。着いた容器はローバーが運び込みます。'],
 ends:['ryTrip'],
 next:(w,memo,ctx)=>w.ryuguReport?follow(w,memo,ctx,{work:false}):nobody()
}
const ryPod={
 title:['Fetch the container','届いた容器を運び込む'],
 gives:['A free rover brings the sealed container to the store.','手の空いたローバーが、密閉容器を倉庫へ運びます。'],
 next:(w,memo,ctx)=>pickup(w,memo,ctx)||done('The container is in the store.','容器が倉庫に入りました。')
}
export const expedition={trip:goTrip,ryTrip,rySample,ryHome,ryPod}
