// Automatic tasks for the base: soil, charging, repairs, building, power,
// supply flights, the landing pad and the mass driver. See easy-kit.mjs for
// the answers a task can give.
import {vehicle,capacity,roverModel,roverSpec} from './rover.mjs'
import {docked} from './realism.mjs'
import {frameMass,rule,scheduled,specs,PLANT} from './power.mjs'
import {E_SINTER} from './physics.mjs'
import {NEAR_ICE} from './terrain.mjs'
import {builderIssue,cell,future,passable,quote,route} from './sim.mjs'
import {missingKits} from './advice.mjs'
import {actors,maintenanceQuote} from './maintenance.mjs'
import {reactorQuote,REACTOR} from './reactor.mjs'
import {serviceQuote,SERVICE,landedGuest} from './services.mjs'
import {kitFor,goodsName} from './easy-make.mjs'
import {homeKit} from './easy-people.mjs'
import {lead,leadIndex} from './site-lead.mjs'
import {shippingQuote} from './supply.mjs'
import {shotPlan} from './driver.mjs'
import {send,wait,done,need,two,roverName,kg,mine,fit,resting,low,cargoAshore,gather,feed,unstick,leadReady,lowPower,span} from './easy-kit.mjs'

const canBuild=w=>w.equipment.starter&&w.equipment.rails&&w.equipment.furnace&&w.equipment.builder>w.lost.length
const noBuilder=()=>need('Building needs the starter frame, rails, furnace and a builder robot.','組み立てには、最初の土台・レール・炉・建設ロボットが必要です。',['easy:start:bring/basics','Order from Earth','地球から取り寄せる'])

