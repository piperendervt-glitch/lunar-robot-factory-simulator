import {PILLAR,WORM} from './mapping-spec.mjs'
import {coverage,reach} from './mapping-record.mjs'
import {hanging,wormWatts,wormPack} from './worm.mjs'
import {lanePlan} from './mapping-route.mjs'
import {DISCHARGE_EFF} from './rover.mjs'

// Planning assumes a full train on level sand. The map cannot tell us
// about detours or the need for spikes on ground we have yet to see.
const speed=WORM.speed*3600
export function estimate(area,n){
 const plan=lanePlan(area,n,WORM.lane),watts=33.3
 const longest=Math.max(0,...plan.metres),total=plan.metres.reduce((a,b)=>a+b,0)
 return {...plan,longest,total,watts,hours:longest/speed,kwh:watts*total/(speed*1000*DISCHARGE_EFF)}
}
const free=t=>['idle','charge'].includes(t.phase)&&t.kwh>0&&!t.fault
export const freeWorms=w=>(w.mapping?.worms||[]).filter(t=>free(t)&&!t.area&&!t.cars?.some(c=>c.fault))
export const freeTowers=w=>(w.mapping?.pillars||[]).filter(p=>free(p)&&!p.post)
export const towers=[[3,'watchPillar'],[1.8,'watchPillarShort'],[5,'watchPillarTall']]
export const sight=size=>reach(size??PILLAR.height,PILLAR.detail)
export function trainSize(n){
 // Use the same level-sand wheel load and temperature as the survey estimate.
 const drag=(.672*(n-1)+1.49)
 const watts=wormWatts(100,n,false,drag,.14)
 const kwh=wormPack({cars:{length:n}})
 return {length:(n-1)*WORM.gap,hours:kwh*1000*DISCHARGE_EFF/watts,overhang:hanging(n)*WORM.gap}
}
export const minutesToScan=(w,p)=>p.phase==='watch'&&!p.sleep&&!p.fault&&p.kwh>0&&Number.isFinite(p.next)?
 Math.max(0,Math.ceil((p.next-w.t)/60)):null

// Each train owns a different set of turns. Coverage can reach 100%
// before the last turn, so use the remaining endpoints for the ETA.
function remaining(a,t){
 let x=t.x,y=t.y,enter=t.entry,d=0
 function move([u,v]){
  d+=Math.hypot(u-x,v-y)
  x=u
  y=v
 }
 for(const l of a.lanes)if(l.worm===t.id&&!l.done){
  if(enter)move(l.a)
  move(l.b)
  enter=true
 }
 return d/speed+(d&&t.phase==='repair'?(t.leg?.seconds||0)/3600:0)
}

const inArea=(a,p)=>p.x>=a.x0&&p.x<=a.x1&&p.y>=a.y0&&p.y<=a.y1
function trouble(w,t,areas){
 const unit=t.cars?'worm':'pillar',list=t.cars?w.mapping.worms:w.mapping.pillars
 const why=t.phase==='hold'?'hold':t.fault==='radio'?'transmitter':t.fault||t.why||'blocked'
 const s={kind:'trouble',why,unit,subject:unit,id:t.id,number:list.indexOf(t)+1,action:'locate'}
 if(why==='radio'&&!t.fault){
  const tower=freeTowers(w)[0]
  if(tower)return {...s,action:'choose',id:tower.id,unit:'pillar',area:areas.find(a=>a.id===t.area)||areas[0]}
  if(w.mapping.pillars.some(p=>p.post&&p.phase!=='watch'))return s
  return {...s,action:w.equipment?.watchPillar?'unpack':'order',unit:'pillar'}
 }
 if(t.phase==='hold')s.action='go'
 else if(t.phase==='blocked'&&t.kwh&&!t.fault&&!t.cars?.[0].fault){
  if(t.cars)s.action=why==='grade'?'home':'go'
  else if(areas.length)return {...s,action:'choose',area:areas[0]}
 }
 return s
}

