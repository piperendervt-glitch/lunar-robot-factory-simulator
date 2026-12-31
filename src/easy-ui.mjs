// The simple screens. Each lists whole jobs, one button each, and Earth Control
// works through them (easy.mjs). The detailed screen of the same subject is a
// window of its own with every control. Both act on the same base by the same
// orders, and one link leads from each to the other.
import {context,look,prepare,runsOf,taskOf} from './easy.mjs'
import {flight,parcel} from './easy-base.mjs'
import {trips} from './easy-ryugu.mjs'
import {fold,overview} from './panel.mjs'
import {itemName} from './manifest.mjs'
import {rule} from './power.mjs'
import {docked} from './realism.mjs'
import {span} from './easy-kit.mjs'
import {warpButtons} from './ryugu-clock.mjs'
import {DAY} from './ryugu-orbit.mjs'

const kg=x=>Math.round(x).toLocaleString('en-US')+' kg'
const about=([en,ja])=>['about '+en,'約 '+ja]
const both=(...list)=>list.filter(Boolean)
const people=w=>w.crew?.people.length||w.crew?.flight||w.crew?.transfer
const home=w=>w.habitats?.some(h=>h.kind==='lock')
const mission=w=>w.ryuguReport?.mission
const flying=w=>mission(w)&&!['lost','home','missed'].includes(mission(w).phase)
const pod=w=>w.ryuguLog?.landings?.some(p=>p.stored==null)
const guided=w=>runsOf(w).some(r=>/^(trip\/|ryTrip$)/.test(r.id))

