// What the player could do next and what has stopped, worked out from the
// last received report `w`. Nothing here issues an order or looks at the
// authoritative world. Texts are in advice-text.mjs.
import {rates,rule,frameMass,scheduled,kits,PLANT} from './power.mjs'
import {role} from './machines.mjs'
import {capacity,vehicle,roverModel} from './rover.mjs'
import {available} from './reliability.mjs'
import {docked} from './realism.mjs'
import {movingTool} from './machine-duty.mjs'
import {radioStatus} from './radio.mjs'
import {contracts} from './contracts.mjs'
import {trackStep} from './console-ui.mjs'

// `spot` is a machine or a rover to show on the ground, `ring` a control to
// point at, `open` a command that opens the page the advice is about, `point`
// the control to look for there and `pick` a part in the build bar.
const step=(id,more={})=>({id,...more})
const tab=key=>'#tabs [data-key="'+key+'"]'
const build=(id,more={})=>step(id,{ring:tab('m:build'),open:'m:build',...more})
const supplyPlan='[data-key="supply"]'
const wait=(id,more={})=>step(id,{wait:true,ring:'#rates [data-key="speed:100"]',...more})

// Hours until the battery is empty at the present load.
const lasts=(w,bus)=>bus.draw>bus.gen?w.store/(bus.draw-bus.gen):Infinity

export function troubles(w,bus=rates(w)){
 if(w.tip)return [step('tip',{open:'menu'})]
 const list=[],add=(id,more)=>list.push(step(id,more))
 if(w.crew?.warnings?.length)add('crew',{open:'safety'})
 if(bus.grid<.995)add('power',{open:'power',ring:'#stats [data-key="power"]'})
 for(const [i,r] of w.rovers.entries()){
  const at={spot:'rover'+i,rover:i}
  if(r.stale)continue
  if(r.damage>=1||!available(w,'rover'+i)&&!w.maintenance?.active)add('roverBroken',{...at,open:'fleet'})
  else if(!scheduled(w,'rover'+i)&&rule(w,'rover'+i).when==='off')add('roverOff',{...at,open:'findMachine:rover'+i})
  else if(w.realism.battery&&r.kwh===0&&!docked(r)&&r.jumpIn==null)add('roverEmpty',at)
  else if(r.stalled)add('roverStuck',{...at,open:'retryOne:'+i})
  else if(r.waitDock)add('dockBusy',{spot:'hopper',rover:i,open:'fleet'})
  else if(w.realism.battery&&r.kwh<=.2*capacity(r)&&!docked(r)&&!r.retreat&&!r.chargeOrder&&r.jumpIn==null)add('roverLow',{spot:'dock',rover:i})
 }
 if(w.jobs[0]?.stuck)list.push(build('jobStuck',{point:'[data-key="retreat"]'}))
 if(w.radio&&radioStatus(w).mbps===0)add('link',{open:'station:radio',point:'[data-key="buyRelay"]'})
 const broken=Object.keys(w.health||{}).find(id=>w.health[id].failed&&!w.health[id].stripped&&!id.startsWith('rover'))
 if(broken)add('failed',{open:'asset:'+broken,machine:broken})
 if(bus.grid>=.995&&bus.cap&&lasts(w,bus)<2)add('drain',{how:'power',open:'power',ring:'#stats [data-key="power"]'})
 return list
}

const digger=(w,i)=>[i,...w.rovers.keys()].find(n=>w.rovers[n]&&roverModel(w.rovers[n].spec).width&&available(w,'rover'+n)&&!w.rovers[n].freight)
const freeFrame=w=>w.cells.some(c=>!c.k&&c.id&&!c.factory)
const canBuild=w=>w.equipment.starter&&w.equipment.rails&&w.equipment.furnace&&w.equipment.builder>w.lost.length