export function nextStep(w,draft={}){
 const {worms=[],pillars=[],areas=[]}=w.mapping||{}
 const stuck=t=>t.why||t.fault||t.phase==='blocked'||t.phase==='hold'
 const delivery=towers.find(([,item])=>w.equipment?.[item]>0)
 const t=worms.find(stuck)||pillars.find(stuck)
 if(t){
  if(w.equipment?.serviceRobot>0&&(t.fault||t.cars?.[0].fault||!t.kwh))return {kind:'unpack',action:'unpack',unit:'tender'}
  const s=trouble(w,t,areas)
  if(s.action==='order'&&delivery)return {...s,action:'unpack',size:delivery[0]}
  return s
 }
 if(w.equipment?.groundWorm>0)return {kind:'unpack',action:'unpack',unit:'worm'}
 if(delivery)return {kind:'unpack',action:'unpack',unit:'pillar',size:delivery[0]}
 if(w.equipment?.serviceRobot>0)return {kind:'unpack',action:'unpack',unit:'tender'}
 if(w.equipment?.groundCars>0)return {kind:'unpack',action:'unpack',unit:'cars'}
 if(!worms.length)return {kind:'orderWorm',action:'order',unit:'worm'}
 if(draft.area&&freeWorms(w).length)return {kind:'send',action:'send',area:draft.area}
 if(!areas.length&&!draft.area)return {kind:'draw',action:''}
 const prefer=f=>areas.find(a=>a.id===draft.selectedArea&&f(a))||areas.find(f)
 const area=prefer(a=>a.lanes.some(l=>!l.done))
 if(area){
  const known=w.mapping.tiles?coverage(w,area):area.known
  const hours=Math.max(...worms.map(t=>remaining(area,t)))
  return {kind:'survey',action:'',area,known,hours}
 }
 const moving=p=>p.post&&p.phase!=='watch'
 const target=prefer(a=>!pillars.some(p=>(p.phase==='watch'||moving(p))&&inArea(a,p.post||p)))
 const tower=freeTowers(w)[0]
 if(target&&tower)return {kind:'choose',action:'choose',area:target,unit:'pillar',id:tower.id}
 const travelling=pillars.find(moving)
 if(travelling)return {kind:'moving',action:'locate',id:travelling.id,unit:'pillar'}
 if(target&&pillars.every(p=>p.phase==='watch'))return {kind:'orderTower',action:'order',unit:'pillar'}
 const standing=pillars.filter(p=>p.phase==='watch')
 if(standing.length){
  const times=standing.map(p=>minutesToScan(w,p)).filter(x=>x!=null)
  return {kind:'watch',action:'',minutes:times.length?Math.min(...times):null}
 }
 return {kind:'moving',action:''}
}