// --- Building -------------------------------------------------------------
// The next frame goes where the base stays most level and least loaded.
// Faces on the ground come before faces on top of another frame.
function framePlace(w){
 const f=future(w),list=[]
 for(const c of f.cells){
  if(!cell(w,c.id)||!passable(c)||!route(f,c.id))continue
  for(const dir of [0,2,3,1]){
   const q=quote(f,c.id,dir,1)
   if(q.err&&q.err!=='stock'||q.waitRail)continue
   const bad=q.warnings.filter(k=>k!=='loose').length
   // A frame with room beside it can carry more frames later.
   list.push({c,dir,q,score:1000*bad+10*q.warnings.length+400*q.tilt+q.load+.02*Math.hypot(q.dest.x+5,q.dest.y)})
  }
 }
 return list.sort((a,b)=>a.score-b.score)[0]
}
function working(w,ctx){
 const j=w.jobs[0]
 if(!j)return null
 if(j.stuck)return send('retreat',[],null,['The builder robot is stuck. Bringing the part back.','建設ロボットが進めないので、部品を持ち帰らせます。'])
 if(j.phase==='print'&&ctx.bus.grid<.995)return need('Power is short, so the furnace is slow.','電力が足りず、炉がゆっくりしか動いていません。',lowPower)
 return wait(j.phase==='print'?'Sintering the part ('+Math.round(100*j.p)+'%).':'The builder robot is putting it in place.',
  j.phase==='print'?'部品を焼き固めています（'+Math.round(100*j.p)+'%）。':'建設ロボットが取り付けています。')
}
const builderFree=w=>{
 for(let i=0;i<w.equipment.builder;i++)if(!w.lost.includes(i)&&!builderIssue(w,i))return i
 return -1
}
// The furnace takes most of the battery for one frame. Without enough power
// the base would lose its radio and heating halfway, so say so beforehand.
function dark(w,ctx,mass){
 const {gen,draw,cap}=ctx.bus
 if(gen-draw>=PLANT.print)return null
 const run=mass*E_SINTER/3.6e6,want=run-(gen-draw)*run/PLANT.print+.25*cap
 if(w.store>=Math.min(want,.95*cap))return null
 if(gen-draw>.1)return wait('Charging the battery for the furnace.','炉を使えるだけ電池が貯まるのを待っています。')
 return need('There is not enough power to run the furnace.','炉を動かす電力が足りません。',lowPower)
}
// One more frame, including the soil for it.
function frame(w,memo,ctx){
 const job=working(w,ctx)
 if(job)return job
 if(!canBuild(w))return noBuilder()
 const short=feed(w,memo,ctx,frameMass(1))
 if(short)return short
 if(builderFree(w)<0)return wait('Waiting for a builder robot.','建設ロボットの手が空くのを待っています。')
 const weak=dark(w,ctx,frameMass(1))
 if(weak)return weak
 const p=framePlace(w)
 if(!p||p.score>=1000)return need('No safe place for another frame was found.','安全に広げられる場所が見つかりません。',['m:build','Choose a place yourself','自分で場所を選ぶ'])
 return send('request',[p.c.id,p.dir,1,'',builderFree(w),'frame',false,''],null,['Adding a frame.','土台を1マス広げます。'])
}
const openCell=w=>w.cells.filter(c=>!c.k&&c.id&&!c.factory&&c.berth==null)
// Put a kit on the free frame that keeps the base most level.
function mount(w,memo,ctx,k,name){
 const job=working(w,ctx)
 if(job)return job
 if(!canBuild(w))return noBuilder()
 const cost=specs[k].print
 if(w.feed<cost){const a=feed(w,memo,ctx,cost);if(a)return a}
 if(builderFree(w)<0)return wait('Waiting for a builder robot.','建設ロボットの手が空くのを待っています。')
 const weak=cost&&dark(w,ctx,cost)
 if(weak)return weak
 const f=future(w),list=[]
 for(const c of f.cells){
  if(!cell(w,c.id)||c.k&&k!=='film'||!passable(c))continue
  const q=quote(f,c.id,0,1,k)
  if(q.err)continue
  list.push({c,score:1000*q.warnings.filter(a=>a!=='loose').length+400*q.tilt+q.load})
 }
 const p=list.sort((a,b)=>a.score-b.score)[0]
 if(!p||p.score>=1000)return frame(w,memo,ctx)
 return send('request',[p.c.id,0,1,k,builderFree(w),'frame',false,''],null,['Fitting '+name[0]+'.',name[1]+'を取り付けます。'])
}
const frames={
 title:['Extend the base','基地を広げる'],
 gives:['Adds 3 frames. The rovers bring in the soil that is still missing.','土台を3マス増やします。足りない砂はローバーが集めます。'],
 more:['Machines, solar films and rovers need room on the frames.','機械・太陽電池・ローバーの組み立てには、土台の空きが必要です。'],
 facts:w=>[[['Frames now','いまの土台'],w.cells.length+' / 180'],[['Feed needed','必要な材料'],kg(3*frameMass(1))]],
 next(w,memo,ctx){
  const goal=memo.goal??=w.cells.length+w.jobs.filter(j=>!j.k&&!j.fixed).length+3
  if(w.cells.length>=goal&&!w.jobs.length)return done('The base has '+w.cells.length+' frames now.','基地が '+w.cells.length+' マスになりました。')
  if(w.cells.length>=180)return need('The base has reached its largest size.','基地の広さが上限に達しました。')
  return frame(w,memo,ctx)
 }
}
const film={
 title:['Spread a solar film','太陽電池の膜を張る'],
 gives:['Unrolls one film on a free frame. Adds a frame first if there is no room.','空いている土台に1枚張ります。場所がなければ、先に土台を広げます。'],
 facts:w=>[[['Films in stock','手元の膜'],String(w.cargo.film)]],
 next(w,memo,ctx){
  const n=w.cells.filter(c=>c.k==='film').length
  memo.goal??=n+w.jobs.filter(j=>j.k==='film').length+1
  if(n>=memo.goal&&!w.jobs.some(j=>j.k==='film'))return done('One more film makes power now.','膜が1枚増え、発電を始めました。')
  const job=working(w,ctx)
  if(job)return job
  if(!(w.cargo.film>0)){
   if(cargoAshore(w)&&w.landers.some(l=>l.items.film))return carry(w,memo,ctx)||wait('Bringing the film in.','膜を運び込んでいます。')
   return need('There is no solar film in stock.','手元に太陽電池の膜がありません。',['easy:start:bring/film','Order films','膜を取り寄せる'])
  }
  return mount(w,memo,ctx,'film',['the film','膜'])
 }
}
const kitName={belt:['the parts line','部品の組み立て台'],coil:['the coil winder','巻線機'],fab:['the fabricator','加工機']}
const rover={
 title:['Build one more rover','ローバーを1台増やす'],
 gives:['Sets up the three workshop machines if they are missing, then assembles a rover from soil and parts.','足りない作業機械（3種類）をそろえ、砂から作った材料と部品でローバーを組み立てます。'],
 facts:w=>[[['Rovers now','いまの台数'],String(w.rovers.length)],[['Imported parts','使う輸入部品'],kg(roverModel(w.roverSpec).parts)+' / '+kg(w.spares)]],
 next(w,memo,ctx){
  memo.goal??=w.rovers.length+1
  if(w.rovers.length>=memo.goal)return done('Rover '+two(w.rovers.length-1)+' is ready.','ローバー '+two(w.rovers.length-1)+' が完成しました。')
  if(w.assembly||w.progress)return w.feed+w.raw*.5<30&&!w.progress?gather(w,memo,ctx):wait('Assembling the rover.','ローバーを組み立てています。')
  const design=roverModel(w.roverSpec),missing=missingKits(w)
  if(w.jobs.length&&!missing.length)return working(w,ctx)
  if(missing.length)return mount(w,memo,ctx,missing[0],kitName[missing[0]])
  if(w.spares<design.parts)return need('A rover needs '+kg(design.parts)+' of imported parts.','ローバーには輸入部品が '+kg(design.parts)+' 必要です。',['easy:start:bring/spares','Order parts','部品を取り寄せる'])
  return feed(w,memo,ctx,design.kit)||send('assemble',[true],null,['Starting the assembly.','組み立てを始めます。'])
 }
}

