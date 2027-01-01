import {canAutoBase} from './auto-access.mjs'
import {autoPlan} from './auto-plan.mjs'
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
 complete:['Expansion complete','拡張完了'],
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
 if(plan?.kind==='hangar'||plan?.kind==='store')include(plan)
 if(port?.ready||port?.paved||['pave','lay'].includes(port?.work?.kind))include(port)
 for(const b of w.buildings||[])if(b.kind==='roof'&&!b.broken&&!b.level)include(b)
 if(!found)return null
 // The nearest row projects lower than the midpoint suggests. Aim
 // towards it, keeping the lander clear of the HUD at the top.
 const x=(west+east)/2,y=north+.64*(south-north)
 const dist=Math.max(30,1.15*(east-west),1.24*(north-south))
 return {inspectFocus:{x,y,z:1.1},dist,alt:.55,az:x>0?-.16:.16,snap:true}
}

// A button identifies the requested state, even if the display updates
// between pressing and releasing it. The normal HUD stays clear until opt-in.
export function autoControl(w,{D,button},view,canView=true){
 if(!canAutoBase(w))return ''
 const run=w.autoBase,on=run?.enabled
 if(view==='hud'&&!run)return ''
 const key=on?'autoBase:stop':'autoBase:start'
 const label=on?D('Stop','停止'):run?D('Resume','再開'):D('Enable','オンにする')
 const state=on?D(...(Object.hasOwn(actions,run.reason)?actions[run.reason]:actions.wait)):run?D('Stopped','停止中'):D('Off','オフ')
 const issue=on&&Array.isArray(run.issue)?escapeHTML(D(run.issue[0],run.issue[1])):''
 const site=canView&&run&&view!=='landing'&&autoSiteView(w)?button('autoSite',D('View site','建設地を見る')):''
 const p=autoPlan(w)
 const expanding=p.phase==='expand'||p.phase==='complete'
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
 const progress=([name,n,total,unit=''])=>name+' '+n+'/'+total+unit
 if(view==='hud'){
  const goal=expanding?[D('Built','完成'),p.count,p.goal]:goals.find(([,n,total])=>n<total)||goals.at(-1)
  return button(key,D('Auto · ','自動 · ')+state+' · '+progress(goal)+'　'+label,on&&run.reason==='blocked'?'alert':'')+site
 }
 const description=autoScope(D)
 const summary=view==='menu'?'<small>'+goals.map(progress).join(' · ')+'</small>'+
  (run?'<small>'+D('Frames built: ','完成した土台 ')+(Number(run.built)||0)+D('. Stopping leaves existing orders in place.',' 基。停止後も指示済みの作業は続きます。')+'</small>':''):''
 const status=view==='landing'&&on?D('On','オン'):state
 return '<section class="autoProgress"><div><b>'+D('Automatic progress','自動進行モード')+' · '+status+'</b><small>'+
  description+'</small>'+summary+(issue?'<small role="status">'+issue+'</small>':'')+'</div>'+
  '<div class="autoButtons">'+site+button(key,label,'',false,D('Automatic progress','自動進行モード')+' · '+label)+'</div></section>'
}
