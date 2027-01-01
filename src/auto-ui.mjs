import {canAutoBase} from './auto-access.mjs'
import {autoPlan} from './auto-plan.mjs'
import {REACTOR} from './reactor.mjs'
import {escapeHTML} from './icons.mjs'

// The launch checkbox grants one change to the mission clock. Keep that
// intent on the opening view only, never on the saved operator.
export function applyLandingSpeed(u,w,setSpeed){
 if(!u.autoLanding)return
 delete u.autoLanding
 if(w.autoBase?.enabled&&!w.project&&canAutoBase(w))setSpeed(1000)
}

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
 ready:['Ready to build','着工準備完了'],
 power:['Waiting for power','充電・電力待ち'],
 wait:['Waiting','待機中'],
 blocked:['Needs attention','要確認']
}

// A button identifies the requested state, even if the display updates
// between pressing and releasing it. The normal HUD stays clear until opt-in.
export function autoControl(w,{D,button},view){
 if(!canAutoBase(w)||w.project)return ''
 const run=w.autoBase,on=run?.enabled
 if(view==='hud'&&!run)return ''
 const key=on?'autoBase:stop':'autoBase:start'
 const label=on?D('Stop','停止'):run?D('Resume','再開'):D('Enable','オンにする')
 const state=on?D(...(Object.hasOwn(actions,run.reason)?actions[run.reason]:actions.wait)):run?D('Stopped','停止中'):D('Off','オフ')
 const issue=on&&Array.isArray(run.issue)?escapeHTML(D(run.issue[0],run.issue[1])):''
 const p=autoPlan(w)
 const goals=[
  [D('Film','膜'),p.film,p.filmTarget],
  [D('Machines','設備'),p.kits,3],
  [D('Rovers','ローバー'),p.rovers,2],
  [D('Local stock','現地焼結材'),Math.floor(p.feed+1e-6),p.target,' kg']
 ]
 if(w.realism.remote&&w.equipment?.reactor&&!w.fission?.running)
  goals.unshift([D('Reactor','原子炉'),w.fission?.modules||0,REACTOR.modules])
 const progress=([name,n,total,unit=''])=>name+' '+n+'/'+total+unit
 if(view==='hud'){
  const goal=goals.find(([,n,total])=>n<total)||goals.at(-1)
  return button(key,D('Base prep · ','大基地準備 · ')+state+' · '+progress(goal)+'　'+label,on&&run.reason==='blocked'?'alert':'')
 }
 const description=D('Produce locally, then automatically start monthly construction of the large lunar base with standard Earth support. The first job uses '+p.target+' kg of local sinter.',
  '現地生産の後、地球から標準補給を受ける月単位の大基地建設に自動で移ります。最初の工事に備蓄した焼結材'+p.target+' kgを使います。')
 const summary=view==='menu'?'<small>'+goals.map(progress).join(' · ')+'</small>'+
  (run?'<small>'+D('Frames built: ','完成した土台 ')+(Number(run.built)||0)+D('. Stopping leaves existing orders in place.',' 基。停止後も指示済みの作業は続きます。')+'</small>':''):''
 const status=view==='landing'&&on?D('On','オン'):state
 return '<section class="autoProgress"><div><b>'+D('Automatic progress','自動進行モード')+' · '+status+'</b><small>'+
  description+'</small>'+summary+(issue?'<small role="status">'+issue+'</small>':'')+'</div>'+
  button(key,label,'',false,D('Automatic progress','自動進行モード')+' · '+label)+'</section>'
}
