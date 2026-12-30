// Shared by the demo, the EVA controls and the developer panel. The room
// centre belongs to one tracking session and never goes into storage.
import {stride} from './eva-physics.mjs'

const names={stick:['Stick','スティック'],room:['Walk in the room','実際に歩く'],arms:['Swing your arms','腕を振る'],feet:['Move your feet','足を動かす']}
const modes=Object.keys(names),sizes=[2,2.5,3,4]
const defaults={mode:'stick',stickSpeed:1,redirect:false,size:3,gain:1.25,feetGain:1.3,lean:true,look:false,haptics:true,bare:false}
const minimum={gain:.8,feetGain:1}
const normal=stride().speed
export const vrOptions={...defaults}
// Like vrPicture, this is local to the device, separate from recorded movement.
export let vrFilmTone=true
export let vrVisorFog=false
export let vrDust=1
const exterior=[72,85,100]
const defaultExterior=100
export let vrExterior=defaultExterior
export const stickMetresPerSecond=()=>Math.min(1.8,normal*vrOptions.stickSpeed)
export const modeName=(ja=true)=>names[vrOptions.mode][ja?1:0]
let save
export function loadWalk(read,write){
 vrVisorFog=read('vrVisorFog',false)===true
 vrFilmTone=read('vrFilmTone',true)!==false
 const resolution=read('vrExterior',defaultExterior)
 vrExterior=exterior.includes(resolution)?resolution:defaultExterior
 const dust=read('vrDust',1)
 // The intermediate budget is for measuring the three cuts on the QA page.
 vrDust=dust===3||dust===2&&typeof __QA__!=='undefined'&&__QA__?dust:1
 const o=read('vrWalk',{})||{}
 for(const [k,v] of Object.entries(defaults)){
  const ok=k==='mode'?modes.includes(o[k]):k==='size'?sizes.includes(o[k]):
   k==='stickSpeed'?Number.isFinite(o[k])&&o[k]>=.5&&o[k]<=2&&Number.isInteger(o[k]*10):
   minimum[k]?Number.isFinite(o[k])&&o[k]>=minimum[k]&&o[k]<=2:typeof o[k]==='boolean'
  vrOptions[k]=ok?o[k]:v
 }
 save=write
}
export function chooseWalk(key){
 const [,k,value]=key.split(':'),o=vrOptions
 if(k==='exterior'){
  if(!exterior.includes(Number(value)))return
  vrExterior=Number(value)
  save?.('vrExterior',vrExterior)
  return
 }
 if(k==='dust'){
  if(value!=='1'&&value!=='3')return
  vrDust=Number(value)
  save?.('vrDust',vrDust)
  return
 }
 if(k==='visorFog'){
  vrVisorFog=!vrVisorFog
  save?.('vrVisorFog',vrVisorFog)
  return
 }
 if(k==='filmTone'){
  vrFilmTone=!vrFilmTone
  save?.('vrFilmTone',vrFilmTone)
  return
 }
 if(modes.includes(k))o.mode=k
 else if(k==='size'&&sizes.includes(+value))o.size=+value
 else if(k==='stickSpeed'&&value==='reset')o.stickSpeed=defaults.stickSpeed
 else if(k==='stickSpeed'&&Math.abs(+value)===1)o.stickSpeed=Math.max(5,Math.min(20,o.stickSpeed*10+Number(value)))/10
 else if(Object.hasOwn(minimum,k)&&Math.abs(+value)===1)o[k]=Math.max(20*minimum[k],Math.min(40,Math.round(o[k]*20)+Number(value)))/20
 else if(k==='body'||k==='look')o.look=k==='look'
 else if(k==='redirect'||k==='haptics'||k==='lean'||k==='bare')o[k]=!o[k]
 else return
 save?.('vrWalk',{...o})
}
export function cycleWalk(ja=true){
 chooseWalk('vrWalk:'+modes[(modes.indexOf(vrOptions.mode)+1)%modes.length])
 return modeName(ja)
}

