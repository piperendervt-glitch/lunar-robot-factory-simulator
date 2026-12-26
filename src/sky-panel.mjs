import {LAMP_WATTS,switchLamp} from './lighting.mjs'
import {docked} from './realism.mjs'
import {powerChange} from './energy.mjs'

export function skyPanel(w,u,power,{D,button,key=()=>"H"}){
 const range=(key,label,min,max,step,unit='')=>`<label>${label}
  <output>${u.optics[key]}${unit}</output>
  <input type="range" data-optic="${key}" min="${min}" max="${max}" step="${step}"
    value="${u.optics[key]}" data-unit="${unit}"></label>`
 const preset=(name,title,off=false)=>button('look:'+name,title,'',off)
 const choice=(key,on,title)=>button(key,title,on?'sel':'')
 const {lights}=power
 const row=(kind,label,index)=>{
  const mobile=index!=null
  const actual=mobile?lights.rovers[index][kind]:lights.base
  const state=mobile?w.rovers[index].lights[kind]:w.lights.base
  const after={...w,lights:{...w.lights},rovers:w.rovers.map(r=>({...r,lights:{...r.lights}}))}
  switchLamp(after,kind,state!==true,index)
  const change=mobile&&!docked(w.rovers[index])?
   '<small class="energy-preview">'+D('Onboard power · rated ','車載電源・定格 ')+LAMP_WATTS[kind]+' W</small>':
   powerChange(power,after,D,state===true?D('If off','消灯時'):D('If on','点灯時'))
  const choose=(val,title)=>choice('lamp:'+kind+':'+(index??0)+':'+val,val===String(state),title)
  return '<div class="lampRow"><span>'+label+'<small>'+Number((actual*LAMP_WATTS[kind]).toFixed(1))+' W</small></span><div class="buttons">'+
   (mobile?choose('linked',D('Linked','連動')):'')+choose('true',D('On','点灯'))+choose('false',D('Off','消灯'))+'</div></div>'+change
 }
 const all=(v,title)=>button('lamp:all:0:'+v,title)
 return '<div class="observation"><h3>'+D('Look towards','視線を向ける')+'</h3><div class="skyChoices">'+
  preset('ice',D('Cold trap','永久影から'))+preset('zenith',D('Zenith','天頂'))+preset('earth',D('Earth','地球'))+
  preset('galaxy',D('Milky Way','天の川'))+preset('mast',D('Spectral camera','分光カメラ'),!w.equipment.science)+
  w.rovers.map((r,i)=>preset(String(i),D('Mining rover ','採掘ローバー ')+String(i+1).padStart(2,'0')+
   (r.spec?.camera===false?D(' · No camera',' ・ カメラなし'):''),r.spec?.camera===false)).join('')+'</div>'+
  '<div class="row">'+button('clean',D('Hide HUD','表示を消す')+' · '+key('clean'),'hot')+
  button('resetCam',D('Reset camera','視点を戻す'))+'</div>'+
  '<small>'+D('Drag to aim. Scroll or pinch to zoom. Tap or press '+key('clean')+' to restore the HUD. Terrain can hide Earth.',
   'ドラッグで見回し、ホイールやピンチで拡大。タップか '+key('clean')+' で表示を戻します。地球は地形に隠れることがあります。')+'</small>'+
  '<hr><h3>'+D('Exposure','露出')+'</h3><div class="row">'+
  choice('optic:eye',!u.optics.photo,D('Eye adaptation','眼の順応'))+choice('optic:photo',u.optics.photo,D('Photographic','写真機の露出'))+'</div>'+
  range('speed',D('Adaptation rate','順応の速さ'),.25,3,.25,'×')+
  (u.optics.photo?'':range('limit',D('Daylight limiting magnitude','昼に残す星の等級'),-1,4,.5))+
  range('bloom',D('Bloom','にじみ'),0,2,.25,'×')+
  range('glare',D('Sun glare','太陽のまぶしさ'),0,2,.1,'×')+
  '<hr><div class="spread"><h3>'+D('Lighting','照明')+'</h3><b class="mono">'+Number(lights.watts.toFixed(1))+' W</b></div>'+
  '<div class="row">'+all('true',D('All on','全点灯'))+all('false',D('All off','全消灯'))+all('linked',D('Default','初期設定'))+'</div>'+
  row('base',D('Base','基地'))+w.rovers.map((r,i)=>{
   const id=String(i+1).padStart(2,'0')+' · '
   if(r.spec?.lamps===false)return '<small>'+id+D('No lights installed','照明なし')+'</small>'
   return row('head',id+D('Headlights','前照灯'),i)+row('work',id+D('Work lamp','作業灯'),i)
  }).join('')+
  '<small>'+D('Linked lights follow driving and tool use in shade. Switching them off slows work in the dark. Manual settings persist.',
   '連動時は影での走行・作業に合わせて点灯します。消灯すると暗所では作業が遅くなります。手動の設定はそのまま残ります。')+'</small></div>'
}