// What each window offers. `tasks` are shown at once, `more` under a fold.
export const pages={
 production:{icon:'lab',name:['Soil and parts','砂と部品を作る'],about:['Dig, sort and make parts from soil.','砂を集めて、材料や部品にします。'],
  tasks:()=>['soil','make/plate','make/cable','make/beam','oxygen'],more:()=>['make/pv','make/lRover','make/lBuilder','ice'],
  state:w=>[[['Soil waiting','ふるい待ちの砂'],kg(w.raw)],[['Sinter feed','建設の材料（焼結材）'],kg(w.feed)],[['Oxygen','酸素'],w.oxygen.toFixed(1)+' kg']]},
 catalog:{icon:'build',name:['Build the base','基地を広げる'],about:['Frames, rovers, rooms and a landing pad.','土台・ローバー・部屋・着陸場を造ります。'],
  tasks:()=>['frames','film','rover','pad','settle'],more:()=>['reactor'],
  state:w=>[[['Frames','土台'],w.cells.length+' / 180'],[['Sinter feed','建設の材料（焼結材）'],kg(w.feed)],[['Imported parts','交換部品'],kg(w.spares)]]},
 power:{icon:'power',name:['Power','電力'],about:['More power, and rest at night.','発電を増やし、夜の電池を守ります。'],
  tasks:w=>['power',nights(w)?'dayall':'night','charge'],more:()=>['film','reactor','bring/film','bring/battery','bring/reactor'],
  state:(w,bus)=>[[['Making','発電'],bus.gen.toFixed(1)+' kW'],[['Using','消費'],bus.draw.toFixed(1)+' kW'],[['Battery','蓄電'],w.store.toFixed(1)+' / '+bus.cap+' kWh']]},
 fleet:{icon:'bot',name:['Rovers and repairs','ローバーと修理'],about:['Work, charging, repairs and cargo.','作業・充電・修理・荷物運びです。'],
  tasks:()=>['soil','charge','mend','haul','rover'],more:()=>['ice','make/lRover','bring/rover','bring/spares'],
  state:w=>[[['Rovers','ローバー'],w.rovers.length+''],[['At the charger','充電中'],w.rovers.filter(docked).length+''],[['Imported parts','交換部品'],kg(w.spares)]]},
 supply:{icon:'feed',name:['Order from Earth','地球から取り寄せる'],about:['The cheapest flight brings what you choose.','選んだ物を、いちばん安い便で運びます。'],
  tasks:w=>w.order?both(...active(w,'bring/'),'haul'):['bring/basics','bring/spares','bring/film','bring/rover','bring/battery'].filter(id=>id!=='bring/basics'||flight(w,'basics').err!=='have'),
  more:w=>w.order?[]:['bring/reactor','bring/solar','bring/builder','bring/water','bring/oxygen','bring/home'],
  state:(w,_,ui)=>[[['Balance','資金'],ui.credits(w.credits)],w.order?[['Supply flight lands in','補給便の着陸まで'],about(span(w.order.left))]:[['On its way','飛行中の補給便'],ui.D('none','なし')]],
  note:w=>w.order&&['You can order again after this flight has landed.','次の注文は、この便が着陸してからできます。']},
 spaceport:{icon:'cr',name:['Earn money','お金を稼ぐ'],about:['Refuel visiting landers with your oxygen.','よその探査機を迎え、酸素を売ります。'],
  tasks:()=>['pad','oxygen','visitor'],
  state:(w,_,ui)=>[[['Balance','資金'],ui.credits(w.credits)],[['Oxygen','酸素'],w.oxygen.toFixed(1)+' kg']],
  links:[['contracts','Jobs from Earth that pay','地球の契約一覧を見る']]},
 people:{icon:'home',name:['People','人が住めるようにする'],about:['Build rooms and invite two people.','部屋を建てて、住む人を迎えます。'],
  tasks:w=>both(!home(w)&&'settle',home(w)&&'rooms','invite',people(w)&&'refuge',people(w)&&'farewell'),more:w=>both(home(w)&&'settle','bring/home','bring/water'),
  state:w=>[[['Rooms','部屋'],(w.habitats?.length||0)+''],[['People','住む人'],(w.crew?.people.length||0)+'']]},
 ryugu:{icon:'sky',name:['Go to Ryugu','リュウグウへ行く'],about:['Fly to the asteroid and bring samples home.','小惑星へ飛び、試料を月へ持ち帰ります。'],
  tasks:w=>guided(w)?active(w,'trip/','ryTrip'):!flying(w)?both(pod(w)&&'ryPod',...trips.map(k=>'trip/'+k)):
   both('ryTrip',...active(w,'rySample','ryHome')),
  more:w=>!guided(w)&&flying(w)&&mission(w).phase==='surface'?['rySample','ryHome']:[],moreName:['One step at a time','1つずつ任せる'],
  state:voyage,warp:true},
 polar:{icon:'goal',name:['Ice','氷を集める'],about:['Fetch ice from the shaded crater.','日陰のクレーターから運びます。'],small:true,
  tasks:()=>['ice','haul'],state:w=>[[['Ice','氷'],w.ice.toFixed(2)+' kg'],[['Water','水'],w.water.toFixed(2)+' kg']]},
 driver:{icon:'go',name:['Mass driver','マスドライバー'],about:['Fire a test shot on the rail.','レールの上で試し撃ちをします。'],small:true,
  tasks:()=>['shot'],state:w=>[[['Mass driver','マスドライバー'],w.driver?['built','完成']:['not built yet','まだありません']]]},
 fission:{icon:'power',name:['Reactor','原子炉'],small:true,tasks:()=>['reactor'],more:()=>['bring/reactor','night'],
  state:(w,bus)=>[[['Making','発電'],bus.gen.toFixed(1)+' kW'],[['Using','消費'],bus.draw.toFixed(1)+' kW']]},
 industry:{icon:'lab',name:['Oxygen','酸素'],small:true,tasks:()=>['oxygen','ice'],more:()=>['bring/oxygen'],
  state:w=>[[['Oxygen','酸素'],w.oxygen.toFixed(1)+' kg'],[['Ice','氷'],w.ice.toFixed(2)+' kg'],[['Water','水'],w.water.toFixed(2)+' kg']]},
 station:{icon:'bot',name:['Service','保守'],small:true,tasks:()=>['mend','charge'],more:()=>['bring/spares'],
  state:w=>[[['Imported parts','交換部品'],kg(w.spares)]]},
 earth:{icon:'earth',name:['Earth','地球'],small:true,tasks:()=>['haul','bring/spares','bring/film','visitor'],
  state:(w,_,ui)=>pages.supply.state(w,_,ui),
  links:[['easy:open:supply','Order other things','ほかの物を取り寄せる'],['easy:open:ryugu','Go to Ryugu','リュウグウへ行く'],['contracts','Jobs from Earth that pay','地球の契約一覧']]},
 ops:{hub:true},easy:{hub:true}
}
const nights=w=>['sieve','furnace'].some(k=>rule(w,k).when==='day')
const active=(w,...starts)=>runsOf(w).map(r=>r.id).filter(id=>starts.some(s=>id.startsWith(s)))
const stages={preparing:['Getting ready to launch','打ち上げの準備中'],out:['Flying to Ryugu','リュウグウへ飛行中'],surface:['At Ryugu','リュウグウで作業中'],
 back:['Flying to the Moon','月へ飛行中'],home:['Landed on the Moon','月に到着'],lost:['Lost','機体を失いました'],missed:['Missed its launch date','打ち上げに間に合いませんでした']}