// Soil → sieve → feed → one more frame.
export function material(w,i=0,need=frameMass(1)){
 if(w.jobs.length)return wait('building')
 if(w.feed>=need&&canBuild(w))return build('frame',{point:'[data-key="place"]'})
 const sieve=w.equipment.sieve
 if(!sieve||!canBuild(w))return step('order',{ring:tab('earth'),open:'earth'})
 const n=digger(w,i),r=w.rovers[n],enough=w.raw*PLANT.yield+w.feed>=need
 if(w.raw>0&&rule(w,'sieve').when==='off'&&(enough||!r?.load))return step('sieveOn',{spot:'sieve',open:'findMachine:sieve',point:'[data-key="supplySwitch:sieve"]'})
 if(enough)return wait('sieveWait')
 if(!r)return step('order',{ring:tab('earth'),open:'earth'})
 if(r.unloading||r.tipping||r.aligning||['approach','park'].includes(r.operation)||r.fieldTask?.kind==='unload')return wait('unloading',{spot:'rover'+n})
 if(r.operation||r.fieldTask?.kind==='dig'||r.dig)return wait('digging',{spot:'rover'+n})
 // A nearly empty tray is not worth a trip on its own.
 if(r.load>=Math.min(.4*vehicle(r).cap,need/PLANT.yield))return step('unload',{spot:'hopper',rover:n})
 return step('dig',{spot:'rover'+n,rover:n})
}
export function energy(w,i,bus=rates(w)){
 const f=w.fission
 if(w.realism.remote&&w.equipment.reactor){
  if(f?.work)return wait('reactorWork',{open:'fission'})
  if(f?.ready&&!f.running)return step('reactorStart',{open:'fission',point:'[data-key="fissionJob:start"]'})
 }
 if(w.jobs.some(j=>j.k==='film'))return wait('building')
 if(w.cargo.film>0&&w.cells.some(c=>!c.k&&!c.factory)&&canBuild(w))return build('film',{pick:'kit:film'})
 if(w.realism.remote&&w.equipment.reactor&&!f?.ready)return step('reactor',{open:'fission',point:f?'[data-key="fissionJob:reel"]':'[data-key="fissionJob:deploy"]'})
 if(w.cargo.film>0)return {...material(w,i),toward:'towardFilm'}
 return step('powerOk',{ring:tab('earth'),open:'earth'})
}
export const missingKits=w=>kits.filter(k=>!w.cells.some(c=>!c.factory&&role(c.k)===k)&&!w.jobs.some(j=>j.k===k))
export function growth(w,i){
 const design=roverModel(w.roverSpec)
 if(w.assembly||w.progress)return wait('assembling',{open:'ops'})
 const missing=missingKits(w)
 if(missing.length){
  if(!freeFrame(w))return {...material(w,i),toward:'towardRover'}
  return w.feed>=30?build('kit',{kits:missing,pick:'kit:'+missing[0]}):{...material(w,i,60),toward:'towardRover'}
 }
 if(w.jobs.some(j=>kits.includes(j.k)))return wait('building')
 if(w.spares<design.parts)return w.order?wait('flight',{open:'earth'}):step('roverSpares',{ring:tab('earth'),open:'earth',point:supplyPlan})
 return w.feed>=design.kit?step('assemble',{ring:tab('ops'),open:'opsGrowth',point:'[data-key="assemble"]'}):{...material(w,i,design.kit),toward:'towardRover'}
}
export function haulage(w,i){
 const t=w.teaching||{}
 if(t.run)return step('replaying',{wait:true,spot:'rover'+t.run.i,open:'teachMenu'})
 if(t.recording)return step('recording',{open:'teachMenu',point:'[data-key="teach:savePath"]'})
 return step(t.tape?'replay':'record',{open:'teachMenu',rover:i,point:'[data-key="teach:'+(t.tape?'play':'record')+i+'"]'})
}
const holds=ship=>Object.values(ship.items||{}).some(n=>n>0)
export function supply(w){
 if(w.rovers.some(r=>r.freight||r.service==='haul'||r.loading))return wait('fetching')
 if(w.landers.some(holds))return step('fetch',{open:'polar',ring:tab('fleet'),point:'[data-key="haul:once"]'})
 return w.order?wait('flight',{open:'earth'}):step('order',{ring:tab('earth'),open:'earth',point:supplyPlan})
}
// The long list of later goals belongs to the guide. Say the first one, and
// how to order the machine it starts from while that is still on Earth.
function goal(w,track){
 const next=trackStep(w,track)
 if(!next){
  const open=contracts.find(c=>!w.accounts.paid[c.id])
  return open?step('contract',{open:'contracts',hint:open.label}):step('free')
 }
 const [kind,key,en,ja,a,b,kit]=next.entry,more={open:key,title:[en,ja],hint:[a,b],kit}
 return kind==='flight'?wait('flight',more):step('goal-'+next.id,kind==='delivery'?{...more,how:'order',ring:tab('earth'),point:supplyPlan}:more)
}
function money(w,i){
 const next=contracts.find(c=>!w.accounts.paid[c.id])?.id
 return ['sieve','frame'].includes(next)?material(w,i):next==='robot'?growth(w,i):goal(w)
}
const explore=()=>step('explore',{open:'atlas'})
export const aims={
 base:['Extend the base','基地を広げたい',material],
 power:['Get more power','電力を増やしたい',energy],
 rover:['Get more rovers','ローバーを増やしたい',growth],
 haul:['Leave the hauling to a rover','運搬を任せたい',haulage],
 supply:['Get supplies from Earth','地球から取り寄せたい',supply],
 money:['Earn money','お金を増やしたい',money],
 metal:['Make metal and parts','金属や部品を作りたい',w=>goal(w,'metal')],
 people:['Welcome people','人を迎えたい',w=>goal(w,'people')],
 explore:['Look around the Moon','月を見て回りたい',explore],
 ryugu:['Go to Ryugu','リュウグウへ行きたい',()=>step('ryugu',{open:'ryugu'})]
}

