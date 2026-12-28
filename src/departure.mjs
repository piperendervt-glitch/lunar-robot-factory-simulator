import {volumeControls} from './sound.mjs'
import {fold,actions} from './panel.mjs'
import {stickSpeedOptions,helmetOption} from './vr-options.mjs'

export const terrainNote=D=>D(
 'Heights near the base use the 20 m polar survey. Small bowls and stones are inferred detail, not measured obstacles. Contact uses the terrain mesh with local cuts and deposits.',
 '基地周辺の標高は極域の 20 m 格子の実測値です。小さなクレーターや岩は仮定で補った描画です。接地は掘削・堆積を含む地面で計算します。')

export function departure(resume,{D,button,ico},starts=[],trials=[]){
 const labels={advanced:D('From a developed base','発展した基地から'),ready:D('Ready for Ryugu','送り出しの準備が整った基地から'),
  arrival:D('Above Ryugu · from the Moon','リュウグウの上空に着いた所から'),
  direct:D('Above Ryugu · direct from Earth','地球から直接リュウグウの上空に着いた所から'),
  moonwalk:D('Trial · walk on the Moon in VR','体験版：VR で月面を歩く'),
  workshop:D('Trial · seed factories','体験版：工場を増やしてみる')}
 const badge='<svg viewBox="0 0 98 72" aria-hidden="true"><path d="M6 57 Q46 -30 92 57 M3 61 H95 M20 69 H76" stroke-width="5"/><path d="M30 56 L47 22 L58 44 L63 34 L76 56 Z" fill="currentColor" stroke="none"/><circle cx="69" cy="10" r="6" fill="currentColor" stroke="none"/></svg>'
 return '<div id="home"><article>'+badge+'<h1>'+D('Lunar Robot<br>Factory <span>Simulator</span>','月面ロボット<br>工場<span>シミュレーター</span>')+'</h1>'+
  '<p>'+D('From Earth, 380,000 km away, drive robots and turn lunar soil into a base. Build a factory that can keep running without deliveries from Earth.','地球から38万km。ロボットを遠隔で動かし、月の砂から基地を育てよう。目指すのは、地球からの補給なしで動き続ける工場。')+'</p>'+
  (resume?button('resume',D('Continue','続きから')+ico('play'),'hot'):'')+
  button('liftoff',D('From the first landing','最初の着陸から')+ico('go'),resume?'':'hot')+
  button('planFlight',D('Launch details','打ち上げの詳細設定')+ico('settings'))+
  button('challenges','<span>'+D('Challenges','課題に挑む')+' <small>'+D('from the middle of the work','途中の局面から解く')+'</small></span>'+ico('goal'))+
  trials.map(({id})=>button('startBase:'+id,'<span>'+labels[id]+'</span>'+ico('go'))+
   '<small>'+(id==='moonwalk'?D('In a spacesuit at a developed base. For Quest 3 and other PC headsets, or this screen. Your saved mission is kept.','発展した基地に宇宙服で立ちます。Quest 3 などを PC につないで。この画面でも歩けます。いまの記録は消えません。'):
    D('One workshop is about to become two. Your saved mission is kept.','工場が 1 つから 2 つに増える直前の基地です。いまの記録は消えません。'))+'</small>'+
    (id==='moonwalk'?button('future',D('Tour the base about 13 years from now','約 13 年後の基地を見学する')+ico('go'))+
     button('trial',D('VR trial · walk and ride at that base','VR 体験版：その基地を歩いて、車で巡る')+ico('go')):'')).join('')+
  starts.map(({id,day})=>button('startBase:'+id,'<span>'+labels[id]+' <small>'+D('Day '+day,day+' 日目')+'</small></span>'+ico('base'))).join('')+
  (starts.length?'<small>'+D('Intro setting. These worlds were reached by automated play from the first flight.','入門設定。どれも、初便から自動操作で到達した世界です。')+'</small>':'')+
  button('testyard','<span>'+D('Earth test yard','地球の試験場')+' <small>'+D('drive a small rover in real weather and soil','本物の天気と土で、小さなローバーを走らせる')+'</small></span>'+ico('go'))+
  button('luna',D('Wave plate lab','波で判定する板の実験室')+ico('go'))+
  '</article>'+button('debug',D('Developer mode','開発者モード'),'debugEntry')+button('startSettings','⚙','gear',false,D('Settings','設定'))+'</div>'
}
export function displaySettings(sound,size,{D,button,shortOpening}){
 return '<b>'+D('English · Text size ','日本語 ・ 文字の大きさ ')+size+'%</b>'+
  actions(button('lang',D('Switch to 日本語','言語 ・ English')),button('graphics',D('Graphics & full screen','画質・全画面')),
   button('shortOpening',D('Repeat launches · ','次回の映像 ・ ')+(shortOpening?D('Short','短縮版'):D('Full','完全版')),shortOpening?'sel':''))+
  fold('sound',D('Volume, subtitles & text size','音量・字幕と文字の大きさ'),volumeControls(sound,D)+
   '<div class="sizeSettings"><small>'+D('Text size','文字の大きさ')+'</small>'+[100,115,130].map(n=>button('textSize:'+n,n+'%',n===size?'sel':'')).join('')+'</div>')+
  fold('advanced',D('Advanced','詳細設定'),stickSpeedOptions({D,button})+helmetOption({D,button}))+
  fold('terrain',D('About terrain measurements','地形の測量範囲と仮定'),'<small>'+terrainNote(D)+'</small>')
}