function voyage(w,_,ui){
 const m=mission(w)
 if(!m)return [[['Expedition','遠征'],['none yet','まだありません']],[['Balance','資金'],ui.credits(w.credits)]]
 const s=m.phase==='surface'&&m.surface
 return [[['Expedition','遠征'],stages[m.phase]||m.phase],...(s?[[['Sample collected','採った試料'],s.cargo.toFixed(2)+' kg'],[['Battery','電池'],Math.round(s.battery/3600)+' Wh']]:[])]
}
// Windows that show the same subject share one page.
export const pageOf=(k,ryugu)=>k==='earth'&&ryugu?'ryugu':({driverMap:'driver',port:'spaceport',safety:'people',suits:'people',groundMap:'groundMap'})[k]||(Object.hasOwn(pages,k)&&k!=='easy'?k:'')

const text=(ui,s)=>Array.isArray(s)?ui.D(...s):s
const titleOf=id=>{
 const [kind,arg]=id.split('/'),task=taskOf(id),p=kind==='bring'&&parcel(arg)
 return p?p.name:!task?id:typeof task.title==='function'?task.title(arg):task.title
}
const aim=id=>{
 const [kind,arg]=id.split('/'),task=taskOf(id),p=kind==='bring'&&parcel(arg)
 return p?.use||(typeof task.gives==='function'?task.gives(arg):task.gives)
}
export const taskTitle=(id,ui)=>text(ui,titleOf(id))
const day=t=>Math.round(t/DAY).toLocaleString('en-US')

// Figures the player needs before pressing the button.
function facts(w,id,plan,ui){
 const {D}=ui,[kind,arg]=id.split('/'),a=plan.why||plan.answer,list=[...(taskOf(id).facts?.(w)||[])]
 if(kind==='bring'){
  const q=flight(w,arg)
  if(q.items)list.push([['Cargo','荷物'],short(Object.entries(q.items).map(([k,n])=>itemName(k,ui.ja)+(n>1?' ×'+n:'')),ui)])
 }
 if(kind==='make'&&a.plan&&!a.plan.odd)list.push([['Steps','工程'],a.plan.steps.length+''],[['Working time','作業時間'],about(span(a.plan.seconds))])
 const t=a.trip
 if(t)list.push([['Launch','打ち上げ'],D('day ','')+day(t.leg.start)+D(' (in ',' 日目（あと ')+day(t.leg.start-w.t)+D(' days)',' 日）')],[['Back on the Moon','月に戻る'],D('day ','')+day(t.back.leg.end)+D(' (in ',' 日目（あと ')+day(t.back.leg.end-w.t)+D(' days)',' 日）')],[['Sample','持ち帰る試料'],D('about ','約 ')+t.cargo.toFixed(1)+' kg'])
 return list
}
const short=(list,ui)=>list.slice(0,3).join(ui.D(', ','、'))+(list.length>3?ui.D(' and '+(list.length-3)+' more',' ほか '+(list.length-3)+' 点'):'')
const row=(list,ui)=>list.length?'<div class="easyFacts">'+list.map(([label,value])=>'<span>'+text(ui,label)+' <b>'+text(ui,value)+'</b></span>').join('')+'</div>':''