export const aimList=w=>Object.keys(aims).filter(id=>id!=='people'||w.crew?.enabled)

// Next steps, best first. The first one answers the question. The others are
// only shown when the player asks for another idea.
export function ideas(w,i=0,aim,bus=rates(w)){
 const list=[],add=s=>{if(s&&!list.some(a=>a.id===s.id))list.push(s)}
 if(aim&&aims[aim])add(aims[aim][2](w,i,bus))
 const short=lasts(w,bus)<12,first=!w.accounts.paid.frame
 if(short&&energy(w,i,bus).id!=='powerOk')add(energy(w,i,bus))
 if(first)add(material(w,i))
 if(w.landers.some(holds)||w.order)add(supply(w))
 const power=energy(w,i,bus)
 if(power.id!=='powerOk'&&(!first||w.cargo.film>0))add(power)
 if(!first){
  if(!w.made)add(growth(w,i))
  add(material(w,i))
  if(w.crew?.people.length&&!w.accounts.paid.rotation)add(step('goal-rotation',{open:'people'}))
  add(goal(w))
 }
 if(!w.teaching?.tape||w.teaching.run)add(haulage(w,i))
 add(explore())
 add(supply(w))
 return list
}

// Is anything the player started still under way? `active` is the list of
// estimates shown at the top right.
export const underWay=(w,active=[])=>active.length>0||w.raw>0&&!!w.equipment.sieve&&rule(w,'sieve').when!=='off'||!!(w.jobs.length&&!w.jobs[0].stuck||w.order||w.assembly||w.progress||w.lineWork||
 w.fission?.work||w.teaching?.run||w.teaching?.recording||w.maintenance?.active)||
 w.rovers.some(r=>!r.stalled&&(r.goal||r.operation||r.fieldTask||r.queue?.length||r.unloading||r.service||r.grade||movingTool(r)||Math.abs(r.v||0)>.02))
