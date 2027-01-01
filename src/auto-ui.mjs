import {canAutoBase} from './auto-access.mjs'
import {autoPlan} from './auto-plan.mjs'
import {colonyState,colonyQuote} from './auto-colony.mjs'
import {foundryQuote} from './auto-foundry.mjs'
import {nextRig,rigNames,stepParts} from './erection.mjs'
import {solarQuote} from './auto-solar.mjs'
import {apronAt} from './apron.mjs'
import {REACTOR} from './reactor.mjs'
import {escapeHTML} from './icons.mjs'

// The launch checkbox grants one change to the mission clock. Keep that
// intent on the opening view only, never on the saved operator.
export function applyLandingSpeed(u,w,setSpeed){
 if(!u.autoLanding)return
 delete u.autoLanding
 if(w.autoBase?.enabled&&canAutoBase(w))setSpeed(1000)
}

export const autoScope=(D,automatic=false)=>automatic?D(
 'Construction continues at your landing site. Supply orders are automatic. Long-term construction opens only when you select it in the menu.',
 '着陸した基地で建設を続けます。補給便は自動発注します。「長期建設計画」はメニューから選んだときだけ開きます。'):D(
 'Construction continues at your landing site. You approve each supply flight. Long-term construction opens only when you select it in the menu.',
 '着陸した基地で建設を続けます。補給便は発注のたびに確認します。「長期建設計画」はメニューから選んだときだけ開きます。')
export const autoOrderNotice=D=>D(
 'Automatic orders spend mission credits (Cr) on workshop equipment, habitats and recurring expansions. Unpaved landings can damage equipment. Change this in the pause menu.',
 '自動発注ではゲーム内の資金（Cr）を使い、工場機材、居住区の資材、増設用の補給便を繰り返し手配します。未舗装の着陸場では砂の飛散で設備が傷むことがあります。一時停止メニューで変更できます。')

const actions={
 soil:['Dig & haul','採掘・運搬'],
 sieve:['Sifting','ふるい'],
 frame:['Building a frame','土台の建設'],
 film:['Solar cells','太陽電池'],
 workshop:['Workshop equipment','工場設備'],
 metal:['Metalworking','金属加工中'],
 bayCheck:['Checking hangar access and tools','格納庫で進入・工具を点検中'],
 rig:['Building lifting equipment','建設機械を組立中'],
 foundrySupply:['Workshop order approval','工場機材の承認待ち'],
 rover:['Rover assembly','ローバー組立'],
 reactor:['Reactor setup','原子炉設置'],
 radio:['Waiting for link','通信待ち'],
 reserve:['Stockpiling','焼結材の備蓄'],
 ready:['Workshop ready','工房の準備完了'],
 hangar:['Building a hangar','格納庫を建設中'],
 pad:['Paving the landing pad','着陸場を舗装中'],
 store:['Building a shielded store','遮蔽つき倉庫を建設中'],
 road:['Building a road','道路を建設中'],
 freightPad:['Preparing freight pad','補給着陸場を整備中'],
 supply:['Supply approval needed','補給の承認待ち'],
 flight:['Waiting for delivery','補給便を待機中'],
 haul:['Unloading cargo','補給品を運搬中'],
 oxygen:['Making oxygen','酸素を製造中'],
 habitat:['Building homes','居住区を建設中'],
 shield:['Covering rooms','居住区を遮蔽中'],
 complete:['Habitat complete','居住区完成'],
 solarSupply:['Habitat complete · Approve expansion','居住区完成 · 増設の承認待ち'],
 solarBuild:['Expanding the base','基地を増設中'],
 power:['Waiting for power','充電・電力待ち'],
 wait:['Waiting','待機中'],
 blocked:['Needs attention','要確認']
}

