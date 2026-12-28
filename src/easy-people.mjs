// Homes and people. The layout is the five-room building of the town
// milestone: living room, tunnel, living room, refuge and airlock in a row.
import {readiness} from './habitat.mjs'
import {shelter} from './building-space.mjs'
import {townQuote} from './town.mjs'
import {crewQuote} from './crew.mjs'
import {flareNotice} from './safety.mjs'
import {leadIndex} from './site-lead.mjs'
import {gather,send,wait,done,need,leadReady,feed,lowPower,span} from './easy-kit.mjs'
import {making} from './easy-make.mjs'

const row=[['pod',0],['tunnel',2],['pod',4],['pod',6],['lock',8]]
const roomName=[['the living room','居間'],['the tunnel','通路'],['the bedroom','寝室'],['the refuge','退避室'],['the airlock','エアロック']]
// One flight with everything the five rooms need from Earth.
const home={earthPod:3,earthDock:5,earthTunnel:1,earthLock:1,earthPatch:5,earthWater:2}
export const homeKit=w=>{
 const items={}
 for(const [k,n] of Object.entries(home))if((w.equipment[k]||0)<n)items[k]=n-(w.equipment[k]||0)
 if(!w.equipment.extractor)items.extractor=1
 if(!w.equipment.tank)items.tank=1
 return items
}
const linked=(w,h)=>{
 const ids=new Set([h.id]),queue=[h]
 for(const a of queue)for(const d of a.doors)if(!ids.has(d.to)){
  const b=w.habitats.find(c=>c.id===d.to)
  if(b){ids.add(d.to);queue.push(b)}
 }
 return queue
}
// The building people would enter: an airlock with the most rooms behind it.
export function dwelling(w){
 const list=(w.habitats||[]).filter(h=>h.kind==='lock'&&!h.broken).map(lock=>({lock,rooms:linked(w,lock)}))
 return list.sort((a,b)=>b.rooms.length-a.rooms.length)[0]
}
// Life support on, leaks closed, everything tested. Null when all is well.
function upkeep(w,ctx,rooms){
 for(const h of rooms){
  if(h.broken)return need('A room has burst. It has to be rebuilt.','破裂した部屋があります。建て直しが必要です。',['rooms:'+h.id,'See the room','部屋を見る'])
  if(h.shell&&h.kelvin<284){
   if(!h.on)return send('habitat',[h.id,'heatOnly'],null,['Heating a cold room first.','冷えた部屋を先に暖めます。'])
   continue
  }
  if(!h.on||!h.refill&&!h.checking)return send('habitat',[h.id,'start'],null,['Switching on air and heating.','空気と暖房を入れます。'])
  if(h.outer&&!h.motor)return send('habitat',[h.id,'outer',false],null,['Closing the outer hatch.','外側の扉を閉めます。'])
  if(h.hole&&!h.repair)return h.patch?send('habitat',[h.id,'patch'],null,['Closing a leak.','空気の漏れをふさぎます。']):
   need('A room leaks and has no patch left.','空気が漏れていますが、補修材がありません。',['rooms:'+h.id,'See the room','部屋を見る'])
  if(h.shell==='iron'&&h.tested&&!h.proven&&!h.proof&&!h.relief)return send('habitat',[h.id,'proof'],null,['Testing the shell with extra pressure.','圧力を上げて壁の強さを確かめます。'])
 }
 if(ctx.bus.grid<.995)return need('Power is too low for heating and air.','暖房と空気の電力が足りません。',lowPower)
 const rest=rooms.filter(h=>h.hole||!h.tested||h.kelvin<280||!h.refill)
 if(!rest.length)return null
 if(w.oxygen<1&&rest.some(h=>h.kelvin>=280&&!h.tested))return need('There is not enough oxygen to fill the rooms.','部屋を満たす酸素が足りません。',['easy:start:oxygen','Make oxygen','酸素を作る'])
 const cold=Math.min(...rest.map(h=>h.kelvin))
 return cold<280?wait('Heating the rooms ('+Math.round(cold-273)+' °C).','部屋を暖めています（'+Math.round(cold-273)+' ℃）。'):
  wait('Filling the rooms with air and looking for leaks.','部屋に空気を入れ、漏れを調べています。')
}
const at=(memo,i)=>({x:memo.x+row[i][1],y:memo.y})
// A row of ground where every part of the building can stand.
function ground(w,memo){
 if(memo.x!=null)return true
 for(const y of [-21,-25,-29,-33])for(const x of [-10,-14,2,8,-20]){
  const ok=row.every(([kind,dx])=>!['site','portal','range','steep','slope','invalid'].includes(townQuote(w,{kind,mode:'oxygen',x:x+dx,y,rot:0,patch:true}).err))
  if(ok){memo.x=x;memo.y=y;return true}
 }
 return false
}
const settle={
 title:['Build a home for people','人が住む部屋を建てる'],
 gives:['Builds five connected rooms, fills them with air and covers them with soil against radiation.','つながった5部屋を建て、空気で満たし、放射線よけの砂をかぶせます。'],
 facts:w=>[[['Rooms now','いまの部屋'],String(w.habitats?.length||0)]],
 next(w,memo,ctx){
  const now=dwelling(w)
  if(memo.x==null&&now&&readiness(w).town)return upkeep(w,ctx,now.rooms)||done('The rooms are ready.','部屋の準備ができています。')
  if(!ground(w,memo))return need('No flat, free ground for five rooms was found.','5部屋を並べられる平らな場所が見つかりません。',['detail:catalog','Place them yourself','自分で場所を選ぶ'])
  const lead=leadIndex(w),hold=[lead]
  if(w.lineWork)return wait('Building.','建設しています。',{hold})
  const built=row.map(([kind],i)=>w.habitats.find(h=>h.kind===kind&&h.x===at(memo,i).x&&h.y===at(memo,i).y))
  const i=built.findIndex(h=>!h)
  if(i>=0){
   const lack=homeKit(w),short=Object.keys(lack).filter(k=>['earthPod','earthDock','earthTunnel','earthLock','earthPatch'].includes(k))
   // Rooms that stand already have used their share of the kit.
   const kit=row[i][0]==='pod'?'earthPod':row[i][0]==='tunnel'?'earthTunnel':'earthLock'
   if([kit,'earthDock','earthPatch'].some(k=>!(w.equipment[k]>0)))
    return need('The parts for the rooms come from Earth.','部屋の部品を地球から取り寄せる必要があります。',['easy:start:bring/home','Order the parts','部品を取り寄せる'],{short})
   if(w.metal.stock.plate<1){
    const sub=memo.sub??={arg:'plate'}
    const a=making.make.next(w,memo.trial?{...sub,trial:true}:sub,ctx)
    if(!a.done)return a
    delete memo.sub
    return wait('Preparing the sheet metal.','鉄の板を用意しています。')
   }
   const p={kind:row[i][0],mode:'oxygen',...at(memo,i),rot:0,patch:true}
   const q=townQuote(w,p)
   if(q.err==='feed'||q.err==='stock'&&w.feed<20)return feed(w,memo,ctx,20)||wait('Waiting for material.','材料を待っています。')
   const busy=leadReady(w,memo,ctx,lead)
   if(busy)return busy
   if(q.err==='rover'||q.err==='busy'||q.err==='builder')return wait('Waiting for the building crew.','建設の手が空くのを待っています。',{hold})
   if(q.err)return need('This room cannot be built now.','いまはこの部屋を建てられません。',['detail:catalog','See the plans','建物の計画を見る'],{hold,err:q.err})
   return send('town',[p],lead,['Building '+roomName[i][0]+' ('+(i+1)+' of 5).',roomName[i][1]+'を建てます（'+(i+1)+' / 5）。'],{hold})
  }
  const bare=row.findIndex((_,i)=>!(shelter(w,at(memo,i).x,at(memo,i).y)?.sand>=.12))
  if(bare>=0){
   const p={kind:'shield',...at(memo,bare),sand:.125},q=townQuote(w,p)
   if(q.err==='feed'||q.err==='soil'||q.err==='stock'){
    const dig=gather(w,memo,{...ctx,held:ctx.held})
    if(dig)return dig
   }
   const busy=leadReady(w,memo,ctx,lead)
   if(busy)return busy
   if(q.err==='rover'||q.err==='busy'||q.err==='builder')return wait('Waiting for the building crew.','建設の手が空くのを待っています。',{hold})
   if(q.err)return need('The soil cover cannot be placed now.','いまは砂の覆いを載せられません。',['detail:catalog','See the plans','建物の計画を見る'],{hold,err:q.err})
   return send('town',[p],lead,['Covering a room with soil ('+(bare+1)+' of 5).','部屋に砂をかぶせます（'+(bare+1)+' / 5）。'],{hold})
  }
  return upkeep(w,ctx,built)||done('The home is ready for people.','人が住める部屋ができました。')
 }
}
const rooms={
 title:['Look after the rooms','部屋を整える'],
 gives:['Switches on air and heating, closes hatches and patches leaks in every room of the home.','空気と暖房を入れ、扉を閉め、漏れをふさいで、住める状態に保ちます。'],
 facts:w=>[[['Rooms now','いまの部屋'],String(w.habitats?.length||0)]],
 next(w,memo,ctx){
  const home=dwelling(w)
  if(!home)return need('There are no rooms with an airlock yet.','エアロック付きの部屋がまだありません。',['easy:start:settle','Build a home','部屋を建てる'])
  return upkeep(w,ctx,home.rooms)||done('All rooms are warm, airtight and tested.','すべての部屋が暖まり、気密も確認できました。')
 }
}
const plan={count:2,days:14,shift:8,backup:true,recycle:true}
const missing={
 trial:['30 days of good order in the new home','新しい家の無人運転 30日'],
 town:['connected rooms','つながった部屋'],pressure:['airtight rooms','気密の確認'],climate:['heating and air','暖房と空気の状態'],
 shield:['a soil cover of 12.5 cm','砂の覆い 12.5 cm'],air:['oxygen for the stay','滞在分の酸素'],water:['water for the stay','滞在分の水'],
 escape:['a refuge','退避できる部屋'],radio:['a radio link','地球との通信'],proof:['the shell tests','壁の加圧試験'],cooling:['room cooling','部屋の冷却'],
 rock:['safe rock above the rooms','地下の岩の強さ'],space:['enough space','寝る場所の広さ'],dose:['radiation protection','放射線よけ'],food:['food for the stay','滞在分の食料'],supply:['open air valves','空気の補給弁']
}
const cure={air:['easy:start:oxygen','Make oxygen','酸素を作る'],water:['easy:start:bring/water','Order water','水を取り寄せる'],shield:['easy:start:settle','Finish the rooms','部屋を仕上げる'],town:['easy:start:settle','Build a home','部屋を建てる']}
const refuse={
 fund:['There is not enough money for the flight.','有人便の資金が足りません。',['contracts','See the jobs that pay','稼げる仕事を見る']],
 suspended:['Crew flights are suspended after an accident.','事故のあと、有人便は止まっています。',['inquiry','See the report','調査報告を見る']],
 clear:['A rover stands on the landing site.','着陸地点にローバーがいます。'],
 occupied:['The landing pad is in use.','着陸場が使用中です。'],
 mass:['The ship would be too heavy.','船が重くなりすぎます。']
}
const invite={
 title:['Invite two people','住む人を2人迎える'],
 gives:['Warms the rooms, checks air, water and shielding, then books a crew flight for a 14-day stay.','部屋を暖め、空気・水・放射線よけを確かめてから、14日間の有人便を予約します。'],
 facts:w=>{const q=dwelling(w)&&crewQuote(w,{...plan,lock:dwelling(w).lock.id});return [[['People here','いまの人数'],String(w.crew?.people.length||0)],...(q?.cost?[[['Price of the flight','有人便の料金'],Math.round(q.cost)+' Cr']]:[])]},
 next(w,memo,ctx){
  const c=w.crew
  if(!c?.enabled)return need('This mission is robots only.','この計画はロボット専用です。',['settings','Open the settings','設定を開く'])
  if(c.people.length&&!c.transfer)return done('Two people live on the Moon now.','住む人が到着しました。')
  if(c.transfer?.blocked)return need('The way from the ship to the airlock is blocked.','船からエアロックまでの道がふさがっています。',['detail:people','See the crew page','住民の画面を見る'])
  if(c.transfer)return wait('The crew moves from the ship to the rooms.','乗員が船から部屋へ移っています。')
  if(c.flight){const [en,ja]=span(Math.max(0,c.flight.arrival-w.t));return wait('The crew lands in '+en+'.','有人船はあと'+ja+'で着きます。')}
  const home=dwelling(w)
  if(!home)return need('People need rooms with an airlock first.','先に、エアロック付きの部屋が必要です。',['easy:start:settle','Build a home','部屋を建てる'])
  const work=upkeep(w,ctx,home.rooms)
  if(work)return work
  const mineOwn={...plan,lock:home.lock.id}
  if(Object.entries(mineOwn).some(([k,v])=>c.plan[k]!==v))return send('crew',['plan',mineOwn],null,['Planning a stay for two people.','2人分の滞在を計画します。'])
  const q=crewQuote(w,mineOwn),state=readiness(w,{...mineOwn,...q})
  const open=Object.keys(state.checks).filter(k=>!state.checks[k])
  if(open.length)return open.every(k=>['climate','pressure'].includes(k))?wait('Waiting for good air in the rooms.','部屋の空気が整うのを待っています。'):
   need('Still missing: '+open.map(k=>missing[k]?.[0]||k).join(', ')+'.','まだ足りない物：'+open.map(k=>missing[k]?.[1]||k).join('、')+'。',open.map(k=>cure[k]).find(Boolean)||['detail:people','See the checklist','点検表を見る'])
  if(q.err)return need(...(refuse[q.err]||['The crew flight cannot be booked now.','いまは有人便を予約できません。',['detail:people','See the crew page','住民の画面を見る']]))
  if(q.capacity<plan.count)return need('The supplies are enough for '+q.capacity+' people only.','いまの備えでは '+q.capacity+' 人分しか足りません。',['detail:people','See the checklist','点検表を見る'])
  return send('crew',['book'],null,['Booking the crew flight.','有人便を予約します。'])
 }
}
const refugeOf=w=>{
 const pods=dwelling(w)?.rooms.filter(h=>h.kind==='pod'&&!h.broken&&!['store','shop','work'].includes(h.use))||[]
 return pods.find(h=>h.use==='refuge')||pods.at(-1)
}
const refuge={
 title:['Move everyone to the refuge','全員を退避させる'],
 gives:['Sends everyone to the safest room until the radiation storm or the alarm is over, then back again.','放射線の嵐や警報が収まるまで全員を退避室へ移し、終わったら元の部屋へ戻します。'],
 next(w,memo){
  const c=w.crew
  if(!c?.people.length)return done('Nobody is here now.','いまは誰もいません。')
  if(c.transfer)return wait('People are moving.','移動しています。')
  if(!memo.in){
   const h=refugeOf(w)
   return h?send('crew',['shelter',h.id],null,['Everyone goes to the refuge.','全員を退避室へ移します。'],{mark:'in'}):need('There is no refuge.','退避できる部屋がありません。')
  }
  if(flareNotice(w)||c.warnings.length)return wait('Waiting in the refuge until it is safe.','安全になるまで退避室で待っています。')
  if(c.sheltering&&!memo.out)return send('crew',['resume'],null,['It is safe again. Everyone goes back.','安全になりました。元の部屋へ戻します。'],{mark:'out'})
  return done('Everyone is back in their rooms.','全員が元の部屋に戻りました。')
 }
}
const farewell={
 title:['Bring everyone home','全員を地球へ帰す'],
 gives:['The crew boards its ship and leaves for Earth.','乗員が帰還船に乗り、地球へ出発します。'],
 next(w,memo){
  const c=w.crew
  if(!c?.people.length)return done('Everyone has left.','全員が出発しました。')
  if(c.transfer)return wait('Boarding.','乗り込んでいます。')
  if(memo.sent)return wait('Preparing the departure.','出発の準備をしています。')
  return c.ship?.available?send('crew',['return'],null,['The crew boards the ship.','帰還船に乗り込みます。'],{mark:'sent'}):
   need('There is no ship that can fly back now.','いま飛べる帰還船がありません。',['detail:people','See the crew page','住民の画面を見る'])
 }
}
export const people={settle,rooms,invite,refuge,farewell}