export function stickSpeedOptions({D,button}){
 const {stickSpeed}=vrOptions,speed=stickMetresPerSecond().toFixed(2)
 return '<div class="stickSpeed"><strong>'+D('Stick walking speed (VR)','スティックで歩く速さ（VR）')+'</strong>'+
  '<div class="flex wrap"><div class="flex">'+
  button('vrWalk:stickSpeed:-1','−','',stickSpeed<=.5,D('Decrease speed by 0.1×','0.1 倍下げる'))+
  '<b aria-live="polite">'+stickSpeed.toFixed(1)+'×　'+D(speed+' m/s','秒速 '+speed+' m')+'</b>'+
  button('vrWalk:stickSpeed:1','+','',stickSpeed>=2,D('Increase speed by 0.1×','0.1 倍上げる'))+'</div>'+
  button('vrWalk:stickSpeed:reset',D('Reset to default','標準に戻す'),'',stickSpeed===defaults.stickSpeed)+'</div>'+
  '<small>'+D('Speed at full tilt when rested and carrying nothing. Walking faster uses more oxygen and power.',
   '休んだ状態で荷物を持たず、左スティックをいっぱいに倒した時の速さです。速く歩くほど酸素と電力を多く使います。')+'</small></div>'
}

export function fogOption({D,button}){
 const label=D('Visor fog from breath','吐息でバイザーが曇る')+' · '+(vrVisorFog?D('On','入'):D('Off','切'))
 return button('vrWalk:visorFog',label,vrVisorFog?'sel':'')
}
export function filmOption({D,button}){
 const label=D('Film colour','映画の色調')+' · '+(vrFilmTone?D('On','入'):D('Off','切'))
 return button('vrWalk:filmTone',label,vrFilmTone?'sel':'',false,
  label+D(' (VR trial and tour)','（VR 体験版と見学）'))
}
// For the visit to the base 13 years on, on the headset and on this screen.
export function helmetOption({D,button}){
 const on=vrOptions.bare
 const dust=D('Dust in the headset','ヘッドセットの砂ぼこり')
 const resolution=D('Outdoor resolution in VR','VR の屋外解像度')
 return '<div class="flex wrap">'+button('vrWalk:bare',D('Helmet off indoors','室内でヘルメットを外す')+' · '+(on?D('On','入'):D('Off','切')),on?'sel':'')+
  '<small>'+D('In the VR trial. The helmet comes off by itself on the way in, hangs on the back of the pack, and goes on again on the way out.',
   'VR 体験版の設定です。建物に入る時に自動で外れて背中のバックパックに付き、外へ出る時にまたかぶります。')+'</small></div>'+
  '<div class="vrPictures"><small>'+D('Picture in the headset','ヘッドセットの絵')+'</small>'+filmOption({D,button})+fogOption({D,button})+'</div>'+
  '<div class="vrPictures" role="group" aria-label="'+resolution+'"><small>'+resolution+'</small>'+
  exterior.map(n=>button('vrWalk:exterior:'+n,n+'%'+(n===defaultExterior?D(' (default)','（標準）'):''),vrExterior===n?'sel':'')).join('')+'</div>'+
  '<small>'+D('A higher setting shows more distant detail but may slow the view. Applies when you enter VR.',
   '高いほど遠くまで細かく見えますが、動きが重くなることがあります。VR に入る時に反映します。')+'</small>'+
  '<div class="vrPictures" role="group" aria-label="'+dust+'"><small>'+dust+'</small>'+
  button('vrWalk:dust:1',D('Lightweight','軽い'),vrDust===1?'sel':'')+
  button('vrWalk:dust:3',D('Fine','細かい'),vrDust===3?'sel':'')+'</div>'
}
export function walkOptions({D,button,debug=false}){
 const {mode,size,redirect,look,haptics,lean}=vrOptions
 const option=(key,text,on,disabled=false)=>button('vrWalk:'+key,text,on?'sel':'',disabled)
 const toggle=(key,text,on)=>option(key,text+' · '+(on?D('On','入'):D('Off','切')),on)
 const room=mode==='room',arms=mode==='arms',feet=mode==='feet'
 const hint=room?D('Every step you take in the room moves you the same distance on the Moon.','部屋で歩いた分だけ、月面でも進みます。'):
  arms?D('Seated or standing, swing your arms alternately as you would when walking.','座ったままでも、立ったままでも、歩くように両腕を交互に振ります。'):
  feet?D('Hold a trigger and your hand moves the foot on that side. Put the foot down and your weight settles onto it, carrying you along. The foot that carries your weight stays put, so alternate your hands. Lean to one side, or press that hand down, to shift your weight there.','トリガーを押したまま手を動かすと、同じ側の足が動きます。足を下ろすと体重が乗り、体が進みます。体重の乗った足は動かないので、両方を押したまま交互に出して歩きます。頭を傾けた側や、手を下へ押した側の足に体重が移ります。'):
  D('Push the left stick forward to walk where you look.','左スティックを前に倒すと、見ている方向に進みます。')
 let details=mode==='stick'?stickSpeedOptions({D,button}):''
 if(room){
  details='<div class="flex wrap">'+toggle('redirect',D('Help in small rooms','部屋が狭い時の助け'),redirect)+
   '<small>'+D('Gently turns the view as you walk. Near the edge, stop and turn in place.','歩く間に景色が少しずつ回ります。縁で合図が出たら、止まって振り向きます。')+'</small></div>'+
   (redirect?'<div class="flex wrap"><small>'+D('Room size if no boundary is available','部屋の広さ（境界を読めない時）')+'</small>'+
    sizes.map(n=>option('size:'+n,n+' × '+n+' m',size===n)).join('')+'</div>'+
    '<small>'+D('Enter VR in the centre. To set a new centre, press and hold the left stick for 1 second.','中央に立って VR に入ります。左スティックを 1 秒押し込むと、今いる所が中央になります。')+'</small>':'')
 }else if(arms||feet){
  const key=feet?'feetGain':'gain',gain=vrOptions[key]
  const label=feet?D('Foot movement scale','足運びの倍率'):D('Arm swing strength','腕振りの効き')
  details='<div class="flex wrap"><small>'+label+'</small>'+
   option(key+':-1','− 0.05',false,gain<=minimum[key])+'<b>'+gain.toFixed(2)+'×</b>'+option(key+':1','+ 0.05',false,gain>=2)+
   toggle('haptics',D('Footstep vibration','着地の振動'),haptics)+
   (feet?toggle('lean',D('Shift weight with your head','頭で体重を移す'),lean):'')+'</div>'
  if(arms)details+='<div class="flex wrap"><small>'+D('Move towards','進む向き')+'</small>'+
   option('body',D('Where your body faces','体の向き'),!look)+option('look',D('Where you look','見ている向き'),look)+'</div>'
  else details+='<small>'+(debug?
   D('Squeeze the grip first, then use the left trigger to aim a warp or the right trigger to place a tag. Either trigger works on a board without the grip.','同じ手の握りを押しながら、左トリガーでワープを狙い、右トリガーでタグを付けます。板は握りを押さずに、左右どちらのトリガーでも操作できます。'):
   D('Keep your hand still and tap the right trigger to inspect or the left to calibrate.','手を動かさずにトリガーを短く押すと、右で点検、左で校正ができます。'))+'</small>'
 }
 return '<div class="vrWalk"><div class="spread wrap"><b>'+D('Walking in VR','VR の歩き方')+'</b><small>'+
  D('Click the left stick briefly to switch.','左スティックを短く押して切り替えます。')+'</small></div>'+
  '<div class="vrMethods">'+modes.map(k=>option(k,D(...names[k]),mode===k)).join('')+'</div>'+
  '<small>'+D('If the view shifts, hold the left stick down for 1 second.','視点がずれたら、左スティックを1秒押し込む')+'</small>'+
  '<div aria-live="polite">'+hint+'</div>'+details+'</div>'
}