// --- Power ----------------------------------------------------------------
const reactor={
 title:['Set up the reactor','原子炉を据え付けて動かす'],
 gives:['A rover carries the modules out, lays the cable back to the base and starts it. It makes 10 kW day and night.','ローバーが部品を離れた場所へ運び、基地までケーブルを引いて起動します。昼夜とも 10 kW 出ます。'],
 facts:w=>[[['Output','出力'],'10 kW'],[['Distance','置く場所'],Math.round(Math.hypot(REACTOR.x,REACTOR.y))+' m']],
 next(w,memo,ctx){
  const f=w.fission
  if(!w.realism.remote)return w.equipment.reactor?done('The reactor on the lander is already running.','着陸船の原子炉がすでに動いています。'):
   need('There is no reactor here.','原子炉がありません。',['easy:start:bring/reactor','Order from Earth','地球から取り寄せる'])
  if(f?.running)return done('The reactor is running.','原子炉が動いています。')
  if(!w.equipment.reactor)return need('There is no reactor here.','原子炉がありません。',['easy:start:bring/reactor','Order one','取り寄せる'])
  const hold=[leadIndex(w)]
  if(f?.work){
   if(lead(w).stalled){const a=unstick(w,leadIndex(w),memo);if(a)return {...a,hold}}
   return wait(f.modules<REACTOR.modules?'Carrying the modules ('+f.modules+' of '+REACTOR.modules+').':'Laying the cable to the base.',
    f.modules<REACTOR.modules?'部品を運んでいます（'+f.modules+' / '+REACTOR.modules+'）。':'基地までケーブルを引いています。',{hold})
  }
  if(f?.ready){
   const err=reactorQuote(w,'start')
   return err?wait('Waiting for power to start it.','起動用の電力を待っています。'):send('reactor',['start'],null,['Starting the reactor.','原子炉を起動します。'])
  }
  const busy=leadReady(w,memo,ctx,leadIndex(w))
  if(busy)return busy
  const kind=f?.modules===REACTOR.modules?'reel':'deploy'
  const err=reactorQuote(w,kind)
  if(err&&err!=='rover')return need('The reactor cannot be placed there now.','いまはそこに原子炉を置けません。',['detail:fission','Choose a place yourself','自分で場所を選ぶ'],{hold})
  return send('reactor',[kind],leadIndex(w),kind==='reel'?['Laying the cable.','ケーブルを引きます。']:['Carrying the reactor out.','原子炉を運び出します。'],{hold})
 }
}
const reactorWaits=w=>w.realism.remote&&(w.equipment.reactor||w.fission)&&!w.fission?.running
const power={
 title:['Get more power','電力を増やす'],
 gives:['Uses what is here: starts the reactor if it is waiting, otherwise spreads a solar film.','手元の物を使います。原子炉が待っていれば据え付けて動かし、なければ太陽電池の膜を張ります。'],
 next(w,memo,ctx){
  memo.way??=reactorWaits(w)?'reactor':'film'
  return (memo.way==='reactor'?reactor:film).next(w,memo,ctx)
 }
}
// Machines that can rest at night without harm.
const heavy=w=>['sieve','furnace',...w.cells.filter(c=>c.k&&specs[c.k]?.kw>0&&!['mirror','reflector'].includes(c.k)).map(c=>'cell'+c.id)]
 .filter(id=>id.startsWith('cell')||w.equipment[id])
const shift=(when,from)=>(w,memo)=>{
 const id=heavy(w).find(id=>from.includes(rule(w,id).when)&&!memo['done:'+id])
 return id&&send('configure',[id,rule(w,id).rank,when],null,when==='day'?['Setting the machines to daytime.','機械を昼だけ動かす設定にします。']:['Setting the machines to run at all times.','機械をいつでも動かす設定に戻します。'],{mark:'done:'+id})
}
const toDay=shift('day',['all']),toAll=shift('all',['day'])
const night={
 title:['Rest the machines at night','夜は機械を休ませる'],
 gives:['The sieve, furnace and workshop run in daylight only. The battery is kept for heating and the radio.','ふるい・炉・作業機械を昼だけ動かし、夜の電池は保温と通信に残します。'],
 ends:['dayall'],
 next:(w,memo)=>toDay(w,memo)||done('The machines run in daylight only.','機械は昼だけ動きます。')
}
const dayall={
 title:['Run the machines at all times','機械を昼も夜も動かす'],
 gives:['Removes the daytime setting again.','「昼だけ」の設定を元に戻します。'],
 ends:['night'],
 next:(w,memo)=>toAll(w,memo)||done('The machines run day and night.','機械は昼も夜も動きます。')
}

