import {canAutoBase} from './auto-access.mjs'
import {escapeHTML} from './icons.mjs'

// The launch checkbox grants one change to the mission clock. Keep that
// intent on the opening view only, never on the saved operator.
export function applyLandingSpeed(u,w,setSpeed){
 if(!u.autoLanding)return
 delete u.autoLanding
 if(w.autoBase?.enabled&&canAutoBase(w))setSpeed(1000)
}

const actions={
 soil:['Dig & haul','採掘・運搬'],
 sieve:['Sifting','ふるい'],
 frame:['Building a frame','土台の建設'],
 film:['Solar cells','太陽電池'],
 workshop:['Workshop equipment','工場設備'],
 rover:['Rover assembly','ローバー組立'],
 power:['Waiting for power','充電・電力待ち'],
 wait:['Waiting','待機中'],
 blocked:['Needs attention','要確認']
}

// A button identifies the requested state, even if the display updates
// between pressing and releasing it. The normal HUD stays clear until opt-in.
export function autoControl(w,{D,button},view){
 if(!canAutoBase(w))return ''
 const run=w.autoBase,on=run?.enabled
 if(view==='hud'&&!run)return ''
 const key=on?'autoBase:stop':'autoBase:start'
 const label=on?D('Stop','停止'):run?D('Resume','再開'):D('Enable','オンにする')
 const state=on?D(...(Object.hasOwn(actions,run.reason)?actions[run.reason]:actions.wait)):run?D('Stopped','停止中'):D('Off','オフ')
 const issue=on&&Array.isArray(run.issue)?escapeHTML(D(run.issue[0],run.issue[1])):''
 if(view==='hud')return button(key,D('Auto · ','自動進行 · ')+state+'　'+label,on&&run.reason==='blocked'?'alert':'')
 const description=view==='landing'||!run
  ?D('Earth Control can collect soil and expand the base for you.','採掘と基地の拡張を管制室に任せます。')
  :D('Frames built: ','完成した土台 ')+(Number(run.built)||0)+D('. Stopping leaves existing orders in place.',' 基。停止後も指示済みの作業は続きます。')
 const status=view==='landing'&&on?D('On','オン'):state
 return '<section class="autoProgress"><div><b>'+D('Automatic progress','自動進行モード')+' · '+status+'</b><small>'+
  description+'</small>'+(issue?'<small role="status">'+issue+'</small>':'')+'</div>'+
  button(key,label,'',false,D('Automatic progress','自動進行モード')+' · '+label)+'</section>'
}