function runCard(w,run,ui){
 const {D,button}=ui,key=run.fix?.[0],cure=key?.startsWith('easy:start:')&&key.slice(11)
 // The cause may already be in hand.
 const helper=cure&&runsOf(w).find(r=>r.id===cure)
 const line=helper?D('Waiting for “'+text(ui,titleOf(cure))+'”.','「'+text(ui,titleOf(cure))+'」が終わるのを待っています。'):
  run.say?text(ui,run.say):D('Starts as soon as time runs.','時間を進めると始まります。')
 const stuck=run.need&&!helper
 return '<article class="easyCard on'+(stuck?' need':'')+'" data-task="'+run.id+'"><header><b>'+taskTitle(run.id,ui)+'</b><i>'+(stuck?D('Needs you','確認が必要'):D('Under way','進行中'))+'</i></header>'+
  '<p class="easyNow">'+line+(run.trouble&&run.refusals>1?'<small>'+D('Refused: ','断られました：')+ui.txt(run.trouble)+D('. Trying again later.','。間をおいてもう一度試します。')+'</small>':'')+'</p>'+
  '<div class="easyDo">'+(stuck&&key?button(key,D(run.fix[1],run.fix[2])+price(cure&&prepare(w,cure).cost,ui),'hot'):'')+button('easy:stop:'+run.id,D('Stop','やめる'))+'</div></article>'
}
const price=(cost,ui)=>cost?ui.D(' · ',' ・ ')+ui.credits(cost):''
function card(w,id,ctx,ui){
 const run=runsOf(w).find(r=>r.id===id)
 if(run)return runCard(w,run,ui)
 const {D,button}=ui,plan=prepare(w,id,ctx),{answer,blocked}=plan
 const idle=answer.done&&plan.ids.length===1
 const before=plan.ids.slice(0,-1).filter(k=>!runsOf(w).some(r=>r.id===k))
 const status=blocked?'<p class="easyWhy">'+(plan.why?text(ui,plan.why.say)+' ':'')+text(ui,blocked.say)+'</p>':idle?'<p class="easyIdle">'+text(ui,answer.say)+'</p>':
  before.length?'<p class="easyFirst">'+D('First: ','先に行うこと：')+before.map(k=>taskTitle(k,ui)).join(D(', then ',' → '))+'</p>':''
 const press=blocked?blocked.fix?button(blocked.fix[0],D(blocked.fix[1],blocked.fix[2])):'':idle?'':
  button('easy:start:'+id,(id.startsWith('bring/')?D('Order and bring it in','注文して運び込む'):D('Leave it to us','おまかせで始める'))+price(plan.cost,ui),'hot')
 return '<article class="easyCard'+(idle?' idle':blocked?' blocked':'')+'" data-task="'+id+'"><header><b>'+taskTitle(id,ui)+'</b></header><p>'+text(ui,aim(id))+'</p>'+
  row(facts(w,id,plan,ui),ui)+status+(press?'<div class="easyDo">'+press+'</div>':'')+'</article>'
}
const cards=(w,ids,ctx,ui)=>'<div class="easyCards">'+ids.map(id=>card(w,id,ctx,ui)).join('')+'</div>'

// The link to the other screen of the same subject.
export const turnTo=(face,{D,button,ico})=>face==='easy'?button('easy:face:detail',D('Detailed screen','詳細画面へ')+ico('go'),'turnTo',false,D('Every control and figure, set by yourself','数値や手順を、自分で細かく決める画面')):
 button('easy:face:easy',ico('bot')+D('Simple screen','かんたん画面へ'),'turnTo',false,D('Choose a job, Earth Control gives the orders','やりたいことを選ぶと、管制室が進める画面'))