// Use reported sites only. Frame the lander and the growing group of
// buildings together, once per button press, without tracking the rover.
export function autoSiteView(w){
 const plan=w.lineWork?.town?w.lineWork.plan:w.autoBase?.bill
 const port=w.port
 let west=-8,east=1,south=-2,north=2,found=false
 function include(p){
  if(!Number.isFinite(p?.x)||!Number.isFinite(p.y))return
  west=Math.min(west,p.x-2);east=Math.max(east,p.x+2)
  south=Math.min(south,p.y-2);north=Math.max(north,p.y+2)
  found=true
 }
 if(['hangar','store','pod','lock','tunnel','shield','rig'].includes(plan?.kind))include(plan)
 if(w.workshop)include(w.workshop)
 if(port?.ready||port?.paved||['pave','lay'].includes(port?.work?.kind))include(port)
 for(const b of w.buildings||[])if(b.kind==='roof'&&!b.broken&&!b.level)include(b)
 for(const h of w.habitats||[])if(!h.broken)include(h)
 if(!found)return null
 // The nearest row projects lower than the midpoint suggests. Aim
 // towards it, keeping the lander clear of the HUD at the top.
 const x=(west+east)/2,y=north+.64*(south-north)
 const dist=Math.max(30,1.15*(east-west),1.24*(north-south))
 return {inspectFocus:{x,y,z:1.1},dist,alt:.55,az:x>0?-.16:.16,snap:true}
}

// A menu quote is not an order. Recheck the exact manifest and price
// at the button press, including any command still crossing the link.
const pending=w=>w.order||w.radio?.queue?.some(c=>c.cmd==='order')
const supplyReasons=['foundrySupply','supply','solarSupply']
const needsSupply=w=>w.autoBase?.enabled&&!w.autoBase.autoOrders&&supplyReasons.includes(w.autoBase.reason)&&!pending(w)
export function supplyOffer(w){
 if(!canAutoBase(w)||!needsSupply(w))return null
 const solar=w.autoBase.reason==='solarSupply',foundry=w.autoBase.reason==='foundrySupply'
 // A site can be edited in place. Snapshot the approved coordinates
 // and pad condition, not a reference into the operator's plan.
 const q=structuredClone(foundry?foundryQuote(w):solar?solarQuote(w):colonyQuote(w))
 const site=q.site||q.args?.[3],pad=site&&apronAt(w,site)
 return {...q,solar,foundry,site,paved:!!pad?.paved&&!pad.damage}
}
export function approveSupply(w,offer,command){
 const q=supplyOffer(w)
 if(!q||!offer||offer.err||q.err||!q.args||q.cost!==offer.cost||q.solar!==offer.solar||q.paved!==offer.paved||
  q.foundry!==offer.foundry||JSON.stringify(offer.args)!==JSON.stringify(q.args))return 'stalePlan'
 return command(w,'order',q.args)
}
export function supplyCard(w,q,{D,button,credits,duration,cargoList,txt}){
 if(!q)return ''
 if(q.err==='busy'||q.err==='have')return '<small>'+D('Supplies are already on the way or on site.','補給品は輸送中、または到着済みです。')+'</small>'
 const price=Number.isFinite(q.cost)?credits(q.cost):''
 const cost=price?'<div class="spread"><span>'+D('Current balance','現在の資金')+' '+credits(w.credits)+'</span><b>'+
  (q.cost>w.credits?D('Short by ','不足額 ')+credits(q.cost-w.credits):D('After delivery order ','発注後 ')+credits(w.credits-q.cost))+'</b></div>':''
 const disabled=!!q.err||!q.args||!price
 const title=q.foundry?D('Workshop supplies · one flight','工場機材の補給便（1便）'):
  q.solar?D('Expansion supplies · optional','増設用の補給便（任意）'):D('Habitat supplies · optional','居住区の補給便（任意）')
 const detail=q.foundry?D('Unload the missing equipment, make beams from lunar soil and assemble the gantry here. This approves one flight.',
  '不足する機材を運び、月の砂から金属の梁を作って現地で門型クレーンを組み立てます。今回の1便だけを発注します。')+
  (q.items.processor?D(' Includes a processor for the storage contract.','遮蔽つき倉庫の備蓄契約用に計算チップを1個含みます。'):''):
  q.solar?D('Bring the missing parts to add one sheet of solar film and one rover at this base. Each flight needs your approval.',
  'この基地で太陽電池膜を1枚増設し、ローバーを1台組み立てます。不足分の発注は今回の1便だけです。次の便にも承認が必要です。'):
  D('Order once to let the rovers unload the equipment and continue building five rooms. No repeat orders.',
   '1便分の発注です。到着後はローバーが機材を運び、5部屋の建設を進めます。追加の自動発注はありません。')
 const order=q.tier==='small'?D('Order one small flight','小型補給便を1便発注'):
  q.tier==='medium'?D('Order one medium flight','中型補給便を1便発注'):D('Order one large flight','大型補給便を1便発注')
 const site=q.site?'<small>'+D('Landing site','着陸地点')+'　X '+Number(q.site.x)+' m　Y '+Number(q.site.y)+' m · '+
  (q.paved?D('Paved','舗装済み'):'<strong class="red">'+D('Unpaved. Flying soil may damage equipment.',
   '未舗装です。着陸時に砂が飛散し、設備を傷めるおそれがあります。')+'</strong>')+'</small>':''
 return '<section id="autoFreight"><b>'+title+'</b><small>'+detail+'</small>'+site+
  (q.items?'<details><summary>'+D('Cargo','積み荷')+' '+q.mass+' kg　'+D('Flight time ','飛行時間 ')+duration(q.seconds)+'</summary>'+
   '<small>'+cargoList(q.items)+'</small></details>':'')+cost+
  (q.err&&q.err!=='fund'?'<small role="status">'+escapeHTML(txt(q.err))+'</small>':'')+
  button('autoOrder',order+(price?' · '+price:''),'hot',disabled)+'</section>'
}