// --- Rovers ---------------------------------------------------------------
const soil={
 title:['Keep collecting soil','砂を集め続ける'],
 gives:['The rovers dig, unload and charge by themselves until you stop them. The sieve turns the soil into building material.','ローバーが掘って、降ろして、充電するのを止めるまで繰り返します。ふるいが砂を建設の材料に変えます。'],
 loop:true,
 facts:w=>[[['Soil waiting','ふるい待ちの砂'],kg(w.raw)],[['Material in stock','材料の在庫'],kg(w.feed)]],
 next:(w,memo,ctx)=>gather(w,memo,ctx)
}
const charge={
 title:['Charge all rovers','全機を充電する'],
 gives:['Sends the rovers to the charger one after another, emptiest first.','残りの少ない車両から、1台ずつ充電場所へ向かわせます。'],
 facts:w=>[[['Lowest battery','いちばん少ない電池'],Math.round(100*Math.min(...w.rovers.map(r=>r.kwh/capacity(r))))+'%']],
 next(w,memo,ctx){
  if(!w.realism.battery)return done('The rovers need no charging at this difficulty.','この難易度では充電は必要ありません。')
  memo.full??={}
  const level=i=>w.rovers[i].kwh/capacity(w.rovers[i])
  const own=w.rovers.map((r,i)=>i).filter(i=>fit(w,i)&&w.rovers[i].kwh>0)
  for(const i of own)if(level(i)>=.95)memo.full[i]=true
  const left=own.filter(i=>!memo.full[i]).sort((a,b)=>level(a)-level(b))
  if(!left.length)return own.length?done('All rovers are charged.','全機の充電が終わりました。'):need('No rover can drive to the charger.','充電場所まで動けるローバーがありません。',['easy:start:mend','Help the rovers','ローバーを助ける'])
  const at=own.find(i=>docked(w.rovers[i]))
  // A full rover on the charger makes room for the next one.
  if(at!=null&&memo.full[at]&&resting(w,at)&&mine(w,at,ctx))
   return send('field',[at,{kind:'move',x:3+1.6*(at%5),y:-6-1.6*Math.floor(at/5)}],at,[roverName(at)[0]+' makes room.',roverName(at)[1]+'が場所を空けます。'])
  const i=at!=null&&!memo.full[at]?at:left.find(i=>mine(w,i,ctx))
  if(i==null)return wait('Waiting while you drive the rover.','あなたが運転している間は待ちます。')
  const r=w.rovers[i],hold=[i]
  if(!scheduled(w,'rover'+i)&&!docked(r))return send('configure',['rover'+i,1,'all'],i,['Switching on rover '+two(i)+'.','ローバー '+two(i)+' の電源を入れます。'],{hold})
  if(r.stalled){const a=unstick(w,i,memo);if(a)return {...a,hold}}
  if(docked(r)||!resting(w,i))return wait(roverName(i)[0]+' is '+(docked(r)?'charging':'on its way')+' ('+Math.round(100*level(i))+'%).',roverName(i)[1]+'が'+(docked(r)?'充電中':'移動中')+'です（'+Math.round(100*level(i))+'%）。',{hold})
  return send('field',[i,{kind:'charge'}],i,[roverName(i)[0]+' goes to the charger.',roverName(i)[1]+'を充電場所へ向かわせます。'],{hold})
 }
}
// Everything that is broken, worst first. `job` is an order for the
// maintenance desk without the helper that will carry it out.
export function faults(w){
 const list=[]
 for(const [i,r] of w.rovers.entries()){
  const target='rover'+i,h=w.health?.[target]
  if(h?.stripped||r.stale)continue
  if(r.coldPack||r.coldBoard)list.push({target,job:{action:'refit'}})
  if(r.damage>0)list.push({target,job:{action:'mend'}})
  if(w.realism.battery&&r.kwh<=.02*capacity(r)&&!docked(r))list.push({target,job:{action:'jump'}})
  if(r.stalled)list.push({target,i})
 }
 for(const [target,h] of Object.entries(w.health||{})){
  if(h.stripped)continue
  for(const [part,p] of Object.entries(h.parts))
   if(p.wear>=1||h.failed===part)list.push({target,job:{action:part==='board'?'replace':'repair',part}})
 }
 return list
}
const partAt=t=>t.startsWith('rover')?roverName(+t.slice(5)):t.startsWith('builder')?['builder '+two(+t.slice(7)),'建設ロボット '+two(+t.slice(7))]:
 ({sieve:['the sieve','ふるい'],furnace:['the furnace','炉'],rack:['the computer','計算機'],core:['the control unit','制御装置'],radiator:['the radiator','放熱板']}[t]||
  (t.startsWith('solar')||t.startsWith('cell')||t.startsWith('tower')?['a solar panel','太陽電池']:['a machine','機械']))
const mend={
 title:['Repair and rescue','故障を直す・動けない車両を助ける'],
 gives:['Finds what has stopped, then sends a free robot with the right spare part.','止まった機械を調べ、手の空いたロボットに合う部品を持たせて直しに行かせます。'],
 facts:w=>[[['Faults now','いまの故障'],String(faults(w).length)],[['Imported parts','輸入部品の在庫'],kg(w.spares)]],
 next(w,memo,ctx){
  const m=w.maintenance
  if(m?.active){
   const helper=m.active.actor.startsWith('rover')?+m.active.actor.slice(5):null
   return wait('Repairing '+partAt(m.active.target)[0]+'.',partAt(m.active.target)[1]+'を直しています。',helper==null?{}:{hold:[helper]})
  }
  if(m?.queue.some(j=>j.at<=w.t))return wait('The repair starts soon.','まもなく修理を始めます。')
  const list=faults(w)
  if(!list.length)return done(memo.fixed?'The repairs are finished.':'Nothing is broken.',memo.fixed?'修理が終わりました。':'故障はありません。')
  // A helper that found no way there is not sent the same way again.
  const no=memo.no??={},last=memo.last
  if(last){
   const e=w.history?.findLast(h=>h.type==='maintenanceBlocked'&&h.id===last.target&&h.actor===last.actor)
   if(e&&e.t>=last.t){no[last.target+last.actor]=true;delete memo.last}
  }
  let reason=''
  for(const f of list){
   if(!f.job){
    const a=mine(w,f.i,ctx)&&unstick(w,f.i,memo)
    if(a)return a
    // It cannot free itself, so another rover pulls it home.
    f.job={action:'tow'}
   }
   // In a narrow place beside the hopper nobody can reach it. Let it drive out.
   const i=f.target.startsWith('rover')?+f.target.slice(5):-1
   if(Object.keys(no).some(k=>k.startsWith(f.target))&&!memo['out'+i]&&i>=0&&resting(w,i)&&mine(w,i,ctx)&&w.rovers[i].kwh>.1*capacity(w.rovers[i]))
    return send('field',[i,{kind:'move',x:2.5+2*(i%4),y:-7.5}],i,[roverName(i)[0]+' drives to open ground for the repair.',roverName(i)[1]+'を修理しやすい広い場所へ出します。'],{mark:'out'+i})
   if(i>=0&&w.rovers[i].goal&&memo['out'+i]&&!w.rovers[i].stalled)return wait(roverName(i)[0]+' drives to open ground.',roverName(i)[1]+'が広い場所へ移動しています。',{hold:[i]})
   for(const actor of actors(w)){
    if(actor===f.target||no[f.target+actor]&&!(memo['out'+i]&&!no['again'+f.target+actor])||actor.startsWith('rover')&&!mine(w,+actor.slice(5),ctx))continue
    const q=maintenanceQuote(w,{...f.job,target:f.target,actor})
    if(!q.err){
     const n=actor.startsWith('rover')?+actor.slice(5):-1
     if(n>=0&&!scheduled(w,actor))return send('configure',[actor,1,'all'],n,['Switching on rover '+two(n)+'.','ローバー '+two(n)+' の電源を入れます。'])
     if(!memo.trial){
      if(memo['out'+i])no['again'+f.target+actor]=true
      memo.last={target:f.target,actor,t:w.t}
     }
     return send('maintain',[{target:f.target,actor,...f.job}],actor.startsWith('rover')?+actor.slice(5):null,
      [partAt(actor)[0]+' repairs '+partAt(f.target)[0]+'.',partAt(actor)[1]+'が'+partAt(f.target)[1]+'を直しに行きます。'],{mark:'fixed'})
    }
    if(q.err==='spares')reason='spares'
    else if(q.err==='busy')reason||='busy'
   }
  }
  if(reason==='spares')return need('The repair needs imported parts.','修理に使う輸入部品が足りません。',['easy:start:bring/spares','Order parts','部品を取り寄せる'])
  if(reason==='busy')return wait('Waiting for a robot that can repair it.','直しに行けるロボットの手が空くのを待っています。')
  return need('No robot here can repair it. Another rover with an arm could.','直しに行けるロボットがいません。腕の付いたローバーがもう1台あれば直せます。',['detail:fleet','See the rovers','ローバーを見る'])
 }
}

