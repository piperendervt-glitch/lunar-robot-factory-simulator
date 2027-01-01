import {volumeControls} from './sound.mjs'
import {walkOptions,helmetOption} from './vr-options.mjs'

export const terrainNote=D=>D(
 'Heights near the base use the 20 m polar survey. Small bowls and stones are inferred detail, not measured obstacles. Contact uses the terrain mesh with local cuts and deposits.',
 '基地周辺の標高は極域の 20 m 格子の実測値です。小さなクレーターや岩は仮定で補った描画です。接地は掘削・堆積を含む地面で計算します。')

// The title has three pages: where to begin, what can be looked at without a
// mission, and everything for those who want to choose more themselves.
export function departure(resume,{D,button,ico,quality,picture=''},starts=[],trials=[],page='',saves=false){
 const badge='<svg viewBox="0 0 98 72" aria-hidden="true"><path d="M6 57 Q46 -30 92 57 M3 61 H95 M20 69 H76" stroke-width="5"/><path d="M30 56 L47 22 L58 44 L63 34 L76 56 Z" fill="currentColor" stroke="none"/><circle cx="69" cy="10" r="6" fill="currentColor" stroke="none"/></svg>'
 const item=(key,name,note,icon='go',style='')=>button(key,'<span>'+name+(note?'<small>'+note+'</small>':'')+'</span>'+ico(icon),style)
 const has=id=>trials.some(a=>a.id===id)
 const heading=(title,text)=>'<header>'+button('homePage',ico('back')+D('Back','戻る'),'homeBack')+'<h2>'+title+'</h2><p>'+text+'</p></header>'+picture
 const group=(name,...items)=>items.some(Boolean)?'<section><h3>'+name+'</h3>'+items.filter(Boolean).join('')+'</section>':''
 const labels={advanced:D('From a developed base','発展した基地から'),ready:D('Ready for Ryugu','送り出しの準備が整った基地から'),
  arrival:D('Above Ryugu · from the Moon','リュウグウの上空に着いた所から'),
  direct:D('Above Ryugu · direct from Earth','地球から直接リュウグウの上空に着いた所から')}
 const body=page==='visit'?heading(D('Visits and VR','見学・VR体験'),D('A short look at the Moon. Your saved mission is kept.','すぐに始められる短い体験です。いまの記録は消えません。'))+
   group(D('The base about 13 years from now','約 13 年後の基地'),
    item('cinematic',D('Cinematic · walk from the lookout','シネマティック　展望台から歩く'),D('PC · WASD to walk, drag to look, F for FPS','PC 専用。WASD で歩く、ドラッグで見回す、F で FPS 表示')),
    item('future',D('Tour the base','基地を見学する'),D('A guided ride, on this screen','案内つきの車で巡る。この画面で見る')),
    item('trial',D('Walk and ride at that base','基地を歩いて、車で巡る'),D('VR headset or this screen','VR 体験版。この画面でも歩ける')),
    item('arrival',D('Arrive by crew shuttle','連絡艇で月面基地に着く'),D('Land at the port, then walk freely. VR or this screen','VR 体験版。着陸したら自由に歩く。この画面でも')))+
   group(D('The base you can build in the game','ゲームの中で育てる基地'),
    has('moonwalk')&&item('startBase:moonwalk',D('Walk on the Moon','月面を歩く'),D('In a spacesuit. VR headset or this screen','宇宙服で外へ。VR でも、この画面でも')),
    has('workshop')&&item('startBase:workshop',D('Add a second workshop','工場を増やしてみる'),D('One workshop is about to become two','工場が 1 つから 2 つに増える直前から')),
    has('survey')&&item('startBase:survey',D('Survey the ground with worm robots','ミミズ型ロボットで地面を測る'),D('Map the ground with 3 robots and set up 4 watchtowers','3匹で地図を作り、塔を4本立てて見張る')))+
   '<p class="homeNote">'+D('VR works with Quest 3 and other headsets connected to this PC.','VR は、Quest 3 などを PC につないで使います。')+'</p>':
  page==='more'?heading(D('Detailed start and test sites','詳しい始め方・実験場'),D('For choosing the conditions yourself.','条件を自分で細かく決めたい人向けです。'))+
   group(D('Choose how to begin','始め方を選ぶ'),
    item('planFlight',D('Launch details','打ち上げの詳細設定'),D('Graphics, rocket, cargo and realism','画質・ロケット・積み荷・現実度'),'settings'),
    ...starts.map(({id,day})=>item('startBase:'+id,labels[id],D('Day '+day,day+' 日目'),'base')))+
   group(D('Test sites','実験場'),
    item('testyard',D('Earth test yard','地球の試験場'),D('A small rover in real weather and soil','本物の天気と土で、小さなローバーを走らせる')),
    item('luna',D('Wave plate lab','波で判定する板の実験室')),
    saves&&item('check:list',D('Debug saves','デバッグ用セーブデータ'),D('48 tests with steps and what to look for','48件の試験項目を、手順と合格の条件つきで'),'goal'),
    item('debug',D('Developer mode','開発者モード'),'','settings'))+
   (starts.length?'<p class="homeNote">'+D('The bases above use the Intro setting and were reached by automated play from the first flight.','途中の基地は入門設定です。どれも、初便から自動操作で到達した世界です。')+'</p>':''):
  badge+'<h1>'+D('Lunar Robot<br>Factory <span>Simulator</span>','月面ロボット<br>工場<span>シミュレーター</span>')+'</h1>'+
  '<p>'+D('Guide a rover from Earth. Dig lunar soil, turn it into parts and build a self-sustaining factory.','地球からローバーを動かし、月の砂を部材に変えて、自給できる工場を築こう。')+'</p>'+
  (resume?button('resume',D('Continue','続きから')+ico('play'),'hot'):'')+
  item('liftoff',D('New game','はじめから'),D('Launch from Earth and learn to dig on the Moon','地球を出発し、月面で最初の採掘を学ぶ'),'go',resume?'':'hot')+
  '<div class="homeLaunchOptions">'+
   button('graphics','<span>'+D('Graphics','画質')+'</span><b id="homeQuality">'+(quality||D('Auto','自動'))+'</b>','homeQuality')+
   button('planFlight',D('Launch settings','詳細設定')+ico('settings'),'homePlan')+'</div>'+
  item('challenges',D('Challenges','課題に挑む'),D('Solve one problem at a time','1つずつ解いて、仕事をおぼえる'),'goal')+
  item('homePage:visit',D('Visits and VR','見学・VR体験'),D('Walk on the Moon, tour a base','月面を歩く、未来の基地を見る'),'sky')+
  button('homePage:more',D('Detailed start and test sites','詳しい始め方・実験場')+ico('settings'),'homeMore')
 return '<div id="home" data-page="'+page+'"><article>'+body+'<output id="homeStatus" role="alert"></output></article>'+button('startSettings','⚙','gear',false,D('Settings','設定'))+'</div>'
}

