import {canAutoBase} from './auto-access.mjs'
import {autoPlan} from './auto-plan.mjs'
import {colonyState,colonyQuote} from './auto-colony.mjs'
import {REACTOR} from './reactor.mjs'
import {escapeHTML} from './icons.mjs'

// The launch checkbox grants one change to the mission clock. Keep that
// intent on the opening view only, never on the saved operator.
export function applyLandingSpeed(u,w,setSpeed){
 if(!u.autoLanding)return
 delete u.autoLanding
 if(w.autoBase?.enabled&&canAutoBase(w))setSpeed(1000)
}

export const autoScope=D=>D(
 'Construction continues at your landing site. Long-term construction opens only when you select it in the menu.',
 '着陸した基地で建設を続けます。「長期建設計画」はメニューから選んだときだけ開きます。')

const actions={
 soil:['Dig & haul','採掘・運搬'],
 sieve:['Sifting','ふるい'],
 frame:['Building a frame','土台の建設'],
 film:['Solar cells','太陽電池'],
 workshop:['Workshop equipment','工場設備'],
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
 if(['hangar','store','pod','lock','tunnel','shield'].includes(plan?.kind))include(plan)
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
const needsSupply=w=>w.autoBase?.enabled&&w.autoBase.reason==='supply'&&!pending(w)
export function supplyOffer(w){
 if(!canAutoBase(w)||!needsSupply(w))return null
 return colonyQuote(w)
}
export function approveSupply(w,offer,command){
 const q=supplyOffer(w)
 if(!q||!offer||offer.err||q.err||!q.args||q.cost!==offer.cost||
  JSON.stringify(offer.args)!==JSON.stringify(q.args))return 'stalePlan'
 return command(w,'order',q.args)
}
export function supplyCard(w,q,{D,button,credits,duration,cargoList,txt}){
 if(!q)return ''
 if(q.err==='busy'||q.err==='have')return '<small>'+D('Supplies are already on the way or on site.','補給品は輸送中、または到着済みです。')+'</small>'
 const price=Number.isFinite(q.cost)?credits(q.cost):''
 const cost=price?'<div class="spread"><span>'+D('Current balance','現在の資金')+' '+credits(w.credits)+'</span><b>'+
  (q.cost>w.credits?D('Short by ','不足額 ')+credits(q.cost-w.credits):D('After delivery order ','発注後 ')+credits(w.credits-q.cost))+'</b></div>':''
 const disabled=!!q.err||!q.args||!price
 return '<section id="autoFreight"><b>'+D('Habitat supplies · optional','居住区の補給便（任意）')+'</b>'+
  '<small>'+D('Order once to let the rovers unload the equipment and continue building five rooms. No repeat orders.',
   '1便分の発注です。到着後はローバーが機材を運び、5部屋の建設を進めます。追加の自動発注はありません。')+'</small>'+
  (q.items?'<details><summary>'+D('Cargo','積み荷')+' '+q.mass+' kg　'+D('Flight time ','飛行時間 ')+duration(q.seconds)+'</summary>'+
   '<small>'+cargoList(q.items)+'</small></details>':'')+cost+
  (q.err&&q.err!=='fund'?'<small role="status">'+escapeHTML(txt(q.err))+'</small>':'')+
  button('autoOrder',D('Order one large flight','大型補給便を1便発注')+(price?' · '+price:''),'hot',disabled)+'</section>'
}

// A button identifies the requested state, even if the display updates
// between pressing and releasing it. The normal HUD stays clear until opt-in.
export function autoControl(w,{D,button},view,canView=true){
 if(!canAutoBase(w))return ''
 const run=w.autoBase,on=run?.enabled
 if(view==='hud'&&!run)return ''
 const key=on?'autoBase:stop':'autoBase:start'
 const label=on?D('Stop','停止'):run?D('Resume','再開'):D('Enable','オンにする')
 const waiting=on&&['supply','haul'].includes(run.reason)&&pending(w)
 const state=on?D(...(waiting?actions.flight:Object.hasOwn(actions,run.reason)?actions[run.reason]:actions.wait)):run?D('Stopped','停止中'):D('Off','オフ')
 const issue=on&&!waiting&&Array.isArray(run.issue)?escapeHTML(D(run.issue[0],run.issue[1])):''
 const site=canView&&run&&view!=='landing'&&autoSiteView(w)?button('autoSite',D('View site','建設地を見る')):''
 const p=autoPlan(w)
 const expanding=p.phase==='expand'||p.phase==='complete'
 const colony=expanding&&p.count>=p.goal?colonyState(w):null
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
 if(colony)goals.push([D('Freight pad','補給着陸場'),Number(colony.pad),1],
  [D('Rooms','居住区'),colony.rooms,5],[D('Shields','遮蔽'),colony.shields,5])
 const progress=([name,n,total,unit=''])=>name+' '+n+'/'+total+unit
 if(view==='hud'){
  const goal=expanding&&!colony?[D('Built','完成'),p.count,p.goal]:goals.find(([,n,total])=>n<total)||goals.at(-1)
  const offer=needsSupply(w)?button('autoSupply',D('Review supplies','補給便を確認'),'alert'):''
  return button(key,D('Auto · ','自動 · ')+state+' · '+progress(goal)+'　'+label,on&&run.reason==='blocked'?'alert':'')+offer+site
 }
 const description=autoScope(D)
 const summary=view==='menu'?'<small>'+goals.map(progress).join(' · ')+'</small>'+
  (run?'<small>'+D('Frames built: ','完成した土台 ')+(Number(run.built)||0)+D('. Stopping leaves existing orders in place.',' 基。停止後も指示済みの作業は続きます。')+'</small>':''):''
 const status=view==='landing'&&on?D('On','オン'):state
 return '<section class="autoProgress"><div><b>'+D('Automatic progress','自動進行モード')+' · '+status+'</b><small>'+
  description+'</small>'+summary+(issue?'<small role="status">'+issue+'</small>':'')+'</div>'+
  '<div class="autoButtons">'+site+button(key,label,'',false,D('Automatic progress','自動進行モード')+' · '+label)+'</div></section>'
}