// --- Supply ---------------------------------------------------------------
const carrying=w=>w.rovers.some(r=>r.freight||r.service==='haul'||r.loading||r.installing||r.ramp)
// Bring everything that has landed to the base. Null when nothing is left.
function carry(w,memo){
 const mode=w.freightRoute?.mode||(w.fieldControl?'hold':'repeat')
 if(!cargoAshore(w)&&!carrying(w)){
  if(memo.route&&mode==='repeat')return send('haul',['hold'],null,['The cargo is in.','運び込みが終わりました。'])
  return null
 }
 if(mode!=='repeat'&&cargoAshore(w))return send('haul',['repeat'],null,['Sending free rovers for the cargo.','手の空いたローバーに荷物を取りに行かせます。'],{mark:'route'})
 const i=w.rovers.findIndex(r=>r.stalled&&(r.freight||r.goal?.id===-4||r.service==='haul'))
 if(i>=0){const a=unstick(w,i,memo);if(a)return a}
 return wait(carrying(w)?'Bringing the cargo in.':'Waiting for a free rover with an arm.',carrying(w)?'荷物を運んでいます。':'腕の付いたローバーの手が空くのを待っています。')
}
const haul={
 title:['Bring the landed cargo in','着いた荷物を運び込む'],
 gives:['Rovers with nothing else to do drive to the lander and carry the cargo to the base.','手の空いたローバーが着陸船まで行き、荷物を基地へ運びます。'],
 next(w,memo,ctx){
  if(!memo.route&&!cargoAshore(w)&&!carrying(w)&&w.order)return wait('The flight lands in '+span(w.order.left)[0]+'.','補給便はあと'+span(w.order.left)[1]+'で着きます。')
  return carry(w,memo,ctx)||done('There is no cargo left outside.','外に残っている荷物はありません。')
 },
 stop:(w,memo)=>memo.route&&w.freightRoute?.mode==='repeat'?send('haul',['hold'],null,['Cargo trips stop.','荷物の回収を止めます。']):null
}
// What the player can ask for in one press.
export const parcels={
 film:{items:{film:4},name:['4 solar films','太陽電池の膜 4枚'],use:['More power while the Sun is up.','日なたでの発電が増えます。']},
 spares:{items:{spares:1},name:['Spare parts, 120 kg','交換部品 120 kg'],use:['For repairs and for building rovers.','修理と、ローバーの組み立てに使います。']},
 rover:{items:{rover:1},name:['1 rover','ローバー 1台'],use:['Drives off the lander by itself.','着陸船から自分で降りてきます。']},
 battery:{items:{battery:1},name:['1 battery, 20 kWh','蓄電池 1台（20 kWh）'],use:['Keeps the base going at night.','夜の電力を増やします。']},
 solar:{items:{solar:1},name:['1 solar panel','太陽電池パネル 1枚'],use:['A sturdy panel for the lander.','着陸船に付ける丈夫なパネルです。']},
 reactor:{items:{reactor:1},name:['1 reactor, 10 kW','原子炉 1基（10 kW）'],use:['Power day and night.','昼も夜も発電します。']},
 builder:{items:{builder:1},name:['1 builder robot','建設ロボット 1台'],use:['Building goes faster.','組み立てが速くなります。']},
 water:{items:{earthWater:2},name:['Water, 20 kg','水 20 kg'],use:['For people and for damp air in the rooms.','人の生活と、部屋の湿度に使います。']},
 home:{name:['The parts for five rooms','5部屋分の部品'],use:['Rooms, doors, patches, water and an oxygen plant.','部屋・扉・補修材・水と、酸素の装置です。'],pack:homeKit},
 oxygen:{items:{extractor:1,tank:1},name:['1 oxygen plant with a tank','酸素の装置とタンク 一式'],use:['Takes oxygen out of sieved soil.','ふるった砂から酸素を取り出します。']},
 basics:{name:['The missing base equipment','足りない基地の設備'],use:['Everything needed to sort soil and build.','砂を分けて組み立てるのに必要な物一式です。'],
  pack:w=>Object.fromEntries(['sieve','furnace','rails','starter','builder','parts'].filter(k=>k==='builder'?w.equipment.builder<=w.lost.length:!w.equipment[k]).map(k=>[k,1]))}
}
// `for-…` asks for whatever is missing to make one part.
export const parcel=id=>id.startsWith('for-')?goodsName(id.slice(4))&&{name:goodsName(id.slice(4)).map((s,i)=>i?s+'に必要な物一式':'the parts for: '+s),
 pack:w=>kitFor(w,id.slice(4))}:Object.hasOwn(parcels,id)?parcels[id]:null