const phases={
 tow:['Towing to level ground','平地へ引き戻し中'],assist:['Going to help another train','別のミミズ型の応援へ移動中'],
 couple:['Joining trains','別のミミズ型と連結中'],mend:['Under repair at base','基地で修理中'],
 idle:['Ready','待機中'],survey:['Surveying','測量中'],repair:['Reconnecting','つなぎ直し中'],
 home:['Returning to base','基地へ帰る途中'],resume:['Returning to work','作業場所へ移動中'],
 charge:['Charging','充電中'],back:['Backing up','後退中'],hold:['Paused','一時停止中'],
 wait:['Waiting','待っています'],blocked:['Stopped','停止中'],post:['Moving to site','設置場所へ移動中'],
 fold:['Lowering tower','塔を縮めています'],raise:['Raising tower','塔を立てています'],watch:['Watching','見張り中']
}
const operations={
 lead:['Repairing the lead car','先頭車を修理中'],jump:['Sharing charge','電気を分けています'],
 mend:['Repairing a robot','機体を修理中'],pick:['Recovering a car','車を回収中'],
 attach:['Attaching a car','車を連結中'],fix:['Repairing a car on board','荷台で修理中']
}
export function phase(t,D){
 if(t.fabricate&&t.phase==='work')return D('Assembling a car','測量車を組み立て中')
 if(t.job?.kind==='line'&&t.phase==='work')return D('Repairing the feeder','送電線を修理中')
 if(t.sleep)return D('Sleeping','眠っています')
 if(t.rack&&t.phase==='post')return D('Going to standby point','待機場所へ移動中')
 if(t.phase==='service')return t.job?.kind==='pick'?D('Going to recover a car','車を拾いに移動中'):
  t.job?.kind==='attach'?D('Delivering a spare car','予備の車を運搬中'):D('On the way to assist','救援へ移動中')
 if(t.phase==='work'&&operations[t.job?.kind])return D(...operations[t.job.kind])
 if(t.phase==='survey'&&(t.walk||t.leg?.walk))return D('Walking on spikes','スパイクで歩いています')
 return D(...(phases[t.phase]||phases.wait))
}
const reasons={
 gradeLimit:['This cable cart cannot climb past 12°.','電線の車は 12 度を超える坂を通れません。'],
 slope:['Unable to reconnect on this slope.','この坂ではつなぎ直せません。'],
 step:['The step is too high to cross.','段差が大きすぎて越えられません。'],
 wheel:['A wheel has failed.','車輪が故障しました。'],
 eye:['The camera has failed.','カメラが故障しました。'],
 transmitter:['The radio has failed.','無線機が故障しました。'],
 tender:['A service robot is needed.','整備ロボットが必要です。'],
 rover:['Bring an idle rover with an arm within 4 m.','腕のある空きローバーを 4 m 以内に寄せてください。'],
 home:['Return the robot to base for repairs.','修理のため機体を基地に戻してください。'],
 spares:['At least 2 kg of spare parts are needed.','修理部品が 2 kg 必要です。'],
 down:['The base has tipped over. Operations have stopped.','基地が倒れたため、作業が止まっています。'],
 state:['Check the radio link to the base.','基地との通信を確認してください。'],
 missing:['Check the selected robot or the cargo at the base.','選んだ機体か、基地に届いた荷を確認してください。'],
 space:['Clear some room at the edge of the base.','基地の端に機体を出す場所を空けてください。'],
 invalid:['Check the position, area and number of trains.','場所と範囲、ミミズ型の数を確認してください。'],
 power:['The battery is empty. Wait for a charge.','電池が空です。充電を待ってください。'],
 busy:['The robot is busy. Wait until it is ready.','機体が作業中です。空くまで待ってください。'],
 route:['No clear route. Check for gaps, slopes and rocks on the map.','道がつながりません。まだ測っていない所や坂、岩を確認してください。'],
 grade:['The slope is too steep to cross.','坂が急すぎて進めません。'],
 radio:['Out of radio range.','電波が届きません。'],
 traffic:['Waiting for another vehicle to move.','ほかの機体が道を空けるのを待っています。'],
 lead:['The front car has failed. Check its location.','先頭の車が故障しました。場所を確認してください。'],
 fault:['The robot needs repairs.','機体が故障しました。修理が必要です。'],
 blocked:['The robot has stopped. Check its location.','機体が止まりました。場所を確認してください。'],
 hold:['The robot is paused.','一時停止中です。'],
 unknown:['This spot has not been surveyed yet.','ここはまだ測っていません。'],
 steep:['Choose ground with a slope of 8° or less.','傾きが 8 度以下の所を選んでください。'],
 rock:['Choose a spot away from rocks.','岩から離れた所を選んでください。']
}
export function reason(code,D,txt){
 if(Object.hasOwn(reasons,code))return D(...reasons[code])
 const world=txt?.(code)
 return D('Unavailable right now.','今はできません。')+(typeof world==='string'&&world!==code?' '+world:'')
}
export function stepText(s,D,txt){
 const {kind,action,unit,why,minutes}=s
 const tower=unit==='pillar'
 let text='',label=''
 if(kind==='trouble'){
  const name=s.subject==='pillar'?D('Tower ','塔 '):D('Train ','ミミズ ')
  text=name+s.number+' · '+reason(why,D,txt)
 }else if(kind==='unpack')text=tower?D('A tower has arrived.','塔が届きました。')+' '+(s.size??3)+' m':
  unit==='tender'?D('A service robot has arrived.','整備ロボットが届きました。'):
  unit==='cars'?D('Five spare cars have arrived.','予備の車 5 台が届きました。'):D('A survey train has arrived.','ミミズ型が届きました。')
 else if(kind==='orderWorm')text=D('Order a survey train on a supply flight. 40 Cr · 57 kg','補給便でミミズ型を取り寄せます。1 匹 40 Cr・57 kg')
 else if(kind==='draw')text=D('Tap two opposite corners on the map to outline the area to survey.','地図で 2 か所を押して、調べたい範囲を囲みます。')
 else if(kind==='send')text=D('Ready to survey the outlined area.','囲んだ範囲を測りに行けます。')
 else if(kind==='survey'){
  const pct=Math.round(s.known*100)+' %'
  const time=s.hours<.1?Math.max(1,Math.ceil(s.hours*60))+D(' min',' 分'):s.hours.toFixed(1)+D(' h',' 時間')
  text=D('Surveying · '+pct+' · about '+time+' left','測っています。'+pct+'・あと約 '+time)
 }else if(kind==='choose')text=D('Survey complete. A tower can watch for changes.','測り終えました。塔を立てると変化を見張れます。')
 else if(kind==='orderTower')text=D('Order a tower to watch this area. 50 Cr · 75 kg','見張り用の塔を取り寄せます。1 本 50 Cr・75 kg')
 else if(kind==='moving')text=action?D('The tower is on its way.','塔が設置場所へ向かっています。'):D('Wait for a robot to be ready.','機体が空くまで待ってください。')
 else if(kind==='watch')text=(minutes==null?D('Towers are asleep.','塔は眠っています。'):
  D('On watch. Next scan in '+minutes+' min.','塔が見張っています。次の見回りまで '+minutes+' 分。'))+
  D(' Outline another area on the map.','次の範囲も地図で囲めます。')
 if(action==='unpack')label=D('Unpack','荷から出す')
 if(action==='order')label=tower?D('Order a tower','塔を取り寄せる'):D('Order from Earth','地球から取り寄せる')
 if(action==='send')label=D('Start survey','測りに行く')
 if(action==='choose')label=why==='radio'?D('Place a tower closer to base','手前に塔を立てる'):D('Choose a tower site','塔を立てる場所を選ぶ')
 if(action==='locate')label=D('Show on map','地図で見る')
 if(action==='go')label=D('Resume','続ける')
 if(action==='home')label=D('Return to base','基地へ帰る')
 return {text,label}
}