// The easy face of one window.
export function easyDesk(w,page,ui,more={}){
 const p=pages[page]
 if(p.hub)return easyHub(w,ui)
 const {D,button}=ui,ctx=context(w,more),ids=p.tasks(w),extra=(p.more?.(w)||[]).filter(id=>!ids.includes(id))
 const mineRuns=runsOf(w).filter(r=>!ids.includes(r.id)&&!extra.includes(r.id))
 const running=extra.filter(id=>runsOf(w).some(r=>r.id===id)),rest=extra.filter(id=>!running.includes(id))
 const note=p.note?.(w)
 return overview(row(p.state(w,ctx.bus,ui),ui)+(note?'<small>'+text(ui,note)+'</small>':''))+
  cards(w,[...ids,...running],ctx,ui)+(p.warp&&flying(w)?warpButtons(w,ui):'')+
  (p.links?'<div class="mainActions">'+p.links.map(([key,en,jp])=>button(key,D(en,jp))).join('')+'</div>':'')+
  fold('easyMore',(p.moreName?text(ui,p.moreName):D('More jobs','ほかの作業'))+'（'+rest.length+'）',rest.length?cards(w,rest,ctx,ui):'')+
  (mineRuns.length?'<p class="easyElse">'+D('Also under way: ','ほかに進行中：')+mineRuns.map(r=>taskTitle(r.id,ui)).join(D(', ','、'))+' '+button('easy',D('See all','すべて見る'))+'</p>':'')
}
const busyPage=(w,p)=>{const ids=[...p.tasks(w),...(p.more?.(w)||[])];return runsOf(w).filter(r=>ids.includes(r.id)).length}
// Everything in one place: what is running, and where to start something.
export function easyHub(w,ui){
 const {D,button,ico}=ui,runs=runsOf(w),last=w.operator?.easy?.last||[]
 const tile=([k,p])=>{
  const n=busyPage(w,p)
  return button('easy:open:'+k,ico(p.icon)+'<span><b>'+text(ui,p.name)+'</b><small>'+(p.about?text(ui,p.about):'')+'</small></span>'+(n?'<i>'+D(n+' running',n+' 件 進行中')+'</i>':''),n?'busy':'')
 }
 const list=Object.entries(pages).filter(([,p])=>!p.hub&&p.about)
 list.push(['groundMap',{icon:'goal',name:['Survey the ground','地面を測る'],
  about:['Map an area and put up a watchtower.','ミミズ型で地図を作り、塔で見張ります。'],tasks:()=>[]}])
 return '<p>'+D('Choose what you want. Earth Control gives the orders one after another. They use the same material, power, time and money as your own orders, and you can stop at any time.',
  'やりたいことを選ぶと、管制室が必要な指示を順番に出します。使う材料・電力・時間・お金は、自分で操作したときと同じです。いつでもやめられます。')+'</p>'+
  (runs.length?'<h3>'+D('Under way','進行中')+'</h3><div class="easyCards">'+runs.map(r=>runCard(w,r,ui)).join('')+'</div>':'')+
  '<h3>'+D('What would you like to do?','やりたいことを選ぶ')+'</h3><div class="easyTiles">'+list.map(tile).join('')+'</div>'+
  '<p class="easyElse">'+D('To see every machine and figure yourself: ','設備や数値を自分で細かく見る時：')+button('detail:ops',D('List of detailed screens','詳細画面の一覧')+ico('go'))+'</p>'+
  fold('easyDone',D('Finished lately','最近終わったこと'),last.length?last.map(r=>'<p class="easyPast">'+(r.ok?'✓ ':'× ')+'<b>'+taskTitle(r.id,ui)+'</b> '+ui.elapsed(r.t)+(r.say?'<br><small>'+text(ui,r.say)+'</small>':'')+'</p>').join(''):'')
}
// On the main screen while a job runs, with its latest line.
export function easyChip(w,{D,button,ico,...ui}){
 const runs=runsOf(w),run=runs.find(r=>r.need)||runs[0]
 if(!run)return ''
 return button('easy',ico('bot')+'<span><b>'+D('Leave it to us','おまかせ')+' · '+taskTitle(run.id,{D,...ui})+(runs.length>1?D(' +',' ほか ')+(runs.length-1)+D('',' 件'):'')+'</b><small>'+
  (run.say?D(...run.say):D('Starts as soon as time runs.','時間を進めると始まります。'))+'</small></span>','easyChip on'+(run.need?' need':''))
}
// A machine or a rover that is selected offers the job it belongs to.
export function easyFor(w,subject,{D,button,...ui}){
 const ids=/^rover\d/.test(subject)?['soil','charge','mend']:({hopper:['soil'],sieve:['soil'],furnace:['frames'],builder:['frames'],battery:['power'],solar:['power'],reactor:['power'],extractor:['oxygen'],tank:['oxygen']})[subject]||[]
 const list=ids.filter(id=>runsOf(w).some(r=>r.id===id)||!look(w,id).done)
 return list.length?'<div class="easyRow"><small>'+D('Leave it to us','おまかせ')+'</small>'+list.map(id=>{
  const on=runsOf(w).some(r=>r.id===id)
  return button('easy:'+(on?'stop:':'start:')+id,(on?D('Stop: ','やめる：'):'')+taskTitle(id,{D,...ui}),on?'sel':'')}).join('')+'</div>':''
}