const packed=(w,id)=>{
 const p=parcel(id),items={...(p.pack?.(w)||p.items)}
 // An oxygen plant that is already here needs no second one.
 if(id==='oxygen')for(const k in items)if(w.equipment[k])delete items[k]
 return items
}
// The cheapest flight that can carry it.
export function flight(w,id){
 const items=packed(w,id)
 if(!Object.keys(items).length)return {err:'have'}
 const spec=items.rover?[roverSpec()]:undefined
 const list=['small','medium','large'].map(tier=>({tier,items,spec,...shippingQuote(w,tier,items,null,spec)}))
 const ok=list.filter(q=>!q.err).sort((a,b)=>a.total-b.total)[0]
 return ok||list.find(q=>q.err==='fund')||list.find(q=>!['mass','volume'].includes(q.err))||list.at(-1)
}
const why={
 fund:['There is not enough money.','資金が足りません。',['contracts','See the jobs that pay','稼げる仕事を見る']],
 busy:['Another flight is on its way. Order again after it lands.','別の補給便が飛んでいます。着陸してから注文できます。'],
 mounts:['There is no room left to install it.','もう取り付ける場所がありません。'],
 have:['The base has everything already.','必要な設備はもうそろっています。']
}
const bring={
 title:['Order from Earth','地球から取り寄せる'],
 gives:['Books the cheapest flight and carries the cargo in after it lands.','いちばん安い便で注文し、着いたらローバーが運び込みます。'],
 next(w,memo,ctx){
  const p=parcel(memo.arg)
  if(!p)return done('','')
  if(!memo.ordered){
   if(w.order&&!memo.trial)return wait('Waiting for the earlier flight to land.','先に注文した便の着陸を待っています。')
   const q=flight(w,memo.arg)
   if(q.err==='fund')return need('This costs '+Math.ceil(q.total)+' Cr. There is not enough money.','費用は '+Math.ceil(q.total)+' Cr です。資金が足りません。',why.fund[2],{quote:q})
   if(q.err){const [en,ja,fix]=why[q.err]||['This cannot be ordered now.','いまは注文できません。',['detail:supply','Open the order sheet','注文画面を開く']];return need(en,ja,fix,{quote:q})}
   return send('order',[q.tier,q.items,null,null,q.spec],null,['Ordered: '+p.name[0]+'.','注文しました：'+p.name[1]+'。'],{mark:'ordered',quote:q})
  }
  // A later flight is not ours. Bring in what this one has landed.
  const own=w.order&&Object.keys(packed(w,memo.arg)).some(k=>w.order.items?.[k])
  if(own&&!memo.down)return wait('The flight lands in '+span(w.order.left)[0]+'.','補給便はあと'+span(w.order.left)[1]+'で着きます。')
  memo.down=true
  return carry(w,memo,ctx)||done('Delivered: '+p.name[0]+'.','届きました：'+p.name[1]+'。')
 },
 stop:haul.stop
}

