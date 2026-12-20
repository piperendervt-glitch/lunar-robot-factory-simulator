import {volumeControls} from './sound.mjs'

export const terrainNote=D=>D(
 'Heights near the base use the 20 m polar survey. Small bowls and stones are inferred detail, not measured obstacles. Contact uses the terrain mesh with local cuts and deposits.',
 '基地周辺の標高は極域の 20 m 格子の実測値です。小さなクレーターや岩は仮定で補った描画です。接地は掘削・堆積を含む地面で計算します。')

export function departure(resume,{D,button,ico}){
 const badge='<svg viewBox="0 0 98 72" aria-hidden="true"><path d="M6 57 Q46 -30 92 57 M3 61 H95 M20 69 H76" stroke-width="5"/><path d="M30 56 L47 22 L58 44 L63 34 L76 56 Z" fill="currentColor" stroke="none"/><circle cx="69" cy="10" r="6" fill="currentColor" stroke="none"/></svg>'
 return '<div id="home"><article>'+badge+'<h1>'+D('Lunar Robot<br>Factory <span>Simulator</span>','月面ロボット<br>工場<span>シミュレーター</span>')+'</h1>'+
  '<p>'+D('From Earth, 380,000 km away, drive robots and turn lunar soil into a base. Build a factory that can keep running without deliveries from Earth.','地球から38万km。ロボットを遠隔で動かし、月の砂から基地を育てよう。目指すのは、地球からの補給なしで動き続ける工場。')+'</p>'+
  (resume?button('resume',D('Continue','続きから')+ico('play'),'hot'):'')+
  button('liftoff',D('Launch','打ち上げ')+ico('go'),resume?'':'hot')+
  button('planFlight',D('Launch details','打ち上げの詳細設定')+ico('settings'))+
  '</article>'+button('startSettings','⚙','gear',false,D('Settings','設定'))+'</div>'
}
export function displaySettings(sound,size,{D,button}){
 return '<h3>'+D('Display & language','表示と言語')+'</h3><div class="row">'+button('lang',D('Language · 日本語','言語 · English'))+
  button('graphics',D('Graphics','画質・全画面'))+'</div>'+
  '<div class="sizeSettings"><small>'+D('Text size','文字の大きさ')+'</small>'+[100,115,130].map(n=>button('textSize:'+n,n+'%',n===size?'sel':'')).join('')+'</div>'+
  volumeControls(sound,D)+'<small>'+terrainNote(D)+'</small>'
}
