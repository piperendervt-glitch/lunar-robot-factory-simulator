// Shared by the demo, the EVA controls and the developer panel. The room
// centre belongs to one tracking session and never goes into storage.
const names={stick:['Stick','スティック'],room:['Walk in the room','実際に歩く'],arms:['Swing your arms','腕を振る']}
const modes=Object.keys(names),sizes=[2,2.5,3,4]
const defaults={mode:'stick',redirect:false,size:3,gain:1.25,look:false,haptics:true}
export const vrOptions={...defaults}
export const modeName=(ja=true)=>names[vrOptions.mode][ja?1:0]
let save
export function loadWalk(read,write){
 const o=read('vrWalk',{})||{}
 for(const [k,v] of Object.entries(defaults)){
  const ok=k==='mode'?modes.includes(o[k]):k==='size'?sizes.includes(o[k]):
   k==='gain'?Number.isFinite(o[k])&&o[k]>=.8&&o[k]<=2:typeof o[k]==='boolean'
  vrOptions[k]=ok?o[k]:v
 }
 save=write
}
export function chooseWalk(key){
 const [,k,value]=key.split(':'),o=vrOptions
 if(modes.includes(k))o.mode=k
 else if(k==='size'&&sizes.includes(+value))o.size=+value
 else if(k==='gain'&&Math.abs(+value)===1)o.gain=Math.max(16,Math.min(40,Math.round(o.gain*20)+Number(value)))/20
 else if(k==='body'||k==='look')o.look=k==='look'
 else if(k==='redirect'||k==='haptics')o[k]=!o[k]
 else return
 save?.('vrWalk',{...o})
}
export function cycleWalk(ja=true){
 chooseWalk('vrWalk:'+modes[(modes.indexOf(vrOptions.mode)+1)%modes.length])
 return modeName(ja)
}

export function walkOptions({D,button}){
 const {mode,size,gain,redirect,look,haptics}=vrOptions
 const option=(key,text,on,disabled=false)=>button('vrWalk:'+key,text,on?'sel':'',disabled)
 const toggle=(key,text,on)=>option(key,text+' · '+(on?D('On','入'):D('Off','切')),on)
 const room=mode==='room',arms=mode==='arms'
 const hint=room?D('Every step you take in the room moves you the same distance on the Moon.','部屋で歩いた分だけ、月面でも進みます。'):
  arms?D('Seated or standing, swing your arms alternately as you would when walking.','座ったままでも、立ったままでも、歩くように両腕を交互に振ります。'):
  D('Push the left stick forward to walk where you look.','左スティックを前に倒すと、見ている方向に進みます。')
 let details=''
 if(room){
  details='<div class="flex wrap">'+toggle('redirect',D('Help in small rooms','部屋が狭い時の助け'),redirect)+
   '<small>'+D('Gently turns the view as you walk. Near the edge, stop and turn in place.','歩く間に景色が少しずつ回ります。縁で合図が出たら、止まって振り向きます。')+'</small></div>'+
   (redirect?'<div class="flex wrap"><small>'+D('Room size if no boundary is available','部屋の広さ（境界を読めない時）')+'</small>'+
    sizes.map(n=>option('size:'+n,n+' × '+n+' m',size===n)).join('')+'</div>'+
    '<small>'+D('Enter VR in the centre. To set a new centre, press and hold the left stick for 1 second.','中央に立って VR に入ります。左スティックを 1 秒押し込むと、今いる所が中央になります。')+'</small>':'')
 }else if(arms){
  details='<div class="flex wrap"><small>'+D('Arm swing strength','腕振りの効き')+'</small>'+
   option('gain:-1','− 0.05',false,gain<=.8)+'<b>'+gain.toFixed(2)+'×</b>'+option('gain:1','+ 0.05',false,gain>=2)+
   toggle('haptics',D('Footstep vibration','着地の振動'),haptics)+'</div>'+
   '<div class="flex wrap"><small>'+D('Move towards','進む向き')+'</small>'+
   option('body',D('Where your body faces','体の向き'),!look)+option('look',D('Where you look','見ている向き'),look)+'</div>'
 }
 return '<div class="vrWalk"><div class="spread wrap"><b>'+D('Walking in VR','VR の歩き方')+'</b><small>'+
  D('Press the left stick in VR to switch.','VR の中では左スティックを押して切り替えます。')+'</small></div>'+
  '<div class="vrMethods">'+modes.map(k=>option(k,D(...names[k]),mode===k)).join('')+'</div>'+
  '<div aria-live="polite">'+hint+'</div>'+details+'</div>'
}

// Keep the same array until the language, mode or board changes. The
// helmet uses identity to skip repainting its canvas on every frame.
export function walkGuide(lines,debug=false){
 const first={
  ja:['左スティックで歩く','部屋の中を歩く','両腕を交互に振る'],
  en:['Left stick to walk','Walk in the room','Swing arms alternately']
 }
 const make=lang=>Object.fromEntries(modes.map((mode,i)=>{
  const turn=debug?(lang==='ja'?'　右で旋回・押すと案内':' · Right turns, press for help'):''
  return [mode,[first[lang][i]+turn,...lines[lang]]]
 }))
 const ja=make('ja'),en=make('en')
 return {get ja(){return ja[vrOptions.mode]},get en(){return en[vrOptions.mode]}}
}