// --- Port and driver ------------------------------------------------------
const site={
 feed:null,
 site:['Something is in the way of the landing pad.','着陸場をふさいでいる物があります。'],
 steep:['The ground there is too steep.','その場所は傾きが大きすぎます。'],
 payload:['The rover is too small to carry the paving tiles.','ローバーが小さく、舗装材を運べません。'],
 furnace:['Paving needs the furnace.','舗装には炉が必要です。']
}
// Pave, or repair, the landing pad beside the base.
function pave(w,memo,ctx){
 const p=w.port,i=leadIndex(w)
 if(p.work)return wait(p.work.phase==='print'?'Sintering the tiles.':'Laying the tiles.',p.work.phase==='print'?'舗装材を焼いています。':'舗装材を敷いています。',p.work.phase==='print'?{}:{hold:[i]})
 if(p.ready){
  const busy=leadReady(w,memo,ctx,i)
  return busy||send('service',['lay',null],i,['Laying the tiles.','舗装材を敷きます。'],{hold:[i]})
 }
 const err=serviceQuote(w,'pave')
 if(err==='feed'||w.feed<SERVICE.paving)return feed(w,memo,ctx,SERVICE.paving)||wait('Waiting for material.','材料を待っています。')
 if(err==='busy')return working(w,ctx)||wait('Waiting for the furnace.','炉が空くのを待っています。')
 if(err)return need(...(site[err]||['The pad cannot be paved now.','いまは着陸場を舗装できません。']),['detail:spaceport','Open the spaceport','宇宙港を開く'])
 return send('service',['pave',null],null,['Making the paving tiles.','舗装材を焼きます。'])
}
const paved=p=>p.paved&&!p.damage
const pad={
 title:['Pave the landing pad','着陸場を舗装する'],
 gives:['Makes tiles from soil and lays them beside the base. Visitors can only land on a paved pad.','砂から舗装材を焼き、基地の横に敷きます。舗装した場所にだけ、よその探査機が降りられます。'],
 facts:w=>[[['Material needed','必要な材料'],kg(SERVICE.paving)+' / '+kg(w.feed)]],
 next:(w,memo,ctx)=>paved(w.port)?done('The landing pad is ready.','着陸場ができています。'):pave(w,memo,ctx)
}
const visitor={
 title:['Host a visiting lander','よその探査機を迎えて稼ぐ'],
 gives:['Books a visitor, refuels it with 50 kg of oxygen and sees it off. You are paid for the oxygen, power and data.','着陸を受け入れ、酸素 50 kg を補給して送り出します。酸素・電力・通信の料金が入ります。'],
 facts:w=>[[['Oxygen in stock','酸素の在庫'],w.oxygen.toFixed(1)+' / '+SERVICE.sale+' kg']],
 next(w,memo,ctx){
  const p=w.port,g=p.guest,i=leadIndex(w)
  if(!g){
   if(memo.sold)return done('The visitor has left. The fees are paid.','探査機が飛び立ちました。料金は受け取り済みです。')
   if(!paved(p))return pave(w,memo,ctx)
   const err=serviceQuote(w,'book')
   if(err==='clear')return move(w,ctx,p)
   if(err)return need(...(site[err]||['No visitor can land now.','いまは受け入れられません。']),['detail:spaceport','Open the spaceport','宇宙港を開く'])
   return send('service',['book',null],null,['Booking a visitor.','探査機の受け入れを予約します。'])
  }
  if(g.crew)return wait('A crew ship is on the pad.','人を乗せた船が着陸場にいます。')
  if(g.departure){memo.sold=true;return wait('The visitor is leaving.','探査機が飛び立っています。')}
  if(!landedGuest(w))return move(w,ctx,p,true)||wait('The visitor lands in '+span(g.left)[0]+'.','探査機はあと'+span(g.left)[1]+'で着陸します。')
  if(p.work)return wait('Handling the oxygen line.','酸素の配管を扱っています。',{hold:[i]})
  if(g.oxygen>=SERVICE.sale){
   if(!g.connected){
    const err=serviceQuote(w,'depart')
    if(err==='clear')return move(w,ctx,p)
    return err?wait('Preparing the departure.','出発の準備をしています。'):send('service',['depart',null],null,['The visitor may leave.','探査機を送り出します。'],{mark:'sold'})
   }
   return leadReady(w,memo,ctx,i)||send('service',['disconnect',null],i,['Taking the oxygen line off.','酸素の配管を外します。'],{hold:[i]})
  }
  if(!g.connected){
   if(!w.equipment.cable)return need('The base has no service line.','補給用の配管がありません。',['item:cable','Order from Earth','地球から取り寄せる'])
   return leadReady(w,memo,ctx,i)||send('service',['connect',null],i,['Connecting the oxygen line.','酸素の配管をつなぎます。'],{hold:[i]})
  }
  if(p.pumping)return wait('Refuelling ('+g.oxygen.toFixed(0)+' of '+SERVICE.sale+' kg).','酸素を補給しています（'+g.oxygen.toFixed(0)+' / '+SERVICE.sale+' kg）。')
  if(serviceQuote(w,'sell'))return need('There is no oxygen to sell. The visitor waits.','売れる酸素がありません。探査機は待っています。',['easy:start:oxygen','Make oxygen','酸素を作る'])
  return send('service',['sell',null],null,['Starting the pump.','酸素を送り始めます。'])
 }
}
// Drive rovers off a pad.
function move(w,ctx,p,quiet){
 const i=w.rovers.findIndex(r=>Math.hypot(r.x-p.x,r.y-p.y)<2.6)
 if(i<0)return null
 if(!resting(w,i)||!mine(w,i,ctx))return quiet?null:wait('Waiting for a rover to leave the pad.','ローバーが着陸場から離れるのを待っています。')
 const r=w.rovers[i],a=Math.atan2(r.y-p.y,r.x-p.x)
 return send('field',[i,{kind:'move',x:p.x+4.5*Math.cos(a),y:p.y+4.5*Math.sin(a)}],i,[roverName(i)[0]+' leaves the pad.',roverName(i)[1]+'を着陸場から離します。'])
}
const testShot={kg:10,cargo:'feed',target:'test'}
const shot={
 title:['Fire a test shot','試し撃ちをする'],
 gives:['Speeds 10 kg of sintered material up on the rail and brakes it again. The cargo stays on the cart and comes back.','材料 10 kg を台車に載せて加速し、止めます。荷物は飛ばず、台車と一緒に戻ります。'],
 next(w,memo){
  const d=w.driver
  if(!d?.length)return need('There is no mass driver yet.','マスドライバーがまだありません。',['driverMap','Choose where to build it','建てる場所を選ぶ'])
  if(d.shot?.phase==='load'&&d.shot.who==null)return wait('Waiting for a builder robot to load the cargo.','荷物を積む建設ロボットの手が空くのを待っています。')
  if(d.shot)return wait({cask:'Firing a shell for the cargo.',load:'A builder robot is loading the cargo.',charge:'Charging the coils.',hold:'Ready to fire.'}[d.shot.phase]||'On the rail.',{cask:'荷物を入れる容器を焼いています。',load:'建設ロボットが荷物を積み込んでいます。',charge:'コイルに充電しています。',hold:'発射を待っています。'}[d.shot.phase]||'レールの上を走っています。')
  if(memo.fired)return done('The test is over and the cargo is back. For a real shot, first send a net from the detailed side.','試し撃ちが終わり、荷物が戻りました。実際に飛ばすには、詳細操作で先に受け取りの網を送ります。')
  const q=shotPlan(w,testShot)
  if(q.err==='builder')return need('A builder robot has to load the cargo.','荷物を積む建設ロボットが必要です。',['easy:start:bring/builder','Order from Earth','地球から取り寄せる'])
  if(q.err)return need('The driver cannot fire now.','いまは発射できません。',['detail:driver','See the details','詳細を見る'])
  return send('driver',['fire',testShot],null,['Loading the test shot.','試し撃ちの準備を始めます。'],{mark:'fired'})
 }
}
// Soil from the shaded crater nearby holds a little ice. The rover digs round
// the middle of the crater, where the share is highest, and drives home full.
const iceLoads=3
const icePoint=n=>({x:NEAR_ICE.x+1.6*Math.cos(2.4*n),y:NEAR_ICE.y+1.6*Math.sin(2.4*n)})
const ice={
 title:['Fetch ice from the shade','日陰の氷を取りに行く'],
 gives:['A rover digs in the shaded crater 26 m from the base and brings '+iceLoads+' loads to the hopper.','ローバーが基地から 26 m の日陰のクレーターで掘り、氷の混じった砂を'+iceLoads+'回運びます。'],
 facts:w=>[[['Ice / water in stock','氷 / 水の在庫'],w.ice.toFixed(2)+' / '+w.water.toFixed(2)+' kg']],
 next(w,memo,ctx){
  const able=w.rovers.map((r,i)=>i).filter(i=>fit(w,i)&&vehicle(w.rovers[i]).width)
  let i=memo.who
  if(!able.includes(i)){
   i=able.filter(i=>mine(w,i,ctx)&&resting(w,i)).sort((a,b)=>scheduled(w,'rover'+b)-scheduled(w,'rover'+a)||w.rovers[b].kwh-w.rovers[a].kwh)[0]
   if(i==null)return able.length?wait('Waiting for a free rover.','ローバーの手が空くのを待っています。',{hold:able.slice(0,1)}):
    need('No rover can dig now.','いま掘れるローバーがありません。',['easy:start:mend','Repair the rovers','ローバーを直す'])
   memo.who=i
  }
  const hold=[i],r=w.rovers[i],m=vehicle(r),name=roverName(i)
  if(memo.full&&!r.load&&!r.unloading&&!r.tipping){memo.full=false;memo.loads=(memo.loads||0)+1}
  if((memo.loads||0)>=iceLoads)return done('The ice is at the base.','氷の混じった砂を運び終えました。')
  if(!mine(w,i,ctx))return wait('Waiting for '+name[0]+'.',name[1]+'の手が空くのを待っています。',{hold})
  if(!scheduled(w,'rover'+i))return send('configure',['rover'+i,1,'all'],i,['Switching on '+name[0]+'.',name[1]+'の電源を入れます。'],{hold})
  if(r.stalled)return unstick(w,i,memo)||need(name[0]+' cannot move on.',name[1]+'が動けません。',['easy:start:mend','Help the rover','助ける'],{hold})
  if(r.unloading||r.tipping||r.aligning)return wait('Unloading at the hopper.','ホッパーに砂を降ろしています。',{hold})
  if(!resting(w,i))return wait(r.load&&r.goal?name[0]+' is on its way with '+kg(r.load)+'.':name[0]+' is at work in the crater.',
   r.load&&r.goal?name[1]+'が '+kg(r.load)+' を積んで走っています。':name[1]+'がクレーターで作業しています。',{hold})
  if(low(r)||docked(r)&&r.kwh<.6*capacity(r)&&!r.load)return docked(r)?wait('Charging '+name[0]+' before the trip.','出発の前に'+name[1]+'を充電しています。',{hold}):
   send('field',[i,{kind:'charge'}],i,[name[0]+' goes back to charge.',name[1]+'を充電に戻します。'],{hold})
  const cuts=memo.cuts||0
  if(r.load>=.45*m.cap||r.load>1&&cuts%8===7)return send('target',[i,'dock'],i,[name[0]+' brings '+kg(r.load)+' to the hopper.',name[1]+'が '+kg(r.load)+' をホッパーへ運びます。'],{hold,mark:'full'})
  if(cuts>60)return need('The ground in the crater is too hard for this rover.','クレーターの地面を掘りきれません。',['detail:polar','See the ice page','採氷の画面を見る'],{hold})
  return send('field',[i,{kind:'dig',...icePoint(cuts)}],i,[name[0]+' digs in the shaded crater.',name[1]+'が日陰のクレーターを掘ります。'],{hold,count:'cuts'})
 }
}
export const base={soil,ice,charge,mend,haul,frames,film,rover,power,reactor,night,dayall,bring,pad,visitor,shot}