// A button identifies the requested state, even if the display updates
// between pressing and releasing it. The normal HUD stays clear until opt-in.
export function autoControl(w,{D,button},view,canView=true){
 if(!canAutoBase(w))return ''
 const run=w.autoBase,on=run?.enabled
 if(view==='hud'&&!run)return ''
 const key=on?'autoBase:stop':'autoBase:start'
 const label=on?D('Stop','停止'):run?D('Resume','再開'):D('Enable','オンにする')
 const waiting=on&&(supplyReasons.includes(run.reason)||run.reason==='haul')&&pending(w)
 const state=on?D(...(waiting?actions.flight:Object.hasOwn(actions,run.reason)?actions[run.reason]:actions.wait)):run?D('Stopped','停止中'):D('Off','オフ')
 const issue=on&&!waiting&&Array.isArray(run.issue)?escapeHTML(D(run.issue[0],run.issue[1])):''
 const site=canView&&run&&view!=='landing'&&autoSiteView(w)?button('autoSite',D('View site','建設地を見る')):''
 const p=autoPlan(w)
 const expanding=p.phase==='expand'||p.phase==='complete'
 const colony=expanding&&p.count>=p.goal?colonyState(w):null
 const s=w.workshop,step=nextRig(s)
 const rig=expanding&&!colony&&(s||run?.reason==='rig')?[D('Assembly','組立工程'),s?.log?.length||0,9]:null
 // A town order has already reserved its beams. Do not report a shortage
 // for the material now being carried or installed.
 const plan=w.lineWork?.town&&w.lineWork.plan
 const fitting=rig&&step&&plan?.kind==='rig'&&plan.step===step&&
  (step!=='mast'||plan.course===s.mast)
 const beam=!fitting&&step&&stepParts(step).beam
 const stock=rig&&beam&&(step!=='mill'||p.hangars)?[D('Beams','金属梁'),w.metal?.stock?.beam||0,beam]:null
 const goals=expanding?[
  [D('Hangars','格納庫'),p.hangars,p.hangarTarget],
  [D('Paved pad','着陸場舗装'),p.pad,1],
  [D('Shielded stores','遮蔽つき倉庫'),p.stores,p.storeTarget],
  [D('Roads','道路'),p.roads,p.roadTarget]
 ]:[
  [D('Solar film','太陽電池膜'),p.film,p.filmTarget],
  [D('Machines','設備'),p.kits,3],
  [D('Rovers','ローバー'),p.rovers,2],
  [D('Local stock','現地焼結材'),Math.floor(p.feed+1e-6),p.target,' kg']
 ]
 if(w.realism.remote&&w.equipment?.reactor&&!w.fission?.running)
  goals.unshift([D('Reactor','原子炉'),w.fission?.modules||0,REACTOR.modules])
 if(rig)goals.unshift(rig)
 if(stock)goals.unshift(stock)
 if(colony)goals.push([D('Freight pad','補給着陸場'),Number(colony.pad),1],
  [D('Rooms','居住区'),colony.rooms,5],[D('Shields','遮蔽'),colony.shields,5])
 const solar=run?.solar
 const expansion=Number.isFinite(solar?.film)&&Number.isFinite(solar?.rovers)?[
  [D('Solar film','太陽電池膜'),p.film,solar.film],
  [D('Rovers','ローバー'),p.rovers,solar.rovers]
 ]:null
 if(expansion)goals.push(...expansion)
 const progress=([name,n,total,unit=''])=>name+' '+n+'/'+total+unit
 if(view==='hud'){
  const goal=expanding&&!colony?[D('Built','完成'),p.count,p.goal]:goals.find(([,n,total])=>n<total)||goals.at(-1)
  const offer=needsSupply(w)?button('autoSupply',D('Review supplies','補給便を確認'),'alert'):''
  const assembling=on&&rig&&step&&['rig','metal','flight','haul','foundrySupply'].includes(run.reason)
  const stage=fitting&&step==='mast'?[D('Posts','昇降支柱'),s.mast+1,3]:stock||rig
  const summary=expansion&&(colony||['solarBuild','solarSupply'].includes(run.reason))?expansion.map(progress).join(' · '):progress(assembling?stage:goal)
  return button(key,D('Auto · ','自動 · ')+state+' · '+summary+'　'+label,on&&run.reason==='blocked'?'alert':'')+offer+site
 }
 const description=autoScope(D,run?.autoOrders)
 const rigDetail=rig&&step?'<small>'+(fitting?D('In progress · ','施工中 · '):D('Next step · ','次の工程 · '))+D(...rigNames[step])+
  (step==='mast'?' '+(s.mast+1)+'/3':'')+(step==='mill'&&!p.hangars?D(' (requires a hangar)','（格納庫が必要）'):'')+'</small>':''
 const orders=view==='menu'&&run&&(on||run.autoOrders)?button(run.autoOrders?'autoOrders:off':'autoOrders:on',
  !on?D('Resume with manual orders','手動発注で再開'):run.autoOrders?D('Require approval','毎回確認に戻す'):D('Allow automatic orders','自動発注を許可')):''
 const summary=view==='menu'?'<small>'+goals.map(progress).join(' · ')+'</small>'+
  (run?'<small>'+D('Frames built: ','完成した土台 ')+(Number(run.built)||0)+D('. Stopping leaves existing orders in place.',' 基。停止後も指示済みの作業は続きます。')+'</small>':''):''
 const status=view==='landing'&&on?D('On','オン'):state
 return '<section class="autoProgress"><div><b>'+D('Automatic progress','自動進行モード')+' · '+status+'</b><small>'+
  description+'</small>'+summary+rigDetail+(issue?'<small role="status">'+issue+'</small>':'')+
  (orders?'<small>'+autoOrderNotice(D)+'</small>':'')+'</div>'+
  '<div class="autoButtons">'+site+button(key,label,'',false,D('Automatic progress','自動進行モード')+' · '+label)+orders+'</div></section>'
}