// Keep the same array until the language, mode or board changes. The
// helmet uses identity to skip repainting its canvas on every frame.
export function walkGuide(lines){
 const first={
  ja:['左スティックで歩く','部屋の中を歩く','両腕を交互に振る'],
  en:['Left stick to walk','Walk in the room','Swing arms alternately']
 }
 const step={
  ja:['足を動かす　両方のトリガーを押したまま','手を交互に前へ　下ろした足に体重が乗ります'],
  en:['Move your feet · Hold both triggers','Reach ahead in turn. Weight follows your feet.']
 }
 const controls={
  ja:['握り＋左トリガーで狙い、離してワープ','握り＋右トリガーでタグ　板はトリガーだけ','左 X で一覧・中止　右 A 日よけ　右 B 速さ','左で着地の向き　右で旋回・押すと案内'],
  en:['Left grip + trigger to aim, release to warp','Right grip + trigger to tag · Either trigger on boards','X list or cancel · A visor · B speed','Left stick to face · Right turns, press for help']
 }
 const make=lang=>Object.fromEntries(modes.map((mode,i)=>{
  if(mode==='feet')return [mode,[...step[lang],...controls[lang]]]
  const turn=lang==='ja'?'　右で旋回・押すと案内':' · Right turns, press for help'
  return [mode,[first[lang][i]+turn,...lines[lang]]]
 }))
 const ja=make('ja'),en=make('en')
 return {get ja(){return ja[vrOptions.mode]},get en(){return en[vrOptions.mode]}}
}