// Settings. The first page has what everybody needs. The rest is on a screen
// of its own, by subject.
export const modeSwitch=(menus,{D,button})=>'<div class="sideSwitch" role="group" aria-label="'+D('Kind of screens','画面の種類')+'">'+
 [['easy',D('Simple','かんたん')],['detail',D('Detailed','詳細')]].map(([k,name])=>
  '<button type="button" data-key="easy:default:'+k+'" aria-pressed="'+(menus===k)+'" class="'+(menus===k?'sel':'')+'">'+name+'</button>').join('')+'</div>'
export function displaySettings(sound,size,{D,button,ico},menus='easy'){
 const row=(name,control,note='')=>'<div class="settingRow"><div><b>'+name+'</b>'+(note?'<small>'+note+'</small>':'')+'</div><div class="settingPick">'+control+'</div></div>'
 return '<div class="settingRows">'+
  row(D('Language','言語'),button('lang',D('Switch to 日本語','English に変える')))+
  row(D('Text size','文字の大きさ'),[100,115,130].map(n=>button('textSize:'+n,n+'%',n===size?'sel':'')).join(''))+
  row(D('Picture','画面のきれいさ'),button('graphics',D('Graphics & full screen','画質・全画面')))+
  row(D('Screens in the game','ゲーム中の画面'),modeSwitch(menus,{D,button}),menus==='easy'?D('Choose a job, Earth Control gives the orders.','やりたいことを選ぶと、管制室が進めます。'):D('Every control and figure, set by yourself.','数値や手順を、自分で細かく決めます。'))+
  '</div>'+volumeControls(sound,D)+
  button('settingsMore',D('Detailed settings','詳細設定を開く')+ico('go'),'toDetail')
}
const topics={play:['Graphics and play','画質と進行'],input:['Controls and view','操作と視点'],vr:['VR','VR'],mission:['This mission','このミッション'],terrain:['Terrain data','地形のデータ']}
// parts: {play, input, vr, mission, terrain}, each the HTML of a page or empty.
export function detailSettings(tab,parts,{D,button}){
 const list=Object.keys(topics).filter(k=>parts[k]),open=parts[tab]?tab:list[0]
 return '<nav class="neighbours" aria-label="'+D('Subject','分類')+'">'+list.map(k=>button('settingsMore:'+k,D(...topics[k]),k===open?'sel':'')).join('')+'</nav><div class="settingPage" data-page="'+open+'">'+parts[open]+'</div>'
}
export const vrSettings=({D,button})=>walkOptions({D,button})+helmetOption({D,button})
export const terrainSettings=D=>'<p>'+terrainNote(D)+'</p>'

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

export function briefing({D,button,ico},mining,automation='',automatic=false){
 return '<article id="briefing"><div class="spread"><div class="cap">LR–01　/　'+D('LUNAR SOUTH POLE','月・南極域')+'</div>'+
  button('menu','⚙','',false,D('Pause menu','一時停止メニュー')+' · Esc')+'</div>'+
  '<h1>'+D('Your mission','あなたの目的')+'</h1><p>'+D('Build a robot factory that can keep running without supplies from Earth.','地球からの補給がなくても動き続けるロボット工場を、月に築こう。')+'</p>'+
  '<p>'+(automatic?D('Earth Control will mine, equip the factory and build a second rover, then expand the base. Stop below the clock or in the menu to take over.','管制室が採掘と工場の整備、ローバーの増車を進め、基地を拡張します。時計の下かメニューで停止し、操作を引き継げます。'):
   mining?D('Choose the rover, dig the first load of soil and send it to the hopper. Find each machine in First steps.','最初はローバーで砂を掘り、工場の投入口へ運びます。機械の場所は「はじめの一歩」で確認できます。'):D('Check your power and the equipment that arrived with the first flight.','初便で届いた装備と発電量を確認しましょう。'))+'</p>'+
  automation+button('begin',(automatic?D('Start automatically','自動進行で始める'):D('Take control','操作を始める'))+ico('go'),'hot')+'</article>'
}