export function pauseMenu({D,button,ico},hasSave,inFlight,dirty,trial=false){
 return '<div class="pauseInfo">'+(trial?hasSave?D('Trial. Nothing is saved, and your saved mission stays as it is. Save replaces it with this trial.','体験中です。進行は保存されず、いままでの記録はそのまま残ります。「保存」を押すと、記録がこの体験の世界に置き換わります。'):
   D('Trial. Nothing is saved until you press Save.','体験中です。「保存」を押すまで、進行は保存されません。'):inFlight?D('Saving during flight stores the mission at touchdown.','飛行中の保存は着陸直後から再開します。'):
  dirty?D('Progress since the last save','前回の保存後に進行があります'):D('All progress saved','保存済み'))+'</div>'+
  '<div class="pauseGrid">'+button('continue',ico('play')+D('Resume','再開'),'hot')+
  button('store',D('Save','保存'))+button('load',D('Load','読み込み'),'',!hasSave)+
  button('settings',ico('settings')+D('Settings','設定'))+button('guide',ico('goal')+D('Field guide','手引き'))+
  button('title',D('Return to title','タイトルへ戻る'))+
  button('quit',D('Quit game','ゲームを終了'))+'</div><output role="status" id="menuStatus"></output>'
}

export function confirmExit({D,button},action,trial=false){
 const load=action==='load',quit=action==='quit'
 const title=load?D('Load the last save?','前回の保存を読み込みますか？'):quit?D('Save and quit?','保存して終了しますか？'):D('Return to title?','タイトルへ戻りますか？')
 const text=load?D('You will lose any unsaved progress.','保存していない進行は失われます。'):
  D('You have unsaved progress. Saving will replace the last save.','保存していない進行があります。保存すると前回の記録を上書きします。')
 if(trial&&!load)return [D('End the trial?','体験を終えますか？'),'<p>'+D('Your saved mission stays as it is. Saving the trial replaces it.','いままでの記録はそのまま残ります。体験の世界を保存すると、その記録と置き換わります。')+'</p><div class="row wrap">'+
  button('back',D('Cancel','キャンセル'))+button('confirm:'+action,D('Save the trial and leave','体験の世界を保存して終える'))+
  button('discard:'+action,D('End without saving','保存せずに終える'),'hot')+'</div><output role="status" id="menuStatus"></output>']
 const label=load?D('Load','読み込む'):quit?D('Save and quit','保存して終了'):D('Save and return','保存して戻る')
 return [title,'<p>'+text+'</p><div class="row wrap">'+button('back',D('Cancel','キャンセル'))+
  (action==='title'?button('discard',D('Discard changes','保存せずに戻る')):'')+
  button('confirm:'+action,label,'hot')+'</div><output role="status" id="menuStatus"></output>']
}

export function briefing({D,button,ico},free){
 return '<article id="briefing"><div class="spread"><div class="cap">LR–01　/　'+D('LUNAR SOUTH POLE','月・南極域')+'</div>'+
  button('menu','⚙','',false,D('Pause menu','一時停止メニュー')+' · Esc')+'</div>'+
  '<h1>'+D('Your mission','あなたの目的')+'</h1><p>'+D('Build a robot factory that can keep running without supplies from Earth.','地球からの補給がなくても動き続けるロボット工場を、月に築こう。')+'</p>'+
  '<p>'+D('Explore the terrain, select a machine or open the map. The field guide is always available.','地形を見渡し、機械や地図を自由に調べられます。操作と設備の案内はいつでも開けます。')+'</p>'+
  button('begin',D('Take control','操作を始める')+ico('go'),'hot')+'</article>'
}
